/* ════════════════════════════════════════════════════════════════
   ০. শুরু: ফোনের ক্ষমতা মাপা, ছোট ছোট হাতিয়ার
   ════════════════════════════════════════════════════════════════ */
const { Vector2, Vector3, Color, Group, Mesh, Shape, Path, MathUtils } = THREE;
const { lerp, clamp, smoothstep } = MathUtils;
const PI = Math.PI;
const v3 = (x, y, z) => new Vector3(x, y, z);
const wait = () => new Promise(r => setTimeout(() => window.JKGone || r()));          // ভারী কাজের ফাঁকে পাতাকে দম নিতে দেওয়া

/* একই ছবি প্রতিবার পেতে নিজের র‍্যান্ডম */
function seeded(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rnd = seeded(71);
const rr = (a, b) => a + (b - a) * rnd();

/* তিন স্তরের মান: 'full' (কম্পিউটার), 'phone' (ভালো ফোন), 'lite' (দুর্বল ফোন)
   ঠিকানার শেষে #lite, #phone বা #full লিখে জোর করে যেকোনোটা দেখা যায় */
const QUALITY = {
  full:  { dpr: 2,   maxPixels: 2.6e6, msaa: 4, tex: 512, shadow: 4096, grass: 52000, kash: 420, trees: 74, leaves: 620, palms: 26, physical: true,  post: true,  dofTaps: 44 },
  phone: { dpr: 1.6, maxPixels: 1.1e6, msaa: 4, tex: 512, shadow: 2048, grass: 20000, kash: 220, trees: 48, leaves: 340, palms: 16, physical: false, post: true,  dofTaps: 26 },
  lite:  { dpr: 1,   maxPixels: 5.0e5, msaa: 0, tex: 256, shadow: 1024, grass: 9000,  kash: 90,  trees: 22, leaves: 460, palms: 9,  physical: false, post: false, dofTaps: 0 },
};
function pickQuality(gl) {
  const forced = /(?:#|[?&]q=)(lite|phone|full)\b/.exec(location.hash + location.search);
  if (forced) return forced[1];
  const touch = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700;
  const memory = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 8;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
  const weakGpu = /swiftshader|llvmpipe|software|Mali-(4|T|G3|G51|G52|G57)|Adreno.*\b[3-5]\d\d\b|Adreno.*\b61\d\b|PowerVR/i.test(gpu);
  if (navigator.connection?.saveData || memory <= 3 || cores <= 4 && touch || weakGpu) return 'lite';
  return touch || memory <= 4 || cores <= 4 ? 'phone' : 'full';
}

/* অনেক ছোট অংশ একই রঙের (material) হলে একটা বড় অংশে জোড়া দেওয়া হয়,
   তাতে ফোনকে কম বার আঁকতে হয়। */
class Parts {
  constructor() { this.map = new Map(); }
  add(geo, mat, x = 0, y = 0, z = 0, ax = 0, ay = 0, az = 0, sx = 1, sy = sx, sz = sx) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(new THREE.Matrix4().compose(v3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(ax, ay, az)), v3(sx, sy, sz)));
    for (const k of Object.keys(g.attributes)) if (!/^(position|normal|uv)$/.test(k)) g.deleteAttribute(k);
    const mats = !Array.isArray(mat) ? [mat] : geo.type === 'ExtrudeGeometry' ? mat : [mat[0]];
    const groups = mats.length > 1 && g.groups.length ? g.groups : [{ start: 0, count: Infinity, materialIndex: 0 }];
    for (const r of groups) {
      const m = mats[r.materialIndex], piece = new THREE.BufferGeometry();
      for (const k of ['position', 'normal', 'uv']) {
        const a = g.attributes[k], end = Math.min(a.count, r.start + r.count);
        piece.setAttribute(k, new THREE.BufferAttribute(a.array.slice(r.start * a.itemSize, end * a.itemSize), a.itemSize));
      }
      if (!this.map.has(m)) this.map.set(m, []);
      this.map.get(m).push(piece);
    }
    return this;
  }
  /* pivot: যে অংশ কবজায় ঘোরে তার কেন্দ্র; মাপ তবু পুরো গাড়ির হিসাবেই থাকে, তাই কাদা-ক্ষয় ঠিক জায়গায় পড়ে */
  build(shadow = true, pivot = null) {
    const out = new Group();
    for (const [m, list] of this.map) {
      const mesh = new Mesh(THREE.mergeGeometries(list), m);
      if (pivot) { mesh.geometry.translate(pivot.x, pivot.y, pivot.z); mesh.position.copy(pivot).negate(); }
      mesh.castShadow = shadow && !m.transparent; mesh.receiveShadow = !m.transparent;
      out.add(mesh);
    }
    return out;
  }
}

