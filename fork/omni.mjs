// Reads and writes omni.ja, the zip file that holds Firefox's interface.
//
// Entries that don't change keep their original compressed bytes, so a rebuild only
// touches what the fork touches. Node has no zip support, hence the by-hand format.
import { readFile, writeFile } from "node:fs/promises";
import { crc32, deflateRawSync, inflateRawSync } from "node:zlib";

const LOCAL = 0x04034b50;
const CENTRAL = 0x02014b50;
const END = 0x06054b50;

export class Omni {
  #entries = new Map();

  static async open(path) {
    const buf = await readFile(path);
    const omni = new Omni();
    let end = buf.length - 22;
    while (end >= 0 && buf.readUInt32LE(end) !== END) end--;
    if (end < 0) throw new Error(`${path} is not a zip file.`);
    const count = buf.readUInt16LE(end + 10);
    let at = buf.readUInt32LE(end + 16);
    for (let i = 0; i < count; i++) {
      if (buf.readUInt32LE(at) !== CENTRAL) throw new Error(`${path} has a damaged file list.`);
      const nameLength = buf.readUInt16LE(at + 28);
      const local = buf.readUInt32LE(at + 42);
      const size = buf.readUInt32LE(at + 20);
      const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
      omni.#entries.set(buf.toString("utf8", at + 46, at + 46 + nameLength), {
        method: buf.readUInt16LE(at + 10),
        crc: buf.readUInt32LE(at + 16),
        length: buf.readUInt32LE(at + 24),
        data: buf.subarray(start, start + size),
      });
      at += 46 + nameLength + buf.readUInt16LE(at + 30) + buf.readUInt16LE(at + 32);
    }
    return omni;
  }

  has(name) {
    return this.#entries.has(name);
  }

  names() {
    return [...this.#entries.keys()];
  }

  read(name) {
    const entry = this.#entries.get(name);
    if (!entry) throw new Error(`${name} isn't in this version of Firefox.`);
    return entry.method === 8 ? inflateRawSync(entry.data) : Buffer.from(entry.data);
  }

  text(name) {
    return this.read(name).toString("utf8");
  }

  write(name, content) {
    const raw = Buffer.from(content);
    this.#entries.set(name, { method: 8, crc: crc32(raw), length: raw.length, data: deflateRawSync(raw) });
  }

  remove(prefix) {
    const gone = this.names().filter((name) => name === prefix || name.startsWith(`${prefix}/`));
    if (!gone.length) throw new Error(`Nothing to remove at ${prefix}.`);
    for (const name of gone) this.#entries.delete(name);
  }

  async save(path) {
    const parts = [];
    const central = [];
    let offset = 0;
    for (const [name, { method, crc, length, data }] of this.#entries) {
      const nameBytes = Buffer.from(name);
      const fields = Buffer.alloc(26); // the 26 bytes both kinds of header share
      fields.writeUInt16LE(20, 0);
      fields.writeUInt16LE(method, 4);
      fields.writeUInt16LE(0x21, 8); // 1 January 1980, so builds are repeatable
      fields.writeUInt32LE(crc, 10);
      fields.writeUInt32LE(data.length, 14);
      fields.writeUInt32LE(length, 18);
      fields.writeUInt16LE(nameBytes.length, 22);
      const local = Buffer.alloc(4);
      local.writeUInt32LE(LOCAL);
      parts.push(local, fields, nameBytes, data);

      const head = Buffer.alloc(6);
      head.writeUInt32LE(CENTRAL);
      head.writeUInt16LE(20, 4);
      const tail = Buffer.alloc(14);
      tail.writeUInt32LE(offset, 10);
      central.push(head, fields, tail, nameBytes);
      offset += 30 + nameBytes.length + data.length;
    }
    const list = Buffer.concat(central);
    const end = Buffer.alloc(22);
    end.writeUInt32LE(END);
    end.writeUInt16LE(this.#entries.size, 8);
    end.writeUInt16LE(this.#entries.size, 10);
    end.writeUInt32LE(list.length, 12);
    end.writeUInt32LE(offset, 16);
    await writeFile(path, Buffer.concat([...parts, list, end]));
  }
}
