(function () {
  "use strict";

  // Saiz bingkai dan kawasan "tingkap" telus [kiri, atas, kanan, bawah] dalam piksel bingkai
  const BINGKAI = {
    ungu_potret:   { w: 1086, h: 1448, tingkap: [83, 243, 1001, 1264] },
    ungu_landskap: { w: 1672, h: 941,  tingkap: [53, 192, 1619, 814] },
    biru_potret:   { w: 1086, h: 1448, tingkap: [83, 243, 1001, 1264] },
    biru_landskap: { w: 1672, h: 941,  tingkap: [53, 192, 1619, 814] }
  };
  const SKALA_SIMPAN = 1.5;          // gambar disimpan 1.5x saiz bingkai
  const ZUM_MAKS = 3;                // 3x daripada "penuh"

  const $ = (id) => document.getElementById(id);
  const video = $("video"), kanvas = $("kanvas"), ctx = kanvas.getContext("2d", { alpha: false });
  const peranti = {
    ios: /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1),
    dipasang: matchMedia("(display-mode: standalone)").matches || navigator.standalone === true
  };

  let warna = baca("warna") === "biru" ? "biru" : "ungu";
  let bentuk = "potret";
  let skrin = "utama";
  let strim = null, mukaKamera = "user", cermin = true, nomborKamera = 0;
  let gambarGaleri = null;           // kanvas gambar daripada galeri
  let gelung = 0, sesiKira = 0, sedangMengira = false;
  let hasil = null;                  // { blob, nama, url, id }
  let keadaanNaik = null;

  function baca(k) { try { return localStorage.getItem("pb-" + k); } catch (e) { return null; } }
  function tulis(k, v) { try { localStorage.setItem("pb-" + k, v); } catch (e) { /* tidak penting */ } }

  // ---------- Bingkai ----------
  const cacheBingkai = {};
  function muatBingkai(kunci) {
    if (!cacheBingkai[kunci]) {
      cacheBingkai[kunci] = new Promise((ok, gagal) => {
        const img = new Image();
        img.onload = () => ok(img);
        img.onerror = () => { delete cacheBingkai[kunci]; gagal(new Error("Bingkai gagal dimuatkan")); };
        img.src = "bingkai_" + kunci + ".webp";
      });
    }
    return cacheBingkai[kunci];
  }
  const kunciBingkai = () => warna + "_" + bentuk;
  let imejBingkai = null;

  // ---------- Melukis (fungsi yang SAMA untuk pratonton dan gambar disimpan) ----------
  const kecil = document.createElement("canvas");
  const kecilCtx = kecil.getContext("2d", { willReadFrequently: true });

  // Latar kabur: kecilkan gambar, kaburkan, kemudian besarkan semula (berfungsi pada semua telefon)
  function lukisKabur(c, sumber, sw, sh, x, y, w, h, terbalik) {
    const kw = 72, kh = Math.max(8, Math.round(72 * h / w));
    if (kecil.width !== kw || kecil.height !== kh) { kecil.width = kw; kecil.height = kh; }
    const s = Math.max(kw / sw, kh / sh) * 1.08;
    kecilCtx.save();
    if (terbalik) { kecilCtx.translate(kw, 0); kecilCtx.scale(-1, 1); }
    kecilCtx.drawImage(sumber, (kw - sw * s) / 2, (kh - sh * s) / 2, sw * s, sh * s);
    kecilCtx.restore();
    const d = kecilCtx.getImageData(0, 0, kw, kh);
    kaburkan(d.data, kw, kh, 2);
    kecilCtx.putImageData(d, 0, 0);
    c.drawImage(kecil, x, y, w, h);
    c.fillStyle = "rgba(0,0,0,.25)";
    c.fillRect(x, y, w, h);
  }

  function kaburkan(p, w, h, r) {
    const sementara = new Uint8ClampedArray(p.length);
    const laluan = (dari, ke, mendatar) => {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let a = 0, b = 0, g = 0, n = 0;
        for (let k = -r; k <= r; k++) {
          const xx = mendatar ? Math.min(w - 1, Math.max(0, x + k)) : x;
          const yy = mendatar ? y : Math.min(h - 1, Math.max(0, y + k));
          const i = (yy * w + xx) * 4;
          a += dari[i]; b += dari[i + 1]; g += dari[i + 2]; n++;
        }
        const j = (y * w + x) * 4;
        ke[j] = a / n; ke[j + 1] = b / n; ke[j + 2] = g / n; ke[j + 3] = 255;
      }
    };
    for (let i = 0; i < 3; i++) { laluan(p, sementara, true); laluan(sementara, p, false); }
  }

  // Gelangsar: 0 = penuhkan tingkap, -100 = seluruh gambar, +100 = zum dekat
  function skalaGambar(sw, sh, tw, th) {
    const penuh = Math.max(tw / sw, th / sh);
    const seluruh = Math.min(tw / sw, th / sh);
    const z = Number($("zum").value) / 100;
    return z < 0 ? penuh * Math.pow(seluruh / penuh, -z) : penuh * Math.pow(ZUM_MAKS, z);
  }

  function lukis(c, skala, sumber, sw, sh, terbalik) {
    const b = BINGKAI[kunciBingkai()];
    c.setTransform(skala, 0, 0, skala, 0, 0);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "high";
    c.fillStyle = "#12031f";
    c.fillRect(0, 0, b.w, b.h);

    if (sumber && sw && sh) {
      const [x1, y1, x2, y2] = b.tingkap;
      const tw = x2 - x1, th = y2 - y1;
      const s = skalaGambar(sw, sh, tw, th);
      const w = sw * s, h = sh * s;
      c.save();
      c.beginPath();
      c.rect(x1, y1, tw, th);
      c.clip();
      if (w < tw - 0.5 || h < th - 0.5) lukisKabur(c, sumber, sw, sh, x1, y1, tw, th, terbalik);
      c.translate(x1 + tw / 2, y1 + th / 2);
      if (terbalik) c.scale(-1, 1);
      c.drawImage(sumber, -w / 2, -h / 2, w, h);
      c.restore();
    }
    if (imejBingkai) c.drawImage(imejBingkai, 0, 0, b.w, b.h);
  }

  function sumberSemasa() {
    if (gambarGaleri) return [gambarGaleri, gambarGaleri.width, gambarGaleri.height, false];
    if (strim && video.readyState >= 2 && video.videoWidth) return [video, video.videoWidth, video.videoHeight, cermin];
    return null;
  }

  function putar() {
    cancelAnimationFrame(gelung);
    const bingkaiRangka = () => {
      if (skrin !== "kamera") return;
      const b = BINGKAI[kunciBingkai()];
      if (kanvas.width !== b.w || kanvas.height !== b.h) { kanvas.width = b.w; kanvas.height = b.h; }
      const s = sumberSemasa();
      lukis(ctx, 1, ...(s || [null, 0, 0, false]));
      $("butang-ambil").disabled = !s || !imejBingkai || sedangMengira;
      $("petua-pusing").hidden = !(s && !gambarGaleri && bentuk === "landskap" && s[2] > s[1]);
      gelung = requestAnimationFrame(bingkaiRangka);
    };
    bingkaiRangka();
  }

  // ---------- Kamera ----------
  let giliranKamera = 0;

  function hentiKamera() {
    giliranKamera++;
    if (strim) strim.getTracks().forEach((t) => t.stop());
    strim = null;
    video.srcObject = null;
  }

  function mesej(teks, cubaLagi) {
    $("mesej-kamera").hidden = !teks;
    $("mesej-teks").textContent = teks || "";
    $("cuba-lagi").hidden = !cubaLagi;
  }

  async function bukaKamera(idPeranti) {
    hentiKamera();
    const giliran = giliranKamera;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      mesej("Pelayar ini tidak boleh membuka kamera. Buka pautan ini dalam Safari (iPhone) atau Chrome. Anda juga boleh guna butang Galeri.", false);
      return;
    }
    mesej("Membuka kamera… Sila tekan “Benarkan” jika ditanya.", false);
    // Minta gambar asal kamera 4:3. JANGAN paksa bentuk tinggi (telefon akan memotong gambar).
    // resizeMode "none" = guna mod asal kamera, jangan potong untuk ikut saiz diminta.
    const asas = { width: { ideal: 1920 }, height: { ideal: 1440 }, resizeMode: { ideal: "none" } };
    const pilihan = idPeranti ? { ...asas, deviceId: { exact: idPeranti } } : { ...asas, facingMode: { ideal: mukaKamera } };
    try {
      const baru = await navigator.mediaDevices.getUserMedia({ video: pilihan, audio: false });
      if (giliran !== giliranKamera) { baru.getTracks().forEach((t) => t.stop()); return; }
      strim = baru;
      const trek = baru.getVideoTracks()[0];
      const tetapan = trek.getSettings ? trek.getSettings() : {};
      cermin = tetapan.facingMode ? tetapan.facingMode !== "environment" : (idPeranti ? true : mukaKamera === "user");
      trek.addEventListener("ended", () => {
        if (strim === baru) { hentiKamera(); mesej("Kamera terhenti.", true); }
      });
      video.srcObject = baru;
      await video.play().catch(() => {});
      if (giliran === giliranKamera) mesej("");
    } catch (e) {
      if (giliran !== giliranKamera) return;
      console.warn(e);
      let teks = "Kamera tidak dapat dibuka. Cuba lagi, atau guna butang Galeri.";
      if (e.name === "NotAllowedError" || e.name === "SecurityError")
        teks = "Kamera tidak dibenarkan. Benarkan akses kamera dalam tetapan pelayar, kemudian tekan Cuba Lagi. Anda juga boleh guna butang Galeri.";
      else if (e.name === "NotFoundError") teks = "Kamera tidak ditemui. Anda boleh guna butang Galeri.";
      else if (e.name === "NotReadableError") teks = "Kamera sedang digunakan oleh aplikasi lain. Tutup aplikasi itu, kemudian tekan Cuba Lagi.";
      mesej(teks, true);
    }
  }

  async function tukarKamera() {
    batalKira();
    const tetapan = strim && strim.getVideoTracks()[0].getSettings ? strim.getVideoTracks()[0].getSettings() : {};
    if (!tetapan.facingMode && navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
      // Komputer: tukar antara kamera yang disambungkan
      const kamera = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput" && d.deviceId);
      if (kamera.length < 2) {
        mesej("Hanya satu kamera ditemui pada peranti ini.", false);
        setTimeout(() => { if (strim) mesej(""); }, 2200);
        return;
      }
      let i = kamera.findIndex((d) => d.deviceId === tetapan.deviceId);
      if (i < 0) i = nomborKamera;
      nomborKamera = (i + 1) % kamera.length;
      return bukaKamera(kamera[nomborKamera].deviceId);
    }
    mukaKamera = (tetapan.facingMode || mukaKamera) === "user" ? "environment" : "user";
    return bukaKamera();
  }

  // ---------- Galeri ----------
  function modGaleri(aktif) {
    $("butang-ambil").hidden = $("butang-tukar").hidden = $("butang-galeri").hidden = aktif;
    $("butang-guna").hidden = $("butang-ke-kamera").hidden = !aktif;
  }

  function bacaGambar(fail) {
    batalKira();
    const url = URL.createObjectURL(fail);
    const img = new Image();
    img.onload = () => {
      const had = Math.min(1, 3000 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * had);
      c.height = Math.round(img.naturalHeight * had);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      if (skrin !== "kamera") return;
      gambarGaleri = c;
      hentiKamera();
      $("zum").value = 0;
      mesej("");
      modGaleri(true);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      mesej("Gambar ini tidak dapat dibuka. Sila pilih gambar lain.", false);
      setTimeout(() => { if (strim) mesej(""); }, 2800);
    };
    img.src = url;
  }

  // ---------- Kira detik dan ambil gambar ----------
  const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));

  function batalKira() { sesiKira++; sedangMengira = false; $("kira").hidden = true; }

  async function mulaKira() {
    if (sedangMengira || !sumberSemasa()) return;
    sedangMengira = true;
    const sesi = ++sesiKira;
    $("butang-ambil").disabled = true;
    for (let n = 3; n >= 1; n--) {
      $("kira").textContent = n;
      $("kira").hidden = false;
      await tunggu(1000);
      if (sesi !== sesiKira) return;
    }
    $("kira").hidden = true;
    await ambil();
    sedangMengira = false;
  }

  function namaFail() {
    const d = new Date(), dua = (n) => String(n).padStart(2, "0");
    return "SKTemai2026_" + warna + "_" + bentuk + "_" +
      d.getFullYear() + "-" + dua(d.getMonth() + 1) + "-" + dua(d.getDate()) + "_" +
      dua(d.getHours()) + "-" + dua(d.getMinutes()) + "-" + dua(d.getSeconds()) + ".jpg";
  }

  let sedangAmbil = false;
  async function ambil() {
    const s = sumberSemasa();
    if (!s || !imejBingkai || sedangAmbil) return;
    sedangAmbil = true;
    try {
      const b = BINGKAI[kunciBingkai()];
      const c = document.createElement("canvas");
      c.width = Math.round(b.w * SKALA_SIMPAN);
      c.height = Math.round(b.h * SKALA_SIMPAN);
      lukis(c.getContext("2d", { alpha: false }), SKALA_SIMPAN, ...s);
      const kilat = $("kilat");
      kilat.classList.remove("nyala");
      void kilat.offsetWidth;
      kilat.classList.add("nyala");
      const nama = namaFail();
      const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.92));
      if (!blob) { mesej("Gambar tidak dapat disimpan. Sila cuba lagi.", false); return; }
      if (hasil) URL.revokeObjectURL(hasil.url);
      hasil = { blob, nama, url: URL.createObjectURL(blob), id: null };
      $("gambar-hasil").src = hasil.url;
      pergi("hasil");
      const ini = hasil;
      ini.id = await window.MuatNaik.tambah(blob, nama);
      paparStatus();
    } finally {
      sedangAmbil = false;
    }
  }

  // ---------- Simpan ke peranti ----------
  function muatTurun() {
    const a = document.createElement("a");
    a.href = hasil.url;
    a.download = hasil.nama;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function simpan() {
    if (!hasil) return;
    if (!peranti.ios) return muatTurun();
    // iPhone: menu Kongsi membolehkan "Save Image" terus ke Foto
    const fail = new File([hasil.blob], hasil.nama, { type: "image/jpeg" });
    if (navigator.canShare && navigator.canShare({ files: [fail] })) {
      try { await navigator.share({ files: [fail] }); }
      catch (e) { if (e.name !== "AbortError") $("petua-simpan").textContent = "Menu Kongsi tidak dapat dibuka. Tekan lama pada gambar, kemudian pilih “Save to Photos” (Simpan ke Foto)."; }
    } else {
      $("petua-simpan").textContent = "Tekan lama pada gambar, kemudian pilih “Save to Photos” (Simpan ke Foto).";
    }
  }

  // ---------- Status muat naik ----------
  function paparStatus() {
    const k = keadaanNaik;
    if (!k) return;
    const sebabTunggu = () => {
      if (!k.sedia) return "Muat naik belum disediakan. Gambar disimpan dalam peranti ini.";
      if (!k.dalamTalian) return "Menunggu internet. Gambar akan dihantar kemudian (buka aplikasi ini semula).";
      return "Menunggu untuk dihantar. Akan dicuba lagi secara automatik.";
    };

    const utama = $("status-utama");
    utama.hidden = k.menunggu === 0;
    if (k.menunggu) {
      const menyimpan = k.idSemasa !== null;
      utama.dataset.keadaan = menyimpan ? "saving" : "waiting";
      utama.textContent = k.menunggu + " gambar: " + (menyimpan ? "sedang menyimpan ke album majlis…" : sebabTunggu());
    }

    const el = $("status-hasil");
    let keadaan = "saving", teks = "Sedang menyimpan ke album majlis…";
    if (hasil && hasil.id) {
      if (k.dihantar.has(hasil.id)) { keadaan = "saved"; teks = "✓ Disimpan ke album majlis"; }
      else if (k.idSemasa !== hasil.id && (!k.sedia || !k.dalamTalian || k.gagal.has(hasil.id) || (k.ralat && k.idSemasa === null))) { keadaan = "waiting"; teks = sebabTunggu(); }
      else if (!k.ids.has(hasil.id)) { keadaan = "saved"; teks = "✓ Disimpan ke album majlis"; }
    }
    el.dataset.keadaan = keadaan;
    el.textContent = teks;
  }

  // ---------- Skrin ----------
  function papar(nama) {
    skrin = nama;
    batalKira();
    for (const n of ["utama", "kamera", "hasil"]) $("skrin-" + n).hidden = n !== nama;
    window.scrollTo(0, 0);

    if (nama === "utama") { hentiKamera(); gambarGaleri = null; }
    if (nama === "kamera") {
      $("nama-bingkai").textContent = (warna === "ungu" ? "Ungu" : "Biru") + " · " + (bentuk === "potret" ? "Potret" : "Landskap");
      modGaleri(!!gambarGaleri);
      imejBingkai = null;
      const kunci = kunciBingkai();
      muatBingkai(kunci).then((img) => { if (kunci === kunciBingkai()) imejBingkai = img; })
        .catch(() => mesej("Bingkai gagal dimuatkan. Semak internet, kemudian tekan Cuba Lagi.", true));
      if (!gambarGaleri) {
        if (strim && strim.getVideoTracks()[0].readyState === "live") { video.play().catch(() => {}); mesej(""); }
        else bukaKamera();
      } else mesej("");
      putar();
    }
    if (nama === "hasil") {
      $("butang-simpan").textContent = peranti.ios ? "Simpan ke Foto" : "Muat Turun";
      $("petua-simpan").hidden = !peranti.ios;
      paparStatus();
    }
  }

  // Butang "Back" telefon berfungsi seperti butang Kembali
  function pergi(nama) {
    if (nama === skrin) return;
    if (nama === "utama") {
      const dalam = (history.state && history.state.dalam) || 0;
      if (dalam) history.go(-dalam); else papar("utama");
      return;
    }
    if (nama === "hasil") history.pushState({ skrin: nama, dalam: 2 }, "");
    else if (skrin === "utama") history.pushState({ skrin: nama, dalam: 1 }, "");
    else { history.back(); return; }
    papar(nama);
  }
  window.addEventListener("popstate", (e) => {
    let n = (e.state && e.state.skrin) || "utama";
    if (n === "hasil" && !hasil) n = "kamera";
    papar(n);
  });

  // ---------- Warna ----------
  function pilihWarna(w) {
    warna = w;
    tulis("warna", w);
    document.body.dataset.tema = w;
    document.querySelector('meta[name="theme-color"]').content = w === "biru" ? "#0d328a" : "#4a0f6b";
    document.querySelectorAll(".warna").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.warna === w)));
    $("contoh-potret").src = "bingkai_" + w + "_potret.webp";
    $("contoh-landskap").src = "bingkai_" + w + "_landskap.webp";
  }

  // ---------- Pasang aplikasi ----------
  let ajakanPasang = null;
  $("butang-pasang").hidden = peranti.ios || peranti.dipasang;
  $("petua-iphone").hidden = !peranti.ios || peranti.dipasang;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); ajakanPasang = e; });
  window.addEventListener("appinstalled", () => { $("butang-pasang").hidden = true; $("bantuan-pasang").hidden = true; });
  $("butang-pasang").addEventListener("click", async () => {
    if (ajakanPasang) {
      const a = ajakanPasang;
      ajakanPasang = null;
      a.prompt();
      await a.userChoice;
    } else {
      const p = $("bantuan-pasang");
      p.textContent = "Buka menu pelayar (⋮ atau ☰), kemudian pilih “Install app” / “Pasang aplikasi” atau “Add to Home screen” / “Tambah ke skrin utama”. Gunakan Chrome atau Edge. Jika aplikasi sudah dipasang, buka daripada ikon pada skrin anda.";
      p.hidden = false;
    }
  });

  // ---------- Sambungan butang ----------
  document.querySelectorAll(".warna").forEach((b) => b.addEventListener("click", () => pilihWarna(b.dataset.warna)));
  document.querySelectorAll(".kad").forEach((b) => b.addEventListener("click", () => {
    bentuk = b.dataset.bentuk;
    gambarGaleri = null;
    $("zum").value = 0;
    pergi("kamera");
  }));
  $("kamera-kembali").addEventListener("click", () => pergi("utama"));
  $("hasil-utama").addEventListener("click", () => pergi("utama"));
  $("butang-ambil").addEventListener("click", mulaKira);
  $("butang-tukar").addEventListener("click", tukarKamera);
  $("cuba-lagi").addEventListener("click", () => papar("kamera"));
  $("butang-galeri").addEventListener("click", () => { batalKira(); $("fail-galeri").click(); });
  $("fail-galeri").addEventListener("change", (e) => {
    const f = e.target.files && e.target.files[0];
    if (f) bacaGambar(f);
    e.target.value = "";
  });
  $("butang-guna").addEventListener("click", ambil);
  $("butang-ke-kamera").addEventListener("click", () => {
    gambarGaleri = null;
    $("zum").value = 0;
    modGaleri(false);
    bukaKamera();
  });
  $("butang-simpan").addEventListener("click", simpan);
  $("butang-semula").addEventListener("click", () => { gambarGaleri = null; $("zum").value = 0; pergi("kamera"); });

  // Sambung semula kamera selepas pengguna kembali daripada aplikasi lain
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { batalKira(); return; }
    if (skrin !== "kamera" || gambarGaleri) return;
    const trek = strim && strim.getVideoTracks()[0];
    if (!trek || trek.readyState !== "live") bukaKamera();
    else video.play().catch(() => {});
  });

  history.replaceState({ skrin: "utama", dalam: 0 }, "");
  pilihWarna(warna);
  window.MuatNaik.padaPerubahan((k) => { keadaanNaik = k; paparStatus(); });

  // ---------- Mod tanpa internet ----------
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js")
      .then(() => navigator.serviceWorker.ready)
      .then(() => { $("status-luar-talian").hidden = false; })
      .catch((e) => console.warn("Service worker gagal:", e));
  }
})();
