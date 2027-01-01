/* tactical-hud-fx.js — 2027 Special Forces Field HUD FX Engine
 * Zero-dependency, GPU-friendly, respects prefers-reduced-motion & pauses when hidden.
 * 1) Live animated tactical mountain weather (<canvas>) inside #herox matching BMKG #wDesc
 * 2) Subtle rotating radar sweep + corner reticle + live telemetry tag inside #herox
 * 3) Crisp military-grade SVG icons replacing consumer emojis on .home-action tiles
 */
(function () {
  'use strict';

  var REDUCED = false;
  try { REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { }

  /* ================= 1. TACTICAL SVG ICONS FOR HOME ACTIONS ================= */
  var TAC_ICONS = {
    permit: '<svg viewBox="0 0 24 24" class="tac-svg" aria-hidden="true"><path d="M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4V7Z"/><path d="M9 9h6M9 12h4M9 15h6"/></svg>',
    route: '<svg viewBox="0 0 24 24" class="tac-svg" aria-hidden="true"><path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3V6Z"/><path d="M9 3v15M15 6v15"/><circle cx="12" cy="11" r="1.6" fill="currentColor" stroke="none"/></svg>',
    offline: '<svg viewBox="0 0 24 24" class="tac-svg" aria-hidden="true"><path d="M12 3v11m0 0-4-4m4 4 4-4"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg>',
    report: '<svg viewBox="0 0 24 24" class="tac-svg" aria-hidden="true"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="3.5"/><path d="M12 7v2M12 15v2M7 12h2M15 12h2"/></svg>',
    tracking: '<svg viewBox="0 0 24 24" class="tac-svg" aria-hidden="true"><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="6.5"/><path d="M12 12l4.2-4.2"/></svg>',
    emergency: '<svg viewBox="0 0 24 24" class="tac-svg tac-svg-red" aria-hidden="true"><path d="M12 3l9 16H3L12 3Z"/><path d="M12 9v4M12 16h.01"/></svg>'
  };

  function upgradeActionIcons() {
    Object.keys(TAC_ICONS).forEach(function (cls) {
      var el = document.querySelector('.home-action.' + cls + ' > span:first-child');
      if (!el || el.getAttribute('data-tac') === '1') return;
      el.innerHTML = TAC_ICONS[cls];
      el.classList.add('tac-ic-wrap');
      el.setAttribute('data-tac', '1');
    });
  }

  /* ================= 2. LIVE MOUNTAIN WEATHER & RADAR CANVAS ================= */
  function detectMode(txt) {
    var s = String(txt || '').toLowerCase();
    if (/petir|badai|kilat|storm|thunder/.test(s)) return 'storm';
    if (/hujan|gerimis|rain|shower/.test(s)) return 'rain';
    if (/kabut|berawan|mendung|fog|mist|cloud/.test(s)) return 'fog';
    return 'clear';
  }

  function initHeroFx() {
    var hero = document.getElementById('herox');
    if (!hero || document.getElementById('tacHudLayer')) return;

    /* Corner reticle + radar sweep + telemetry stamp */
    var hud = document.createElement('div');
    hud.id = 'tacHudLayer';
    hud.setAttribute('aria-hidden', 'true');
    hud.innerHTML =
      '<canvas id="tacWxCanvas"></canvas>' +
      '<div class="tac-radar"></div>' +
      '<i class="tac-brk tl"></i><i class="tac-brk tr"></i><i class="tac-brk bl"></i><i class="tac-brk br"></i>' +
      '<div class="tac-wx-pill" id="tacWxMode">SECTOR · BWK-01 · CLEAR</div>';
    hero.insertBefore(hud, hero.querySelector('.hx-top'));

    var cvs = document.getElementById('tacWxCanvas');
    var ctx = cvs && cvs.getContext ? cvs.getContext('2d') : null;
    var modePill = document.getElementById('tacWxMode');
    var mode = 'clear';

    function updateMode() {
      var descEl = document.getElementById('wDesc');
      var next = detectMode(descEl ? descEl.textContent : '');
      mode = next;
      if (modePill) {
        var label = next === 'storm' ? 'ALERT · STORM' : next === 'rain' ? 'METEO · RAIN' : next === 'fog' ? 'VIS · THERMAL FOG' : 'SECTOR · CLEAR';
        modePill.textContent = 'BWK-01 // ' + label;
        modePill.setAttribute('data-mode', next);
      }
      hero.setAttribute('data-wx-mode', next);
    }

    updateMode();
    var wDesc = document.getElementById('wDesc');
    if (wDesc && window.MutationObserver) {
      new MutationObserver(updateMode).observe(wDesc, { childList: true, characterData: true, subtree: true });
    }

    if (!ctx || REDUCED) return;

    var W = 0, H = 0, dpr = Math.min(1.5, window.devicePixelRatio || 1);
    var drops = [], motes = [], mist = [], flash = 0, lastFlash = 0;

    function resize() {
      var r = hero.getBoundingClientRect();
      W = Math.max(1, Math.round(r.width));
      H = Math.max(1, Math.round(r.height));
      cvs.width = Math.round(W * dpr);
      cvs.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function seed() {
      var compact = (W && W < 480);
      var nDrops = compact ? 38 : 56;
      var nMotes = compact ? 18 : 24;
      var nMist = compact ? 4 : 5;
      drops = [];
      for (var i = 0; i < nDrops; i++) {
        drops.push({ x: Math.random() * 600, y: Math.random() * 320, l: 10 + Math.random() * 14, v: 6.5 + Math.random() * 5, a: 0.18 + Math.random() * 0.34 });
      }
      motes = [];
      for (var j = 0; j < nMotes; j++) {
        motes.push({ x: Math.random() * 600, y: Math.random() * 320, r: 0.8 + Math.random() * 1.6, vx: 0.16 + Math.random() * 0.32, vy: -0.1 - Math.random() * 0.2, a: 0.16 + Math.random() * 0.36 });
      }
      mist = [];
      for (var k = 0; k < nMist; k++) {
        mist.push({ x: Math.random() * 520, y: 0.35 + k * 0.14, w: 150 + Math.random() * 120, v: 0.25 + Math.random() * 0.26, a: 0.06 + Math.random() * 0.07 });
      }
    }

    resize();
    seed();
    window.addEventListener('resize', resize);

    /* Hemat baterai HP: jeda total RAF & animasi radar saat hero tidak tampak / tab tersembunyi,
       serta batasi render kanvas ke ~24 FPS (42ms) agar CPU/GPU tetap dingin di lapangan. */
    var raf = 0, lastDraw = 0, heroVisible = true;
    var FRAME_MS = 42;

    function isActive() {
      return !document.hidden && heroVisible && hero.offsetParent !== null;
    }

    function syncRunState() {
      if (isActive()) {
        hero.classList.remove('tac-paused');
        if (!raf) raf = requestAnimationFrame(frame);
      } else {
        hero.classList.add('tac-paused');
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
      }
    }

    function frame(ts) {
      if (!isActive()) {
        hero.classList.add('tac-paused');
        raf = 0;
        return;
      }
      raf = requestAnimationFrame(frame);
      if (lastDraw && (ts - lastDraw) < FRAME_MS) return;
      lastDraw = ts;

      ctx.clearRect(0, 0, W, H);

      /* subtle scan sweep bar */
      var sy = (ts * 0.045) % (H + 40) - 20;
      var sg = ctx.createLinearGradient(0, sy - 18, 0, sy + 4);
      sg.addColorStop(0, 'rgba(56,242,138,0)');
      sg.addColorStop(1, 'rgba(56,242,138,0.08)');
      ctx.fillStyle = sg;
      ctx.fillRect(0, sy - 18, W, 22);

      if (mode === 'rain' || mode === 'storm') {
        ctx.lineWidth = 1;
        for (var i = 0; i < drops.length; i++) {
          var d = drops[i];
          d.y += d.v;
          d.x -= d.v * 0.22;
          if (d.y > H + 16) { d.y = -16; d.x = Math.random() * (W + 80); }
          if (d.x < -20) d.x = W + 20;
          ctx.strokeStyle = mode === 'storm' ? ('rgba(130,255,195,' + (d.a + 0.12) + ')') : ('rgba(56,242,138,' + d.a + ')');
          ctx.beginPath();
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x + d.l * 0.22, d.y - d.l);
          ctx.stroke();
        }
        if (mode === 'storm' && ts - lastFlash > 4200 && Math.random() < 0.025) {
          flash = 0.28;
          lastFlash = ts;
        }
        if (flash > 0.01) {
          ctx.fillStyle = 'rgba(200,255,230,' + flash.toFixed(3) + ')';
          ctx.fillRect(0, 0, W, H);
          flash *= 0.8;
        }
      } else if (mode === 'fog') {
        for (var k = 0; k < mist.length; k++) {
          var m = mist[k];
          m.x += m.v;
          if (m.x - m.w > W) m.x = -m.w;
          var my = m.y * H;
          var mg = ctx.createRadialGradient(m.x, my, 10, m.x, my, m.w);
          mg.addColorStop(0, 'rgba(170,255,215,' + (m.a * 1.4).toFixed(3) + ')');
          mg.addColorStop(1, 'rgba(170,255,215,0)');
          ctx.fillStyle = mg;
          ctx.fillRect(0, Math.max(0, my - 70), W, 140);
        }
      } else {
        /* Clear: shimmering atmospheric lidar particles */
        for (var j = 0; j < motes.length; j++) {
          var p = motes[j];
          p.x += p.vx;
          p.y += p.vy;
          if (p.x > W + 8) p.x = -8;
          if (p.y < -8) { p.y = H + 8; p.x = Math.random() * W; }
          ctx.fillStyle = 'rgba(56,242,138,' + p.a + ')';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    if (typeof IntersectionObserver !== 'undefined') {
      try {
        new IntersectionObserver(function (entries) {
          heroVisible = !!(entries && entries[0] && entries[0].isIntersecting);
          syncRunState();
        }, { threshold: 0.05 }).observe(hero);
      } catch (e) {}
    }
    document.addEventListener('visibilitychange', syncRunState);
    syncRunState();
  }

  function isClassic() {
    try { return localStorage.getItem('bwkVisualTheme') === 'classic'; } catch (e) { return false; }
  }

  window.toggleVisualTheme = function () {
    var next = isClassic() ? 'tactical' : 'classic';
    try { localStorage.setItem('bwkVisualTheme', next); } catch (e) { }
    var link = document.getElementById('tacThemeCss');
    if (link) link.disabled = (next === 'classic');
    window.location.reload();
  };

  function injectThemeSwitcher() {
    var host = document.getElementById('profil');
    if (!host || document.getElementById('tacThemeSwitch')) return;
    if (!document.getElementById('tacThemeSwitchCss')) {
      var st = document.createElement('style');
      st.id = 'tacThemeSwitchCss';
      st.textContent =
        '.rm-switch{position:relative;display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;margin:12px 0;padding:12px 13px;border-radius:11px;cursor:pointer;text-align:left;transition:transform .14s ease,border-color .18s ease,box-shadow .18s ease;overflow:hidden;font-family:ui-monospace,"Cascadia Mono","SF Mono","Roboto Mono",Consolas,monospace}' +
        '.rm-switch:active{transform:scale(.982)}' +
        '.rm-switch.is-tac{background:linear-gradient(145deg,#0f1d24 0%,#081015 62%,#0c1f1a 100%);border:1px solid rgba(56,242,138,.48);color:#e6f5ec;box-shadow:inset 0 1px 0 rgba(56,242,138,.18),0 10px 26px rgba(0,0,0,.55),0 0 18px rgba(56,242,138,.12)}' +
        '.rm-switch.is-tac::before{content:"";position:absolute;left:0;top:10px;bottom:10px;width:3px;border-radius:0 3px 3px 0;background:#38f28a;box-shadow:0 0 10px rgba(56,242,138,.85)}' +
        '.rm-switch.is-classic{background:linear-gradient(145deg,#ffffff 0%,#f3f7f5 100%);border:1px solid #cfe0d8;color:#14202c;box-shadow:0 6px 18px rgba(15,35,30,.08)}' +
        '.rm-left{display:flex;align-items:center;gap:10px;min-width:0;flex:1}' +
        '.rm-ic{flex:none;width:36px;height:36px;border-radius:9px;display:inline-flex;align-items:center;justify-content:center}' +
        '.rm-switch.is-tac .rm-ic{background:rgba(56,242,138,.1);border:1px solid rgba(56,242,138,.42);color:#38f28a;box-shadow:inset 0 0 12px rgba(56,242,138,.14)}' +
        '.rm-switch.is-classic .rm-ic{background:#e7f5ee;border:1px solid #b8decb;color:#157347}' +
        '.rm-ic svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}' +
        '.rm-meta{min-width:0;display:flex;flex-direction:column;gap:2px}' +
        '.rm-title{display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;line-height:1.2}' +
        '.rm-led{width:7px;height:7px;border-radius:50%;flex:none}' +
        '.rm-switch.is-tac .rm-led{background:#38f28a;box-shadow:0 0 8px #38f28a}' +
        '.rm-switch.is-classic .rm-led{background:#94a3b8}' +
        '.rm-sub{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;font-size:11px;font-weight:600;opacity:.76;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
        '.rm-rail{flex:none;display:inline-flex;align-items:center;gap:2px;padding:3px;border-radius:8px;font-size:9.5px;font-weight:800;letter-spacing:.05em;text-transform:uppercase}' +
        '.rm-switch.is-tac .rm-rail{background:rgba(4,9,13,.88);border:1px solid rgba(56,242,138,.3)}' +
        '.rm-switch.is-classic .rm-rail{background:#e6eeea;border:1px solid #cddbd4}' +
        '.rm-opt{padding:5px 7px;border-radius:6px;line-height:1;transition:all .16s ease}' +
        '.rm-switch.is-tac .rm-opt{color:#6f9080}' +
        '.rm-switch.is-tac .rm-opt.on{background:linear-gradient(135deg,rgba(56,242,138,.26),rgba(22,115,71,.42));color:#e9fff2;border:1px solid rgba(56,242,138,.65);box-shadow:0 0 10px rgba(56,242,138,.24)}' +
        '.rm-switch.is-classic .rm-opt{color:#64748b}' +
        '.rm-switch.is-classic .rm-opt.on{background:#126b57;color:#fff;box-shadow:0 2px 6px rgba(18,107,87,.25)}' +
        '@media (max-width:380px){.rm-switch{padding:10px 10px;gap:8px}.rm-ic{width:32px;height:32px}.rm-title{font-size:11.5px}.rm-opt{padding:4px 6px;font-size:9px}}';
      document.head.appendChild(st);
    }
    var classic = isClassic();
    var box = document.createElement('button');
    box.id = 'tacThemeSwitch';
    box.type = 'button';
    box.className = 'rm-switch ' + (classic ? 'is-classic' : 'is-tac');
    box.setAttribute('aria-pressed', classic ? 'false' : 'true');
    box.setAttribute('aria-label', 'Rangers Mode: ganti tema antara Tactical Gear dan Classic');
    var gearSvg =
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
        '<path d="M12 2.8 19.2 6v5.7c0 4.6-3 8.4-7.2 9.8-4.2-1.4-7.2-5.2-7.2-9.8V6L12 2.8Z"/>' +
        '<circle cx="12" cy="11.5" r="2.7"/>' +
        '<path d="M12 6.8v1.5M12 14.7v1.5M7.3 11.5h1.5M15.2 11.5h1.5"/>' +
      '</svg>';
    box.innerHTML =
      '<span class="rm-left">' +
        '<span class="rm-ic">' + gearSvg + '</span>' +
        '<span class="rm-meta">' +
          '<span class="rm-title"><i class="rm-led"></i>Rangers Mode</span>' +
          '<span class="rm-sub">' + (classic ? 'Classic · Ketuk ganti' : 'Aktif · Ketuk ganti') + '</span>' +
        '</span>' +
      '</span>' +
      '<span class="rm-rail" aria-hidden="true">' +
        '<span class="rm-opt' + (!classic ? ' on' : '') + '">Tactical Gear</span>' +
        '<span class="rm-opt' + (classic ? ' on' : '') + '">Classic</span>' +
      '</span>';
    box.onclick = window.toggleVisualTheme;
    host.insertBefore(box, host.firstChild);
  }

  function boot() {
    injectThemeSwitcher();
    if (isClassic()) return;
    upgradeActionIcons();
    initHeroFx();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
