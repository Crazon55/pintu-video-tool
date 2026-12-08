// Draws one page's graphics on a 720x1280 canvas and returns where the video goes.
// Runs in the browser for the preview and in Node for the export.
//
// Text is drawn as font outlines with opentype.js. Canvas text depends on which
// fonts the machine has, so the export didn't always match the preview.
import { parseHook, fitHook } from './headline.js';

export const W = 720;
export const H = 1280;
const PAD = 50;
const LOGO = 70;
const even = (n) => 2 * Math.round(n / 2);

function drawText(ctx, font, text, x, baseline, size, fill) {
  const path = font.getPath(text, x, baseline, size);
  ctx.beginPath();
  for (const c of path.commands) {
    if (c.type === 'M') ctx.moveTo(c.x, c.y);
    else if (c.type === 'L') ctx.lineTo(c.x, c.y);
    else if (c.type === 'C') ctx.bezierCurveTo(c.x1, c.y1, c.x2, c.y2, c.x, c.y);
    else if (c.type === 'Q') ctx.quadraticCurveTo(c.x1, c.y1, c.x, c.y);
    else ctx.closePath();
  }
  ctx.fillStyle = fill;
  ctx.fill();
}

// Centres capital letters on a line, whatever the font's own metrics are.
function baselineFor(font, size, middle) {
  const caps = font.charToGlyph('H').getMetrics().yMax;
  return middle + (caps * size) / font.unitsPerEm / 2;
}

// Placeholder logo: a circle with the page's letter.
function drawHeader(ctx, preset, fonts, x, y) {
  const middle = y + LOGO / 2;
  ctx.beginPath();
  ctx.arc(x + LOGO / 2, middle, LOGO / 2, 0, Math.PI * 2);
  ctx.fillStyle = preset.colors[0];
  ctx.fill();
  const letter = preset.name.slice(-1);
  const w = fonts.inter.getAdvanceWidth(letter, 36);
  drawText(ctx, fonts.inter, letter, x + (LOGO - w) / 2, baselineFor(fonts.inter, 36, middle), 36, '#0b0b0b');
  drawText(ctx, fonts.inter, preset.name, x + LOGO + 16, middle - 2, 28, '#ffffff');
  drawText(ctx, fonts.handle, `@${preset.id}`, x + LOGO + 16, middle + 24, 19, '#c8c8c8');
}

function drawHook(ctx, preset, font, { size, lines }, x, top, lineHeight) {
  const step = size * lineHeight;
  const space = size * 0.25;
  lines.forEach((line, i) => {
    const middle = top + step * i + step / 2;
    const baseline = baselineFor(font, size, middle);
    let cx = x;
    line.words.forEach((word, n) => {
      let fill = '#ffffff';
      if (word.bold && preset.highlight === 'color') fill = preset.colors[0];
      if (word.bold && preset.highlight === 'gradient') {
        fill = ctx.createLinearGradient(cx, 0, cx + word.width, 0);
        fill.addColorStop(0, preset.colors[0]);
        fill.addColorStop(1, preset.colors[1]);
      }
      if (word.bold && preset.highlight === 'box') {
        // Neighbouring highlighted words share one box.
        const left = line.words[n - 1]?.bold ? space : 8;
        ctx.fillStyle = preset.colors[0];
        ctx.fillRect(cx - left, middle - size * 0.6, left + word.width + 8, size * 1.2);
        if (left === space) {
          const prev = line.words[n - 1];
          drawText(ctx, font, prev.text, cx - space - prev.width, baseline, size, '#ffffff');
        }
      }
      drawText(ctx, font, word.text, cx, baseline, size, fill);
      cx += word.width + space;
    });
  });
}

export function drawOverlay(ctx, preset, edit, fonts) {
  const font = fonts[preset.font];
  const measureAt = (text, size) => font.getAdvanceWidth(text, size);
  const parsed = parseHook(edit.hook, preset.uppercase);
  const lineHeight = preset.highlight === 'box' ? 1.32 : 1.2;
  const limits = { maxWidth: W - PAD * 2, lineHeight, scale: edit.fontScale };
  ctx.clearRect(0, 0, W, H);

  if (preset.layout === 'news') {
    const hook = fitHook(parsed, measureAt, { ...limits, base: 66, maxLines: 4, maxHeight: 340 });
    const top = H - 130 - hook.lines.length * hook.size * lineHeight;
    const fadeTop = Math.max(0, top - 260);
    const fade = ctx.createLinearGradient(0, fadeTop, 0, top + 40);
    fade.addColorStop(0, 'rgba(0,0,0,0)');
    fade.addColorStop(1, 'rgba(0,0,0,0.92)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, fadeTop, W, H - fadeTop);
    const shade = ctx.createLinearGradient(0, 0, 0, 220);
    shade.addColorStop(0, 'rgba(0,0,0,0.6)');
    shade.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, W, 220);
    drawHeader(ctx, preset, fonts, PAD, 60);
    drawHook(ctx, preset, font, hook, PAD, top, lineHeight);
    return { x: 0, y: 0, w: W, h: H };
  }

  // Card: header, hook and video stacked and centred, with a hole cut for the video.
  const [rw, rh] = preset.ratio.split(':').map(Number);
  const videoH = even((W * rh) / rw);
  const room = H - videoH - LOGO - 110;
  const hook = fitHook(parsed, measureAt, { ...limits, base: 52, maxLines: 4, maxHeight: room });
  const hookH = hook.lines.length * hook.size * lineHeight;
  const top = Math.max(30, (H - (LOGO + 22 + hookH + 26 + videoH)) / 2);
  const video = { x: 0, y: Math.min(H - videoH, even(top + LOGO + 22 + hookH + 26)), w: W, h: videoH };
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, W, H);
  ctx.clearRect(video.x, video.y, video.w, video.h);
  drawHeader(ctx, preset, fonts, PAD, top);
  drawHook(ctx, preset, font, hook, PAD, top + LOGO + 22, lineHeight);
  return video;
}
