/**
 * sheets.js
 * Handles all Google Sheets API interactions.
 * - Reads existing headers from the sheet
 * - Appends new rows matched to correct columns
 */

import { google } from "googleapis";
import { SHEET_COLUMNS } from "./parser.js";

let sheetsClient = null;
let cachedHeaders = null;

/**
 * Initialize and return an authenticated Google Sheets client.
 * Uses Service Account credentials from environment variables.
 */
async function getSheetsClient() {
  if (sheetsClient) return sheetsClient;

  const credentials = {
    type: "service_account",
    project_id: process.env.GOOGLE_PROJECT_ID,
    private_key_id: process.env.GOOGLE_PRIVATE_KEY_ID,
    private_key: process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
    client_email: process.env.GOOGLE_CLIENT_EMAIL,
    client_id: process.env.GOOGLE_CLIENT_ID,
    auth_uri: "https://accounts.google.com/o/oauth2/auth",
    token_uri: "https://oauth2.googleapis.com/token",
  };

  const auth = new google.auth.GoogleAuth({
    credentials,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });

  sheetsClient = google.sheets({ version: "v4", auth });
  return sheetsClient;
}

/**
 * Fetch and cache the header row from the sheet.
 * Forces re-fetch if forceRefresh is true.
 * @returns {string[]} - Array of header names
 */
export async function getSheetHeaders(forceRefresh = false) {
  if (cachedHeaders && !forceRefresh) return cachedHeaders;

  const sheets = await getSheetsClient();
  const spreadsheetId = process.env.GOOGLE_SPREADSHEET_ID;
  const sheetName = process.env.GOOGLE_SHEET_NAME || "Sheet1";

  const response = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `${sheetName}!1:1`,
  });

  cachedHeaders = (response.data.values?.[0] ?? []).map((h) => h.trim());
  return cachedHeaders;
}

/**
 * Append a parsed message as a new row in Google Sheets.
 * Maps values to columns by header name — order-independent.
 *
 * @param {object} parsed - Output from parseMessage()
 * @returns {object} - Google Sheets API response
 */
export async function appendToSheet(parsed) {
  const sheets = await getSheetsClient();
  const spreadsheetId = process.env.GOOGLE_SPREADSHEET_ID;
  const sheetName = process.env.GOOGLE_SHEET_NAME || "Sheet1";

  // Get actual headers from the sheet
  const headers = await getSheetHeaders();

  if (headers.length === 0) {
    throw new Error(
      "Sheet has no headers. Please add headers to row 1 first."
    );
  }

  // Build row by matching parsed keys to actual sheet headers
  const row = headers.map((header) => {
    // Direct match first
    if (parsed[header] !== undefined) return parsed[header];

    // Case-insensitive match fallback
    const lowerHeader = header.toLowerCase();
    const matchedKey = Object.keys(parsed).find(
      (k) => k.toLowerCase() === lowerHeader
    );
    return matchedKey ? parsed[matchedKey] : "";
  });

  const response = await sheets.spreadsheets.values.append({
    spreadsheetId,
    range: `${sheetName}!A:A`,
    valueInputOption: "USER_ENTERED",
    insertDataOption: "INSERT_ROWS",
    requestBody: {
      values: [row],
    },
  });

  return response.data;
}

/**
 * Ensure the sheet has the correct headers.
 * If row 1 is empty, writes SHEET_COLUMNS as headers.
 * Useful for initial setup.
 */
export async function ensureHeaders() {
  const sheets = await getSheetsClient();
  const spreadsheetId = process.env.GOOGLE_SPREADSHEET_ID;
  const sheetName = process.env.GOOGLE_SHEET_NAME || "Sheet1";

  const headers = await getSheetHeaders(true);

  if (headers.length === 0) {
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `${sheetName}!A1`,
      valueInputOption: "USER_ENTERED",
      requestBody: {
        values: [SHEET_COLUMNS],
      },
    });
    console.log("✅ Sheet headers initialized.");
    cachedHeaders = SHEET_COLUMNS;
  } else {
    console.log(`✅ Sheet headers found: ${headers.length} columns.`);
  }
}
