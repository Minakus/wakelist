// Author: Minakus
// One reader per file format. Each takes the file text and a rule, and returns the commands with their lines.
(function (W) {
  const isText = (node) => node?.type === 'value' && typeof node.value === 'string';
  const kid = (node, name) => (node?.type === 'object' ? node.kids.get(name) : undefined);
  // Quotes are only for reading. A word like | is left bare because VS Code hands it to the shell that way.
  const quote = (word) => (/\s|^$/.test(word) ? `"${word}"` : word);
  const words = (node) => (node?.type === 'array' ? node.kids : []).map((arg) => String(kid(arg, 'value')?.value ?? arg.value ?? '')).map(quote);

  // "scripts.install|prepare" picks named keys, "*" picks every key or list item.
  const pick = (node, path) => path.split('.').reduce((found, step) => found.flatMap(({ node: from, keys }) => {
    if (from.type === 'array') return step === '*' ? from.kids.map((next) => ({ node: next, keys })) : [];
    if (from.type !== 'object') return [];
    const names = step === '*' ? [...from.kids.keys()] : step.split('|').filter((name) => from.kids.has(name));
    return names.map((name) => ({ node: from.kids.get(name), keys: step === '*' || step.includes('|') ? [...keys, name] : keys }));
  }), [{ node, keys: [] }]);

  const commands = (node, rule) => {
    if (isText(node)) return node.value.trim() ? [{ command: node.value, line: node.line }] : [];
    if (node.type === 'array') {
      if (rule.list === 'separate') return node.kids.flatMap((item) => commands(item, rule));
      return node.kids.length ? [{ command: words(node).join(' '), line: node.line }] : [];
    }
    if (node.type !== 'object') return [];
    const fields = (rule.fields ?? ['command']).filter((name) => isText(kid(node, name)));
    if (fields.length) {
      return fields.map((name) => ({
        command: [kid(node, name).value, ...words(kid(node, 'args'))].join(' '),
        line: kid(node, name).line,
        note: name === 'bash' ? 'On macOS and Linux.' : name === 'powershell' ? 'On Windows.' : '',
      }));
    }
    // Dev containers allow { "name": command } to run several at once.
    return rule.id.startsWith('devcontainer') ? [...node.kids.values()].flatMap((item) => commands(item, rule)) : [];
  };

  const SYSTEMS = { windows: 'On Windows.', osx: 'On macOS.', linux: 'On Linux.' };

  const taskCommands = (task, all, seen = new Set()) => {
    if (seen.has(task)) return [];
    seen.add(task);
    const line = (kid(task, 'command') ?? task).line;
    const script = kid(task, 'script');
    const own = kid(task, 'command') ? commandLine(task, task) : isText(script) ? `${kid(task, 'type')?.value ?? 'npm'} run ${script.value}` : '';
    const quiet = ['never', 'silent'].includes(kid(kid(task, 'presentation'), 'reveal')?.value) ? 'It is set not to show its terminal.' : '';
    const found = own ? [{ command: own, line, note: quiet }] : [];
    for (const [system, note] of Object.entries(SYSTEMS)) {
      const part = kid(task, system);
      if (kid(part, 'command') || kid(part, 'args')) found.push({ command: commandLine(part, task), line: part.line, note: [note, quiet].filter(Boolean).join(' ') });
    }
    const needs = kid(task, 'dependsOn');
    const labels = (needs?.type === 'array' ? needs.kids : needs ? [needs] : []).map((n) => n.value ?? kid(n, 'task')?.value ?? kid(n, 'script')?.value);
    for (const other of all) {
      if (labels.some((label) => label !== undefined && [kid(other, 'label')?.value, kid(other, 'taskName')?.value, kid(other, 'script')?.value].includes(label))) {
        found.push(...taskCommands(other, all, seen).map((c) => ({ ...c, note: `${c.note ?? ''} Started by another task that starts with the folder.`.trim() })));
      }
    }
    return found.length ? found : [{ command: `(task of type "${kid(task, 'type')?.value ?? 'unknown'}" with no command written in this file)`, line: task.line }];
  };
  const commandLine = (part, task) => {
    const command = kid(part, 'command') ?? kid(task, 'command');
    return [kid(command, 'value')?.value ?? command?.value ?? '', ...words(kid(part, 'args') ?? kid(task, 'args'))].join(' ');
  };

  const gitSettings = (text) => {
    let section = '';
    return text.split('\n').flatMap((raw, i) => {
      const head = raw.match(/^\s*\[\s*([\w.-]+)(?:\s+"((?:[^"\\]|\\.)*)")?\s*\]/);
      if (head) section = head[2] === undefined ? head[1].toLowerCase() : `${head[1].toLowerCase()}.${head[2]}`;
      const pair = raw.slice(head?.[0].length ?? 0).match(/^\s*([\w-]+)\s*(?:=\s*(.*?))?\s*$/);
      if (!pair) return [];
      const quoted = pair[2]?.match(/^"((?:[^"\\]|\\.)*)"$/);
      return [{ section, name: pair[1].toLowerCase(), value: quoted ? quoted[1].replace(/\\(["\\])/g, '$1') : pair[2] ?? 'true', line: i + 1 }];
    });
  };
  const gitMatches = (text, rule) => gitSettings(text).filter(({ section, name }) => rule.at.some((at) => (at.includes('*') ? section.startsWith(at.split('*')[0]) && at.endsWith(`.${name}`) : at === `${section}.${name}`)));

  const script = (text, rule) => {
    if (text.includes('\0')) return [{ command: '(a compiled program, not readable text)', line: 1 }];
    const comment = rule.comment ?? '#';
    const lines = text.replace(/^\uFEFF/, '').split('\n');
    const first = lines.findIndex((l) => l.trim() && !l.trim().startsWith(comment));
    return first < 0 ? [] : [{ command: lines.slice(first).join('\n').trim(), line: first + 1 }];
  };

  W.readers = {
    json: (text, rule) => {
      const root = W.parseJsonc(text);
      return rule.at.flatMap((path) => pick(root, path)).flatMap(({ node, keys }) => commands(node, rule).map((c) => ({ ...c, keys })));
    },
    'vscode-tasks': (text) => {
      const tasks = pick(W.parseJsonc(text), 'tasks.*').map(({ node }) => node);
      return tasks.filter((task) => kid(kid(task, 'runOptions'), 'runOn')?.value === 'folderOpen').flatMap((task) => taskCommands(task, tasks));
    },
    script,
    lines: (text, rule) => text.split('\n').flatMap((raw, i) => rule.lines.flatMap(({ match, say }) => {
      const hit = raw.replace(/\r$/, '').match(new RegExp(match));
      return hit ? [{ command: say.replace('{1}', hit[1]), line: i + 1 }] : [];
    })),
    'git-config': (text, rule) => gitMatches(text, rule)
      .filter(({ value }) => !(rule.ignore && new RegExp(rule.ignore, 'i').test(value)))
      .map(({ section, value, line }) => ({ command: value, line, keys: [section.split('.').slice(1).join('.')] })),
    'git-hooks-path': async (text, rule, { root, find, open }) => {
      const found = [];
      for (const { value, line } of gitMatches(text, rule)) {
        const folder = value.replace(/^\.\//, '').replace(/\/+$/, '');
        for (const file of find(`${root}${folder}/`)) {
          const name = file.path.slice(file.path.lastIndexOf('/') + 1);
          if (W.gitEvents[name]) found.push(...script(await open(file), rule).map((c) => ({ ...c, path: file.path, keys: [name], note: `Chosen by core.hooksPath in ${root}.git/config, line ${line}.` })));
        }
        if (!found.length) throw new Error(`git takes its hooks from "${folder}", and no hook was found there. The folder may be outside what you gave`);
      }
      return found;
    },
    'node-gyp': async (text, rule, { root, find, open }) => {
      const scripts = kid(W.parseJsonc(await open(find(`${root}package.json`)[0])), 'scripts');
      return kid(scripts, 'install') || kid(scripts, 'preinstall') ? [] : [{ command: 'node-gyp rebuild', line: 1 }];
    },
  };
})(globalThis.Wakelist ??= {});
