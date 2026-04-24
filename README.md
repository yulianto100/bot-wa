# WhatsApp → Google Sheets Bot

Automatically parses structured WhatsApp messages and inserts them into Google Sheets — zero manual work.

---

## 📁 Project Structure

```
whatsapp-bot/
├── index.js                  # Entry point
├── src/
│   ├── whatsapp.js           # Baileys WhatsApp client
│   ├── parser.js             # Message parsing logic
│   └── sheets.js             # Google Sheets API integration
├── auth_info_baileys/        # Auto-created: WhatsApp session (gitignore this)
├── test-parser.js            # Parser unit tests (no WA/Sheets needed)
├── .env.example              # Environment variable template
├── .env                      # Your config (never commit this)
└── package.json
```

---

## ⚙️ Setup

### 1. Install Dependencies

```bash
node -v   # Must be >= 18
npm install
```

### 2. Google Cloud Setup

#### A. Create a Service Account
1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project (or use existing)
3. Go to **APIs & Services → Library**
4. Enable **Google Sheets API**
5. Go to **APIs & Services → Credentials**
6. Click **Create Credentials → Service Account**
7. Fill in name, click **Create and Continue**, skip roles, click **Done**
8. Click the service account → **Keys** tab → **Add Key → Create new key → JSON**
9. Download the JSON file

#### B. Share Your Google Sheet
1. Open your Google Sheet
2. Click **Share**
3. Paste the `client_email` from your JSON key
4. Give **Editor** access
5. Click **Done**

#### C. Get Your Spreadsheet ID
From the URL: `https://docs.google.com/spreadsheets/d/**SPREADSHEET_ID**/edit`

---

### 3. Configure Environment

```bash
cp .env.example .env
```

Edit `.env` with values from your downloaded JSON key:

```env
GOOGLE_PROJECT_ID=your-project-id
GOOGLE_PRIVATE_KEY_ID=abc123...
GOOGLE_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----\nMIIE...\n-----END RSA PRIVATE KEY-----\n"
GOOGLE_CLIENT_EMAIL=bot@your-project.iam.gserviceaccount.com
GOOGLE_CLIENT_ID=123456789
GOOGLE_SPREADSHEET_ID=1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms
GOOGLE_SHEET_NAME=Sheet1
SEND_REPLY=true
```

> **Tip:** Copy the `private_key` field from the JSON exactly as-is — the `\n` characters must stay as `\n` (not real newlines).

---

### 4. Set Up Google Sheet Headers

Option A — **Auto setup**: The bot writes headers automatically on first run if row 1 is empty.

Option B — **Manual setup**: Add these headers to row 1 of your sheet (exact spelling matters):

| A | B | C | D | E | ... |
|---|---|---|---|---|-----|
| PR Number | Vendor | Roll Out | Total HP | FO CORE TYPE SM G.652.D-ADSS 24 CORES | ... |

Full column list: see `SHEET_COLUMNS` in `src/parser.js`.

---

## 🚀 Running the Bot

### Test the Parser First (no WA/Sheets needed)

```bash
node test-parser.js
```

### Start the Bot

```bash
npm start
```

1. A **QR code** appears in the terminal
2. Open WhatsApp on your phone
3. Go to **Settings → Linked Devices → Link a Device**
4. Scan the QR code
5. Bot is now live ✅

Session is saved in `auth_info_baileys/` — you won't need to scan again unless you log out.

---

## 📨 Expected Message Format

```
PR Number : 4000102040 Vendor : FIBERHOME
Roll Out - Cluster JAYAMUKTI RW 01 BEKASI Total HP : 611 HP
Exclude Material:
FO CORE TYPE SM G.652.D-ADSS 24 CORES : 1954m
48 CORES CAPACITY POLE FDT : 2 unit
POLE / TIANG UDARA 7 METER 4" : 13 set
STEEL PIPE 3" (7 METER ) : 100 set
Link Attachment : https://drive.google.com/xxxx
```

The parser handles:
- Extra spaces / inconsistent spacing
- Missing fields (left as empty in sheet)
- Unknown material lines (ignored safely)
- Line breaks or all on one line

---

## 🔒 Security & Filtering

To only accept messages from a specific number or group, set in `.env`:

```env
# Accept only from this number
ALLOWED_JID=628123456789@s.whatsapp.net

# Or accept from a specific group
ALLOWED_JID=120363012345678901@g.us
ALLOW_GROUPS=true
```

Leave `ALLOWED_JID` empty to accept from all contacts.

---

## 📊 Output

Each valid PR message creates a new row in Google Sheets with values mapped to the correct columns. Missing materials are left blank.

**Example output row:**

| PR Number | Vendor | Roll Out | Total HP | FO 24C | FO 48C | 48C FDT | POLE 7M 4" | STEEL 3" | Link |
|-----------|--------|----------|----------|--------|--------|---------|-----------|---------|------|
| 4000102040 | FIBERHOME | Cluster JAYAMUKTI RW 01 BEKASI | 611 | 1954m | | 2 unit | 13 set | 100 set | https://... |

---

## 🛠️ Troubleshooting

| Problem | Solution |
|---------|----------|
| QR code not appearing | Delete `auth_info_baileys/` and restart |
| "Missing headers" error | Run the bot once — it auto-creates headers |
| Sheets not updating | Verify `client_email` has Editor access to the sheet |
| `private_key` error | Ensure `\n` in the key are literal backslash-n in `.env` |
| Bot disconnects | It auto-reconnects up to 5 times with backoff |

---

## 🐳 Running with PM2 (Production)

```bash
npm install -g pm2
pm2 start index.js --name whatsapp-bot
pm2 save
pm2 startup   # Auto-start on reboot
pm2 logs whatsapp-bot
```

---

## 📝 .gitignore

```
.env
auth_info_baileys/
node_modules/
```
