
/* ════════════════════════════════════════════════════════════════
   লেখা, লোগো আর পর্দার ছবি: সব ক্যানভাসে আঁকা, কোনো বাইরের ছবি নেই
   ════════════════════════════════════════════════════════════════ */
async function makeArt() {
  const logo = new Image(); logo.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(document.getElementById('logo-svg').textContent.trim());
  await logo.decode().catch(() => {});
  const putLogo = (g, x, y, h) => { if (logo.naturalWidth) g.drawImage(logo, x - h * .473, y - h / 2, h * .947, h); };
  const INK = COLORS.name1, BRAND = COLORS.name2, CREAM = COLORS.cream;
  const decal = (w, h, draw, o = {}) => std({ map: paper(w, h, draw), transparent: true, roughness: .42, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false, ...o });
  const print = (w, h, draw, o = {}) => std({ map: paper(w, h, draw), roughness: .7, ...o });
  const glow = (w, h, draw, day, night) => lamp(std({ color: '#050709', emissive: '#ffffff', emissiveMap: paper(w, h, draw), roughness: .5 }), day, night);
  const bulb = (c, day, night) => lamp(std({ color: c, emissive: c, roughness: .18 }), day, night);

  /* দুই রঙের নাম: শেষ শব্দটা আলাদা রঙে */
  const name = (g, cx, y, max, a, b) => { let size = 300; do { g.font = `800 ${size -= 2}px ${FONT}`; } while (g.measureText('জনতার কথা').width > max); g.font = `800 ${size}px ${FONT}`; const gap = size * .26, w1 = g.measureText('জনতার').width, w2 = g.measureText('কথা').width, x = cx - (w1 + gap + w2) / 2; g.textAlign = 'left'; g.fillStyle = a; g.fillText('জনতার', x, y); g.fillStyle = b; g.fillText('কথা', x + w1 + gap, y); g.textAlign = 'center'; };

  const sections = ['রিপোর্ট', 'ম্যাপ', 'স্বাস্থ্য', 'রক্তদাতা', 'বাজারদর', 'রাস্তা', 'আবহাওয়া'];
  return {
    sideName: decal(1280, 410, (g, w, h) => { putLogo(g, 185, h / 2, 320); name(g, 810, h * .44, 820, INK, BRAND); g.fillStyle = INK; fitText(g, 'আপনার এলাকা, আপনার খবর', 800, h * .82, 780, 62, 600); }),
    sideLine: decal(1024, 192, (g, w, h) => { g.fillStyle = CREAM; fitText(g, 'সবার কথা, সবার জন্য', w / 2, h * .54, 980, 130, 700); }),
    doorBadge: decal(256, 256, g => { g.fillStyle = CREAM; g.beginPath(); g.arc(128, 128, 122, 0, 7); g.fill(); g.strokeStyle = BRAND; g.lineWidth = 9; g.beginPath(); g.arc(128, 128, 109, 0, 7); g.stroke(); putLogo(g, 131, 130, 138); }),
    badge: decal(256, 224, g => { g.fillStyle = CREAM; g.beginPath(); g.ellipse(128, 112, 124, 108, 0, 0, 7); g.fill(); g.strokeStyle = BRAND; g.lineWidth = 8; g.beginPath(); g.ellipse(128, 112, 113, 97, 0, 0, 7); g.stroke(); putLogo(g, 131, 114, 130); }),
    plate: print(512, 128, (g, w, h) => { g.fillStyle = '#f4f1e6'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1a1a1a'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = '#111'; fitText(g, 'জনতার কথা', w / 2, h * .56, 460, 92); }),
    sign: glow(1500, 260, (g, w, h) => { g.fillStyle = COLORS.sign; g.fillRect(0, 0, w, h); name(g, w / 2, h * .57, 1330, COLORS.sign1, COLORS.sign2); }, .85, 2.3),
    solar: std({ map: paper(600, 500, (g, w, h) => { g.fillStyle = '#0b1e44'; g.fillRect(0, 0, w, h); g.fillStyle = '#10295a'; for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) { g.beginPath(); g.roundRect(i * 100 + 5, j * 100 + 5, 90, 90, 14); g.fill(); } g.strokeStyle = 'rgba(190,205,225,.5)'; g.lineWidth = 2; for (let i = 0; i < 6; i++) for (const k of [33, 66]) { g.beginPath(); g.moveTo(i * 100 + k, 0); g.lineTo(i * 100 + k, h); g.stroke(); } }), roughness: .1, metalness: .4 }),
    form: glow(860, 580, (g, w, h) => {
      g.fillStyle = '#f5f7fb'; g.fillRect(0, 0, w, h); g.fillStyle = COLORS.screen; g.fillRect(0, 0, w, 120); g.fillStyle = '#fff'; fitText(g, 'সমস্যা জানান', w / 2, 66, 700, 74, 700);
      g.textAlign = 'left'; ['কী হয়েছে?', 'কোথায়?'].forEach((t, i) => { const y = 160 + i * 130; g.fillStyle = '#0f172a'; g.font = `600 40px ${FONT}`; g.fillText(t, 50, y + 14); g.fillStyle = '#e2e8f2'; g.beginPath(); g.roundRect(290, y - 24, 520, 84, 16); g.fill(); g.fillStyle = '#475569'; g.font = `500 38px ${FONT}`; g.fillText(['রাস্তায় পানি জমেছে', 'আমার এলাকা'][i], 318, y + 22); });
      g.fillStyle = COLORS.button; g.beginPath(); g.roundRect(50, 440, 760, 100, 22); g.fill(); g.textAlign = 'center'; g.fillStyle = '#fff'; fitText(g, 'পাঠিয়ে দিন', w / 2, 496, 700, 60, 700);
    }, .8, 1.3),
    map: glow(1300, 870, (g, w, h) => {
      const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#072a3c'); bg.addColorStop(1, '#04192a'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(120,200,220,.12)'; g.lineWidth = 1.5; for (let i = 0; i < 20; i++) { g.beginPath(); g.moveTo(i * 70, 0); g.lineTo(i * 70, h); g.moveTo(0, i * 70); g.lineTo(w, i * 70); g.stroke(); }
      const k = .84, ox = 50, oy = 30, tone = ['#12695f', '#157a6b', '#0f5c5a', '#1b8873'];      // জেলার সীমানা: BBS/OCHA, CC BY-IGO (সরল করা)
      document.getElementById('bd-map').textContent.trim().split('|').forEach((r, i) => { g.beginPath(); r.split(' ').forEach((p, j) => { const [x, y] = p.split(',').map(Number); j ? g.lineTo(ox + x * k, oy + y * k) : g.moveTo(ox + x * k, oy + y * k); }); g.closePath(); g.fillStyle = tone[i % 4]; g.fill(); g.strokeStyle = '#8ff0d2'; g.lineWidth = 2; g.stroke(); });
      g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = `800 92px ${FONT}`; g.fillText('ম্যাপ', 760, 110);
      [['হাসপাতাল', '#ff6b6b'], ['ফার্মেসি', '#5ee0a0'], ['রক্তদাতা', '#ff9a2e'], ['রাস্তার খবর', '#ffd65a'], ['রিপোর্ট', '#7fb4ff']].forEach(([t, c], i) => { const y = 240 + i * 118; g.fillStyle = 'rgba(255,255,255,.09)'; g.beginPath(); g.roundRect(752, y - 46, 490, 94, 22); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(806, y, 21, 0, 7); g.fill(); g.fillStyle = '#eafaff'; g.font = `600 60px ${FONT}`; g.fillText(t, 852, y + 5); });
      g.fillStyle = 'rgba(234,250,255,.7)'; g.font = `500 26px ${FONT}`; g.fillText('সীমানা: বিবিএস/ওসিএইচএ, CC BY-IGO', 752, 838);
    }, .95, 1.5),
    plus: decal(128, 128, g => { g.fillStyle = '#0c8a63'; g.beginPath(); g.roundRect(48, 10, 32, 108, 8); g.roundRect(10, 48, 108, 32, 8); g.fill(); }),
    pulse: glow(256, 150, (g, w, h) => { g.fillStyle = '#04231c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#6bffb8'; g.lineWidth = 7; g.beginPath(); [[0, 80], [70, 80], [90, 50], [112, 125], [135, 20], [156, 95], [172, 80], [256, 80]].forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke(); }, .9, 1.6),
    bloodSign: glow(560, 150, (g, w, h) => { g.fillStyle = '#a80f1c'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; fitText(g, 'রক্তের খোঁজ', w / 2, h * .57, 500, 98); }, .75, 1.7),
    slate: print(600, 280, (g, w, h) => { g.fillStyle = '#1e2a26'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 9; i++) g.fillRect(rnd() * w - 100, rnd() * h, 260, 12); g.fillStyle = '#ffe9a8'; fitText(g, 'আজকের বাজারদর', w / 2, 74, 540, 78, 700); g.fillStyle = '#f2f5ef'; fitText(g, 'টমেটো · পেঁয়াজ', w / 2, 160, 540, 58, 500); fitText(g, 'মরিচ · আলু', w / 2, 228, 540, 58, 500); }, { roughness: .95 }),
    road: print(800, 440, (g, w, h) => { g.fillStyle = '#0c6b4d'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.roundRect(18, 18, w - 36, h - 36, 34); g.stroke(); g.fillStyle = '#fff'; fitText(g, 'রাস্তার খবর', w / 2, 150, 680, 150); fitText(g, 'জ্যাম · পানি · মেরামত', w / 2, 310, 690, 88, 600); }, { roughness: .35 }),
    red: bulb('#e01b12', .10, .5), yellow: bulb('#f2a20c', .10, .5), green: bulb('#10b560', 1.1, 4),
  };
}
