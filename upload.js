// Menyimpan gambar dalam peranti, kemudian menghantarnya ke Google Drive.
// Jika tiada internet, gambar kekal dalam barisan dan dihantar kemudian.
(function () {
  "use strict";

  const NAMA_DB = "photobooth-skinanam2";
  const STOR = "barisan";
  const memori = new Map();          // sandaran jika pelayar tidak membenarkan storan
  const pendengar = [];
  const dihantar = new Set();        // id yang sudah berjaya dalam sesi ini
  let sedangProses = false;
  let prosesLagi = false;
  let idSemasa = null;
  const gagalKini = new Set();       // id yang gagal pada percubaan terakhir
  let ralatTerakhir = false;
  let dbJanji = null;

  const url = () => String((window.TETAPAN && window.TETAPAN.UPLOAD_URL) || "").trim();
  const sedia = () => /^https?:\/\/.+\/exec$/.test(url());

  function bukaDB() {
    if (!dbJanji) {
      dbJanji = new Promise((ok, gagal) => {
        const r = indexedDB.open(NAMA_DB, 1);
        r.onupgradeneeded = () => r.result.createObjectStore(STOR, { keyPath: "id" });
        r.onsuccess = () => ok(r.result);
        r.onerror = () => gagal(r.error);
      }).catch((e) => { dbJanji = null; throw e; });
    }
    return dbJanji;
  }

  async function operasi(mod, fn) {
    const db = await bukaDB();
    return new Promise((ok, gagal) => {
      const t = db.transaction(STOR, mod);
      const r = fn(t.objectStore(STOR));
      t.oncomplete = () => ok(r.result);
      t.onerror = t.onabort = () => gagal(t.error);
    });
  }

  async function semua() {
    let dari = [];
    try { dari = await operasi("readonly", (s) => s.getAll()); } catch (e) { /* guna memori */ }
    return dari.concat([...memori.values()]).sort((a, b) => a.dibuat - b.dibuat);
  }

  async function buang(id) {
    memori.delete(id);
    try { await operasi("readwrite", (s) => s.delete(id)); } catch (e) { /* tiada */ }
  }

  async function maklum() {
    const senarai = await semua();
    const keadaan = {
      menunggu: senarai.length,
      ids: new Set(senarai.map((x) => x.id)),
      dihantar,
      gagal: gagalKini,
      idSemasa,
      sedia: sedia(),
      dalamTalian: navigator.onLine !== false,
      ralat: ralatTerakhir
    };
    pendengar.forEach((f) => f(keadaan));
  }

  function keBase64(buffer) {
    return new Promise((ok, gagal) => {
      const r = new FileReader();
      r.onload = () => ok(String(r.result).split(",")[1]);
      r.onerror = () => gagal(r.error);
      r.readAsDataURL(new Blob([buffer], { type: "image/jpeg" }));
    });
  }

  async function hantar(item) {
    const henti = new AbortController();
    const masa = setTimeout(() => henti.abort(), 60000);
    try {
      // "text/plain" supaya Apps Script menerima permintaan tanpa semakan CORS tambahan
      const jawapan = await fetch(url(), {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ id: item.id, name: item.nama, type: "image/jpeg", data: await keBase64(item.data) }),
        signal: henti.signal,
        redirect: "follow"
      });
      const hasil = await jawapan.json();
      if (!hasil.ok) throw Object.assign(new Error(hasil.error || "Ditolak"), { ditolak: true });
    } finally {
      clearTimeout(masa);
    }
  }

  async function jalankan() {
    for (const item of await semua()) {
      if (!sedia() || navigator.onLine === false) break;
      idSemasa = item.id;
      gagalKini.delete(item.id);
      await maklum();
      try {
        await hantar(item);
        dihantar.add(item.id);
        ralatTerakhir = false;
        await buang(item.id);
      } catch (e) {
        console.warn("Muat naik gagal:", item.nama, e);
        ralatTerakhir = true;
        gagalKini.add(item.id);
        if (!e.ditolak) break;       // masalah internet: cuba lagi kemudian
                                     // ditolak oleh Google: teruskan dengan gambar lain
      } finally {
        idSemasa = null;
        await maklum();
      }
    }
  }

  async function proses() {
    if (sedangProses) { prosesLagi = true; return; }
    sedangProses = true;
    try {
      do {
        prosesLagi = false;
        // elakkan dua tab menghantar gambar yang sama serentak
        if (navigator.locks) await navigator.locks.request("photobooth-muat-naik", jalankan);
        else await jalankan();
      } while (prosesLagi && !ralatTerakhir);
    } finally {
      sedangProses = false;
      await maklum();
    }
  }

  async function tambah(blob, nama) {
    const item = {
      id: Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10),
      nama,
      data: await blob.arrayBuffer(),
      dibuat: Date.now()
    };
    try {
      await operasi("readwrite", (s) => s.put(item));
    } catch (e) {
      memori.set(item.id, item);
    }
    maklum().then(proses);
    return item.id;
  }

  window.addEventListener("online", () => { ralatTerakhir = false; gagalKini.clear(); proses(); });
  window.addEventListener("offline", maklum);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) proses(); });
  setInterval(proses, 20000);

  window.MuatNaik = {
    tambah,
    proses,
    padaPerubahan(f) { pendengar.push(f); maklum(); }
  };
  proses();
})();
