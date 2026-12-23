// Author: Minakus
// Package files that point to a program, instead of holding the command themselves.
(function (W) {
  const { isText, kid, pick } = W.nodes;
  const only = (node, path) => pick(node, path)[0]?.node;

  const programAt = async (path, rule, { file, open, problem }, note) => {
    const found = file(path);
    if (!found) { problem(`it names the program "${path}", which is not part of what you gave`); return []; }
    return W.readers.script(await open(found), rule).map((hit) => ({ ...hit, path: found.path, note }));
  };

  W.readers['node-gyp'] = async (text, rule, { root, file, open }) => {
    const scripts = kid(W.parseJsonc(await open(file(`${root}package.json`))), 'scripts');
    return kid(scripts, 'install') || kid(scripts, 'preinstall') ? [] : [{ command: 'node-gyp rebuild', line: 1 }];
  };

  W.readers.cargo = async (text, rule, near) => {
    const cargo = W.parseToml(text);
    if (!kid(cargo, 'package') && !kid(cargo, 'project')) return [];
    const build = only(cargo, 'package.build') ?? only(cargo, 'project.build');
    if (!build) return near.file(`${near.root}build.rs`) ? programAt(`${near.root}build.rs`, rule, near, '') : [];
    if (build.value === false) return [];
    const names = (build.type === 'array' ? build.kids : [build]).map((n) => (n.value === true ? 'build.rs' : n.value));
    if (!names.every((name) => typeof name === 'string')) throw new Error('its build setting is in a form this tool cannot read');
    return (await Promise.all(names.map((name) => programAt(W.resolvePath(near.root.slice(0, -1), name) ?? name, rule, near, `Named in ${near.root}Cargo.toml, line ${build.line}.`)))).flat();
  };

  // A build backend inside the project: https://peps.python.org/pep-0517/
  W.readers['python-backend'] = async (text, rule, near) => {
    const system = kid(W.parseToml(text), 'build-system');
    const folders = kid(system, 'backend-path');
    if (!folders) return [];
    const backend = kid(system, 'build-backend');
    if (folders.type !== 'array' || !isText(backend)) throw new Error('its build-system part is in a form this tool cannot read');
    const module = backend.value.split(':')[0].trim().replaceAll('.', '/');
    const places = folders.kids.flatMap((folder) => {
      const start = W.resolvePath(near.root.slice(0, -1), String(folder.value));
      return start === null ? [] : [`${module}.py`, `${module}/__init__.py`].map((name) => (start ? `${start}/${name}` : name));
    });
    return programAt(places.find((place) => near.file(place)) ?? places[0] ?? module, rule, near, `Named in ${near.root}pyproject.toml, line ${backend.line}.`);
  };
})(globalThis.Wakelist ??= {});
