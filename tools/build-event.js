#!/usr/bin/env node
// Build data/<event>/items.json and icons from screenshots + a reading file.
// macOS only (uses `sips` to decode and crop images).
//
// usage: node tools/build-event.js <reading.json> <data/event-id>
//
// reading.json:
// [
//   { "image": "/abs/path/shot1.png",           // original screenshot (any format sips reads)
//     "shop": "ショップ名",
//     "items": [ { "name": "...", "cost": 250, "limit": null, "out": false,
//                  "box": [x0, y0, x1, y1] } ] }  // icon box, 0-1 of the image size
// ]
// Items with the same name and cost across screenshots are kept once.
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const [readingPath, outDir] = process.argv.slice(2);
if (!readingPath || !outDir) { console.error('usage: node tools/build-event.js <reading.json> <data/event-id>'); process.exit(1); }
eval(fs.readFileSync(path.join(__dirname, 'snap.js'), 'utf8')); // defines snapBox(img, box)

function size(file) {
  const out = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', file]).toString();
  return [+out.match(/pixelWidth: (\d+)/)[1], +out.match(/pixelHeight: (\d+)/)[1]];
}
function readBmp(file) {
  const b = fs.readFileSync(file), off = b.readUInt32LE(10), w = b.readInt32LE(18), hh = b.readInt32LE(22), h = Math.abs(hh), bpp = b.readUInt16LE(28) / 8;
  const rs = Math.ceil(w * bpp / 4) * 4, d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) { const sy = hh < 0 ? y : h - 1 - y; for (let x = 0; x < w; x++) { const o = off + sy * rs + x * bpp, t = (y * w + x) * 4; d[t] = b[o + 2]; d[t + 1] = b[o + 1]; d[t + 2] = b[o]; d[t + 3] = 255; } }
  return { width: w, height: h, data: d };
}
const keyOf = (n, c) => String(n).replace(/[\s　]/g, '').replace(/[×✕xX]/g, 'x') + '|' + c;

const reading = JSON.parse(fs.readFileSync(readingPath, 'utf8'));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ecs-'));
fs.mkdirSync(path.join(outDir, 'icons'), { recursive: true });
const seen = new Set(), items = [];
reading.forEach((shot, si) => {
  const [W, H] = size(shot.image);
  const bmp = path.join(tmp, si + '.bmp');
  execFileSync('sips', ['-s', 'format', 'bmp', '-Z', '1400', shot.image, '--out', bmp]); // snap works at the size it was tuned for
  const img = readBmp(bmp);
  for (const r of shot.items || []) {
    const key = keyOf(r.name, r.cost); if (seen.has(key)) continue; seen.add(key);
    const id = String(items.length + 1).padStart(3, '0');
    let icon = null;
    if (Array.isArray(r.box)) {
      const b = snapBox(img, r.box);
      const x = Math.round(b[0] * W), y = Math.round(b[1] * H), w = Math.round((b[2] - b[0]) * W), h = Math.round((b[3] - b[1]) * H);
      execFileSync('sips', ['-s', 'format', 'png', '-c', String(h), String(w), '--cropOffset', String(y), String(x), shot.image, '--out', path.join(outDir, 'icons', id + '.png')]);
      icon = `icons/${id}.png`;
    }
    items.push({ id, name: r.name, cost: r.cost, limit: r.limit ?? null, out: !!r.out, shop: shot.shop || '', icon });
  }
});
fs.writeFileSync(path.join(outDir, 'items.json'), JSON.stringify(items, null, 1) + '\n');
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`${items.length} items -> ${outDir}`);
