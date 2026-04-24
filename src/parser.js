/**
 * parser.js
 * Parses incoming WhatsApp messages into structured JSON
 * mapped to Google Sheets column headers.
 */

// All column headers from Google Sheets (order matters for row insertion)
export const SHEET_COLUMNS = [
  "PR Number",
  "Vendor",
  "Roll Out",
  "Total HP",
  "FO CORE TYPE SM G.652.D-ADSS 24 CORES",
  "FO CORE TYPE SM G.652.D-ADSS 48 CORES",
  "FO CORE TYPE SM G.652.D-ADSS 144 CORES",
  "48 CORES CAPACITY POLE FDT",
  "72 CORES CAPACITY POLE FDT",
  "144 cores capacity ground mounted FDT",
  "Pedestal mounted type (16 ports type)",
  "Pole mounted outdoor type (16 ports type)",
  "POLE / TIANG UDARA 7 METER 4\"",
  "STEEL PIPE 3\" (7 METER )",
  "POLE / TIANG UDARA 7 METER 2.5",
  "Sub Duct / HDPE 32/26 warna hitam, 3 strip ungu",
  "Sub Duct / HDPE 40/34 warna Ungu, 3 Strip Putih",
  "Precast Hand hole for FDT : 80 x 80 x 130 cm",
  "Precast Hand hole for FAT : 40 x 40 x 60 cm",
  "Link Attachment",
];

/**
 * Normalize a string for fuzzy matching:
 * lowercase, collapse whitespace, remove special chars.
 */
function normalize(str) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Pre-build normalized column lookup for fast matching
const NORMALIZED_COLUMNS = SHEET_COLUMNS.map((col) => ({
  original: col,
  normalized: normalize(col),
}));

/**
 * Find the best matching column header for a material key.
 * Uses exact normalized match first, then substring match.
 */
function matchColumn(key) {
  const normKey = normalize(key);

  // 1. Exact match
  const exact = NORMALIZED_COLUMNS.find((c) => c.normalized === normKey);
  if (exact) return exact.original;

  // 2. Column header contains the key
  const contained = NORMALIZED_COLUMNS.find((c) =>
    c.normalized.includes(normKey)
  );
  if (contained) return contained.original;

  // 3. Key contains the column header (key is more verbose)
  const reverse = NORMALIZED_COLUMNS.find((c) =>
    normKey.includes(c.normalized)
  );
  if (reverse) return reverse.original;

  return null;
}

/**
 * Extract value and unit from a raw material value string.
 * Examples:
 *   "1954m"    → "1954m"
 *   "2 unit"   → "2 unit"
 *   "13 set"   → "13 set"
 */
function cleanValue(raw) {
  return raw.trim().replace(/\s+/g, " ");
}

/**
 * Split the message into logical sections.
 * Handles both \n and literal newlines.
 */
function splitLines(text) {
  return text
    .replace(/\\n/g, "\n")
    .split(/\n/)
    .map((l) => l.trim())
    .filter(Boolean);
}

/**
 * Parse the "Exclude Material" block.
 * Each line is "MATERIAL NAME : VALUE UNIT"
 * Returns an object: { matchedColumnName: value }
 */
function parseMaterials(lines) {
  const result = {};

  for (const line of lines) {
    // Each material line: "SOME KEY : SOME VALUE"
    const colonIdx = line.lastIndexOf(":");
    if (colonIdx === -1) continue;

    const key = line.substring(0, colonIdx).trim();
    const val = line.substring(colonIdx + 1).trim();

    if (!key || !val) continue;

    const col = matchColumn(key);
    if (col) {
      result[col] = cleanValue(val);
    }
  }

  return result;
}

/**
 * Main parser function.
 * @param {string} message - Raw WhatsApp message text
 * @returns {object|null} - Parsed JSON object mapped to sheet columns, or null if not a valid PR message
 */
export function parseMessage(message) {
  if (!message || typeof message !== "string") return null;

  const lines = splitLines(message);
  const fullText = lines.join("\n");

  // Must have PR Number to be a valid message
  if (!/PR\s*Number/i.test(fullText)) return null;

  const result = {};

  // ── PR Number ────────────────────────────────────────────────
  const prMatch = fullText.match(/PR\s*Number\s*[:\-]\s*([^\s\n]+)/i);
  if (prMatch) result["PR Number"] = prMatch[1].trim();

  // ── Vendor ───────────────────────────────────────────────────
  const vendorMatch = fullText.match(/Vendor\s*[:\-]\s*([^\n]+)/i);
  if (vendorMatch) result["Vendor"] = vendorMatch[1].trim();

  // ── Roll Out ─────────────────────────────────────────────────
  // "Roll Out - Cluster JAYAMUKTI RW 01 BEKASI Total HP : 611 HP"
  // Capture text between "Roll Out -" and "Total HP"
  const rollOutMatch = fullText.match(
    /Roll\s*Out\s*[-–]\s*(.*?)(?=\s*Total\s*HP|\n|$)/i
  );
  if (rollOutMatch) result["Roll Out"] = rollOutMatch[1].trim();

  // ── Total HP ─────────────────────────────────────────────────
  const totalHpMatch = fullText.match(/Total\s*HP\s*[:\-]\s*(\d[\d.,]*)\s*HP/i);
  if (totalHpMatch) result["Total HP"] = totalHpMatch[1].trim();

  // ── Exclude Material block ────────────────────────────────────
  // Find the block that starts with "Exclude Material:"
  const excludeMatch = fullText.match(
    /Exclude\s*Material\s*[:\-]?\s*\n([\s\S]*?)(?=\nLink\s*Attachment|\nLink\s*:|$)/i
  );

  if (excludeMatch) {
    const materialBlock = excludeMatch[1];
    const materialLines = materialBlock
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const materials = parseMaterials(materialLines);
    Object.assign(result, materials);
  }

  // ── Link Attachment ───────────────────────────────────────────
  const linkMatch = fullText.match(
    /Link\s*Attachment\s*[:\-]\s*(https?:\/\/[^\s\n]+)/i
  );
  if (linkMatch) result["Link Attachment"] = linkMatch[1].trim();

  return result;
}

/**
 * Convert parsed result into an ordered row array matching SHEET_COLUMNS.
 * @param {object} parsed - Output from parseMessage()
 * @returns {string[]} - Ordered array of values for each column
 */
export function toSheetRow(parsed) {
  return SHEET_COLUMNS.map((col) => parsed[col] ?? "");
}
