
/* ════════════════════════════════════════════════════════════════
   কৌশল ১: Procedural Geometry
   পুরো গাড়িটা কোডে বানানো: বাঁকানো সামনে-পেছনে, ধার-কাটা পাত, চাকার খাঁজ,
   বল্টু, হাতল, কবজা, ওয়াইপার, আয়না, গ্রিল। মাপ মিটারে, সামনে = +X, খোলা পাশ = +Z।
   ════════════════════════════════════════════════════════════════ */
const AXLE = { front: 1.7, rear: -1.75, y: .42, arch: .52 };

/* গাড়ির গায়ের মাপ: [উচ্চতা, পাশ শেষ যেখানে, নাকের ডগা, অর্ধেক চওড়া] */
const SECTION = [[.40, 2.25, 2.62, .96], [.52, 2.25, 2.71, .995], [.85, 2.25, 2.75, 1], [1.08, 2.25, 2.735, 1], [1.20, 2.25, 2.69, 1], [1.28, 2.2, 2.61, 1], [1.34, 2.07, 2.535, 1], [1.42, 2.03, 2.50, .995], [2.42, 1.62, 2.10, .93], [3, 1.4, 1.9, .9]];
function section(y) {
  let i = 0; while (i < SECTION.length - 2 && y > SECTION[i + 1][0]) i++;
  const a = SECTION[i], b = SECTION[i + 1], t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
  return [1, 2, 3].map(k => lerp(a[k], b[k], t));
}
const ROUND = 4.4, pw = (v, e) => Math.sign(v) * Math.abs(v) ** e;
/* সামনের আর পেছনের গোল কোণ (superellipse): th = -90°..90° */
const noseAt = (th, y, off = 0) => { const [xs, f, w] = section(y); return v3(xs + (f + off - xs) * pw(Math.cos(th), 2 / ROUND), y, (w + off) * pw(Math.sin(th), 2 / ROUND)); };
const REAR = { xs: -2.5, f: -2.84 };
const tailAt = (th, y, off = 0) => { const w = section(y)[2]; return v3(REAR.xs + (REAR.f - off - REAR.xs) * pw(Math.cos(th), 2 / ROUND), y, (w + off) * pw(Math.sin(th), 2 / ROUND)); };
const thOf = t => Math.asin(pw(t, ROUND / 2));                // চওড়ার অনুপাত (-1..1) থেকে কোণ
const outwardOf = p => v3(p.x > 0 ? p.x - 1.4 : p.x + 1.9, 0, p.z);

/* গাড়ির চারপাশ ঘুরে একটা রেখা। from/to দিলে খোলা পাশের ফাঁকটা বাদ থাকে */
function around(y, off = 0, from = null, to = null, n = 26) {
  const [xs, , w] = section(y), pts = [], a = -PI / 2;
  if (from !== null) pts.push(v3(from, y, w + off));
  for (let i = 0; i <= n; i++) pts.push(noseAt(-a - PI * i / n, y, off));
  for (let i = 0; i <= n; i++) pts.push(tailAt(a + PI * i / n, y, off));
  if (to !== null) pts.push(v3(to, y, w + off));
  return pts.filter((p, i) => !i || p.distanceTo(pts[i - 1]) > 1e-3);
}

/* চাকার গোল ফাঁকসহ নিচের পাত */
function lowerPanel(x0, x1, y0, y1) {
  const s = new Shape(), N = 46, { arch: R, y: cy } = AXLE;
  const edge = x => { let y = y0; for (const c of [AXLE.front, AXLE.rear]) { const d = Math.abs(x - c); if (d < R) y = Math.max(y, cy + Math.sqrt(R * R - d * d)); } return y; };
  const xs = new Set([x0, x1]); for (let i = 1; i < N; i++) xs.add(lerp(x0, x1, i / N));
  for (const c of [AXLE.front, AXLE.rear]) for (let i = 0; i <= 30; i++) { const x = c - R * Math.cos(PI * i / 30); if (x > x0 && x < x1) xs.add(x); }
  const list = [...xs].sort((a, b) => a - b);
  s.moveTo(x0, y1); for (const x of list) s.lineTo(x, edge(x)); s.lineTo(x1, y1); return s;
}
/* ওপরের পাত একটু ভেতরে হেলানো, তাই z-কে উচ্চতা অনুযায়ী সরানো */
function lean(geo) { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - (1 - section(Math.max(1.34, p.getY(i)))[2])); return geo; }
const SKIN = .045;
/* side=1 খোলা পাশ (+Z), side=-1 অন্য পাশ */
function sidePanel(B, shape, mat, side = 1) {
  const g = lean(plate(shape, SKIN, .011).translate(0, 0, 1 - SKIN));
  if (side < 0) {                                              // আয়নার মতো উল্টো
    g.scale(1, 1, -1); const ng = g.index ? g.toNonIndexed() : g;
    for (const k of ['position', 'normal', 'uv']) { const a = ng.attributes[k], s = a.itemSize, A = a.array; for (let i = 0; i < a.count; i += 3) for (let c = 0; c < s; c++) { const t = A[(i + 1) * s + c]; A[(i + 1) * s + c] = A[(i + 2) * s + c]; A[(i + 2) * s + c] = t; } }
    B.add(ng, mat); return;
  }
  B.add(g, mat);
}
const poly = pts => { const s = new Shape(); pts.forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p)); return s; };
/* কোণ গোল করা বহুভুজ */
function roundPoly(pts, r, S = Shape) {
  const s = new S(), n = pts.length, P = pts.map(p => new Vector2(...p));
  for (let i = 0; i < n; i++) {
    const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n];
    const p = b.clone().add(a.clone().sub(b).setLength(r)), q = b.clone().add(c.clone().sub(b).setLength(r));
    i ? s.lineTo(p.x, p.y) : s.moveTo(p.x, p.y); s.quadraticCurveTo(b.x, b.y, q.x, q.y);
  }
  s.closePath(); return s;
}

