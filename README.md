# Personal Email Sender — Setup Guide

This guide assumes you've never used a terminal or written code before.
Follow every step in order. It takes about 15–20 minutes the first time.

---

## Before you start: about your credential file

The `client_secret_...json` file you have contains a secret key. **Never
paste its contents into a chat, upload it publicly, or commit it to
GitHub.** You'll only ever type two values from it into a private file on
your own computer (`.env`), which this guide walks through below.

If this file has ever been shared anywhere outside your own computer,
generate a new one before going further:
1. Go to [console.cloud.google.com](https://console.cloud.google.com)
2. **APIs & Services → Credentials**
3. Click your OAuth client → **Reset Secret**
4. Download the new JSON file and use that one instead.

---

## Step 1 — Install Node.js

This app runs on Node.js, the software that lets JavaScript run outside a
browser.

1. Go to [nodejs.org](https://nodejs.org)
2. Download the **LTS** version (the button that just says "LTS", not
   "Current") for your operating system.
3. Open the downloaded file and click through the installer with the
   default options.
4. Confirm it worked: open a terminal —
   - **Mac**: press `Cmd + Space`, type `Terminal`, press Enter.
   - **Windows**: press the Start key, type `PowerShell`, press Enter.
   - Type `node -v` and press Enter. You should see something like `v20.11.0`.
     If you see an error, restart your computer and try again.

---

## Step 2 — Get the project onto your computer

1. Unzip the project file you downloaded (double-click it on Mac; right-click
   → "Extract All" on Windows). You'll get a folder called
   `personal-email-sender`.
2. Move that folder somewhere easy to find, like your Desktop.
3. In your terminal, navigate into it. Type `cd ` (with a space after),
   then drag the folder from Finder/File Explorer into the terminal window
   — it will paste the full path automatically — then press Enter.
   It should look something like:
   ```
   cd /Users/yourname/Desktop/personal-email-sender
   ```

---

## Step 3 — Install the project's dependencies

Still in the terminal, inside that folder, type:

```
npm install
```

Press Enter and wait — you'll see a lot of text scroll by. That's normal.
It's done when you see your terminal prompt again (usually 30–60 seconds).

---

## Step 4 — Set up your Google Cloud project

You need to do this once so Google allows this app to send email through
your account.

1. Go to [console.cloud.google.com](https://console.cloud.google.com) and
   make sure you're in the project shown in your credentials file
   (`personal-email-sender-...` — the name is visible at the top of the page).
2. In the search bar at the top, type **Gmail API** and open it.
   Click the blue **Enable** button (skip this if it already says "Manage").
3. In the left sidebar, go to **APIs & Services → OAuth consent screen**.
   - If asked, choose **External**, fill in an app name (anything, e.g.
     "My Email Sender") and your email in the required fields, then save.
   - Under **Test users**, click **Add users** and enter the Gmail address
     you'll send from (e.g. `contact.subhanlinkbuilder@gmail.com`). Save.
4. In the left sidebar, go to **APIs & Services → Credentials**.
   Click on your existing OAuth client (the one matching your JSON file).
   Under **Authorized redirect URIs**, click **Add URI** and enter exactly:
   ```
   http://localhost:3000/oauth2callback
   ```
   Click **Save** at the bottom of the page.

---

## Step 5 — Fill in your `.env` file

1. In the `personal-email-sender` folder, find the file named
   `.env.example`. Make a copy of it and rename the copy to exactly `.env`
   (no `.example`, and note it starts with a dot — on Mac you may need to
   press `Cmd+Shift+.` in Finder to see files that start with a dot).
2. Open `.env` in any plain text editor (Notepad on Windows, TextEdit on
   Mac — but in TextEdit use **Format → Make Plain Text** first).
3. Open your `client_secret_...json` file too (any text editor can open
   it — it's just text).
4. Copy each value across:

   | In `.env`, set this... | ...to this value from the JSON file |
   |---|---|
   | `GOOGLE_CLIENT_ID` | the `client_id` value |
   | `GOOGLE_CLIENT_SECRET` | the `client_secret` value |

5. Leave `GOOGLE_REDIRECT_URI` exactly as `http://localhost:3000/oauth2callback`
   (must match Step 4 exactly).
6. Set `SESSION_SECRET` to any random string of your own choosing — for
   example, mash your keyboard for 20 characters. It's just used to
   secure your local session, not sent anywhere.
7. Save the file.

Your finished `.env` should look like this (with your own real values in
place of the client ID/secret):

```
GOOGLE_CLIENT_ID=1078623447316-xxxxxxxx.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-xxxxxxxxxxxxxxxxxxxx
GOOGLE_REDIRECT_URI=http://localhost:3000/oauth2callback
SESSION_SECRET=a8f9d8g7h6j5k4l3m2n1randomtext
PORT=3000
SEND_DELAY_MS=1500
MAX_RECIPIENTS_PER_SEND=450
```

---

## Step 6 — Run it

Back in the terminal (still inside the project folder), type:

```
npm start
```

You should see:

```
✓ Personal email sender running at http://localhost:3000
  Open that link in your browser to get started.
```

If instead you see a red `✗ Setup isn't finished yet` message, it tells
you exactly which value in `.env` still needs fixing — go back to Step 5.

---

## Step 7 — Connect and send

1. Open **http://localhost:3000** in your browser.
2. Click **Connect Gmail** in the top bar.
3. Sign in with the Gmail account you added as a test user in Step 4.
4. Google will show a warning screen saying "Google hasn't verified this
   app" — this is expected and normal for a personal tool only you use.
   Click **Continue** (you may need to click "Advanced" first to see it).
5. Approve the permission request. You'll land back on the dashboard,
   and the top bar will now show your connected Gmail address.
6. Paste your recipient list (one email per line), write a subject and
   message, and click **Send emails**.

You'll see a live status (sent/failed) for every address once it's done.

---

## Running it again later

You don't need to repeat Steps 1–5 next time. Just:
1. Open a terminal, `cd` into the project folder (Step 2.3).
2. Run `npm start`.
3. Open `http://localhost:3000`.

Your Gmail connection is remembered — you won't need to reconnect unless
you revoke access from your Google Account settings.

---

## If something goes wrong

| What you see | What it means |
|---|---|
| `✗ Setup isn't finished yet` | A value in `.env` is missing or still the placeholder — re-check Step 5 |
| `✗ Port 3000 is already in use` | Something else is using that port — close it, or change `PORT` in `.env` (and update the redirect URI to match, in both `.env` and Google Cloud) |
| "This app is blocked" on Google's sign-in screen | Your Gmail address wasn't added as a test user — redo Step 4 |
| `redirect_uri_mismatch` error | The URI in Google Cloud (Step 4) doesn't exactly match `GOOGLE_REDIRECT_URI` in `.env` — they must be character-for-character identical |
| Nothing happens when you run `npm start` after closing terminal | You need to run it again each time — it only stays running while the terminal window is open |

---

## What's actually in this project

```
personal-email-sender/
├── backend/
│   ├── server.js       # the web server — routes, sending logic, startup checks
│   └── gmailClient.js  # handles Google sign-in and the actual Gmail API calls
├── public/
│   └── index.html      # the page you see in your browser
├── package.json        # the list of dependencies npm install uses
├── .env.example        # template — copy this to .env and fill in your own values
└── .gitignore          # tells Git to never track your .env or saved login tokens
```

No file in this project contains your real credentials — those only ever
live in your local `.env` file and in `backend/.tokens.json` (created
automatically the first time you connect), neither of which should be
shared or uploaded anywhere.

## Built-in limits (on purpose)

- A short pause between each email (`SEND_DELAY_MS`) and a cap on how many
  addresses can be sent to in one run (`MAX_RECIPIENTS_PER_SEND`, default
  450) — both exist to keep you comfortably under Gmail's own sending
  limits so your account doesn't get flagged.
- This is built for sending to people who know you or expect to hear from
  you. Sending unsolicited bulk email risks your Gmail account being
  suspended and may violate anti-spam law depending on where your
  recipients live.
