# Bugaj Drop

A simple local-network file sharing app. The **host** runs it on their computer
and publishes files for everyone on the network; other people (**users**) can
download the host's files and send one file back to the host (with their name
and class). It runs from a single port: **2137**.

- **Stack:** React + Vite (frontend) · Node.js + Express (server) · files stored
  on local disk — no database or cloud needed.
- **No login/password.** The host is whoever opens `http://localhost:2137` **on
  the machine running the server**. Everyone else connecting over the local
  network is a guest/user.

> ⚠️ Keep it on your home/local network only. Do **not** port-forward it to the
> internet — there is intentionally no account system.

---

## What you need

- A computer that stays on while people use it (the **host** machine)
- [Node.js](https://nodejs.org/) **20 or newer** (check: `node -v`)
- Internet access once, to install packages (`npm run setup`)
- Optional: [VS Code](https://code.visualstudio.com/) to open/edit the folder,
  and Git if you clone instead of downloading a ZIP

## Quick start (host)

### 1. Get the app

Pick one:

- **Download ZIP:** on GitHub click **Code → Download ZIP**, then unzip it
  wherever you like (e.g. Desktop).
- **Clone with Git:**
  ```bash
  git clone https://github.com/YOUR_USERNAME/BugajDrop.git
  cd BugajDrop
  ```

### 2. Install dependencies (once)
```bash
npm run setup
```

### 3. Build and start
```bash
npm run build
npm start
```
The terminal prints two addresses — something like:
```
File Portal running:
  On this machine:  http://localhost:2137
  On your network:  http://192.168.3.96:2137
```

### 4. Open it
- **On the host computer:** open <http://localhost:2137> — you are now in
  **Host mode** (top-right badge). Upload host files, see user uploads,
  download/delete anything.
- **On other devices** (phones, laptops on the same Wi-Fi/LAN): open the
  `http://<host-IP>:2137` address printed above. Those devices are in
  **Guest mode**.

> Don't know the host's IP later? macOS: `ipconfig getifaddr en0` ·
> Windows: `ipconfig` (IPv4 Address) · Linux: `hostname -I`.
> If Windows asks about the firewall, allow Node.js on **Private** networks.

### 5. Stop / restart later
Stop with `Ctrl+C` in the terminal. To start again you do **not** need to
reinstall or rebuild (unless the code changed):
```bash
npm start
```

---

## How it works

### Classes
Every file belongs to one fixed class: **1TP, 2TP, 3TP, 4TP, 5TP**.
Both upload forms pick a class from a dropdown, and both file lists can be
filtered by class (and text-searched).

### As the host (on the server computer, via `localhost`)
- **Host files tab:** upload as many files as you want — each needs a file +
  a class, plus an optional short note. Anyone on the network can download them.
- **User uploads tab:** everything users sent you, in a storage container.
  Each card's title is the sender's name; the file name + class are shown as a
  small statistic line. You can download and delete any of them.
- **Delete all visible:** after filtering by class/search, this button deletes
  exactly the files currently shown (e.g. pick `5TP` → deletes only 5TP files).
- The lists **auto-refresh every 3 seconds**, so new user uploads appear
  without reloading. No need to refresh manually.

### As a user / guest (other devices, via the LAN address)
- **Host files tab:** browse and download the host's files. Use the class
  dropdown / search at the top of the container to find a class's files.
- **My files tab:** send a file to the host — just the file, your **name**,
  and your **class**. A device can have **one file sent at a time**
  (identified by its IP address): sending another file **replaces** the
  previous one. Only the host can download what you send; other users can't
  see it (you only ever see your own sent file here).
- Guests cannot delete anything.

---

## Configuration (optional)

Copy the example env file and edit it:
```bash
cp .env.example server/.env
```
| Variable      | Default | Meaning                       |
|---------------|---------|--------------------------------|
| `PORT`        | `2137`  | Port the server listens on    |
| `MAX_FILE_MB` | `200`   | Max upload size per file (MB) |

Restart the server after changing `.env`. (Real environment variables set in
your shell take precedence over the file.) If `2137` is taken on your machine,
set e.g. `PORT=8080` — then use `http://localhost:8080` instead.

## Updating

- **If you cloned with Git:**
  ```bash
  git pull
  npm run build
  npm start
  ```
- **If you downloaded a ZIP:** download the new version, unzip it, and copy
  your old `data/` folder (uploads + `files.json`) into the new folder so
  your files survive — then `npm run setup && npm run build && npm start`.

Your data always lives in `data/` (`data/uploads/host/`,
`data/uploads/user/`, `data/files.json`). Back that folder up to keep your files.

## Development mode (optional)
For changing the code with hot reload (frontend on :5173, API on :2137):
```bash
npm run dev
```
> In dev mode the Vite proxy makes every request look like localhost, so
> guest/host behaviour (and per-IP “My files”) is not realistic — test
> permissions in production mode (`npm run build && npm start`) instead.

## Troubleshooting

- **Page doesn't load on another device:** same Wi-Fi/LAN? Did you allow Node
  through the firewall (Private network)? Is the server terminal still running?
- **You're in Guest mode on the host computer:** you must open
  `http://localhost:2137` **on the machine running the server** — host mode
  only exists there; the LAN address is always guest mode.
- **“Port already in use”:** something else uses 2137 — set `PORT=8080` in
  `server/.env` and restart.
- **Upload rejected as too large:** the limit is `MAX_FILE_MB` (default 200).
- **Changes to the code don't show:** hard-refresh the browser (Cmd/Ctrl+Shift+R),
  and re-run `npm run build` before `npm start`.

## Project structure
```
client/   React frontend (src/App.tsx, components/)
server/   Express API (src/index.js, routes/, host detection, env loader)
data/     Uploaded files + files.json metadata (created at runtime)
```
