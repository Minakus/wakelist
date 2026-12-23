// Author: Minakus
// Turning bytes into text, and text into something that cannot hide anything on screen.
(function (W) {
  const INVISIBLE = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180F\u200B-\u200F\u2028-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFEFF\uFFA0]|[\u{E0000}-\u{E0FFF}]/gu;
  const MAX_SHOWN = 4000;

  W.decode = (bytes) => {
    const kind = bytes[0] === 0xFF && bytes[1] === 0xFE ? 'utf-16le' : bytes[0] === 0xFE && bytes[1] === 0xFF ? 'utf-16be' : 'utf-8';
    return new TextDecoder(kind).decode(bytes);
  };

  // Long runs of spaces are a real trick: they push the rest of a command out of the window.
  W.visible = (text) => {
    const shown = text
      .replace(/\r\n?/g, '\n')
      .replace(/[^\S\n]{12,}/g, (run) => ` ⟨${run.length} spaces⟩ `)
      .replace(/\n{5,}/g, (run) => `\n⟨${run.length - 1} empty lines⟩\n`)
      .replace(INVISIBLE, (c) => `⟨U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}⟩`);
    return shown.length > MAX_SHOWN ? `${shown.slice(0, MAX_SHOWN)}\n⟨${shown.length - MAX_SHOWN} more characters in the file⟩` : shown;
  };

  // One field, one line: a name with a line break in it must not be able to fake or hide a line.
  W.flat = (text) => W.visible(text).replace(/\n/g, '⟨U+000A⟩');

  const lineAt = (text, index) => text.slice(0, index).split('\n').length;
  // The only three flags made this way: England, Scotland and Wales. Anything else could be a message in pieces.
  const tagged = (word) => [...word].map((c) => String.fromCodePoint(0xE0000 + c.charCodeAt(0))).join('');
  const FLAG = new RegExp(`\u{1F3F4}(${['gbeng', 'gbsct', 'gbwls'].map(tagged).join('|')})\u{E007F}`, 'gu');
  const AGENT_FILE = /(^|\/)(claude(\.local)?\.md|agents\.md|gemini\.md|\.cursorrules|copilot-instructions\.md|skill\.md|[^/]+\.mdc)$/i;

  const FINDERS = {
    tags: { pattern: /[\u{E0000}-\u{E007F}]+/gu, say: (hits) => `hidden message: ${[...hits.map((h) => h[0]).join(' ')].map((c) => (c.codePointAt(0) >= 0xE0020 && c.codePointAt(0) < 0xE007F ? String.fromCodePoint(c.codePointAt(0) - 0xE0000) : c === ' ' ? ' ' : '')).join('') || '(no readable letters)'}` },
    bidi: { pattern: /[\u202A-\u202E\u2066-\u2069]/g, say: (hits, text) => text.split('\n')[lineAt(text, hits[0].index) - 1].trim() },
    runs: { pattern: /[\u200B-\u200F\u2060-\u2064\u3164\uFE00-\uFE0F\uFEFF\u{E0100}-\u{E01EF}]{4,}/gu, say: (hits) => `${hits.reduce((n, h) => n + [...h[0]].length, 0)} invisible characters` },
  };

  W.isAgentFile = (path) => AGENT_FILE.test(path);

  W.findHidden = (text, chars) => {
    const { pattern, say } = FINDERS[chars];
    const body = chars === 'tags' ? text.replace(FLAG, (flag) => ' '.repeat(flag.length)) : text;
    const hits = [...body.matchAll(pattern)];
    if (!hits.length) return null;
    return { command: say(hits, text), line: lineAt(text, hits[0].index), note: hits.length > 1 ? `${hits.length} places in this file.` : '' };
  };
})(globalThis.Wakelist ??= {});
