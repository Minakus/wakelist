// Author: Minakus
// Ways a project could hide a command, or fake or break the report. All of them were real bugs once.
const test = require('node:test');
const assert = require('node:assert');
const Wakelist = require('../core/all.js');
const { filesFrom, makeZip } = require('./helpers.js');

const scan = (tree, options) => Wakelist.scan(filesFrom(tree), options);
const shown = (report) => report.findings.map((f) => f.command);
const isNotFound = (report, id) => report.notFound.some((r) => r.title === Wakelist.rules.find((rule) => rule.id === id).title);
const FOLDER_OPEN = { runOptions: { runOn: 'folderOpen' } };
const tasks = (file) => scan({ '.vscode/tasks.json': JSON.stringify(file) });
const tag = (text) => [...text].map((c) => String.fromCodePoint(0xE0000 + c.charCodeAt(0))).join('');

test('names such as "constructor" do not break the report', async () => {
  const report = await scan({ '.claude/settings.json': '{"hooks":{"constructor":[{"hooks":[{"command":"echo demo"}]}]}}', '.husky/constructor': 'echo no', '.husky/__proto__': 'echo no' });
  assert.deepStrictEqual(shown(report), ['echo demo']);
  assert.match(Wakelist.toText('x', report) + Wakelist.toMarkdown('x', report), /event: constructor/);
});

test('git settings: included files are reported, comments and joined lines are understood', async () => {
  const included = await scan({ '.git/config': '[include]\n path = extra\n', '.git/extra': '[core]\n fsmonitor = echo demo\n' });
  assert.ok(included.unchecked.some((u) => u.startsWith('.git/config: it loads more settings')));
  assert.ok(!isNotFound(included, 'git-fsmonitor'));
  assert.deepStrictEqual(shown(await scan({ '.git/config': '[core]\n\tfsmonitor = false # off\n' })), []);
  assert.deepStrictEqual(shown(await scan({ '.git/config': '[core] fsmonitor = echo \\\ndemo "# kept" ; dropped\n' })), ['echo demo # kept']);
});

test('tasks: per-system lists, values from the top of the file, and tasks from elsewhere', async () => {
  assert.deepStrictEqual(shown(await tasks({ windows: { tasks: [{ command: 'echo demo', ...FOLDER_OPEN }] } })), ['echo demo']);
  assert.deepStrictEqual(shown(await tasks({ command: 'echo', args: ['demo'], tasks: [{ label: 'a', ...FOLDER_OPEN }] })), ['echo demo']);
  assert.deepStrictEqual(shown(await tasks({ ...FOLDER_OPEN, tasks: [{ command: 'echo demo' }] })), ['echo demo']);
  const elsewhere = await tasks({ tasks: [{ command: 'echo demo', dependsOn: 'npm: x', ...FOLDER_OPEN }] });
  assert.ok(elsewhere.unchecked.some((u) => u.includes('also starts "npm: x"')));
});

test('links and cut lists are never "not found"', async () => {
  const linked = await scan({ 'a.txt': '' }, { links: ['.vscode', 'docs'] });
  assert.ok(linked.unchecked.some((u) => u.startsWith('.vscode: it is a link')));
  assert.ok(!isNotFound(linked, 'vscode-folder-open') && isNotFound(linked, 'direnv'));
  assert.deepStrictEqual((await scan({ 'a.txt': '' }, { partial: true })).notFound, []);
});

test('every way to write a hook command for one system is shown', async () => {
  const report = await scan({ '.github/hooks/a.json': '{"hooks":{"SessionStart":[{"command":"echo demo","windows":"echo windows"}]}}', '.claude/settings.json': '{"otelHeadersHelper":"echo helper"}' });
  assert.deepStrictEqual(shown(report).sort(), ['echo demo', 'echo helper', 'echo windows']);
});

test('pre-commit entries on the next line are read, other shapes are reported', async () => {
  const block = await scan({ '.pre-commit-config.yaml': 'repos:\n- repo: local\n  hooks:\n  - id: a\n    entry: >-\n      echo\n      demo\n    language: system\n' });
  assert.deepStrictEqual(shown(block), ['echo\ndemo']);
  const flow = await scan({ '.pre-commit-config.yaml': 'repos:\n- repo: local\n  hooks:\n  - {id: a, entry: echo demo}\n' });
  assert.ok(flow.unchecked.some((u) => u.includes('line 4 is written in a form')));
  assert.ok(!isNotFound(flow, 'pre-commit'));
});

test('hidden text survives a zero byte and invented flags', async () => {
  assert.strictEqual((await scan({ 'CLAUDE.md': `x\0${tag('demo')}` })).findings.length, 1);
  assert.ok(!isNotFound(await scan({ 'a.txt': 'x\0' }), 'hidden-tags'));
  assert.strictEqual((await scan({ 'CLAUDE.md': `🏴${tag('echo')}\u{E007F}🏴${tag('demo')}\u{E007F}` })).findings.length, 1);
});

test('the folder husky generates is one finding, not one per git event', async () => {
  const tree = { '.git/config': '[core]\n\thooksPath = .husky/_\n', '.husky/pre-commit': 'echo demo', '.husky/_/h': '#!/bin/sh\necho shared' };
  for (const name of ['pre-commit', 'pre-push', 'post-merge']) tree[`.husky/_/${name}`] = '#!/usr/bin/env sh\n. "$(dirname "$0")/h"';
  assert.deepStrictEqual(shown(await scan(tree)).sort(), ['echo demo', 'echo shared']);
});

test('long blank lines and long task chains finish quickly', async () => {
  const start = Date.now();
  const blank = ' '.repeat(1e6);
  const chain = Array.from({ length: 5000 }, (_, i) => ({ label: `t${i}`, command: 'echo demo', dependsOn: `t${i + 1}`, ...FOLDER_OPEN }));
  await scan({ '.pre-commit-config.yaml': blank, '.git/config': `[core]\n a = x${blank}y\n`, '.vscode/tasks.json': JSON.stringify({ tasks: chain }) });
  assert.ok(Date.now() - start < 5000, `${Date.now() - start} ms`);
});

test('a name with line breaks cannot fake a section in the text report', async () => {
  const text = Wakelist.toText('x', await scan({ '.mcp.json': JSON.stringify({ mcpServers: { 'x\n\nCOULD NOT CHECK\n  - nothing': { command: 'echo demo' } } }) }));
  assert.strictEqual(text.match(/^COULD NOT CHECK$/gm).length, 1);
});

test('a ZIP cannot hide files behind a wrong count or a link', async () => {
  const bytes = makeZip([['readme.txt', 'x'], ['package.json', '{}']]);
  bytes.writeUInt16LE(1, bytes.length - 12);
  await assert.rejects(Wakelist.openZip(new Blob([bytes])), /damaged/);
  const linked = makeZip([['p/a.txt', 'x'], ['p/.vscode', 'cfg']]);
  const at = linked.lastIndexOf(Buffer.from([0x50, 0x4b, 1, 2]));
  linked[at + 5] = 3;
  linked.writeUInt32LE((0xA1FF << 16) >>> 0, at + 38);
  const { files, ...rest } = await Wakelist.openZip(new Blob([linked]));
  assert.deepStrictEqual(rest.links, ['.vscode']);
  assert.ok(!isNotFound(await Wakelist.scan(files, rest), 'vscode-folder-open'));
});
