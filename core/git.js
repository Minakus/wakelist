// Author: Minakus
// Everything git itself would read in a project: each git folder, the folder a .git file points to, included
// settings, and hooks. What cannot be followed is reported for all git rules at once.
(function (W) {
  const join = (folder, name) => (folder ? `${folder}/${name}` : name);
  const parent = (path) => path.slice(0, Math.max(0, path.lastIndexOf('/')));
  const base = (path) => path.slice(path.lastIndexOf('/') + 1);

  // null when the path leaves the project, or is absolute.
  const resolve = (folder, target) => {
    const parts = folder ? folder.split('/') : [];
    const clean = target.replaceAll('\\', '/');
    if (/^(\/|~|%\(|[a-z]:)/i.test(clean)) return null;
    for (const part of clean.split('/')) {
      if (part === '..') { if (!parts.length) return null; parts.pop(); }
      else if (part && part !== '.') parts.push(part);
    }
    return parts.join('/');
  };

  W.resolvePath = resolve;

  // A git folder is one named .git, or any folder with the files HEAD and config (or commondir) in it.
  W.findGit = (paths) => {
    const all = new Set(paths.map((path) => path.toLowerCase()));
    const folders = new Map();
    const pointers = [];
    for (const path of paths.filter((p) => !W.isPackageFile(p))) {
      const inside = path.match(/^(?:.*?\/)?\.git(?=\/)/is)?.[0];
      if (inside) folders.set(inside.toLowerCase(), inside);
      const name = base(path).toLowerCase();
      if (name === '.git') pointers.push(path);
      const folder = parent(path);
      if (name === 'head' && ['config', 'commondir'].some((other) => all.has(join(folder, other).toLowerCase()))) folders.set(folder.toLowerCase(), folder);
    }
    return { folders: [...folders.values()], pointers };
  };

  // For GitHub, where only wanted files are requested.
  W.isGitPart = (path, { folders, pointers }) => pointers.includes(path) || folders.some((folder) => {
    const rest = path.toLowerCase().startsWith(folder && `${folder.toLowerCase()}/`) ? path.slice(folder ? folder.length + 1 : 0) : '';
    return /^(config|config\.worktree|commondir|hooks\/[^/]+)$/i.test(rest);
  });

  const HUSKY_STUB = /^\. "\$\(dirname "\$0"\)\/h"$/;

  W.scanGit = async (files, near, { add: report, blame }) => {
    // Two worktrees can share one folder, so the same command can turn up twice.
    const told = new Set();
    const add = (rule, file, root, hit) => {
      const mark = [rule.id, file.path, hit.line, hit.command].join('\n');
      if (!told.has(mark)) report(rule, file, root, hit);
      told.add(mark);
    };
    const rules = W.rules.filter((rule) => rule.read.startsWith('git-'));
    const [hookRule, movedRule] = ['git-hooks', 'git-hooks-path'].map((id) => rules.find((rule) => rule.id === id));
    const trouble = (path, message) => { for (const rule of rules) blame(rule, path, message); };
    const { folders, pointers } = W.findGit(files.map((file) => file.path));
    // home: where the working files are. A relative core.hooksPath starts there.
    const homeOf = (folder) => (base(folder).toLowerCase() === '.git' ? parent(folder) : folder);
    const queue = folders.map((folder) => ({ folder }));
    const done = new Set();
    const isGiven = (folder) => files.some(({ path }) => path.toLowerCase().startsWith(`${folder.toLowerCase()}/`));
    const visit = (from, target, home) => {
      const folder = resolve(parent(from), target);
      if (folder === null || !isGiven(folder)) trouble(from, `it points git to "${target}", which is not part of what you gave`);
      else queue.push({ folder, home });
    };

    for (const path of pointers) {
      try {
        const target = (await near.open(near.file(path))).match(/^gitdir:[ \t]*(.+?)\s*$/)?.[1];
        if (target) visit(path, target, parent(path)); else trouble(path, 'it is a file, but not in the form git uses to point to a folder');
      } catch (error) { trouble(path, error.message); }
    }

    const readHooks = async (folder, rule, root, more) => {
      let stubs = 0;
      for (const link of near.links) if (parent(link).toLowerCase() === folder.toLowerCase() && W.gitEvent(base(link))) blame(rule, link, W.NOT_FOLLOWED);
      const hooks = near.inside(folder).filter((file) => W.gitEvent(base(file.path)));
      for (const file of hooks) {
        try {
          for (const hit of W.readers.script(await near.open(file), rule)) {
            if (rule === movedRule && HUSKY_STUB.test(hit.command)) stubs++; else add(rule, file, root, { ...hit, ...more, keys: [base(file.path)] });
          }
        } catch (error) { trouble(file.path, error.message); }
      }
      if (!stubs) return hooks.length > 0;
      // Husky fills a folder with one identical file per git event. Each only starts the file "h" beside it.
      const shared = near.file(join(folder, 'h'));
      if (!shared) return false;
      try {
        for (const hit of W.readers.script(await near.open(shared), rule)) add(rule, shared, root, { ...hit, ...more, note: `${stubs} git hooks all start this one file. Husky writes it to start the hook of the same name in .husky. ${more.note}` });
      } catch (error) { trouble(shared.path, error.message); }
      return true;
    };

    // maybe: only in force on a condition that cannot be seen here.
    const readSettings = async (path, seen = new Set(), note = '', maybe = false) => {
      const file = near.file(path);
      if (!file || seen.has(path.toLowerCase())) return [];
      seen.add(path.toLowerCase());
      let settings;
      try { settings = W.parseGitConfig(await near.open(file)).map((s) => ({ ...s, file, note, maybe })); } catch (error) { trouble(path, error.message); return []; }
      const all = [];
      for (const setting of settings) {
        all.push(setting);
        if (!/^include(if)?$/.test(setting.section) || setting.name !== 'path') continue;
        const target = resolve(parent(path), setting.value);
        if (target === null || !near.file(target)) {
          setting.lost = true;
          trouble(path, `it loads more settings from "${setting.value}", which is not part of what you gave`);
        }
        else {
          const onCondition = setting.section === 'includeif';
          all.push(...await readSettings(target, seen, `Loaded by ${path}, line ${setting.line}${onCondition ? ', if a condition is met' : ''}.`, maybe || onCondition));
        }
      }
      return all;
    };

    for (const { folder, home: given } of queue) { // It grows while it runs.
      const usual = given ?? homeOf(folder);
      let home = usual;
      const mark = `${folder}\n${usual}`.toLowerCase();
      if (done.has(mark)) continue;
      done.add(mark);
      const root = usual ? `${usual}/` : '';
      const common = near.file(join(folder, 'commondir'));
      if (common) { try { visit(common.path, (await near.open(common)).trim(), given); } catch (error) { trouble(common.path, error.message); } }
      const settings = [
        ...await readSettings(join(folder, 'config')),
        ...await readSettings(join(folder, 'config.worktree'), new Set(), 'Git reads this file when extensions.worktreeConfig is on.', true),
      ];
      const moved = settings.findLast((s) => s.section === 'core' && s.name === 'worktree');
      if (moved) home = resolve(folder, moved.value) ?? home;
      for (const { at, off, gate, note, file, value } of W.hookPlaces(settings, join(folder, 'hooks'), (target) => resolve(home, target), isGiven)) {
        const found = at !== null && await readHooks(at, file ? movedRule : hookRule, root, { gate, note });
        if (file && !found && !off) trouble(file.path, `git takes its hooks from "${value}", and they were not all found there`);
      }
      const { hits, strangers } = W.gitPrograms(settings, rules);
      for (const { rule, file, ...hit } of hits) add(rule, file, root, hit);
      for (const [path, names] of strangers) {
        const list = [...names];
        trouble(path, `git's documentation does not list ${list.slice(0, 5).join(', ')}${list.length > 5 ? ` and ${list.length - 5} more` : ''}, so another program may use it to start something`);
      }
    }
    return folders.length + pointers.length > 0;
  };
})(globalThis.Wakelist ??= {});
