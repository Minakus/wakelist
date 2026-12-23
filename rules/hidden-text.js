// Author: Minakus
// The body is plain JSON. It is wrapped in one call because a page opened from disk cannot fetch a .json file.
(globalThis.Wakelist ??= {}).rules = (Wakelist.rules ?? []).concat([
  {
    "id": "hidden-tags", "lane": "text", "tool": "Hidden text",
    "title": "Text written in invisible tag characters",
    "files": [], "read": "unicode", "chars": "tags",
    "when": "When a person or an AI agent reads the file",
    "gate": "You cannot see it in most editors. A program or an AI model still receives it.",
    "why": "These characters copy the normal alphabet without showing on screen. Outside flag emoji there is little ordinary reason to use them.",
    "doc": "https://www.unicode.org/reports/tr51/#def_emoji_tag_sequence", "checked": "2026-12-23"
  },
  {
    "id": "hidden-bidi", "lane": "text", "tool": "Hidden text",
    "title": "Characters that change the reading order",
    "files": [], "read": "unicode", "chars": "bidi",
    "when": "When a person reads the file",
    "gate": "Some editors warn about them.",
    "why": "They can make a line look different from what the computer runs. They are ordinary in Arabic, Hebrew or Persian text.",
    "doc": "https://www.unicode.org/reports/tr55/", "checked": "2026-12-23"
  },
  {
    "id": "hidden-runs", "lane": "text", "tool": "Hidden text",
    "title": "Long run of invisible characters",
    "files": [], "read": "unicode", "chars": "runs",
    "when": "When a program or an AI agent reads the file",
    "gate": "You cannot see it in most editors.",
    "why": "One invisible character is common. Four or more in a row can carry a message or a program.",
    "doc": "https://www.unicode.org/faq/unsup_char.html", "checked": "2026-12-23"
  }
]);
