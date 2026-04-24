/**
 * test-parser.js
 * Run: node test-parser.js
 * Tests the parser with sample messages — no WhatsApp or Sheets needed.
 */

import { parseMessage, toSheetRow, SHEET_COLUMNS } from "./src/parser.js";

const TEST_MESSAGE_1 = `
PR Number : 4000102040 Vendor : FIBERHOME
Roll Out - Cluster JAYAMUKTI RW 01 BEKASI Total HP : 611 HP
Exclude Material:
FO CORE TYPE SM G.652.D-ADSS 24 CORES : 1954m
48 CORES CAPACITY POLE FDT : 2 unit
POLE / TIANG UDARA 7 METER 4" : 13 set
STEEL PIPE 3" (7 METER ) : 100 set
Link Attachment : https://drive.google.com/xxxx
`.trim();

const TEST_MESSAGE_2 = `
PR Number : 5000999999
Vendor : HUAWEI
Roll Out - Cluster CIKARANG BARAT Total HP : 420 HP
Exclude Material:
FO CORE TYPE SM G.652.D-ADSS 48 CORES : 500m
72 CORES CAPACITY POLE FDT : 5 unit
Pedestal mounted type (16 ports type) : 3 unit
Sub Duct / HDPE 32/26 warna hitam, 3 strip ungu : 200m
Link Attachment : https://drive.google.com/yyyy
`.trim();

const TEST_MESSAGE_INVALID = `
Hey, can you help me with something?
This is not a PR message.
`;

function runTest(label, message) {
  console.log("\n" + "═".repeat(60));
  console.log(`TEST: ${label}`);
  console.log("═".repeat(60));

  const parsed = parseMessage(message);

  if (!parsed) {
    console.log("⚠️  Result: NOT a valid PR message (returned null) ✅");
    return;
  }

  console.log("\n📋 Parsed JSON:");
  console.log(JSON.stringify(parsed, null, 2));

  const row = toSheetRow(parsed);
  console.log("\n📊 Sheet Row (ordered):");
  SHEET_COLUMNS.forEach((col, i) => {
    if (row[i]) console.log(`  [${i}] ${col}: ${row[i]}`);
  });
}

runTest("Full PR Message", TEST_MESSAGE_1);
runTest("PR Message with different materials", TEST_MESSAGE_2);
runTest("Invalid / non-PR message", TEST_MESSAGE_INVALID);

console.log("\n" + "═".repeat(60));
console.log("✅ All tests completed.");
console.log("═".repeat(60) + "\n");
