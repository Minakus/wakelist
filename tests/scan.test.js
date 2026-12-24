// Author: Minakus
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const Wakelist = require('../core/all.js');
const { filesFrom } = require('./helpers.js');

const scan = (tree) => Wakelist.scan(filesFrom(tree));

const CLEAN = {
  'web app': {
    'package.json': '{"scripts":{"dev":"vite","build":"vite build","test":"vitest","postinstallation-notes":"echo"}}',
    '.vscode/tasks.json': '{"tasks":[{"label":"build","command":"npm run build","group":"build"}]}',
    '.vscode/settings.json': '{"editor.formatOnSave":true}', 'src/app.js': 'console.log("hi");',
  },
  'python library': { 'pyproject.toml': '[build-system]\nrequires = ["hatchling"]\n', 'src/lib/__init__.py': 'x = 1\n', 'docs/setup.py.md': 'About setup.py', 'README.md': 'Run `pip install .`' },
  'emoji and scripts': { 'README.md': 'Family 👨‍👩‍👧‍👦, Scotland 🏴󠁧󠁢󠁳󠁣󠁴󠁿, heart ❤️ and می‌خواهم.\n', 'i18n/ar.json': '{"hello":"مرحبا"}' },
  'plain clone': { '.git/HEAD': 'ref: refs/heads/main', '.git/config': '[core]\n\tfsmonitor = true\n\tbare = false\n[remote "origin"]\n\turl = x\n', '.git/hooks/pre-commit.sample': 'echo no', 'main.go': 'package main' },
  'agent settings': { '.claude/settings.json': '{"permissions":{"allow":["Read"]}}', '.mcp.json': '{"mcpServers":{"docs":{"type":"http","url":"https://example.test/mcp"}}}', 'CLAUDE.md': '# Notes\nUse tabs.', '.devcontainer/devcontainer.json': '{"image":"ubuntu"}', 'build.rs': 'not a crate' },
};
for (const [name, tree] of Object.entries(CLEAN)) {
  test(`no finding in an ordinary project: ${name}`, async () => {
    const report = await scan(tree);
    assert.deepStrictEqual(report.findings, []);
    assert.match(Wakelist.summary(report), /^Found no command/);
  });
}

test('comments, trailing commas, a byte order mark and odd letter case do not hide a task', async () => {
  const { findings } = await scan({ '.VSCode/Tasks.JSON': '\uFEFF{ // note\n "tasks": [ /* x\n */ {"command": "echo // demo",\n "runOptions": {"runOn": "folderOpen",},},],}' });
  assert.strictEqual(findings[0].command, 'echo // demo');
  assert.strictEqual(findings[0].line, 3);
});

test('a task shows its per-system commands and the tasks it starts', async () => {
  const tasks = [
    { label: 'a', dependsOn: ['b'], windows: { command: 'echo windows' }, command: 'echo demo', runOptions: { runOn: 'folderOpen' } },
    { label: 'b', command: 'echo second', dependsOn: 'a' }, { label: 'c', command: 'echo never' },
  ];
  const { findings } = await scan({ '.vscode/tasks.json': JSON.stringify({ tasks }) });
  assert.deepStrictEqual(findings.map((f) => f.command), ['echo demo', 'echo windows', 'echo second']);
  assert.match(findings[1].note, /On Windows/);
  const piped = await scan({ '.vscode/tasks.json': JSON.stringify({ tasks: [{ command: 'echo', args: ['a b', '|', 'cat'], runOptions: { runOn: 'folderOpen' } }] }) });
  assert.strictEqual(piped.findings[0].command, 'echo "a b" | cat');
});

test('a file that cannot be parsed is reported, not counted as "not found"', async () => {
  const report = await scan({ '.vscode/tasks.json': '{"tasks": [', '.claude/settings.json': '['.repeat(5000) });
  assert.deepStrictEqual(report.findings, []);
  assert.ok(report.unchecked.some((u) => u.startsWith('.vscode/tasks.json: line 1')));
  assert.ok(report.unchecked.some((u) => u.includes('nested too deeply')));
  assert.ok(!report.notFound.some((r) => r.title === 'Task that starts with the folder'));
});

