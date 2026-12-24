// Author: Minakus
// Which git settings start a program, and which are not known at all. The lists are in rules/git-settings.js and rules/git-known.js.
// Also where git takes its hooks from.
(function (W) {
  // "filter.*.clean" is kept under "filter clean". "*" as the last part stands for any name.
  const indexed = (patterns) => {
    const index = new Map();
    for (const [pattern, use] of patterns) {
      const parts = pattern.split('.');
      const key = `${parts[0]} ${parts.at(-1)}`;
      index.set(key, [...(index.get(key) ?? []), { middle: parts.slice(1, -1).join('.'), isNamed: parts.at(-1) === '*', use }]);
    }
    return ({ section, sub, name }) => [...(index.get(`${section} ${name}`) ?? []), ...(index.get(`${section} *`) ?? [])]
      .filter(({ middle }) => (middle === '*' ? sub !== '' : middle === sub.toLowerCase()));
  };
  const fits = (pattern, text) => new RegExp(pattern, 'i').test(text);
  const fill = (text, key, value) => text.replace(/\{0\}|\{value\}/g, (mark) => (mark === '{0}' ? key : value));

  W.gitPrograms = (settings, rules) => {
    const known = indexed(W.gitKnown.map((pattern) => [pattern, true]));
    const programs = indexed(rules.flatMap((rule) => Object.entries(rule.settings ?? {}).map(([pattern, use]) => [pattern, { ...use, rule }])));
    const values = new Map(settings.map(({ section, sub, name, value }) => [[section, sub, name].join('\n'), value]));
    const hits = [];
    const strangers = new Map();
    for (const setting of settings) {
      const { section, sub, name, value, file, line, note } = setting;
      const beside = (other) => values.get([section, sub, other].join('\n'));
      const uses = programs(setting);
      for (const { isNamed, use } of uses) {
        const command = use.show ? sub : value;
        if (use.ignore && fits(use.ignore, value)) continue;
        if (use.only && !fits(use.only, command) && !(use.with && beside(use.with))) continue;
        const event = section === 'hook' && beside('event');
        hits.push({ rule: use.rule, file, line, note: [`Setting: ${[section, sub, name].filter(Boolean).join('.')}.`, note].filter(Boolean).join(' '), command, when: W.gitEvent(event || '') ? W.gitEvents[W.gitEvent(event)] : fill(use.when, isNamed ? name : sub, value) });
      }
      if (!uses.length && !known(setting).length) {
        if (!strangers.has(file.path)) strangers.set(file.path, new Set());
        strangers.get(file.path).add([section, sub, name].filter(Boolean).join('.'));
      }
    }
    return { hits, strangers };
  };

  // Git takes hooks from one folder only: the last core.hooksPath, or else its own. The others are kept, because they
  // run again once that setting is gone. A folder that is not here could be a link or a long way back to git's own, so
  // then nothing is called skipped. follow: turns a value into a path in the project, or null.
  W.hookPlaces = (settings, own, follow, isGiven) => {
    const same = (a, b) => a?.toLowerCase() === b?.toLowerCase();
    const moves = settings.filter((s) => s.section === 'core' && !s.sub && s.name === 'hookspath');
    const places = [{ at: own }, ...moves.map((s) => ({ ...s, at: s.value ? follow(s.value) : null }))];
    const last = places.findLastIndex(({ maybe }) => !maybe);
    const active = places.slice(last);
    const sure = active.every(({ at }) => at !== null && isGiven(at)) && !settings.some(({ lost }) => lost);
    return places.map((place, i) => {
      const winner = i < last ? places[last] : places.at(-1);
      const off = i < last && sure && !active.some(({ at }) => same(at, place.at));
      const notes = place.file ? [`Chosen by core.hooksPath in ${place.file.path}, line ${place.line}.`, place.note] : [];
      if (!same(winner.at, place.at)) notes.push(`core.hooksPath in ${winner.file.path}, line ${winner.line}, sends git to "${winner.value}"${off ? ', so git skips this hook' : ''}.`, winner.note, !off && 'If that is another folder, git skips this hook.');
      return { ...place, off, gate: off ? 'Git skips this hook while the setting core.hooksPath points to another folder. It can run again once that setting is gone.' : undefined, note: notes.filter(Boolean).join(' ') };
    }).filter(({ at, file }) => !file || !same(at, own));
  };
})(globalThis.Wakelist ??= {});
