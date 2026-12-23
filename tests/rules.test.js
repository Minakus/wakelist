// Author: Minakus
const test = require('node:test');
const assert = require('node:assert');
const Wakelist = require('../core/all.js');
const { filesFrom } = require('./helpers.js');

const hook = (event) => JSON.stringify({ hooks: { [event]: [{ matcher: '', hooks: [{ type: 'command', command: 'echo demo' }] }] } });
const flatHook = (event) => JSON.stringify({ version: 1, hooks: { [event]: [{ command: 'echo demo' }] } });
const server = (key) => JSON.stringify({ [key]: { demo: { command: 'echo', args: ['demo'] } } });
const TAG_TEXT = [...'echo demo'].map((c) => String.fromCodePoint(0xE0000 + c.codePointAt(0))).join('');

// One inert example per rule. A new rule fails the last test in this file until it has one here.
const EXAMPLES = {
  'vscode-folder-open': { '.vscode/tasks.json': '{"tasks":[{"label":"a","command":"echo","args":["demo"],"runOptions":{"runOn":"folderOpen"}}]}' },
  direnv: { '.envrc': '# comment\necho demo\n' },
  'devcontainer-host': { '.devcontainer/devcontainer.json': '{"initializeCommand":["echo","demo"]}' },
  'devcontainer-inside': { '.devcontainer/web/devcontainer.json': '{"postCreateCommand":{"one":"echo demo"}}' },
  'git-status': { '.git/config': '[core]\n\tfsmonitor = "echo demo"\n' },
  'claude-hooks': { '.claude/settings.json': hook('SessionStart') },
  'claude-helpers': { '.claude/settings.json': '{"statusLine":{"type":"command","command":"echo demo"}}' },
  'project-mcp': { '.mcp.json': server('mcpServers') },
  'cursor-hooks': { '.cursor/hooks.json': flatHook('sessionStart') },
  'cursor-mcp': { '.cursor/mcp.json': server('mcpServers') },
  'gemini-hooks': { '.gemini/settings.json': hook('SessionStart') },
  'gemini-mcp': { '.gemini/settings.json': server('mcpServers') },
  'codex-hooks': { '.codex/hooks.json': hook('SessionStart') },
  'codex-mcp': { '.codex/config.toml': '[mcp_servers.demo]\ncommand = "echo"\nargs = ["demo"]\n' },
  'copilot-hooks': { '.github/hooks/a.json': '{"version":1,"hooks":{"sessionStart":[{"type":"command","bash":"echo demo"}]}}' },
  'vscode-mcp': { '.vscode/mcp.json': server('servers') },
  'npm-scripts': { 'package.json': '{"scripts":{"test":"echo no","postinstall":"echo demo"}}' },
  'node-gyp': { 'binding.gyp': '{}', 'package.json': '{"name":"a"}' },
  'composer-scripts': { 'composer.json': '{"scripts":{"post-install-cmd":["echo demo"]}}' },
  'python-setup': { 'setup.py': '# echo no\nprint("echo demo")\n' },
  'cargo-build': { 'build.rs': '// echo no\nfn main() { println!("echo demo"); }\n', 'Cargo.toml': '[package]\n' },
  'cargo-config': { '.cargo/config.toml': '[build]\nrustc-wrapper = "echo demo"\n' },
  'python-backend': { 'pyproject.toml': '[build-system]\nrequires = []\nbuild-backend = "tools.make"\nbackend-path = ["."]\n', 'tools/make.py': 'print("echo demo")\n' },
  'yarn-path': { '.yarnrc.yml': 'nodeLinker: node-modules\nyarnPath: tools/echo-demo.cjs\n' },
  pnpmfile: { '.pnpmfile.cjs': '// echo no\nconsole.log("echo demo");\n' },
  'git-programs': { '.git/config': '[commit]\n\tgpgSign = true\n[gpg]\n\tprogram = echo demo\n' },
  'git-hooks': { '.git/hooks/pre-commit': '#!/bin/sh\necho demo\n', '.git/hooks/pre-push.sample': 'echo no' },
  'git-hooks-path': { '.git/config': '[core]\n\thooksPath = ./tools/hooks/\n', 'tools/hooks/post-checkout': 'echo demo' },
  'git-config-hooks': { '.git/config': '[hook "lint"]\n\tevent = pre-commit\n\tcommand = echo demo\n' },
  husky: { '.husky/pre-commit': 'echo demo\n', '.husky/readme.txt': 'echo no' },
  'husky-4': { 'package.json': '{"husky":{"hooks":{"pre-commit":"echo demo"}}}' },
  'pre-commit': { '.pre-commit-config.yaml': 'repos:\n  - repo: local\n    hooks:\n      - id: a\n        entry: echo demo\n' },
  'hidden-tags': { 'AGENTS.md': `Be kind.${TAG_TEXT}\n` },
  'hidden-bidi': { 'a.js': 'const a = 1; // echo demo \u202E\n' },
  'hidden-runs': { 'a.js': `const a = '\u200B\u200C\u200B\u200C\u200B';\n` },
};

for (const [id, tree] of Object.entries(EXAMPLES)) {
  test(`${id} finds its example and nothing else`, async () => {
    const { findings } = await Wakelist.scan(filesFrom(tree));
    assert.deepStrictEqual(findings.map((f) => f.rule), [id]);
    const [f] = findings;
    if (!['node-gyp', 'hidden-runs'].includes(id)) assert.match(f.command, /echo.demo/);
    assert.doesNotMatch(f.command, /echo no/);
    const file = tree[f.path].split('\n')[f.line - 1];
    if (!['node-gyp', 'hidden-tags', 'hidden-runs'].includes(id)) assert.match(file, /echo|demo/, `line ${f.line} of ${f.path}`);
    assert.doesNotMatch(f.when, /\{0\}/);
  });
}

test('every rule has an example, a dated official link and all its texts', () => {
  assert.deepStrictEqual(Wakelist.rules.map((r) => r.id).sort(), Object.keys(EXAMPLES).sort());
  for (const rule of Wakelist.rules) {
    assert.match(rule.doc, /^https:\/\//);
    assert.match(rule.checked, /^\d{4}-\d\d-\d\d$/);
    for (const key of ['lane', 'tool', 'title', 'gate', 'why', 'read']) assert.ok(rule[key], `${rule.id} has no ${key}`);
    assert.ok(rule.when || rule.events === 'git' || Object.values(rule.settings).every((use) => use.when), `${rule.id} has no when`);
    assert.ok(Wakelist.readers[rule.read] || rule.read === 'unicode' || rule.read.startsWith('git-'));
  }
});
