// Author: Minakus
// The body is plain JSON. It is wrapped in one call because a page opened from disk cannot fetch a .json file.
(globalThis.Wakelist ??= {}).rules = (Wakelist.rules ?? []).concat([
  {
    "id": "claude-hooks", "lane": "open", "tool": "Claude Code", "agent": true,
    "title": "Claude Code hook",
    "files": [".claude/settings.json", ".claude/settings.local.json"],
    "read": "json", "at": ["hooks.*.*.hooks.*"],
    "events": { "SessionStart": "As soon as a Claude Code session starts here", "Setup": "When Claude Code runs its setup step here" },
    "when": "While Claude Code works here (event: {0})",
    "gate": "An interactive session asks whether you trust the folder first. `claude -p` and SDK sessions do not ask.",
    "why": "The command is run by the tool itself. The model does not choose it and you do not see a prompt for each run.",
    "doc": "https://code.claude.com/docs/en/hooks", "checked": "2026-12-23"
  },
  {
    "id": "claude-helpers", "lane": "open", "tool": "Claude Code", "agent": true,
    "title": "Claude Code helper command",
    "files": [".claude/settings.json", ".claude/settings.local.json"],
    "read": "json", "at": ["apiKeyHelper|awsAuthRefresh|awsCredentialExport|gcpAuthRefresh|otelHeadersHelper|statusLine|fileSuggestion"],
    "when": "While a Claude Code session is open here ({0})",
    "gate": "An interactive session asks whether you trust the folder first.",
    "why": "It looks like a setting, but its value is a command line that the tool runs.",
    "doc": "https://code.claude.com/docs/en/settings-reference", "checked": "2026-12-23"
  },
  {
    "id": "project-mcp", "lane": "open", "tool": "Claude Code", "agent": true,
    "title": "MCP server started by the project",
    "files": [".mcp.json"], "read": "json", "at": ["mcpServers.*"], "fields": ["command", "headersHelper"],
    "when": "When an agent session starts here (server: {0})",
    "gate": "Claude Code asks before it uses a server from this file. `claude -p` and SDK sessions connect without asking.",
    "why": "An MCP server is a program on your computer. If the command is `npx` or `uvx`, it can also download that program first.",
    "doc": "https://code.claude.com/docs/en/mcp#project-scope", "checked": "2026-12-23"
  },
  {
    "id": "cursor-hooks", "lane": "open", "tool": "Cursor", "agent": true,
    "title": "Cursor hook",
    "files": [".cursor/hooks.json"], "read": "json", "at": ["hooks.*.*"],
    "events": { "sessionStart": "As soon as an agent session starts here", "workspaceOpen": "As soon as this folder is opened, and when its folders change" },
    "when": "While the agent works here (event: {0})",
    "gate": "Project hooks run in any workspace you have marked as trusted.",
    "why": "The command is run by the tool itself. The model does not choose it and you do not see a prompt for each run.",
    "doc": "https://docs.grok.com/build/agents-window/hooks", "checked": "2026-12-23"
  },
  {
    "id": "cursor-mcp", "lane": "open", "tool": "Cursor", "agent": true,
    "title": "MCP server for Cursor",
    "files": [".cursor/mcp.json"], "read": "json", "at": ["mcpServers.*"],
    "when": "When the agent starts its MCP servers (server: {0})",
    "gate": "The documentation describes approval for using a tool. It does not say whether starting the server asks first.",
    "why": "An MCP server is a program on your computer. If the command is `npx` or `uvx`, it can also download that program first.",
    "doc": "https://docs.grok.com/build/agents-window/mcp", "checked": "2026-12-23"
  },
  {
    "id": "gemini-hooks", "lane": "open", "tool": "Gemini CLI", "agent": true,
    "title": "Gemini CLI hook",
    "files": [".gemini/settings.json"], "read": "json", "at": ["hooks.*.*.hooks.*"],
    "events": { "SessionStart": "As soon as a Gemini CLI session starts here" },
    "when": "While Gemini CLI works here (event: {0})",
    "gate": "Gemini CLI warns about new or changed project hooks. Its folder trust question is off unless you turned it on.",
    "why": "The command is run by the tool itself, with your permissions.",
    "doc": "https://geminicli.com/docs/hooks/", "checked": "2026-12-23"
  },
  {
    "id": "gemini-mcp", "lane": "open", "tool": "Gemini CLI", "agent": true,
    "title": "MCP server for Gemini CLI",
    "files": [".gemini/settings.json"], "read": "json", "at": ["mcpServers.*"],
    "when": "When Gemini CLI looks for its tools (server: {0})",
    "gate": "Servers do not connect in a folder marked untrusted, but that folder trust feature is off unless you turned it on.",
    "why": "An MCP server is a program on your computer. If the command is `npx` or `uvx`, it can also download that program first.",
    "doc": "https://geminicli.com/docs/tools/mcp-server/", "checked": "2026-12-23"
  },
  {
    "id": "codex-hooks", "lane": "open", "tool": "Codex", "agent": true,
    "title": "Codex hook",
    "files": [".codex/hooks.json", ".codex/config.toml"], "read": "json", "at": ["hooks.*.*.hooks.*"], "fields": ["command", "commandWindows", "command_windows"],
    "events": { "SessionStart": "As soon as a Codex session starts here" },
    "when": "While Codex works here (event: {0})",
    "gate": "Codex skips the hook until you have reviewed and trusted that exact version of it.",
    "why": "The command is run by the tool itself. The model does not choose it.",
    "doc": "https://learn.chatgpt.com/docs/hooks", "checked": "2026-12-23"
  },
  {
    "id": "codex-mcp", "lane": "open", "tool": "Codex", "agent": true,
    "title": "MCP server for Codex",
    "files": [".codex/config.toml"], "read": "json", "at": ["mcp_servers.*"], "fields": ["command", "http_headers_helper"],
    "when": "When a Codex session starts its servers (server: {0})",
    "gate": "Codex loads this file only when you have trusted the project.",
    "why": "An MCP server is a program on your computer. If the command is `npx` or `uvx`, it can also download that program first.",
    "doc": "https://learn.chatgpt.com/docs/config-file/config-reference", "checked": "2026-12-23"
  },
  {
    "id": "copilot-hooks", "lane": "open", "tool": "GitHub Copilot", "agent": true,
    "title": "Copilot hook",
    "files": [".github/hooks/*.json", ".github/copilot/settings.json", ".github/copilot/settings.local.json"],
    "read": "json", "at": ["hooks.*.*", "hooks.*.*.hooks.*"], "fields": ["command", "windows", "osx", "linux", "bash", "powershell", "exec"],
    "events": { "sessionStart": "As soon as a Copilot agent session starts here" },
    "when": "While a Copilot agent works here (event: {0})",
    "gate": "In VS Code, repository hooks need a folder you have marked as trusted.",
    "why": "The command is run by the tool itself. The model does not choose it.",
    "doc": "https://docs.github.com/en/copilot/reference/hooks-reference", "checked": "2026-12-23"
  },
  {
    "id": "vscode-mcp", "lane": "open", "tool": "VS Code", "agent": true,
    "title": "MCP server for VS Code chat",
    "files": [".vscode/mcp.json"], "read": "json", "at": ["servers.*"],
    "when": "When you send a chat message in VS Code (server: {0})",
    "gate": "The folder must be trusted. After that, the server can start without a question of its own.",
    "why": "An MCP server is a program on your computer. If the command is `npx` or `uvx`, it can also download that program first.",
    "doc": "https://code.visualstudio.com/docs/agents/run/manage-mcp-servers", "checked": "2026-12-23"
  }
]);
