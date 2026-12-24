# Good first issues

Each of these should take about an hour. Check the official documentation first and put the link in your change.

1. **Grok terminal hooks.** The Grok Build documentation lists project hooks in `.grok/hooks/*.json`. This is one rule with the `json` reader.
2. **Try the page in Firefox and Safari.** Does dropping a folder work when the page is opened from disk? Update the message in `ui/load.js` and the README with what you see.
3. **Fold deep findings.** In a large monorepo, group findings from subfolders under one heading so the ones at the top stand out. Each finding already carries its `folder`.
4. **Keyboard and screen reader pass.** Move focus to the summary after a check, and tell us what reads badly.
5. **Settings other tools add to git.** GitHub CLI, VS Code and Git LFS write their own names into `.git/config`, and each one lands in "Could not check" and changes the headline to "could not be fully checked". Find official pages that say what they do, and list the ones that only hold data.
6. **Git on macOS and Linux.** Run `npm test` there and report which cases in `tests/real-git.test.js` behave differently.
7. **Older Yarn.** Yarn 1 reads `.yarnrc` with `yarn-path`. Find its documentation and add it to the `yarn-path` rule.
8. **Another package manager.** Bundler, Gradle or Maven also run project code. Pick one, find the official page and add one rule.
