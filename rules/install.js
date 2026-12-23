// Author: Minakus
// The body is plain JSON. It is wrapped in one call because a page opened from disk cannot fetch a .json file.
(globalThis.Wakelist ??= {}).rules = (Wakelist.rules ?? []).concat([
  {
    "id": "npm-scripts", "lane": "install", "tool": "npm",
    "title": "Package install script",
    "files": ["package.json"], "read": "json",
    "at": ["scripts.preinstall|install|postinstall|prepublish|preprepare|prepare|postprepare|dependencies"],
    "when": "When you run `npm install` here ({0})",
    "gate": "None for the project's own scripts, unless you add `--ignore-scripts`.",
    "why": "Installing sounds like downloading, but this line is run as a command. Many ordinary projects use it to build something or set up git hooks.",
    "doc": "https://docs.npmjs.com/cli/v11/using-npm/scripts", "checked": "2026-12-23"
  },
  {
    "id": "node-gyp", "lane": "install", "tool": "npm",
    "title": "Native code build",
    "files": ["binding.gyp"], "read": "node-gyp", "beside": "package.json",
    "when": "When you run `npm install` here",
    "gate": "None, unless you add `--ignore-scripts`.",
    "why": "package.json does not mention this build. npm adds it by itself because a binding.gyp file is present.",
    "doc": "https://docs.npmjs.com/cli/v11/using-npm/scripts", "checked": "2026-12-23"
  },
  {
    "id": "composer-scripts", "lane": "install", "tool": "Composer",
    "title": "Composer script",
    "files": ["composer.json"], "read": "json", "list": "separate",
    "at": ["scripts.pre-install-cmd|post-install-cmd|pre-update-cmd|post-update-cmd|pre-autoload-dump|post-autoload-dump|post-root-package-install|post-create-project-cmd|pre-package-install|post-package-install"],
    "when": "When you run `composer install`, `update` or `create-project` here ({0})",
    "gate": "None, unless you add `--no-scripts`.",
    "why": "Composer runs the scripts of the project you are in. PHP frameworks use this for ordinary setup too.",
    "doc": "https://getcomposer.org/doc/articles/scripts.md", "checked": "2026-12-23"
  },
  {
    "id": "python-setup", "lane": "install", "tool": "pip",
    "title": "Python setup program",
    "files": ["setup.py"], "read": "script",
    "when": "When you run `pip install .` here",
    "gate": "None.",
    "why": "setup.py is a program, not a list of settings. Most are ordinary, so read what it does besides calling setup().",
    "doc": "https://pip.pypa.io/en/stable/reference/build-system/", "checked": "2026-12-23"
  },
  {
    "id": "cargo-build", "lane": "install", "tool": "Cargo",
    "title": "Rust build program",
    "files": ["build.rs"], "read": "script", "comment": "//", "beside": "Cargo.toml",
    "when": "When you run `cargo build`, `run` or `test` here",
    "gate": "None.",
    "why": "Cargo compiles this file and runs it before it builds the project. Many ordinary crates have one.",
    "doc": "https://doc.rust-lang.org/cargo/reference/build-scripts.html", "checked": "2026-12-23"
  }
]);