/* স্থির অনেকগুলো দলকে এক রঙের এক জিনিস বানানো */
function flatten(groups) {
  const by = new Map(), out = new Group();
  for (const g of groups) { g.updateMatrixWorld(true); g.traverse(o => { if (o.isMesh) { const q = o.geometry.clone().applyMatrix4(o.matrixWorld); by.has(o.material) ? by.get(o.material).push(q) : by.set(o.material, [q]); } }); }
  for (const [m, l] of by) { const k = new Mesh(THREE.mergeGeometries(l), m); k.receiveShadow = true; out.add(k); }
  return out;
}

/* ── গাড়ির রং, সব এক জায়গায় (মূল সাইটের নীল, বেগুনি, টিল আর অ্যাম্বার) ── */
const COLORS = {
  body: '#2468f2', top: '#eef1f8', band: '#7a42f4', accent: '#f59e0b',               // নিচের গা, ওপরের গা, মাঝের ফিতা, ছোট অংশ
  name1: '#161d2e', name2: '#6d3df0', cream: '#f4f6fb',                                // গায়ে লেখা নাম
  sign: '#161d2e', sign1: '#ffffff', sign2: '#2dd4bf', screen: '#3b82f6', button: '#8b5cf6',   // সাইনবোর্ড আর ট্যাবের পর্দা
};

/* ── আকৃতি বানানোর হাতিয়ার ── */
let DETAIL = 1;                                                // হালকা সংস্করণে কম ভাঁজ: 0.5
const cut = (n, min) => Math.max(min, Math.round(n * DETAIL));
const rbox = (w, h, d, r = .02, seg = 2) => new THREE.RoundedBoxGeometry(w, h, d, cut(seg, 1), Math.min(r, w / 2, h / 2, d / 2) * .98);
const cyl = (r0, r1, h, n = 20, open = false) => new THREE.CylinderGeometry(r0, r1, h, n > 8 ? cut(n, 7) : n, 1, open);
const lathe = (pts, n = 32) => new THREE.LatheGeometry(pts.map(p => new Vector2(p[0], p[1])), cut(n, 12));
const tube = (pts, r, seg = 24, n = 8, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : v3(...p)), closed, 'centripetal'), cut(seg, Math.min(seg, pts.length > 12 ? 40 : 6)), r, cut(n, 4), closed);
function rrect(w, h, r, S = Shape, cx = 0, cy = 0) {
  const s = new S(), x = cx - w / 2, y = cy - h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -PI / 2, 0);
  s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, PI / 2);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, PI / 2, PI);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, PI, PI * 1.5); return s;
}
/* বাঁকানো ধারসহ (bevel) পাত: face আর edge আলাদা রং পায়, তাই ধারে ক্ষয় দেখানো যায় */
const plate = (shape, depth, bevel = .012, curve = 10) => new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: cut(2, 1), curveSegments: cut(curve, 2) }).translate(0, 0, bevel);

/* একটা রেখা ধরে একটা ছাঁচ টেনে নেওয়া (বাম্পার, বেল্ট, পানি নামার নালা) */
function sweep(path, profile, up = v3(0, 1, 0)) {
  const pos = [], uv = [], n = path.length, rows = path.map((p, i) => {
    const t = path[Math.min(i + 1, n - 1)].clone().sub(path[Math.max(i - 1, 0)]).normalize();
    const out = t.clone().cross(up).normalize();
    return profile.map(([o, h]) => p.clone().addScaledVector(out, o).addScaledVector(up, h));
  });
  for (let j = 0; j < profile.length - 1; j++) for (let i = 0; i < n - 1; i++) {
    const a = rows[i][j], b = rows[i + 1][j], c = rows[i + 1][j + 1], d = rows[i][j + 1];
    for (const q of [a, b, c, a, c, d]) pos.push(q.x, q.y, q.z), uv.push(0, 0);
  }
  for (const [e, flip] of [[0, 0], [n - 1, 1]]) for (let j = 1; j < profile.length - 1; j++) {     // দুই মাথা বন্ধ
    const k = [rows[e][0], rows[e][j], rows[e][j + 1]]; if (flip) k.reverse();
    for (const q of k) pos.push(q.x, q.y, q.z), uv.push(0, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals(); return g;
}
/* f(u,v) সূত্র থেকে মসৃণ তল; সোজা-উল্টো দিক নিজে ঠিক করে */
function surface(f, nu, nv, outward) {
  const pos = [], nor = [], uv = [], idx = [], e = 1e-3;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv, p = f(u, v);
    const u0 = Math.max(0, u - e), u1 = Math.min(1, u + e), v0 = Math.max(0, v - e), v1 = Math.min(1, v + e);
    const nrm = f(u1, v).sub(f(u0, v)).cross(f(u, v1).sub(f(u, v0))).normalize();
    if (outward && nrm.dot(outward(p)) < 0) nrm.negate();
    pos.push(p.x, p.y, p.z); nor.push(nrm.x, nrm.y, nrm.z); uv.push(u, v);
  }
  const P = k => v3(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]), N = k => v3(nor[k * 3], nor[k * 3 + 1], nor[k * 3 + 2]);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 2, d = a + nu + 1;
    const fn = P(b).sub(P(a)).cross(P(c).sub(P(a))).add(P(c).sub(P(a)).cross(P(d).sub(P(a))));
    fn.dot(N(a).add(N(c))) >= 0 ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}

