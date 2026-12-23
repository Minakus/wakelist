// Author: Minakus
// Rebuilds rules/git-known.js from a saved copy of https://git-scm.com/docs/git-config (the page is read, not downloaded).
//   node tools/git_names.js git-config.html
const fs = require('node:fs');
const path = require('node:path');

const page = fs.readFileSync(process.argv[2], 'utf8');
const names = new Set(['filter.*.process', 'filter.*.required']); // Listed in gitattributes instead.
for (const [, title] of page.matchAll(/<dt class="hdlist1" id="Documentation\/git-config\.txt-[^>]*>([\s\S]*?)<\/dt>/g)) {
  const name = title.replace(/<[^>]+>/g, '').replace(/&lt;.*?&gt;/g, '*').replace(/&#8203;|\u200B|\s|\(deprecated\)/g, '').split('=')[0];
  if (/^[a-z][\w-]*(\.[^.]+)*\.[\w*-]+$/i.test(name)) names.add(name.toLowerCase());
}
const lines = [''];
for (const name of [...names].sort()) {
  if (lines.at(-1).length + name.length > 150) lines.push('');
  lines[lines.length - 1] += `${lines.at(-1) && ' '}${name}`;
}
fs.writeFileSync(path.join(__dirname, '../rules/git-known.js'), `// Author: Minakus
// Every setting listed on https://git-scm.com/docs/git-config, made by tools/git_names.js on ${new Date().toISOString().slice(0, 10)}.
// A setting that is not here goes to "Could not check", because it could name a program.
(globalThis.Wakelist ??= {}).gitKnown = \`
${lines.join('\n')}
\`.trim().split(/\\s+/);
`);
console.log(`${names.size} names`);
