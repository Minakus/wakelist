// Author: Minakus
// The .git/config file: https://git-scm.com/docs/git-config#_syntax
(function (W) {
  // Drops comments and quotes, as git does. A backslash at the end of a line has been joined before this.
  const cleanValue = (raw) => {
    let out = '';
    let quoted = false;
    for (let i = 0; i < raw.length; i++) {
      const c = raw[i];
      if (c === '\\') { i++; out += { n: '\n', t: '\t', b: '' }[raw[i]] ?? raw[i] ?? ''; }
      else if (c === '"') quoted = !quoted;
      else if (!quoted && (c === '#' || c === ';')) break;
      else out += c;
    }
    return out.trim();
  };

  const settings = (text) => {
    const found = [];
    const rows = text.replaceAll('\r', '').split('\n');
    let section = '';
    for (let i = 0; i < rows.length; i++) {
      const line = i + 1;
      let row = rows[i].trim();
      while (/(^|[^\\])(\\\\)*\\$/.test(row.slice(-20)) && i + 1 < rows.length) row = row.slice(0, -1) + rows[++i].trimEnd();
      const head = row.match(/^\[\s*([\w.-]+)(?:\s+"((?:[^"\\]|\\.)*)")?\s*\]/);
      if (head) {
        section = head[1].toLowerCase() + (head[2] === undefined ? '' : `.${head[2].replace(/\\(.)/g, '$1')}`);
        row = row.slice(head[0].length).trimStart();
      }
      const name = row.match(/^[a-z][\w-]*/i)?.[0];
      if (!name) continue;
      const rest = row.slice(name.length).trimStart();
      found.push({ section, name: name.toLowerCase(), value: rest.startsWith('=') ? cleanValue(rest.slice(1)) : 'true', line });
    }
    return found;
  };

  const matches = (text, rule, problem) => {
    const all = settings(text);
    if (all.some(({ section }) => /^include(if)?(\.|$)/.test(section))) problem('it loads more settings from another file, which was not followed');
    return all.filter(({ section, name }) => rule.at.some((at) => (at.includes('*') ? section.startsWith(at.split('*')[0]) && at.endsWith(`.${name}`) : at === `${section}.${name}`)));
  };

  W.readers['git-config'] = (text, rule, { problem }) => matches(text, rule, problem)
    .filter(({ value }) => !(rule.ignore && new RegExp(rule.ignore, 'i').test(value)))
    .map(({ section, value, line }) => ({ command: value, line, keys: [section.split('.').slice(1).join('.')] }));

  // Husky fills a folder with one identical file per git event. Each only starts the file "h" beside it.
  const HUSKY_STUB = /^\. "\$\(dirname "\$0"\)\/h"$/;

  W.readers['git-hooks-path'] = async (text, rule, { root, file, inside, open, problem }) => {
    const found = [];
    for (const { value, line } of matches(text, rule, problem)) {
      const folder = value.replace(/^\.\//, '').replace(/\/+$/, '');
      const note = `Chosen by core.hooksPath in ${root}.git/config, line ${line}.`;
      const hooks = inside(`${root}${folder}`).filter((f) => W.isGitEvent(f.path.split('/').pop()));
      let stubs = 0;
      for (const hook of hooks) {
        for (const hit of W.readers.script(await open(hook), rule)) {
          if (HUSKY_STUB.test(hit.command)) stubs++;
          else found.push({ ...hit, path: hook.path, keys: [hook.path.split('/').pop()], note });
        }
      }
      const shared = file(`${root}${folder}/h`);
      if (stubs && shared) found.push(...W.readers.script(await open(shared), rule).map((hit) => ({ ...hit, path: shared.path, keys: [''], note: `${stubs} git hooks all start this one file. Husky writes it to start the hook of the same name in .husky. ${note}` })));
      if (!hooks.length || (stubs && !shared)) problem(`git takes its hooks from "${folder}", and they were not all found there. The folder may be outside what you gave`);
    }
    return found;
  };
})(globalThis.Wakelist ??= {});
