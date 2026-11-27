# Photobooth SK Inanam II 2026

Do Part 1, then Part 2, then Part 3, then the final check. Use a computer if you can.

---

## Part 1: Google Drive (where all photos go)

1. Open **drive.google.com**. Make a folder, for example `Gambar Photobooth`.
2. Open the folder. Copy the web address at the top of your browser. This is your **folder link**.
3. Open **script.google.com** (same Google account). Click **New project**.
4. You will see a box with a few lines of code. Delete all of it.
5. Open the file **Code.gs** from this package (Notepad is fine). Select all, copy, and paste it into the empty box.
6. Find `TAMPAL_PAUTAN_FOLDER_DI_SINI`. Replace only those words with your folder link. **Keep the two `'` marks.**
7. Click the **Save** icon (floppy disk).
8. At the top, choose **ujiFolder** in the drop-down list, then click **Run**.
9. Google asks for permission:
   - Click **Review permissions** and choose your account.
   - If you see "Google hasn't verified this app", click **Advanced**, then **Go to … (unsafe)**. This is your own script.
   - Click **Allow** (tick all boxes if there are any).
10. At the bottom you should see **BERJAYA** and your folder name.
11. Click **Deploy** (top right), then **New deployment**.
12. Click the gear icon, then choose **Web app**.
13. Set **Execute as: Me** and **Who has access: Anyone**.
14. Click **Deploy**. Copy the **Web app URL**. It ends with `/exec`.
15. Test: paste that link into a private/incognito window. You should see the words *"Penerima gambar photobooth sedang berfungsi."*

**If "Anyone" is missing,** your account (often a school or work account) does not allow it. Use a personal Gmail account and repeat Part 1.

**If you change the code later:** Deploy → Manage deployments → pencil icon → Version: **New version** → Deploy. The link stays the same.

---

## Part 2: GitHub Pages (puts the app online, free)

1. Unzip `photobooth.zip` on your computer.
2. Open **github.com** and sign up or sign in.
3. Click **+** (top right), then **New repository**.
4. Repository name: `photobooth`. Choose **Public**. Click **Create repository**.
5. Click the link **uploading an existing file**.
6. Open the unzipped folder. Select **all the files inside it** (not the folder itself) and drag them into the GitHub page.
7. Wait until all files are listed, then click **Commit changes**.
8. Add your Google link:
   - Click the file **config.js**, then the **pencil** icon.
   - Replace `TAMPAL_PAUTAN_EXEC_DI_SINI` with your `/exec` link. **Keep the two `"` marks.**
   - Click **Commit changes** (twice if asked).
9. Click **Settings** (of the repository), then **Pages** on the left.
10. Under **Source** choose **Deploy from a branch**. Branch: **main**, folder: **/ (root)**. Click **Save**.
11. Wait a few minutes and refresh. Your app link appears, like:
    `https://YOUR-NAME.github.io/photobooth/`

Give this link to your guests (you can turn it into a QR code poster).

---

## Part 3: Putting it on phones and computers

Open the link **with internet** the first time.

**iPhone**
1. Open the link in **Safari**. (If it opened inside WhatsApp or Facebook, choose "Open in Safari".)
2. Tap the **Share** button (square with an arrow).
3. Tap **Add to Home Screen**, then **Add**.
4. Open the new **Photobooth** icon once while you still have internet.

**Android**
1. Open the link in **Chrome**.
2. Tap **Pasang Aplikasi**. If nothing pops up, tap **⋮** → **Install app** or **Add to Home screen**.

**Windows**
1. Open the link in **Chrome** or **Edge**.
2. Click **Pasang Aplikasi**, or the install icon in the address bar.

When the first screen shows **✓ Sedia digunakan tanpa internet**, the app also works offline.
The first time you use the camera, tap **Allow** (*Benarkan*).

---

## Final check (do this before the event)

- [ ] Take one photo on an iPhone and one on an Android phone.
- [ ] Both photos appear in your Drive folder.
- [ ] Try all 4 frames (Ungu/Biru, Potret/Landskap). For Landskap, turn the phone sideways.
- [ ] iPhone: **Simpan ke Foto** → **Save Image** puts the photo in Photos.
- [ ] Turn on flight mode, take a photo, turn flight mode off, keep the app open. The photo should arrive in Drive.

---

## Good to know

- Without internet, photos wait **inside that phone**. They are sent only when the app is **open** and has internet again. Do not clear the browser data before then.
- Front camera photos are saved like a mirror (same as the preview), so words on clothes appear backwards. Use **Tukar Kamera** (back camera) for normal words.
- The upload link can be seen by anyone who looks at your public files, so someone could send unwanted pictures to the folder. After the event, turn it off: script.google.com → Deploy → Manage deployments → **Archive**.
- Photos show people's faces. Keep the Drive folder private (do not share it publicly).

## If something is wrong

| What you see | What to do |
|---|---|
| *Muat naik belum disediakan* | The `/exec` link is not in `config.js` (Part 2, step 8). |
| *Menunggu untuk dihantar* stays | Check Part 1: step 6 (folder link) and step 13 (Anyone). |
| *Kamera tidak dibenarkan* | Allow the camera in the phone's browser settings, then tap **Cuba Lagi**. |
| Old version still shows | Close the app fully and open it again with internet. |

## What each file is

| File | Purpose |
|---|---|
| `index.html`, `style.css`, `app.js` | The screens, colours and camera |
| `upload.js` | Sends photos to Drive and keeps them while offline |
| `config.js` | **You edit this:** your `/exec` link |
| `Code.gs` | **You copy this** into Google Apps Script |
| `bingkai_*.webp` | The 4 frames |
| `sw.js`, `manifest.webmanifest`, icons | Makes it installable and work offline |
| `cinzel.woff2`, `OFL.txt` | Title font and its free licence |
