// Author: Minakus
// Draws a report. Text from the scanned project only ever goes in through textContent.
(function (W) {
  const el = (tag, className, ...children) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.append(...children.filter((child) => child !== ''));
    return node;
  };
  // Our own sentences mark commands with backticks.
  const prose = (tag, className, text) => el(tag, className, ...text.split('`').map((part, i) => (i % 2 ? el('code', '', part) : part)));

  const finding = (f) => {
    const docs = el('a', '', 'Official documentation');
    docs.href = f.doc;
    docs.target = '_blank';
    docs.rel = 'noopener noreferrer';
    const command = el('pre', 'command', W.visible(f.command));
    command.tabIndex = 0;
    const node = el('article', 'finding',
      el('h3', '', f.title, f.agent ? el('span', 'agent', 'AI agent') : ''),
      prose('p', '', W.visible(f.when)),
      command,
      command.textContent.split('\n').length > 10 || command.textContent.length > 350 ? el('p', 'quiet', 'This is a long one. Scroll inside the box to see all of it.') : '',
      el('p', 'where', `${W.visible(f.path)}, line ${f.line}`),
      f.note ? el('p', 'note', W.visible(f.note)) : '',
      prose('p', '', f.why),
      el('p', 'label', 'What stands in the way'),
      prose('p', '', f.gate),
      el('p', '', docs));
    return node;
  };

  W.showLanes = (report) => {
    const lanes = Object.entries(W.LANES).map(([id, { title, about, empty }]) => {
      const found = report?.findings.filter((f) => f.lane === id) ?? [];
      const sun = document.querySelector(`.suns [data-lane="${id}"]`);
      sun.classList.toggle('up', found.length > 0);
      sun.textContent = found.length || '';
      const lane = el('section', found.length ? 'lane awake' : 'lane', el('h2', '', title), ...found.map(finding));
      if (!found.length) lane.append(el('p', 'quiet', report ? empty : about));
      return lane;
    });
    document.getElementById('lanes').replaceChildren(...lanes);
  };

  W.showMore = (report) => {
    const more = document.getElementById('more');
    more.hidden = !report;
    if (!report) return;
    const hidden = report.findings.filter((f) => f.lane === 'text');
    const lists = el('div', 'lists',
      el('div', '', el('h2', '', 'Could not check'), el('ul', '', ...report.unchecked.map((u) => el('li', '', W.visible(u))))),
      el('div', '', el('h2', '', 'Looked for, not found'), el('ul', 'short', ...report.notFound.map((r) => el('li', '', r.title)))));
    more.replaceChildren(...(hidden.length ? [el('section', 'hidden-text', el('h2', '', 'Hidden text'), el('div', 'grid', ...hidden.map(finding)))] : []), lists);
  };
})(globalThis.Wakelist ??= {});
