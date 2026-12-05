import { readFileSync } from "node:fs";
import { inflateRawSync } from "node:zlib";

/**
 * A minimal reader for one worksheet of an .xlsx file: the zip central
 * directory, `inflateRawSync` for deflated entries, the workbook's sheet list,
 * its relationships and the shared strings. Only cell values are read (no
 * formats, formulas or merged ranges). Anything unexpected throws.
 *
 * The zip part works on any buffer, so a member of an outer zip (an .xlsx
 * inside a zip archive) can be read without writing it to disk.
 */

const EOCD_SIGNATURE = 0x06054b50;
const CENTRAL_SIGNATURE = 0x02014b50;
const LOCAL_SIGNATURE = 0x04034b50;
const EOCD_MIN_SIZE = 22;
const MAX_COMMENT = 0xffff;
const ZIP64_MARKER = 0xffffffff;

/** One entry of a zip central directory. `method` 0 is stored, 8 is deflated. */
export interface ZipEntry {
  method: number;
  compressedSize: number;
  size: number;
  localOffset: number;
}

/** The central directory of a zip held in memory, keyed by entry name. Zip64 archives are rejected. */
export function zipEntries(zip: Buffer): Map<string, ZipEntry> {
  let eocd = -1;
  const lowest = Math.max(0, zip.length - EOCD_MIN_SIZE - MAX_COMMENT);
  for (let i = zip.length - EOCD_MIN_SIZE; i >= lowest; i--) {
    if (zip.readUInt32LE(i) === EOCD_SIGNATURE) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("xlsx: end of central directory not found");
  const count = zip.readUInt16LE(eocd + 10);
  let offset = zip.readUInt32LE(eocd + 16);
  if (offset === ZIP64_MARKER) throw new Error("xlsx: zip64 is not supported");
  const entries = new Map<string, ZipEntry>();
  for (let n = 0; n < count; n++) {
    if (zip.readUInt32LE(offset) !== CENTRAL_SIGNATURE) throw new Error("xlsx: bad central directory entry");
    const method = zip.readUInt16LE(offset + 10);
    const compressedSize = zip.readUInt32LE(offset + 20);
    const size = zip.readUInt32LE(offset + 24);
    const nameLength = zip.readUInt16LE(offset + 28);
    const extraLength = zip.readUInt16LE(offset + 30);
    const commentLength = zip.readUInt16LE(offset + 32);
    const localOffset = zip.readUInt32LE(offset + 42);
    const name = zip.toString("utf8", offset + 46, offset + 46 + nameLength);
    if ([compressedSize, size, localOffset].includes(ZIP64_MARKER)) throw new Error(`xlsx: zip64 entry ${name}`);
    entries.set(name, { method, compressedSize, size, localOffset });
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

/** The stored (still compressed when `method` is 8) bytes of an entry, as a view into `zip`. */
export function zipEntryRaw(zip: Buffer, entries: Map<string, ZipEntry>, name: string): { entry: ZipEntry; raw: Buffer } {
  const entry = entries.get(name);
  if (!entry) throw new Error(`xlsx: ${name} not found`);
  const at = entry.localOffset;
  if (zip.readUInt32LE(at) !== LOCAL_SIGNATURE) throw new Error(`xlsx: bad local header for ${name}`);
  const start = at + 30 + zip.readUInt16LE(at + 26) + zip.readUInt16LE(at + 28);
  return { entry, raw: zip.subarray(start, start + entry.compressedSize) };
}

/** The uncompressed bytes of an entry; its length must equal the directory's size. */
export function readZipEntry(zip: Buffer, entries: Map<string, ZipEntry>, name: string): Buffer {
  const { entry, raw } = zipEntryRaw(zip, entries, name);
  let data: Buffer;
  if (entry.method === 0) data = raw;
  else if (entry.method === 8) data = inflateRawSync(raw);
  else throw new Error(`xlsx: unsupported compression ${entry.method} for ${name}`);
  if (data.length !== entry.size) throw new Error(`xlsx: ${name} has ${data.length} bytes, expected ${entry.size}`);
  return data;
}

function readEntry(zip: Buffer, entries: Map<string, ZipEntry>, name: string): string {
  return readZipEntry(zip, entries, name).toString("utf8");
}

/** Replaces the five predefined XML entities and numeric character references. */
export function decodeXml(text: string): string {
  return text.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|amp|lt|gt|quot|apos);/g, (_, ref: string) => {
    if (ref.startsWith("#x")) return String.fromCodePoint(parseInt(ref.slice(2), 16));
    if (ref.startsWith("#")) return String.fromCodePoint(parseInt(ref.slice(1), 10));
    return { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }[ref] as string;
  });
}

function attribute(tag: string, name: string): string | undefined {
  const match = new RegExp(`\\s${name}="([^"]*)"`).exec(tag);
  return match?.[1] === undefined ? undefined : decodeXml(match[1]);
}

/** Concatenated text of every `<t>` element in `xml` (rich-text runs included). */
function textOf(xml: string): string {
  let out = "";
  for (const m of xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)) out += decodeXml(m[1] ?? "");
  return out;
}

