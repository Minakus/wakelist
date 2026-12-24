// Author: Minakus
// The same result as plain text (command line) and as Markdown (copy button).
(function (W) {
  const things = (n) => (n === 1 ? '1 command' : `${n} commands`);

  // Which steps lack a full answer, because a file they need was not read in full.
  W.isUnsure = ({ partial, unread }, lane) => partial || unread.some(({ lanes }) => lanes.includes(lane));

  W.summary = ({ findings, partial, unread }) => {
    const count = (lane) => findings.filter((f) => f.lane === lane).length;
    const parts = [['open', 'when you open it'], ['install', 'when you install or build'], ['commit', 'when you commit or use git']]
      .filter(([lane]) => count(lane)).map(([lane, words]) => `${count(lane)} ${words}`);
    const total = findings.length - count('text');
    const hidden = count('text') ? ` Hidden text found in ${count('text')} place${count('text') > 1 ? 's' : ''}.` : '';
    const gap = [partial && 'Part of the project could not be read.', unread.length && `${unread.length} file${unread.length > 1 ? 's' : ''} could not be fully checked.`].filter(Boolean).join(' ');
    if (total) return `Found ${things(total)} that can start by ${total === 1 ? 'itself' : 'themselves'}: ${parts.join(', ')}.${hidden}${gap && ` ${gap}`}`;
    if (gap) return `${gap} In the rest, no command was found that starts by itself.${hidden}`;
    return `Found no command that starts by itself in the places this tool knows.${hidden}`;
  };

  W.CAVEAT = 'This is a list of what was found, not a verdict. It cannot tell you what a command is for, and it does not read the project\'s own code.';

  const fence = (text) => {
    const ticks = '`'.repeat(Math.max(3, ...[...text.matchAll(/`+/g)].map((m) => m[0].length + 1)));
    return `${ticks}\n${text}\n${ticks}`;
  };
  // Names come from the scanned project, so they must not be able to form links or images in the report.
  const code = (text) => `\`${W.flat(text).replace(/`/g, '\'')}\``;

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
  const markText = (text) => W.flat(text).replace(/[\\*_[\]<>!|]/g, '\\$&').replace(/:\/\/|www\./gi, (part) => [...part].map((c) => (/\w/.test(c) ? c : `\\${c}`)).join(''));

  W.toText = (name, report) => {
    const indent = (text) => W.visible(text).split('\n').map((l) => `      ${l}`).join('\n');
    const lines = [W.flat(name), W.summary(report)];
    for (const [lane, { title }] of [...Object.entries(W.LANES), ['text', { title: 'Hidden text' }]]) {
      const found = report.findings.filter((f) => f.lane === lane);
      if (found.length) lines.push('', title.toUpperCase());
      for (const f of found) {
        lines.push('', `  ${f.title}`, indent(f.command), `    where  ${W.flat(f.path)}:${f.line}`, `    when   ${W.flat(f.when)}`);
        if (f.note) lines.push(`    note   ${W.flat(f.note)}`);
        lines.push(`    before ${f.gate}`, `    why    ${f.why}`, `    docs   ${f.doc}`);
      }
    }
    lines.push('', 'COULD NOT CHECK', ...report.unchecked.map((u) => `  - ${W.flat(u)}`));
    if (report.notFound.length) lines.push('', 'LOOKED FOR, NOT FOUND', `  ${report.notFound.map((r) => r.title).join('; ')}`);
    return `${lines.join('\n')}\n\n${W.CAVEAT}`;
  };
})(globalThis.Wakelist ??= {});
