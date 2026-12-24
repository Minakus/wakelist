// Author: Minakus
(function (W) {
  const $ = (id) => document.getElementById(id);
  const sky = $('sky');
  let turn = 0;
  let current = null;

  const reset = () => {
    turn++;
    current = null;
    $('ask').hidden = false;
    $('answer').hidden = true;
    $('status').textContent = '';
    sky.classList.remove('failed');
    W.showLanes(null);
    W.showMore(null);
  };

  async function check(loading, wait) {
    reset();
    const mine = turn;
    $('status').textContent = wait;
    try {
      const { name, files, ...rest } = await loading;
      let painted = 0;
      const onProgress = async (done, all) => {
        if (performance.now() - painted < 100) return; // Every pause costs time, and a large ZIP has a thousand batches.
        painted = performance.now();
        if (mine === turn) $('status').textContent = `Reading ${done} of ${all} text files`;
        await new Promise((resolve) => setTimeout(resolve));
      };
      const report = await W.scan(files, { ...rest, onProgress });
      if (mine !== turn) return;
      current = { name, report };
      $('project').textContent = W.flat(name);
      $('summary').textContent = W.summary(report);
      $('caveat').textContent = W.CAVEAT;
      $('status').textContent = '';
      $('ask').hidden = true;
      $('answer').hidden = false;
      W.showLanes(report);
      W.showMore(report);
    } catch (error) {
      if (mine !== turn) return;
      sky.classList.add('failed');
      $('status').textContent = error.message;
    }
  }

  const start = (load, wait = 'Reading the file list') => check(new Promise((resolve) => resolve(load())), wait);

  for (const type of ['dragenter', 'dragover']) {
    addEventListener(type, (event) => { event.preventDefault(); sky.classList.add('over'); });
  }
  addEventListener('dragleave', (event) => { if (!event.relatedTarget) sky.classList.remove('over'); });
  addEventListener('drop', (event) => {
    event.preventDefault();
    sky.classList.remove('over');
    start(() => W.fromDrop(event.dataTransfer));
  });

  // Clearing the value lets the same file be chosen twice in a row.
  $('pick-zip').addEventListener('change', ({ target }) => { const [file] = target.files; if (file) start(() => W.fromZip(file)); target.value = ''; });
  $('pick-folder').addEventListener('change', ({ target }) => { const list = [...target.files]; start(() => W.fromPicker(list)); target.value = ''; });
  $('sample').addEventListener('click', () => start(() => {
    const files = Object.entries(W.demoFiles).map(([path, text]) => { const bytes = new TextEncoder().encode(text); return { path, size: bytes.length, read: async () => bytes }; });
    return { name: 'Sample project (every command is echo demo)', files, notes: [] };
  }));
  $('again').addEventListener('click', () => { reset(); $('pick-zip').focus(); });

  $('copy').addEventListener('click', async ({ target }) => {
    try {
      await navigator.clipboard.writeText(W.toMarkdown(current.name, current.report));
      target.textContent = 'Copied as Markdown';
    } catch { target.textContent = 'The browser blocked copying'; }
    setTimeout(() => { target.textContent = 'Copy report'; }, 2000);
  });

  $('github').addEventListener('submit', (event) => {
    event.preventDefault();
    const repo = $('repo').value;
    start(async () => {
      const opened = await W.openGitHub(repo);
      history.replaceState(null, '', `#gh=${opened.name}`);
      return opened;
    }, 'Asking GitHub for the file list');
    sky.scrollIntoView({ block: 'nearest' });
  });

  // A shared link fills the box but does not contact GitHub until the reader presses the button.
  const shared = new URLSearchParams(location.hash.slice(1)).get('gh');
  if (shared) { $('repo').value = shared; $('repo').focus(); }
  reset();
})(globalThis.Wakelist ??= {});
