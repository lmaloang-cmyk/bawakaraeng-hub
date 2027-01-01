/* ai-rag.js — Mini-RAG & Offline Fuzzy Knowledge Engine untuk AI Pendamping Pintu Angin.
 * Menggunakan MiniSearch (minisearch.min.js) secara lokal:
 * 1) Mengindeks data jalur/pos/air/sinyal langsung dari peta-data.js (tanpa duplikasi data).
 * 2) Mengindeks pengetahuan inti keselamatan, SOP, SIMAKSI, survival, & fitur Pintu Angin.
 * 3) Menyediakan buildContext(q) untuk grounding RAG ke /api/ai (online)
 *    dan answerOffline(q, weatherCtx) untuk jawaban cerdas 100% offline/mode tamu.
 */
(function () {
  'use strict';
  if (window.BWKAiRag) return;

  var STOPWORDS = {
    yang: 1, dan: 1, di: 1, ke: 1, dari: 1, untuk: 1, pada: 1, dengan: 1,
    atau: 1, itu: 1, ini: 1, ada: 1, apa: 1, bagaimana: 1, gimana: 1, cara: 1,
    kalau: 1, jika: 1, bila: 1, saya: 1, aku: 1, kita: 1, kamu: 1, anda: 1,
    bisa: 1, harus: 1, mau: 1, ingin: 1, tentang: 1, soal: 1, dong: 1, yah: 1, ya: 1
  };

  var SYNONYMS = {
    hipotermi: 'hipotermia kedinginan menggigil',
    kedinginan: 'hipotermia dingin menggigil',
    menggigil: 'hipotermia dingin',
    tolong: 'darurat sos bantuan evakuasi',
    bantuan: 'darurat sos tolong evakuasi',
    nyasar: 'tersesat hilang stop kompas',
    hilang: 'tersesat nyasar darurat sos',
    patah: 'cedera luka p3k evakuasi',
    keseleo: 'cedera luka p3k',
    pingsan: 'cedera darurat sos evakuasi',
    ht: 'radio ptt walkie offline',
    walkie: 'radio ptt ht offline',
    telkomsel: 'sinyal hp operator',
    xl: 'sinyal hp operator',
    minum: 'sumber air mata air pos 2 pos 5',
    tenda: 'camp kemah pos 2 pos 3 pos 5',
    kemah: 'camp tenda pos 2 pos 3',
    packing: 'perlengkapan checklist bawa barang',
    izin: 'simaksi registrasi tiket',
    tiket: 'simaksi registrasi izin',
    ujan: 'hujan cuaca badai jas hujan',
    petir: 'badai cuaca kilat hujan',
    foto: 'lensa flora fauna laporan',
    bunga: 'flora lensa konservasi',
    hewan: 'fauna satwa lensa konservasi',
    monyet: 'fauna satwa macaca konservasi'
  };

  var STATIC_DOCS = [
    {
      id: 'sop-darurat-sos',
      cat: 'Keselamatan',
      title: 'Prosedur Darurat & Tombol SOS',
      tags: 'darurat sos tolong bantuan panik kecelakaan evakuasi',
      body: '1) Pastikan keselamatan diri dulu (jauhi longsor, jurang, arus air). 2) Aktifkan tombol SOS di aplikasi agar koordinat GPS & Plus Code terkirim ke responder/petugas. 3) Bila sinyal minim, SOS otomatis masuk antrean outbox dan terkirim saat sinyal muncul; gunakan juga Radio PTT Offline bila ada rekan di sekitar. 4) Tetap di tempat aman, hemat baterai HP, dan tunggu arahan petugas/pos registrasi.'
    },
    {
      id: 'sop-hipotermia',
      cat: 'Keselamatan',
      title: 'Penanganan Hipotermia di Gunung',
      tags: 'hipotermia kedinginan menggigil hujan basah malam suhu dingin',
      body: 'Tanda awal: menggigil tak terkendali, bicara melantur, mengantuk, gerakan lamban. Tindakan segera: pindahkan korban ke tempat terlindung angin/hujan (tenda/bivak), lepas pakaian basah lalu ganti kering, hangatkan dengan sleeping bag + emergency blanket + botol air hangat di ketiak/selangkangan, beri minuman hangat manis bila korban sadar penuh. Jangan menggosok ekstremitas secara keras dan segera kirim SOS bila kondisi memburuk.'
    },
    {
      id: 'sop-tersesat-stop',
      cat: 'Keselamatan',
      title: 'Prosedur Tersesat (Prinsip S.T.O.P)',
      tags: 'tersesat nyasar hilang kabut jalur keluar trek kompas',
      body: 'Terapkan S.T.O.P: Stop (berhenti melangkah), Think (tenangkan pikiran), Observe (amati sekitar, buka Peta Offline & GPS di aplikasi), Plan (putuskan kembali ke titik aman terakhir atau bertahan). Jangan terus berjalan tanpa arah saat kabut tebal atau gelap. Tiup peluit 3 kali berulang sebagai kode darurat, hemat baterai HP, dan buat penanda warna mencolok.'
    },
    {
      id: 'sop-cedera',
      cat: 'Keselamatan',
      title: 'Penanganan Cedera & Korban di Jalur',
      tags: 'cedera luka keseleo patah tulang jatuh pingsan p3k',
      body: 'Jangan memindahkan korban cedera berat (terutama dugaan cedera kepala/leher/tulang belakang) kecuali ada bahaya langsung seperti longsor atau pohon tumbang. Hentikan perdarahan dengan tekanan langsung kain bersih, bidai bagian yang dicurigai patah, jaga korban tetap hangat, catat kondisi & jumlah korban, lalu aktifkan SOS.'
    },
    {
      id: 'sop-cuaca',
      cat: 'Cuaca',
      title: 'Keputusan Aman Cuaca, Kabut & Badai Bawakaraeng',
      tags: 'cuaca hujan angin badai petir kabut bmkg suhu kelembapan',
      body: 'Cuaca di Bawakaraeng berubah cepat terutama dari Pos 3 hingga Puncak (2.830 mdpl). Tunda pendakian atau turun ke pos aman bila terjadi badai petir, angin kencang di punggungan terbuka (Pos 8–Puncak), atau hujan deras berkepanjangan. Jauhi punggungan terbuka dan pohon tunggal saat ada kilat. Selalu verifikasi peringatan resmi BMKG & petugas basecamp.'
    },
    {
      id: 'sop-simaksi',
      cat: 'Administrasi',
      title: 'Registrasi SIMAKSI & Izin Pendakian',
      tags: 'simaksi izin registrasi daftar tiket basecamp lembanna',
      body: 'Buka menu SIMAKSI dari Beranda Pintu Angin, pilih jalur dan tanggal pendakian, lengkapi identitas ketua & anggota tim serta berkas yang diminta, lalu selesaikan verifikasi di pos registrasi. Jangan mendaki sebelum izin dinyatakan sah dan selalu lapor saat turun agar tim tidak tercatat hilang.'
    },
    {
      id: 'sop-perlengkapan',
      cat: 'Persiapan',
      title: 'Checklist Perlengkapan Wajib Pendakian',
      tags: 'perlengkapan checklist barang bawa packing logistik jaket headlamp',
      body: 'Wajib bawa: jas hujan/poncho, jaket hangat & baju ganti kering (bungkus plastik kedap), sleeping bag + matras, headlamp + baterai cadangan, P3K pribadi, emergency blanket, peluit, air minimal 2–3 liter + makanan darurat, power bank, peta offline (simpan sebelum naik), serta kantong sampah untuk membawa turun seluruh sampah.'
    },
    {
      id: 'jalur-overview',
      cat: 'Jalur',
      title: 'Ringkasan Jalur Lembanna & Lembang Bune',
      tags: 'jalur lembanna lembang bune rute estimasi puncak mdpl',
      body: 'Jalur Lembanna (1.514 mdpl → Puncak 2.830 mdpl, elevasi +1.316 m) adalah jalur paling populer dengan 10 pos utama. Sumber air hanya ada di Pos 2 (1.810 m) dan Pos 5 (2.170 m — titik air TERAKHIR). Jalur Lembang Bune menjadi alternatif jalur pendakian lain; pastikan cek status buka/tutup jalur dan kondisi terbaru di pos registrasi.'
    },
    {
      id: 'fitur-peta-offline',
      cat: 'Fitur Aplikasi',
      title: 'Peta Offline, PMTiles & Upload GPX/KML',
      tags: 'peta offline pmtiles gpx kml geojson navigasi kompas elevasi',
      body: 'Buka Peta Offline sebelum berangkat saat masih ada sinyal: layer PMTiles Bawakaraeng sudah tertanam untuk akses bebas sinyal, dan Anda bisa menekan "Simpan area" untuk menyimpan tile satelit/topo tambahan atau "Upload" file trek .gpx/.kml/.geojson. Tersedia juga Kompas HP dan Profil Elevasi interaktif.'
    },
    {
      id: 'fitur-radio-ptt',
      cat: 'Fitur Aplikasi',
      title: 'Radio PTT Offline (Walkie-Talkie Tanpa Internet)',
      tags: 'radio ptt walkie talkie ht hotspot qr offline suara',
      body: 'Radio PTT Offline memungkinkan komunikasi suara antar-HP di gunung tanpa sinyal seluler/internet, cukup lewat satu hotspot WiFi lokal dan pairing kode QR. Cocok untuk koordinasi rombongan di tenda atau saat komunikasi darurat jarak dekat.'
    },
    {
      id: 'fitur-tracking',
      cat: 'Fitur Aplikasi',
      title: 'Live Tracking & Pelacakan Keluarga',
      tags: 'tracking keluarga pantau lokasi live share link gps',
      body: 'Gunakan menu Live Tracking untuk membagikan tautan pantauan posisi pendakian ke keluarga di rumah. Posisi GPS akan terbarui berkala saat sinyal tersedia dan tersimpan otomatis di perangkat bila sinyal terputus.'
    },
    {
      id: 'fitur-lensa',
      cat: 'Fitur Aplikasi',
      title: 'Lensa Bawakaraeng (Identifikasi Flora, Fauna & Batuan)',
      tags: 'lensa kamera identifikasi flora fauna satwa batuan spesies',
      body: 'Lensa Bawakaraeng mengenali kemungkinan jenis flora, fauna, dan batuan dari foto lapangan (bukan untuk wajah, tulisan, atau makanan olahan). Hasil bersifat perkiraan AI—selalu verifikasi ke ahli/petugas sebelum menyentuh atau mengonsumsi tumbuhan/jamur liar.'
    },
    {
      id: 'fitur-laporan',
      cat: 'Fitur Aplikasi',
      title: 'Buat Laporan Lapangan (Sampah, Kerusakan, Insiden)',
      tags: 'laporan lapor insiden kerusakan jalur sampah foto gps',
      body: 'Buka menu Buat Laporan untuk melaporkan pohon tumbang, tanah longsor, penumpukan sampah, atau satwa dilindungi lengkap dengan foto dan titik GPS. Untuk kondisi mengancam jiwa yang butuh respons segera, gunakan tombol SOS, bukan laporan biasa.'
    },
    {
      id: 'sop-konservasi',
      cat: 'Konservasi',
      title: 'Etika Konservasi & Adopsi Pohon Bawakaraeng',
      tags: 'konservasi sampah pohon adopsi donasi edelweis satwa vandalisme',
      body: 'Terapkan prinsip Leave No Trace: bawa turun seluruh sampah (termasuk tisu basah & puntung rokok), dilarang memetik tumbuhan/bunga, memberi makan satwa (seperti Macaca maura), membuat api unggun di area terlarang, atau mencoret batu/pohon. Pendaki juga dapat ikut memulihkan ekosistem lewat program Adopsi Pohon & Donasi di aplikasi.'
    }
  ];

  var _index = null;
  var _docs = [];

  function _normalize(text) {
    var raw = String(text || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ');
    var words = raw.split(/\s+/).filter(Boolean);
    var out = [];
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      if (w.length < 2 && !/^\d+$/.test(w)) continue;
      if (STOPWORDS[w]) continue;
      out.push(w);
      if (SYNONYMS[w]) {
        var extra = SYNONYMS[w].split(' ');
        for (var j = 0; j < extra.length; j++) out.push(extra[j]);
      }
    }
    return out.join(' ');
  }

  function _collectDocs() {
    var docs = STATIC_DOCS.slice();
    try {
      if (typeof window.jalurPos !== 'undefined' && Array.isArray(window.jalurPos)) {
        var stMap = { ok: 'Aman', warn: 'Waspada', danger: 'Bahaya' };
        window.jalurPos.forEach(function (p, i) {
          var c = (typeof window._jc === 'function') ? window._jc(p.f) : null;
          var coord = c ? (' Koordinat: ' + c[0].toFixed(4) + ', ' + c[1].toFixed(4) + '.') : '';
          docs.push({
            id: 'pos-' + i,
            cat: 'Titik Jalur',
            title: p.n + ' (' + p.el + ' mdpl)',
            tags: 'pos jalur ketinggian mdpl ' + String(p.n || '').toLowerCase(),
            body: p.n + ' berada di ketinggian ' + p.el + ' mdpl (status: ' + (stMap[p.st] || p.st) + '). ' + p.d + coord
          });
        });
      }
      if (typeof window.waterPos !== 'undefined' && Array.isArray(window.waterPos)) {
        window.waterPos.forEach(function (w, i) {
          docs.push({
            id: 'water-' + i,
            cat: 'Sumber Air',
            title: w.n + ' (' + w.el + ' mdpl)',
            tags: 'sumber air mata air minum isi ulang pos air ' + String(w.n || '').toLowerCase(),
            body: w.n + ' (' + w.type + ', ' + w.el + ' mdpl): ' + w.note + ' Tidak ada sumber air setelah Pos 5 sampai puncak.'
          });
        });
      }
      if (typeof window.signalPos !== 'undefined' && Array.isArray(window.signalPos)) {
        window.signalPos.forEach(function (s, i) {
          docs.push({
            id: 'sig-' + i,
            cat: 'Titik Sinyal',
            title: 'Sinyal HP di ' + s.n + ' (' + s.q + ')',
            tags: 'sinyal hp telkomsel xl operator internet telepon ' + String(s.n || '').toLowerCase(),
            body: s.n + ' (' + s.el + ' mdpl) — sinyal ' + s.q + ' (' + s.op + '). ' + s.d
          });
        });
      }
    } catch (e) {}
    return docs;
  }

  function _ensureIndex() {
    if (_index && _docs.length) return _index;
    _docs = _collectDocs();
    if (typeof window.MiniSearch === 'function') {
      try {
        var ms = new window.MiniSearch({
          fields: ['title', 'tags', 'body', 'cat'],
          storeFields: ['id', 'cat', 'title', 'body'],
          tokenize: function (str) {
            return String(str || '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
          },
          processTerm: function (term) {
            return STOPWORDS[term] ? null : term;
          }
        });
        ms.addAll(_docs);
        _index = ms;
        return _index;
      } catch (e) {}
    }
    _index = null;
    return null;
  }

  function search(query, limit) {
    var k = Math.max(1, Math.min(6, limit || 3));
    var norm = _normalize(query);
    if (!norm) return [];
    var ms = _ensureIndex();
    if (ms) {
      try {
        var hits = ms.search(norm, {
          prefix: true,
          fuzzy: 0.25,
          combineWith: 'OR',
          boost: { title: 2.8, tags: 2.2, cat: 1.5, body: 1 }
        });
        if (hits && hits.length) return hits.slice(0, k);
      } catch (e) {}
    }
    // Fallback ringan bila MiniSearch tidak tersedia
    var tokens = norm.split(/\s+/).filter(Boolean);
    var scored = _docs.map(function (d) {
      var hay = (d.title + ' ' + d.tags + ' ' + d.body).toLowerCase();
      var score = 0;
      for (var i = 0; i < tokens.length; i++) {
        if (hay.indexOf(tokens[i]) >= 0) score += (d.title.toLowerCase().indexOf(tokens[i]) >= 0 ? 3 : 1);
      }
      return { id: d.id, cat: d.cat, title: d.title, body: d.body, score: score };
    }).filter(function (x) { return x.score > 0; }).sort(function (a, b) { return b.score - a.score; });
    return scored.slice(0, k);
  }

  function buildContext(query) {
    var hits = search(query, 3);
    if (!hits.length) return '';
    var parts = hits.map(function (h) {
      return '[' + h.cat + '] ' + h.title + ': ' + h.body;
    });
    return parts.join('\n').slice(0, 880);
  }

  function answerOffline(query, weatherCtx) {
    var q = String(query || '').trim();
    var hits = search(q, 3);
    var lines = [];

    if (/cuaca|hujan|angin|badai|petir|suhu|kabut/i.test(q) && weatherCtx && (weatherCtx.temperature || weatherCtx.description)) {
      lines.push('Cuaca di aplikasi saat ini: ' +
        [weatherCtx.temperature, weatherCtx.description, weatherCtx.humidity ? ('kelembapan ' + weatherCtx.humidity) : '', weatherCtx.wind ? ('angin ' + weatherCtx.wind) : ''].filter(Boolean).join(', ') +
        '.');
    }

    if (hits.length) {
      var top = hits[0];
      lines.push(top.title + ' — ' + top.body);
      if (hits.length > 1 && hits[1].score >= (top.score * 0.55)) {
        lines.push('\nTerkait (' + hits[1].title + '): ' + hits[1].body);
      }
      return lines.join('\n');
    }

    return 'Saya dapat membantu offline maupun online tentang: prosedur darurat/SOS, hipotermia, tersesat, cuaca, SIMAKSI, detail Pos 0–Puncak, sumber air (Pos 2 & Pos 5), titik sinyal HP, Radio PTT, Peta Offline, dan konservasi Bawakaraeng. Tulis pertanyaan yang lebih spesifik (misal: "sumber air terakhir di mana?" atau "cara atasi hipotermia").';
  }

  window.BWKAiRag = {
    search: search,
    buildContext: buildContext,
    answerOffline: answerOffline,
    rebuild: function () { _index = null; _docs = []; return _ensureIndex(); }
  };
})();
