// Run from the repository root with the Playwright browser used by the UI tests.
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { printSleeves } from './tape-art.js';

const sources = {
  logo: 'brand/bentos-white.png',
  globe: 'tape-bentos-orbit.svg',
  attractor: 'tape-attractor-lines.svg',
  fish: 'tape-nori-shark.webp',
  nori: 'tape-nori-cover.webp',
  spacewar: 'tape-spacewar-full.svg',
  physics: 'tape-physics-full.svg',
  nbody: 'tape-nbody-full.svg',
  quantum: 'tape-quantum-full.svg',
  orbitals: 'tape-orbitals-cover.webp',
  box: 'tape-box-field.webp',
  ww: 'tape-ww-cover.webp',
};
const assets = {};
for (const [name, path] of Object.entries(sources)) {
  const type = path.endsWith('svg') ? 'svg+xml' : path.split('.').at(-1);
  assets[name] = 'data:image/' + type + ';base64,' + (await readFile('assets/' + path)).toString('base64');
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ offline: true });
  const prints = await page.evaluate(printSleeves, assets);
  await mkdir('assets/vhs', { recursive: true });
  for (const [name, print] of Object.entries(prints)) {
    await writeFile('assets/vhs/' + name + '.webp', Buffer.from(print, 'base64'));
  }
  console.log(Object.keys(prints).length + ' prints in assets/vhs');
} finally {
  await browser.close();
}
