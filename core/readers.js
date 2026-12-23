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

  // Python ends a comment at a lone \r, JavaScript also at U+2028 and U+2029.
  const BREAK = /\r\n|[\n\r\u2028\u2029]/;
  const USUAL_SHELL = /^#!\s*\/(usr\/(local\/)?)?bin\/(env\s+)?(sh|bash|dash|zsh|ksh|python3?|node|perl|ruby)\s*$/;

  const script = (text, rule) => {
    if (text.includes('\0')) return [{ command: '(a compiled program, not readable text)', line: 1 }];
    const comment = rule.comment ?? '#';
    const rows = text.replace(/^\uFEFF/, '').split(BREAK);
    const first = rows.findIndex((l) => l.trim() && !l.trim().startsWith(comment));
    const odd = rows[0].startsWith('#!') && !USUAL_SHELL.test(rows[0]);
    if (first < 0) return odd ? [{ command: rows[0].trim(), line: 1 }] : [];
    return [{ command: `${odd && first > 0 ? `${rows[0].trim()}\n` : ''}${rows.slice(first).join('\n').trim()}`, line: odd ? 1 : first + 1 }];
  };

  // One YAML value: a plain or quoted text, or a block after | or >. Returns null for any other form.
  const yamlValue = (raw, more) => {
    if (/^[|>][-+\d]*\s*(#.*)?$/.test(raw)) return more.map((l) => l.trim()).filter(Boolean).join('\n');
    const whole = [raw, ...more.map((l) => l.trim())].filter(Boolean).join(' ').trim();
    const quoted = whole.match(/^(?:"((?:[^"\\]|\\["\\/])*)"|'((?:[^']|\'\')*)')\s*(?:#.*)?$/);
    if (quoted) return quoted[1]?.replace(/\\(.)/g, '$1') ?? quoted[2].replaceAll("''", "'");
    if (/^["'&*!{[|>%@`]/.test(whole)) return null;
    const note = whole.search(/\s#/);
    return (note < 0 ? whole : whole.slice(0, note)).trim();
  };

  // Reads YAML line by line. A line with a known key in a shape no pattern fits is reported.
  const lines = (text, rule, { problem }) => {
    const all = text.split(BREAK);
    const indent = (line) => line.length - line.trimStart().length;
    return all.flatMap((raw, i) => {
      if (raw.trimStart().startsWith('#')) return [];
      for (const { match, say } of rule.lines) {
        const hit = raw.trimEnd().match(new RegExp(match));
        if (!hit) continue;
        if (!say) return [];
        const column = raw.search(/[^\s-]/);
        const rest = all.slice(i + 1);
        const end = rest.findIndex((l) => l.trim() && indent(l) <= column);
        const value = yamlValue(hit[1], rest.slice(0, end < 0 ? undefined : end));
        if (value !== null) return [{ command: say.replace('{1}', () => value), line: i + 1 }];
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
