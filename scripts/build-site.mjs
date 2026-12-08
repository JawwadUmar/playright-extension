import fs from 'node:fs/promises';
import path from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = path.join(root, '.cache', 'site');
await fs.mkdir(output, { recursive: true });
await fs.cp(path.join(root, 'site'), output, { recursive: true });

// A portable ZIP writer keeps the website build dependency-free on Windows and Linux.
// All entries use fixed timestamps so unchanged extension packages are reproducible.
const crcTable = Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});
function crc32(buffer) {
  let value = 0xffffffff;
  for (const byte of buffer) value = crcTable[(value ^ byte) & 0xff] ^ (value >>> 8);
  return (value ^ 0xffffffff) >>> 0;
}
async function collect(directory, relative = '') {
  const files = [];
  for (const entry of (await fs.readdir(directory, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
    const name = relative ? `${relative}/${entry.name}` : entry.name;
    if (entry.isDirectory()) files.push(...await collect(path.join(directory, entry.name), name));
    else if (entry.isFile()) files.push({ name: `locator-lens/${name}`, data: await fs.readFile(path.join(directory, entry.name)) });
  }
  return files;
}
const files = await collect(path.join(root, 'extension'));
files.push({ name: 'locator-lens/LICENSE', data: await fs.readFile(path.join(root, 'LICENSE')) });
files.push({ name: 'locator-lens/THIRD_PARTY_NOTICES.md', data: await fs.readFile(path.join(root, 'THIRD_PARTY_NOTICES.md')) });
const manifest = JSON.parse(await fs.readFile(path.join(root, 'extension', 'manifest.json'), 'utf8'));
if (!files.some(file => file.name === 'locator-lens/manifest.json') || manifest.manifest_version !== 3) throw new Error('The built extension is missing a valid manifest. Run npm run build first.');
const localEntries = [];
const centralEntries = [];
let offset = 0;
for (const file of files) {
  const name = Buffer.from(file.name, 'utf8');
  const compressed = deflateRawSync(file.data);
  const crc = crc32(file.data);
  const header = Buffer.alloc(30);
  header.writeUInt32LE(0x04034b50, 0);
  header.writeUInt16LE(20, 4);
  header.writeUInt16LE(0x0800, 6);
  header.writeUInt16LE(8, 8);
  header.writeUInt16LE(0x21, 12); // 1980-01-01
  header.writeUInt32LE(crc, 14);
  header.writeUInt32LE(compressed.length, 18);
  header.writeUInt32LE(file.data.length, 22);
  header.writeUInt16LE(name.length, 26);
  localEntries.push(header, name, compressed);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(20, 4);
  central.writeUInt16LE(20, 6);
  central.writeUInt16LE(0x0800, 8);
  central.writeUInt16LE(8, 10);
  central.writeUInt16LE(0x21, 14);
  central.writeUInt32LE(crc, 16);
  central.writeUInt32LE(compressed.length, 20);
  central.writeUInt32LE(file.data.length, 24);
  central.writeUInt16LE(name.length, 28);
  central.writeUInt32LE(offset, 42);
  centralEntries.push(central, name);
  offset += header.length + name.length + compressed.length;
}
const centralDirectory = Buffer.concat(centralEntries);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(files.length, 8);
end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(centralDirectory.length, 12);
end.writeUInt32LE(offset, 16);
await fs.writeFile(path.join(output, 'locator-lens.zip'), Buffer.concat([...localEntries, centralDirectory, end]));
console.log(`Landing page built in ${path.relative(root, output)} with Locator Lens v${manifest.version} (${files.length} packaged files).`);
