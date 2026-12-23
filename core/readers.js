// Author: Minakus
// One reader per file format. Each takes the file text, a rule and { root, file, inside, open, problem },
// and returns the commands with their lines. Whatever it cannot follow goes to problem().
(function (W) {
  const isText = (node) => node?.type === 'value' && typeof node.value === 'string';
  const kid = (node, name) => (node?.type === 'object' ? node.kids.get(name) : undefined);
  // Quotes are only for reading. A word like | is left bare because VS Code hands it to the shell that way.
  const quote = (word) => (/\s|^$/.test(word) ? `"${word}"` : word);
  const words = (node) => (node?.type === 'array' ? node.kids : []).map((arg) => String(kid(arg, 'value')?.value ?? arg.value ?? '')).map(quote);

  // "scripts.install|prepare" picks named keys, "*" picks every key or list item.
  const pick = (node, path) => path.split('.').reduce((found, step) => found.flatMap(({ node: from, keys }) => {
    if (from.type === 'array') return step === '*' ? from.kids.map((next) => ({ node: next, keys })) : [];
    if (from.type !== 'object') return [];
    const names = step === '*' ? [...from.kids.keys()] : step.split('|').filter((name) => from.kids.has(name));
    return names.map((name) => ({ node: from.kids.get(name), keys: step === '*' || step.includes('|') ? [...keys, name] : keys }));
  }), [{ node, keys: [] }]);

  const SYSTEMS = { windows: 'On Windows.', osx: 'On macOS.', linux: 'On Linux.' };
  const FIELD_NOTES = { ...SYSTEMS, bash: 'On macOS and Linux.', powershell: 'On Windows.', commandWindows: 'On Windows.', command_windows: 'On Windows.' };

  const commands = (node, rule) => {
    if (isText(node)) return node.value.trim() ? [{ command: node.value, line: node.line }] : [];
    if (node.type === 'array') {
      if (rule.list === 'separate') return node.kids.flatMap((item) => commands(item, rule));
      return node.kids.length ? [{ command: words(node).join(' '), line: node.line }] : [];
    }
    if (node.type !== 'object') return [];
    const fields = (rule.fields ?? ['command']).filter((name) => isText(kid(node, name)));
    if (fields.length) {
      return fields.map((name) => ({
        command: [kid(node, name).value, ...(/^(command|exec)$/.test(name) ? words(kid(node, 'args')) : [])].join(' '),
        line: kid(node, name).line,
        note: FIELD_NOTES[name] ?? '',
      }));
    }
    // Dev containers allow { "name": command } to run several at once.
    return rule.id.startsWith('devcontainer') ? [...node.kids.values()].flatMap((item) => commands(item, rule)) : [];
  };

  const script = (text, rule) => {
    if (text.includes('\0')) return [{ command: '(a compiled program, not readable text)', line: 1 }];
    const comment = rule.comment ?? '#';
    const lines = text.replace(/^\uFEFF/, '').split('\n');
    const first = lines.findIndex((l) => l.trim() && !l.trim().startsWith(comment));
    return first < 0 ? [] : [{ command: lines.slice(first).join('\n').trim(), line: first + 1 }];
  };

  // Reads formats such as YAML line by line. A line with a known key in a shape no pattern fits is reported.
  const lines = (text, rule, { problem }) => {
    const all = text.replaceAll('\r', '').split('\n');
    const indent = (line) => line.length - line.trimStart().length;
    return all.flatMap((raw, i) => {
      if (raw.trimStart().startsWith('#')) return [];
      for (const { match, say } of rule.lines) {
        const hit = raw.match(new RegExp(match));
        if (!hit) continue;
        let value = hit[1] ?? '';
        if (/^[|>][-+\d]*$/.test(value.trim())) {
          const rest = all.slice(i + 1);
          const end = rest.findIndex((l) => l.trim() && indent(l) <= indent(raw));
          value = rest.slice(0, end < 0 ? undefined : end).map((l) => l.trim()).filter(Boolean).join('\n');
        }
        return say ? [{ command: say.replace('{1}', () => value), line: i + 1 }] : [];
      }
      if (new RegExp(rule.suspect).test(raw)) problem(`line ${i + 1} is written in a form this tool cannot read`);
      return [];
    });
  };

  W.nodes = { isText, kid, words, pick, SYSTEMS };
  W.readers = {
    // JSON, or TOML when the rule or the file name says so.
    json: (text, rule, { path, problem }) => {
      const root = rule.format === 'toml' || /\.toml$/i.test(path) ? W.parseToml(text) : W.parseJsonc(text);
      for (const key of rule.more ?? []) if (kid(root, key)) problem(`it loads more settings from another file ("${key}"), which was not followed`);
      return rule.at.flatMap((at) => pick(root, at)).flatMap(({ node, keys }) => commands(node, rule).map((c) => ({ ...c, keys })))
        .filter((c) => !(rule.ignore && new RegExp(rule.ignore).test(c.command)));
    },
    script,
    lines,
  };
})(globalThis.Wakelist ??= {});
