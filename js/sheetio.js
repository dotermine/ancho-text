/* ============================================================
   AnchoText v4.2 — SheetIO module
   Zero-dependency, fully offline Excel/CSV support:
   - rowsToXlsxBlob(rows): build a real .xlsx (ZIP with STORE
     entries + inline strings) — no external libraries needed.
   - toCsvText(rows) / parseCsv(text): RFC-4180 CSV with BOM and
     delimiter sniffing (, ; or tab — Excel locale variants).
   - parseSheetFile(file): read back .xlsx (via ZIP central
     directory + DecompressionStream) or .csv/.tsv.
   Rows are plain string[][] and are written headerless:
   [Sentence, Word_1, Word_2, ...] starting at row 1.
   ============================================================ */

const SheetIO = (() => {
  const enc = new TextEncoder();
  const dec = new TextDecoder("utf-8");

  /* ---------- CRC32 ---------- */
  const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      table[n] = c >>> 0;
    }
    return table;
  })();
  function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  /* ---------- helpers ---------- */
  function colName(idx) { // 0 -> "A", 25 -> "Z", 26 -> "AA"
    let s = ""; let n = idx + 1;
    while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
    return s;
  }
  function xmlEsc(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[c]));
  }

  /* ---------- ZIP writer (STORE method, UTF-8 names) ---------- */
  function zipWrite(files) {
    const DOS_TIME = 0, DOS_DATE = 0x21; // 1980-01-01 (fixed timestamp is fine)
    const localChunks = [];
    const centralChunks = [];
    let offset = 0;

    for (const f of files) {
      const nameB = enc.encode(f.name);
      const data = typeof f.data === "string" ? enc.encode(f.data) : f.data;
      const crc = crc32(data);

      const lh = new Uint8Array(30 + nameB.length);
      const dv = new DataView(lh.buffer);
      dv.setUint32(0, 0x04034b50, true);   // local file header signature
      dv.setUint16(4, 20, true);           // version needed
      dv.setUint16(6, 0x0800, true);       // flags: UTF-8 filename
      dv.setUint16(8, 0, true);            // method: store (no compression)
      dv.setUint16(10, DOS_TIME, true);
      dv.setUint16(12, DOS_DATE, true);
      dv.setUint32(14, crc, true);
      dv.setUint32(18, data.length, true); // compressed size
      dv.setUint32(22, data.length, true); // uncompressed size
      dv.setUint16(26, nameB.length, true);
      dv.setUint16(28, 0, true);           // extra length
      lh.set(nameB, 30);
      localChunks.push(lh, data);

      const ch = new Uint8Array(46 + nameB.length);
      const cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true);   // central directory signature
      cv.setUint16(4, 20, true);           // version made by
      cv.setUint16(6, 20, true);           // version needed
      cv.setUint16(8, 0x0800, true);       // flags
      cv.setUint16(10, 0, true);           // method
      cv.setUint16(12, DOS_TIME, true);
      cv.setUint16(14, DOS_DATE, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, nameB.length, true);
      cv.setUint16(30, 0, true);           // extra length
      cv.setUint16(32, 0, true);           // comment length
      cv.setUint16(34, 0, true);           // disk number start
      cv.setUint16(36, 0, true);           // internal attrs
      cv.setUint32(38, 0, true);           // external attrs
      cv.setUint32(42, offset, true);      // local header offset
      ch.set(nameB, 46);
      centralChunks.push(ch);

      offset += lh.length + data.length;
    }

    const cdSize = centralChunks.reduce((a, c) => a + c.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);     // EOCD signature
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, cdSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    const parts = [...localChunks, ...centralChunks, eocd];
    const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
    let pos = 0;
    for (const p of parts) { out.set(p, pos); pos += p.length; }
    return out;
  }

  /* ---------- XLSX writer (headerless, inline strings) ---------- */
  function rowsToXlsxBytes(rows) {
    const sheetRows = rows.map((row, ri) => {
      const cells = row.map((val, ci) => {
        const v = String(val ?? "");
        if (!v) return "";
        return `<c r="${colName(ci)}${ri + 1}" t="inlineStr"><is><t xml:space="preserve">${xmlEsc(v)}</t></is></c>`;
      }).join("");
      return `<row r="${ri + 1}">${cells}</row>`;
    }).join("");

    const files = [
      {
        name: "[Content_Types].xml",
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`
      },
      {
        name: "_rels/.rels",
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`
      },
      {
        name: "xl/workbook.xml",
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>`
      },
      {
        name: "xl/_rels/workbook.xml.rels",
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`
      },
      {
        name: "xl/worksheets/sheet1.xml",
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetRows}</sheetData></worksheet>`
      }
    ];
    return zipWrite(files);
  }

  function rowsToXlsxBlob(rows) {
    return new Blob([rowsToXlsxBytes(rows)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  }

  /* ---------- XLSX reader ---------- */
  async function inflateRaw(comp) {
    if (typeof DecompressionStream === "undefined") {
      throw new Error("DecompressionStream unsupported — please save the file as CSV");
    }
    const stream = new Blob([comp]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  async function readXlsx(buffer) {
    const bytes = new Uint8Array(buffer);
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

    // locate End Of Central Directory
    let eocd = -1;
    const scanFrom = Math.max(0, bytes.length - 66000);
    for (let i = bytes.length - 22; i >= scanFrom; i--) {
      if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error("Not a valid .xlsx (zip) file");

    const count = dv.getUint16(eocd + 10, true);
    let pos = dv.getUint32(eocd + 16, true);
    const entries = new Map();
    for (let i = 0; i < count; i++) {
      if (dv.getUint32(pos, true) !== 0x02014b50) break;
      const method = dv.getUint16(pos + 10, true);
      const compSize = dv.getUint32(pos + 20, true);
      const nameLen = dv.getUint16(pos + 28, true);
      const extraLen = dv.getUint16(pos + 30, true);
      const commentLen = dv.getUint16(pos + 32, true);
      const localOff = dv.getUint32(pos + 42, true);
      const name = dec.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
      entries.set(name, { method, compSize, localOff });
      pos += 46 + nameLen + extraLen + commentLen;
    }

    async function readFile(name) {
      const e = entries.get(name);
      if (!e) return null;
      const nameLen = dv.getUint16(e.localOff + 26, true);
      const extraLen = dv.getUint16(e.localOff + 28, true);
      const start = e.localOff + 30 + nameLen + extraLen;
      const comp = bytes.subarray(start, start + e.compSize);
      if (e.method === 0) return comp;
      if (e.method === 8) return await inflateRaw(comp);
      throw new Error("Unsupported zip compression method: " + e.method);
    }

    // workbook → first sheet relationship
    const wbBytes = await readFile("xl/workbook.xml");
    if (!wbBytes) throw new Error("workbook.xml missing");
    const wbDoc = new DOMParser().parseFromString(dec.decode(wbBytes), "application/xml");
    const sheetEl = wbDoc.getElementsByTagName("sheet")[0];
    if (!sheetEl) throw new Error("No sheet in workbook");
    const REL_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    const rid = sheetEl.getAttributeNS(REL_NS, "id") || sheetEl.getAttribute("r:id") || sheetEl.getAttribute("id");
    if (!rid) throw new Error("Sheet relationship id missing");

    const relsBytes = await readFile("xl/_rels/workbook.xml.rels");
    if (!relsBytes) throw new Error("workbook rels missing");
    const relsDoc = new DOMParser().parseFromString(dec.decode(relsBytes), "application/xml");
    let target = null;
    for (const rel of relsDoc.getElementsByTagName("Relationship")) {
      if (rel.getAttribute("Id") === rid) { target = rel.getAttribute("Target"); break; }
    }
    if (!target) throw new Error("Sheet target missing");
    let sheetPath = target.replace(/^\//, "");
    if (!sheetPath.startsWith("xl/")) sheetPath = "xl/" + sheetPath;

    // shared strings (Excel saves strings there by default)
    const shared = [];
    const ssBytes = await readFile("xl/sharedStrings.xml");
    if (ssBytes) {
      const ssDoc = new DOMParser().parseFromString(dec.decode(ssBytes), "application/xml");
      for (const si of ssDoc.getElementsByTagName("si")) {
        let text = "";
        for (const tnode of si.getElementsByTagName("t")) text += tnode.textContent;
        shared.push(text);
      }
    }

    const sheetBytes = await readFile(sheetPath);
    if (!sheetBytes) throw new Error("Sheet not found: " + sheetPath);
    const shDoc = new DOMParser().parseFromString(dec.decode(sheetBytes), "application/xml");

    const rows = [];
    for (const rowEl of shDoc.getElementsByTagName("row")) {
      const cells = [];
      for (const c of rowEl.getElementsByTagName("c")) {
        const ref = c.getAttribute("r") || "";
        const letters = ref.replace(/[0-9]/g, "");
        let ci = 0;
        for (const ch of letters) ci = ci * 26 + (ch.charCodeAt(0) - 64);
        ci = Math.max(1, ci) - 1;
        const type = c.getAttribute("t");
        let val = "";
        if (type === "s") {
          const v = c.getElementsByTagName("v")[0];
          val = v ? (shared[parseInt(v.textContent, 10)] ?? "") : "";
        } else if (type === "inlineStr") {
          for (const tnode of c.getElementsByTagName("t")) val += tnode.textContent;
        } else {
          const v = c.getElementsByTagName("v")[0];
          val = v ? v.textContent : "";
        }
        while (cells.length < ci) cells.push("");
        cells[ci] = val;
      }
      rows.push(cells);
    }
    return rows;
  }

  /* ---------- CSV ---------- */
  function toCsvText(rows, delim = ",") {
    const lines = rows.map(r => r.map(cell => {
      const v = String(cell ?? "");
      return new RegExp('["\\n\\r' + delim + ';]').test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
    }).join(delim));
    return "\uFEFF" + lines.join("\r\n");
  }

  function countOutsideQuotes(line, delim) {
    let n = 0, inQ = false;
    for (const ch of line) {
      if (ch === '"') inQ = !inQ;
      else if (ch === delim && !inQ) n++;
    }
    return n;
  }

  function parseCsv(text) {
    let s = String(text || "");
    if (s.charCodeAt(0) === 0xFEFF) s = s.slice(1);
    const nl = s.indexOf("\n");
    const firstLine = nl >= 0 ? s.slice(0, nl) : s;
    const counts = [",", ";", "\t"].map(d => countOutsideQuotes(firstLine, d));
    const delim = (counts[2] > counts[0] && counts[2] > counts[1]) ? "\t" : (counts[1] > counts[0] ? ";" : ",");

    const rows = []; let row = []; let cur = ""; let inQ = false;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (inQ) {
        if (ch === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else inQ = false; }
        else cur += ch;
      } else {
        if (ch === '"') inQ = true;
        else if (ch === delim) { row.push(cur); cur = ""; }
        else if (ch === "\n") { row.push(cur); rows.push(row); row = []; cur = ""; }
        else if (ch === "\r") { /* skip — handles \r\n */ }
        else cur += ch;
      }
    }
    if (cur !== "" || row.length) { row.push(cur); rows.push(row); }
    return rows;
  }

  /* ---------- Dispatcher ---------- */
  async function parseSheetFile(file) {
    if (!file) throw new Error("No file");
    const name = String(file.name || "").toLowerCase();
    if (name.endsWith(".csv") || name.endsWith(".tsv") || name.endsWith(".txt")) {
      return parseCsv(await file.text());
    }
    const buf = await file.arrayBuffer();
    const head = new Uint8Array(buf.slice(0, 4));
    if (head[0] === 0x50 && head[1] === 0x4b) return await readXlsx(buf); // .xlsx / .xlsm (zip)
    // last resort: try as text
    return parseCsv(dec.decode(new Uint8Array(buf)));
  }

  return { rowsToXlsxBytes, rowsToXlsxBlob, toCsvText, parseCsv, readXlsx, parseSheetFile, colName };
})();
