// Author: Minakus
// The body is plain JSON. It is wrapped in one call because a page opened from disk cannot fetch a .json file.
(globalThis.Wakelist ??= {}).gitEvents = {
  "pre-commit": "When you commit, before the commit is made",
  "prepare-commit-msg": "When you commit, before the message editor opens",
  "commit-msg": "When you commit, after you write the message",
  "post-commit": "When you commit, right after the commit is made",
  "pre-merge-commit": "When you merge",
  "post-merge": "After you merge or pull",
  "pre-rebase": "When you rebase",
  "post-rewrite": "After you amend a commit or rebase",
  "post-checkout": "When you switch branches or restore files",
  "post-index-change": "When git updates its index, which `git status` can do",
  "pre-push": "When you push",
  "applypatch-msg": "When you apply a mailed patch",
  "pre-applypatch": "When you apply a mailed patch",
  "post-applypatch": "After you apply a mailed patch",
  "pre-auto-gc": "When git tidies up by itself",
  "reference-transaction": "Whenever git changes a branch or tag",
  "sendemail-validate": "When you run `git send-email`",
  "push-to-checkout": "When someone pushes into this folder",
  "pre-receive": "When someone pushes into this folder",
  "proc-receive": "When someone pushes into this folder",
  "update": "When someone pushes into this folder",
  "post-receive": "When someone pushes into this folder",
  "post-update": "When someone pushes into this folder",
  "p4-changelist": "When you run `git p4 submit`",
  "p4-prepare-changelist": "When you run `git p4 submit`",
  "p4-post-changelist": "When you run `git p4 submit`",
  "p4-pre-submit": "When you run `git p4 submit`",
  "fsmonitor-watchman": "When git looks for changed files, if core.fsmonitor points to it"
};
Wakelist.rules = (Wakelist.rules ?? []).concat([
  {
    "id": "git-hooks", "lane": "commit", "tool": "Git",
    "title": "Git hook",
    "files": [".git/hooks/*"], "read": "git-hooks", "events": "git", "when": "When git reaches the matching step",
    "gate": "None. On macOS and Linux the file must be marked as executable, which this tool cannot see.",
    "why": "A normal clone never brings hooks along, so this one came with a copied folder or a ZIP.",
    "doc": "https://git-scm.com/docs/githooks", "checked": "2026-12-23"
  },
  {
    "id": "git-hooks-path", "lane": "commit", "tool": "Git",
    "title": "Git hook from another folder",
    "files": [".git/config"], "read": "git-hooks-path", "events": "git", "when": "When git reaches the matching step",
    "gate": "None. On macOS and Linux the file must be marked as executable, which this tool cannot see.",
    "why": "The git settings that came with this folder tell git to take its hooks from somewhere other than .git/hooks.",
    "doc": "https://git-scm.com/docs/git-config#Documentation/git-config.txt-corehooksPath", "checked": "2026-12-23"
  },
  {
    "id": "husky", "lane": "commit", "tool": "Husky",
    "title": "Husky git hook",
    "files": [".husky/*"], "read": "script", "events": "git", "when": "When git reaches the matching step",
    "gate": "Only active after an install has run `husky`, usually from the `prepare` script in package.json.",
    "why": "Husky connects these files to git for you. Projects use it to check code before a commit.",
    "doc": "https://typicode.github.io/husky/get-started.html", "checked": "2026-12-23"
  },
  {
    "id": "husky-4", "lane": "commit", "tool": "Husky",
    "title": "Husky git hook, older form",
    "files": ["package.json", ".huskyrc", ".huskyrc.json", ".huskyrc.yaml", ".huskyrc.yml", ".huskyrc.js", "husky.config.js"],
    "names": "json$|^\\.huskyrc$",
    "read": "json", "at": ["husky.hooks.*", "hooks.*"], "events": "git", "when": "When its git event happens ({0})",
    "gate": "Only active after an install has put Husky 4 or older in place.",
    "why": "Husky connects these commands to git for you. Projects use it to check code before a commit.",
    "doc": "https://github.com/typicode/husky/tree/v4.3.8", "checked": "2026-12-23"
  },
  {
    "id": "pre-commit", "lane": "commit", "tool": "pre-commit",
    "title": "pre-commit hook list",
    "files": [".pre-commit-config.yaml"], "read": "lines",
    "lines": [
      { "match": "^\\s*(?:-\\s*)?repo:\\s*[\"']?(?:local|meta)\\b" },
      { "match": "^\\s*(?:-\\s*)?repo:\\s*(\\S.*)$", "say": "download and run hooks from {1}" },
      { "match": "^\\s*(?:-\\s*)?entry:\\s*(\\S.*)$", "say": "{1}" }
    ],
    "suspect": "\\b(?:entry|repo)[\"']?\\s*:",
    "when": "When you commit",
    "gate": "Only active after you run `pre-commit install`.",
    "why": "Each entry is a program. Those from another repository are downloaded the first time.",
    "doc": "https://pre-commit.com/", "checked": "2026-12-23"
  }
]);
