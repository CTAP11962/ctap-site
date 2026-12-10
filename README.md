# The Interior Paradox: the CTAP website

This folder is a complete website for CTAP (chairs, hats, lenses, boxes, and now coats). This is **version 3**. Version 2 added the coats we wear. Version 3 is a tidy-up: American spelling throughout, and the Patchwork Coat taken out of the gallery. It has:

- **The Tool** (home page): Chair → Hat → Lens → Box → Map out, with self mode and clinician mode, print / save / email, and a "compare two time points" view for clinicians.
- **Coat Check** (new): a one-minute check for anyone. The coat you think you're wearing, the box under it, the coat you think others see, and how sure you are. It shows the gap, asks whether a phantom coat might be in play, and suggests one practice step.
- **Coats** (new): what a coat is, the four coats and the gaps between them, phantom coats, the eight-step practice, healthy and unhealthy coats, and a searchable gallery of 43 coats in 9 groups.
- **Four-coats exercise** (new, for clinicians): a structured exercise for a session or homework, with an optional "trusted person" turn on the same device, a printable summary, a downloadable summary and spreadsheet, and a chart of how the gaps change over repeated entries.
- **For Clinicians** (new): how to use the tool, the coat check, and the four-coats exercise with patients.
- **My saved data** (new, footer link): everything the site has saved in this browser, with delete, export, and a "clear everything" button.
- **Chair Guide**: every chair, its hats, lenses, box, and practice, the 17 chair practices, the 17 everyday chairs, and the glossary.
- **Resources**: documents (PDF, Word, and so on) and links that you add. Visitors can browse and download them.
- **Comments**: visitors can post, with optional tags (chairs, hats, lenses, box, a reaction, a 1 to 5 rating).
- **Live Insights**: charts of what people are saying that update by themselves the moment someone posts.
- **Admin** (link at the bottom of every page): add or remove documents and links, hide or delete comments, download everything as a spreadsheet.

You don't need to know how to code to run it. Follow the steps below in order.

---

## 1. What's in the folder

| Item | What it is | Do you need to touch it? |
|---|---|---|
| `README.md` | This guide. | No |
| `server.js` | The program that runs the site. | No |
| `content/ctap-content.json` | **All the chair, hat, lens, and box wording.** | Yes, when you want to change wording or add a chair (see step 6) |
| `content/ctap-coats.json` | **All the coat wording**: the 43 coats, the 9 groups, phantom coats, the eight steps. | Yes, when you want to change coat wording (see step 6) |
| `scripts/build-content.js` | Copies the wording into the pages so they also work by double-click. | Run it after editing wording (step 6) |
| `public/` | The pages, styles, pictures (your cover is `public/img/cover.jpg`). | Only to swap a picture |
| `seed/` | Two example documents loaded the first time the site starts. | No |
| `.env.example` | A sample settings file. You copy it to `.env`. | Yes, once (step 4) |
| `package.json`, `.npmrc` | The list of add-ons the site needs, and an npm setting. | No |
| `Dockerfile`, `render.yaml` | Instructions for hosting companies. | No |
| `screenshots/` | Pictures of the site, for reference. | No |
| `data/` | Appears after the first start. Holds the database (comments, resources) and uploaded files. **This is the part to back up.** | Back it up (step 8) |

## 2. Install Node.js (one time)

Node.js is the free engine that runs the site.

1. Go to **https://nodejs.org**.
2. Click the big button that says **LTS** (version 22 or newer).
3. Open the file you downloaded and click **Next** / **Continue** through the installer, keeping the default choices.
4. To check it worked, open a terminal (how to do that is in step 3) and type `node -v` then press Enter. You should see something like `v24.x.x`.

## 3. Run it on your own computer

1. **Unzip** `ctap-site-v3.zip` somewhere easy, like your Desktop. You get a folder called `ctap-site-v3`.
2. **Open a terminal in that folder.**
   - **Windows:** open the `ctap-site-v3` folder, click once in the address bar at the top (where the folder path is), type `cmd`, and press Enter. A black window opens, already in the right place.
   - **Mac:** open the **Terminal** app (search "Terminal" with Spotlight). Type `cd ` (with a space after it), drag the `ctap-site-v3` folder into the Terminal window, and press Enter.
3. **Install the add-ons** (one time, takes a minute). Type this and press Enter:
   ```
   npm install
   ```
   Yellow lines starting with `npm warn` are normal. Only red `npm error` lines mean something went wrong (see Troubleshooting at the end).
4. **Set your admin password** (step 4 below).
5. **Start the site.** Type this and press Enter:
   ```
   npm start
   ```
   You'll see `CTAP site is running. Open http://localhost:3000`.
6. Open your web browser and go to **http://localhost:3000**.
7. To stop the site, click the terminal window and press **Ctrl + C**. To start it again later, open a terminal in the folder (step 2) and type `npm start`.

The first time it starts, the site adds a few **example** documents, links, and comments so the pages and charts aren't empty. They are all labeled "Example". You can delete them all with one button on the Admin page.

### 3b. Or just double-click (no install)

