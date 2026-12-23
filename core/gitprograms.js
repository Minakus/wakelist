// Author: Minakus
// Which git settings start a program, and which are not known at all. The lists are in rules/git-settings.js and rules/git-known.js.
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
})(globalThis.Wakelist ??= {});
