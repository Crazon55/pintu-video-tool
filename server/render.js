// One clip in, one finished video per page out.
import { mkdir, rm, stat, writeFile } from 'fs/promises';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { createCanvas } from 'canvas';
import ffmpeg from 'fluent-ffmpeg';
import opentype from 'opentype.js';
import { FONT_FILES } from '../shared/presets.js';
import { drawOverlay, W, H } from '../shared/overlay.js';
import { coverCrop } from '../shared/crop.js';
import { CancelledError } from './queue.js';

const here = dirname(fileURLToPath(import.meta.url));
const fonts = Object.fromEntries(
  Object.entries(FONT_FILES).map(([key, file]) => [key, opentype.loadSync(join(here, '..', 'public', 'fonts', file))]),
);

function probe(path) {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(path, (err, meta) => {
      const v = meta?.streams?.find((s) => s.codec_type === 'video');
      if (err || !v) {
        if (err) console.error(err.message);
        return reject(new Error('FFmpeg could not read that video.'));
      }
      // Phone videos are often stored sideways with a rotation flag.
      const turn = Math.abs(Number(v.rotation) || 0);
      return resolve(turn % 180 === 90 ? { w: v.height, h: v.width } : { w: v.width, h: v.height });
    });
  });
}

// Filters for one page. n keeps the labels unique when pages share one FFmpeg run.
function pageFilters({ box, edit }, size, n) {
  const c = coverCrop(size.w, size.h, box, edit);
  return [
    `[src${n}]scale=${c.width}:${c.height},crop=${box.w}:${box.h}:${c.left}:${c.top},setsar=1,pad=${W}:${H}:${box.x}:${box.y}:black[base${n}]`,
    `[${n + 1}:v]format=rgba[art${n}]`,
    // Blend in 4:4:4. The default 4:2:0 smears coloured text on black.
    `[base${n}][art${n}]overlay=0:0:format=yuv444,scale=1080:1920,format=yuv420p[out${n}]`,
  ];
}

// Reads the clip once and splits it to every page in a single FFmpeg run.
function encode(videoPath, pages, size, job, onPercent) {
  return new Promise((resolve, reject) => {
    if (job.cancelled) return reject(new CancelledError('Cancelled'));
    const cmd = ffmpeg(videoPath);
    pages.forEach((p) => cmd.input(p.overlayPath));
    cmd.complexFilter([
      `[0:v]split=${pages.length}${pages.map((_, n) => `[src${n}]`).join('')}`,
      ...pages.flatMap((p, n) => pageFilters(p, size, n)),
    ]);
    pages.forEach((p, n) => {
      cmd.output(p.outputPath).outputOptions([
        '-map', `[out${n}]`, '-map', '0:a?',
        '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '23',
        '-c:a', 'aac', '-movflags', '+faststart',
      ]);
    });
    job.kill = () => cmd.kill('SIGKILL');
    return cmd
      .on('progress', (p) => onPercent(Math.max(0, Math.min(100, p.percent || 0))))
      .on('error', (err) => reject(job.cancelled ? new CancelledError('Cancelled') : err))
      .on('end', () => resolve())
      .run();
  });
}

export async function renderAll(job) {
  const { videoPath, pages: requested } = job.data;
  const name = `job-${job.id}-${Date.now()}`;
  const outDir = join(here, 'outputs', name);
  const tempDir = join(here, 'temp', name);

  try {
    await mkdir(outDir, { recursive: true });
    await mkdir(tempDir, { recursive: true });
    const size = await probe(videoPath);

    const pages = [];
    for (const { preset, edit } of requested) {
      const canvas = createCanvas(W, H);
      const box = drawOverlay(canvas.getContext('2d'), preset, edit, fonts);
      const overlayPath = join(tempDir, `${preset.id}.png`);
      await writeFile(overlayPath, canvas.toBuffer('image/png'));
      pages.push({ preset, edit, box, overlayPath, outputPath: join(outDir, `${preset.id}.mp4`) });
    }

    const failed = new Set();
    try {
      await encode(videoPath, pages, size, job, (p) => { job.percent = p * 0.99; });
    } catch (err) {
      if (err instanceof CancelledError) throw err;
      // One bad page stops the whole batch, so try again one page at a time.
      console.warn('Batch render failed, rendering pages one by one:', err.message);
      for (const [i, page] of pages.entries()) {
        try {
          await encode(videoPath, [page], size, job, (p) => { job.percent = ((i + p / 100) / pages.length) * 99; });
        } catch (pageErr) {
          if (pageErr instanceof CancelledError) throw pageErr;
          console.error(`${page.preset.name} failed:`, pageErr.message);
          failed.add(page);
        }
      }
    }

    const files = [];
    for (const page of pages) {
      const info = failed.has(page) ? null : await stat(page.outputPath).catch(() => null);
      if (info?.size) files.push(page.outputPath);
    }
    if (!files.length) throw new Error('No videos were made. Check the server log.');
    return { outDir, files, failed: pages.length - files.length };
  } catch (err) {
    await rm(outDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
    throw err;
  } finally {
    await rm(tempDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
    await rm(videoPath, { force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
  }
}
