/* Lensa Bawakaraeng - fitur tambahan:
 * 1) Verifikasi taksonomi & foto pembanding otomatis via /api/species-search (iNaturalist)
 * 2) Tombol Bagikan / Simpan gambar / Salin teks + catatan cakupan Lensa
 * Aman & aditif: hanya membaca DOM kartu hasil (#lensResult), #lensImage, dan window._lensLast.
 */
(function () {
  'use strict';
  var _inatCache = {};
  var _inatActiveKey = '';

  function toast(msg, kind){ try { if (typeof window.toast === 'function') { window.toast(msg, kind || 'ok'); return; } } catch (e) {} }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }

  function addScopeNote(){
    try {
      if (document.getElementById('lensScopeNote')) return;
      var anchor = document.getElementById('lensAction') || document.getElementById('lensResult');
      if (!anchor || !anchor.parentNode) return;
      var n = document.createElement('div');
      n.id = 'lensScopeNote';
      n.style.cssText = 'margin-top:10px;padding:10px 12px;border-radius:12px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);font-size:12.5px;line-height:1.5;color:#d9e8d9;';
      n.innerHTML = '\u2139\ufe0f <b>Lensa hanya mengenali flora, fauna, dan batuan.</b> Objek lain (mis. wajah, layar, tulisan, kendaraan, makanan) tidak akan dikenali.';
      anchor.parentNode.insertBefore(n, anchor.nextSibling);
    } catch (e) {}
  }

  function summaryText(res){
    try {
      var clone = res.cloneNode(true);
      var rm = clone.querySelectorAll('.lens-extra-bar, .lens-inat-card');
      for (var i = 0; i < rm.length; i++) rm[i].parentNode.removeChild(rm[i]);
      var txt = (clone.innerText || clone.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
      return 'Hasil Lensa Bawakaraeng (perkiraan AI)\n\n' + txt + '\n\n\u2014 Hasil perkiraan, perlu verifikasi ahli. Aplikasi Bawakaraeng.';
    } catch (e) { return 'Hasil Lensa Bawakaraeng (perkiraan AI)'; }
  }

  function photoSrc(){ var img = document.getElementById('lensImage'); return (img && img.getAttribute('src')) || ''; }

  function doCopy(res){
    var text = summaryText(res);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function(){ toast('Hasil disalin', 'ok'); }).catch(function(){ fallbackCopy(text); });
    } else { fallbackCopy(text); }
  }
  function fallbackCopy(text){
    try { var ta = document.createElement('textarea'); ta.value = text; ta.style.position='fixed'; ta.style.opacity='0'; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta); toast('Hasil disalin', 'ok'); }
    catch (e) { toast('Gagal menyalin', 'err'); }
  }

  function doShare(res){
    var text = summaryText(res);
    var src = photoSrc();
    function shareText(){ if (navigator.share) { navigator.share({ title: 'Hasil Lensa Bawakaraeng', text: text }).catch(function(){}); } else { doCopy(res); } }
    if (src && navigator.canShare) {
      fetch(src).then(function(r){ return r.blob(); }).then(function(b){
        var file = new File([b], 'lensa-bawakaraeng.jpg', { type: b.type || 'image/jpeg' });
        if (navigator.canShare({ files: [file] })) {
          navigator.share({ files: [file], title: 'Hasil Lensa Bawakaraeng', text: text }).catch(function(){ shareText(); });
        } else { shareText(); }
      }).catch(function(){ shareText(); });
    } else { shareText(); }
  }

  function wrapLines(ctx, text, maxW){
    var words = String(text).split(/\s+/), lines = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var test = cur ? cur + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = words[i]; } else { cur = test; }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function doSaveImage(res){
    try {
      var W = 1080, pad = 56, y = pad;
      var canvas = document.createElement('canvas'); canvas.width = W; canvas.height = 4000;
      var ctx = canvas.getContext('2d');
      ctx.fillStyle = '#0f2a1c'; ctx.fillRect(0, 0, W, 4000);
      ctx.fillStyle = '#7CFFB2'; ctx.font = 'bold 30px sans-serif';
      ctx.fillText('Lensa Bawakaraeng \u00b7 Perkiraan AI', pad, y + 10); y += 56;
      ctx.strokeStyle = 'rgba(255,255,255,.15)'; ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(W - pad, y); ctx.stroke(); y += 30;
      var img = document.getElementById('lensImage');
      if (img && img.complete && img.naturalWidth) {
        try { var iw = img.naturalWidth, ih = img.naturalHeight; var tw = W - pad * 2; var th = Math.min(Math.round(ih * (tw / iw)), 560); ctx.drawImage(img, pad, y, tw, th); y += th + 30; } catch (e) {}
      }
      var clone = res.cloneNode(true);
      var rm = clone.querySelectorAll('.lens-extra-bar, .lens-inat-card');
      for (var k = 0; k < rm.length; k++) rm[k].parentNode.removeChild(rm[k]);
      var raw = (clone.innerText || clone.textContent || '').trim();
      var blocks = raw.split(/\n+/).map(function(s){ return s.trim(); }).filter(Boolean);
      for (var i = 0; i < blocks.length; i++) {
        var isTitle = (i === 0);
        ctx.fillStyle = isTitle ? '#ffffff' : '#dbe9db';
        ctx.font = (isTitle ? 'bold 40px' : '26px') + ' sans-serif';
        var lines = wrapLines(ctx, blocks[i], W - pad * 2);
        for (var j = 0; j < lines.length; j++) { ctx.fillText(lines[j], pad, y); y += (isTitle ? 50 : 38); }
        y += 12;
      }
      y += pad;
      var outc = document.createElement('canvas'); outc.width = W; outc.height = Math.min(y, 4000);
      outc.getContext('2d').drawImage(canvas, 0, 0);
      var url = outc.toDataURL('image/png');
      var a = document.createElement('a'); a.href = url; a.download = 'lensa-bawakaraeng.png'; document.body.appendChild(a); a.click(); document.body.removeChild(a);
      toast('Gambar hasil disimpan', 'ok');
    } catch (e) { toast('Gagal menyimpan gambar', 'err'); }
  }

  function mkBtn(label){ var b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.style.cssText = 'flex:1;min-width:110px;padding:11px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.08);color:#eafff0;font-weight:600;font-size:13.5px;cursor:pointer;'; return b; }

  function buildBar(res){
    if (res.querySelector('.lens-extra-bar')) return;
    var bar = document.createElement('div'); bar.className = 'lens-extra-bar';
    bar.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;';
    var bShare = mkBtn('\ud83d\udce4 Bagikan');
    var bSave = mkBtn('\ud83d\udcbe Simpan gambar');
    var bCopy = mkBtn('\ud83d\udccb Salin teks');
    bShare.onclick = function(){ doShare(res); };
    bSave.onclick = function(){ doSaveImage(res); };
    bCopy.onclick = function(){ doCopy(res); };
    bar.appendChild(bShare); bar.appendChild(bSave); bar.appendChild(bCopy);
    res.appendChild(bar);
  }

  /* ====== Tahap 2: Verifikasi Taksonomi & Foto Pembanding iNaturalist ====== */
  function _pickBestMatch(results, sci, commonName){
    if (!Array.isArray(results) || !results.length) return null;
    var sLow = String(sci || '').trim().toLowerCase();
    var cLow = String(commonName || '').trim().toLowerCase();
    if (sLow) {
      for (var i = 0; i < results.length; i++) {
        if (String(results[i].scientific || '').toLowerCase() === sLow) return { item: results[i], exact: true };
      }
      var genus = sLow.split(/\s+/)[0];
      if (genus && genus.length >= 4) {
        for (var j = 0; j < results.length; j++) {
          if (String(results[j].scientific || '').toLowerCase().indexOf(genus) === 0) return { item: results[j], exact: false };
        }
      }
    }
    if (cLow) {
      for (var k = 0; k < results.length; k++) {
        if (String(results[k].name || '').toLowerCase().indexOf(cLow) >= 0) return { item: results[k], exact: false };
      }
    }
    for (var m = 0; m < results.length; m++) {
      if (results[m].photo) return { item: results[m], exact: false };
    }
    return { item: results[0], exact: false };
  }

  function _renderInatCard(res, match, origName){
    var card = res.querySelector('.lens-inat-card');
    if (!card) {
      card = document.createElement('div');
      card.className = 'lens-inat-card';
      var bar = res.querySelector('.lens-extra-bar');
      if (bar) res.insertBefore(card, bar);
      else res.appendChild(card);
    }
    if (!match || !match.item) {
      card.style.cssText = 'margin-top:10px;padding:9px 12px;border-radius:12px;border:1px solid rgba(56,242,138,.22);background:rgba(10,20,24,.55);font-size:12px;color:#9bb6a8;';
      card.textContent = '\ud83d\udd0d Belum ada foto pembanding iNaturalist untuk takson ini (tetap verifikasi ke ahli/petugas).';
      return;
    }
    var it = match.item;
    var badge = match.exact ? '\u2713 Terverifikasi iNaturalist' : '\u2139\ufe0f Referensi iNaturalist';
    var taxonUrl = it.id ? ('https://www.inaturalist.org/taxa/' + encodeURIComponent(String(it.id))) : '';
    var imgHtml = it.photo
      ? '<img src="' + esc(it.photo) + '" alt="Foto pembanding ' + esc(it.scientific || it.name) + '" loading="lazy" onerror="this.style.display=\'none\'" style="width:68px;height:68px;object-fit:cover;border-radius:10px;flex:none;border:1px solid rgba(56,242,138,.35)"/>'
      : '';
    var searchName = String(it.scientific || origName || it.name || '').replace(/'/g, '');
    card.style.cssText = 'margin-top:12px;padding:11px 12px;border-radius:12px;border:1px solid rgba(56,242,138,.35);background:rgba(9,20,24,.78);color:#e6f5ec;';
    card.innerHTML =
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px">' +
        '<span style="font-size:11px;font-weight:800;letter-spacing:.04em;color:#38f28a;text-transform:uppercase">' + badge + '</span>' +
        (it.rank ? '<span style="font-size:10.5px;padding:2px 7px;border-radius:999px;background:rgba(56,242,138,.12);color:#9ef5c3;text-transform:uppercase">' + esc(it.rank) + '</span>' : '') +
      '</div>' +
      '<div style="display:flex;gap:11px;align-items:center">' +
        imgHtml +
        '<div style="min-width:0;flex:1">' +
          '<div style="font-size:14px;font-weight:800;color:#f0fff5;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(it.name || origName) + '</div>' +
          (it.scientific ? '<div style="font-size:12px;font-style:italic;color:#9cc2af;margin-top:2px">' + esc(it.scientific) + '</div>' : '') +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:7px">' +
            (taxonUrl ? '<a href="' + taxonUrl + '" target="_blank" rel="noopener noreferrer" style="font-size:11.5px;font-weight:700;color:#38f28a;text-decoration:none;padding:4px 8px;border-radius:7px;border:1px solid rgba(56,242,138,.35);background:rgba(56,242,138,.1)">Buka iNaturalist \u2197</a>' : '') +
            (typeof window.lensSearchEnsiklopedia === 'function' ? '<button type="button" class="lens-inat-ency" style="font-size:11.5px;font-weight:700;color:#d6f5e3;padding:4px 8px;border-radius:7px;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.07);cursor:pointer">Cek Ensiklopedia</button>' : '') +
          '</div>' +
        '</div>' +
      '</div>';
    var encyBtn = card.querySelector('.lens-inat-ency');
    if (encyBtn) {
      encyBtn.onclick = function () {
        if (typeof window.lensSearchEnsiklopedia === 'function') window.lensSearchEnsiklopedia(origName || searchName);
      };
    }
  }

  function enrichWithInaturalist(res){
    var d = window._lensLast;
    if (!d || typeof d !== 'object') return;
    var cat = String(d.category || '');
    if (!/flora|fauna/i.test(cat)) return;
    var query = String(d.scientific || d.name || '').trim();
    if (!query || query.length < 3 || /belum bisa dipastikan|tidak yakin/i.test(query)) return;

    var key = query.toLowerCase();
    if (res.getAttribute('data-inat-key') === key && res.querySelector('.lens-inat-card')) return;
    res.setAttribute('data-inat-key', key);
    _inatActiveKey = key;

    if (Object.prototype.hasOwnProperty.call(_inatCache, key)) {
      _renderInatCard(res, _inatCache[key], d.name);
      return;
    }

    var card = res.querySelector('.lens-inat-card');
    if (!card) {
      card = document.createElement('div');
      card.className = 'lens-inat-card';
      var bar = res.querySelector('.lens-extra-bar');
      if (bar) res.insertBefore(card, bar);
      else res.appendChild(card);
    }
    card.style.cssText = 'margin-top:10px;padding:9px 12px;border-radius:12px;border:1px solid rgba(56,242,138,.22);background:rgba(10,20,24,.55);font-size:12px;color:#9bb6a8;';
    card.textContent = '\ud83d\udd0e Mencocokkan foto pembanding & taksonomi iNaturalist\u2026';

    var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function(){ ctrl.abort(); }, 7000) : null;
    fetch('/api/species-search?q=' + encodeURIComponent(query), {
      headers: { Accept: 'application/json' },
      signal: ctrl ? ctrl.signal : undefined
    }).then(function(r){
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function(payload){
      var best = _pickBestMatch(payload && payload.results, d.scientific, d.name);
      _inatCache[key] = best;
      if (_inatActiveKey === key) _renderInatCard(res, best, d.name);
    }).catch(function(){
      if (_inatActiveKey === key && card && card.parentNode) {
        card.textContent = '\ud83d\udcf6 Verifikasi iNaturalist butuh sinyal internet (hasil AI lokal tetap tersimpan).';
      }
    }).finally(function(){ if (timer) clearTimeout(timer); });
  }

  function checkResult(){
    var res = document.getElementById('lensResult');
    if (!res) return;
    var txt = res.innerText || res.textContent || '';
    if (txt.indexOf('Keyakinan') !== -1) {
      buildBar(res);
      enrichWithInaturalist(res);
    }
  }

  function init(){
    addScopeNote();
    var res = document.getElementById('lensResult');
    if (res && window.MutationObserver) { new MutationObserver(function(){ checkResult(); }).observe(res, { childList: true, subtree: true }); }
    checkResult();
    var tries = 0; var t = setInterval(function(){ addScopeNote(); checkResult(); if (++tries > 20) clearInterval(t); }, 800);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