/* বাংলা লেখা বা আঁকা ছবিকে থ্রিডিতে বসানোর কাপড় */
const FONT = '"Anek Bangla", "Noto Sans Bengali", "Nirmala UI", sans-serif';
function paper(w, h, draw, data) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; draw(g, w, h);
  const t = new THREE.CanvasTexture(c); if (!data) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/* চাকার মাপের মধ্যে ধরাতে লেখা ছোট করা */
function fitText(g, s, x, y, max, size, weight = 800) { do { g.font = `${weight} ${size}px ${FONT}`; size -= 2; } while (g.measureText(s).width > max && size > 8); g.fillText(s, x, y); }

/* ════════════════════════════════════════════════════════════════
   কৌশল ২: PBR Materials
   প্রতিটা জিনিসের roughness (কতটা খসখসে) আর metalness (কতটা ধাতব) আলাদা।
   রং করা স্টিলে ধারের দিকে রং উঠে নিচের ধাতু বেরোয়, নিচে কাদার ছিটা।
   ════════════════════════════════════════════════════════════════ */
const NOISE = `
  float h31(vec3 p){p=fract(p*.3183099+vec3(.71,.113,.419));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
    return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
  float fbm3(vec3 p){return vn(p)*.5+vn(p*2.03+7.1)*.25+vn(p*4.1+3.7)*.125+vn(p*8.3)*.0625;}`;

/* wear: কতটা রং উঠেছে, mud: নিচে কতটা কাদা */
function weathered(mat, { wear = 0, mud = 0 }) {
  mat.onBeforeCompile = s => {                                   // মান দুটো uniform, তাই সব রঙের জন্য একটাই shader লাগে (লোড দ্রুত)
    s.uniforms.uWear = { value: wear }; s.uniforms.uMud = { value: mud };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBody;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBody=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vBody;uniform float uWear,uMud;${NOISE}\nfloat kChip,kMud,kGrime;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float big=fbm3(vBody*3.1), fine=fbm3(vBody*17.+big*3.);
        float arch=1.-smoothstep(.50,.60,min(length(vBody.xy-vec2(1.7,.42)),length(vBody.xy-vec2(-1.75,.42))));
        float low=1.-smoothstep(.42,.62,vBody.y);
        kChip=smoothstep(.0,.035,fine+big*.35+arch*.10+low*.05-(1.-uWear));
        float ring=smoothstep(-.05,.0,fine+big*.35+arch*.10+low*.05-(1.-uWear))-kChip;
        vec3 steel=mix(vec3(.50,.49,.47),vec3(.23,.10,.045),smoothstep(.42,.62,fbm3(vBody*29.)));
        kGrime=smoothstep(.35,.75,big)*.16;
        diffuseColor.rgb*=1.-kGrime;
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.45,ring*.7);
        diffuseColor.rgb=mix(diffuseColor.rgb,steel,kChip);
        float splash=fbm3(vec3(vBody.x*7.,vBody.y*3.,vBody.z*7.));
        kMud=uMud*smoothstep(.0,.22,(1.02-vBody.y)*.52+splash*.55+arch*.16-.50)*smoothstep(.15,.5,splash+.15);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.185,.140,.098)*(0.7+splash*.6),kMud*.9);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=mix(roughness+kGrime*.9,.46,kChip);roughnessFactor=mix(roughnessFactor,.96,kMud);`)
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor=mix(mix(metalness,.92,kChip),0.,kMud);`);
    if (mat.isMeshPhysicalMaterial) s.fragmentShader = s.fragmentShader.replace('#include <clearcoat_normal_fragment_begin>', '#include <clearcoat_normal_fragment_begin>')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=(1.-kChip)*(1.-kMud);');
  };
  mat.customProgramCacheKey = () => 'weathered' + mat.type;
  return mat;
}

