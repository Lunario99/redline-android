// Renders the Redline brand mark (white ECG pulse on a red tile, graphite
// ground) into the source images @capacitor/assets expands into every density.
const sharp = require('sharp');
const path = require('path');
const fs = require('fs');
const out = path.join(__dirname, '..', 'resources');
fs.mkdirSync(out, { recursive: true });

const ECG = 'M2 12h4l2-6 4 12 2-6h6'; // same path as the in-app .brand .pulse mark

// A red rounded tile with the white ECG mark, sized to `tile`, centered on `size`.
function tile(size, tile, radius, stroke) {
  const o = (size - tile) / 2;               // tile offset
  const s = (tile * 0.62) / 20;              // scale ECG (~62% of tile), path spans x2..22
  const tx = size / 2 - 12 * s, ty = size / 2 - 12 * s;
  return `
    <defs>
      <linearGradient id="red" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#FF3B5C"/>
        <stop offset="1" stop-color="#C81E3A"/>
      </linearGradient>
    </defs>
    <rect x="${o}" y="${o}" width="${tile}" height="${tile}" rx="${radius}" fill="url(#red)"/>
    <g transform="translate(${tx},${ty}) scale(${s})">
      <path d="${ECG}" fill="none" stroke="#FFFFFF" stroke-width="${stroke / s}"
            stroke-linecap="round" stroke-linejoin="round"/>
    </g>`;
}

function graphite(size) {
  return `
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#20242C"/>
        <stop offset="1" stop-color="#0E0F12"/>
      </linearGradient>
    </defs>
    <rect width="${size}" height="${size}" fill="url(#g)"/>`;
}

function svg(size, inner) {
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${inner}</svg>`);
}

async function png(name, size, inner) {
  await sharp(svg(size, inner)).png().toFile(path.join(out, name));
  console.log('  wrote', name);
}

(async () => {
  // Full icon (legacy / fallback): graphite ground + centered red tile.
  await png('icon.png', 1024, graphite(1024) + tile(1024, 680, 150, 44));
  // Adaptive foreground: tile only (transparent), inside the 66% safe zone.
  await png('icon-foreground.png', 1024, tile(1024, 620, 140, 42));
  // Adaptive background: graphite fill.
  await png('icon-background.png', 1024, graphite(1024));
  // Splash: small centered mark on graphite (center-cropped across sizes).
  await png('splash.png', 2732, graphite(2732) + tile(2732, 760, 170, 52));
  await png('splash-dark.png', 2732, graphite(2732) + tile(2732, 760, 170, 52));
  console.log('assets generated');
})();
