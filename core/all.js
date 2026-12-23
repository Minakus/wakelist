// Author: Minakus
// Loads the shared files in Node. The page loads the same files with script tags.
for (const part of ['jsonc', 'text', 'toml', 'readers', 'tasks', 'projects', 'gitconfig', 'gitprograms', 'git', 'match', 'scan', 'zip', 'github', 'report']) require(`./${part}.js`);
for (const group of ['git-known', 'git-settings', 'open', 'agents', 'install', 'commit', 'hidden-text']) require(`../rules/${group}.js`);
module.exports = globalThis.Wakelist;
