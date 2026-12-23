// Author: Minakus
const zlib = require('node:zlib');

const file = (path, content = '') => {
  const bytes = Buffer.from(content);
  return { path, size: bytes.length, read: async () => bytes };
};
exports.filesFrom = (tree) => Object.entries(tree).map(([path, content]) => file(path, content));

// Writes a small ZIP. `change` can bend a header on purpose, for the damaged ZIP tests.
exports.makeZip = (entries, change = () => {}) => {
  const bodies = [];
  const list = [];
  let offset = 0;
  for (const [path, content] of entries) {
    const name = Buffer.from(path);
    const raw = Buffer.from(content);
    const packed = zlib.deflateRawSync(raw);
    const h = { flags: 0x800, method: 8, crc: zlib.crc32(raw), packed: packed.length, size: raw.length, localName: name };
    change(h, path);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(h.flags, 6); local.writeUInt16LE(h.method, 8);
    local.writeUInt16LE(0x21, 12); local.writeUInt32LE(h.crc, 14); local.writeUInt32LE(h.packed, 18); local.writeUInt32LE(h.size, 22); local.writeUInt16LE(h.localName.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6); central.writeUInt16LE(h.flags, 8); central.writeUInt16LE(h.method, 10);
    central.writeUInt16LE(0x21, 14); central.writeUInt32LE(h.crc, 16); central.writeUInt32LE(h.packed, 20); central.writeUInt32LE(h.size, 24); central.writeUInt16LE(name.length, 28); central.writeUInt32LE(offset, 42);
    bodies.push(local, h.localName, packed);
    list.push(central, name);
    offset += 30 + h.localName.length + packed.length;
  }
  const directory = Buffer.concat(list);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...bodies, directory, end]);
};