/* একটা চাকা একবারই বানানো, তারপর চার জায়গায় বসানো */
function makeWheel(M, side) {
  const B = new Parts(), x = 0, z = side * .83, Y = .41, R = .41;
  const tyre = lathe([[.235, -.115], [.27, -.125], [.33, -.132], [.375, -.126], [.40, -.108], [.408, -.07], [.41, 0], [.408, .07], [.40, .108], [.375, .126], [.33, .132], [.27, .125], [.235, .115]], 56);
  B.add(tyre, M.rubber, x, Y, z, PI / 2);
  for (const rz of [.30, .345]) B.add(new THREE.TorusGeometry(rz, .005, 6, 56), M.rubber, x, Y, z + side * .131);
  const lug = plate(roundPoly([[-.02, -.05], [.02, -.038], [.02, .05], [-.02, .038]], .006), .03, .005, 2);
  for (let i = 0; i < 34; i++) for (const k of DETAIL < 1 ? [-1, 1] : [-1, 0, 1]) {   // টায়ারের খাঁজ
    const a = (i + (k ? .5 : 0)) / 34 * PI * 2;
    const g = lug.clone(); g.rotateX(-PI / 2); g.translate(0, 0, 0); g.scale(1, 1, k ? 1 : .8);
    B.add(g.translate(k * 0, R - .012, k * .078).rotateZ(a), M.rubber, x, Y, z);
  }
  const s = side;
  const rim = lathe([[.245, .10], [.252, .112], [.246, .118], [.232, .112], [.222, .09], [.212, .02], [.19, .0], [.15, .012], [.11, .045], [.07, .05], [0, .05]], 48);
  B.add(rim, M.top[0], x, Y, z + s * .005, s * PI / 2);
  B.add(new THREE.TorusGeometry(.243, .009, 8, 48), M.chrome, x, Y, z + s * .12);
  for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; B.add(new THREE.CapsuleGeometry(.014, .03, 3, 8), M.gap, x + Math.cos(a) * .178, Y + Math.sin(a) * .178, z + s * .012, 0, 0, a); }
  B.add(lathe([[0, .062], [.03, .06], [.055, .048], [.07, .024], [.074, 0]], 28), M.chrome, x, Y, z + s * .052, s * PI / 2);
  for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + .2; B.add(cyl(.013, .013, .03, 6), M.steel, x + Math.cos(a) * .105, Y + Math.sin(a) * .105, z + s * .06, PI / 2); }
  B.add(cyl(.2, .2, .06, 24), M.dark, x, Y, z - s * .06, PI / 2);
  return B.build().children;
}

