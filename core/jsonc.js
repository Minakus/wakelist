// Author: Minakus
// JSON with comments and trailing commas, keeping the line of every value.
// A node is { type: 'object', kids: Map }, { type: 'array', kids: [] } or { type: 'value', value }, each with a line.
(globalThis.Wakelist ??= {}).parseJsonc = function parseJsonc(text) {
  const MAX_DEPTH = 200;
  let at = 0;
  let line = 1;

  const fail = (message) => { throw new SyntaxError(`line ${line}: ${message}`); };

  const skipBlank = () => {
    for (;;) {
      const c = text[at];
      if (c === '\n') { line++; at++; }
      else if (c === ' ' || c === '\t' || c === '\r' || c === '\uFEFF') at++;
      else if (c === '/' && text[at + 1] === '/') {
        while (at < text.length && !'\n\r\u2028\u2029'.includes(text[at])) at++;
        if (text[at] === '\u2028' || text[at] === '\u2029') fail('programs differ on where this comment ends');
      } else if (c === '/' && text[at + 1] === '*') {
        const end = text.indexOf('*/', at + 2);
        if (end < 0) fail('comment is never closed');
        for (; at < end + 2; at++) if (text[at] === '\n') line++;
      } else return c;
    }
  };

  const readString = () => {
    const start = at++;
    while (at < text.length && text[at] !== '"' && text[at] !== '\n') at += text[at] === '\\' ? 2 : 1;
    if (text[at] !== '"') fail('text is never closed with a quote');
    at++;
    try { return JSON.parse(text.slice(start, at).replaceAll('\t', '\\t')); } catch { return fail('text contains a broken escape'); }
  };

  const readValue = (depth) => {
    if (depth > MAX_DEPTH) fail('nested too deeply');
    const c = skipBlank();
    const start = line;
    if (c === '"') return { type: 'value', value: readString(), line: start };
    if (c === '{' || c === '[') {
      const close = c === '{' ? '}' : ']';
      const kids = c === '{' ? new Map() : [];
      at++;
      while (skipBlank() !== close) {
        if (at >= text.length) fail(`missing ${close}`);
        if (c === '{') {
          if (text[at] !== '"') fail('expected a name in double quotes');
          const name = readString();
          if (skipBlank() !== ':') fail('expected a colon');
          at++;
          kids.set(name, readValue(depth + 1));
        } else kids.push(readValue(depth + 1));
        if (skipBlank() === ',') at++;
        else if (text[at] !== close) fail(`expected a comma or ${close}`);
      }
      at++;
      return { type: c === '{' ? 'object' : 'array', kids, line: start };
    }
    const word = /[-+\w.]*/y;
    word.lastIndex = at;
    const [raw] = word.exec(text);
    if (!/^(true|false|null|-?\d+(\.\d+)?([eE][-+]?\d+)?)$/.test(raw)) fail('unexpected character');
    at += raw.length;
    return { type: 'value', value: JSON.parse(raw), line: start };
  };

  const root = readValue(0);
  if (skipBlank() !== undefined) fail('extra text after the end');
  return root;
};
