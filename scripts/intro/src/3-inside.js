
/* ════════════════════════════════════════════════════════════════
   ভেতরের সাতটা অংশ। প্রতিটা আলাদা দল (Group), তাই উড়ে এসে বসতে পারে।
   আকাশ থেকে নামার ভঙ্গি আর সময় কৌশল ৭-এ।
   ════════════════════════════════════════════════════════════════ */
function makeInside(M, art) {
  const list = [];
  /* pieces: [বানানোর কাজ, দেরি (0..1)] , from: কোথা থেকে আসবে */
  const part = (key, from, spin, pieces) => {
    const g = new Group(), p = { key, g, kids: null, spin }; list.push(p);
    /* দরকারের আগে পর্যন্ত বানানো হয় না, তাই প্রথম ছবি আগে আসে */
    p.make = () => { if (!p.kids) p.kids = pieces.map(([make, delay, f]) => { const P = new Parts(), extra = make(P), k = P.build(); if (extra) k.add(extra); g.add(k); return { k, delay, from: f || from, home: key === 'weather' && delay === .4 ? v3(-2.0, 3.98, 0) : null, spins: key === 'weather' && delay === .4 }; }); };
  };
  const F = .63;

  /* ১. রিপোর্ট ডেস্ক */
  part('report', v3(.4, 1.6, 3.4), 1.1, [
    [P => {
      const x = -.2, z = -.55; P.add(rbox(1.25, .05, .56, .014), M.wood, x, F + .80, z); P.add(rbox(1.18, .1, .5, .01), M.woodDark, x, F + .73, z);
      for (const a of [-.57, .57]) for (const b of [-.22, .22]) P.add(cyl(.022, .016, .7, 10), M.woodDark, x + a, F + .35, z + b);
      P.add(rbox(1.1, .04, .42, .01), M.wood, x, F + .2, z); P.add(rbox(.02, .5, .42, .006), M.woodDark, x + .12, F + .45, z);
      for (let i = 0; i < 2; i++) { P.add(rbox(.4, .2, .02, .008), M.wood, x + .36, F + .57 - i * .23, z + .22); P.add(rbox(.12, .016, .022, .006), M.chrome, x + .36, F + .57 - i * .23, z + .24); }
      for (let i = 0; i < 9; i++) P.add(rbox(.3, .012, .22, .003), i % 3 ? M.paperW : M.clay, x - .3, F + .235 + i * .013, z, 0, (i % 4) * .05);
    }, 0],
    [P => {                                                       // কাত করা ট্যাব: রিপোর্ট লেখার পাতা
      P.add(rbox(.46, .32, .018, .009, 3), M.plastic, -.34, 1.565, -.47, -.85); P.add(new THREE.PlaneGeometry(.43, .29), art.form, -.34, 1.5725, -.4634, -.85);
      P.add(tube([[-.34, 1.56, -.5], [-.34, 1.5, -.6], [-.34, 1.462, -.6]], .01, 10, 8), M.steel); P.add(rbox(.2, .012, .16, .005), M.steel, -.34, 1.461, -.58);
    }, .18],
    [P => {                                                       // মাইক্রোফোন, কাগজ, কলমদানি
      P.add(cyl(.055, .065, .022, 24), M.dark, .06, 1.467, -.46); P.add(tube([[.06, 1.47, -.46], [.06, 1.6, -.47], [.05, 1.69, -.43], [.03, 1.73, -.37]], .007, 24, 7), M.chrome); P.add(new THREE.CapsuleGeometry(.021, .05, 6, 14), M.steel, .025, 1.742, -.35, 1.1);
      for (let i = 0; i < 6; i++) P.add(rbox(.2, .004, .28, .001), M.paperW, .27, 1.459 + i * .005, -.5, 0, .1 + i * .03);
      P.add(lathe([[0, 0], [.04, 0], [.042, .1], [.038, .1], [.036, .006]], 20), M.accent[1], .37, 1.456, -.68); for (let i = 0; i < 4; i++) P.add(cyl(.004, .004, .17, 6), [M.navy[0], M.clay, M.wood, M.plastic][i], .37 + (i - 1.5) * .012, 1.55, -.68 + (i % 2) * .014, .1, 0, (i - 1.5) * .12);
    }, .32],
    [P => {                                                       // বসার টুল, বারান্দায়
      for (const x of [-.72, .2]) { const z = 1.42, y = .50; P.add(cyl(.17, .165, .045, 28), M.wood, x, y + .46, z); P.add(new THREE.TorusGeometry(.12, .009, 8, 28), M.steel, x, y + .16, z, PI / 2); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + .78; P.add(tube([[x + Math.cos(a) * .1, y + .44, z + Math.sin(a) * .1], [x + Math.cos(a) * .165, y, z + Math.sin(a) * .165]], .011, 3, 8), M.steel); } }
    }, .42]]);

  /* ২. ম্যাপের পর্দা */
  part('map', v3(-.3, .5, 3.6), -.9, [
    [P => {
      P.add(rbox(1.16, .76, .05, .022, 3), M.plastic, -.2, 1.985, -.80, .05); P.add(new THREE.PlaneGeometry(1.10, .70), art.map, -.2, 1.9855, -.7735, .05);
      for (const x of [-.5, .1]) P.add(rbox(.05, .5, .05, .01), M.steel, x, 1.96, -.845); P.add(rbox(.1, .008, .012, .003), M.cool, .29, 1.622, -.79);
    }, 0]]);

  /* ৩. স্বাস্থ্য: ওষুধের আলমারি আর প্রেশার মাপার যন্ত্র */
  part('health', v3(-.6, 1.2, 3.2), 1.3, [
    [P => {
      const x = -1.27, z = -.66, w = .74, d = .44;
      P.add(rbox(w, .78, d, .018), M.white, x, F + .42, z); for (let i = 0; i < 3; i++) { P.add(rbox(w - .07, .2, .02, .01), M.white[0], x, F + .2 + i * .22, z + d / 2 + .004); P.add(tube([[x - .08, F + .24 + i * .22, z + d / 2 + .01], [x - .07, F + .24 + i * .22, z + d / 2 + .034], [x + .07, F + .24 + i * .22, z + d / 2 + .034], [x + .08, F + .24 + i * .22, z + d / 2 + .01]], .006, 14, 7), M.chrome); }
      for (const a of [-1, 1]) for (const b of [-1, 1]) P.add(cyl(.02, .025, .04, 12), M.dark, x + a * .32, F + .015, z + b * .17);
      const y0 = F + .84; for (const a of [-1, 1]) P.add(rbox(.025, .84, .3, .006), M.white, x + a * (w / 2 - .0125), y0 + .42, z - .07); P.add(rbox(w, .025, .3, .006), M.white, x, y0 + .84, z - .07); P.add(rbox(w - .03, .82, .012, .004), M.mint[0], x, y0 + .42, z - .205);
      for (const h of [0, .28, .56]) P.add(rbox(w - .05, .014, .27, .004), h ? M.glass : M.white[0], x, y0 + h + .007, z - .07);
      P.add(rbox(w - .08, .012, .02, .004), M.cool, x, y0 + .822, z + .05);
      P.add(new THREE.PlaneGeometry(.17, .17), art.plus, x - .22, F + .64, z + d / 2 + .0165);
    }, 0],
    [P => {
      const x = -1.27, z = -.72, y0 = F + .855, kinds = [M.clay, M.green[0], M.orange[0], M.navy[0], M.white[0]];
      for (let s = 0; s < 3; s++) for (let i = 0; i < 9; i++) {
        const px = x - .29 + i * .072, h = .07 + ((i * 7 + s * 3) % 5) * .018, r = .02 + ((i + s) % 3) * .005, m = kinds[(i * 3 + s * 2) % 5], y = y0 + s * .28;
        if ((i + s) % 4 === 3) P.add(rbox(.055, h * 1.2, .06, .005), m, px, y + h * .6, z); else { P.add(lathe([[0, 0], [r, 0], [r * 1.02, h * .7], [r * .6, h * .85], [r * .55, h]], 16), m, px, y, z + (i % 2) * .05); P.add(cyl(r * .66, r * .66, .022, 14), M.white[0], px, y + h + .01, z + (i % 2) * .05); }
      }
    }, .22],
    [P => {                                                       // স্টেথোস্কোপ আর প্রেশার মাপার যন্ত্র
      const y = F + .825, x = -1.1, z = -.49; P.add(rbox(.2, .05, .12, .014, 3), M.navy[1], x, y + .015, z); P.add(rbox(.19, .14, .02, .012), M.plastic, x, y + .11, z - .05, -.25); P.add(new THREE.PlaneGeometry(.12, .07), art.pulse, x, y + .115, z - .0365, -.25);
      const pts = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * PI * 3.4; pts.push(v3(x - .26 + Math.cos(a) * (.07 - i * .0006), y + .006 + (i % 20 > 15 ? .006 : 0), z + Math.sin(a) * .055)); } P.add(tube(pts, .0065, 90, 7), M.gasket); P.add(cyl(.026, .026, .014, 22), M.chrome, x - .36, y + .004, z + .03);
    }, .36]]);

  /* ৪. রক্তের ফ্রিজ */
  part('blood', v3(-1.6, .8, 3.0), -1.2, [
    [P => {
      const x = -2.06, z = -.55, w = .66, d = .6, h = 1.62, y = F + .04; const wl = (a, b, c, px, py, pz) => P.add(rbox(a, b, c, .014), M.white, px, py, pz);
      wl(.045, h, d, x - w / 2 + .022, y + h / 2, z); wl(.045, h, d, x + w / 2 - .022, y + h / 2, z); wl(w, .2, d, x, y + h - .1, z); wl(w, .24, d, x, y + .12, z); P.add(rbox(w - .06, h - .3, .02, .005), M.white[0], x, y + h / 2, z - d / 2 + .02);
      for (let i = 0; i < 3; i++) P.add(rbox(w - .09, .012, d - .08, .003), M.chrome, x, y + .30 + i * .37, z);
      for (const s of [-1, 1]) P.add(rbox(.016, h - .5, .02, .006), M.cool, x + s * (w / 2 - .056), y + .8, z + d / 2 - .05);
      P.add(new THREE.PlaneGeometry(.56, .15), art.bloodSign, x, y + h - .1, z + d / 2 + .0035);
      for (let i = 0; i < 5; i++) P.add(rbox(.44, .012, .014, .004), M.dark, x, y + .07 + i * .03, z + d / 2 + .002); for (const a of [-1, 1]) for (const b of [-1, 1]) P.add(cyl(.025, .02, .05, 10), M.dark, x + a * .27, F + .02, z + b * .24);
    }, 0],
    [P => {
      const x = -2.06, y = F + .04, bag = new THREE.ExtrudeGeometry(rrect(.105, .15, .024), { depth: .02, bevelEnabled: true, bevelThickness: .014, bevelSize: .008, bevelSegments: 3, curveSegments: 5 });
      for (let s = 0; s < 3; s++) for (let i = 0; i < 4; i++) for (let q = 0; q < 2; q++) { const px = x - .205 + i * .137, py = y + .43 + s * .37, pz = -.42 - q * .16; P.add(bag, M.blood, px, py, pz, -.16); P.add(rbox(.07, .06, .003, .001), M.paperW, px, py + .005, pz + .037, -.16); for (const e of [-.03, 0, .03]) P.add(cyl(.005, .005, .03, 6), M.white[0], px + e, py - .095, pz + .03); P.add(rbox(.03, .018, .02, .004), M.white[0], px, py + .09, pz - .004); }
    }, .2],
    [P => {                                                       // কাচের দরজা
      const x = -2.06, y = F + .28, z = -.235, h = 1.16, w = .62; P.add(rbox(w, h, .008, .003), M.clear, x, y + h / 2, z); for (const s of [-1, 1]) { P.add(rbox(.035, h, .026, .008), M.chrome, x + s * (w / 2 - .0175), y + h / 2, z); P.add(rbox(w, .035, .026, .008), M.chrome, x, y + h / 2 + s * (h / 2 - .0175), z); }
      P.add(tube([[x + .25, y + .4, z + .01], [x + .25, y + .42, z + .05], [x + .25, y + .74, z + .05], [x + .25, y + .76, z + .01]], .01, 20, 8), M.chrome);
    }, .36]]);

  /* ৫. বাজারের ঝুড়ি আর দাঁড়িপাল্লা */
  const crate = (P, x, y, z, tilt) => { const w = .44, d = .34, h = .17, c = Math.cos(tilt), s = Math.sin(tilt), at = (a, b, e) => [x + a, y + b * c - e * s, z + b * s + e * c]; const put = (g, m, a, b, e) => P.add(g, m, ...at(a, b, e), tilt); for (let i = 0; i < 3; i++) for (const q of [-1, 1]) { put(rbox(w, .044, .012, .004), M.wood, 0, -h / 2 + .03 + i * .056, q * d / 2); put(rbox(.012, .044, d, .004), M.wood, q * w / 2, -h / 2 + .03 + i * .056, 0); } for (let i = 0; i < 4; i++) put(rbox(w, .01, .07, .003), M.woodDark, 0, -h / 2, -.12 + i * .08); for (const a of [-1, 1]) for (const b of [-1, 1]) put(rbox(.03, h, .03, .004), M.woodDark, a * (w / 2 - .02), 0, b * (d / 2 - .02)); return at; };
  const veg = { tomato: std({ color: '#c72a16', roughness: .28 }), onion: std({ color: '#8e3350', roughness: .42 }), chilli: std({ color: '#2f7d22', roughness: .34 }), potato: std({ color: '#b98a50', roughness: .85 }), egg: std({ color: '#4a1a4f', roughness: .2 }), leaf: std({ color: '#3f7a2a', roughness: .7 }) };
  const BX = 1.45, BZ = 2.0;
  const fill = (P, at, kind, seed) => { const r = seeded(seed); const n = { chilli: 60, egg: 20 }[kind] || 42; for (let i = 0; i < n; i++) { const a = (r() - .5) * .36, e = (r() - .5) * .26, up = .01 + r() * .05 + (1 - Math.hypot(a / .2, e / .15)) * .055, p = at(a, up, e); if (kind === 'chilli') P.add(new THREE.ConeGeometry(.011, .11, 7), veg.chilli, ...p, r() * 3, r() * 6, 1.5 + r() * .6); else if (kind === 'egg') { P.add(new THREE.CapsuleGeometry(.03, .09, 5, 12), veg.egg, ...p, r() * .4, r() * 6, 1.4); } else { const k = .035 + r() * .011; P.add(new THREE.SphereGeometry(k, 12, 9), veg[kind], ...p, r() * 3, r() * 3, 0, 1, kind === 'potato' ? .78 : .88, kind === 'potato' ? 1.25 : 1); if (kind === 'tomato' && i % 2) P.add(new THREE.ConeGeometry(.012, .012, 5), veg.leaf, p[0], p[1] + k * .88, p[2]); } } };
  part('bazar', v3(2.6, 1.8, 2.4), 1.0, [
    [P => {
      for (const s of [-1, 1]) { const x = BX + s * .5; P.add(tube([[x, 0, BZ + .36], [x, .40, BZ + .34], [x, 1.02, BZ - .32]], .018, 20, 8), M.steel); P.add(tube([[x, 0, BZ - .38], [x, 1.5, BZ - .38]], .018, 4, 8), M.steel); P.add(tube([[x, .2, BZ + .35], [x, .2, BZ - .38]], .012, 2, 8), M.steel); }
      for (const [y, z] of [[.36, .2], [.76, -.16]]) P.add(rbox(1.04, .022, .03, .008), M.steel, BX, y - .02, BZ + z); P.add(tube([[BX - .5, 1.5, BZ - .38], [BX + .5, 1.5, BZ - .38]], .018, 2, 8), M.steel);
    }, 0],
    ...[['tomato', -.25, .47, .2], ['onion', .25, .47, .2], ['chilli', -.25, .86, -.16], ['potato', .25, .86, -.16]].map(([k, x, y, z], i) => [P => fill(P, crate(P, BX + x, y, BZ + z, .42), k, 11 + i), .14 + i * .07]),
    [P => {                                                       // দাঁড়িপাল্লা আর স্লেট
      P.add(rbox(.66, .34, .025, .01), M.woodDark, BX - .12, 1.36, BZ - .35, -.06); P.add(new THREE.PlaneGeometry(.60, .28), art.slate, BX - .12, 1.361, BZ - .336, -.06);
      const X = BX + .36, Y = 1.36, Z = BZ - .30; P.add(tube([[X, 1.5, BZ - .38], [X, Y + .03, Z]], .004, 3, 5), M.dark); P.add(tube([[X - .17, Y - .008, Z], [X, Y + .01, Z], [X + .17, Y - .008, Z]], .008, 10, 8), M.chrome); P.add(new THREE.SphereGeometry(.015, 10, 8), M.orange[0], X, Y + .01, Z);
      for (const s of [-1, 1]) { const px = X + s * .17, py = Y - .25; for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2; P.add(tube([[px, Y - .01, Z], [px + Math.cos(a) * .075, py + .01, Z + Math.sin(a) * .075]], .0022, 2, 4), M.steel); } P.add(lathe([[0, 0], [.045, .004], [.08, .022], [.083, .024], [.045, .009], [0, .006]], 24), M.chrome, px, py, Z); }
      for (let i = 0; i < 4; i++) P.add(new THREE.SphereGeometry(.024, 10, 8), veg.onion, X - .17 + Math.cos(i * 1.7) * .03, Y - .218, Z + Math.sin(i * 1.7) * .03); P.add(cyl(.022, .026, .05, 6), M.dark, X + .17, Y - .22, Z);
    }, .44]]);

  /* ৬. রাস্তার খবরের সিগন্যাল */
  const SX = -2.75, SZ = 2.05;
  part('roads', v3(-2.8, 1.6, 2.2), -1.1, [
    [P => {
      P.add(rbox(.56, .09, .44, .03), M.dark, SX, .06, SZ); P.add(rbox(.44, .05, .34, .02), M.orange, SX, .125, SZ); P.add(cyl(.035, .04, 1.9, 14), M.steel, SX, 1.05, SZ);
      for (let i = 0; i < 4; i++) P.add(cyl(.0395, .04, .12, 14, true), i % 2 ? M.white[0] : M.orange[0], SX, .25 + i * .12, SZ);
      for (const a of [-1, 1]) for (const b of [-1, 1]) P.add(cyl(.014, .014, .02, 6), M.steel, SX + a * .17, .155, SZ + b * .12);
    }, 0],
    [P => {
      P.add(rbox(.27, .76, .17, .045, 3), M.dark, SX, 2.12, SZ + .03);
      [art.red, art.yellow, art.green].forEach((m, i) => { const y = 2.35 - i * .23; P.add(new THREE.SphereGeometry(.078, 22, 12), m, SX, y, SZ + .11, 0, 0, 0, 1, 1, .38); P.add(new THREE.CylinderGeometry(.093, .1, .14, 24, 1, true, PI * .62, PI * 1.76).rotateX(PI / 2), M.gasket, SX, y, SZ + .17, 0, 0, 0); });
    }, .2],
    [P => {
      P.add(plate(rrect(.86, .5, .05), .03, .008), M.green, SX + .02, 1.42, SZ + .045); P.add(new THREE.PlaneGeometry(.80, .44), art.road, SX + .02, 1.42, SZ + .0765);
      for (const a of [-1, 1]) for (const b of [-1, 1]) P.add(cyl(.01, .01, .008, 6), M.chrome, SX + .02 + a * .39, 1.42 + b * .21, SZ + .078, PI / 2);
    }, .3],
    [P => {                                                       // শঙ্কু
      for (const [x, z] of [[SX + .62, SZ + .28], [SX - .5, SZ + .5]]) { P.add(rbox(.3, .03, .3, .014), M.orange[0], x, .025, z); P.add(lathe([[.115, 0], [.02, .46], [.012, .465]], 24), M.orange[0], x, .035, z); P.add(lathe([[.0855, 0], [.065, .1]], 24), M.white[0], x, .185, z); P.add(lathe([[.0555, 0], [.041, .07]], 24), M.white[0], x, .335, z); }
    }, .4]]);

  /* ৭. আবহাওয়ার মাস্তুল, ছাদে */
  const WX = -2.0;
  part('weather', v3(-.6, 2.6, .8), 1.6, [
    [P => {
      P.add(cyl(.02, .028, 1.35, 12), M.steel, WX, 3.3, 0); P.add(cyl(.09, .1, .03, 20), M.steel, WX, 2.68, 0); for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2; P.add(tube([[WX, 3.15, 0], [WX + Math.cos(a) * .34, 2.68, Math.sin(a) * .34]], .008, 2, 6), M.steel); }
      for (let i = 0; i < 6; i++) P.add(lathe([[.03, .012], [.085, 0], [.09, .004], [.035, .02]], 24), M.white[0], WX + .22, 3.12 + i * .034, 0); P.add(tube([[WX, 3.2, 0], [WX + .22, 3.2, 0]], .01, 2, 8), M.steel);
    }, 0],
    [P => {                                                       // ডিশ
      P.add(lathe([[0, 0], [.1, .012], [.2, .05], [.27, .095], [.275, .1], [.2, .058], [.1, .02], [0, .008]], 40), M.white, WX + .42, 2.93, -.34, -.9, 0, -.5); P.add(cyl(.018, .018, .22, 10), M.steel, WX + .42, 2.82, -.34);
      P.add(tube([[WX + .42, 2.94, -.34], [WX + .53, 3.06, -.55]], .006, 2, 6), M.steel); P.add(new THREE.SphereGeometry(.026, 12, 8), M.accent[0], WX + .53, 3.06, -.55);
    }, .2],
    [P => { P.add(rbox(.5, .022, .022, .008), M.dark, WX, 3.78, 0, 0, .5); P.add(plate(poly([[0, -.075], [.17, -.1], [.12, 0], [.17, .1], [0, .075]]), .02, .004, 2), M.accent[0], WX - .235, 3.78, .13, 0, .5 + PI); P.add(new THREE.ConeGeometry(.03, .09, 12), M.accent[0], WX + .24, 3.78, -.13, 0, .5, -PI / 2); }, .3],
    [P => { P.add(cyl(.018, .018, .1, 12), M.dark, 0, 0, 0); for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2; P.add(tube([[0, .02, 0], [Math.cos(a) * .15, .02, Math.sin(a) * .15]], .006, 2, 6), M.steel); P.add(new THREE.SphereGeometry(.045, 16, 8, 0, PI), M.plastic, Math.cos(a) * .17, .02, Math.sin(a) * .17, 0, -a + PI); } }, .4, v3(0, 3, 0)]]);
  return { list };
}