const LAMPS = [];                                   // রাতে জ্বলে এমন সব material; কৌশল ৮ এগুলোকে জ্বালায়
function lamp(mat, day, night) { LAMPS.push({ mat, day, night }); mat.emissiveIntensity = day; return mat; }
const std = o => new THREE.MeshStandardMaterial(o);

function makeMaterials(Q) {
  const paint = (color, wear, mud, rough = .34) => weathered(Q.physical
    ? new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: 0, clearcoat: .55, clearcoatRoughness: .16 })
    : std({ color, roughness: rough, metalness: 0 }), { wear, mud });
  const dull = c => weathered(std({ color: c, roughness: .62 }), { wear: .03, mud: 0 });
  const two = (c, mud) => [paint(c, .055, mud), paint(c, .20, mud, .4)];       // [সমান গা, ক্ষয়া ধার]
  const M = {
    body: two(COLORS.body, 1), top: two(COLORS.top, .55), band: two(COLORS.band, .7), accent: two(COLORS.accent, .2), navy: two('#0b3d73', 1), orange: two('#f27a12', .7), mint: [dull('#9fc9b8'), dull('#8fbbaa')], white: two('#e9ebe6', 0),
    green: two('#0c8a63', 0), deck: weathered(std({ color: '#8d9092', roughness: .42, metalness: .9 }), { wear: .02, mud: .35 }),
    chrome: weathered(std({ color: '#dfe3e6', roughness: .13, metalness: 1 }), { wear: .03, mud: .5 }),
    steel: weathered(std({ color: '#8b9094', roughness: .38, metalness: 1 }), { wear: .06, mud: .5 }),
    dark: weathered(std({ color: '#1b1d1f', roughness: .6, metalness: .55 }), { wear: .06, mud: .7 }),
    rubber: weathered(std({ color: '#131313', roughness: .9, metalness: 0 }), { wear: 0, mud: .85 }),
    gasket: std({ color: '#0d0e0f', roughness: .72 }),
    gap: std({ color: '#050607', roughness: 1 }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#9fb6b8', roughness: .04, metalness: 0, transparent: true, opacity: .26, side: THREE.DoubleSide, specularIntensity: 1, envMapIntensity: 1.5, depthWrite: false }),
    lens: new THREE.MeshPhysicalMaterial({ color: '#fff6e0', roughness: .08, transparent: true, opacity: .32, envMapIntensity: 1.4, depthWrite: false }),
    wood: std({ color: '#86592f', roughness: .68 }), woodDark: std({ color: '#5b3719', roughness: .74 }),
    cloth: std({ color: '#7d2b1e', roughness: .95 }), plastic: std({ color: '#26292c', roughness: .5 }), paperW: std({ color: '#f3efe2', roughness: .92 }),
    solar: std({ color: '#0a1c3d', roughness: .12, metalness: .35 }), blood: std({ color: '#7d0010', roughness: .3, emissive: '#5a0008', emissiveIntensity: .5 }), clear: new THREE.MeshPhysicalMaterial({ color: '#dff', roughness: .05, transparent: true, opacity: .07, envMapIntensity: .5, depthWrite: false }),
    clay: std({ color: '#b4532a', roughness: .85 }),
    bulb: lamp(std({ color: '#ffe3b0', emissive: '#ffb347', roughness: .3 }), .15, 5),
    strip: lamp(std({ color: '#fffaf0', emissive: '#ffe2b0', roughness: .4 }), .9, 3.4),
    head: lamp(std({ color: '#fff3d6', emissive: '#ffe9bd', roughness: .25 }), .12, 11),
    tail: lamp(std({ color: '#a30d0d', emissive: '#ff1a10', roughness: .2 }), .05, 4),
    amber: lamp(std({ color: '#d97a06', emissive: '#ff8a00', roughness: .2 }), .08, 3.2),
    cool: lamp(std({ color: '#eaf8ff', emissive: '#bfe8ff', roughness: .3 }), .8, 3),
  };
  return M;
}
