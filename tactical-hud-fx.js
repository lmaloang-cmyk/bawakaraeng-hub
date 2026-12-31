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

    var W = 0, H = 0, dpr = Math.min(2, window.devicePixelRatio || 1);
    var drops = [], motes = [], mist = [], flash = 0, lastFlash = 0;

    function resize() {
      var r = hero.getBoundingClientRect();
      W = Math.max(1, Math.round(r.width));
      H = Math.max(1, Math.round(r.height));
      cvs.width = W * dpr;
      cvs.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function seed() {
      drops = [];
      for (var i = 0; i < 62; i++) {
        drops.push({ x: Math.random() * 600, y: Math.random() * 320, l: 10 + Math.random() * 14, v: 5.5 + Math.random() * 4.5, a: 0.18 + Math.random() * 0.34 });
      }
      motes = [];
      for (var j = 0; j < 26; j++) {
        motes.push({ x: Math.random() * 600, y: Math.random() * 320, r: 0.8 + Math.random() * 1.6, vx: 0.12 + Math.random() * 0.28, vy: -0.08 - Math.random() * 0.18, a: 0.16 + Math.random() * 0.36 });
      }
      mist = [];
      for (var k = 0; k < 5; k++) {
        mist.push({ x: Math.random() * 520, y: 0.35 + k * 0.13, w: 150 + Math.random() * 120, v: 0.2 + Math.random() * 0.22, a: 0.06 + Math.random() * 0.07 });
      }
    }

    resize();
    seed();
    window.addEventListener('resize', resize);

    var raf = 0;
    function frame(ts) {
      if (document.hidden) { raf = requestAnimationFrame(frame); return; }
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
        if (mode === 'storm' && ts - lastFlash > 4200 && Math.random() < 0.015) {
          flash = 0.28;
          lastFlash = ts;
        }
        if (flash > 0.01) {
          ctx.fillStyle = 'rgba(200,255,230,' + flash.toFixed(3) + ')';
          ctx.fillRect(0, 0, W, H);
          flash *= 0.84;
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
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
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
    var box = document.createElement('button');
    box.id = 'tacThemeSwitch';
    box.type = 'button';
    var classic = isClassic();
    box.style.cssText = 'display:flex;align-items:center;justify-content:space-between;width:100%;margin:12px 0;padding:12px 14px;border-radius:10px;border:1px solid rgba(56,242,138,.4);background:rgba(9,16,21,.9);color:#e6f5ec;font:700 12px/1.3 ui-monospace,Consolas,monospace;cursor:pointer';
    if (classic) {
      box.style.background = '#ffffff';
      box.style.color = '#141a2c';
      box.style.borderColor = '#d8e0ee';
    }
    box.innerHTML = '<span>🎨 Tampilan UI</span><span>' + (classic ? 'Classic → Tactical' : 'Tactical 2027 → Classic') + '</span>';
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
