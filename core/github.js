// Author: Minakus
// Looks at a public GitHub repository without cloning it. Asks GitHub for the file list, then only for files a rule needs.
(function (W) {
  const API = 'https://api.github.com/repos/';
  const RAW = 'https://raw.githubusercontent.com/';
  const MAX_FILES = 200;
  const AT_ONCE = 12;

  W.parseRepo = (input) => {
    const [, owner, repo, branch = 'HEAD'] = input.trim().match(/^(?:https?:\/\/)?(?:www\.)?(?:github\.com\/)?([\w-]+)\/([\w.-]+?)(?:\.git)?(?:\/tree\/([^\s?#]+?))?\/?(?:[?#].*)?$/i) ?? [];
    if (!owner) throw new Error('That does not look like a GitHub address. Use github.com/owner/repo or owner/repo.');
    return { owner, repo, branch };
  };

  const ask = async (url) => {
    let answer;
    try { answer = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' }); } catch { throw new Error('GitHub could not be reached. Check your connection.'); }
    if (answer.status === 404) throw new Error('GitHub has no public repository or branch at that address.');
    if (answer.status === 409) throw new Error('This repository is empty.');
    if (answer.status === 403 || answer.status === 429) throw new Error('GitHub allows about 60 of these requests an hour from one address, and they are used up. Try later, or download the ZIP and drop it here.');
    if (!answer.ok) throw new Error(`GitHub answered with error ${answer.status}.`);
    return answer;
  };

  W.openGitHub = async function openGitHub(input) {
    const { owner, repo, branch } = W.parseRepo(input);
    const encoded = (path) => path.split('/').map(encodeURIComponent).join('/');
    const { tree, truncated } = await (await ask(`${API}${owner}/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`)).json();
    let left = MAX_FILES;
    // Files near the top matter most, so they get the limited number of requests first.
    const blobs = tree.filter((item) => item.type === 'blob').sort((a, b) => a.path.split('/').length - b.path.split('/').length);
    const links = blobs.filter((item) => item.mode === '120000').map((item) => item.path);
    const git = W.findGit(blobs.map((item) => item.path));
    const files = blobs.filter((item) => item.mode !== '120000').map(({ path, size }) => {
      const wanted = W.matchRules(path).length > 0 || W.isAgentFile(path) || W.isExtra(path) || W.isGitPart(path, git);
      const allowed = wanted && left-- > 0;
      return {
        path, size, namesOnly: !allowed,
        read: async () => {
          if (!allowed) throw new Error(`at most ${MAX_FILES} files are requested from GitHub`);
          return new Uint8Array(await (await ask(`${RAW}${owner}/${repo}/${encoded(branch)}/${encoded(path)}`)).arrayBuffer());
        },
      };
    });
    const wanted = files.filter((file) => !file.namesOnly && file.size <= W.limits.configBytes);
    for (let i = 0; i < wanted.length; i += AT_ONCE) {
      await Promise.all(wanted.slice(i, i + AT_ONCE).map(async (file) => {
        const answer = file.read();
        file.read = () => answer;
        await answer.catch(() => {}); // The scan reads it again and reports the reason.
      }));
    }
    const notes = ['Hidden text in most files. From GitHub, only files that hold commands and files that AI agents read are requested.'];
    if (truncated) notes.push('Part of the file list. The repository is so large that GitHub cut the list short.');
    const modules = tree.filter((item) => item.type === 'commit').length;
    if (modules) notes.push(`${modules} submodule(s), which are separate repositories.`);
    if (links.length) notes.push(`${links.length} link(s) to other files or folders. They were not followed.`);
    return { name: `${owner}/${repo}`, files, links, partial: truncated, notes };
  };
})(globalThis.Wakelist ??= {});
