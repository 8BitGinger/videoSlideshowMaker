# SlideForge

A desktop app for building animated slideshows and exporting them as MP4 video
or PowerPoint. Electron + React + TypeScript.

## Run it

```bash
npm install
npm run dev        # editor with hot reload
npm run build      # production build into out/
npm start          # run the production build
npm run typecheck
```

## Build the Windows installer

```bash
npm run dist       # → release/SlideForge-Setup-<version>.exe
npm run dist:dir   # unpacked app only, in release/win-unpacked (faster, for testing)
npm run icon       # re-render build/icon.png + icon.ico from build/icon.svg
```

`dist` first runs `scripts/fetch-piper.mjs`, which downloads the Piper speech
engine and the public-domain Kristin voice into `resources/piper` (about 100 MB,
git-ignored) so they ship inside the installer. ffmpeg comes from the
`ffmpeg-static` package. The installer is about 220 MB and isn't code-signed,
so Windows SmartScreen will warn the first time it runs. It registers `.sforge`
files to open in SlideForge.

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for the licenses of the
bundled components (ffmpeg and espeak-ng are GPL-3; the voices vary).

## Features

**Getting started**
- A Welcome screen with a **Learn SlideForge** tutorial deck (each step shows a
  miniature of the editor with the relevant area glowing), plus templates:
  feature showcase, pitch deck, and vertical social reel.
- **From an outline:** paste headings and bullets to get finished slides.
  `# Heading`, `- bullet`, `> quote` / `— Name`, `# 87% of people…` (big number),
  and `Say: …` (narration script) are all recognised. Try
  [examples/community-garden-outline.md](examples/community-garden-outline.md)
  with **Open a file…** in the outline dialog. It uses every kind of slide, and
  the installer puts it in `resources/examples` in the install folder.
- **Photo slideshow:** pick a folder (or drop one on the slide list). Each photo
  gets its own slide with pan and zoom, mixed transitions, an optional title slide
  and captions from file names, and "show whole photo" over a blurred copy.
- Autosave every 30 seconds with crash recovery, offered on the Welcome screen.

**Editing**
- **Slide strip:** drag to reorder. Right-click to duplicate, skip or delete.
- **Canvas:** snapping guides, marquee and multi-select, resize and rotate
  handles, inline text editing, drag and drop or paste of media, align and
  distribute.
- **Layouts:** 17, plus a blank free-form canvas. Switching layouts keeps your content.
- **Elements:** text, image (Ken Burns), video, shapes, animated charts, tables,
  code (typewriter), and bullet lists that build in one item at a time.
- **Animation and timing:** entrance, exit and loop effects for each element, a
  timeline for each slide, 12 transitions, and animated backgrounds.
- **Looks:** 9 one-click themes with brand overrides.

**Audio**
- Sound effects generated in code, and background music with fades.
- **Narration:** offline text-to-speech with Piper. Type a script in a slide's
  Narration box and click **Generate voice**, or use **Narrate all slides**.
  Music is automatically lowered under the voice, and slides can lengthen to fit.

**Output**
- **Preview** (F5) with music, narration and effects.
- **MP4:** 720p, 1080p or 4K at 24, 30 or 60 fps, in 16:9 or 9:16.
- **PowerPoint:** each slide is a pixel-perfect picture. Animated slides become
  video clips that play automatically, with PowerPoint's closest matching
  transitions, auto-advance, and speaker notes.

## How rendering works

Everything on a slide is a pure function of time (`src/shared/anim.ts`,
`src/shared/timeline.ts`). The editor canvas, the preview player and the
exporters all render the same React components (`src/renderer/src/stage/`), so
what you see is what you export.

For export, a hidden offscreen Electron window loads the renderer in `#render`
mode (`src/renderer/src/render/RenderHarness.tsx`). The main process
(`src/main/export-mp4.ts`) steps it frame by frame: it sets the exact time, seeks
any videos, captures the frame, and pipes the raw pixels to ffmpeg. Then it mixes:

- the generated sound effects (`src/shared/sfx.ts`)
- the narration
- the music, ducked with a volume curve shared with the preview
- the video-clip audio

`src/main/export-pptx.ts` reuses the same renderer for slide pictures and
clips. It builds the deck with PptxGenJS, then patches the slide XML to add
transitions and the video autoplay timing.

## Layout

```
src/shared/     data model, themes, layouts, templates, outline parser, photo
                slideshow, animation math, timeline, sound effects, voices
src/main/       Electron main: windows, project files + autosave, media
                protocol, MP4 and PPTX export, Piper TTS
src/preload/    the window.sf bridge
src/renderer/   React editor (editor/), slide renderer (stage/), export page (render/)
scripts/        icon generation, Piper download for packaging
examples/       a sample outline to try with "New from outline"
```

## Self-checks

The main process accepts `SF_SMOKE` for automated checks during development:

```bash
SF_SMOKE="snapshot|out.png" npm start                    # screenshot the editor
SF_SMOKE="export|out.mp4|1280|720" npm start              # export the current deck
SF_SMOKE="pptx|out.pptx|1280|720" npm start               # export PowerPoint
SF_SMOKE="eval|<js expression>" npm start                 # run JS in the editor, print the result
```
