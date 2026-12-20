// Generates the PWA / favicon assets from a single vector definition.
// Run with: npm run icons
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = path.join(root, 'public');
const iconsDir = path.join(publicDir, 'icons');

const BG = '#1F5C55';
const INK = '#F7F3EC';
const GOLD = '#E4B96B';

function logoSvg({ rounded = true, scale = 1 } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <rect width="512" height="512" rx="${rounded ? 112 : 0}" fill="${BG}"/>
  <g transform="translate(256 256) scale(${scale}) translate(-256 -256)">
    <path d="M170 330V140L342 330V140" fill="none" stroke="${INK}" stroke-width="40" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M170 392H258" fill="none" stroke="${GOLD}" stroke-width="26" stroke-linecap="round"/>
  </g>
</svg>`;
}

async function render(svg, size, outFile) {
  await sharp(Buffer.from(svg), { density: 384 }).resize(size, size).png().toFile(outFile);
}

await mkdir(iconsDir, { recursive: true });
await writeFile(path.join(publicDir, 'logo.svg'), logoSvg({ rounded: true }));

await Promise.all([
  render(logoSvg({ rounded: false }), 192, path.join(iconsDir, 'icon-192.png')),
  render(logoSvg({ rounded: false }), 512, path.join(iconsDir, 'icon-512.png')),
  render(logoSvg({ rounded: false, scale: 0.84 }), 512, path.join(iconsDir, 'icon-maskable-512.png')),
  render(logoSvg({ rounded: false, scale: 0.92 }), 180, path.join(iconsDir, 'apple-touch-icon.png')),
  render(logoSvg({ rounded: true }), 32, path.join(publicDir, 'favicon-32.png')),
  render(logoSvg({ rounded: true }), 16, path.join(publicDir, 'favicon-16.png')),
]);

console.log('Icons generated in', iconsDir);
