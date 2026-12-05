/* Shared config + helpers for the Coalfield Trade Expo site */
var CTE = window.CTE || {};
CTE.API_URL = CTE.API_URL || '';           // set in config.js once the backend is deployed
CTE.SITE_URL = CTE.SITE_URL || (/github\.io$/.test(location.hostname) ? location.origin + location.pathname.replace(/[^/]*$/, '') : location.href.split('?')[0]);

CTE.esc = function (s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
};

CTE.PARAMS = CTE.PARAMS || (function () { var o = {}; try { new URLSearchParams(location.search).forEach(function (v, k) { o[k] = v; }); } catch (e) {} return o; })();

CTE.api = function (payload) {
  var onRun = window.google && google.script && google.script.run;
  if (onRun) {
    return new Promise(function (res, rej) {
      google.script.run
        .withSuccessHandler(function (j) {
          if (!j || !j.ok) { var e = new Error((j && j.error) || 'Something went wrong. Please try again.'); e.server = true; rej(e); } else res(j);
        })
        .withFailureHandler(function (err) {
          var e = new Error('Could not reach the server. Please check your internet and try again.');
          e.server = false; e.detail = err; rej(e);
        })
        .api(payload);
    });
  }
  if (!CTE.API_URL) {
    var e = new Error('Registration is being switched on. Please try again in a few minutes.');
    e.server = true;
    return Promise.reject(e);
  }
  return fetch(CTE.API_URL, { method: 'POST', body: JSON.stringify(payload), redirect: 'follow' })
    .then(function (r) { return r.json(); })
    .then(function (j) {
      if (!j || !j.ok) { var e = new Error((j && j.error) || 'Something went wrong. Please try again.'); e.server = true; throw e; }
      return j;
    });
};

/* Keeps the address bar in step (top window when running inside Google Apps Script) */
CTE.setQuery = function (obj) {
  try {
    if (window.google && google.script && google.script.history) { google.script.history.replace(null, obj, ''); return; }
    var q = new URLSearchParams(obj).toString();
    history.replaceState(null, '', q ? '?' + q : location.pathname);
  } catch (e) {}
};

CTE.openTab = function (url) {
  var w = null;
  try { w = window.open(url, '_blank', 'noopener'); } catch (e) {}
  if (!w) { try { window.top.location.href = url; } catch (e) { location.href = url; } }
};

CTE.store = {
  get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  del: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
};

CTE.loadImg = function (src) {
  return new Promise(function (res) {
    var i = new Image();
    i.onload = function () { res(i); };
    i.onerror = function () { res(null); };
    i.src = src;
  });
};

/* Draws the QR for `text` onto a canvas context */
CTE.drawQR = function (ctx, text, x, y, size) {
  var q = QRLib.make(text), n = q.n, quiet = 2, cell = size / (n + quiet * 2);
  ctx.fillStyle = '#fff';
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = '#111';
  for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) {
    if (q.dark(r, c)) ctx.fillRect(Math.floor(x + (c + quiet) * cell), Math.floor(y + (r + quiet) * cell), Math.ceil(cell), Math.ceil(cell));
  }
};

/* Builds the full visitor pass as a canvas (1080 x 1560) */
CTE.passCanvas = function (pass) {
  var W = 1080, H = 1560;
  return Promise.all([
    CTE.loadImg(window.CTE_IMG.rcc), CTE.loadImg(window.CTE_IMG.expo), CTE.loadImg(window.CTE_IMG['qgreen-mark']),
    Promise.race([new Promise(function (r) { setTimeout(r, 2000); }), document.fonts && document.fonts.load ? Promise.all([document.fonts.load('800 50px Montserrat'), document.fonts.load('600 28px Montserrat')]).catch(function () {}) : Promise.resolve()])
  ]).then(function (imgs) {
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var x = cv.getContext('2d');
    var F = function (w, s) { return w + ' ' + s + 'px Montserrat, Inter, Arial, sans-serif'; };
    var fit = function (text, weight, size, maxW) {
      do { x.font = F(weight, size); size -= 2; } while (x.measureText(text).width > maxW && size > 22);
    };
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#eaf3fc'; x.fillRect(0, 0, W, 270);
    // logos
    if (imgs[0]) x.drawImage(imgs[0], 150, 28, 210, 216);
    if (imgs[1]) x.drawImage(imgs[1], 650, 32, 210, 210);
    x.save(); x.translate(510, 136); x.rotate(-Math.PI / 2);
    x.strokeStyle = '#1b2150'; x.lineWidth = 3; x.beginPath();
    if (x.roundRect) x.roundRect(-95, -24, 190, 48, 10); else x.rect(-95, -24, 190, 48);
    x.stroke();
    x.fillStyle = '#1b2150'; x.font = F('800', 24); x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('PRESENTS', 0, 2); x.restore();
    // bands
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = '#e31e24'; x.fillRect(0, 270, W, 100);
    x.fillStyle = '#fff'; x.font = F('800', 50); x.fillText('COALFIELD TRADE EXPO 2026', W / 2, 322);
    x.fillStyle = '#2e3192'; x.fillRect(0, 370, W, 74);
    x.fillStyle = '#ffe500'; x.font = F('800', 34); x.fillText('VISITOR PASS  ·  FREE ENTRY', W / 2, 409);
    // name + company
    x.fillStyle = '#1f2a7a'; fit(pass.name, '800', 62, W - 120); x.fillText(pass.name, W / 2, 512);
    if (pass.company) { x.fillStyle = '#5a6390'; fit(pass.company, '600', 38, W - 140); x.fillText(pass.company, W / 2, 578); }
    // QR
    x.fillStyle = '#d9e1f2'; x.fillRect(272, 628, 536, 536);
    CTE.drawQR(x, pass.id, 280, 636, 520);
    x.fillStyle = '#1b2150'; x.font = F('800', 54);
    if ('letterSpacing' in x) x.letterSpacing = '6px';
    x.fillText(pass.id, W / 2, 1222);
    if ('letterSpacing' in x) x.letterSpacing = '0px';
    x.fillStyle = '#5a6390'; x.font = F('600', 28); x.fillText('Show this QR code at the entry gate', W / 2, 1272);
    // info strip
    x.fillStyle = '#2e3192'; x.fillRect(0, 1316, W, 150);
    x.fillStyle = '#ffe500'; x.font = F('800', 34); x.fillText('17th – 20th December 2026', W / 2, 1360);
    x.fillStyle = '#fff'; x.font = F('600', 28); x.fillText('3:00 PM – 8:00 PM', W / 2, 1402);
    x.fillText('Rajbari Ground, Searsole, Raniganj, West Bengal', W / 2, 1440);
    // title sponsor
    x.fillStyle = '#5a6390'; x.font = F('800', 20); x.textAlign = 'right'; x.fillText('TITLE SPONSOR', 480, 1514);
    if (imgs[2]) x.drawImage(imgs[2], 500, 1490, 281, 48);
    x.fillStyle = '#e31e24'; x.fillRect(0, H - 10, W, 10);
    return cv;
  });
};

CTE.icons = {
  cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
  wa: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3z"/></svg>',
  dl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0l-5-5m5 5l5-5M4 21h16"/></svg>'
};
