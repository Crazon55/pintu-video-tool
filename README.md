# Pintu

Upload one clip and get a finished video for every page, each with its own font, colours and layout.

![Twelve videos made from one clip](docs/output.png)

I built the original at Owled Media. Editors used to caption the same clip manually for every page, then wait for the review. 12 pages took 4–5 hours. Now it takes under 8 minutes.

This is a small public version with the main engine. The pages, logos and colours here are placeholders. The original also does captions, transcription and Google Drive uploads.

## What it does

- Renders one clip for up to 12 pages in one go
- Edits the hook, text size, zoom and position for all pages, or just one
- Shows a live preview of every page before you export
- Lets you cancel a render, and downloads the videos as a zip

![Changing the hook for one page](docs/app.png)

## How it works

1. Each page is one line in `shared/presets.js`: layout, font, colours and video shape.
2. `shared/overlay.js` picks the biggest text size that fits, then draws the page. The preview and the export use the same code, so they match.
3. `server/render.js` reads the clip once and splits it to all the pages in a single FFmpeg run. If that fails, it renders the pages one at a time, so one bad page doesn't lose the rest.

## Run it

You need Node.js 20+ and FFmpeg.

```
npm install
npm run server
```

Then in a second terminal:

```
npm run dev
```

Open http://localhost:5173 and choose a video. Run the tests with `npm test`.

## Built with

React, Vite, Node.js, Express, FFmpeg, node-canvas, opentype.js

Made by [Krishna Koushik](https://krishnakoushik.in/portfolio)