function makeVan(Q, M, art) {
  const van = new Group(), B = new Parts(), anim = {};
  const [body, cream, band] = [M.body, M.top, M.band];
  const beltY = 1.34, roofY = 2.42, hatchX = [-2.36, .70], lowX = [-1.15, .72];

  /* ── নিচের কাঠামো: চেসিস, অ্যাক্সেল, পাতি স্প্রিং ── */
  for (const z of [-.45, .45]) B.add(rbox(5.0, .12, .08, .015), M.dark, -.1, .47, z);
  for (const x of [AXLE.front, AXLE.rear]) {
    B.add(cyl(.05, .05, 1.5, 12), M.dark, x, .41, 0, PI / 2); B.add(new THREE.SphereGeometry(.13, 16, 12), M.dark, x, .41, 0);
    for (const z of [-.62, .62]) for (let k = 0; k < 4; k++) B.add(rbox(1.0 - k * .2, .016, .07, .004), M.dark, x, .36 - k * .017, z);
  }
  B.add(tube([[-.6, .36, -.5], [-1.2, .33, -.55], [-2.2, .34, -.58], [-2.95, .33, -.6]], .032, 30, 10), M.steel);   // সাইলেন্সার
  B.add(cyl(.085, .085, .6, 18), M.steel, -.95, .34, -.53, 0, 0, PI / 2);
  const wheels = { 1: makeWheel(M, 1), '-1': makeWheel(M, -1) };
  for (const x of [AXLE.front, AXLE.rear]) for (const s of [1, -1]) {
    for (const w of wheels[s]) B.add(w.geometry, w.material, x);
    B.add(new THREE.CylinderGeometry(AXLE.arch + .01, AXLE.arch + .01, .42, 28, 1, true, PI / 2, PI), M.gasket, x, AXLE.y, s * .775, PI / 2, 0, 0);
    B.add(new THREE.CylinderGeometry(AXLE.arch, AXLE.arch, .42, 28, 1, true, PI / 2, PI).scale(-1, 1, 1), M.gasket, x, AXLE.y, s * .775, PI / 2, 0, 0);
    B.add(new THREE.TorusGeometry(AXLE.arch - .003, .021, 10, 36, PI), M.gasket, x, AXLE.y, s * 1.0);
    const flap = plate(rrect(.03, .3, .008), .26, .004); B.add(flap, M.gasket, x - .56, .40, s * .84 - .13);
  }

  /* ── সামনে আর পেছনে বাঁকানো গা ── */
  const wrap = (at, th0, th1, y0, y1, mat, nu = 48, nv = 14) => B.add(surface((u, v) => at(lerp(th0, th1, u), lerp(y0, y1, v)), nu, nv, outwardOf), mat);
  const H = PI / 2, ws = { t: .865, y0: 1.47, y1: 2.29 }, tw = thOf(ws.t);
  wrap(noseAt, -H, H, .40, beltY, body[0], 72, 26);
  wrap(noseAt, -H, H, beltY, ws.y0, cream[0], 72, 5);
  wrap(noseAt, -H, -tw, ws.y0, ws.y1, cream[0], 14, 12); wrap(noseAt, tw, H, ws.y0, ws.y1, cream[0], 14, 12);
  wrap(noseAt, -H, H, ws.y1, roofY, cream[0], 72, 4);
  wrap(tailAt, -H, H, .44, beltY, body[0], 72, 14); wrap(tailAt, -H, H, beltY, roofY, cream[0], 72, 14);

  /* সামনের কাচ: দুই ভাগ, রাবারের ঘের, মাঝে খাড়া দণ্ড */
  const onFace = (t, y, off = 0) => noseAt(thOf(t), y, off);
  B.add(surface((u, v) => onFace(lerp(-ws.t, ws.t, u), lerp(ws.y0, ws.y1, v), -.006), 40, 8, outwardOf), M.glass);
  const ring = (at, t0, t1, y0, y1, rr_, r, mat, off = .004) => {                // তলের ওপর গোল-কোণ ঘের
    const sh = rrect(t1 - t0, y1 - y0, rr_, Shape, (t0 + t1) / 2, (y0 + y1) / 2).getSpacedPoints(90); sh.pop();
    B.add(tube(sh.map(p => at(p.x, p.y, off)), r, 130, 8, true), mat);
  };
  ring(onFace, -ws.t, ws.t, ws.y0, ws.y1, .07, .026, M.gasket);
  B.add(tube([onFace(0, ws.y0, .004), onFace(0, ws.y1, .004)], .018, 4, 8), M.gasket);
  for (const s of [-1, 1]) {                                                       // ওয়াইপার
    const a = onFace(s * .22, 1.44, .03), b = onFace(s * .46, 1.80, .03);
    B.add(tube([a, a.clone().lerp(b, .5).add(v3(.012, 0, 0)), b], .008, 8, 6), M.dark); B.add(cyl(.022, .026, .03, 12), M.dark, a.x - .01, a.y, a.z, 0, 0, -1.3);
    B.add(tube([onFace(s * .36, 1.62, .018), onFace(s * .51, 1.91, .018)], .010, 6, 6), M.gasket);
  }

  /* ── পাশের পাত: প্রতিটার মাঝে সরু ফাঁক (panel line) ── */
  const low1 = 1.325;
  sidePanel(B, lowerPanel(-2.5, lowX[0] - .01, .44, low1), body); sidePanel(B, lowerPanel(.735, 1.47, .44, low1), body);
  const fender = lowerPanel(1.48, 2.25, .44, low1); sidePanel(B, fender, body); sidePanel(B, fender, body, -1);
  sidePanel(B, lowerPanel(.735, 1.47, .44, low1), body, -1);
  for (const [a, b] of [[-2.5, -1.16], [-1.15, -.215], [-.205, .725]]) sidePanel(B, lowerPanel(a, b, .44, low1), body, -1);
  const u0 = 1.355, u1 = 2.415, slant = y => section(y)[0];
  sidePanel(B, poly([[-2.5, u0], [hatchX[0] - .01, u0], [hatchX[0] - .01, u1], [-2.5, u1]]), cream);
  sidePanel(B, poly([[hatchX[0], 2.35], [hatchX[1], 2.35], [hatchX[1], u1], [hatchX[0], u1]]), cream);
  sidePanel(B, poly([[hatchX[1] + .01, u0], [.80, u0], [.80, u1], [hatchX[1] + .01, u1]]), cream);
  sidePanel(B, poly([[-2.5, u0], [.80, u0], [.80, u1], [-2.5, u1]]), cream, -1);
  const win = [[.90, 1.47], [slant(1.47) - .12, 1.47], [slant(2.28) - .10, 2.28], [.90, 2.28]];
  for (const s of [1, -1]) {
    const door = poly([[.81, u0], [slant(u0) - .01, u0], [slant(u1), u1], [.81, u1]]); door.holes.push(roundPoly(win, .07, Path));
    sidePanel(B, door, cream, s);
    const sh = roundPoly(win, .07), z = y => s * (section(y)[2] - .02);
    const gl = new THREE.ShapeGeometry(sh, 6), p = gl.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, z(p.getY(i))); B.add(gl, M.glass);
    const edge = sh.getSpacedPoints(70); edge.pop();
    B.add(tube(edge.map(q => v3(q.x, q.y, s * (section(q.y)[2] + .002))), .019, 90, 8, true), M.gasket);
    /* দরজার হাতল, কবজা, আয়না */
    const hz = s * 1.0;
    B.add(rbox(.2, .055, .012, .006), M.chrome, .98, 1.22, hz + s * .004); B.add(tube([[.90, 1.22, hz + s * .006], [.91, 1.222, hz + s * .04], [.98, 1.224, hz + s * .05], [1.05, 1.222, hz + s * .04], [1.06, 1.22, hz + s * .006]], .011, 20, 8), M.chrome);
    B.add(cyl(.011, .011, .014, 12), M.steel, 1.12, 1.18, hz + s * .004, PI / 2);
    for (const y of [1.12, 1.52, 2.2]) B.add(cyl(.014, .014, .09, 10), M.steel, slant(y) - (y < 1.3 ? .78 : .02), y, s * (section(y)[2] + .008));
    const mx = 2.06; B.add(tube([[mx, 1.62, s * .97], [mx + .06, 1.66, s * 1.14], [mx + .06, 1.9, s * 1.18], [mx - .06, 2.05, s * .955]], .011, 26, 8), M.dark);
    B.add(rbox(.05, .32, .2, .024, 3), M.dark, mx + .07, 1.8, s * 1.2, 0, s * .22); B.add(rbox(.006, .28, .165, .003), M.chrome, mx + .043, 1.8, s * 1.195, 0, s * .22);
    /* ইন্ডিকেটর */
    const ip = noseAt(s * 1.12, 1.05, .008); B.add(new THREE.SphereGeometry(.042, 16, 10), M.amber, ip.x, ip.y, ip.z, 0, -s * .6, 0, .7, 1, 1.2);
    /* পাশের ছোট বাতি */
    for (const x of [-2.38, 1.56]) { B.add(rbox(.09, .035, .02, .009), M.amber, x, .80 + (x > 0 ? .28 : .35), hz + s * .006); }
  }
  /* তেলের ঢাকনা আর বাতাসের খাঁজ */
  B.add(cyl(.085, .09, .02, 28), body[1], -2.37, 1.0, 1.006, PI / 2); B.add(rbox(.08, .018, .018, .006), M.chrome, -2.37, 1.0, 1.02);
  for (let i = 0; i < 6; i++) B.add(rbox(.34, .017, .026, .008), body[1], -.68, .66 + i * .05, -1.002, .5);

  /* ভেতরে আলো না ঢোকে এমন কালো পেছন, যাতে ফাঁকগুলো গাঢ় দেখায় */
  for (const s of [-1, 1]) B.add(rbox(.95, 1.9, .01, .002), M.gap, 1.2, 1.3, s * .90 * 1, 0, 0, 0, s > 0 ? .0001 : .0001);

  /* ── ছাদ ── */
  const top = [[0, 0], [.012, .055], [.045, .105], [.10, .145], [.18, .17], [.34, .188], [.60, .2], [.93, .205]];
  const outline = around(roofY, 0, null, null, 30); const roofPos = [];
  const rings = top.map(([d, h]) => outline.map(p => {
    const k = (section(roofY)[2] - d) / section(roofY)[2], cx = clamp(p.x, REAR.xs, section(roofY)[0]);
    const ex = p.x - cx, z = p.z * k; return v3((p.x > 0 ? Math.min(cx, 2) : cx) + ex * Math.max(0, 1 - d / .42) - Math.sign(ex) * Math.max(0, d - .42) * .6, roofY + h, z);
  }));
  const rg = []; for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < outline.length; i++) { const k = (i + 1) % outline.length; rg.push([rings[j][i], rings[j][k], rings[j + 1][k], rings[j + 1][i]]); }
  const rIdx = [], rp = []; rings.flat().forEach(p => rp.push(p.x, p.y, p.z)); const W = outline.length;
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < W; i++) { const k = (i + 1) % W, a = j * W + i, b = j * W + k, c = b + W, d = a + W; rIdx.push(a, b, c, a, c, d); }
  const roof = new THREE.BufferGeometry(); roof.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); roof.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(rp.length / 3 * 2), 2)); roof.setIndex(rIdx); roof.computeVertexNormals();
  if (roof.attributes.normal.getY(W * 5 + 3) < 0) { const ix = roof.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } roof.computeVertexNormals(); }
  B.add(roof, cream[0]);
  const closed = pts => [...pts, pts[0].clone(), pts[1].clone()];
  B.add(sweep(closed(around(roofY, .0)), [[0, -.02], [.028, -.02], [.034, .004], [.022, .01], [.016, 0], [0, 0]]), M.chrome);    // পানি নামার নালা
  /* কমলা বেল্ট আর দুই পাশে ক্রোম রেখা */
  const belt = around(beltY, 0, lowX[1] + .015, lowX[0] - .015);
  B.add(sweep(belt, [[-.01, -.05], [.011, -.05], [.016, -.044], [.016, .044], [.011, .05], [-.01, .05]]), band[0]);
  for (const h of [-.056, .056]) B.add(tube(belt.map(p => p.clone().setY(beltY + h).add(v3(0, 0, Math.sign(p.z) * .008))), .0085, 220, 6), M.chrome);
  /* নিচের সিল */
  for (const s of [-1, 1]) B.add(rbox(2.36, .07, .05, .018), M.dark, -.02, .425, s * .975);

  /* ── নাক: গ্রিল, হেডলাইট, বাম্পার, চিহ্ন ── */
  const seg = (t0, t1, y, off, n = 24) => Array.from({ length: n + 1 }, (_, i) => onFace(lerp(t0, t1, i / n), y, off));
  B.add(surface((u, v) => onFace(lerp(-.44, .44, u), lerp(.68, .99, v), .003), 20, 4, outwardOf), M.gap);
  ring(onFace, -.45, .45, .675, .995, .10, .017, M.chrome, .008);
  for (let i = 0; i < 6; i++) B.add(tube(seg(.425, -.425, .715 + i * .048, .010), .0125, 24, 8), M.chrome);
  for (const z of [-.15, .15]) B.add(tube([onFace(z, .68, .012), onFace(z, .99, .012)], .009, 4, 6), M.chrome);
  anim.heads = [];
  for (const s of [-1, 1]) {
    const z = s * .68, y = .90, x = onFace(.68, y).x - .02;
    const bowl = lathe([[0, -.03], [.07, -.02], [.12, .01], [.15, .05]], 36), bez = lathe([[.142, .045], [.15, .066], [.163, .07], [.178, .055], [.185, .02], [.185, -.05]], 40);
    B.add(bowl, M.chrome, x, y, z, 0, 0, -PI / 2); B.add(bez, M.chrome, x, y, z, 0, 0, -PI / 2);
    B.add(new THREE.SphereGeometry(.052, 20, 14), M.head, x + .015, y, z);
    B.add(new THREE.TorusGeometry(.098, .006, 6, 36), M.chrome, x + .035, y, z, 0, PI / 2);
    const lens = new THREE.SphereGeometry(.3, 28, 8, 0, PI * 2, 0, .5); lens.translate(0, -.3 + .085, 0); B.add(lens, M.lens, x, y, z, 0, 0, -PI / 2);
    for (let i = -2; i <= 2; i++) B.add(rbox(.006, Math.sqrt(.02 - (i * .045) ** 2) * 1.75, .005, .002), M.lens, x + .07 - Math.abs(i) * .004, y, z + i * .045);
    for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2 + .5; B.add(cyl(.008, .008, .012, 8), M.steel, x + .068, y + Math.cos(a) * .165, z + Math.sin(a) * .165, 0, 0, PI / 2); }
    anim.heads.push(v3(x + .1, y, z));
    /* কুয়াশার বাতি */
    B.add(lathe([[0, -.05], [.05, -.04], [.068, 0], [.07, .02], [.062, .024]], 24), M.dark, 2.83, .69 - .03, s * .43, 0, 0, -PI / 2); B.add(new THREE.SphereGeometry(.058, 18, 10), M.amber, 2.835, .66, s * .43, 0, 0, 0, .4, 1, 1);
  }
  const bar = at => Array.from({ length: 31 }, (_, i) => at(lerp(1.28, -1.28, i / 30), .53, .085));
  const prof = [[-.02, -.085], [.012, -.085], [.03, -.07], [.04, -.03], [.04, .03], [.03, .07], [.012, .085], [-.02, .085]];
  B.add(sweep(bar(noseAt), prof), M.chrome);
  B.add(sweep(Array.from({ length: 31 }, (_, i) => tailAt(lerp(-1.28, 1.28, i / 30), .53, .085)), prof), M.chrome);
  B.add(rbox(.03, .05, 1.1, .012), M.gasket, 2.875, .53, 0);
  for (const s of [-1, 1]) { B.add(plate(roundPoly([[-.03, -.1], [.03, -.1], [.022, .11], [-.022, .11]], .012), .05, .01), M.chrome, 2.84, .55, s * .62 - .025, 0, 0, 0, 1.4, 1, 1); for (const z of [.3, .85]) { const p = noseAt(thOf(s * z), .53, .125); B.add(new THREE.SphereGeometry(.016, 10, 8), M.steel, p.x, p.y, p.z); } }
  /* নম্বরপ্লেটের জায়গায় নাম */
  B.add(rbox(.012, .13, .46, .005), M.dark, 2.89, .40, 0); B.add(new THREE.PlaneGeometry(.44, .11), art.plate, 2.8975, .40, 0, 0, PI / 2);

  /* লোগো আর লেখা (গায়ে আঁকা) */
  const skinDecal = (f, mat) => B.add(f, mat);
  skinDecal(surface((u, v) => onFace(lerp(.155, -.155, u), lerp(1.015, 1.285, v), .006), 10, 8, outwardOf), art.badge);
  const flat = (w, h, x, y, s, mat) => { const g = new THREE.PlaneGeometry(w, h, 1, 2), p = g.attributes.position; if (s < 0) g.rotateY(PI); for (let i = 0; i < p.count; i++) { p.setX(i, p.getX(i) + x); p.setY(i, p.getY(i) + y); p.setZ(i, s * (section(Math.max(1.34, p.getY(i)))[2] + .003)); } return g; };
  B.add(flat(2.5, .80, -.95, 1.88, -1), art.sideName); B.add(flat(1.7, .32, -.38, .98, -1), art.sideLine);
  B.add(flat(.36, .36, 1.1, .95, 1), art.doorBadge); B.add(flat(.36, .36, 1.1, .95, -1), art.doorBadge);

  /* ── ছাদের ওপর: সাইনবোর্ড, র‍্যাক, সোলার প্যানেল, মাইক ── */
  const sb = [1.82, 2.74];
  B.add(rbox(.2, .36, 1.62, .05, 3), body[1], sb[0], sb[1], 0); B.add(rbox(.02, .29, 1.53, .02), M.chrome, sb[0] + .096, sb[1], 0);
  B.add(new THREE.PlaneGeometry(1.5, .26), art.sign, sb[0] + .108, sb[1], 0, 0, PI / 2);
  for (const z of [-.6, .6]) B.add(cyl(.025, .035, .12, 10), M.steel, sb[0] - .02, 2.56, z);
  const rack = (pts, r = .016) => B.add(tube(pts, r, 60, 8), M.steel);
  for (const y of [2.72, 2.80]) { const c = rrect(3.3, 1.5, .16).getSpacedPoints(80); c.pop(); B.add(tube(c.map(p => v3(p.x - .78, y, p.y)), .014, 160, 7, true), M.steel); }
  for (let i = 0; i < 7; i++) { const x = -2.25 + i * .49; rack([[x, 2.60, -.75], [x, 2.66, -.75], [x, 2.80, -.75]], .012); rack([[x, 2.60, .75], [x, 2.66, .75], [x, 2.80, .75]], .012); rack([[x, 2.70, -.75], [x, 2.70, .75]], .011); }
  /* সোলার প্যানেল */
  B.add(rbox(1.25, .035, 1.05, .01), M.steel, -.55, 2.80, 0, 0, 0, .05); B.add(new THREE.PlaneGeometry(1.2, 1.0).rotateX(-PI / 2), art.solar, -.55, 2.8195, 0, 0, 0, .05);
  /* মাইক: চার মুখের চোঙা */
  const horn = lathe([[.03, 0], [.034, .07], [.05, .14], [.085, .21], [.14, .27], [.205, .305], [.212, .312], [.205, .30], [.13, .262], [.07, .2], [.03, .12]], 36);
  B.add(cyl(.025, .03, .62, 12), M.steel, .72, 2.9, 0); B.add(cyl(.07, .09, .03, 18), M.steel, .72, 2.64, 0);
  for (const [a, y] of [[.35, 3.1], [-.35 - PI / 2 + .35, 3.1], [PI / 2 + .25, 3.1], [PI + .25, 3.1]]) {
    const hx = .72 + Math.cos(a) * .1, hz = -Math.sin(a) * .1, q = new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), v3(Math.cos(a), .06, -Math.sin(a)).normalize()), e = new THREE.Euler().setFromQuaternion(q);
    B.add(horn, M.steel, hx, y, hz, e.x, e.y, e.z); B.add(cyl(.055, .05, .1, 18), M.dark, .72 + Math.cos(a) * .07, y, -Math.sin(a) * .07, e.x, e.y, e.z); B.add(new THREE.TorusGeometry(.209, .008, 6, 36), M.accent[1], hx + Math.cos(a) * .31, y + .0187, hz - Math.sin(a) * .31, 0, a + PI / 2, 0);
  }

  /* ── পেছন: জোড়া দরজা, মই, লাল বাতি ── */
  const onTail = (t, y, off = 0) => tailAt(thOf(t), y, off);
  B.add(tube([onTail(0, .6, .002), onTail(0, 2.36, .002)], .0065, 20, 5), M.gap);
  for (const s of [-1, 1]) {
    ring(onTail, s > 0 ? .16 : -.72, s > 0 ? .72 : -.16, 1.52, 2.2, .07, .018, M.gasket);
    B.add(surface((u, v) => onTail(s * lerp(.16, .72, u), lerp(1.52, 2.2, v), .003), 10, 4, outwardOf), M.glass);
    B.add(surface((u, v) => onTail(s * lerp(.16, .72, u), lerp(1.52, 2.2, v), .0015), 10, 4, outwardOf), M.gap);
    B.add(tube([onTail(s * .80, .6, .002), onTail(s * .80, 2.36, .002)], .0055, 20, 5), M.gap);
    for (const y of [.8, 1.2, 1.6, 2.15]) { const p = onTail(s * .80, y, .01); B.add(cyl(.016, .016, .1, 10), M.steel, p.x, p.y, p.z); }
    B.add(rbox(.03, .16, .035, .012), M.chrome, -2.865, 1.16, s * .07);
    const tp = tailAt(s * 1.02, 1.0, .004); B.add(rbox(.05, .26, .11, .02, 3), M.tail, tp.x, 1.02, tp.z, 0, s * .55); B.add(rbox(.052, .09, .112, .02, 3), M.amber, tp.x, .84, tp.z, 0, s * .55);
  }
  for (const z of [.44, .76]) B.add(tube([[-2.86, .72, z], [-2.95, .76, z], [-2.97, 1.6, z], [-2.95, 2.5, z], [-2.86, 2.74, z], [-2.5, 2.78, z]], .015, 50, 8), M.steel);
  for (let i = 0; i < 8; i++) B.add(tube([[-2.965, .88 + i * .23, .44], [-2.965, .88 + i * .23, .76]], .012, 2, 7), M.steel);

  /* ── বল্টু ── */
  const bolt = cyl(.0095, .011, .011, 6), bolts = [];
  for (const s of [-1, 1]) {
    for (let x = -2.42; x < 2.2; x += .155) if (!(s > 0 && x > lowX[0] - .05 && x < lowX[1] + .03)) bolts.push([x, 1.262, s * 1.002, PI / 2 * s]);
    for (const c of [AXLE.front, AXLE.rear]) for (let i = 0; i <= 10; i++) { const a = PI * (.06 + .88 * i / 10), x = c + Math.cos(a) * (AXLE.arch + .035), y = AXLE.y + Math.sin(a) * (AXLE.arch + .035); if (x < 2.24 && x > -2.49) bolts.push([x, y, s * 1.002, PI / 2 * s]); }
    for (let x = -2.4; x < .75; x += .2) bolts.push([x, 2.385, s * (section(2.385)[2] + .002), PI / 2 * s]);
    for (let y = 1.45; y < 2.34; y += .15) { bolts.push([-2.44, y, s * (section(y)[2] + .002), PI / 2 * s]); if (s < 0) for (const x of [.765]) bolts.push([x, y, s * (section(y)[2] + .002), PI / 2 * s]); }
  }
  for (const b of bolts) B.add(bolt, M.steel, b[0], b[1], b[2], b[3]);

  /* ── ভেতরের ঘর ── */
  const I = { floor: .63, zBack: -.862 };
  B.add(rbox(3.45, .07, 1.84, .01), M.deck, -.78, .595, 0);
  B.add(rbox(3.45, 1.78, .03, .006), M.mint[0], -.78, 1.52, I.zBack); B.add(rbox(.03, 1.78, 1.8, .006), M.mint[0], -2.49, 1.52, 0);
  B.add(rbox(.04, 1.78, 1.8, .008), M.mint[0], .88, 1.52, 0);
  B.add(rbox(3.4, .03, 1.76, .006), M.white[0], -.78, 2.40, 0);
  for (let i = 0; i < 8; i++) B.add(rbox(.012, 1.74, .01, .003), M.mint[1], -2.3 + i * .42, 1.52, I.zBack + .018);   // দেওয়ালের তক্তা
  { const x = AXLE.rear, t = 1.36; B.add(rbox(1.14, t - .63, .025, .006), M.mint[0], x, (t + .63) / 2, .545); for (const a of [-.57, .57]) B.add(rbox(.025, t - .63, .40, .006), M.mint[0], x + a, (t + .63) / 2, .745); B.add(rbox(1.14, .72, .025, .006), M.mint[0], x, .99, -.545); B.add(rbox(1.18, .03, .34, .01), M.wood, x, 1.36, -.70); B.add(rbox(1.24, .035, .46, .012), M.wood, x + .01, t + .012, .715); }   // চাকার ওপরের তাক
  for (const z of [-.35, .45]) { B.add(rbox(2.6, .03, .07, .012), M.chrome, -.8, 2.375, z); B.add(rbox(2.5, .018, .045, .008), M.strip, -.8, 2.358, z); }
  /* চালকের ঘর */
  B.add(rbox(1.5, .06, 1.8, .02), M.dark, 1.6, .62, 0);
  for (const s of [-1, 1]) { B.add(rbox(.48, .16, .5, .06, 4), M.cloth, 1.2, 1.02, s * .45); B.add(rbox(.14, .68, .48, .06, 4), M.cloth, .99, 1.40, s * .45, 0, 0, .12); B.add(rbox(.42, .34, .44, .03), M.dark, 1.2, .8, s * .45); }
  B.add(rbox(.34, .26, 1.74, .09, 4), M.plastic, 2.14, 1.28, 0); B.add(new THREE.TorusGeometry(.19, .015, 10, 36), M.plastic, 1.78, 1.5, -.45, 0, PI / 2 - .5, 0); B.add(tube([[1.8, 1.49, -.45], [2.1, 1.25, -.45]], .02, 4, 8), M.plastic);

  van.add(B.build());

  /* ── যা খোলে ১: ওপরের পাল্লা (ছাউনি হয়ে যায়) ── */
  const hy = 2.335, hz = section(hy)[2] - .01, hatch = new Group(), HB = new Parts();
  hatch.position.set(0, hy, hz);
  {
    const s = poly([[hatchX[0], 1.355], [hatchX[1], 1.355], [hatchX[1], 2.34], [hatchX[0], 2.34]]);
    const g = lean(plate(s, SKIN, .011).translate(0, 0, 1 - SKIN)).translate(0, -hy, -hz); HB.add(g, cream);
    HB.add(flat(2.35, .75, -.83, 1.86, 1).translate(0, -hy, -hz), art.sideName);
    const inz = y => section(y)[2] - SKIN - .012 - hz;
    for (const y of [1.45, 2.25]) HB.add(rbox(2.9, .05, .03, .008), M.steel, -.83, y - hy, inz(y)); for (const x of [-2.28, -.83, .62]) HB.add(rbox(.05, .84, .03, .008), M.steel, x, 1.85 - hy, inz(1.85), .065);
    HB.add(rbox(.26, .03, .02, .008), M.chrome, -.83, 1.42 - hy, section(1.42)[2] - hz + .012);
    for (let i = 0; i < 5; i++) HB.add(cyl(.016, .016, .16, 10), M.steel, lerp(-2.15, .5, i / 4), 0, .012, 0, 0, PI / 2);
    /* ঝোলানো বাতির সারি */
    const wire = []; const nB = 11;
    for (let i = 0; i <= nB * 4; i++) { const u = i / (nB * 4), sag = Math.abs(Math.sin(u * nB * PI)); wire.push(v3(lerp(hatchX[0] + .06, hatchX[1] - .06, u), 1.385 - hy - .0, inz(1.4) - .02 - sag * .05)); }
    HB.add(tube(wire, .004, 120, 5), M.gasket);
    for (let i = 0; i < nB; i++) { const x = lerp(hatchX[0] + .06, hatchX[1] - .06, (i + .5) / nB), z = inz(1.4) - .07; HB.add(cyl(.013, .013, .03, 8), M.gasket, x, 1.385 - hy, z - .01, PI / 2); HB.add(new THREE.SphereGeometry(.027, 14, 10), M.bulb, x, 1.385 - hy, z - .045, 0, 0, 0, 1, 1, 1.2); }
  }
  hatch.add(HB.build(true, hatch.position)); van.add(hatch); anim.hatch = hatch;

  /* ── যা খোলে ২: নিচের পাল্লা (বারান্দা হয়ে যায়) ── */
  const low = new Group(), LB = new Parts(), ly = .47, lz = .985; low.position.set(0, ly, lz);
  const ls = poly([[lowX[0], .44], [lowX[1], .44], [lowX[1], 1.34], [lowX[0], 1.34]]);
  LB.add(plate(ls, SKIN, .011).translate(0, -ly, 1 - SKIN - lz), body);
  LB.add(rbox(lowX[1] - lowX[0] - .02, .1, .026, .006), band[0], (lowX[0] + lowX[1]) / 2, beltY - ly - .005, .019);
  LB.add(rbox(lowX[1] - lowX[0] - .06, .84, .014, .004), M.deck, (lowX[0] + lowX[1]) / 2, .43, -.038);
  const stud = plate(roundPoly([[-.035, 0], [0, .009], [.035, 0], [0, -.009]], .002), .007, .002, 2);
  for (let i = 0; i < 17; i++) for (let j = 0; j < 8; j++) LB.add(stud, M.deck, lerp(lowX[0] + .09, lowX[1] - .09, i / 16), .07 + j * .104, -.047, 0, 0, (i + j) % 2 ? .78 : -.78);
  const LP = new Parts(); for (const x of [-1.02, .59]) { LP.add(cyl(.018, .018, .46, 10), M.steel, x, .80, .23, PI / 2); LP.add(cyl(.045, .05, .014, 16), M.steel, x, .80, .455, PI / 2); }
  const legs = LP.build(); low.add(legs);
  LB.add(flat(1.5, .30, -.215, .93, 1).translate(0, -ly, -lz), art.sideLine);
  low.add(LB.build(true, low.position)); van.add(low); anim.low = low;

  /* গ্যাস-স্ট্রাট: ছাউনি ধরে রাখে */
  anim.struts = [-2.3, .64].map(x => {
    const g = new Group(), P = new Parts(); P.add(cyl(.016, .016, .5, 12), M.dark, 0, .25, 0); P.add(cyl(.009, .009, .6, 10), M.chrome, 0, .6, 0); g.add(P.build()); van.add(g);
    return { g, a: v3(x, 1.62, .88), b: v3(x, -.60, -.06) };
  });

  /* k = 0 বন্ধ, 1 পুরো খোলা */
  anim.open = k => {
    hatch.rotation.x = -1.78 * k; low.rotation.x = PI / 2 * clamp(k * 1.25 - .25, 0, 1); legs.visible = k > .55; legs.scale.z = Math.max(.01, smoothstep(k, .55, 1));
    for (const s of anim.struts) {
      s.g.visible = k > .02; const b = s.b.clone().applyAxisAngle(v3(1, 0, 0), hatch.rotation.x).add(hatch.position), d = b.sub(s.a), L = d.length();
      s.g.position.copy(s.a); s.g.quaternion.setFromUnitVectors(v3(0, 1, 0), d.normalize()); s.g.scale.set(1, L / .9, 1);
    }
  };
  anim.open(0);
  return { van, anim };
}
