// Author: Minakus
// Found by a second reviewer who tried to break the fixes in audit.test.js.
const test = require('node:test');
const assert = require('node:assert');
const Wakelist = require('../core/all.js');
const { filesFrom, makeZip } = require('./helpers.js');

const scan = (tree) => Wakelist.scan(filesFrom(tree));
const shown = (report) => report.findings.map((f) => f.command);
const isNotFound = (report, id) => report.notFound.some((r) => r.title === Wakelist.rules.find((rule) => rule.id === id).title);
const OPEN = { runOptions: { runOn: 'folderOpen' } };

test('hook names in another case, or with .exe, are hooks on Windows', async () => {
  for (const name of ['Pre-Commit', 'PRE-COMMIT', 'pre-commit.exe', 'Post-Checkout.EXE']) {
    const { findings } = await scan({ [`.git/hooks/${name}`]: 'echo demo', '.git/config': '[core]\nhooksPath = tools', [`tools/${name}`]: 'echo tool', [`.husky/${name}`]: 'echo husky' });
    assert.deepStrictEqual(findings.map((f) => f.command).sort(), ['echo demo', 'echo husky', 'echo tool'], name);
    assert.match(findings[0].when, /When you/);
  }
});

test('every worktree looks for its own hooks folder', async () => {
  const shared = { 'main/.git/HEAD': 'x', 'main/.git/config': '[core]\nhooksPath = .hk\n', 'main/.hk/pre-commit': 'echo main', 'wt/.hk/pre-commit': 'echo side' };
  const linked = await scan({ ...shared, 'main/.git/worktrees/wt/HEAD': 'x', 'main/.git/worktrees/wt/commondir': '../..\n', 'wt/.git': 'gitdir: ../main/.git/worktrees/wt\n' });
  assert.deepStrictEqual(shown(linked).sort(), ['echo main', 'echo side']);
  assert.ok(!linked.unchecked.some((u) => u.includes('.hk')));
  const pointed = await scan({ ...shared, 'wt/.git': 'gitdir: ../main/.git\n' });
  assert.deepStrictEqual(shown(pointed).sort(), ['echo main', 'echo side']);
});

test('the last core.worktree counts, as in git', async () => {
  const report = await scan({ '.git/config': '[core]\nworktree = ../one\nworktree = ../two\nhooksPath = hk\n', 'one/hk/pre-commit': 'echo one', 'two/hk/pre-commit': 'echo two' });
  assert.deepStrictEqual(shown(report), ['echo two']);
});

test('odd but valid paths in a ZIP reach the rules', async () => {
  const task = JSON.stringify({ tasks: [{ command: 'echo demo', ...OPEN }] });
  for (const name of ['.vscode/./tasks.json', '.vscode//tasks.json', './/.vscode/tasks.json', '.vscode./tasks.json', '.vscode /tasks.json. ', 'x/../.vscode/tasks.json', 'C:/.vscode/tasks.json', '/.vscode/tasks.json', '.vscode\\tasks.json']) {
    const { files, ...rest } = await Wakelist.openZip(new Blob([makeZip([[name, task], ['a.txt', 'x']])]));
    assert.deepStrictEqual(shown(await Wakelist.scan(files, rest)), ['echo demo'], name);
  }
});

test('a comment ends where the language ends it', async () => {
  assert.match(shown(await scan({ 'setup.py': '# echo no\rprint("echo demo")' }))[0], /echo demo/);
  for (const mark of ['\r', '\u2028', '\u2029']) assert.match(shown(await scan({ '.pnpmfile.cjs': `// echo no${mark}console.log("echo demo")` }))[0], /^console/);
  assert.deepStrictEqual(shown(await scan({ '.vscode/tasks.json': `{ // note\r"tasks":[{"command":"echo demo","runOptions":{"runOn":"folderOpen"}}]}` })), ['echo demo']);
  assert.ok(!isNotFound(await scan({ '.vscode/tasks.json': '{ // note\u2028"tasks":[]\n}' }), 'vscode-folder-open'));
  assert.ok(!isNotFound(await scan({ '.codex/config.toml': '# note\r[mcp_servers.a]\rcommand = "echo"' }), 'codex-mcp'));
  assert.deepStrictEqual(shown(await scan({ '.pre-commit-config.yaml': '# note\r- entry: echo demo\r' })), ['echo demo']);
});

test('YAML values: quotes, comments and values that go on over lines', async () => {
  const yarn = async (value) => shown(await scan({ '.yarnrc.yml': `yarnPath: ${value}\nother: x\n` }))[0];
  assert.strictEqual(await yarn('".yarn/my releases/yarn.cjs" # note'), '.yarn/my releases/yarn.cjs');
  assert.strictEqual(await yarn("'.yarn/it''s.cjs'"), ".yarn/it's.cjs");
  assert.strictEqual(await yarn('.yarn/a#b.cjs # note'), '.yarn/a#b.cjs');
  for (const value of ['*x', '&a x', '!!str x', '"open', '{a: b}']) assert.ok(!isNotFound(await scan({ '.yarnrc.yml': `yarnPath: ${value}\n` }), 'yarn-path'), value);
  assert.deepStrictEqual(shown(await scan({ '.pre-commit-config.yaml': '- repo: local\n  hooks:\n  - entry: echo\n      demo\n    id: a\n  - entry: |\n      echo two\n    id: b\n' })), ['echo demo', 'echo two']);
});

test('a task that brings its own shell shows that shell', async () => {
  const run = async (task, top = {}) => shown(await scan({ '.vscode/tasks.json': JSON.stringify({ ...top, tasks: [{ command: 'echo demo', ...OPEN, ...task }] }) }));
  const shell = { options: { shell: { executable: './other.cmd', args: ['-c'] } } };
  assert.deepStrictEqual(await run(shell), ['./other.cmd -c echo demo']);
  assert.deepStrictEqual(await run({}, shell), ['./other.cmd -c echo demo']);
  assert.deepStrictEqual(await run({ windows: shell }), ['echo demo', './other.cmd -c echo demo']);
});

test('an unusual first line of a script is a command too', async () => {
  assert.deepStrictEqual(shown(await scan({ '.git/hooks/pre-commit': '#!./tools/run-me\n# note\n' })), ['#!./tools/run-me']);
  assert.match(shown(await scan({ '.git/hooks/pre-commit': '#!./tools/run-me\necho demo\n' }))[0], /^#!\.\/tools\/run-me\necho demo/);
  for (const plain of ['#!/bin/sh', '#!/usr/bin/env bash', '#! /usr/bin/python3']) assert.deepStrictEqual(shown(await scan({ '.git/hooks/pre-commit': `${plain}\n# note\n` })), []);
});
