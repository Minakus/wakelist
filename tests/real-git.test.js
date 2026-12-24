// Author: Minakus
// Checks the git rules against git itself: each case puts a harmless `echo` in a setting, lets the real git run
// an ordinary command, sees that the echo ran, and then expects the scan to show it. Skipped when git is missing.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { openFolder } = require('../cli.js');
const Wakelist = require('../core/all.js');

const skip = spawnSync('git', ['--version']).status === 0 ? false : 'git is not installed';
const ECHO = 'echo ran >> ran.txt;';
const ATTRIBUTES = { '.gitattributes': 'a.txt filter=x diff=x merge=x\n' };
// Same size, later time: git status has to look inside the file.
const touch = { 'a.txt': 'two\n' };
const program = (extra = '') => ({ 'p.sh': `#!/bin/sh\necho ran >> ran.txt\n${extra}` });
const section = (head, ...lines) => `[${head}]\n${lines.map((l) => `\t${l}\n`).join('')}`;
const move = (repo, to, pointer = to) => { fs.renameSync(path.join(repo, '.git'), path.join(repo, to)); fs.writeFileSync(path.join(repo, '.git'), `gitdir: ${pointer}\n`); };

// name: [settings, git arguments, files to write, anything else to prepare]
const CASES = {
  'core.fsmonitor on status': [section('core', `fsmonitor = "${ECHO}"`), ['status']],
  'filter clean on status': [section('filter "x"', `clean = "${ECHO} cat"`), ['status'], touch],
  'filter in the old [filter.x] form': [section('filter.x', `clean = "${ECHO} cat"`), ['status'], touch],
  'filter process on status': [section('filter "x"', `process = "${ECHO}"`), ['status'], touch],
  'filter smudge on checkout': [section('filter "x"', `smudge = "${ECHO} cat"`), ['checkout', '--', 'a.txt'], touch],
  'gpg.program on commit': [section('gpg', 'program = ./p.sh') + section('commit', 'gpgSign = true'), ['commit', '--allow-empty', '-m', 'x'], program()],
  'gpg.ssh.program on commit': [section('gpg', 'format = ssh') + section('gpg "ssh"', 'program = ./p.sh') + section('user', 'signingKey = key') + section('commit', 'gpgSign = true'), ['commit', '--allow-empty', '-m', 'x'], { ...program(), key: 'x' }],
  'gpg.ssh.defaultKeyCommand on commit': [section('gpg', 'format = ssh') + section('gpg "ssh"', 'defaultKeyCommand = ./p.sh') + section('commit', 'gpgSign = true'), ['commit', '--allow-empty', '-m', 'x'], program()],
  'core.editor on commit': [section('core', `editor = "${ECHO}"`), ['commit', '--allow-empty']],
  'sequence.editor on rebase': [section('sequence', `editor = "${ECHO}"`), ['rebase', '-i', '--root']],
  'trailer command on commit': [section('trailer "x"', 'key = X', `command = "${ECHO}"`), ['commit', '--allow-empty', '-m', 'x', '--trailer', 'x=1']],
  'trailer cmd on commit': [section('trailer "x"', 'key = X', `cmd = "${ECHO}"`), ['commit', '--allow-empty', '-m', 'x', '--trailer', 'x=1']],
  'hook in settings on commit': [section('hook "x"', 'event = pre-commit', `command = "${ECHO}"`), ['commit', '--allow-empty', '-m', 'x']],
  'diff.external on diff': [section('diff', 'external = ./p.sh'), ['diff'], { ...program(), ...touch }],
  'diff driver command': [section('diff "x"', 'command = ./p.sh'), ['diff'], { ...program(), ...touch }],
  'diff driver textconv': [section('diff "x"', 'textconv = ./p.sh'), ['diff'], { ...program(), ...touch }],
  'interactive.diffFilter on add -p': [section('interactive', `diffFilter = "${ECHO} cat"`) + section('color', 'ui = always'), ['add', '-p'], touch],
  'alias with a shell command': [section('alias', `st = "!${ECHO}"`), ['st']],
  'alias in the long form': [section('alias "st"', `command = "!${ECHO}"`), ['st']],
  'alias that sets another setting': [section('alias', 'st = -c core.fsmonitor=./p.sh status'), ['st'], program()],
  'core.sshCommand on fetch': [section('core', `sshCommand = "${ECHO}"`) + section('remote "o"', 'url = ssh://host.test/x'), ['fetch', 'o']],
  'core.gitProxy on fetch': [section('core', 'gitProxy = ./p.sh') + section('remote "o"', 'url = git://host.test/x'), ['fetch', 'o'], program()],
  'credential.helper when a password is needed': [section('credential', `helper = "!${ECHO}"`), ['credential', 'fill'], {}, null, 'url=https://host.test\n\n'],
  'credential helper for one address': [section('credential "https://host.test"', `helper = "!${ECHO}"`), ['credential', 'fill'], {}, null, 'url=https://host.test\n\n'],
  'core.askPass when a password is needed': [section('core', 'askPass = ./p.sh'), ['credential', 'fill'], program(), null, 'url=https://host.test\n\n'],
  'remote uploadpack on fetch': [section('remote "o"', 'url = .', `uploadpack = "${ECHO} git-upload-pack"`), ['fetch', 'o']],
  'remote receivepack on push': [section('remote "o"', 'url = .', `receivepack = "${ECHO} git-receive-pack"`), ['push', 'o', 'HEAD:refs/heads/z']],
  'remote with an ext address': [section('remote "o"', 'url = "ext::sh p.sh"') + section('protocol "ext"', 'allow = always'), ['fetch', 'o'], program()],
  'address rewritten to ext': [section('url "ext::sh p.sh "', 'insteadOf = short:') + section('remote "o"', 'url = short:x') + section('protocol "ext"', 'allow = always'), ['fetch', 'o'], program()],
  'remote vcs helper': [section('remote "o"', 'vcs = ext', 'url = sh p.sh') + section('protocol "ext"', 'allow = always'), ['fetch', 'o'], program()],
  'difftool cmd': [section('difftool "x"', `cmd = "${ECHO}"`), ['difftool', '-y', '-t', 'x'], touch],
  'gc.recentObjectsHook on gc': [section('gc', `recentObjectsHook = "${ECHO}"`), ['gc', '--cruft', '--prune=now'], {}, (repo, git) => { git('commit', '--amend', '-m', 'again'); git('reflog', 'expire', '--expire=all', '--all'); }],
  'merge driver on merge': [section('merge "x"', `driver = "${ECHO}"`), ['merge', 'other', '-m', 'x'], {}, (repo, git) => {
    git('checkout', '-q', '-b', 'other'); fs.writeFileSync(path.join(repo, 'a.txt'), 'other\n'); git('commit', '-qam', 'x');
    git('checkout', '-q', '-'); fs.writeFileSync(path.join(repo, 'a.txt'), 'mine\n'); git('commit', '-qam', 'y');
  }],
  'pager settings': [section('pager', `log = "${ECHO}"`), null],
  'settings of a linked worktree': [section('core', `fsmonitor = "${ECHO}"`), ['-C', 'side', 'status'], {}, (repo, git) => { git('worktree', 'add', '-q', '--relative-paths', 'side'); }],
  'a git folder under another name, with a worktree setting': ['', ['-C', 'data', 'status'], {}, (repo, git) => {
    git('init', '-q', '--bare', 'data'); fs.appendFileSync(path.join(repo, 'data/config'), section('core', 'bare = false', 'worktree = ..', `fsmonitor = "${ECHO}"`));
    for (const name of ['objects', 'refs']) fs.writeFileSync(path.join(repo, 'data', name, 'keep'), '');
  }],
  'a shared folder named in commondir': [section('core', `fsmonitor = "${ECHO}"`), ['status'], {}, (repo) => {
    fs.mkdirSync(path.join(repo, 'store')); fs.writeFileSync(path.join(repo, '.git/commondir'), '../store\n');
    for (const name of ['config', 'objects', 'refs', 'hooks']) fs.renameSync(path.join(repo, '.git', name), path.join(repo, 'store', name));
  }],
  'imap tunnel on imap-send': [section('imap', `tunnel = "${ECHO}"`, 'folder = x'), ['imap-send'], {}, null, 'From x Mon Sep 17 00:00:00 2001\nFrom: a <a@example.test>\nDate: Mon, 1 Jan 2026 00:00:00 +0000\nSubject: [PATCH] x\n\nx\n'],
  'settings in config.worktree': [section('core', 'repositoryFormatVersion = 1') + section('extensions', 'worktreeConfig = true'), ['status'], { '.git/config.worktree': section('core', `fsmonitor = "${ECHO}"`) }],
  'settings in an included file': [section('include', 'path = ../extra.ini'), ['status'], { 'extra.ini': section('core', `fsmonitor = "${ECHO}"`) }],
  'settings in a file included twice over': [section('includeIf "gitdir:**"', 'path = one'), ['status'], { '.git/one': section('include', 'path = two'), '.git/two': section('core', `fsmonitor = "${ECHO}"`) }],
  '.git is a file that points elsewhere': [section('core', `fsmonitor = "${ECHO}"`), ['status'], {}, (repo) => move(repo, 'store', './store')],
  'hooks behind a .git file': ['', ['commit', '--allow-empty', '-m', 'x'], {}, (repo) => { fs.writeFileSync(path.join(repo, '.git/hooks/pre-commit'), `#!/bin/sh\n${ECHO}\n`, { mode: 0o755 }); move(repo, 'store'); }],
  'hooks from core.hooksPath': [section('core', 'hooksPath = tools'), ['commit', '--allow-empty', '-m', 'x'], { 'tools/pre-commit': `#!/bin/sh\n${ECHO}\n` }],
};

