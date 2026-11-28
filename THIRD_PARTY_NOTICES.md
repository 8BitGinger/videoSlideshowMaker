# Third-party software in SlideForge

SlideForge includes or downloads the components below. Each one keeps its own
license. SlideForge runs ffmpeg and Piper as separate programs.

## Bundled programs

| Component | Version | License | Source code |
| --- | --- | --- | --- |
| FFmpeg (gyan.dev "essentials" build, via ffmpeg-static) | 6.1.1 | GPL-3.0-or-later (license text in `bin/ffmpeg-LICENSE.txt`) | https://ffmpeg.org/download.html, build details: https://www.gyan.dev/ffmpeg/builds/ |
| Piper text-to-speech | 2023.11.14-2 | MIT | https://github.com/rhasspy/piper |
| espeak-ng (bundled with Piper) | — | GPL-3.0-or-later | https://github.com/espeak-ng/espeak-ng |
| ONNX Runtime (bundled with Piper) | — | MIT | https://github.com/microsoft/onnxruntime |

## Voices

The installer includes **Kristin (en_US-kristin-medium)**. It was trained on
public-domain LibriVox recordings (https://huggingface.co/rhasspy/piper-voices).

Other voices download only when you choose them in **Music & voice**.
Their licenses vary, and the app labels voices whose licenses don't allow
commercial use ("personal use only"):

- Kristin, John, Norman: public-domain LibriVox recordings
- Joe: CC0
- Lessac: research / non-commercial license (Blizzard 2013)
- Ryan: CC BY-NC-SA 4.0
- Amy, Jenny, Alan: see each voice's model card on Hugging Face

## Libraries and fonts

- Electron, React, Zustand, Immer, dnd-kit, JSZip, PptxGenJS, highlight.js,
  lucide-react: MIT, ISC or BSD licenses (see each package in `node_modules`).
- Fonts: Inter, Outfit, Space Grotesk, Montserrat, Playfair Display, Fraunces,
  DM Serif Display, Bebas Neue and JetBrains Mono, via Fontsource. All use the
  SIL Open Font License 1.1.

This file is a summary, not legal advice. Check each license before
distributing SlideForge commercially.
