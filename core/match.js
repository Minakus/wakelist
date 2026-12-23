// Author: Minakus
// Which rules care about a path.
(function (W) {
  W.isPackageFile = (path) => /(^|\/)node_modules\//i.test(path);

  // Folders with thousands of files and nothing a rule reads. Loaders do not walk into them.
  W.skipFolder = (path) => /(^|\/)(node_modules|\.git\/objects)$/i.test(path);

  // Paths a rule reads through another file, or can only name. Needed so that GitHub is asked for them.
  W.isExtra = (path) => !W.isPackageFile(path) && /(^|\/)(build\.rs|build\/[^/]+\.rs)$/is.test(path);

  // Windows also starts Pre-Commit and pre-commit.exe as the pre-commit hook.
  W.gitEvent = (name = '') => {
    const plain = name.toLowerCase().replace(/\.exe$/, '');
    return Object.hasOwn(W.gitEvents, plain) ? plain : null;
  };

  const matcher = (pattern) => new RegExp(`^((?:.*/)?)${pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]+')}$`, 'is');

  // The s flag matters: without it, a line break in a folder name hides everything below that folder.
  // Paths are compared without case because Windows and macOS open .VSCode/Tasks.json as .vscode/tasks.json.
  W.matchRules = (path) => (W.isPackageFile(path) ? [] : W.rules.flatMap((rule) => {
    rule.patterns ??= rule.files.map(matcher);
    for (const pattern of rule.patterns) {
      const hit = path.match(pattern);
      if (hit) return [{ rule, root: hit[1] }];
    }
    return [];
  }));

  // A link named .vscode hides .vscode/tasks.json, so a link counts for every rule path that starts with it.
  W.rulesBehind = (path) => W.rules.filter((rule) => rule.files.some((pattern) => pattern.split('/').some((_, i, all) => matcher(all.slice(0, i + 1).join('/')).test(path))));
})(globalThis.Wakelist ??= {});
