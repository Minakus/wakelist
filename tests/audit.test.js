// Author: Minakus
// More ways a command stayed out of the report, or was described wrongly. All of them were real bugs once.
const test = require('node:test');
const assert = require('node:assert');
const Wakelist = require('../core/all.js');
const { filesFrom, makeZip } = require('./helpers.js');

const scan = (tree) => Wakelist.scan(filesFrom(tree));
const shown = (report) => report.findings.map((f) => f.command);
const isNotFound = (report, id) => report.notFound.some((r) => r.title === Wakelist.rules.find((rule) => rule.id === id).title);
const OPEN_TASK = '{"tasks":[{"command":"echo demo","runOptions":{"runOn":"folderOpen"}}]}';

test('a line break of any kind in a folder name hides nothing', async () => {
  for (const mark of ['\n', '\r', '\r\n', '\u2028', '\u2029', '\u0085', '\t', '\v']) {
    const zip = makeZip([['README.md', 'x'], [`pro${mark}j/.vscode/tasks.json`, OPEN_TASK], [`a/b${mark}c/package.json`, '{"scripts":{"install":"echo demo"}}'], [`g${mark}/.git/hooks/pre-commit`, 'echo demo'], [`g${mark}/.git/config`, '[core]\nfsmonitor = echo demo']]);
    const { files, ...rest } = await Wakelist.openZip(new Blob([zip]));
    const report = await Wakelist.scan(files, rest);
    assert.strictEqual(report.findings.length, 4, JSON.stringify(mark));
    assert.doesNotMatch(Wakelist.toText('x', report), /where {2}[^\n]*[\r\n]j/);
  }
});

test('Codex settings in config.toml: hooks, servers, and forms that cannot be read', async () => {
  const toml = `model = "x" # note
[[hooks.SessionStart]]
matcher = "startup"
[[hooks.SessionStart.hooks]]
type = "command"
command = 'echo "demo" one'
command_windows = """
echo demo two"""
[mcp_servers."a.b"]
command = "echo"
args = [ "demo", # why
  "three", ]
[mcp_servers]
c = { http_headers_helper = "echo demo four" }
`;
  const report = await scan({ '.codex/config.toml': toml });
  assert.deepStrictEqual(shown(report), ['echo "demo" one', 'echo demo two', 'echo demo three', 'echo demo four']);
  assert.deepStrictEqual(report.findings.map((f) => f.line), [6, 7, 10, 14]);
  assert.match(report.findings[2].when, /server: a\.b/);
  for (const bad of ['[hooks', 'a = ', 'a = "x', 'a b = 1', '[a]\nx = 1\n[a.x.y]', 'a = [1, 2', 'a = 1 b = 2', 'hooks = echo']) {
    const broken = await scan({ '.codex/config.toml': bad });
    assert.ok(broken.unchecked.some((u) => u.startsWith('.codex/config.toml: line')), bad);
    assert.ok(!isNotFound(broken, 'codex-hooks') && !isNotFound(broken, 'codex-mcp'), bad);
  }
});

test('tasks in a workspace file are found', async () => {
  const report = await scan({ 'my work.code-workspace': `{"folders":[{"path":"."}],"tasks":${OPEN_TASK}}`, 'b.code-workspace': '{"folders":[]}' });
  assert.deepStrictEqual(shown(report), ['echo demo']);
  assert.match(report.findings[0].note, /workspace file/);
});

test('Cargo: a renamed, listed, missing or switched off build program', async () => {
  const cargo = (build, more = {}) => scan({ 'Cargo.toml': `[package]\nname = "x"\n${build}\n`, 'build.rs': '// echo no', ...more });
  assert.deepStrictEqual(shown(await cargo('build = "tools/gen.rs"', { 'tools/gen.rs': 'echo_demo();' })), ['echo_demo();']);
  assert.deepStrictEqual(shown(await cargo('build = ["a.rs", "b.rs"]', { 'a.rs': 'a();', 'b.rs': 'b();' })), ['a();', 'b();']);
  assert.deepStrictEqual(shown(await cargo('build = false', { 'build.rs': 'a();' })), []);
  const missing = await cargo('build = "../gen.rs"');
  assert.ok(missing.unchecked.some((u) => u.includes('"../gen.rs", which is not part of')));
  assert.ok(!isNotFound(missing, 'cargo-build'));
});

