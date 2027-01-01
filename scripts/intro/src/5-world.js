
/* ════════════════════════════════════════════════════════════════
   কৌশল ৪: Procedural Textures
   কাদা, খোয়া আর পিচের ওপরটা কোডে আঁকা। আগে উচ্চতার ছক (height), তারপর
   সেখান থেকেই রং, খসখসে ভাব আর মিলিয়ে normal map তৈরি হয়।
   ════════════════════════════════════════════════════════════════ */
/* আঁকার পুরো হিসাবটা এই এক ফাংশনে, যাতে আলাদা কর্মী (Web Worker) দিয়ে পেছনে চালানো যায়;
   তিনটা একসঙ্গে আঁকা হয়, পাতা আটকে থাকে না। */
function paintGround(kind, size) {
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, smoothstep = (x, a, b) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
function seeded(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function tileNoise(period, seed) {                            // জোড়া না-দেখানো noise
  const r = seeded(seed), t = new Float32Array(period * period).map(r);
  return (x, y) => { const X = Math.floor(x), Y = Math.floor(y), a = x - X, b = y - Y, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), g = (i, j) => t[((j % period + period) % period) * period + (i % period + period) % period]; return lerp(lerp(g(X, Y), g(X + 1, Y), u), lerp(g(X, Y + 1), g(X + 1, Y + 1), u), v); };
}
function fbmTile(base, oct, seed) { const n = Array.from({ length: oct }, (_, i) => tileNoise(base << i, seed + i)); return (u, v) => { let s = 0, a = .5, k = base; for (const f of n) { s += a * f(u * k, v * k); a *= .5; k *= 2; } return s; }; }
function cellsTile(n, seed) {                                 // পাথরের দানা: সবচেয়ে কাছের দানার দূরত্ব আর পরিচয়
  const r = seeded(seed), P = Array.from({ length: n * n }, () => [r(), r(), r(), r()]);
  return (u, v) => { const x = u * n, y = v * n, X = Math.floor(x), Y = Math.floor(y); let best = 9, id = null; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const p = P[((Y + j + n) % n) * n + (X + i + n) % n], dx = X + i + p[0] - x, dy = Y + j + p[1] - y, d = Math.hypot(dx, dy) / (.55 + p[2] * .6); if (d < best) best = d, id = p; } return [best, id]; };
}
function paint(size, bump, cell) {
  const H = new Float32Array(size * size), A = new Uint8Array(size * size * 4), N = new Uint8Array(size * size * 4), R = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = y * size + x, [h, rough, c] = cell(x / size, y / size); H[i] = h; R[i] = rough; A[i * 4] = clamp(c[0], 0, 1) * 255; A[i * 4 + 1] = clamp(c[1], 0, 1) * 255; A[i * 4 + 2] = clamp(c[2], 0, 1) * 255; A[i * 4 + 3] = clamp(h, 0, 1) * 255; }
  const at = (x, y) => H[((y + size) % size) * size + (x + size) % size];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {       // উচ্চতার ঢাল থেকে normal
    const i = (y * size + x) * 4, dx = (at(x - 1, y) - at(x + 1, y)) * bump * size / 512, dy = (at(x, y - 1) - at(x, y + 1)) * bump * size / 512, L = Math.hypot(dx, dy, 1);
    N[i] = (dx / L * .5 + .5) * 255; N[i + 1] = (dy / L * .5 + .5) * 255; N[i + 2] = R[i / 4] * 255; N[i + 3] = clamp(.35 + at(x, y) * .9, 0, 1) * 255;
  }
  return { A, N };
}
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

