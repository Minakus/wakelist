// Author: Minakus
// The body is plain JSON. It is wrapped in one call because a page opened from disk cannot fetch a .json file.
(globalThis.Wakelist ??= {}).rules = (Wakelist.rules ?? []).concat([
  {
    "id": "vscode-folder-open", "lane": "open", "tool": "VS Code",
    "title": "Task that starts with the folder",
    "files": [".vscode/tasks.json"], "read": "vscode-tasks",
    "when": "When this folder is opened in VS Code",
    "gate": "VS Code first asks whether you trust the folder. The first time, it also asks whether to allow automatic tasks, unless you already turned them on for every folder.",
    "why": "Opening a folder feels like reading, but this task runs a program with your own permissions.",
    "doc": "https://code.visualstudio.com/docs/debugtest/tasks", "checked": "2026-12-23"
  },
  {
    "id": "direnv", "lane": "open", "tool": "direnv",
    "title": "Script for entering the folder",
    "files": [".envrc"], "read": "script",
    "when": "When your terminal enters this folder, if you use direnv",
    "gate": "direnv refuses to load the file until you type `direnv allow`.",
    "why": "The file is a shell script, not a list of settings. After you allow it, it loads every time you enter the folder.",
    "doc": "https://direnv.net/man/direnv.1.html", "checked": "2026-12-23"
  },
  {
    "id": "devcontainer-host", "lane": "open", "tool": "Dev Containers",
    "title": "Dev container command on your own computer",
    "files": [".devcontainer/devcontainer.json", ".devcontainer.json", ".devcontainer/*/devcontainer.json"],
    "read": "json", "at": ["initializeCommand"],
    "when": "When you open the folder in its dev container, and again on later starts",
    "gate": "You have to choose to open it in a container.",
    "why": "A container sounds like a sealed box, but this one command runs outside it, on the host computer.",
    "doc": "https://containers.dev/implementors/json_reference/", "checked": "2026-12-23"
  },
  {
    "id": "devcontainer-inside", "lane": "open", "tool": "Dev Containers",
    "title": "Dev container setup command",
    "files": [".devcontainer/devcontainer.json", ".devcontainer.json", ".devcontainer/*/devcontainer.json"],
    "read": "json", "at": ["onCreateCommand|updateContentCommand|postCreateCommand|postStartCommand|postAttachCommand"],
    "when": "When the dev container is created or started ({0})",
    "gate": "You have to choose to open it in a container.",
    "why": "It runs inside the container. It can still change your project files and use whatever the container was given.",
    "doc": "https://containers.dev/implementors/json_reference/", "checked": "2026-12-23"
  },
  {
    "id": "git-fsmonitor", "lane": "open", "tool": "Git",
    "title": "Program attached to git status",
    "files": [".git/config"], "read": "git-config", "at": ["core.fsmonitor"], "ignore": "^(true|false|yes|no|on|off|0|1|)$",
    "when": "When anything runs `git status` here, which many editors and prompts do for you",
    "gate": "Nothing in the documentation describes a question before it runs.",
    "why": "Git calls this program to ask which files changed. A normal clone never brings this setting along, so it came with a copied folder or a ZIP.",
    "doc": "https://git-scm.com/docs/git-config#Documentation/git-config.txt-corefsmonitor", "checked": "2026-12-23"
  }
]);
