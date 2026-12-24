// Author: Minakus
// Reads a ZIP without unpacking it: the file list first, then only the entries a rule asks for.
(function (W) {
  const MB = 1024 * 1024;
  W.zipLimits = { directoryBytes: 64 * MB, inflatedBytes: 300 * MB };
  const ENCRYPTED = 'This ZIP is password protected, so its files could not be read. Unpack it yourself, then choose the folder. Do not open that folder in an editor yet.';
  const BROKEN = 'This ZIP is damaged or cut short. Try downloading it again.';

  const bytesOf = async (blob, from, to) => new DataView(await blob.slice(from, to).arrayBuffer());
  // Small files lie side by side in a ZIP. One read for many of them is much faster in a browser.
  const BLOCK = 64 * 1024;
  const inBlocks = (blob) => {
    let start = -1;
    let block;
    return async (from, to) => {
      const first = from - (from % BLOCK);
      if (to > first + BLOCK) return bytesOf(blob, from, to);
      if (first !== start) { start = first; block = blob.slice(first, first + BLOCK).arrayBuffer(); }
      return new DataView((await block).slice(from - first, to - first));
    };
  };
  const nameOf = (bytes) => {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('latin1').decode(bytes); }
  };

  // Unpacking drops empty and "." steps. Windows also drops dots and spaces at the end of a name.
  const cleanPath = (path) => path.replace(/^[a-z]:/i, '').split('/').map((step) => step.replace(/[. ]+$/, '')).filter(Boolean).join('/');

  W.openZip = async function openZip(blob) {
    const tailStart = Math.max(0, blob.size - 65557);
    const tail = await bytesOf(blob, tailStart, blob.size);
    let end = tail.byteLength - 22;
    while (end >= 0 && tail.getUint32(end, true) !== 0x06054b50) end--;
    if (end < 0) throw new Error(blob.size ? 'This file is not a ZIP, or it is damaged or cut short.' : 'This file is empty.');

    const count = tail.getUint16(end + 10, true);
    const size = tail.getUint32(end + 12, true);
    const offset = tail.getUint32(end + 16, true);
    if (count === 0xFFFF || size === 0xFFFFFFFF || offset === 0xFFFFFFFF) throw new Error('This is a very large ZIP (the ZIP64 kind, with 65,535 files or more, or over 4 GB), which this tool cannot read. Unpack it, then choose the folder.');
    if (size > W.zipLimits.directoryBytes) throw new Error('The file list in this ZIP is larger than 64 MB. Unpack it, then choose the folder.');
    const shift = tailStart + end - size - offset; // Extra bytes in front, as in a self-extracting ZIP.
    if (shift < 0) throw new Error(BROKEN);

    const list = await bytesOf(blob, offset + shift, offset + shift + size);
    const files = [];
    const budget = { left: W.zipLimits.inflatedBytes };
    const bytesAt = inBlocks(blob);
    const links = [];
    let climbs = 0;
    let at = 0;
    for (let i = 0; i < count; i++) {
      if (at + 46 > list.byteLength || list.getUint32(at, true) !== 0x02014b50) throw new Error(BROKEN);
      const nameLength = list.getUint16(at + 28, true);
      const entry = {
        flags: list.getUint16(at + 8, true), method: list.getUint16(at + 10, true),
        packed: list.getUint32(at + 20, true), size: list.getUint32(at + 24, true),
        header: list.getUint32(at + 42, true) + shift, nameLength,
        isLink: list.getUint8(at + 5) === 3 && (list.getUint16(at + 40, true) & 0xF000) === 0xA000,
        rawName: nameOf(new Uint8Array(list.buffer, at + 46, nameLength)),
      };
      at += 46 + nameLength + list.getUint16(at + 30, true) + list.getUint16(at + 32, true);
      const slashed = entry.rawName.replaceAll('\\', '/');
      const path = cleanPath(slashed);
      if (/(^|\/)\.\.(\/|$)/.test(slashed)) climbs++;
      if (entry.isLink) links.push({ path });
      else if (path && !slashed.endsWith('/') && !path.startsWith('__MACOSX/')) files.push({ path, size: entry.size, locked: Boolean(entry.flags & 1), read: () => readEntry(bytesAt, entry, budget) });
    }
    // The list goes on after the promised number of files, so some would be missed.
    if (at !== list.byteLength) throw new Error(BROKEN);
    if (!files.length && !links.length) throw new Error('This ZIP has no files in it.');
    if (files.length && files.every((f) => f.locked)) throw new Error(ENCRYPTED);

    const notes = [];
    const locked = files.filter((f) => f.locked).length;
    if (locked) notes.push(`${locked} password protected file(s) in the ZIP.`);
    if (climbs) notes.push(`Where ${climbs} file(s) with ".." in their name end up. Unpacking programs differ, so they were read as if the dots were not there.`);
    const seen = new Set();
    const twice = files.find(({ path }) => seen.size === seen.add(path.toLowerCase()).size);
    if (twice) notes.push(`Which copy of ${twice.path} you will get. The ZIP holds that name more than once, and unpacking programs differ. Every copy was read here.`);
    const all = W.dropTopFolder([...files, ...links]);
    if (links.length) notes.push(`${links.length} link(s) to other files or folders. They were not followed.`);
    return { files: all.filter((f) => f.read), links: all.filter((f) => !f.read).map((f) => f.path), notes };
  };

  async function readEntry(bytesAt, entry, budget) {
    if (entry.flags & 1) throw new Error('it is password protected');
    if (entry.method !== 0 && entry.method !== 8) throw new Error(`it is packed in a way this tool cannot read (method ${entry.method})`);
    // One read for the header, the name and the data. The extra field is usually short.
    let near = await bytesAt(entry.header, entry.header + 30 + entry.nameLength + 256 + entry.packed);
    const head = near;
    if (head.byteLength < 30 || head.getUint32(0, true) !== 0x04034b50) throw new Error('it is damaged inside the ZIP');
    const localLength = head.getUint16(26, true);
    const start = 30 + localLength + head.getUint16(28, true);
    if (start + entry.packed > near.byteLength) near = await bytesAt(entry.header, entry.header + start + entry.packed);
    if (start + entry.packed > near.byteLength) throw new Error('it is damaged inside the ZIP');
    const localName = nameOf(new Uint8Array(near.buffer, 30, localLength));
    if (localName !== entry.rawName) throw new Error(`the ZIP gives it a second name, "${W.visible(localName)}"`);
    const bytes = new Uint8Array(near.buffer, start, entry.packed);
    // A Blob hands a large file over in pieces, so unpacking can be stopped early. For a small one it is only slow in Chrome.
    const packed = entry.packed > BLOCK ? new Blob([bytes]).stream() : new Response(bytes).body;
    const stream = entry.method === 8 ? packed.pipeThrough(new DecompressionStream('deflate-raw')) : packed;

    // Stop at the promised size, so a small file cannot unpack into gigabytes.
    const out = new Uint8Array(reserve(entry.size, budget));
    let used = 0;
    const reader = stream.getReader();
    for (;;) {
      let step;
      try { step = await reader.read(); } catch { throw new Error('it is damaged inside the ZIP'); }
      if (step.done) break;
      if (used + step.value.length > out.length) {
        reader.cancel().catch(() => {});
        throw new Error('it unpacks to more than the ZIP says it should');
      }
      out.set(step.value, used);
      used += step.value.length;
    }
    if (used !== out.length) throw new Error('it is damaged inside the ZIP');
    return out;
  }

  function reserve(size, budget) {
    if (size > budget.left) throw new Error('the ZIP unpacks to more than this tool will read');
    budget.left -= size;
    return size;
  }

  // Most ZIPs hold one folder with everything in it. A folder like .vscode is content, not a wrapper.
  W.dropTopFolder = (files) => {
    const top = files[0]?.path.split('/')[0];
    const wrapped = top && !top.startsWith('.') && files.every(({ path }) => path.startsWith(`${top}/`));
    return wrapped ? files.map((file) => ({ ...file, path: file.path.slice(top.length + 1) })) : files;
  };
})(globalThis.Wakelist ??= {});
