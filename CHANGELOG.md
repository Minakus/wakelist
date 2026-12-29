# Changelog

## Unreleased

- A file that can hold commands but could not be fully checked now changes the headline, the step on the page (a question mark) and the exit code (2 instead of 0). `--json` lists these files under `unread`. Before, a ZIP packed with bzip2 or LZMA could hide an install script behind "Found no command"
- A folder that could not be opened no longer leaves its commands under "Looked for, not found"
- Hooks that git skips because of `core.hooksPath` say so, checked against git itself. A link inside a moved hooks folder is reported
- The command refuses unknown options, a second target, an empty folder and an empty ZIP, and `-h` shows the help. The page refuses two dropped items
- GitHub addresses of a branch's folders and files work, and so do `git@github.com:` addresses. Pull requests, commits and issues get an explanation
- A shared Husky file that cannot be read no longer ends the whole check
- ZIPs with many small files are read several times faster, most of all on the page

## 0.1.0 (2026-12-23)

First version.

- Page that reads a dropped ZIP, a chosen folder or a public GitHub repository, with a timeline for open, install and commit
- 35 rules for editors, AI agents, package managers, git and hidden text, each with a link to official documentation
- Git settings checked as a whole: every documented setting that names a program, in every file git reads
- Command for Node that uses the same rules, with `--json`
- Report copied as Markdown
