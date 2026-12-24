// Author: Minakus
// Runs every rule over a list of { path, size, read } files. Nothing in here executes, resolves or downloads what it reads.
(function (W) {
  const MB = 1024 * 1024;
  const BATCH = 64;
  W.NOT_FOLLOWED = 'it is a link to somewhere else, and links are not followed';
  W.limits = { configBytes: 2 * MB, textBytes: 1 * MB, allTextBytes: 100 * MB };
  W.LANES = {
    open: { title: 'When you open it', about: 'Editor tasks, AI agent hooks and servers, dev containers, direnv, git status.', empty: 'No command found that starts when you open the folder.' },
    install: { title: 'When you install or build', about: 'Scripts for npm, pnpm, Yarn, Composer, pip and Cargo.', empty: 'No command found that starts when you install.' },
    commit: { title: 'When you commit or use git', about: 'Git hooks, programs in the git settings, Husky, pre-commit.', empty: 'No command found that starts when you commit or use git.' },
  };

  const GIT_FOLDER = /(^|\/)\.git\//i;
  const ARCHIVE = /\.(zip|7z|rar|tar|tgz|gz|xz|bz2|zst|jar|whl|vsix)$/i;
  const NOT_TEXT = /\.(png|jpe?g|gif|webp|avif|ico|bmp|tiff?|psd|mp[34]|m4a|wav|ogg|flac|mov|avi|mkv|webm|pdf|docx?|xlsx?|pptx?|woff2?|ttf|otf|eot|exe|dll|so|dylib|a|o|obj|lib|class|pyc|wasm|node|bin|dat|db|sqlite3?|pack|idx|npy|npz|pt|onnx)$/i;

  // links: paths that were not followed. partial: the loader knows that files are missing.
  // The result's unread: files a rule needed but could not read in full, with the steps they matter for.
  W.scan = async function scan(files, { notes = [], links = [], partial = false, onProgress = () => {} } = {}) {
    const findings = [];
    const unchecked = [...notes];
    const troubled = new Set();
    const problems = new Map();
    const unread = new Map();
    const texts = new Map();
    const open = (file) => {
      if (!texts.has(file)) {
        texts.set(file, (async () => {
          if (file.size > W.limits.configBytes) throw new Error('the file is larger than 2 MB');
          return W.decode(await file.read());
        })());
      }
      return texts.get(file);
    };
    const byPath = new Map(files.map((file) => [file.path.toLowerCase(), file]));
    const near = {
      open, links,
      file: (path) => byPath.get(path.toLowerCase()),
      inside: (folder) => files.filter(({ path }) => path.slice(0, Math.max(0, path.lastIndexOf('/'))).toLowerCase() === folder.toLowerCase()),
    };
    const miss = (path, lane) => unread.set(path, (unread.get(path) ?? new Set()).add(lane));
    const blame = (rule, path, message) => {
      troubled.add(rule.id);
      miss(path, rule.lane);
      problems.set(message, (problems.get(message) ?? new Set()).add(path));
    };
    for (const link of links) for (const rule of W.rulesBehind(link)) blame(rule, link, W.NOT_FOLLOWED);
    if (partial) for (const rule of W.rules) troubled.add(rule.id);

    const add = (rule, file, root, hit) => {
      const [name = ''] = hit.keys ?? [];
      const key = (rule.events === 'git' && W.gitEvent(name)) || name;
      const events = rule.events === 'git' ? W.gitEvents : rule.events;
      findings.push({
        rule: rule.id, lane: rule.lane, tool: rule.tool, agent: rule.agent ?? false, title: rule.title,
        when: hit.when ?? (events && Object.hasOwn(events, key) ? events[key] : rule.when.replace('{0}', () => key)),
        command: hit.command, path: hit.path ?? file.path, line: hit.line, folder: root.slice(0, -1),
        note: [hit.note, root && `Applies when you use the subfolder ${root.slice(0, -1)}.`].filter(Boolean).join(' '),
        gate: hit.gate ?? rule.gate, why: rule.why, doc: rule.doc,
      });
    };

    for (const file of files) {
      for (const { rule, root } of W.matchRules(file.path)) {
        const name = file.path.slice(file.path.lastIndexOf('/') + 1);
        if (rule.read.startsWith('git-')) continue; // scanGit reads these.
        if (rule.names && !new RegExp(rule.names, 'i').test(name)) { blame(rule, file.path, 'it is a program that writes the settings, and programs are not run'); continue; }
        if (rule.read === 'script' && rule.events === 'git' && !W.gitEvent(name)) continue;
        if (rule.beside && !near.file(`${root}${rule.beside}`)) continue;
        try {
          const hits = (await W.readers[rule.read](await open(file), rule, { root, path: file.path, ...near, problem: (message) => blame(rule, file.path, message) }))
            .filter((hit) => rule.events !== 'git' || rule.read !== 'json' || W.gitEvent(hit.keys[0]));
          for (const hit of hits) add(rule, file, root, { keys: [name], ...hit });
        } catch (error) {
          blame(rule, file.path, error.message);
        }
      }
    }

    const hasGit = await W.scanGit(files, near, { add, blame });
    for (const [message, paths] of problems) {
      const [first, ...others] = paths;
      unchecked.push(`${first}${others.length ? ` and ${others.length} more file(s)` : ''}: ${message}.`);
    }
    await searchText(files, { add, open, unchecked, troubled, miss, onProgress });
    noteGaps(files, unchecked, troubled, hasGit);

    const order = [...Object.keys(W.LANES), 'text'];
    const depth = (f) => (f.folder ? f.folder.split('/').length : 0);
    const rank = (f) => W.rules.findIndex((r) => r.id === f.rule);
    findings.sort((a, b) => order.indexOf(a.lane) - order.indexOf(b.lane) || depth(a) - depth(b) || rank(a) - rank(b));
    const found = new Set(findings.map((f) => f.rule));
    const notFound = W.rules.filter((r) => !found.has(r.id) && !troubled.has(r.id)).map((r) => ({ title: r.title, files: r.files }));
    return { files: files.length, findings, partial, unread: [...unread].map(([path, lanes]) => ({ path, lanes: [...lanes] })), unchecked, notFound };
  };

  async function searchText(files, { add, open, unchecked, troubled, miss, onProgress }) {
    let budget = W.limits.allTextBytes;
    let tooLarge = 0;
    let overBudget = 0;
    let unread = 0;
    let binary = 0;
    const rules = W.rules.filter((rule) => rule.read === 'unicode');
    const texts = files.filter(({ path }) => !W.isPackageFile(path) && !GIT_FOLDER.test(path) && !NOT_TEXT.test(path) && !ARCHIVE.test(path));
    const chosen = texts.filter((file) => {
      if (file.size > W.limits.textBytes) tooLarge++;
      else if (!file.namesOnly && file.size > budget) overBudget++;
      else if (!file.namesOnly) { budget -= file.size; return true; }
      return false;
    });
    for (const [i, file] of chosen.entries()) {
      if (i % BATCH === 0) {
        await onProgress(i, chosen.length);
        await Promise.allSettled(chosen.slice(i, i + BATCH).map(open));
      }
      let text;
      try { text = await open(file); } catch { unread++; miss(file.path, 'text'); continue; }
      if (text.includes('\0') && !W.isAgentFile(file.path)) { binary++; continue; }
      for (const rule of rules) {
        const hit = W.findHidden(text, rule.chars);
        if (hit) add(rule, file, '', { ...hit, note: [W.isAgentFile(file.path) && 'AI agents read this file as instructions.', hit.note].filter(Boolean).join(' ') });
      }
    }
    if (tooLarge || overBudget || unread || binary || texts.some((file) => file.namesOnly)) for (const rule of rules) troubled.add(rule.id);
    if (tooLarge) unchecked.push(`Hidden text in ${tooLarge} text file(s) larger than 1 MB.`);
    if (overBudget) unchecked.push(`Hidden text in ${overBudget} file(s), because the project has more than 100 MB of text.`);
    if (binary) unchecked.push(`Hidden text in ${binary} file(s) that do not look like text.`);
    if (unread) unchecked.push(`Hidden text in ${unread} file(s) that could not be read.`);
  }

  function noteGaps(files, unchecked, troubled, hasGit) {
    const count = (pattern) => files.filter(({ path }) => pattern.test(path)).length;
    if (!hasGit) {
      unchecked.push('Git hooks and git settings, because there is no .git folder here. A normal clone creates that folder without hooks from the project.');
      for (const rule of W.rules) if (rule.read.startsWith('git-')) troubled.add(rule.id);
    }
    if (files.some(({ path }) => W.isPackageFile(path))) unchecked.push('Files in node_modules, which holds downloaded packages.');
    if (count(ARCHIVE)) unchecked.push(`${count(ARCHIVE)} archive(s) inside the project. They were not opened.`);
    unchecked.push('What the packages you install do themselves. Their own install scripts are not part of this project.');
  }
})(globalThis.Wakelist ??= {});
