import { useEffect, useRef, useState } from 'react';
import opentype from 'opentype.js';
import { PRESETS, FONT_FILES, DEFAULT_EDIT } from '../shared/presets.js';
import Preview from './Preview.jsx';

const percent = (v) => `${Math.round(v * 100)}%`;
const SLIDERS = [
  { key: 'fontScale', label: 'Text size', min: 0.6, max: 1.5, step: 0.05, show: percent },
  { key: 'zoom', label: 'Zoom', min: 1, max: 3, step: 0.05, show: percent },
  { key: 'x', label: 'Move left / right', min: 0, max: 100, step: 1, show: String },
  { key: 'y', label: 'Move up / down', min: 0, max: 100, step: 1, show: String },
];

async function loadFonts() {
  const entries = await Promise.all(Object.entries(FONT_FILES).map(async ([key, file]) => {
    const res = await fetch(`/fonts/${file}`);
    return [key, opentype.parse(await res.arrayBuffer())];
  }));
  return Object.fromEntries(entries);
}

async function api(url, options) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'The server is not responding. Is it running?');
  return data;
}

export default function App() {
  const [fonts, setFonts] = useState(null);
  const [video, setVideo] = useState(null);
  const [shared, setShared] = useState({ ...DEFAULT_EDIT, hook: 'One clip goes in, *twelve videos* come out' });
  const [perPage, setPerPage] = useState({}); // page id -> only the fields changed for that page
  const [active, setActive] = useState(null); // null means all pages
  const [picked, setPicked] = useState(() => new Set(PRESETS.map((p) => p.id)));
  const [job, setJob] = useState(null);
  const [error, setError] = useState('');
  const probe = useRef(null);

  useEffect(() => {
    loadFonts().then(setFonts, () => setError('Could not load the fonts.'));
  }, []);

  const running = job?.state === 'waiting' || job?.state === 'active';
  const busy = running || job?.state === 'uploading';

  // Ask the server how the render is going, twice a second.
  useEffect(() => {
    if (!running) return undefined;
    const timer = setTimeout(async () => {
      try {
        const next = await api(`/api/job/${job.id}`);
        setJob((j) => ({ ...j, ...next }));
      } catch (err) {
        setError(err.message);
        setJob(null);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [job, running]);

  const editFor = (id) => (perPage[id] ? { ...shared, ...perPage[id] } : shared);
  const edit = active ? editFor(active) : shared;
  const activeName = PRESETS.find((p) => p.id === active)?.name;

  function change(key, value) {
    if (active) setPerPage((all) => ({ ...all, [active]: { ...all[active], [key]: value } }));
    else setShared((s) => ({ ...s, [key]: value }));
  }

  function resetPage() {
    setPerPage((all) => {
      const next = { ...all };
      delete next[active];
      return next;
    });
  }

  function chooseVideo(file) {
    if (!file) return;
    if (video) URL.revokeObjectURL(video.url);
    const url = URL.createObjectURL(file);
    setError('');
    setJob(null);
    setVideo(null);
    probe.current.onloadedmetadata = (e) => setVideo({ file, url, w: e.target.videoWidth, h: e.target.videoHeight });
    probe.current.onerror = () => setError('Your browser can’t play that file. Try an MP4.');
    probe.current.src = url;
  }

  function toggle(id) {
    setPicked((old) => {
      const next = new Set(old);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  async function startExport() {
    const pages = PRESETS.filter((p) => picked.has(p.id)).map((p) => ({ id: p.id, ...editFor(p.id) }));
    const form = new FormData();
    form.append('pages', JSON.stringify(pages));
    form.append('video', video.file);
    setError('');
    setJob({ state: 'uploading', percent: 0 });
    try {
      const { jobId } = await api('/api/export', { method: 'POST', body: form });
      setJob({ id: jobId, state: 'waiting', percent: 0 });
    } catch (err) {
      setError(err.message);
      setJob(null);
    }
  }

  const cancel = () => api(`/api/job/${job.id}/cancel`, { method: 'POST' }).catch((err) => setError(err.message));
  const count = (n) => `${n} ${n === 1 ? 'video' : 'videos'}`;

  return (
    <div className="app">
      <aside>
        <h1>Pintu</h1>
        <p className="muted">One clip in, a finished video for every page out.</p>

        <label className="upload">
          <input type="file" accept="video/*" disabled={busy} onChange={(e) => chooseVideo(e.target.files[0])} />
          {video ? video.file.name : 'Choose a video'}
        </label>
        <video ref={probe} hidden muted preload="metadata" />

        <div className="switch">
          <button type="button" className={active ? '' : 'on'} onClick={() => setActive(null)}>All pages</button>
          <button type="button" className={active ? 'on' : ''} onClick={() => setActive(active || PRESETS[0].id)}>{activeName || 'One page'}</button>
        </div>

        <label className="field">
          Hook
          <textarea rows={3} maxLength={400} value={edit.hook} onChange={(e) => change('hook', e.target.value)} />
          <span className="muted">Put *stars* around words to highlight them.</span>
        </label>

        {SLIDERS.map((s) => (
          <label className="field" key={s.key}>
            <span className="row">{s.label}<span className="muted">{s.show(edit[s.key])}</span></span>
            <input type="range" min={s.min} max={s.max} step={s.step} value={edit[s.key]} onChange={(e) => change(s.key, Number(e.target.value))} />
          </label>
        ))}

        {perPage[active] && <button type="button" className="plain" onClick={resetPage}>Undo changes to {activeName}</button>}

        <div className="export">
          {busy ? (
            <>
              <div className="bar"><i style={{ width: `${job.percent}%` }} /></div>
              <span className="row">
                {job.state === 'uploading' ? 'Uploading…' : `Rendering ${job.percent}%`}
                {running && <button type="button" className="plain" onClick={cancel}>Cancel</button>}
              </span>
            </>
          ) : (
            <button type="button" className="main" disabled={!video || !picked.size} onClick={startExport}>Export {count(picked.size)}</button>
          )}
          {job?.state === 'completed' && <a className="main done" href={`/api/download/${job.id}`}>Download {count(job.done)}</a>}
          {job?.failed > 0 && <p className="error">{count(job.failed)} failed. Check the server log.</p>}
          {job?.state === 'cancelled' && <p className="muted">Export cancelled.</p>}
          {(error || job?.error) && job?.state !== 'cancelled' && <p className="error" role="alert">{error || job.error}</p>}
        </div>
      </aside>

      <main>
        {PRESETS.map((p) => (
          <Preview key={p.id} preset={p} edit={editFor(p.id)} fonts={fonts} video={video} custom={Boolean(perPage[p.id])}
            selected={picked.has(p.id)} active={active === p.id} onToggle={() => toggle(p.id)} onOpen={() => setActive(p.id)} />
        ))}
      </main>
    </div>
  );
}