/** The shared strings of a workbook, in index order (empty when the workbook has none). */
export function sharedStrings(zip: Buffer, entries: Map<string, ZipEntry>): string[] {
  if (!entries.has("xl/sharedStrings.xml")) return [];
  const xml = readEntry(zip, entries, "xl/sharedStrings.xml");
  return [...xml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textOf(m[1] ?? ""));
}

/** The zip entry name of a worksheet, found through the workbook and its relationships. */
export function sheetPath(zip: Buffer, entries: Map<string, ZipEntry>, sheet: string): string {
  const workbook = readEntry(zip, entries, "xl/workbook.xml");
  const tag = [...workbook.matchAll(/<sheet\s[^>]*\/?>/g)].map((m) => m[0]).find((t) => attribute(t, "name") === sheet);
  if (!tag) throw new Error(`xlsx: sheet "${sheet}" not found`);
  const id = attribute(tag, "r:id");
  const rels = readEntry(zip, entries, "xl/_rels/workbook.xml.rels");
  const rel = [...rels.matchAll(/<Relationship\s[^>]*\/?>/g)].map((m) => m[0]).find((t) => attribute(t, "Id") === id);
  const target = rel ? attribute(rel, "Target") : undefined;
  if (!target) throw new Error(`xlsx: no relationship for sheet "${sheet}"`);
  return target.startsWith("/") ? target.slice(1) : `xl/${target}`;
}

/**
 * Calls `onCell(ref, value)` for every non-empty cell in a piece of worksheet
 * XML (a whole sheet or a run of whole `<row>` elements). Shared strings are
 * resolved; inline strings are joined; other types (numbers, booleans, error
 * values such as `#N/A`) are returned as their stored text.
 */
export function forEachCell(xml: string, strings: readonly string[], onCell: (ref: string, value: string) => void): void {
  for (const m of xml.matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const tag = ` ${m[1] ?? ""}`;
    const body = m[2] ?? "";
    const ref = attribute(tag, "r");
    if (!ref) throw new Error("xlsx: cell without a reference");
    const type = attribute(tag, "t");
    let value: string | undefined;
    if (type === "inlineStr") {
      value = textOf(body);
    } else {
      const v = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1];
      if (v === undefined) continue;
      if (type === "s") {
        value = strings[Number(v)];
        if (value === undefined) throw new Error(`xlsx: shared string ${v} missing at ${ref}`);
      } else {
        value = decodeXml(v);
      }
    }
    if (value !== "") onCell(ref, value);
  }
}

/** Cell values of one worksheet keyed by reference ("A1"). Empty cells are absent. */
export type Sheet = Map<string, string>;

export function readSheet(path: string | URL, sheet: string): Sheet {
  const zip = readFileSync(path);
  const entries = zipEntries(zip);
  const strings = sharedStrings(zip, entries);
  const xml = readEntry(zip, entries, sheetPath(zip, entries, sheet));
  const cells: Sheet = new Map();
  forEachCell(xml, strings, (ref, value) => cells.set(ref, value));
  return cells;
}