function makeRepo(t, [settings, , files = {}, prepare]) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'wakelist git ü '));
  t.after(() => fs.rmSync(home, { recursive: true, force: true, maxRetries: 5 }));
  const repo = path.join(home, 'repo');
  const env = { ...process.env, HOME: home, XDG_CONFIG_HOME: home, GIT_CONFIG_GLOBAL: path.join(home, 'none'), GIT_CONFIG_NOSYSTEM: '1', GIT_TERMINAL_PROMPT: '0' };
  for (const name of ['GIT_EDITOR', 'VISUAL', 'EDITOR', 'GIT_PAGER', 'GIT_ASKPASS', 'SSH_ASKPASS', 'GIT_SSH', 'GIT_SSH_COMMAND', 'GIT_SEQUENCE_EDITOR']) delete env[name];
  const git = (...args) => spawnSync('git', args, { cwd: repo, env, encoding: 'utf8', timeout: 20000, input: '' });
  const write = (name, text) => { const file = path.join(repo, name); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text, { mode: 0o755 }); };
  fs.mkdirSync(repo);
  git('init', '-q');
  write('a.txt', 'one\n');
  write('.gitattributes', ATTRIBUTES['.gitattributes']);
  fs.appendFileSync(path.join(repo, '.git/config'), section('user', 'name = demo', 'email = demo@example.test'));
  git('add', '.');
  git('commit', '-q', '-m', 'one');
  fs.appendFileSync(path.join(repo, '.git/config'), settings);
  for (const [name, text] of Object.entries(files)) write(name, text);
  prepare?.(repo, git);
  return { repo, env };
}

