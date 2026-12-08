import { rm } from 'fs/promises';
import { basename, dirname, join } from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import multer from 'multer';
import archiver from 'archiver';
import { PRESETS, DEFAULT_EDIT } from '../shared/presets.js';
import { createQueue } from './queue.js';
import { renderAll } from './render.js';

const here = dirname(fileURLToPath(import.meta.url));
const KEEP_MS = 60 * 60 * 1000; // finished videos are deleted after an hour

const queue = createQueue(async (job) => {
  const result = await renderAll(job);
  setTimeout(() => rm(result.outDir, { recursive: true, force: true }).catch(() => {}), KEEP_MS).unref();
  return result;
});

const app = express();
const upload = multer({ dest: join(here, 'uploads'), limits: { fileSize: 512 * 1024 * 1024 } });

const clamp = (value, min, max, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

// The browser only sends page ids and edits. The presets come from the server's own list.
function readPages(raw) {
  let list;
  try {
    list = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(list)) return [];
  return PRESETS.flatMap((preset) => {
    const e = list.find((p) => p?.id === preset.id);
    if (!e) return [];
    const edit = {
      hook: String(e.hook || '').slice(0, 400),
      fontScale: clamp(e.fontScale, 0.6, 1.5, DEFAULT_EDIT.fontScale),
      zoom: clamp(e.zoom, 1, 3, DEFAULT_EDIT.zoom),
      x: clamp(e.x, 0, 100, DEFAULT_EDIT.x),
      y: clamp(e.y, 0, 100, DEFAULT_EDIT.y),
    };
    return [{ preset, edit }];
  });
}

app.post('/api/export', upload.single('video'), async (req, res) => {
  const pages = readPages(req.body?.pages);
  if (!req.file || !pages.length) {
    if (req.file) await rm(req.file.path, { force: true }).catch(() => {});
    return res.status(400).json({ error: 'Send a video and at least one page.' });
  }
  return res.json({ jobId: queue.add({ videoPath: req.file.path, pages }).id });
});

app.param('id', (req, res, next, id) => {
  req.job = queue.get(id);
  if (!req.job) return res.status(404).json({ error: 'Job not found' });
  return next();
});

app.get('/api/job/:id', ({ job }, res) => {
  res.json({ state: job.state, percent: Math.round(job.percent), error: job.error, done: job.result?.files.length, failed: job.result?.failed });
});

app.post('/api/job/:id/cancel', ({ job }, res) => {
  queue.cancel(job);
  res.json({ state: job.state });
});

app.get('/api/download/:id', ({ job }, res) => {
  if (!job.result) return res.status(409).json({ error: 'Not ready yet' });
  const zip = archiver('zip', { store: true }); // mp4 is already compressed
  zip.on('error', (err) => res.destroy(err));
  res.attachment('pintu-export.zip');
  zip.pipe(res);
  job.result.files.forEach((path) => zip.file(path, { name: basename(path) }));
  return zip.finalize();
});

app.use((err, req, res, next) => {
  res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 500).json({ error: err.message });
});

const port = Number(process.env.PORT) || 3002;
app.listen(port, '127.0.0.1', () => console.log(`Pintu server on http://127.0.0.1:${port}`));
