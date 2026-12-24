// Author: Minakus
// Opens the real page in a local Chrome or Edge. Skipped when there is none; set CHROME to choose one.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { findChrome, openPage } = require('../tools/chrome.js');
const { makeZip } = require('./helpers.js');

const ROOT = path.join(__dirname, '..');
const SAMPLE = path.join(ROOT, 'examples/demo-repo.zip');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const skip = findChrome() ? false : 'no Chrome or Edge found';
const commands = 'JSON.stringify([...document.querySelectorAll(".lane")].map((l) => [...l.querySelectorAll(".command")].map((c) => c.textContent)))';
const answered = '!document.getElementById("answer").hidden';
const problems = (page) => page.messages.filter((m) => m.method === 'Runtime.exceptionThrown' || (m.method === 'Log.entryAdded' && m.params.entry.level === 'error'));

test('opened from disk: a dropped ZIP fills the three steps, a dropped folder is explained', { skip }, async (t) => {
  const page = await openPage(pathToFileURL(path.join(ROOT, 'index.html')).href);
  t.after(page.close);
  await page.drop([SAMPLE]);
  await page.until(answered);
  assert.strictEqual(await page.evaluate(commands), '[["echo demo"],["echo demo"],["echo demo"]]');
  await page.drop([path.join(ROOT, 'core')]);
  await page.until('document.getElementById("status").textContent.includes("Choose a folder")');
  await page.drop([SAMPLE, SAMPLE]);
  await page.until('document.getElementById("status").textContent.includes("one folder or ZIP at a time")');

  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'wakelist-unread-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  const unread = path.join(folder, 'bzip2.zip');
  fs.writeFileSync(unread, makeZip([['package.json', '{"scripts":{"postinstall":"echo demo"}}']], (h) => { h.method = 12; }));
  await page.drop([unread]);
  await page.until(answered);
  assert.match(await page.evaluate('document.getElementById("summary").textContent'), /^1 file could not be fully checked/);
  assert.strictEqual(await page.evaluate('[...document.querySelectorAll(".suns i")].map((sun) => sun.textContent).join()'), ',?,?');
  assert.match(await page.evaluate('document.getElementById("lanes").innerText'), /No command found that starts when you open[^]*Not fully checked[^]*Not fully checked/);

  await page.evaluate('document.getElementById("sample").click()');
  await page.until('document.getElementById("project").textContent.startsWith("Sample")');
  await page.until(answered);
  assert.deepStrictEqual(problems(page), []);
});

test('opened from a web server: a dropped folder is read, .git included, and nothing leaves the page', { skip }, async (t) => {
  const project = fs.mkdtempSync(path.join(os.tmpdir(), 'wakelist page ü '));
  const write = (name, text) => { fs.mkdirSync(path.dirname(path.join(project, name)), { recursive: true }); fs.writeFileSync(path.join(project, name), text); };
  write('.git/hooks/pre-commit', 'echo demo');
  write('package.json', JSON.stringify({ scripts: { prepare: '<img src=x onerror=alert(1)>' } }));
  write('node_modules/x/package.json', '{"scripts":{"install":"echo no"}}');
  const asked = [];
  const server = http.createServer((request, response) => {
    asked.push(request.method);
    const file = path.join(ROOT, request.url === '/' ? 'index.html' : request.url);
    if (!fs.existsSync(file)) { response.writeHead(404).end(); return; }
    response.setHeader('content-type', TYPES[path.extname(file)] ?? 'application/octet-stream');
    response.end(fs.readFileSync(file));
  }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const page = await openPage(`http://127.0.0.1:${server.address().port}/#gh=a/b`);
  t.after(async () => { await page.close(); server.close(); fs.rmSync(project, { recursive: true, force: true }); });

  assert.strictEqual(await page.evaluate('document.getElementById("repo").value'), 'a/b');
  const before = page.messages.filter((m) => m.method === 'Network.requestWillBeSent').length;
  await page.drop([project]);
  await page.until(answered);
  assert.strictEqual(await page.evaluate(commands), JSON.stringify([[], ['<img src=x onerror=alert(1)>'], ['echo demo']]));
  assert.strictEqual(await page.evaluate('document.querySelectorAll("img").length'), 0);
  assert.strictEqual(page.messages.filter((m) => m.method === 'Network.requestWillBeSent').length, before);
  assert.ok(asked.every((method) => method === 'GET'));

  const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'wakelist-empty-'));
  t.after(() => fs.rmSync(empty, { recursive: true, force: true }));
  await page.drop([empty]);
  await page.until('document.getElementById("status").textContent.includes("no files")');
});
