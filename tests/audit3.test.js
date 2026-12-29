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
    'a linked hook in a moved folder': await scan({ '.git/config': '[core]\nhooksPath = tools\n', 'tools/pre-commit': '# nothing' }, { links: ['tools/pre-push'] }),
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
  const blocked = t.mock.method(fs, 'readdirSync', (at, ...rest) => { if (path.basename(at) === 'work') throw Object.assign(new Error('no'), { code: 'EACCES' }); return real(at, ...rest); });
  const { files, ...rest } = openFolder(dir);
  // Undo now, not after the test: the clean-up hook runs first, and rmSync in Node 22 reads folders with Buffer paths.
  blocked.mock.restore();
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

test('the terminal example in the README is what the command prints', () => {
  const root = path.join(__dirname, '..');
  const [, target, block] = fs.readFileSync(path.join(root, 'README.md'), 'utf8').match(/```sh\nnode cli\.js (examples\/\S+)\n```\n\n```\n([^]*?)\n```/);
  const pattern = block.split('...').map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^]*?');
  assert.match(cli(path.join(root, target)).stdout, new RegExp(`^${pattern}`));
});

const gates = async (tree) => Object.fromEntries((await scan({ '.git/HEAD': 'x', '.git/hooks/pre-commit': 'echo old', ...tree })).findings.map((f) => [f.command, /^Git skips this hook/.test(f.gate)]));

test('hooks that git skips because of core.hooksPath say so', async () => {
  const hooks = { 'one/pre-commit': 'echo one', 'two/pre-commit': 'echo two' };
  const set = (...values) => ({ ...hooks, '.git/config': `[core]\n${values.map((v) => `hooksPath = ${v}\n`).join('')}` });
  assert.deepStrictEqual(await gates(hooks), { 'echo old': false });
  assert.deepStrictEqual(await gates(set('one')), { 'echo old': true, 'echo one': false });
  assert.deepStrictEqual(await gates(set('one', 'two')), { 'echo old': true, 'echo one': true, 'echo two': false });
  assert.deepStrictEqual(await gates(set('one', '.git/hooks')), { 'echo old': false, 'echo one': true });
  assert.deepStrictEqual(await gates({ ...set('one'), '.git/x': '[core]\nhooksPath = two\n', '.git/config': '[include]\npath = x\n' }), { 'echo old': true, 'echo two': false });
  const { findings } = await scan({ '.git/hooks/pre-commit': 'echo old', ...set('one') });
  assert.match(findings[0].note, /core\.hooksPath in \.git\/config, line 2, sends git to "one", so git skips this hook\.$/);
});

test('a hook is not called skipped when that is not certain', async () => {
  const two = { 'two/pre-commit': 'echo two' };
  const moved = '[core]\nhooksPath = two\n';
  assert.strictEqual((await gates({ ...two, '.git/x': moved, '.git/config': '[includeIf "gitdir:/x/"]\npath = x\n' }))['echo old'], false);
  assert.strictEqual((await gates({ ...two, '.git/y': moved, '.git/x': '[include]\npath = y\n', '.git/config': '[includeIf "gitdir:/x/"]\npath = x\n' }))['echo old'], false);
  assert.strictEqual((await gates({ ...two, '.git/config': '', '.git/config.worktree': moved }))['echo old'], false);
  // An absolute path or a link can lead back to .git/hooks.
  for (const value of ['C:/p/.git/hooks', '/p/.git/hooks', 'link', '']) assert.deepStrictEqual(await gates({ 'pre-push': 'echo no', '.git/config': `[core]\nhooksPath = ${value}\n` }), { 'echo old': false }, value);
  assert.strictEqual((await gates({ 'one/pre-commit': 'echo one', '.git/config': '[core]\nhooksPath = one\nhooksPath = /p/.git/hooks\n' }))['echo old'], false);
  const { findings } = await scan({ ...two, '.git/hooks/pre-commit': 'echo old', '.git/x': moved, '.git/config': '[includeIf "gitdir:/x/"]\npath = x\n' });
  assert.match(findings[0].note, /sends git to "two"\. Loaded by \.git\/config, line 2, if a condition is met\. If that is another folder, git skips this hook\.$/);
  assert.match(findings[1].note, /^Chosen by core\.hooksPath in \.git\/x, line 2\. Loaded by .* if a condition is met\.$/);
});

test('GitHub addresses of folders and files lead to the branch, other pages are explained', async (t) => {
  assert.deepStrictEqual(Wakelist.parseRepo('git@github.com:a/b.git'), { owner: 'a', repo: 'b', branches: ['HEAD'] });
  for (const input of ['https://github.com/a/b/issues/3', 'github.com/a/b/pull/7/files', 'https://github.com/a/b/commit/0123']) assert.throws(() => Wakelist.parseRepo(input), /one page of a\/b.*github\.com\/a\/b/);
  assert.throws(() => Wakelist.parseRepo('https://github.com/a/b/tree/%E0%A4%A'), /does not look like/);
  const asked = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    asked.push(url);
    const branch = decodeURIComponent(url.match(/trees\/([^?]+)/)?.[1] ?? '');
    if (url.startsWith('https://raw.')) return new Response(PACKAGE);
    if (!['main', 'feature/x', 'tür#1', 'HEAD'].includes(branch)) return new Response('', { status: 404 });
    return Response.json({ tree: [{ type: 'blob', mode: '100644', path: 'package.json', size: PACKAGE.length }] });
  });
  for (const [address, branch] of Object.entries({ 'tree/main': 'main', 'tree/main/img': 'main', 'blob/main/src/a%20b.js#L3': 'main', 'tree/feature/x': 'feature/x', 'tree/feature/x/docs/': 'feature/x', 'tree/t%C3%BCr%231': 'tür#1' })) {
    asked.length = 0;
    const { files, ...rest } = await Wakelist.openGitHub(`https://github.com/a/b/${address}`);
    const report = await Wakelist.scan(files, rest);
    assert.strictEqual(report.findings.length, 1, address);
    assert.ok(report.unchecked.some((u) => u === `Branches other than "${branch}".`), address);
    assert.ok(asked.at(-1).endsWith(`/a/b/${branch.split('/').map(encodeURIComponent).join('/')}/package.json`), asked.at(-1));
  }
  await assert.rejects(Wakelist.openGitHub('https://github.com/a/b/tree/gone/x'), /no public repository or branch/);
});

test('a shared Husky file that cannot be read does not end the whole check', async () => {
  const stub = '#!/usr/bin/env sh\n. "$(dirname "$0")/h"';
  const report = await scan({
    'package.json': PACKAGE,
    '.git/config': '[core]\nhooksPath = .husky/_\n',
    '.husky/_/pre-commit': stub,
    '.husky/_/h': '# x\n' + ' '.repeat(3 * 1024 * 1024),
  });
  assert.deepStrictEqual(report.findings.map((f) => f.path), ['package.json']);
  assert.deepStrictEqual(report.unread.map((u) => u.path), ['.husky/_/h']);
});