test('install programs: Cargo wrappers, Python backends, Husky 4 files', async () => {
  const cargo = await scan({ '.cargo/config': 'include = ["more.toml"]\n[target.x86_64-pc-windows-msvc]\nrunner = ["echo", "demo"]\n[registry]\ncredential-provider = "cargo:token"\n' });
  assert.deepStrictEqual(shown(cargo), ['echo demo']);
  assert.ok(cargo.unchecked.some((u) => u.includes('"include"')));
  assert.deepStrictEqual(shown(await scan({ 'pyproject.toml': '[build-system]\nbuild-backend = "hatchling.build"\n' })), []);
  const lost = await scan({ 'pyproject.toml': '[build-system]\nbuild-backend = "x:y"\nbackend-path = ["../up"]\n' });
  assert.ok(!isNotFound(lost, 'python-backend') && lost.unchecked.some((u) => u.startsWith('pyproject.toml')));
  assert.deepStrictEqual(shown(await scan({ '.huskyrc': '{"hooks":{"pre-push":"echo demo","skip":"echo no"}}' })), ['echo demo']);
  const program = await scan({ 'husky.config.js': 'module.exports = {}' });
  assert.ok(!isNotFound(program, 'husky-4') && program.unchecked.some((u) => u.startsWith('husky.config.js: it is a program')));
  assert.ok(!isNotFound(await scan({ '.yarnrc.yml': '"yarnPath": x.cjs\n' }), 'yarn-path'));
});

test('events are described by when they really happen', async () => {
  const { findings } = await scan({ '.cursor/hooks.json': '{"hooks":{"workspaceOpen":[{"command":"echo demo"}]}}' });
  assert.match(findings[0].when, /^As soon as this folder is opened/);
});

test('an MCP server reached by address can still name a command', async () => {
  assert.deepStrictEqual(shown(await scan({ '.mcp.json': '{"mcpServers":{"a":{"type":"http","url":"https://x.test","headersHelper":"echo demo"}}}' })), ['echo demo']);
});

test('git settings that are unknown, broken or lead outside are never "not found"', async () => {
  const cases = {
    'a setting git does not document': { '.git/config': '[lfs "customtransfer.x"]\n\tpath = echo\n' },
    'a line that is not a setting': { '.git/config': '[core]\n\t= echo\n' },
    'a heading that never closes': { '.git/config': '[core\nfsmonitor = echo\n' },
    'an absolute include': { '.git/config': '[include]\n\tpath = /etc/x\n' },
    'a .git file to nowhere': { '.git': 'gitdir: ../elsewhere\n' },
    'a .git file with other text': { '.git': 'hello' },
    'a common folder outside': { '.git/HEAD': 'x', '.git/commondir': '../../up\n' },
    'broken worktree settings': { '.git/config': '', '.git/config.worktree': 'x' },
  };
  for (const [name, tree] of Object.entries(cases)) {
    const report = await scan(tree);
    assert.deepStrictEqual(report.findings, [], name);
    for (const id of ['git-status', 'git-programs', 'git-hooks', 'git-hooks-path']) assert.ok(!isNotFound(report, id), `${name}: ${id}`);
    assert.ok(report.unchecked.some((u) => /^\.git/.test(u)), name);
    assert.ok(!report.unchecked.some((u) => u.includes('there is no .git folder')), name);
  }
});

test('ordinary git settings raise nothing', async () => {
  const report = await scan({ '.git/HEAD': 'ref: refs/heads/main\n', '.git/config': '[core]\n\trepositoryformatversion = 0\n\tfilemode = false\n\tbare = false\n\tlogallrefupdates = true\n\tignorecase = true\n\tautocrlf = true ; note\n[remote "origin"]\n\turl = https://example.test/a.git\n\tfetch = +refs/heads/*:refs/remotes/origin/*\n[branch "main"]\n\tremote = origin\n\tmerge = refs/heads/main\n[alias]\n\tst = status\n[pager]\n\tlog = false\n[submodule "a"]\n\turl = x\n\tactive = true\n[extensions]\n\tworktreeConfig = true\n' });
  assert.deepStrictEqual(report.findings, []);
  assert.deepStrictEqual(report.unchecked.length, 1);
  assert.ok(isNotFound(report, 'git-status') && isNotFound(report, 'git-programs'));
});

test('a very large settings file does not hang', async () => {
  const start = Date.now();
  await scan({ '.git/config': `[a "b"]\n${Array.from({ length: 60000 }, (_, i) => `k${i} = echo`).join('\n')}\n[hook "x"]\n${'command = echo\n'.repeat(20000)}` });
  assert.ok(Date.now() - start < 5000, `${Date.now() - start} ms`);
});
