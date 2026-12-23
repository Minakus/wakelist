// Author: Minakus
// Records docs/demo.gif: the sample ZIP is dropped on the real page. Needs Chrome or Edge, and ffmpeg on the PATH.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { openPage } = require('./chrome.js');

const ROOT = path.join(__dirname, '..');
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// A stand-in for the mouse pointer and the file, because a headless browser draws neither.
const POINTER = `(() => {
  const box = document.createElement('div');
  box.id = 'pointer';
  box.innerHTML = '<svg width="150" height="90"><rect x="14" y="10" width="46" height="56" rx="4" fill="#fff" stroke="#0e2838" stroke-width="2"/><path d="M37 10v30" stroke="#0e2838" stroke-width="4" stroke-dasharray="4 4"/><rect x="30" y="40" width="14" height="14" rx="2" fill="#ffc02e" stroke="#0e2838" stroke-width="2"/><text x="4" y="84" font-family="Segoe UI, sans-serif" font-size="14" fill="#0e2838">demo-repo.zip</text><path d="M44 48l0 24 6-6 5 11 5-2-5-11 8 0z" fill="#0e2838" stroke="#fff" stroke-width="1.5"/></svg>';
  Object.assign(box.style, { position: 'fixed', zIndex: 9, pointerEvents: 'none', left: 0, top: 0 });
  document.body.append(box);
})()`;

async function main() {
  const frames = fs.mkdtempSync(path.join(os.tmpdir(), 'wakelist-gif-'));
  const page = await openPage(pathToFileURL(path.join(ROOT, 'index.html')).href, { width: 1200, height: 860 });
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
  await page.evaluate(`document.documentElement.style.scrollbarWidth = 'none'; ${POINTER}`);
  const shots = [];
  const shoot = async (hold) => {
    const file = path.join(frames, `${String(shots.length).padStart(3, '0')}.png`);
    await page.screenshot(file);
    shots.push({ file, hold });
  };
  const moveTo = (x, y) => page.evaluate(`document.getElementById('pointer').style.transform = 'translate(${x}px, ${y}px)'`);

  await moveTo(1010, 700);
  await shoot(0.7);
  for (let i = 1; i <= 14; i++) {
    const t = i / 14;
    const ease = t * t * (3 - 2 * t);
    const [x, y] = [1010 - 330 * ease, 700 - 500 * ease];
    await moveTo(x, y);
    if (i === 6) await page.drag('dragEnter', 700, 300, []);
    await shoot(i === 14 ? 0.4 : 0.05);
  }
  await page.evaluate('document.getElementById("pointer").remove()');
  await page.drop([path.join(ROOT, 'examples/demo-repo.zip')], 700, 250);
  await page.until('!document.getElementById("answer").hidden');
  // Step the sun animation by hand so every frame is caught.
  await page.evaluate('for (const a of document.getAnimations()) a.pause()');
  for (let ms = 0; ms <= 1250; ms += 50) {
    await page.evaluate(`for (const a of document.getAnimations()) a.currentTime = ${ms}`);
    await shoot(0.06);
  }
  await page.evaluate('for (const a of document.getAnimations()) a.finish()');
  await pause(100);
  await shoot(4);
  await page.close();

  const list = path.join(frames, 'list.txt');
  const quoted = shots.map(({ file, hold }) => `file '${file.replaceAll('\\', '/')}'\nduration ${hold}`);
  fs.writeFileSync(list, `${quoted.join('\n')}\nfile '${shots.at(-1).file.replaceAll('\\', '/')}'\n`);
  const filter = 'fps=20,scale=900:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=none';
  const gif = path.join(ROOT, 'docs/demo.gif');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-vf', filter, gif]);
  fs.copyFileSync(shots.at(-1).file, path.join(ROOT, 'docs/result.png'));
  fs.rmSync(frames, { recursive: true, force: true });
  console.log(`docs/demo.gif ${Math.round(fs.statSync(gif).size / 1024)} KB`);
}

main();
