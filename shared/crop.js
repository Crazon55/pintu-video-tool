/**
 * Fills a box with the video, like CSS object-fit: cover, then zooms and pans.
 * x and y go from 0 to 100 and cover all the room there is to move at that zoom,
 * so panning still works when the video is the same shape as the box.
 * The preview and FFmpeg both use this, so they always match.
 */
export function coverCrop(srcW, srcH, box, { zoom = 1, x = 50, y = 50 } = {}) {
  const fit = Math.max(box.w / srcW, box.h / srcH) * zoom;
  const width = Math.max(box.w, 2 * Math.round((srcW * fit) / 2));
  const height = Math.max(box.h, 2 * Math.round((srcH * fit) / 2));
  return {
    width,
    height,
    left: Math.round(((width - box.w) * x) / 100),
    top: Math.round(((height - box.h) * y) / 100),
  };
}