const kinds = {
  /* খোয়া: ইটের লালচে টুকরা আর ধূসর পাথর */
  gravel() {
  const big = cellsTile(15, 3), small = cellsTile(34, 9), gn = fbmTile(8, 5, 20), dust = fbmTile(4, 4, 60);
  return paint(size, 5.2, (u, v) => {
    const w = (gn(u, v) - .5) * .05, [d1, a] = big(u + w, v - w), [d2, b] = small(u - w, v + w), n = gn(u, v);
    const s1 = Math.max(0, 1 - d1 * d1 * 2.1) * (a[3] > .36 ? 1 : 0), s2 = Math.max(0, 1 - d2 * d2 * 2.2) * .5, top = s1 * .9 > s2, h = Math.max(s1 * .9, s2) + n * .12, id = top ? a : b;
    const stone = id[3] > .84 ? [.50, .31, .23] : mix3([.40, .37, .33], [.60, .56, .49], id[2]), base = mix3([.37, .30, .22], [.52, .43, .32], dust(u, v));
    return [h, .93 - (top ? .12 : 0), mix3(base, stone.map(c => c * (.74 + n * .5)), clamp(h * 2.6, 0, 1))];
  });
  },
  /* পিচ: ছোট দানা, ফাটল, জোড়াতালি */
  asphalt() {
  const grit = cellsTile(86, 5), an = fbmTile(6, 5, 31), cr = fbmTile(3, 5, 44), cr2 = fbmTile(5, 4, 48);
  return paint(size, 2.6, (u, v) => {
    const [d, id] = grit(u, v), g = Math.max(0, 1 - d * d * 1.8), n = an(u, v), c = Math.max(1 - Math.abs(cr(u, v) - .48) * 62, 1 - Math.abs(cr2(u, v) - .5) * 90, 0), patch = smoothstep(cr(v, u), .55, .57) * .5;
    const tone = lerp(.20, .35, n) * (.8 + id[2] * .45 * g) * (1 - patch * .35);
    return [clamp(.45 + g * .4 - c * .55, 0, 1), lerp(.84, .95, n) - patch * .12, mix3([tone * 1.03, tone, tone * .95], [.05, .045, .04], c * .85)];
  });
  },
  /* কাদা: চাকার দাগে থেঁতলানো, শুকিয়ে ফাটা, কোথাও ভেজা */
  mud() {
  const mn = fbmTile(4, 6, 70), m2 = fbmTile(9, 4, 77), clod = cellsTile(20, 15), crack = cellsTile(9, 19);
  return paint(size, 6.5, (u, v) => {
    const n = mn(u, v), k = m2(u, v), [d] = clod(u + (k - .5) * .08, v + (n - .5) * .08), [e] = crack(u + (k - .5) * .05, v), h = n * .75 + Math.max(0, 1 - d * 1.5) * .28 + (1 - smoothstep(e, .55, 1)) * .1;
    const wet = 1 - smoothstep(h, .34, .52);
    return [h, lerp(.95, .42, wet), mix3([.45, .335, .22], [.19, .125, .075], wet).map(c => c * (.8 + k * .45))];
  });
  },
};
return kinds[kind]();
}
async function makeGroundTextures(size) {
  const url = URL.createObjectURL(new Blob([`onmessage=e=>{const r=(${paintGround})(e.data.kind,e.data.size);postMessage(r,[r.A.buffer,r.N.buffer])}`], { type: 'text/javascript' }));
  const one = kind => new Promise(ok => {
    const here = () => ok(paintGround(kind, size));                 // কর্মী না চললে এখানেই আঁকা
    try { const w = new Worker(url); w.onmessage = e => { ok(e.data); w.terminate(); }; w.onerror = here; w.postMessage({ kind, size }); } catch { here(); }
  });
  const tex = (d, srgb) => { const t = new THREE.DataTexture(d, size, size, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  const [gravel, asphalt, mud] = (await Promise.all(['gravel', 'asphalt', 'mud'].map(one))).map(r => ({ a: tex(r.A, true), n: tex(r.N) }));
  return { gravel, asphalt, mud };
}

/* কোথায় রাস্তা, কোথায় খোয়ার চত্বর: মাটির shader আর ঘাস লাগানো দুটোই এই এক হিসাব মানে */
const ROAD = { z: -7.0, half: 2.75 };
const boxSd = (x, z, cx, cz, hx, hz) => { const a = Math.abs(x - cx) - hx, b = Math.abs(z - cz) - hz; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0); };
const yardSd = (x, z) => Math.min(boxSd(x, z, 0, .7, 6.4, 2.7), boxSd(x, z, -8.2, -2.4, 1.3, 3.2)) - .8;
const groundY = (x, z) => { const away = smoothstep(Math.min(yardSd(x, z), Math.abs(z - ROAD.z) - ROAD.half), .8, 6); return away * (Math.sin(x * .21 + 1) * Math.cos(z * .17) * .16 - .10); };

function makeGround(Q, scene, T) {
  const n = Q === QUALITY.lite ? 70 : 130;
  const geo = new THREE.PlaneGeometry(190, 190, n, n).rotateX(-PI / 2), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), k = Math.hypot(x, z) / 95, s = .25 + .75 * k; p.setX(i, x * s); p.setZ(i, z * s); p.setY(i, groundY(x * s, z * s)); }
  geo.computeVertexNormals();
  const mat = std({ color: '#ffffff', roughness: 1 });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { gA: { value: T.gravel.a }, gN: { value: T.gravel.n }, rA: { value: T.asphalt.a }, rN: { value: T.asphalt.n }, mA: { value: T.mud.a }, mN: { value: T.mud.n } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; uniform sampler2D gA,gN,rA,rN,mA,mN; ${NOISE}
      float box(vec2 p,vec2 c,vec2 h){vec2 d=abs(p-c)-h;return length(max(d,0.))+min(max(d.x,d.y),0.);}
      vec4 kN; float kWet;`)
      .replace('#include <map_fragment>', `
        vec2 P=vW.xz; float n1=vn(vec3(P*.55,1.)),n2=vn(vec3(P*2.1,4.)),n3=vn(vec3(P*.16,9.));
        float yard=min(box(P,vec2(0.,.7),vec2(6.4,2.7)),box(P,vec2(-8.2,-2.4),vec2(1.3,3.2)))-.8, road=abs(P.y-(${ROAD.z.toFixed(1)}))-${ROAD.half};
        vec2 ug=P/1.7, ur=P/2.3, um=P/2.9; vec2 tw=vec2(P.x*.8-P.y*.6,P.x*.6+P.y*.8);
        vec4 g=texture2D(gA,ug), a=texture2D(rA,ur), m=texture2D(mA,um), gn=texture2D(gN,ug), an=texture2D(rN,ur), mn=texture2D(mN,um);
        /* কাদার ওপর চাকার দাগ */
        float lane=abs(abs(P.y)-.83), tr=(1.-smoothstep(.11,.16,lane))*smoothstep(-2.0,-2.6,P.x)*step(-9.4,P.x);
        vec2 q=vec2(P.x-5.2,P.y-.4); float arc=length(vec2(P.x+1.,P.y-9.5)); float l2=min(abs(arc-6.3),abs(arc-7.95)); tr=max(tr,(1.-smoothstep(.12,.17,l2))*step(P.y,7.)*smoothstep(1.9,2.6,P.y)*.9);
        float tread=step(.5,fract((P.x+abs(lane)*1.2)*8.))*.5+.5;
        /* কোথায় কোনটা: ধারগুলো উচ্চতা আর noise দিয়ে ভাঙা */
        float patch_=smoothstep(.56,.74,n1*.62+n3*.52)*.9+smoothstep(2.6,4.2,P.y+n2)*.5+tr*.5;
        float wMud=clamp(smoothstep(-.35,.55,yard+(n2-.5)*1.3)+patch_*(1.-g.a*.7),0.,1.);
        wMud=smoothstep(.36,.70,wMud+(m.a-g.a)*.35);
        float wRoad=1.-smoothstep(-.16,.10,road+(n2-.5)*.45+(vn(vec3(P*7.,2.))-.5)*.22);
        vec3 col=mix(g.rgb,m.rgb,wMud); kN=mix(gn,mn,wMud);
        kWet=wMud*smoothstep(.50,.36,m.a*.55+n1*.38+.1-tr*.12)*(1.-smoothstep(-.2,1.6,yard)*.6);
        col*=mix(1.,.62,tr*tread*.8); kN.xy=mix(kN.xy,vec2(.5)+vec2(tread-.75,0.)*.6,tr*.6);
        float line=(1.-smoothstep(.05,.065,abs(P.y-(${ROAD.z.toFixed(1)}))))*step(.42,fract(P.x/5.))+(1.-smoothstep(.05,.065,abs(road+.28)));
        vec3 rc=a.rgb*(.82+n1*.4); rc=mix(rc,vec3(.62,.59,.52),clamp(line,0.,1.)*smoothstep(.3,.62,a.a+n2*.3)*.75); rc=mix(rc,vec3(.34,.27,.19),smoothstep(-.9,.0,road+n2*.7)*.6);
        col=mix(col,rc,wRoad); kN=mix(kN,an,wRoad); kWet*=1.-wRoad;
        col=mix(col,mix(vec3(.10,.085,.03),vec3(.17,.19,.045),smoothstep(9.,26.,length(P)))+col*.28,smoothstep(.3,2.0,min(yard,road+.4)+n2*.8)*.75);          // ঘাসের তলার মাটি
        col*=1.25+n3*.4; col=mix(col,vec3(.045,.034,.024),kWet*.86);
        diffuseColor.rgb*=col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(kN.b,.045,kWet);')
      .replace('#include <normal_fragment_maps>', `
        { vec2 t=(kN.xy*2.-1.)*(1.-kWet*.97)*(1.-smoothstep(14.,38.,length(vViewPosition))*.8); vec3 wn=normalize(vec3(t.x,1.,t.y)); normal=normalize(mix(normal,normalize((viewMatrix*vec4(wn,0.)).xyz),.9)); }`)
      .replace('#include <aomap_fragment>', `
        float ao=mix(kN.a,1.,kWet); { vec2 b=abs(vW.xz-vec2(-.05,0.))-vec2(2.6,.75); float d=length(max(b,0.))+min(max(b.x,b.y),0.); ao*=mix(.16,1.,smoothstep(-.35,.75,d)); }   // গাড়ির তলার নরম ছায়া
        reflectedLight.indirectDiffuse*=ao; reflectedLight.indirectSpecular*=ao;`);
  };
  const mesh = new Mesh(geo, mat); mesh.receiveShadow = true; scene.add(mesh); return mesh;
}

