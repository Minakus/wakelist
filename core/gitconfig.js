// Author: Minakus
// Reads the format of .git/config: https://git-scm.com/docs/git-config#_syntax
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

  // Is the last backslash of this line a joining one, outside a comment?
  const joins = (row) => {
    let quoted = false;
    for (let i = 0; i < row.length; i++) {
      if (row[i] === '\\') { if (i === row.length - 1) return true; i++; }
      else if (row[i] === '"') quoted = !quoted;
      else if (!quoted && (row[i] === '#' || row[i] === ';')) return false;
    }
    return false;
  };

  // Returns [{ section, sub, name, value, line }]. Section and name are in lower case, the middle part is not.
  W.parseGitConfig = (text) => {
    const found = [];
    const rows = text.replace(/^\uFEFF/, '').replaceAll('\r\n', '\n').split('\n');
    let section = '';
    let sub = '';
    for (let i = 0; i < rows.length; i++) {
      const line = i + 1;
      let row = rows[i].trim();
      const head = row.match(/^\[\s*([\w-]+)(?:\.([\w.-]+))?(?:\s+"((?:[^"\\]|\\.)*)")?\s*\]/);
      if (head) {
        section = head[1].toLowerCase();
        sub = head[3]?.replace(/\\(.)/g, '$1') ?? head[2]?.toLowerCase() ?? '';
        row = row.slice(head[0].length).trimStart();
      }
      if (!row || row[0] === '#' || row[0] === ';') continue;
      const name = row.match(/^[a-z][a-z0-9-]*/i)?.[0];
      const rest = name && row.slice(name.length).trimStart();
      if (!name || !section || !/^($|[=#;])/.test(rest)) throw new SyntaxError(`line ${line} is written in a form this tool cannot read`);
      let value = rest;
      while (joins(value) && i + 1 < rows.length) value = value.slice(0, -1) + rows[++i].trimEnd();
      found.push({ section, sub, name: name.toLowerCase(), value: value[0] === '=' ? cleanValue(value.slice(1)) : 'true', line });
    }
    return found;
  };
})(globalThis.Wakelist ??= {});
