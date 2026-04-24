/**
 * index.js
 * Entry point — loads env, validates config, starts WhatsApp bot.
 */

import "dotenv/config";
import { connectToWhatsApp } from "./src/whatsapp.js";

// ── Validate required environment variables ───────────────────────
const REQUIRED_ENV = [
  "GOOGLE_PROJECT_ID",
  "GOOGLE_PRIVATE_KEY",
  "GOOGLE_CLIENT_EMAIL",
  "GOOGLE_SPREADSHEET_ID",
];

const missing = REQUIRED_ENV.filter((key) => !process.env[key]);
if (missing.length > 0) {
  console.error(
    `❌ Missing required environment variables:\n  ${missing.join("\n  ")}\n`
  );
  console.error("Copy .env.example to .env and fill in the values.");
  process.exit(1);
}

// ── Startup ────────────────────────────────────────────────────────
console.log("╔══════════════════════════════════════╗");
console.log("║     WhatsApp → Google Sheets Bot     ║");
console.log("╚══════════════════════════════════════╝\n");

// ── Graceful shutdown ──────────────────────────────────────────────
process.on("SIGINT", () => {
  console.log("\n👋 Shutting down gracefully...");
  process.exit(0);
});

process.on("uncaughtException", (err) => {
  console.error("💥 Uncaught Exception:", err.message);
  console.error(err.stack);
  // Don't exit — let the bot keep running
});

process.on("unhandledRejection", (reason) => {
  console.error("💥 Unhandled Rejection:", reason);
  // Don't exit — Baileys sometimes throws unhandled rejections
});

// ── Start ────────────────────────────────────────────────────────────
connectToWhatsApp().catch((err) => {
  console.error("❌ Fatal error starting bot:", err.message);
  process.exit(1);
});