/* ════════════════════════════════════════════════════════════════
   কৌশল ৩: GPU Instancing
   হাজার হাজার ঘাস, কাশফুল আর গাছ InstancedMesh দিয়ে, অর্থাৎ একবারের হুকুমে আঁকা।
   বাতাসের দোলাও গ্রাফিক্স কার্ডেই হয়।
   ════════════════════════════════════════════════════════════════ */
/* tall: ক্যামেরা আর গাড়ির মাঝে পড়লে লম্বা জিনিসটা মিলিয়ে যায় */
function foliage(mat, shared, { wind = 0, tall = false, glow = 0, rootDark = 0, flatN = 0 }) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared, { kWind: { value: wind }, kGlow: { value: glow }, kRoot: { value: rootDark }, kFlat: { value: flatN } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime,uWind,kWind,kFlat;uniform vec3 uEye;varying float vUp;')
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\nobjectNormal=normalize(mix(objectNormal,vec3(0.,1.,0.),kFlat));`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vUp=uv.y;
        #ifdef USE_INSTANCING
        vec3 ip=instanceMatrix[3].xyz; float far_=distance(ip.xz,uEye.xz);
        ${tall ? 'float side=dot(normalize(ip.xz),normalize(uEye.xz)); transformed*=1.-smoothstep(.15,.45,side)*(1.-smoothstep(6.,9.,length(ip.xz)-length(uEye.xz)));'
        : 'transformed*=mix(.15,1.,smoothstep(1.2,3.6,far_));'}
        float w=sin(uTime*1.7+ip.x*.55+ip.z*.35)+.5*sin(uTime*3.9+ip.x*1.9+position.y*2.);
        transformed.xz+=vec2(w,w*.6)*kWind*uWind*${tall ? 'position.y' : 'uv.y*uv.y'};
        #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSun,uSunCol;uniform float kGlow,kRoot;varying float vUp;')
      .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb*=mix(1.-kRoot,1.+kRoot*.15,smoothstep(0.,.8,vUp));`)
      .replace('#include <emissivemap_fragment>', `{ vec3 vd=normalize(vViewPosition); vec3 sd=normalize((viewMatrix*vec4(uSun,0.)).xyz); float back=pow(max(0.,dot(-vd,sd)),2.5); totalEmissiveRadiance+=diffuseColor.rgb*uSunCol*(kGlow*(.22+back*1.7))*mix(1.,smoothstep(.1,1.,vUp),step(.01,kRoot)); }`);
  };
  mat.customProgramCacheKey = () => 'foliage' + tall + mat.type;
  return mat;
}
function instanced(geo, mat, list, tint, shadow) {
  const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(), c = new Color();
  list.forEach((t, i) => { o.position.set(t.x, t.y ?? groundY(t.x, t.z), t.z); o.rotation.set(t.tx || 0, t.r || 0, t.tz || 0); o.scale.set(t.s * (t.w || 1), t.s * (t.h || 1), t.s * (t.w || 1)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (tint) m.setColorAt(i, tint(c, i)); });
  m.castShadow = !!shadow; m.receiveShadow = true; m.computeBoundingSphere(); return m;
}
function bladeGeometry(seg, w, h, bend) {
  const pos = [], uv = [], nor = [], idx = [];
  for (let i = 0; i <= seg; i++) { const v = i / seg, k = w * (1 - v ** 1.6) * .5 + .0004, z = bend * v * v; for (const s of [-1, 1]) pos.push(s * k, h * v * (1 - bend * v * .3), z), uv.push(s * .5 + .5, v), nor.push(s * .45, .35, 1); if (i < seg) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
const merge = list => THREE.mergeGeometries(list.map(g => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!/^(position|normal|uv)$/.test(k)) q.deleteAttribute(k); return q; }));

function makePlants(Q, scene, shared) {
  const lite = Q === QUALITY.lite, lam = o => new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, ...o });
  const open = (x, z) => Math.min(yardSd(x, z), Math.abs(z - ROAD.z) - ROAD.half);

  /* ঘাস: চার ভাগে, যাতে পেছনের ভাগ আঁকাই না লাগে */
  const grassMat = foliage(lam({ color: '#ffffff' }), shared, { wind: .085, glow: .95, rootDark: .78, flatN: .55 }), blade = merge([bladeGeometry(lite ? 2 : 3, .026, .42, .22), bladeGeometry(lite ? 2 : 3, .02, .30, -.16).rotateY(1.9).translate(.04, 0, .03)]);
  const sectors = Array.from({ length: 8 }, () => []); let n = 0, guard = 0;
  while (n < Q.grass && guard++ < Q.grass * 12) {
    const a = rnd() * PI * 2, r = 3 + Math.pow(rnd(), 1.45) * 42, x = Math.cos(a) * r, z = Math.sin(a) * r, d = open(x, z);
    if (d < .12 + rnd() * .5) continue; const clump = Math.sin(x * 1.3 + 2) * Math.sin(z * 1.1) * .5 + .5; if (rnd() > .35 + clump * .8) continue;
    const s = (d < 1.6 ? .5 + rnd() * .45 : .75 + rnd() * .75) * (r > 20 ? 1.5 : 1); sectors[Math.floor(a / PI * 4) % 8].push({ x, z, r: rnd() * 7, s, w: (r > 20 ? 2.4 : 1.1) * (.8 + rnd() * .5), h: .7 + clump * .55, tx: rr(-.25, .25), tz: rr(-.25, .25) }); n++;
  }
  /* চত্বরের মাঝে দু-একটা ঘাসের গোছা */
  for (let i = 0; i < Q.grass * .012; i++) { const x = rr(-6.8, 6.8), z = rr(2.3, 3.6); if (rnd() < .5 && Math.sin(x * 2.3) > .1) sectors[z > 0 ? 1 : 5].push({ x, z, r: rnd() * 7, s: rr(.25, .6), h: .8 }); }
  const dry = new Color('#b59a4c'), g1 = new Color('#4f7a24'), g2 = new Color('#8aa83a');
  for (const s of sectors) if (s.length) scene.add(instanced(blade, grassMat, s, c => c.copy(g1).lerp(g2, rnd()).lerp(dry, rnd() ** 4 * .8)));

  /* কাশফুল */
  const stem = bladeGeometry(3, .03, 1.5, .25), plumeParts = [];
  for (let i = 0; i < (lite ? 7 : 16); i++) { const v = i / (lite ? 7 : 16); plumeParts.push(bladeGeometry(2, .07, .30 - v * .12, .5).rotateX(.35 - v * .2).rotateY(i * 2.4).translate(0, 1.18 + v * .42, .17 + v * .11)); }
  const kash = []; for (let i = 0; i < 24; i++) { const a = rnd() * PI * 2, r = rr(11, 24), cx = Math.cos(a) * r, cz = Math.sin(a) * r; for (let k = 0; k < Q.kash / 24; k++) { const x = cx + rr(-1.5, 1.5), z = cz + rr(-1, 1); if (open(x, z) > .7) kash.push({ x, z, r: rnd() * 7, s: rr(.85, 1.35), tx: rr(-.1, .1), tz: rr(-.1, .1) }); } }
  scene.add(instanced(stem, foliage(lam({ color: '#8f9a4a' }), shared, { wind: .02, tall: true, glow: .5 }), kash));
  scene.add(instanced(merge(plumeParts), foliage(lam({ color: '#f3e6d2' }), shared, { wind: .02, tall: true, glow: .9, flatN: .4 }), kash));

  /* পাতাওয়ালা গাছ */
  const bark = foliage(std({ color: '#5a4330', roughness: .95 }), shared, { wind: 0, tall: true }), trunk = [], leaf = [], blobs = [];
  trunk.push(tube([[0, -.2, 0], [.06, 1.2, .04], [-.08, 2.5, .05], [.05, 3.9, -.05]], .17, 8, 7));
  for (let i = 0; i < 7; i++) { const a = i * 2.4, h = 2.2 + i * .3, R = 1.1 + (i % 3) * .35, e = v3(Math.cos(a) * R, h + 1.3, Math.sin(a) * R); trunk.push(tube([[0, h, 0], [Math.cos(a) * R * .5, h + .5, Math.sin(a) * R * .5], e], .055, 5, 5)); blobs.push([e, rr(.9, 1.25)]); }
  blobs.push([v3(0, 5.2, 0), 1.35], [v3(.5, 4.4, -.4), 1.3], [v3(-.5, 4.7, .5), 1.2]);
  const lp = [], ln = [], lu = [];
  for (let i = 0; i < Q.leaves; i++) {
    const [c, R] = blobs[i % blobs.length], d = v3(rr(-1, 1), rr(-.8, 1), rr(-1, 1)).normalize(), p = c.clone().addScaledVector(d, R * (.55 + rnd() * .5)).multiply(v3(1.12, .86, 1.12));
    const s = (lite ? .30 : .27) * rr(.7, 1.3), a = v3(rr(-1, 1), rr(-.6, .6), rr(-1, 1)).normalize().multiplyScalar(s), b = d.clone().cross(a).normalize().multiplyScalar(s * .5), tip = p.clone().add(a), tail = p.clone().sub(a), l = p.clone().add(b), q = p.clone().sub(b);
    for (const k of [tail, l, tip, tail, tip, q]) { lp.push(k.x, k.y, k.z); ln.push(d.x, d.y + .35, d.z); lu.push(.5, clamp((k.y - 2.4) / 3.6, 0, 1)); }
  }
  const leafG = new THREE.BufferGeometry(); leafG.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); leafG.setAttribute('normal', new THREE.Float32BufferAttribute(ln, 3)); leafG.setAttribute('uv', new THREE.Float32BufferAttribute(lu, 2));
  const leafMat = foliage(lam({ color: '#ffffff' }), shared, { wind: .006, tall: true, glow: .55, rootDark: .45 });
  const sunAz = 62 * PI / 180, trees = []; let tries = 0;
  while (trees.length < Q.trees && tries++ < 4000) { const a = rnd() * PI * 2, near = trees.length < Q.trees * .4, r = near ? rr(20, 30) : rr(30, 62), x = Math.sin(a) * r, z = Math.cos(a) * r; let da = Math.abs(((a - sunAz + PI * 3) % (PI * 2)) - PI); if (da < .5 && r < 48) continue; if (Math.abs(z - ROAD.z) < 5.5) continue; if (trees.some(t => Math.hypot(t.x - x, t.z - z) < 3.2)) continue; trees.push({ x, z, r: rnd() * 7, s: rr(.95, 1.5) * (near ? 1 : 1.35), h: rr(.85, 1.2) }); }
  const t1 = new Color('#3a5f22'), t2 = new Color('#6f8a2f');
  scene.add(instanced(merge(trunk), bark, trees), instanced(leafG, leafMat, trees, c => c.copy(t1).lerp(t2, rnd())));

  /* দিগন্তে দূরের গাছের সারি */
  const line = []; for (let i = 0; i < 420; i++) { const a = (i + rnd()) / 420 * PI * 2, r = rr(66, 84); line.push({ x: Math.sin(a) * r, z: Math.cos(a) * r, r: rnd() * 7, s: rr(1.5, 2.8), h: rr(.9, 2) }); }
  const blob = new THREE.IcosahedronGeometry(1, 2), bp = blob.attributes.position; for (let i = 0; i < bp.count; i++) { const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i), k = 1 + .2 * Math.sin(x * 7 + z * 4) * Math.cos(y * 6 + x * 3); bp.setXYZ(i, x * k, y * k, z * k); }
  scene.add(instanced(blob, lam({ color: '#4c6426' }), line));

  /* নারকেল গাছ */
  const frond = (droop, len) => {
    const pos = [], nor = [], uv = [], N = lite ? 9 : 17, at = t => v3(0, Math.sin(t * 1.5) * .7 * (1 - droop * .4) - droop * t * t * 1.7, t * len * (1 - droop * t * .25));
    const tri = (a, b, c) => { for (const k of [a, b, c]) pos.push(k.x, k.y, k.z), nor.push(k.x * .6, 1, .1), uv.push(.5, .8); };
    for (let i = 1; i <= N; i++) { const t = i / N, p = at(t), q = at(Math.max(0, t - .7 / N)), L = .75 * Math.sin(Math.min(1, t * 1.15 + .12) * PI * .93) + .1; for (const s of [-1, 1]) tri(q, p, v3(s * L * .86, p.y - L * .52, p.z + L * .42)); tri(at((i - 1) / N).add(v3(-.02, 0, 0)), at((i - 1) / N).add(v3(.02, 0, 0)), p); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
  };
  const crown = []; for (let i = 0; i < 19; i++) crown.push(frond(.15 + (i % 5) * .24, rr(2.3, 2.9)).rotateY(i * 2.4).translate(.62, 7.0, 0));
  const pTrunk = merge([tube([[0, -.3, 0], [.05, 2, 0], [.25, 4.5, 0], [.62, 7.0, 0]], .13, 14, 8), lathe([[.24, 0], [.17, .25], [.13, .5]], 10).translate(0, -.05, 0), ...[0, 1, 2, 3, 4].map(i => new THREE.SphereGeometry(.13, 8, 6).translate(.62 + Math.cos(i * 1.3) * .2, 6.78, Math.sin(i * 1.3) * .2))]);
  const crownG = merge(crown), palms = []; tries = 0;
  while (palms.length < Q.palms && tries++ < 3000) { const a = rnd() * PI * 2, r = rr(19, 44), x = Math.sin(a) * r, z = Math.cos(a) * r; const da = Math.abs(((a - sunAz + PI * 3) % (PI * 2)) - PI); if (da < .55 && r < 44 || Math.abs(z - ROAD.z) < 4.5) continue; palms.push({ x, z, r: rnd() * 7, s: rr(.85, 1.25) }); }
  const palmLeaf = foliage(lam({ color: '#55752a' }), shared, { wind: .005, tall: true, glow: .8 });
  scene.add(instanced(pTrunk, bark, palms), instanced(crownG, palmLeaf, palms));
  /* রোদের দিকে দুটো নারকেল গাছ: এদের লম্বা ছায়া গাড়ি আর মাটির ওপর পড়ে */
  const caster = [{ x: 14.0, z: 9.3, r: 1.2, s: .98 }, { x: Math.sin(sunAz) * 18 - 11.8, z: Math.cos(sunAz) * 18 + 8.6, r: 4, s: .9 }];
  scene.add(instanced(pTrunk, bark, caster, null, true), instanced(crownG, palmLeaf, caster, null, true));

  /* কলাগাছের ঝাড় */
  const ban = []; for (let i = 0; i < 9; i++) { const g = bladeGeometry(7, 1, 2.3, .9), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const v = Math.floor(j / 2) / 7, s = j % 2 ? 1 : -1; p.setX(j, s * .30 * Math.sin(Math.min(1, v * .96 + .05) * PI) ** .6); p.setY(j, p.getY(j) + Math.abs(p.getX(j)) * .25 - v * v * .3); } g.computeVertexNormals(); ban.push(g.rotateX(.12 + (i % 3) * .22).rotateY(i * 2.4).translate(0, 1.0, 0)); }
  const bananas = []; for (let i = 0; i < 7; i++) { const a = rnd() * PI * 2, r = rr(17, 26), cx = Math.sin(a) * r, cz = Math.cos(a) * r; for (let k = 0; k < (lite ? 2 : 4); k++) { const x = cx + rr(-1.6, 1.6), z = cz + rr(-1.6, 1.6); if (open(x, z) > 1) bananas.push({ x, z, r: rnd() * 7, s: rr(.7, 1.1) }); } }
  scene.add(instanced(merge(ban), foliage(lam({ color: '#6c9634' }), shared, { wind: .012, tall: true, glow: .9, flatN: .3 }), bananas), instanced(cyl(.09, .14, 1.2, 9).translate(0, .5, 0), foliage(std({ color: '#7f8a4a', roughness: .7 }), shared, { tall: true }), bananas));
}

