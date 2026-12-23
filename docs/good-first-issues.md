# Good first issues

Each of these should take about an hour. Check the official documentation first and put the link in your change.

1. **Tasks in `.code-workspace` files.** A VS Code workspace file can hold tasks as well. Find what the documentation says about folder open, then reuse the `vscode-tasks` reader.
2. **Grok terminal hooks.** The Grok Build documentation lists project hooks in `.grok/hooks/*.json`. This is one rule with the `json` reader.
3. **`headersHelper` in `.mcp.json`.** An MCP server reached by URL can still name a local command for its headers. Extend `project-mcp` or add a rule.
4. **Custom Cargo build file.** `build = "other.rs"` in `Cargo.toml` changes which file runs. Today only `build.rs` is found.
5. **Hooks of submodules.** They live in `.git/modules/<name>/hooks`. Add the path and a test, and make the subfolder note read well.
6. **Try the page in Firefox and Safari.** Does dropping a folder work when the page is opened from disk? Update the message in `ui/load.js` and the README with what you see.
7. **Fold deep findings.** In a large monorepo, group findings from subfolders under one heading so the ones at the top stand out.
8. **Keyboard and screen reader pass.** Move focus to the summary after a check, and tell us what reads badly.
