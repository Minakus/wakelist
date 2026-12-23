# Contributing

Run the tests with `npm test`. There is nothing to install. The browser test uses your own Chrome or Edge and is skipped when there is none. Set `CHROME` to choose another path.

## Add a rule

1. Find the page in the tool's **official documentation** that says when the command runs. No page, no rule.
2. Add a block to the file for that moment: `rules/open.js`, `rules/agents.js`, `rules/install.js` or `rules/commit.js`.

   ```json
   {
     "id": "example-hooks", "lane": "open", "tool": "Example",
     "title": "Example start command",
     "files": [".example/settings.json"],
     "read": "json", "at": ["hooks.*.command"],
     "when": "When Example starts here (hook: {0})",
     "gate": "What the user has to accept first, according to the documentation.",
     "why": "One or two plain sentences.",
     "doc": "https://...", "checked": "2026-12-23"
   }
   ```

3. Add one example to `EXAMPLES` in `tests/rules.test.js`. A rule without an example fails the tests.

| Field | Meaning |
| --- | --- |
| `lane` | `open`, `install`, `commit` or `text` |
| `files` | Paths to match, in any folder. `*` stands for one name. |
| `read` | The reader in `core/readers.js`: `json` (also reads TOML), `script`, `lines` and a few special ones |
| `at` | Where the command is. `*` is every key or item, `a\|b` is a choice of keys. |
| `{0}` in `when` | The first key that `*` or `a\|b` matched |
| `events` | Better wording for certain keys, such as `SessionStart` |

A JSON, TOML or script based tool needs no code at all.

Git settings are different: add the name to `rules/git-settings.js`, and a case to `tests/real-git.test.js` if a plain git command can start it. `rules/git-known.js` is made by `tools/git_names.js`.

## House rules

- Examples and tests are inert. The only command in them is `echo demo`. Please do not add real attacks or working payloads.
- The tool says "found", "not found" or "could not check". It never gives an all-clear. A test checks the wording.
- Text from a scanned project reaches the page only through `textContent`, and goes through `visible()` first.
- No dependencies and no build step. Files stay under 150 lines.
- If something cannot be read, report it. Do not skip it silently.

`node examples/make_demo.js` rebuilds the sample ZIP. `node tools/demo_gif.js` records the GIF again (needs ffmpeg).
