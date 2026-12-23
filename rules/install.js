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
    "files": ["Cargo.toml"], "read": "cargo", "comment": "//",
    "when": "When you run `cargo build`, `run` or `test` here",
    "gate": "None.",
    "why": "Cargo compiles this program and runs it before it builds the project. Many ordinary crates have one.",
    "doc": "https://doc.rust-lang.org/cargo/reference/build-scripts.html", "checked": "2026-12-23"
  },
  {
    "id": "cargo-config", "lane": "install", "tool": "Cargo",
    "title": "Program put into the Rust build",
    "files": [".cargo/config.toml", ".cargo/config"], "read": "json", "format": "toml", "more": ["include"],
    "at": ["build.rustc|rustc-wrapper|rustc-workspace-wrapper|rustdoc", "target.*.linker|runner", "registries.*.credential-provider", "registry.credential-provider|global-credential-providers", "credential-alias.*"],
    "ignore": "^cargo:",
    "when": "When you run a `cargo` command in this folder ({0})",
    "gate": "None.",
    "why": "Cargo starts this program instead of its own, or around it. A different linker is ordinary in projects for small devices.",
    "doc": "https://doc.rust-lang.org/cargo/reference/config.html", "checked": "2026-12-23"
  },
  {
    "id": "python-backend", "lane": "install", "tool": "pip",
    "title": "Python build program inside the project",
    "files": ["pyproject.toml"], "read": "python-backend",
    "when": "When you run `pip install .` here",
    "gate": "None.",
    "why": "backend-path in pyproject.toml tells pip to build with code from this project instead of a downloaded tool.",
    "doc": "https://peps.python.org/pep-0517/", "checked": "2026-12-23"
  },
  {
    "id": "yarn-path", "lane": "install", "tool": "Yarn",
    "title": "Yarn program inside the project",
    "files": [".yarnrc.yml"], "read": "lines",
    "lines": [{ "match": "^yarnPath:\\s*[\"']?([^\\s\"'#{}|>&*!]+)", "say": "{1}" }], "suspect": "yarnPath",
    "when": "When you run any `yarn` command here",
    "gate": "None.",
    "why": "Your own yarn hands over to this file. Many projects keep an ordinary copy of Yarn this way, so compare it with the official one.",
    "doc": "https://yarnpkg.com/configuration/yarnrc", "checked": "2026-12-23"
  },
  {
    "id": "pnpmfile", "lane": "install", "tool": "pnpm",
    "title": "pnpm install program",
    "files": [".pnpmfile.mjs", ".pnpmfile.cjs"], "read": "script", "comment": "//",
    "when": "When you run `pnpm install` here",
    "gate": "None, unless you add `--ignore-pnpmfile`.",
    "why": "pnpm loads this file as a program. Projects use it to correct what a package asks for.",
    "doc": "https://pnpm.io/pnpmfile", "checked": "2026-12-23"
  }
]);
