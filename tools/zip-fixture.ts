import { crc32, deflateRawSync } from "node:zlib";

/**
 * Test fixtures: a minimal zip writer and an .xlsx built from rows of text,
 * for tests that must not depend on a large file outside the repository.
 * Not used by any tool.
 */

export type ZipFile = { readonly name: string; readonly data: Buffer | string; readonly deflate?: boolean };

/** A zip archive in memory (no zip64, no data descriptors). */
export function buildZip(files: readonly ZipFile[]): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const f of files) {
    const data = typeof f.data === "string" ? Buffer.from(f.data, "utf8") : f.data;
    const stored = f.deflate ? deflateRawSync(data) : data;
    const name = Buffer.from(f.name, "utf8");
    const method = f.deflate ? 8 : 0;
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(stored.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(stored.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, name, stored);
    centrals.push(central, name);
    offset += local.length + name.length + stored.length;
  }
  const directory = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

function columnName(index: number): string {
  let name = "";
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  return name;
}

function escapeXml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/**
 * An .xlsx with one sheet. A cell that looks like a number is written as a
 * number, `#N/A` as an error value, an empty string as no cell, and any other
 * text as a shared string.
 */
export function buildXlsx(sheet: string, rows: readonly (readonly string[])[]): Buffer {
  const strings: string[] = [];
  const index = new Map<string, number>();
  const body = rows
    .map((row, r) => {
      const cells = row
        .map((value, c) => {
          const ref = `${columnName(c)}${r + 1}`;
          if (value === "") return "";
          if (/^-?[0-9]+(?:\.[0-9]+)?$/.test(value)) return `<c r="${ref}"><v>${value}</v></c>`;
          if (value === "#N/A") return `<c r="${ref}" t="e"><v>#N/A</v></c>`;
          if (!index.has(value)) {
            index.set(value, strings.length);
            strings.push(value);
          }
          return `<c r="${ref}" t="s"><v>${index.get(value)}</v></c>`;
        })
        .join("");
      return `<row r="${r + 1}">${cells}</row>`;
    })
    .join("");
  const ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
  const rel = 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  return buildZip([
    {
      name: "xl/workbook.xml",
      data: `<?xml version="1.0"?><workbook ${ns} ${rel}><sheets><sheet name="${escapeXml(sheet)}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      deflate: true,
    },
    {
      name: "xl/_rels/workbook.xml.rels",
      data: `<?xml version="1.0"?><Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>`,
      deflate: true,
    },
    {
      name: "xl/sharedStrings.xml",
      data: `<?xml version="1.0"?><sst ${ns}>${strings.map((s) => `<si><t>${escapeXml(s)}</t></si>`).join("")}</sst>`,
      deflate: true,
    },
    {
      name: "xl/worksheets/sheet1.xml",
      data: `<?xml version="1.0"?><worksheet ${ns}><dimension ref="A1"/><sheetData>${body}</sheetData></worksheet>`,
      deflate: true,
    },
  ]);
}