for (const [name, spec] of Object.entries(CASES)) {
  test(`git runs it and the scan shows it: ${name}`, { skip }, async (t) => {
    const { repo, env } = makeRepo(t, spec);
    const { files, ...rest } = openFolder(repo);
    const report = await Wakelist.scan(files, rest);
    if (!spec[1]) { assert.ok(report.findings.some((f) => f.command.includes('echo ran'))); return; } // Needs a real terminal.
    const result = spawnSync('git', spec[1], { cwd: repo, env, encoding: 'utf8', timeout: 20000, input: spec[4] ?? '' });
    const marks = [path.join(repo, 'ran.txt'), path.join(repo, '.git/ran.txt'), path.join(repo, 'side/ran.txt'), path.join(repo, 'data/ran.txt')].filter((file) => fs.existsSync(file));
    assert.ok(marks.length, `git did not run it: ${result.stderr}`);
    assert.ok(report.findings.some((f) => /echo ran|p\.sh/.test(f.command)), `not shown. Could not check: ${report.unchecked.join(' | ')}`);
    assert.ok(!report.unchecked.some((u) => u.includes('no .git folder')));
  });
}

// [settings, other files, what the scan says about the hook in .git/hooks]. It may never be called skipped when git runs it.
const HOOK_FOLDERS = {
  'another folder': [section('core', 'hooksPath = one'), {}, 'skipped'],
  'the last of two': [section('core', 'hooksPath = nowhere', 'hooksPath = one'), {}, 'skipped'],
  'an included file': [section('include', 'path = more'), { '.git/more': section('core', 'hooksPath = one') }, 'skipped'],
  'back to .git/hooks': [section('core', 'hooksPath = one', 'hooksPath = ./.git/hooks/'), {}, 'runs'],
  'a folder that is missing': [section('core', 'hooksPath = nowhere'), {}, 'unsure'],
  'an empty value': [section('core', 'hooksPath ='), {}, 'unsure'],
  'a condition that is not met': [section('includeIf "gitdir:/nowhere/"', 'path = more'), { '.git/more': section('core', 'hooksPath = one') }, 'unsure'],
  'config.worktree, switched off': ['', { '.git/config.worktree': section('core', 'hooksPath = one') }, 'unsure'],
  'a full path back to .git/hooks': [(repo) => section('core', `hooksPath = "${repo.replaceAll('\\', '/')}/.git/hooks"`), {}, 'unsure'],
  'a link back to .git/hooks': [section('core', 'hooksPath = link'), {}, 'unsure', (repo) => fs.symlinkSync(path.join(repo, '.git/hooks'), path.join(repo, 'link'), 'junction')],
};
for (const [name, [settings, files, expected, prepare]] of Object.entries(HOOK_FOLDERS)) {
  test(`the scan and git agree on .git/hooks when core.hooksPath is ${name}`, { skip }, async (t) => {
    const hook = (word) => `#!/bin/sh\necho ${word} >> ran.txt\n`;
    const { repo, env } = makeRepo(t, ['', , { 'one/pre-commit': hook('one'), '.git/hooks/pre-commit': hook('own'), ...files }, prepare]);
    fs.appendFileSync(path.join(repo, '.git/config'), typeof settings === 'string' ? settings : settings(repo));
    const { files: list, ...rest } = openFolder(repo);
    const { gate, note } = (await Wakelist.scan(list, rest)).findings.find((f) => f.path === '.git/hooks/pre-commit');
    assert.strictEqual(/^Git skips/.test(gate) ? 'skipped' : note.includes('If that is another folder, git skips') ? 'unsure' : 'runs', expected);
    spawnSync('git', ['commit', '--allow-empty', '-m', 'x'], { cwd: repo, env, encoding: 'utf8', timeout: 20000 });
    const ran = fs.existsSync(path.join(repo, 'ran.txt')) && fs.readFileSync(path.join(repo, 'ran.txt'), 'utf8').includes('own');
    if (expected !== 'unsure') assert.strictEqual(ran, expected === 'runs');
  });
}
