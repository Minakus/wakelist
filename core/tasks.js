// Author: Minakus
// VS Code tasks. A value can come from the task, from the top of the file, or from a block for one system.
(function (W) {
  const { isText, kid, words, pick, SYSTEMS } = W.nodes;
  const first = (layers, name) => { for (const layer of layers) if (kid(layer, name)) return kid(layer, name); return undefined; };
  const layersFor = (root, task, system) => (system ? [kid(task, system), task, kid(root, system), root] : [task, root]);
  const startsWithFolder = (layers) => kid(first(layers, 'runOptions'), 'runOn')?.value === 'folderOpen';

  const commandFrom = (layers) => {
    const [task] = layers.filter(Boolean);
    const script = first(layers, 'script');
    const command = first(layers, 'command');
    if (isText(script)) return { command: `${first(layers, 'type')?.value ?? 'npm'} run ${script.value}`, line: script.line };
    if (!command) return null;
    // The task can bring its own shell, which is then the program that starts.
    const shell = layers.map((layer) => kid(kid(layer, 'options'), 'shell')).find(Boolean);
    const program = isText(kid(shell, 'executable')) ? [kid(shell, 'executable').value, ...words(kid(shell, 'args'))] : [];
    return { command: [...program, kid(command, 'value')?.value ?? command.value ?? '', ...words(first(layers, 'args'))].join(' '), line: command.line ?? task.line };
  };

  const commandsOf = (root, task, note) => {
    const quiet = ['never', 'silent'].includes(kid(first([task, root], 'presentation'), 'reveal')?.value) ? 'It is set not to show its terminal.' : '';
    const usual = commandFrom(layersFor(root, task));
    const found = usual ? [{ ...usual, note: [quiet, note].filter(Boolean).join(' ') }] : [];
    for (const [system, label] of Object.entries(SYSTEMS)) {
      const own = commandFrom(layersFor(root, task, system));
      if (own && own.command !== usual?.command) found.push({ ...own, note: [label, quiet, note].filter(Boolean).join(' ') });
    }
    return found;
  };

  W.readers['vscode-tasks'] = (text, rule, { path, problem }) => {
    const whole = W.parseJsonc(text);
    // A workspace file holds the same content under "tasks".
    const isWorkspace = /\.code-workspace$/i.test(path);
    const root = isWorkspace ? kid(whole, 'tasks') : whole;
    if (!root) return [];
    const tasks = ['tasks.*', ...Object.keys(SYSTEMS).map((system) => `${system}.tasks.*`)].flatMap((path) => pick(root, path).map(({ node }) => node));
    const byLabel = new Map();
    for (const task of tasks) {
      for (const name of ['label', 'taskName', 'script']) {
        const label = kid(task, name)?.value;
        if (label !== undefined) byLabel.set(label, [...(byLabel.get(label) ?? []), task]);
      }
    }
    const queue = tasks.filter((task) => [undefined, ...Object.keys(SYSTEMS)].some((system) => startsWithFolder(layersFor(root, task, system)))).map((task) => ({ task, note: '' }));
    const seen = new Set();
    const found = [];
    for (const { task, note } of queue) {
      if (seen.has(task)) continue;
      seen.add(task);
      const own = commandsOf(root, task, note);
      const needs = first([task, root], 'dependsOn');
      const wanted = (needs?.type === 'array' ? needs.kids : needs ? [needs] : []).map((n) => n.value ?? kid(n, 'task')?.value ?? kid(n, 'script')?.value);
      for (const label of wanted) {
        const others = byLabel.get(label) ?? [];
        if (!others.length) problem(`a task that starts with the folder also starts "${label}", which is not written in this file`);
        for (const other of others) queue.push({ task: other, note: 'Started by another task that starts with the folder.' });
      }
      if (!own.length && !wanted.length) own.push({ command: `(task of type "${kid(task, 'type')?.value ?? 'unknown'}" with no command written in this file)`, line: task.line, note });
      found.push(...own);
    }
    return isWorkspace ? found.map((hit) => ({ ...hit, note: ['Starts when you open this workspace file, not the plain folder.', hit.note].filter(Boolean).join(' ') })) : found;
  };
})(globalThis.Wakelist ??= {});
