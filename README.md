# Wakelist

**Drop a project folder or ZIP on a page and see every command that would start by itself when you open it, install it or commit in it.**

![A ZIP is dropped on the page. Three suns rise, one each for opening, installing and committing, and each shows the exact command below it.](docs/demo.gif)

Someone sends you a take-home exercise, or you download a repository you do not know. Opening the folder in an editor can already run a program. So can `npm install`, starting an AI agent, or your first commit. Wakelist shows those commands before you do any of that.

## Start

Download this repository and double-click `index.html`. There is nothing to install or build.

Then drop a ZIP on the page, press **Choose a folder**, or press **Try the sample project**. In the sample, every command is `echo demo`.

Prefer a terminal? With Node 22.2 or newer, give it a folder or a ZIP. This is the sample, cut short at the dots:

```sh
node cli.js examples/demo-repo.zip
```

```
demo-repo.zip
Found 3 commands that can start by themselves: 1 when you open it, 1 when you install or build, 1 when you commit or use git.

WHEN YOU OPEN IT

  Task that starts with the folder
      echo demo
    where  .vscode/tasks.json:8
    when   When this folder is opened in VS Code
    note   It is set not to show its terminal.
    before VS Code first asks whether you trust the folder. ...
```

`--json` prints the same result for scripts. `unread` in it lists the files that could not be fully checked.

| Exit code | Meaning |
| --- | --- |
| 0 | Nothing was found, and every file the check needed was read |
| 1 | Something was found |
| 2 | The check could not run, or it found nothing but a file could not be fully checked |

## Before you even download it

Type a public GitHub address in the box at the bottom of the page. Wakelist asks GitHub for the file list and then for the few files that can hold commands. You need no account. GitHub allows about 60 lookups an hour.

The address of a folder or file works too, and the whole branch it belongs to is checked. Pull requests, commits and other pages are refused, because they can hold different code than the main branch.

This is the only part of the page that uses the internet, and only after you press the button. The page's own security policy limits it to two GitHub addresses.

## What it looks for

| When | What |
| --- | --- |
| You open it | VS Code tasks set to run on folder open, in the folder or in a workspace file, including the tasks they start<br>Hooks for Claude Code, Cursor, Gemini CLI, Codex and GitHub Copilot<br>MCP servers for Claude Code, Cursor, Gemini CLI, Codex and VS Code<br>Dev container commands, with the one that runs on your own computer listed separately<br>direnv<br>Programs that git starts on `git status`: `core.fsmonitor` and content filters |
| You install or build | npm install scripts and the `node-gyp` build that npm adds by itself, `.pnpmfile`, `yarnPath`<br>Composer scripts, `setup.py`, a Python build backend inside the project<br>The Cargo build program under any name, and programs put into the build by `.cargo/config.toml` |
| You commit or use git | Git hooks, hooks moved to another folder or written in the settings, Husky, pre-commit<br>Every other git setting that names a program, such as signing, editor, pager, diff, merge, SSH and password helpers |
| You or an agent reads it | Text in invisible tag characters, characters that change the reading order, long runs of invisible characters |

Each finding shows the full command, the file and line, when it runs, what has to happen first (such as a trust question), why it matters, and a link to the official documentation. Every rule was checked against that documentation, and the rule records the date.

## How it works

- Git settings are followed the way git does it: `.git/config`, `config.worktree`, included files, a `.git` file that points to another folder, and git folders under another name. When `core.hooksPath` sends git to another folder, the hooks git skips are still listed, and they say so. A setting that git's documentation does not list goes to "Could not check". Where a plain command can start the program, the tests let real git run a harmless `echo` and then look for it in the report.
- It only reads text. It does not run, install, unpack to disk or follow links.
- A ZIP is read in memory: the file list first, then the files that are needed. Password protected, damaged and oversized ZIPs get a clear message. A file that unpacks to more than it promised is stopped.
- Comments and trailing commas in JSON, odd letter case in file names, and commands pushed out of view with hundreds of spaces do not hide a finding. Invisible characters are written out, like `⟨U+202E⟩`.
- The page and the command share the same rules, which are small JSON blocks in [`rules/`](rules).

## Limits

Please read these. The result is a list of what was found, never a verdict on the project.

- **Most findings are ordinary.** Many good projects have a `postinstall` script or a Husky hook. Wakelist shows the command. You decide.
- **It does not judge what a command does.** If a task runs `node setup.js`, you still have to read `setup.js`.
- **It does not look at your dependencies.** An installed package can have its own install script.
- **It knows a fixed list of tools.** "Not found" means "not in the places this tool knows". Editor extensions, editor settings that name a program, Makefiles, notebooks and the project's own code are outside it.
- **Git aliases** are shown only when they start a shell command or begin with an option. The pager and `git send-email` settings come from the documentation and were not tried with git.
- **Things it could not read are listed** under "Could not check". Look at that part too. When a file that can hold commands is among them, the headline says so, and a step with nothing found shows a question mark. This happens with files packed in a rare way (bzip2, LZMA), broken JSON, links, and git settings that git's documentation does not list, such as those that GitHub CLI and Git LFS write.
- **Text files over 1 MB** are not searched for hidden text. They are listed, but they do not change the headline or the exit code.
- **A ZIP with 65,535 files or more, or over 4 GB,** is refused. Unpack it and choose the folder.
- A dropped folder cannot be read in Chrome when the page is opened from disk. The **Choose a folder** button works. When the page comes from a web server, dropping works too.
- The page was tried in Chrome on Windows only. It needs `DecompressionStream`, which current Firefox and Safari list as supported.
- A ZIP built to look different to different unpacking programs can still mislead. Double names and disagreeing names are reported.

## Similar tools

[onopen](https://github.com/NULVEC/onopen) asked this question first and is the more complete tool: a Rust command with more formats, SARIF output and a GitHub Action. If you want to check repositories in a terminal or in CI, use it. Its web viewer opens its own saved reports.

Wakelist is for the person who has a ZIP and a browser. You install nothing, drop the file as it is, and read the result in plain words, in the order things would happen. It has fewer rules.

[Shai-Hulud 2.0 Detector](https://github.com/alokemajumder/Shai-Hulud-2.0-Detector) answers a different question: whether your dependencies are on a list of known bad packages. Wakelist has no such list.

(Compared on 2026-12-23 from their public README files.)

## Contributing

The most useful contribution is a new rule. It takes one JSON block, one example and one link to official documentation. See [CONTRIBUTING.md](CONTRIBUTING.md) and the [list of small first tasks](docs/good-first-issues.md).

Author: Minakus. License: [MIT](LICENSE).