Most of the site also works with nothing installed. Unzip the folder, open `public`, and double-click **`index.html`**. The Tool, Coat Check, Coats, the Four-coats exercise, the Chair Guide, For Clinicians, and My saved data all work this way. Resources, Comments, Live Insights, and Admin need the site to be running (step 3), and they say so if you open them by double-click.

## 4. Set the admin password

The Admin page stays switched off until you set a password.

1. In the `ctap-site-v3` folder, make a copy of the file `.env.example` and name the copy **`.env`** (just a dot and "env", nothing after it).
   - Windows tip: if you can't see the file, in File Explorer choose **View → Show → File name extensions** and **Hidden items**. Or in the terminal type `copy .env.example .env`
   - Mac tip: in the terminal type `cp .env.example .env`
2. Open `.env` with Notepad (Windows) or TextEdit (Mac).
3. Change the line `ADMIN_PASSWORD=change-me-to-something-long` to your own password, for example `ADMIN_PASSWORD=GreenMeansGo-RedMeansStop-110`. Use something long that you don't use anywhere else.
4. Save the file, then stop and restart the site (Ctrl + C, then `npm start`).

On the internet host, you type the password into the host's settings page instead (step 7).

## 5. Add documents and links

1. Go to the site and click **Admin** at the very bottom of any page (or go to `/admin`).
2. Type your password and click **Log in**.
3. Under **Add a resource**, choose **A document** or **A link to a web page**.
4. Give it a **Title** and, if you like, a **Description**.
5. For a document, click **Choose File** and pick it (PDF, Word, PowerPoint, Excel, text, EPUB, pictures, MP3, up to 25 MB). For a link, paste the full web address starting with `https://`.
6. Click **Add it**. It appears on the Resources page straight away.
7. In **Your resources** you can **Edit** a title or description, or **Delete** an item.

### Managing comments
On the same Admin page:
- **Hide** takes a comment off the public site but keeps it (and **Show** brings it back).
- **Delete** removes it for good.
- **Download CSV (Excel)** gives you every comment and its tags in a spreadsheet. **Download JSON** is the same data for researchers or programmers.
- **Remove all example data** clears the sample documents, links, and comments.

