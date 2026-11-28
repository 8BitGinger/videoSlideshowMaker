// Downloads the Piper speech engine and the default voice into
// resources/piper, so the packaged app can narrate without a download.
// Skips anything already present. Run with: npm run fetch:piper
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'resources', 'piper');
const ENGINE = 'https://github.com/rhasspy/piper/releases/download/2023.11.14-2/piper_windows_amd64.zip';
// Bundle a public-domain voice so the installer can be shared freely.
const VOICE = 'en_US-kristin-medium';
const voiceBase = `https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/kristin/medium/${VOICE}.onnx`;

async function get(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} for ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

if (!existsSync(path.join(root, 'piper', 'piper.exe'))) {
  console.log('Downloading Piper engine…');
  const zip = await JSZip.loadAsync(await get(ENGINE));
  for (const entry of Object.values(zip.files)) {
    const out = path.join(root, entry.name);
    if (entry.dir) await fs.mkdir(out, { recursive: true });
    else {
      await fs.mkdir(path.dirname(out), { recursive: true });
      await fs.writeFile(out, await entry.async('nodebuffer'));
    }
  }
}

const voiceFile = path.join(root, 'voices', `${VOICE}.onnx`);
if (!existsSync(voiceFile) || !existsSync(`${voiceFile}.json`)) {
  console.log(`Downloading voice ${VOICE} (about 63 MB)…`);
  await fs.mkdir(path.dirname(voiceFile), { recursive: true });
  await fs.writeFile(`${voiceFile}.json`, await get(`${voiceBase}.json`));
  await fs.writeFile(voiceFile, await get(voiceBase));
}
console.log('Piper is ready in resources/piper');
