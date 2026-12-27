/* เซียมซีกู้หน้า ปี 2570 — everything runs in the browser; no data leaves the device except anonymous event counts. */
(function () {
  'use strict';
  var SITE = 'https://siamsi.fa.fan';
  var BANK = window.BANK || [];
  var N = BANK.length;
  var $ = function (id) { return document.getElementById(id); };
  var q = new URLSearchParams(location.search);
  var LIVE = location.hostname === 'siamsi.fa.fan' && !q.has('nc');

  // ---------- anonymous counters (no IDs, no names) ----------
  function hit(e, once) {
    if (!LIVE) return;
    try {
      if (once) { var k = 'ss_' + e; if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, '1'); }
      fetch('https://abacus.jasoncameron.dev/hit/fafan-siamsi/' + e, { keepalive: true }).catch(function () {});
    } catch (_) {}
  }

  // ---------- helpers ----------
  function cleanName(s) {
    s = String(s || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim();
    return Array.from(s).slice(0, 16).join('');
  }
  function fill(s, name) { return s.split('{n}').join(name); }
  function slip(no) { var b = BANK[no - 1]; return b && { no: no, cat: b[0], t: b[1], p: b[2], f: b[3], k: b[4] }; }
  function shareUrl(no, name) { return SITE + '/s/' + no + '/' + (name && name !== 'คุณ' ? '?n=' + encodeURIComponent(name) : ''); }
  function toast(msg) { var t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('on'); }, 1800); }
  var inApp = /Line\/|FBAN|FBAV|FB_IAB|Instagram|TikTok|musical_ly|BytedanceWebview/i.test(navigator.userAgent);

  // ---------- Thai line breaking for canvas ----------
  var seg = (window.Intl && Intl.Segmenter) ? new Intl.Segmenter('th', { granularity: 'word' }) : null;
  var OPEN = /^[“‘("'(]$/, CLOSE = /^[”’)"'.,!?…]+$/;
  function pieces(text) {
    var raw = rawPieces(text), out = [];
    for (var i = 0; i < raw.length; i++) {
      var p = raw[i];
      if (CLOSE.test(p) && out.length && !/\s$/.test(out[out.length - 1])) { out[out.length - 1] += p; continue; }
      if (OPEN.test(p) && i + 1 < raw.length) { raw[i + 1] = p + raw[i + 1]; continue; }
      out.push(p);
    }
    return out;
  }
  function rawPieces(text) {
    if (seg) return Array.from(seg.segment(text), function (s) { return s.segment; });
    // fallback: break after spaces, else per base character (keep combining marks with their base)
    var out = [], cur = '';
    Array.from(text).forEach(function (ch) {
      if (/[ัิ-ฺ็-๎]/.test(ch) || /[ะาำๅ]/.test(ch)) { cur += ch; return; }
      if (cur) out.push(cur);
      cur = ch;
    });
    if (cur) out.push(cur);
    return out;
  }
  function wrap(ctx, text, maxW) {
    var lines = [], line = '';
    pieces(text).forEach(function (p) {
      var test = line + p;
      if (ctx.measureText(test).width <= maxW || !line) { line = test; return; }
      if (ctx.measureText(p).width > maxW) { // very long token: split by chars
        Array.from(p).forEach(function (c) {
          if (ctx.measureText(line + c).width > maxW && line) { lines.push(line); line = c; } else line += c;
        });
        return;
      }
      lines.push(line.replace(/\s+$/, ''));
      line = p.replace(/^\s+/, '');
    });
    if (line) lines.push(line.replace(/\s+$/, ''));
    // no one-word orphan on the last line: pull words down from the line above while it still fits
    var n = lines.length;
    if (n >= 2 && Array.from(lines[n - 1]).length < 7) {
      var prev = pieces(lines[n - 2]);
      while (prev.length > 1 && Array.from(lines[n - 1]).length < 7) {
        var mv = prev.pop(), cand = (mv + lines[n - 1]);
        if (ctx.measureText(cand).width > maxW) { prev.push(mv); break; }
        lines[n - 1] = cand.replace(/^\s+/, ''); lines[n - 2] = prev.join('').replace(/\s+$/, '');
      }
    }
    return lines;
  }
  var F = function (w, px) { return w + ' ' + px + 'px Kanit, sans-serif'; };

  // ---------- drawing (v2: flat sticker style, one bold colour per life area) ----------
  var PAL = {
    'งาน': ['#2F5BFF', '#FFE14D', '#FFFFFF'], 'ครอบครัว': ['#FF7A1A', '#1E1410', '#1E1410'], 'ความรัก': ['#FF4F8B', '#FFF4A3', '#FFFFFF'],
    'วัยรุ่น': ['#7C4DFF', '#C6FF4D', '#FFFFFF'], 'โซเชียล': ['#00A99D', '#FFF16B', '#FFFFFF'], 'ปีใหม่': ['#D7102E', '#FFD54A', '#FFFFFF'],
    'กิน': ['#FFB020', '#2A1A12', '#2A1A12'], 'ในเมือง': ['#12A150', '#FFF16B', '#FFFFFF'], 'เพื่อน': ['#FF5A36', '#FFF4A3', '#FFFFFF'],
    'เงิน': ['#23232E', '#F2C14E', '#FFFFFF']
  };
  var INK = '#16110E';
  function pal(cat) { return PAL[cat] || PAL['ปีใหม่']; }
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function boxShadow(ctx, x, y, w, h, r, fill, off) {
    ctx.fillStyle = INK; rr(ctx, x + off, y + off, w, h, r); ctx.fill();
    ctx.fillStyle = fill; rr(ctx, x, y, w, h, r); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 6; rr(ctx, x, y, w, h, r); ctx.stroke();
  }
  function sticker(ctx, cx, cy, text, px, fill, color, rot) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot || 0); ctx.font = F(800, px);
    var w = ctx.measureText(text).width + px * 1.1, h = px * 1.75;
    boxShadow(ctx, -w / 2, -h / 2, w, h, h / 2, fill, 7);
    ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.fillText(text, 0, px * 0.36);
    ctx.restore();
  }
  function tube(ctx, cx, top, sc, col) { // fortune-stick cylinder (round tube, many thin sticks), flat with ink outline
    ctx.save(); ctx.translate(cx, top); ctx.scale(sc, sc); ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.lineJoin = 'round';
    var sticks = [[-78, 70, -0.16], [-60, 40, -0.12], [-42, 22, -0.08], [-24, 10, -0.05], [-8, 30, -0.02], [26, 18, 0.04], [44, 34, 0.08], [62, 50, 0.12], [80, 76, 0.16]];
    sticks.forEach(function (st) { ctx.save(); ctx.translate(st[0] * 0.8, 210); ctx.rotate(st[2]); ctx.fillStyle = '#F6E3B4'; rr(ctx, -8, st[1] - 210, 16, 260, 6); ctx.fill(); ctx.stroke(); ctx.restore(); });
    ctx.save(); ctx.translate(8, 210); ctx.rotate(0.01); ctx.fillStyle = '#FFE14D'; rr(ctx, -9, -250, 18, 300, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#D7102E'; rr(ctx, -9, -250, 18, 50, 6); ctx.fill(); ctx.stroke(); ctx.restore();
    // body: straight cylinder with elliptical rim
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-100, 200); ctx.lineTo(-100, 470); ctx.ellipse(0, 470, 100, 26, 0, Math.PI, 0, true); ctx.lineTo(100, 200); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#FFE14D';
    [250, 410].forEach(function (yy) { ctx.beginPath(); ctx.moveTo(-100, yy); ctx.ellipse(0, yy, 100, 26, 0, Math.PI, 0, true); ctx.lineTo(100, yy + 22); ctx.ellipse(0, yy + 22, 100, 26, 0, 0, Math.PI, false); ctx.closePath(); ctx.fill(); ctx.stroke(); });
    ctx.fillStyle = '#5E0910'; ctx.beginPath(); ctx.ellipse(0, 200, 100, 26, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  function fitTitle(ctx, text, maxW, start, min, maxLines, oneLineMin) {
    if (oneLineMin) for (var q1 = start; q1 >= oneLineMin; q1 -= 2) { ctx.font = F(800, q1); if (ctx.measureText(text).width <= maxW) return { px: q1, lines: [text] }; }
    for (var px = start; px >= min; px -= 2) { ctx.font = F(800, px); var l = wrap(ctx, text, maxW); if (l.length <= maxLines) return { px: px, lines: l }; }
    ctx.font = F(800, min); return { px: min, lines: wrap(ctx, text, maxW) };
  }
  // split the fix into body + punch (the last phrase after a space; at least ~8 chars)
  function splitPunch(f) {
    var parts = f.split(' '), punch = parts.pop();
    var open = function (x) { return (x.match(/“/g) || []).length - (x.match(/”/g) || []).length; };
    while (parts.length && (Array.from(punch).length < 9 || open(punch) < 0)) punch = parts.pop() + ' ' + punch;
    return [parts.join(' '), punch];
  }

  function drawStory(s, name) {
    var W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H;
    var ctx = c.getContext('2d'), P = pal(s.cat), who = name || 'คุณ';
    ctx.fillStyle = P[0]; ctx.fillRect(0, 0, W, H);
    // faint big number in the background
    // measure first, then centre the block between the story's top bar and the footer
    var nm = fitTitle(ctx, who, W - 200, 120, 60, 1, 60), t = fitTitle(ctx, '“' + s.t + '”', W - 150, 112, 64, 2, 84);
    var ty = 545 + t.px * 1.08, top = ty + (t.lines.length - 1) * t.px * 1.08 + 60;
    var X = 70, CW = W - 140, inW = CW - 100, x0 = X + 50;
    var p = fill(s.p, who), fp = splitPunch(fill(s.f, who)), k = fill(s.k, who), L;
    for (var px = 48; px >= 32; px -= 1) {
      var lh = Math.round(px * 1.4);
      ctx.font = F(400, px); var pl = wrap(ctx, p, inW), bl = fp[0] ? wrap(ctx, fp[0], inW) : [];
      ctx.font = F(800, px + 4); var ul = wrap(ctx, fp[1], inW);
      var h = 44 + 40 + pl.length * lh + 30 + 40 + bl.length * lh + ul.length * (lh + 8) + 40;
      L = { px: px, lh: lh, pl: pl, bl: bl, ul: ul, h: h };
      if (top + h <= 1420) break;
    }
    var off = Math.max(-40, (1470 - (top + L.h + 40)) / 2 - 40);
    ctx.save(); ctx.translate(0, off);
    sticker(ctx, W / 2, 300, 'เซียมซีกู้หน้า 2570 · ใบที่ ' + s.no, 38, '#FFFFFF', INK, -0.03);
    ctx.textAlign = 'center';
    ctx.fillStyle = P[2]; ctx.font = F(800, nm.px); ctx.fillText(nm.lines[0], W / 2, 470);
    ctx.font = F(600, 46); ctx.fillText('ได้ฉายา', W / 2, 545);
    ctx.fillStyle = P[1]; ctx.font = F(800, t.px);
    t.lines.forEach(function (l, i) { ctx.fillText(l, W / 2, ty + i * t.px * 1.08); });
    boxShadow(ctx, X, top, CW, L.h, 34, '#FFFFFF', 14);
    var y = top + 44; ctx.textAlign = 'left';
    function label(txt) { y += 40; ctx.fillStyle = P[0] === '#FFB020' || P[0] === '#FF7A1A' ? '#B34700' : P[0]; ctx.font = F(800, 32); ctx.fillText(txt, x0, y - 6); }
    label('คำทำนายปี 2570');
    ctx.fillStyle = INK; ctx.font = F(400, L.px);
    L.pl.forEach(function (l) { y += L.lh; ctx.fillText(l, x0, y - L.lh * 0.25); });
    var predY = top + 44 + 40; y += 30; var fixY = y + 40; label('วิธีกู้หน้า');
    ctx.fillStyle = INK; ctx.font = F(400, L.px);
    L.bl.forEach(function (l) { y += L.lh; ctx.fillText(l, x0, y - L.lh * 0.25); });
    ctx.font = F(800, L.px + 4);
    var punchY = y + L.lh;
    L.ul.forEach(function (l) { // punch line: bold on a highlighter stripe
      y += L.lh + 8; var w = ctx.measureText(l).width;
      ctx.fillStyle = '#FFE14D'; rr(ctx, x0 - 10, y - L.lh * 0.25 - (L.px + 4) * 0.95, w + 20, (L.px + 4) * 1.3, 8); ctx.fill();
      ctx.fillStyle = INK; ctx.fillText(l, x0, y - L.lh * 0.25);
    });
    // lucky item sticker, overlapping the card's bottom edge
    var ky = top + L.h + 8;
    ctx.font = F(800, 34); var kt = 'ของนำโชค: ' + k; var kw = ctx.measureText(kt).width;
    var kpx = kw > W - 220 ? Math.floor(34 * (W - 220) / kw) : 34;
    sticker(ctx, W / 2, ky, kt, kpx, P[1] === INK || P[1] === '#2A1A12' || P[1] === '#1E1410' ? '#FFE14D' : P[1], INK, 0.02);
    ctx.restore();
    c.meta = { bg: P[0], nameY: 430 + off, titleY: ty + off, cardTop: top + off, predY: predY + off, fixY: fixY + off, punchY: punchY + off, cardBottom: top + L.h + off, kY: ky + off };
    // footer + cylinder in the bottom band
    ctx.textAlign = 'center'; ctx.fillStyle = P[2]; ctx.font = F(800, 44);
    ctx.fillText('เขย่าของคุณ → siamsi.fa.fan', W / 2, 1548);
    ctx.globalAlpha = 0.8; ctx.font = F(400, 27);
    ctx.fillText('ใบที่ ' + s.no + ' จาก ' + N + ' ใบ · แต่งขึ้นเพื่อความบันเทิง ไม่ใช่คำทำนายจริง', W / 2, 1596); ctx.globalAlpha = 1;
    tube(ctx, W / 2, 1650, 0.5, P[0] === '#D7102E' ? '#8E0E16' : '#D7102E');
    return c;
  }

  function drawWide(s, name) {
    var W = 1200, H = 630, c = document.createElement('canvas'); c.width = W; c.height = H;
    var ctx = c.getContext('2d'), P = pal(s.cat);
    ctx.fillStyle = P[0]; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalAlpha = 0.08; ctx.fillStyle = INK; ctx.font = F(800, 460); ctx.textAlign = 'right'; ctx.fillText(String(s.no), W - 30, 560); ctx.restore();
    tube(ctx, 170, 40, 1.0, P[0] === '#D7102E' ? '#8E0E16' : '#D7102E');
    sticker(ctx, 690, 110, 'เซียมซีกู้หน้า 2570 · ใบที่ ' + s.no, 32, '#FFFFFF', INK, -0.03);
    ctx.textAlign = 'center'; ctx.fillStyle = P[2]; ctx.font = F(800, 50);
    ctx.fillText(name ? name + ' ได้ฉายา' : 'ฉายาประจำใบนี้', 690, 230);
    var t = fitTitle(ctx, '“' + s.t + '”', 720, 92, 54, 2, 70);
    ctx.fillStyle = P[1]; ctx.font = F(800, t.px);
    var y = 230 + t.px * 1.15; t.lines.forEach(function (l, i) { ctx.fillText(l, 690, y + i * t.px * 1.08); });
    ctx.fillStyle = P[2]; ctx.font = F(800, 34); ctx.fillText('เขย่าของคุณ → siamsi.fa.fan', 690, 572);
    return c;
  }

  function drawHomeOG() {
    var W = 1200, H = 630, c = document.createElement('canvas'); c.width = W; c.height = H;
    var ctx = c.getContext('2d'); ctx.fillStyle = '#D7102E'; ctx.fillRect(0, 0, W, H);
    tube(ctx, 190, 40, 1.05, '#8E0E16');
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFD54A'; ctx.font = F(800, 104); ctx.fillText('เซียมซีกู้หน้า', 720, 200);
    ctx.fillStyle = '#FFFFFF'; ctx.font = F(800, 52); ctx.fillText('ปี 2570', 720, 275);
    ctx.font = F(600, 38); ctx.fillText('ปีหน้าคุณจะเสียหน้าตอนไหน', 720, 370);
    ctx.fillText('พร้อมวิธีกู้หน้า (ที่แย่กว่าเดิม)', 720, 420);
    sticker(ctx, 720, 520, 'ใส่ชื่อเล่น เขย่า · ' + N + ' ใบไม่ซ้ำ', 36, '#FFE14D', INK, -0.02);
    return c;
  }
  function fontsReady() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.all(['400 40px Kanit', '600 40px Kanit', '800 40px Kanit'].map(function (f) { return document.fonts.load(f, 'กขค'); })).catch(function () {});
  }
  function toBlob(c) { return new Promise(function (res) { c.toBlob(res, 'image/jpeg', 0.92); }); }

  // ---------- sound (tiny synthesized rattle) ----------
  var muted = localStorage.getItem('ss_mute') === '1', ac;
  function setMuteIcon() { $('mute').textContent = muted ? '🔇' : '🔊'; }
  function rattle(ms) {
    if (muted) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      var t0 = ac.currentTime, n = Math.floor(ms / 55);
      for (var i = 0; i < n; i++) {
        var t = t0 + i * 0.055 + Math.random() * 0.02, o = ac.createOscillator(), g = ac.createGain();
        o.type = 'square'; o.frequency.value = 1400 + Math.random() * 1600;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
        o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.04);
      }
      var tb = t0 + ms / 1000 + 0.05;
      [523.25, 783.99].forEach(function (fq, j) {
        var o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = fq;
        g.gain.setValueAtTime(0.0001, tb + j * 0.09); g.gain.exponentialRampToValueAtTime(0.12, tb + j * 0.09 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, tb + j * 0.09 + 1.2);
        o.connect(g); g.connect(ac.destination); o.start(tb + j * 0.09); o.stop(tb + j * 0.09 + 1.3);
      });
    } catch (_) {}
  }

  // ---------- state ----------
  var cur = null, curName = '', seen = [], storyBlob = null, ref = null;
  try { ref = JSON.parse(sessionStorage.getItem('ss_ref') || 'null'); } catch (_) {}
  function pick() {
    if (window.__forceNo) { var f0 = window.__forceNo; window.__forceNo = 0; return f0; } // used only by the promo-clip recorder
    if (seen.length >= N) seen = [];
    var no; do { no = 1 + Math.floor(Math.random() * N); } while (seen.indexOf(no) >= 0);
    seen.push(no); return no;
  }
  function show(id) { ['home', 'friend', 'result'].forEach(function (s) { $(s).classList.toggle('hide', s !== id); }); window.scrollTo(0, 0); }

  function render(no, name) {
    cur = slip(no); curName = name; storyBlob = null;
    return fontsReady().then(function () {
      var c = drawStory(cur, name);
      $('card').src = c.toDataURL('image/jpeg', 0.92);
      return toBlob(c).then(function (b) { storyBlob = b; });
    }).then(function () {
      $('hold').classList.toggle('hide', !inApp);
      if (ref && ref.no && ref.no !== no) {
        var r = slip(ref.no);
        $('cmp').textContent = (ref.n || 'เพื่อน') + ' ได้ใบที่ ' + ref.no + ' “' + r.t + '” ส่วน ' + name + ' ได้ใบที่ ' + no + ' “' + cur.t + '”';
        $('cmp').classList.remove('hide');
      } else $('cmp').classList.add('hide');
      show('result');
    });
  }

  function draw(name) {
    var tube = $('tube'); tube.classList.remove('out'); tube.classList.add('shake');
    rattle(1500); hit('shake');
    var no = pick();
    setTimeout(function () { tube.classList.remove('shake'); tube.classList.add('out'); }, 1500);
    setTimeout(function () { render(no, name); }, 2150);
  }

  // ---------- sharing ----------
  function shareText() { return 'ปี 2570 ' + (curName === 'คุณ' ? 'เรา' : curName) + ' จะเสียหน้าตอนไหน? ได้ฉายา “' + cur.t + '” (ใบที่ ' + cur.no + ') · เขย่าเซียมซีกู้หน้าของคุณ'; }
  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    var ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (_) {} document.body.removeChild(ta); return Promise.resolve();
  }
  function shareImage() {
    var url = shareUrl(cur.no, curName);
    if (storyBlob && navigator.canShare) {
      var file = new File([storyBlob], 'siamsi-' + cur.no + '.jpg', { type: 'image/jpeg' });
      if (navigator.canShare({ files: [file] })) {
        hit('s_native');
        return navigator.share({ files: [file], text: shareText() + ' ' + url }).catch(function () {});
      }
    }
    if (inApp) { toast('กดค้างที่รูปด้านบน แล้วเลือกบันทึกรูป'); hit('s_hold'); return; }
    hit('s_save'); download(storyBlob, 'siamsi-' + cur.no + '.jpg');
  }
  function download(blob, name) {
    if (!blob) return;
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    toast('บันทึกรูปแล้ว');
  }

  // ---------- boot ----------
  function boot() {
    N = (window.BANK || []).length; BANK = window.BANK || [];
    setMuteIcon();
    $('mute').onclick = function () { muted = !muted; localStorage.setItem('ss_mute', muted ? '1' : '0'); setMuteIcon(); };
    if ($('total')) $('total').textContent = N;
    var last = localStorage.getItem('ss_name'); if (last) $('nick').value = last;
    $('nick').required = false;
    $('f').onsubmit = function (e) {
      e.preventDefault();
      var typed = cleanName($('nick').value), name = typed || 'คุณ'; // an empty name must still shake
      if (typed) try { localStorage.setItem('ss_name', typed); } catch (_) {}
      $('nick').blur(); draw(name);
    };
    $('share').onclick = shareImage;
    $('sline').onclick = function () { hit('s_line'); location.href = 'https://social-plugins.line.me/lineit/share?url=' + encodeURIComponent(shareUrl(cur.no, curName)) + '&text=' + encodeURIComponent(shareText()); };
    $('sfb').onclick = function () { hit('s_fb'); window.open('https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(shareUrl(cur.no, curName)), '_blank', 'noopener'); };
    $('scopy').onclick = function () { hit('s_copy'); copy(shareText() + ' ' + shareUrl(cur.no, curName)).then(function () { toast('คัดลอกลิงก์แล้ว'); }); };
    $('swide').onclick = function () {
      hit('s_wide');
      fontsReady().then(function () { return toBlob(drawWide(cur, curName)); }).then(function (b) {
        var file = new File([b], 'siamsi-' + cur.no + '-wide.jpg', { type: 'image/jpeg' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file], text: shareText() + ' ' + shareUrl(cur.no, curName) }).catch(function () {});
        if (inApp) { $('card').src = URL.createObjectURL(b); toast('กดค้างที่รูปเพื่อบันทึก'); return; }
        download(b, file.name);
      });
    };
    $('again').onclick = function () { hit('again'); show('home'); $('tube').classList.remove('out'); draw(curName); };
    $('other').onclick = function () { $('nick').value = ''; show('home'); $('tube').classList.remove('out'); $('nick').focus(); };

    // friend view: /s/<no>/?n=<name>
    var stick = parseInt(document.body.getAttribute('data-stick'), 10);
    if (stick && slip(stick)) {
      var fn = cleanName(q.get('n'));
      ref = { no: stick, n: fn }; try { sessionStorage.setItem('ss_ref', JSON.stringify(ref)); } catch (_) {}
      hit('fview', true);
      $('fromtxt').textContent = (fn ? fn + ' ' : 'มีคน') + 'เขย่าได้ใบที่ ' + stick + ' “' + slip(stick).t + '”';
      fontsReady().then(function () { $('fcard').src = drawStory(slip(stick), fn).toDataURL('image/jpeg', 0.9); });
      $('mine').onclick = function () { $('nick').value = ''; show('home'); $('nick').focus(); };
      show('friend');
    } else hit('view', true);

    // public social proof, shown only once it is real and meaningful
    if (LIVE) fetch('https://abacus.jasoncameron.dev/get/fafan-siamsi/shake').then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.value >= 300) $('count').textContent = 'เขย่าไปแล้ว ' + j.value.toLocaleString('th-TH') + ' ครั้ง';
    }).catch(function () {});
  }

  // exported for the OG pre-render tool
  window.SIAMSI = { drawStory: function (no, name) { return drawStory(slip(no), name); }, drawWide: function (no, name) { return drawWide(slip(no), name); }, drawHomeOG: drawHomeOG, fontsReady: fontsReady };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
