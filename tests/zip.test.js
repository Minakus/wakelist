// Author: Minakus
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const Wakelist = require('../core/all.js');
const { makeZip } = require('./helpers.js');

const PACKAGE = '{"scripts":{"postinstall":"echo demo"}}';
const open = (bytes) => Wakelist.openZip(new Blob([bytes]));
const scanZip = async (bytes) => { const { files, notes } = await open(bytes); return Wakelist.scan(files, { notes }); };

test('reads a project out of its wrapper folder, but keeps a lone dot folder', async () => {
  const wrapped = await scanZip(makeZip([['proje ü-main/package.json', PACKAGE], ['proje ü-main/a b.txt', 'x']]));
  assert.strictEqual(wrapped.findings[0].path, 'package.json');
  const dots = await open(makeZip([['.vscode/tasks.json', '{}']]));
  assert.strictEqual(dots.files[0].path, '.vscode/tasks.json');
});

test('empty, cut, random and ZIP64 files get a clear message', async () => {
  const good = makeZip([['package.json', PACKAGE]]);
  await assert.rejects(open(Buffer.alloc(0)), /empty/);
  await assert.rejects(open(Buffer.from('hello')), /not a ZIP/);
  await assert.rejects(open(good.subarray(0, 60)), /not a ZIP|cut short/);
  await assert.rejects(open(good.subarray(20)), /damaged/);
  const large = Buffer.from(good);
  large.writeUInt16LE(0xFFFF, large.length - 12);
  await assert.rejects(open(large), /ZIP64/);
});

test('files of every size come out whole, wherever they lie in the ZIP', async () => {
  const noise = (n) => Buffer.from(Array.from({ length: n }, (_, i) => (i * i * 31 + i * 7 + n) % 251));
  const entries = [0, 1, 300, 65000, 65536, 65537, 200000, 5, ...Array.from({ length: 900 }, (_, i) => i)].map((n, i) => [`${i}.bin`, noise(n)]);
  const { files } = await open(makeZip(entries));
  const read = await Promise.all(files.toReversed().map(async (f) => Buffer.from(await f.read())));
  read.reverse().forEach((bytes, i) => assert.ok(bytes.equals(entries[i][1]), entries[i][0]));
});

test('a password protected ZIP is refused, a partly protected one is reported', async () => {
  const lock = (h, name) => { if (name === 'package.json') h.flags |= 1; };
  await assert.rejects(open(makeZip([['package.json', PACKAGE]], lock)), /password protected/);
  const report = await scanZip(makeZip([['package.json', PACKAGE], ['a.txt', 'x']], lock));
  assert.ok(report.unchecked.includes('package.json: it is password protected.'));
});

test('an entry that lies about its size, or damaged data, is stopped and reported', async () => {
  const lie = await scanZip(makeZip([['package.json', `${PACKAGE}${' '.repeat(5e6)}`]], (h) => { h.size = 40; }));
  assert.match(lie.unchecked[0], /more than the ZIP says/);
  const bytes = makeZip([['package.json', PACKAGE]]);
  bytes.fill(0xFF, 42, 60);
  assert.match((await scanZip(bytes)).unchecked[0], /damaged inside/);
});

test('total unpacked size has a limit', async () => {
  const before = Wakelist.zipLimits.inflatedBytes;
  Wakelist.zipLimits.inflatedBytes = 10;
  const report = await scanZip(makeZip([['package.json', PACKAGE]])).finally(() => { Wakelist.zipLimits.inflatedBytes = before; });
  assert.match(report.unchecked[0], /more than this tool will read/);
});

test('double names and disagreeing names are reported', async () => {
  const twice = await scanZip(makeZip([['package.json', '{}'], ['package.json', PACKAGE]]));
  assert.strictEqual(twice.findings.length, 1);
  assert.match(twice.unchecked[0], /more than once/);
  const other = await scanZip(makeZip([['package.json', PACKAGE]], (h) => { h.localName = Buffer.from('other.json'); }));
  assert.match(other.unchecked[0], /second name, "other.json"/);
});

test('the sample ZIP is up to date and shows one command per step', async () => {
  require('../examples/demo-files.js');
  const { files } = await open(fs.readFileSync(path.join(__dirname, '../examples/demo-repo.zip')));
  const contents = await Promise.all(files.map(async (f) => [f.path, Buffer.from(await f.read()).toString()]));
  assert.deepStrictEqual(Object.fromEntries(contents), Wakelist.demoFiles);
  const { findings } = await Wakelist.scan(files);
  assert.deepStrictEqual(findings.map((f) => [f.lane, f.command]), [['open', 'echo demo'], ['install', 'echo demo'], ['commit', 'echo demo']]);
});

test('the command line reads folders with spaces, skips links and sets its exit code', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wakelist test ü '));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const run = (...args) => spawnSync(process.execPath, [path.join(__dirname, '../cli.js'), ...args], { encoding: 'utf8' });
  assert.strictEqual(run(root).status, 2);
  fs.writeFileSync(path.join(root, 'a.txt'), 'x');
  assert.strictEqual(run(root).status, 0);
  fs.writeFileSync(path.join(root, 'package.json'), PACKAGE);
  fs.symlinkSync(root, path.join(root, 'loop'), 'junction');
  const result = run(root, '--json');
  assert.strictEqual(result.status, 1);
  const report = JSON.parse(result.stdout);
  assert.strictEqual(report.findings[0].command, 'echo demo');
  assert.ok(report.unchecked.some((u) => u.startsWith('1 link(s)')));
  assert.strictEqual(run(path.join(root, 'missing')).status, 2);
  assert.strictEqual(run().status, 2);
});
