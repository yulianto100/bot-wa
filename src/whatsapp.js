/**
 * whatsapp.js
 * Manages the WhatsApp connection using Baileys.
 * Listens for incoming messages and routes them to the parser + sheets.
 */

import {
  makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  isJidBroadcast,
  isJidGroup,
} from "@whiskeysockets/baileys";
import { Boom } from "@hapi/boom";
import pino from "pino";
import qrcode from "qrcode-terminal";
import { parseMessage } from "./parser.js";
import { appendToSheet, ensureHeaders } from "./sheets.js";

// Suppress verbose Baileys logs — set to "debug" for troubleshooting
const logger = pino({ level: "silent" });

const AUTH_DIR = "./auth_info_baileys";

// Track reconnect attempts to avoid infinite loops
let reconnectAttempts = 0;
const MAX_RECONNECT_ATTEMPTS = 5;

/**
 * Handle an incoming text message.
 * Parses it and appends to Google Sheets if valid.
 *
 * @param {string} text - Raw message text
 * @param {string} from - Sender JID (phone number or group)
 * @param {object} sock - Baileys socket instance (for sending replies)
 */
async function handleMessage(text, from, sock) {
  console.log(`\n📩 Message received from ${from}`);
  console.log("─".repeat(50));
  console.log(text);
  console.log("─".repeat(50));

  const parsed = parseMessage(text);

  if (!parsed) {
    console.log("⚠️  Message is not a valid PR format — skipping.");
    return;
  }

  console.log("✅ Parsed successfully:");
  console.log(JSON.stringify(parsed, null, 2));

  try {
    const result = await appendToSheet(parsed);
    console.log(
      `📊 Appended to Google Sheets: row ${result.updates?.updatedRange ?? "unknown"}`
    );

    // Optional: send confirmation reply
    if (process.env.SEND_REPLY === "true") {
      const prNumber = parsed["PR Number"] ?? "Unknown";
      await sock.sendMessage(from, {
        text: `✅ PR *${prNumber}* berhasil disimpan ke Google Sheets.`,
      });
    }
  } catch (err) {
    console.error("❌ Failed to append to Google Sheets:", err.message);

    if (process.env.SEND_REPLY === "true") {
      await sock.sendMessage(from, {
        text: `⚠️ Gagal menyimpan PR ke Google Sheets: ${err.message}`,
      });
    }
  }
}

/**
 * Create and configure a Baileys WhatsApp socket.
 * Handles QR code display, reconnection, and message events.
 */
async function connectToWhatsApp() {
  const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
  const { version } = await fetchLatestBaileysVersion();

  console.log(`🔌 Connecting with Baileys v${version.join(".")}`);

  const sock = makeWASocket({
    version,
    logger,
    auth: state,
    printQRInTerminal: false, // We handle QR manually
    browser: ["PR Bot", "Chrome", "1.0.0"],
    syncFullHistory: false,
    getMessage: async () => undefined, // Minimal message store
  });

  // ── Auth state ────────────────────────────────────────────────
  sock.ev.on("creds.update", saveCreds);

  // ── Connection updates ────────────────────────────────────────
  sock.ev.on("connection.update", async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      console.log("\n📱 Scan this QR code with WhatsApp:\n");
      qrcode.generate(qr, { small: true });
      console.log("\n⏳ Waiting for scan...\n");
    }

    if (connection === "open") {
      reconnectAttempts = 0;
      console.log("✅ WhatsApp connected successfully!\n");

      // Ensure Google Sheet headers exist on first connect
      try {
        await ensureHeaders();
      } catch (err) {
        console.error(
          "⚠️  Could not verify sheet headers:",
          err.message
        );
      }
    }

    if (connection === "close") {
      const statusCode =
        lastDisconnect?.error instanceof Boom
          ? lastDisconnect.error.output.statusCode
          : 0;

      const shouldReconnect =
        statusCode !== DisconnectReason.loggedOut;

      console.log(
        `❌ Connection closed. Status: ${statusCode}. Reconnect: ${shouldReconnect}`
      );

      if (shouldReconnect) {
        if (reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
          console.error(
            "🚫 Max reconnect attempts reached. Exiting."
          );
          process.exit(1);
        }
        reconnectAttempts++;
        const delay = Math.min(2000 * reconnectAttempts, 30000);
        console.log(
          `🔄 Reconnecting in ${delay / 1000}s... (attempt ${reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS})`
        );
        setTimeout(connectToWhatsApp, delay);
      } else {
        console.log("🚪 Logged out. Delete auth_info_baileys/ to re-login.");
        process.exit(0);
      }
    }
  });

  // ── Incoming messages ─────────────────────────────────────────
  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    // Only process new messages, not historical ones
    if (type !== "notify") return;

    for (const msg of messages) {
      try {
        // Skip: own messages, status broadcasts, empty messages
        if (msg.key.fromMe) continue;
        if (isJidBroadcast(msg.key.remoteJid ?? "")) continue;
        if (!msg.message) continue;

        const from = msg.key.remoteJid;

        // Filter by allowed group/number if configured
        const allowedJid = process.env.ALLOWED_JID;
        if (allowedJid && from !== allowedJid) {
          // Allow if it's a group and group filtering is on
          if (!process.env.ALLOW_GROUPS || !isJidGroup(from)) {
            continue;
          }
        }

        // Extract text from various message types
        const text =
          msg.message.conversation ||
          msg.message.extendedTextMessage?.text ||
          msg.message.imageMessage?.caption ||
          msg.message.documentMessage?.caption ||
          "";

        if (!text.trim()) continue;

        await handleMessage(text.trim(), from, sock);
      } catch (err) {
        console.error("❌ Error processing message:", err.message);
      }
    }
  });

  return sock;
}

export { connectToWhatsApp };