test('git rules are "could not check" when there is no .git folder', async () => {
  const report = await scan({ 'a.txt': 'x' });
  assert.ok(report.unchecked.some((u) => u.startsWith('Git hooks')));
  assert.ok(!report.notFound.some((r) => r.title === 'Git hook'));
});

test('hidden text is not called "not found" when some files were not read', async () => {
  const report = await scan({ 'big.txt': 'x'.repeat(Wakelist.limits.textBytes + 1) });
  assert.ok(report.unchecked.some((u) => u.startsWith('Hidden text in 1 text file(s) larger')));
  assert.ok(!report.notFound.some((r) => r.title.includes('invisible')));
});

test('an empty project and a missing hooks folder are explained', async () => {
  assert.strictEqual((await scan({})).findings.length, 0);
  const report = await scan({ '.git/config': '[core]\nhooksPath = ../outside\n' });
  assert.ok(report.unchecked.some((u) => u.includes('"../outside"')));
});

test('subfolders are found and say so, node_modules is mentioned and skipped', async () => {
  const report = await scan({ 'packages/ünï code/package.json': '{"scripts":{"prepare":"echo demo"}}', 'node_modules/x/package.json': '{"scripts":{"postinstall":"echo no"}}' });
  assert.strictEqual(report.findings.length, 1);
  assert.match(report.findings[0].note, /subfolder packages\/ünï code/);
  assert.ok(report.unchecked.some((u) => u.startsWith('Files in node_modules')));
});

test('text after a real flag emoji is still found', async () => {
  const flag = '🏴󠁧󠁢󠁥󠁮󠁧󠁿';
  const hidden = [...'demo'].map((c) => String.fromCodePoint(0xE0000 + c.charCodeAt(0))).join('');
  const { findings } = await scan({ 'CLAUDE.md': `${flag}${hidden}` });
  assert.strictEqual(findings[0].command, 'hidden message: demo');
  assert.match(findings[0].note, /AI agents read this file/);
});

test('reports show padding and control characters, and cannot be broken out of', async () => {
  const command = `echo demo${' '.repeat(300)}&& echo \u001b[2J\u202E \`\`\`\n# fake`;
  const report = await scan({ 'package.json': JSON.stringify({ scripts: { install: command } }), '![x](y)`/package.json': '{"scripts":{"install":"echo demo"}}' });
  for (const text of [Wakelist.toText('demo', report), Wakelist.toMarkdown('demo`\n# x', report)]) {
    assert.match(text, /⟨300 spaces⟩/);
    assert.match(text, /⟨U\+001B⟩/);
    assert.match(text, /⟨U\+202E⟩/);
    assert.ok(!text.includes('\u001b'));
  }
  const markdown = Wakelist.toMarkdown('demo`\n# x', report);
  assert.match(markdown, /````\necho demo/);
  assert.doesNotMatch(markdown, /^# x/m);
  assert.ok(!markdown.includes('subfolder ![x](y)'));
});

test('GitHub addresses are understood and anything else is refused', () => {
  for (const input of ['a/b', 'github.com/a/b', 'https://github.com/a/b.git', 'https://github.com/a/b/?tab=readme']) {
    assert.deepStrictEqual(Wakelist.parseRepo(input), { owner: 'a', repo: 'b', branches: ['HEAD'] });
  }
  assert.deepStrictEqual(Wakelist.parseRepo('https://github.com/a/b/tree/dev/x').branches, ['dev', 'dev/x']);
  for (const input of ['', 'a', 'https://example.test/a/b', 'a/b/c']) assert.throws(() => Wakelist.parseRepo(input), /does not look like/);
});

test('no shipped text gives an all-clear', () => {
  const root = path.join(__dirname, '..');
  const word = new RegExp(`\\b(un)?sa${'fe'}(ly|ty)?\\b|\\bsecu${'re'}\\b|\\bharm${'less'} (project|repo)\\b`, 'i');
  for (const dir of ['.', 'core', 'rules', 'ui']) {
    for (const name of fs.readdirSync(path.join(root, dir)).filter((n) => /\.(js|html|css)$/.test(n) && n !== 'git-known.js')) {
      assert.doesNotMatch(fs.readFileSync(path.join(root, dir, name), 'utf8'), word, `${dir}/${name}`);
    }
  }
});