### Spam protection (already on)
- A hidden "leave this empty" box that only robots fill in. Their posts are quietly thrown away.
- Posts sent within a couple of seconds of opening the page are refused (people don't type that fast).
- Each visitor can post once every 15 seconds and at most 6 times in 10 minutes.
- Comments with more than two web links are refused.

## 6. Change the chair, hat, and lens wording

All the tool's wording lives in **`content/ctap-content.json`**. Open it with Notepad or TextEdit.

- Change any text between the quote marks. Keep the quote marks and commas where they are.
- To add a chair, copy a whole chair block (from `{ "id": ...` down to its matching `}`), paste it after another chair with a comma between them, and give it a new, unique, lowercase `id`. Hats and lenses inside it need unique ids too (for example `mychair-h1`, `mychair-l1`).
- `category` is `heavy`, `stacked`, or `helping`.
- Before saving, paste the whole file into **https://jsonlint.com** and click **Validate** to catch a missing comma.
- Coat wording lives in **`content/ctap-coats.json`** in the same way. Every coat needs a unique lowercase `id`, and its `cluster` must be one of the group ids at the top of the file.
- After saving either file, open a terminal in the folder and type `npm run build-content`. This updates the copies the pages use when opened by double-click. The running site uses the new wording straight away either way.
- When running on your computer, the site picks up the change within a few seconds. If the file has a mistake, the site keeps using the last good version and prints a message in the terminal.

## 7. Put it on the internet (recommended: Render)

Render runs the site for you and gives it a web address. You'll need about 30 minutes, a free GitHub account (where the files live), and a Render account. Because comments and uploads must be kept safe on a **persistent disk**, you need Render's **Starter** plan (about $7 a month, plus about $0.25 a month for the 1 GB disk; check render.com/pricing for current prices). The free plan has no disk and would lose comments every time it restarts.

### 7a. Put the files on GitHub
1. Go to **https://github.com** and create a free account.
2. Click the **+** at the top right, then **New repository**.
3. Name it `ctap-site`, choose **Private**, and click **Create repository**.
4. On the next page click the link **uploading an existing file**.
5. Open your `ctap-site-v3` folder on your computer, select everything **inside** it **except** the `node_modules` and `data` folders and the `.env` file (your password stays off the internet), and drag it all onto the GitHub page.
   - Mac tip: files starting with a dot (like `.gitignore`) are hidden. Press **Cmd + Shift + .** in Finder to show them. They're helpful but not required.
6. Wait for the upload to finish, then click **Commit changes**.

### 7b. Create the site on Render
1. Go to **https://render.com** and click **Get Started**. Sign up with **GitHub** (the easiest way).
2. In the Render dashboard click **New +** → **Blueprint**.
3. Connect your GitHub account if asked, then pick the `ctap-site` repository.
4. Render reads the `render.yaml` file and shows a web service called **ctap-site** with a **disk** called **ctap-data** mounted at `/var/data`. This disk is where comments, resources, and uploads are kept between restarts.
5. It asks for **ADMIN_PASSWORD**. Type your admin password.
6. Click **Apply** (or **Deploy Blueprint**). Add a payment card if asked (for the Starter plan).
7. Wait a few minutes until it says **Live**. Your address is shown at the top, like `https://ctap-site.onrender.com`. Open it.
8. Go to `/admin`, log in, and click **Remove all example data** when you're ready to go public.

If you'd rather click through it by hand without the blueprint: **New + → Web Service**, pick the repository, Runtime **Node**, Build Command `npm install --omit=dev`, Start Command `node server.js`, Instance type **Starter**. Under **Environment** add `ADMIN_PASSWORD` (your password) and `DATA_DIR` = `/var/data`. Under **Disks** click **Add Disk**, name `ctap-data`, mount path `/var/data`, size 1 GB. Then **Create Web Service**.

### 7c. Your own web address (optional)
In Render, open the service → **Settings** → **Custom Domains** → **Add Custom Domain**, and follow the instructions it shows for your domain company.

### 7d. Updating the site later
**Already running an earlier version?** Upload everything inside `ctap-site-v3` (again leaving out `node_modules`, `data`, and `.env`) over the old files in your GitHub repository and commit. Render redeploys, and your comments and documents stay on the disk.

Change files on GitHub (open the file → pencil icon → edit → **Commit changes**, or upload new versions). Render notices and redeploys by itself within a few minutes. Your comments and uploads stay safe on the disk.

### Other hosts
- **Railway** (railway.app): New Project → Deploy from GitHub repo. Add a **Volume** mounted at `/var/data`, and add the variables `ADMIN_PASSWORD` and `DATA_DIR=/var/data`.
- **Any Docker host**: `docker build -t ctap-site .` then `docker run -p 3000:3000 -e ADMIN_PASSWORD=yourpassword -v ctap-data:/var/data ctap-site`

## 8. Back up your comments and documents

Everything people add lives in the `data` folder (on Render: the disk at `/var/data`):
- `ctap.db` is the database (comments, the list of resources).
- `uploads/` holds the uploaded documents.

**Easy backup (works anywhere):** log in to Admin and click:
1. **Download database backup**: a full copy of the database. Keep it somewhere safe (a USB stick, Google Drive).
2. **Download CSV (Excel)**: a readable copy of every comment.
3. Keep your own copies of the documents you uploaded.

Do this once a month, or before any big change.

**On Render:** Render also takes an automatic snapshot of the disk every 24 hours and keeps each one for 7 days. You can restore one from the service's **Disk** page. Restoring wipes anything added after that snapshot, so treat it as a last resort and rely on your own Admin backups first.

**On your computer:** stop the site and copy the whole `data` folder somewhere safe.

**To restore a database backup:** stop the site, put the backup file in the `data` folder, rename it to `ctap.db` (replace the old one, and delete any `ctap.db-wal` and `ctap.db-shm` files next to it), and start the site again.

## 9. Good to know

- **Privacy:** the tool, the coat check, and the four-coats exercise run in the visitor's own browser. They make no network calls and use no analytics. Saved sessions, coat checks, and four-coats entries live only in that browser (its local storage), and **My saved data** (footer) lets anyone see, export, or clear all of it. Clearing the browser's site data also removes it.
- **Tool privacy detail:** the tool runs in the visitor's own browser. Their chair, hat, and lens picks are saved only in that browser so they can come back. Custom hats and lenses they type are kept only until they close the tab. Nothing is sent to the server unless they post a comment. Saved clinician sessions also stay in that one browser; ask clinicians not to type full patient names.
- **The disclaimer and crisis numbers** show on the home page and in the footer of every page. Every page also carries the note that CTAP is a proposed framework that hasn't been tested in research yet, and isn't a substitute for professional care. The wording is in `public/index.html` (search for "Please read").
- **Settings** you can put in `.env` or on the host: `ADMIN_PASSWORD`, `PORT`, `DATA_DIR`, `MAX_UPLOAD_MB` (default 25), `SEED_EXAMPLES` (`false` to skip example data on a brand-new site).
- **Health check:** `/api/health` answers `{"ok":true}` when the site is up.

## Troubleshooting

- **`npm` is not recognized**: Node.js isn't installed, or the terminal was open before you installed it. Close the terminal, open a new one, and try again.
- **`npm install` fails mentioning "better-sqlite3" or "node-gyp"**: delete the `node_modules` folder and any file called `package-lock.json` in the `ctap-site-v3` folder, then run `npm install` again. If it still fails, your Node.js is too old: install the **LTS** version (22 or newer) from nodejs.org.
- **"Port 3000 is already in use"**: another copy is running. Close the other terminal, or change `PORT=3001` in `.env`.
- **Admin says "switched off"**: `ADMIN_PASSWORD` isn't set. Check step 4 (the file must be called exactly `.env`), then restart.
- **The charts don't move on the live site**: refresh the page once. If the host uses an extra proxy that buffers, the page will reconnect by itself every few seconds.
