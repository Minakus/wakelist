// Author: Minakus
// The same result as plain text (command line) and as Markdown (copy button).
(function (W) {
  const things = (n) => (n === 1 ? '1 command' : `${n} commands`);

  W.summary = ({ findings }) => {
    const count = (lane) => findings.filter((f) => f.lane === lane).length;
    const parts = [['open', 'when you open it'], ['install', 'when you install or build'], ['commit', 'when you commit']]
      .filter(([lane]) => count(lane)).map(([lane, words]) => `${count(lane)} ${words}`);
    const total = findings.length - count('text');
    const hidden = count('text') ? ` Hidden text found in ${count('text')} place${count('text') > 1 ? 's' : ''}.` : '';
    if (total) return `Found ${things(total)} that can start by ${total === 1 ? 'itself' : 'themselves'}: ${parts.join(', ')}.${hidden}`;
    return `Found no command that starts by itself in the places this tool knows.${hidden}`;
  };

  W.CAVEAT = 'This is a list of what was found, not a verdict. It cannot tell you what a command is for, and it does not read the project\'s own code.';

  const fence = (text) => {
    const ticks = '`'.repeat(Math.max(3, ...[...text.matchAll(/`+/g)].map((m) => m[0].length + 1)));
    return `${ticks}\n${text}\n${ticks}`;
  };
  // Names come from the scanned project, so they must not be able to form links or images in the report.
  const code = (text) => `\`${W.visible(text).replace(/[`\n]/g, '\'')}\``;

  W.toMarkdown = (name, report) => {
    const lines = [`# What starts by itself in ${code(name)}`, '', W.summary(report), '', `_${W.CAVEAT}_`];
    for (const [lane, { title }] of [...Object.entries(W.LANES), ['text', { title: 'Hidden text' }]]) {
      const found = report.findings.filter((f) => f.lane === lane);
      if (!found.length) continue;
      lines.push('', `## ${title}`);
      for (const f of found) {
        lines.push('', `### ${f.title}`, '', fence(W.visible(f.command)), '', `- Where: ${code(`${f.path}:${f.line}`)}`, `- When: ${markText(f.when)}`);
        if (f.note) lines.push(`- Note: ${markText(f.note)}`);
        lines.push(`- What stands in the way: ${f.gate}`, `- Why it matters: ${f.why}`, `- Official docs: ${f.doc}`);
      }
    }
    lines.push('', '## Could not check', '', ...report.unchecked.map((u) => `- ${markText(u)}`));
    if (report.notFound.length) lines.push('', '## Looked for, not found', '', ...report.notFound.map((r) => `- ${r.title}`));
    return `${lines.join('\n')}\n`;
  };
  const markText = (text) => W.visible(text).replace(/[\\*_[\]<>!|]/g, '\\$&').replace(/:\/\/|www\./gi, (part) => [...part].map((c) => (/\w/.test(c) ? c : `\\${c}`)).join('')).replace(/\n/g, ' ');

  W.toText = (name, report) => {
    const indent = (text) => W.visible(text).split('\n').map((l) => `      ${l}`).join('\n');
    // One field, one line: a name with a line break in it must not be able to fake a section.
    const flat = (text) => W.visible(text).replace(/\n/g, '⟨U+000A⟩');
    const lines = [flat(name), W.summary(report)];
    for (const [lane, { title }] of [...Object.entries(W.LANES), ['text', { title: 'Hidden text' }]]) {
      const found = report.findings.filter((f) => f.lane === lane);
      if (found.length) lines.push('', title.toUpperCase());
      for (const f of found) {
        lines.push('', `  ${f.title}`, indent(f.command), `    where  ${flat(f.path)}:${f.line}`, `    when   ${flat(f.when)}`);
        if (f.note) lines.push(`    note   ${flat(f.note)}`);
        lines.push(`    before ${f.gate}`, `    why    ${f.why}`, `    docs   ${f.doc}`);
      }
    }
    lines.push('', 'COULD NOT CHECK', ...report.unchecked.map((u) => `  - ${flat(u)}`));
    if (report.notFound.length) lines.push('', 'LOOKED FOR, NOT FOUND', `  ${report.notFound.map((r) => r.title).join('; ')}`);
    return `${lines.join('\n')}\n\n${W.CAVEAT}`;
  };
})(globalThis.Wakelist ??= {});
