// Author: Minakus
// Turns whatever the browser hands over into the { path, size, read } list that scan() takes.
(function (W) {
  const MAX_FILES = 100000;
  const PACKAGES = 'Files in node_modules, which holds downloaded packages.';
  const wrap = (path, file) => ({ path, size: file.size, read: async () => new Uint8Array(await file.arrayBuffer()) });

  W.fromPicker = (list) => {
    const files = [...list].map((file) => wrap(file.webkitRelativePath.split('/').slice(1).join('/'), file));
    if (!files.length) throw new Error('That folder has no files in it.');
    return { name: list[0].webkitRelativePath.split('/')[0], files, notes: [] };
  };

  W.fromZip = async (file) => {
    if (!/\.zip$/i.test(file.name)) throw new Error(`${file.name} is not a ZIP. Drop a ZIP or a folder.`);
    return { name: file.name, ...await W.openZip(file) };
  };

  // Call this inside the drop event: the browser forgets the items right after it.
  W.fromDrop = (transfer) => {
    const entry = [...transfer.items].map((item) => item.webkitGetAsEntry?.()).find(Boolean);
    const [file, second] = transfer.files;
    if (second) return Promise.reject(new Error('Drop one folder or ZIP at a time.'));
    if (entry?.isDirectory) return fromFolder(entry);
    if (file) return W.fromZip(file);
    return Promise.reject(new Error('That was not a file. Drop a ZIP or a folder.'));
  };

  async function fromFolder(top) {
    const files = [];
    const notes = [];
    let partial = false;
    const walk = async (folder, prefix) => {
      const reader = folder.createReader();
      for (;;) {
        const batch = await new Promise((resolve, reject) => reader.readEntries(resolve, reject));
        if (!batch.length) return;
        await Promise.all(batch.map(async (entry) => {
          const path = prefix + entry.name;
          if (entry.isDirectory) {
            if (!W.skipFolder(path)) await walk(entry, `${path}/`);
            else if (entry.name === 'node_modules' && !notes.includes(PACKAGES)) notes.push(PACKAGES);
            return;
          }
          if (files.length >= MAX_FILES) throw new Error(`The folder holds more than ${MAX_FILES} files. Choose a smaller one.`);
          try { files.push(wrap(path, await new Promise((resolve, reject) => entry.file(resolve, reject)))); } catch { partial = true; notes.push(`${path}: the browser could not read it.`); }
        }));
      }
    };
    try { await walk(top, ''); } catch (error) {
      // Chrome refuses this when the page itself was opened from disk (seen in Chrome, 2026-12-23).
      if (error.name === 'EncodingError') throw new Error('This browser cannot read a dropped folder while this page is opened from disk. Use the "Choose a folder" button instead. It works the same way.');
      throw error;
    }
    if (!files.length && !notes.length) throw new Error('That folder has no files in it.');
    return { name: top.name, files, partial, notes };
  }
})(globalThis.Wakelist ??= {});