/* দূরের গ্রাম: টিনের ঘর, বিদ্যুতের খুঁটি, রাস্তার বাতি */
function makeVillage(M, scene) {
  const B = new Parts(), homes = [], tin = std({ color: '#8f9692', roughness: .45, metalness: .75 }), rust = std({ color: '#8a5a3c', roughness: .7, metalness: .4 }), pole = std({ color: '#9a958b', roughness: .9 }), wall = std({ color: '#b98d5e', roughness: .95 }), wall2 = std({ color: '#5f93a3', roughness: .9 }), pane = lamp(std({ color: '#3a2b18', emissive: '#ffb55a', roughness: .4 }), 0, 2.4);
  for (const [x, z, r, s, k] of [[-24, -20, .5, 1, 0], [-33, -14, .9, 1.15, 1], [14, -24, -.3, 1.1, 1], [-26, 15, 2.1, 1, 0], [-12, 30, 3.0, 1.1, 1], [27, -17, -.8, 1.05, 0], [5, 33, 3.3, 1, 0]]) {
    const H = new Parts(), w = k ? wall2 : wall, c = Math.cos(r), n = Math.sin(r), put = (g, m, a, y, b, ax = 0, ay = 0, az = 0) => H.add(g, m, a, y, b, ax, ay, az);
    put(rbox(5.4, 2.3, 3.4, .03), w, 0, 1.15, 0); put(rbox(.95, 1.9, .06, .01), M.woodDark, 0, .98, 1.71); for (const a of [-1.7, 1.7]) { put(rbox(.9, .8, .05, .01), pane, a, 1.35, 1.71); put(rbox(.03, .8, .07, .005), M.woodDark, a, 1.35, 1.72); }
    for (const q of [-1, 1]) for (let i = 0; i < 15; i++) put(cyl(.11, .11, 2.35, 7), i % 5 === 2 ? rust : tin, -2.8 + i * .4, 2.72, q * .98, q * 1.13, 0, 0); put(cyl(.1, .1, 6, 8), tin, 0, 3.25, 0, 0, 0, PI / 2);
    const g = H.build(false); g.position.set(x, groundY(x, z), z); g.rotation.y = r; g.scale.setScalar(s); homes.push(g);
  }
  /* খুঁটি আর তার */
  const tops = []; for (const x of [-46, -28, -10, 9, 27, 45]) { B.add(cyl(.09, .14, 7.4, 10), pole, x, 3.6, -11.2); B.add(rbox(.1, .1, 1.5, .02), M.woodDark, x, 6.9, -11.2); for (const z of [-.6, 0, .6]) B.add(cyl(.03, .05, .14, 8), M.white[0], x, 7.02, -11.2 + z); tops.push(x); }
  for (let i = 0; i < tops.length - 1; i++) for (const z of [-.6, 0, .6]) { const a = v3(tops[i], 7.08, -11.2 + z), b = v3(tops[i + 1], 7.08, -11.2 + z), m = a.clone().lerp(b, .5).setY(6.35); B.add(tube([a, a.clone().lerp(b, .25).setY(6.53), m, a.clone().lerp(b, .75).setY(6.53), b], .012, 14, 4), M.gasket); }
  /* রাস্তার বাতি */
  const lx = -6.6, lz = -10.7, lampHead = v3(lx + .1, 4.72, lz + 1.25);
  scene.add(flatten([...homes, B.build(false)])); const S = new Parts();
  S.add(lathe([[.16, 0], [.15, .1], [.07, .22], [.055, 2.4], [.045, 4.7]], 18), M.dark, lx, 0, lz); S.add(tube([[lx, 4.66, lz], [lx, 5.0, lz + .2], [lx, 5.06, lz + .7], [lx + .05, 4.95, lz + 1.15]], .03, 24, 8), M.dark);
  S.add(lathe([[.26, 0], [.25, .05], [.13, .16], [.05, .24], [0, .25]], 28), M.body[1], lampHead.x, lampHead.y, lampHead.z); S.add(new THREE.SphereGeometry(.13, 18, 12), M.bulb, lampHead.x, lampHead.y + .02, lampHead.z);
  const post = S.build(); scene.add(post); return { lampHead, post };
}
