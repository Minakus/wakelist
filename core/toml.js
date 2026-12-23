// Author: Minakus
// TOML into the same node tree that parseJsonc makes. Anything it does not know is an error, so it gets reported.
(globalThis.Wakelist ??= {}).parseToml = function parseToml(text) {
  let at = text[0] === '\uFEFF' ? 1 : 0;
  let line = 1;
  const root = { type: 'object', kids: new Map(), line: 1 };
  const fail = (message) => { throw new SyntaxError(`line ${line}: ${message}`); };
  const move = (count) => { for (const end = at + count; at < end; at++) if (text[at] === '\n') line++; };
  const skip = (blank) => {
    for (;;) {
      if (text[at] === '#') while (at < text.length && text[at] !== '\n') {
        if (text[at] === '\r' && text[at + 1] !== '\n') fail('a comment holds a stray carriage return');
        at++;
      }
      if (at >= text.length || !blank.includes(text[at])) return text[at];
      move(1);
    }
  };
  const SPACES = ' \t\r';
  const ALL = ' \t\r\n';

  const unescape = (body) => body.replace(/\\(?:u([\da-f]{4})|U([\da-f]{8})|x([\da-f]{2})|[ \t]*\r?\n\s*|([\s\S]))/gi, (all, u, U, x, c) => {
    if (u || U || x) { try { return String.fromCodePoint(parseInt(u ?? U ?? x, 16)); } catch { return fail('text contains a broken escape'); } }
    if (c === undefined) return '';
    return { b: '\b', t: '\t', n: '\n', f: '\f', r: '\r', e: '\u001b', '"': '"', '\\': '\\' }[c] ?? fail('text contains a broken escape');
  });
  const readString = () => {
    const mark = text[at];
    const long = text.startsWith(mark.repeat(3), at);
    const close = long ? mark.repeat(3) : mark;
    let end = at + close.length;
    while (end < text.length && !text.startsWith(close, end)) {
      if (!long && text[end] === '\n') fail('text is never closed with a quote');
      end += mark === '"' && text[end] === '\\' ? 2 : 1;
    }
    if (end >= text.length) fail('text is never closed with a quote');
    while (long && text[end + 3] === mark) end++; // Up to two quotes may touch the end.
    let body = text.slice(at + close.length, end);
    if (long) body = body.replace(/^\r?\n/, '');
    move(end + close.length - at);
    return mark === '"' ? unescape(body) : body;
  };
  const readKey = () => {
    const names = [];
    for (;;) {
      const c = skip(SPACES);
      if (c === '"' || c === '\'') names.push(readString());
      else {
        const start = at;
        while (/[\w-]/.test(text[at] ?? '')) at++;
        if (start === at) fail('expected a name');
        names.push(text.slice(start, at));
      }
      if (skip(SPACES) !== '.') return names;
      at++;
    }
  };

  // Walks to a table and makes it on the way. In a list of tables, the last one is meant.
  const walk = (from, names) => names.reduce((node, name) => {
    if (!node.kids.has(name)) node.kids.set(name, { type: 'object', kids: new Map(), line });
    let next = node.kids.get(name);
    if (next.type === 'array') next = next.kids.at(-1);
    if (next?.type !== 'object') fail(`"${name}" is used twice in different ways`);
    return next;
  }, from);
  const assign = (table, depth) => {
    const names = readKey();
    if (text[at] !== '=') fail('expected an equals sign');
    at++;
    const target = walk(table, names.slice(0, -1));
    if (target.kids.has(names.at(-1))) fail(`"${names.at(-1)}" is set twice`);
    target.kids.set(names.at(-1), readValue(depth));
  };

  const readValue = (depth) => {
    if (depth > 100) fail('nested too deeply');
    const c = skip(SPACES);
    const start = line;
    if (c === '"' || c === '\'') return { type: 'value', value: readString(), line: start };
    if (c === '[' || c === '{') {
      const close = c === '[' ? ']' : '}';
      const node = { type: c === '[' ? 'array' : 'object', kids: c === '[' ? [] : new Map(), line: start };
      at++;
      while (skip(ALL) !== close) {
        if (at >= text.length) fail(`missing ${close}`);
        if (c === '[') node.kids.push(readValue(depth + 1)); else assign(node, depth + 1);
        if (skip(ALL) === ',') at++; else if (text[at] !== close) fail(`expected a comma or ${close}`);
      }
      at++;
      return node;
    }
    const begin = at;
    while (at < text.length && !',]}#\n'.includes(text[at])) at++;
    const raw = text.slice(begin, at).trim();
    if (!/^(true|false|[-+]?(\d[\w.:+ -]*|inf|nan))$/.test(raw)) fail('unexpected character');
    return { type: 'value', value: raw === 'true' ? true : raw === 'false' ? false : { raw }, line: start };
  };

  let table = root;
  while (skip(ALL) !== undefined) {
    if (text[at] === '[') {
      const list = text[at + 1] === '[';
      at += list ? 2 : 1;
      const names = readKey();
      if (!text.startsWith(list ? ']]' : ']', at)) fail('a heading is never closed');
      at += list ? 2 : 1;
      if (list) {
        const owner = walk(root, names.slice(0, -1));
        const all = owner.kids.get(names.at(-1)) ?? { type: 'array', kids: [], line };
        if (all.type !== 'array') fail(`"${names.at(-1)}" is used twice in different ways`);
        owner.kids.set(names.at(-1), all);
        table = { type: 'object', kids: new Map(), line };
        all.kids.push(table);
      } else table = walk(root, names);
    } else assign(table, 0);
    const c = skip(SPACES);
    if (c !== undefined && c !== '\n') fail('extra text at the end of the line');
  }
  return root;
};
