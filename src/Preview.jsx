import { useEffect, useRef, useState } from 'react';
import { drawOverlay, W, H } from '../shared/overlay.js';
import { coverCrop } from '../shared/crop.js';

const pct = (n, of) => `${(n / of) * 100}%`;

// Uses the same drawing and crop code as the export, so both look the same.
export default function Preview({ preset, edit, fonts, video, selected, active, custom, onToggle, onOpen }) {
  const canvas = useRef(null);
  const [box, setBox] = useState(null);

  useEffect(() => {
    if (fonts) setBox(drawOverlay(canvas.current.getContext('2d'), preset, edit, fonts));
  }, [preset, edit, fonts]);

  const crop = video && box && coverCrop(video.w, video.h, box, edit);

  return (
    <div className={`page${selected ? '' : ' off'}${active ? ' active' : ''}`}>
      <button type="button" className="frame" onClick={onOpen} aria-label={`Edit ${preset.name}`}>
        {crop && (
          <span className="window" style={{ left: pct(box.x, W), top: pct(box.y, H), width: pct(box.w, W), height: pct(box.h, H) }}>
            <video src={video.url} autoPlay loop muted playsInline
              style={{ width: pct(crop.width, box.w), height: pct(crop.height, box.h), left: pct(-crop.left, box.w), top: pct(-crop.top, box.h) }} />
          </span>
        )}
        <canvas ref={canvas} width={W} height={H} />
      </button>
      <label>
        <input type="checkbox" checked={selected} onChange={onToggle} /> {preset.name}
        {custom && <span className="tag">edited</span>}
      </label>
    </div>
  );
}
