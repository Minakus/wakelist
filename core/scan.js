// Author: Minakus
// Runs every rule over a list of { path, size, read } files. Nothing in here executes, resolves or downloads what it reads.
(function (W) {
  const MB = 1024 * 1024;
  const BATCH = 64;
  W.limits = { configBytes: 2 * MB, textBytes: 1 * MB, allTextBytes: 100 * MB };
  W.LANES = {
    open: { title: 'When you open it', about: 'Editor tasks, AI agent hooks and servers, dev containers, direnv.', empty: 'No command found that starts when you open the folder.' },
    install: { title: 'When you install or build', about: 'Scripts for npm, Composer, pip and Cargo.', empty: 'No command found that starts when you install.' },
    commit: { title: 'When you commit', about: 'Git hooks, Husky, pre-commit.', empty: 'No command found that starts when you commit.' },
  };

  const SKIP_FOLDER = /(^|\/)node_modules\//i;
  // Folders with thousands of files and nothing a rule reads. Loaders do not walk into them.
  W.skipFolder = (path) => /(^|\/)(node_modules|\.git\/objects)$/i.test(path);
  const GIT_FOLDER = /(^|\/)\.git\//i;
  const ARCHIVE = /\.(zip|7z|rar|tar|tgz|gz|xz|bz2|zst|jar|whl|vsix)$/i;
  const NOT_TEXT = /\.(png|jpe?g|gif|webp|avif|ico|bmp|tiff?|psd|mp[34]|m4a|wav|ogg|flac|mov|avi|mkv|webm|pdf|docx?|xlsx?|pptx?|woff2?|ttf|otf|eot|exe|dll|so|dylib|a|o|obj|lib|class|pyc|wasm|node|bin|dat|db|sqlite3?|pack|idx|npy|npz|pt|onnx)$/i;

  const matcher = (pattern) => new RegExp(`^((?:.*/)?)${pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]+')}$`, 'i');

  // Paths are compared without case because Windows and macOS open .VSCode/Tasks.json as .vscode/tasks.json.
  W.matchRules = (path) => (SKIP_FOLDER.test(path) ? [] : W.rules.flatMap((rule) => {
    for (const pattern of rule.files) {
      const hit = path.match(matcher(pattern));
      if (hit) return [{ rule, root: hit[1] }];
    }
    return [];
  }));

  W.scan = async function scan(files, { notes = [], onProgress = () => {} } = {}) {
    const findings = [];
    const unchecked = [...notes];
    const troubled = new Set();
    const problems = new Map();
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
    const lower = files.map((file) => ({ file, path: file.path.toLowerCase() }));
    const find = (start) => lower.filter(({ path }) => path.startsWith(start.toLowerCase())).map(({ file }) => file);

    const add = (rule, file, root, hit) => {
      const [key = ''] = hit.keys ?? [];
      const events = rule.events === 'git' ? W.gitEvents : rule.events;
      findings.push({
        rule: rule.id, lane: rule.lane, tool: rule.tool, agent: rule.agent ?? false, title: rule.title,
        when: events?.[key] ?? rule.when.replace('{0}', key),
        command: hit.command, path: hit.path ?? file.path, line: hit.line,
        note: [hit.note, root && `Applies when you use the subfolder ${root.slice(0, -1)}.`].filter(Boolean).join(' '),
        gate: rule.gate, why: rule.why, doc: rule.doc,
      });
    };

    for (const file of files) {
      for (const { rule, root } of W.matchRules(file.path)) {
        const name = file.path.slice(file.path.lastIndexOf('/') + 1);
        if (rule.read === 'script' && rule.events === 'git' && !W.gitEvents[name]) continue;
        if (rule.beside && !find(`${root}${rule.beside}`).length) continue;
        try {
          const hits = await W.readers[rule.read](await open(file), rule, { root, find, open });
          for (const hit of hits) add(rule, file, root, { keys: [name], ...hit });
        } catch (error) {
          troubled.add(rule.id);
          problems.set(error.message, (problems.get(error.message) ?? new Set()).add(file.path));
        }
      }
    }

    for (const [message, paths] of problems) {
      const [first, ...others] = paths;
      unchecked.push(`${first}${others.length ? ` and ${others.length} more file(s)` : ''}: ${message}.`);
    }
    await searchText(files, { add, open, unchecked, troubled, onProgress });
    noteGaps(files, unchecked, troubled);

    const order = [...Object.keys(W.LANES), 'text'];
    const depth = (f) => f.path.split('/').length;
    findings.sort((a, b) => order.indexOf(a.lane) - order.indexOf(b.lane) || depth(a) - depth(b));
    const found = new Set(findings.map((f) => f.rule));
    const notFound = W.rules.filter((r) => !found.has(r.id) && !troubled.has(r.id)).map((r) => ({ title: r.title, files: r.files }));
    return { files: files.length, findings, unchecked, notFound };
  };

  async function searchText(files, { add, open, unchecked, troubled, onProgress }) {
    let budget = W.limits.allTextBytes;
    let tooLarge = 0;
    let overBudget = 0;
    let unread = 0;
    const rules = W.rules.filter((rule) => rule.read === 'unicode');
    const texts = files.filter(({ path }) => !SKIP_FOLDER.test(path) && !GIT_FOLDER.test(path) && !NOT_TEXT.test(path) && !ARCHIVE.test(path));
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
      try { text = await open(file); } catch { unread++; continue; }
      if (text.slice(0, 8000).includes('\0')) continue;
      for (const rule of rules) {
        const hit = W.findHidden(text, rule.chars);
        if (hit) add(rule, file, '', { ...hit, note: [W.isAgentFile(file.path) && 'AI agents read this file as instructions.', hit.note].filter(Boolean).join(' ') });
      }
    }
    if (tooLarge || overBudget || unread || texts.some((file) => file.namesOnly)) for (const rule of rules) troubled.add(rule.id);
    if (tooLarge) unchecked.push(`Hidden text in ${tooLarge} text file(s) larger than 1 MB.`);
    if (overBudget) unchecked.push(`Hidden text in ${overBudget} file(s), because the project has more than 100 MB of text.`);
    if (unread) unchecked.push(`Hidden text in ${unread} file(s) that could not be read.`);
  }

  function noteGaps(files, unchecked, troubled) {
    const count = (pattern) => files.filter(({ path }) => pattern.test(path)).length;
    if (!count(GIT_FOLDER)) {
      unchecked.push('Git hooks and git settings, because there is no .git folder here. A normal clone creates that folder without hooks from the project.');
      for (const rule of W.rules) if (rule.files.some((f) => f.startsWith('.git/'))) troubled.add(rule.id);
    }
    if (count(SKIP_FOLDER)) unchecked.push('Files in node_modules, which holds downloaded packages.');
    if (count(ARCHIVE)) unchecked.push(`${count(ARCHIVE)} archive(s) inside the project. They were not opened.`);
    unchecked.push('What the packages you install do themselves. Their own install scripts are not part of this project.');
  }
})(globalThis.Wakelist ??= {});
