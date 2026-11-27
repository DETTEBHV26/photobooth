/**
 * Penerima gambar Photobooth SK Inanam II.
 * Salin SEMUA kod ini ke dalam script.google.com.
 *
 * 1. Tampal pautan folder Google Drive anda di antara tanda petik di bawah.
 */
const PAUTAN_FOLDER = 'TAMPAL_PAUTAN_FOLDER_DI_SINI';

const SAIZ_MAKS = 10 * 1024 * 1024; // 10 MB
const CORAK_NAMA = /^SKTemai2026_(ungu|biru)_(potret|landskap)_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}\.jpg$/;

/** 2. Jalankan fungsi ini sekali (butang "Run") untuk beri kebenaran dan semak folder. */
function ujiFolder() {
  const folder = dapatkanFolder_();
  // baris di bawah memastikan kebenaran untuk MENULIS fail turut diminta
  folder.createFile(Utilities.newBlob('ujian', 'text/plain', 'ujian-photobooth.txt')).setTrashed(true);
  Logger.log('BERJAYA. Gambar akan disimpan dalam folder: ' + folder.getName());
}

function dapatkanFolder_() {
  const padan = PAUTAN_FOLDER.match(/[-\w]{20,}/);
  if (!padan) throw new Error('Pautan folder belum betul. Tampal pautan penuh folder Google Drive anda.');
  return DriveApp.getFolderById(padan[0]);
}

/** Membuka pautan /exec dalam pelayar akan memaparkan mesej ini. */
function doGet() {
  return jawab_({ ok: true, message: 'Penerima gambar photobooth sedang berfungsi.' });
}

/** Aplikasi photobooth menghantar gambar ke sini. Hanya fail JPEG diterima. */
function doPost(e) {
  try {
    const isi = JSON.parse(e.postData.contents);
    const nama = String(isi.name || '');
    const id = String(isi.id || '').slice(0, 60);

    if (isi.type !== 'image/jpeg') return jawab_({ ok: false, error: 'Hanya JPEG diterima' });
    if (!CORAK_NAMA.test(nama)) return jawab_({ ok: false, error: 'Nama fail tidak sah' });
    if (String(isi.data || '').length > SAIZ_MAKS * 1.4) return jawab_({ ok: false, error: 'Fail terlalu besar' });

    const bait = Utilities.base64Decode(isi.data);
    const jpeg = bait.length > 4 &&
      (bait[0] & 255) === 0xFF && (bait[1] & 255) === 0xD8 && (bait[2] & 255) === 0xFF &&
      (bait[bait.length - 2] & 255) === 0xFF && (bait[bait.length - 1] & 255) === 0xD9;
    if (!jpeg || bait.length > SAIZ_MAKS) return jawab_({ ok: false, error: 'Bukan fail JPEG yang sah' });

    const folder = dapatkanFolder_();

    // Elakkan salinan berganda jika telefon menghantar semula gambar yang sama
    const sedia = folder.getFilesByName(nama);
    while (sedia.hasNext()) {
      if (id && sedia.next().getDescription() === id) return jawab_({ ok: true, duplicate: true });
      else if (!id) break;
    }

    const fail = folder.createFile(Utilities.newBlob(bait, 'image/jpeg', nama));
    if (id) fail.setDescription(id);
    return jawab_({ ok: true });
  } catch (ralat) {
    console.error(ralat);
    return jawab_({ ok: false, error: String(ralat) });
  }
}

function jawab_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
