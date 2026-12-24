// Author: Minakus
// Found by an independent review: results that looked like an all-clear, or told more than was known.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const Wakelist = require('../core/all.js');
const { openFolder } = require('../cli.js');
const { filesFrom, makeZip } = require('./helpers.js');

const PACKAGE = '{"scripts":{"postinstall":"echo demo"}}';
const scan = (tree, rest) => Wakelist.scan(filesFrom(tree), rest);
const scanZip = async (bytes) => { const { files, ...rest } = await Wakelist.openZip(new Blob([bytes])); return Wakelist.scan(files, rest); };
const cli = (...args) => spawnSync(process.execPath, [path.join(__dirname, '../cli.js'), ...args], { encoding: 'utf8' });
const tempFolder = (t) => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wakelist audit ü ')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; };

test('a file with commands that cannot be read changes the headline', async () => {
  const cases = {
    'bzip2 in a ZIP': await scanZip(makeZip([['package.json', PACKAGE]], (h) => { h.method = 12; })),
    'LZMA in a ZIP': await scanZip(makeZip([['package.json', PACKAGE]], (h) => { h.method = 14; })),
    'a second name in a ZIP': await scanZip(makeZip([['package.json', PACKAGE]], (h) => { h.localName = Buffer.from('other.json'); })),
    'conflict marks': await scan({ 'package.json': `<<<<<<< HEAD\n${PACKAGE}\n=======\n{}\n>>>>>>> x\n` }),
    'cut off': await scan({ 'package.json': PACKAGE.slice(0, 20) }),
    'too large': await scan({ 'package.json': PACKAGE + ' '.repeat(Wakelist.limits.configBytes) }),
    'a program that writes settings': await scan({ 'husky.config.js': 'module.exports = {}' }),
    'a link': await scan({ 'a.txt': 'x' }, { links: ['.vscode'] }),
    'git settings from outside': await scan({ '.git/config': '[include]\npath = /etc/x\n' }),
  };
  for (const [name, report] of Object.entries(cases)) {
    assert.deepStrictEqual(report.findings, [], name);
    assert.strictEqual(report.unread.length, 1, name);
    assert.match(Wakelist.summary(report), /^1 file could not be fully checked\. In the rest, no command/, name);
  }
  assert.deepStrictEqual(cases['cut off'].unread, [{ path: 'package.json', lanes: ['install', 'commit'] }]);
  const both = await scan({ 'package.json': PACKAGE, 'a/package.json': '{', 'b/package.json': '{' });
  assert.match(Wakelist.summary(both), /^Found 1 command .* 2 files could not be fully checked\.$/);
  assert.match(Wakelist.toMarkdown('x', both), /2 files could not be fully checked/);
});

test('a folder or file list that was only partly read is said first, and nothing is "not found"', async (t) => {
  const dir = tempFolder(t);
  fs.mkdirSync(path.join(dir, 'work'));
  fs.writeFileSync(path.join(dir, 'a.txt'), 'x');
  const real = fs.readdirSync;
  t.mock.method(fs, 'readdirSync', (at, ...rest) => { if (path.basename(at) === 'work') throw Object.assign(new Error('no'), { code: 'EACCES' }); return real(at, ...rest); });
  const { files, ...rest } = openFolder(dir);
  const report = await Wakelist.scan(files, rest);
  assert.match(Wakelist.summary(report), /^Part of the project could not be read\. In the rest, no command/);
  assert.deepStrictEqual(report.notFound, []);
  assert.ok(report.unchecked.includes('work/: the folder could not be read (EACCES).'));
});

test('the exit code is 0 only when everything needed was read', (t) => {
  const dir = tempFolder(t);
  const file = (name, bytes) => { const at = path.join(dir, name); fs.writeFileSync(at, bytes); return at; };
  assert.strictEqual(cli(file('clean.zip', makeZip([['a.txt', 'x']]))).status, 0);
  const hidden = file('hidden.zip', makeZip([['package.json', PACKAGE]], (h) => { h.method = 12; }));
  assert.strictEqual(cli(hidden).status, 2);
  const json = cli(hidden, '--json');
  assert.strictEqual(json.status, 2);
  assert.deepStrictEqual(JSON.parse(json.stdout).unread.map((u) => u.path), ['package.json']);
  assert.strictEqual(cli(file('both.zip', makeZip([['package.json', PACKAGE], ['.vscode/tasks.json', '{']]))).status, 1);
});

test('the command refuses what it does not understand', (t) => {
  const dir = tempFolder(t);
  const zip = path.join(dir, 'a.zip');
  fs.writeFileSync(zip, makeZip([['a.txt', 'x']]));
  fs.writeFileSync(path.join(dir, 'none.zip'), makeZip([]));
  fs.writeFileSync(path.join(dir, 'folders.zip'), makeZip([['a/', '']]));
  fs.mkdirSync(path.join(dir, 'empty/inner'), { recursive: true });
  const refused = { [/--jsno/]: [zip, '--jsno'], [/-j/]: ['-j', zip], [/json/]: [zip, '--json=yes'], [/one folder or ZIP at a time/]: [zip, zip], [/That folder has no files in it/]: [path.join(dir, 'empty')], [/This ZIP has no files in it/]: [path.join(dir, 'none.zip')], [/ZIP has no files/]: [path.join(dir, 'folders.zip')] };
  for (const [message, args] of Object.entries(refused)) {
    const result = cli(...args);
    assert.strictEqual(result.status, 2, args.join(' '));
    assert.match(result.stderr, new RegExp(message.slice(1, -1)));
    assert.strictEqual(result.stdout, '');
  }
  for (const args of [['-h'], ['--help'], [zip, '--help']]) {
    assert.strictEqual(cli(...args).status, 0);
    assert.match(cli(...args).stdout, /^Usage/);
  }
  assert.strictEqual(cli('--json', '--', zip).status, 0);
});
