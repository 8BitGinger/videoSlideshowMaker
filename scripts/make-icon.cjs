// Renders build/icon.svg to build/icon.png (512px) and build/icon.ico
// (16–256px, PNG-compressed entries). Run with: npm run icon
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const dir = path.join(__dirname, '..', 'build');
const svg = fs.readFileSync(path.join(dir, 'icon.svg'), 'utf8');

/** Render the SVG once at 512px; smaller sizes are scaled down from it. */
async function render(win) {
  const html = `<html><body style="margin:0;background:transparent">${svg.replace('<svg ', '<svg style="display:block;width:512px;height:512px" ')}</body></html>`;
  // capturePage() fails for transparent offscreen windows; the paint event
  // delivers the frame with its alpha channel instead.
  let latest = null;
  win.webContents.on('paint', (_e, _dirty, image) => (latest = image));
  await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
  await new Promise((r) => setTimeout(r, 600));
  win.webContents.invalidate();
  await new Promise((r) => setTimeout(r, 300));
  if (!latest) throw new Error('No frame was painted');
  return latest.resize({ width: 512, height: 512, quality: 'best' });
}

function ico(images) {
  const header = Buffer.alloc(6 + images.length * 16);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, png }, i) => {
    const e = 6 + i * 16;
    header.writeUInt8(size >= 256 ? 0 : size, e);
    header.writeUInt8(size >= 256 ? 0 : size, e + 1);
    header.writeUInt16LE(1, e + 4);
    header.writeUInt16LE(32, e + 6);
    header.writeUInt32LE(png.length, e + 8);
    header.writeUInt32LE(offset, e + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...images.map((i) => i.png)]);
}

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 512, height: 512, useContentSize: true, transparent: true, frame: false, webPreferences: { offscreen: true } });
  const big = await render(win);
  fs.writeFileSync(path.join(dir, 'icon.png'), big.toPNG());
  const images = [16, 24, 32, 48, 64, 128, 256].map((size) => ({ size, png: big.resize({ width: size, height: size, quality: 'best' }).toPNG() }));
  fs.writeFileSync(path.join(dir, 'icon.ico'), ico(images));
  console.log('icon.png and icon.ico written');
  app.quit();
});
