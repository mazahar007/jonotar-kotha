
/* ════════════════════════════════════════════════════════════════
   কৌশল ৭: Scroll Animation
   প্রতিটা অধ্যায়ের জন্য ক্যামেরার একটা জায়গা ঠিক করা। স্ক্রলের সঙ্গে ক্যামেরা
   এক জায়গা থেকে আরেক জায়গায় যায়; পাশ খোলে; ভেতরের অংশ একে একে উড়ে এসে বসে।
   at: কোন বিন্দুতে তাকাবে, az: কত ডিগ্রি ঘুরে, el: কত উঁচু থেকে,
   near: 1 মানে লম্বা ফোনের পর্দায় ভেতরে ঢুকে চওড়া করে দেখা
   w/h: পর্দায় কত মিটার চওড়া/উঁচু জায়গা ধরবে, sharp: কত মিটার পর্যন্ত ধারালো
   ════════════════════════════════════════════════════════════════ */
const SHOTS = [
  { at: [0, 1.42, 0], az: 47, el: 4.5, w: 7.1, h: 4.7, sharp: 3.3 },                 // ০ শুরু
  { at: [2.1, .92, .55], az: 74, el: 5, w: 3.0, h: 2.1, sharp: 1.15 },               // ১ হেডলাইট আর চাকা কাছ থেকে
  { at: [0, 1.5, 0], az: 208, el: 7, w: 7.6, h: 4.7, sharp: 3.3 },                   // ২ পেছন ঘুরে অন্য পাশ
  { at: [-.5, 1.45, .4], az: 340, el: 7, w: 7.0, h: 4.4, sharp: 3.1 },               // ৩ পাশ খুলছে
  { at: [-.2, 1.36, -.4], az: 365, el: 9, w: 1.9, h: 1.55, sharp: 1.5, near: 1 },     // ৪ রিপোর্ট
  { at: [-.2, 1.93, -.7], az: 354, el: 4, w: 1.9, h: 1.3, sharp: 1.2, near: 1 },              // ৫ ম্যাপ
  { at: [-1.2, 1.55, -.5], az: 369, el: 4, w: 2.1, h: 1.9, sharp: 1.2, near: 1 },    // ৬ স্বাস্থ্য
  { at: [-1.98, 1.74, -.3], az: 372, el: 10, w: 1.7, h: 1.55, sharp: 1.1, near: 1 },           // ৭ রক্ত
  { at: [1.4, .84, 1.95], az: 384, el: 13, w: 2.3, h: 2.0, sharp: 1.2 },             // ৮ বাজার
  { at: [-2.55, 1.3, 2.0], az: 342, el: 5, w: 2.9, h: 2.9, sharp: 1.4 },             // ৯ রাস্তা
  { at: [-1.15, 2.95, 0], az: 393, el: 11, w: 4.4, h: 3.0, sharp: 2.4 },                // ১০ আবহাওয়া
  { at: [-.1, 1.5, .4], az: 391, el: 5, w: 8.0, h: 4.7, sharp: 3.6 },                // ১১ রাত
];
const OPEN_AT = [2.45, 3.0], NIGHT_AT = [10.15, 10.85];       // কোন অধ্যায়ে পাশ খোলে, কখন রাত নামে
const PART_AT = [4, 5, 6, 7, 8, 9, 10];                       // কোন অংশ কোন অধ্যায়ে বসে

const cub = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
function shotAt(c) {
  const n = SHOTS.length, i = clamp(Math.floor(c), 0, n - 2), f = clamp(c - i, 0, 1), t = lerp(f, smoothstep(f, .08, .92), .8), S = k => SHOTS[clamp(k, 0, n - 1)];
  const mono = k => { const [a, b, c_, d] = [S(i - 1), S(i), S(i + 1), S(i + 2)].map(k); return clamp(cub(a, b, c_, d, t), Math.min(b, c_) - .0, Math.max(b, c_)); };
  return { at: [0, 1, 2].map(k => mono(s => s.at[k])), az: mono(s => s.az), el: mono(s => s.el), w: mono(s => s.w), h: mono(s => s.h), sharp: mono(s => s.sharp), near: mono(s => s.near || 0) };
}
const landing = t => { t = clamp(t, 0, 1); const s = 1.25, u = t - 1; return 1 + (s + 1) * u * u * u + s * u * u; };   // একটু এগিয়ে গিয়ে ফিরে বসে

function makeStory(camera, V, inside) {
  const dir = v3(), look = v3();
  return {
    camera(c, aspect, post, eye) {
      const s = shotAt(c), tall = aspect < .8, fov = tall ? lerp(40, 66, s.near) : 30; camera.fov = fov; camera.aspect = aspect;
      const th = Math.tan(fov * PI / 360), free = tall ? .66 : .82;                     // লেখার জন্য নিচে জায়গা ছাড়া
      const dist = Math.max(s.w * (tall ? .87 : 1) / 2 / (th * aspect), s.h / 2 / (th * free)) , a = s.az * PI / 180, e = s.el * PI / 180;
      look.set(...s.at); dir.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); camera.position.copy(look).addScaledVector(dir, dist); camera.position.y = Math.max(.34, camera.position.y); camera.lookAt(look);
      eye.copy(camera.position);
      if (post) { post.dof.focus.value = dist; post.dof.range.value = s.sharp; post.dof.fall.value = Math.max(1.6, s.w * 1.35); post.dof.nearFall.value = Math.max(.7, s.w * .5); }
      const W = 1000, H = W / aspect; camera.setViewOffset(W, H, tall ? 0 : -W * (aspect > 1.2 ? .115 : 0), H * (tall ? .12 : .075), W, H); camera.near = Math.min(.3, dist * .08); camera.far = 220; camera.updateProjectionMatrix();
      return dist;
    },
    /* যা নড়েছে তা জানায়, যাতে ছায়া নতুন করে আঁকা যায় */
    pieces(c, still) {
      const k = smoothstep(c, ...OPEN_AT); V.anim.open(k); let key = k.toFixed(3);
      inside.list.forEach((p, i) => {
        const t0 = PART_AT[i] - .88, local = (c - t0) / .74; p.g.visible = local > 0; if (!p.g.visible) { key += '|-'; return; } p.make(); key += '|' + clamp(local, 0, 1.01).toFixed(3);
        for (const q of p.kids) {
          const t = still ? 1 : clamp((local - q.delay) / .55, 0, 1), e = landing(t), far = 1 - e, home = q.home || ORIGIN; q.k.visible = t > 0;
          q.k.position.set(home.x + q.from.x * far, home.y + q.from.y * far + Math.sin(t * PI) * .35, home.z + q.from.z * far); q.k.rotation.y = q.spins ? q.k.rotation.y : p.spin * far * .5; q.k.scale.setScalar(lerp(.35, 1, smoothstep(t, 0, .45)));
        }
      });
      return key;
    },
  };
}
const ORIGIN = v3(0, 0, 0);

/* ════════════════════════════════════════════════════════════════
   চালু করা
   ════════════════════════════════════════════════════════════════ */
(async function start() {
  const root = document.documentElement, canvas = document.getElementById('scene'), chapters = [...document.querySelectorAll('.chapter')], N = chapters.length;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer, gl;
  const probe = document.createElement('canvas').getContext('webgl2'); if (!probe) { root.classList.replace('three', 'plain'); return; }
  const tier = pickQuality(probe), Q = QUALITY[tier]; probe.getExtension('WEBGL_lose_context')?.loseContext();
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: !Q.post, powerPreference: 'high-performance', stencil: false }); } catch { root.classList.replace('three', 'plain'); return; }
  const fail = () => { root.classList.remove('three', 'ready'); root.classList.add('plain'); };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); fail(); });
  try {
    root.classList.add('three');
    /* পাতাটা যত লম্বা, স্ক্রলের গল্প তত ধীরে চলে */
    const bar = document.getElementById('bar'), load = p => { bar.style.transform = `scaleX(${p})`; };
    const ground = makeGroundTextures(Q.tex);                                       // মাটির ছবি পেছনে আঁকা শুরু
    await Promise.all([500, 800].map(w => document.fonts.load(`${w} 40px "Anek Bangla"`, 'জনতার কথা'))).catch(() => {});
    load(.15); await wait();

    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
    renderer.toneMapping = Q.post ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .84;
    const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2('#dca878', .0125);
    const camera = new THREE.PerspectiveCamera(30, 1, .1, 220);
    const shared = { uTime: { value: 0 }, uWind: { value: still ? 0 : 1 }, uEye: { value: v3(8, 1, 8) }, uSun: { value: v3(.85, .27, .45) }, uSunCol: { value: new Color() }, uNight: { value: 0 }, uDusk: { value: 0 } };

    DETAIL = tier === 'lite' ? .5 : tier === 'phone' ? .8 : 1;
    const M = makeMaterials(Q), art = await makeArt(); load(.25); await wait();
    const V = makeVan(Q, M, art); scene.add(V.van); load(.45); await wait();
    const inside = makeInside(M, art); inside.list.forEach(p => V.van.add(p.g)); load(.55); await wait();
    makePlants(Q, scene, shared); const { lampHead, post: lampPost } = makeVillage(M, scene); load(.7); await wait();
    makeGround(Q, scene, await ground); load(.88);
    const sky = makeSky(shared); scene.add(sky);
    const envDay = bakeReflection(renderer, sky, '#8a6a45'); shared.uNight.value = 1; const envNight = bakeReflection(renderer, sky, '#0b0d12'); shared.uNight.value = 0;
    const light = makeLights(Q, scene, shared, V.anim, lampHead), story = makeStory(camera, V, inside);

    let post = Q.post ? makePost(renderer, Q) : null;

    /* মাপ: পর্দা যত বড়ই হোক, মোট বিন্দুর একটা সীমা আছে */
    let scale = 1, W = 1, H = 1;
    const resize = () => {
      W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; const r = Math.min(devicePixelRatio || 1, Q.dpr, Math.sqrt(Q.maxPixels / (W * H))) * scale;
      renderer.setPixelRatio(r); renderer.setSize(W, H, false); post?.size(Math.round(W * r), Math.round(H * r)); light.flies.material.uniforms.px.value = H * r / 900; dirty = true;
    };
    let dirty = true, target = 0, now = 0, lastKey = '', shown = -1, time = 0, last = 0, lastDraw = 0;
    const read = () => { const max = Math.max(1, document.documentElement.scrollHeight - innerHeight); target = clamp(scrollY / max, 0, 1) * (N - 1); if (still) target = Math.round(target); };
    addEventListener('scroll', read, { passive: true }); addEventListener('resize', () => { resize(); read(); }); resize(); read(); now = target;

    const draw = () => {
      const c = now; story.camera(c, W / H, post, shared.uEye.value); const nk = smoothstep(c, ...NIGHT_AT); light.set(nk, envDay, envNight);
      const key = story.pieces(c, still) + '#' + light.shadowKey(nk); if (key !== lastKey) { renderer.shadowMap.needsUpdate = true; lastKey = key; }
      { const e = shared.uEye.value; lampPost.visible = (e.x * lampHead.x + e.z * lampHead.z) / Math.hypot(e.x, e.z) / Math.hypot(lampHead.x, lampHead.z) < .6; }   // ক্যামেরার সামনে খুঁটি পড়লে সরিয়ে রাখা
      shared.uTime.value = time; { const cups = inside.list[6].kids?.[3].k; if (cups && !still) cups.rotation.y = time * 3.2; }
      if (post) post.render(scene, camera, shared.uNight.value, time); else { renderer.setRenderTarget(null); renderer.render(scene, camera); }
      /* লেখা বদলানো */
      const i = clamp(Math.round(c), 0, N - 1); if (i !== shown) { chapters.forEach((el, k) => { el.classList.toggle('on', k === i); el.toggleAttribute('inert', false); }); shown = i; root.classList.toggle('night', i === N - 1); }
      bar.style.transform = `scaleX(${c / (N - 1)})`;
    };

    /* প্রথম ছবির আগে সব shader তৈরি রাখা, যাতে স্ক্রলে আটকে না যায় */
    now = target; await renderer.compileAsync?.(scene, camera).catch(() => {});
    draw(); load(1); root.classList.add('ready');

    /* প্রথম ছবি দেখানোর পর ভেতরের সাতটা অংশ ফাঁকে ফাঁকে তৈরি */
    (async () => { for (const p of inside.list) { if (window.JKGone) return; await new Promise(r => (window.requestIdleCallback || setTimeout)(r, { timeout: 250 })); p.make(); p.g.visible = true; await renderer.compileAsync(p.g, camera, scene).catch(() => {}); dirty = true; } })();

    /* ফোন হাঁপিয়ে গেলে নিজে থেকে মান কমায় */
    let slow = 0, seen = 0;
    const watch = ms => { if (still || document.hidden || ms > 1000) return; seen++; slow = lerp(slow || ms, ms, .06); if (seen < 50 || slow < 30) return;
      seen = 0; slow = 0;
      if (scale > .55) scale *= .8;                                                 // প্রথমে ছবির সূক্ষ্মতা কমে
      else if (post) { post = null; scale = .8; renderer.toneMapping = THREE.ACESFilmicToneMapping; scene.traverse(o => { if (o.material) o.material.needsUpdate = true; if (o.isInstancedMesh && o.count > 800) o.count >>= 1; }); }   // তাতেও না হলে ঝাপসা আর অর্ধেক ঘাস বাদ
      resize(); };
    const tick = t => {
      if (window.JKGone) return;                                                     // সাইটে যাচ্ছেন: আঁকা বন্ধ, যাতে সঙ্গে সঙ্গে যায়
      requestAnimationFrame(tick); const ms = t - last; last = t; if (document.hidden) return; const dt = Math.min(.1, ms / 1000);
      const before = now; now = still ? target : lerp(now, target, 1 - Math.exp(-dt * 7)); if (Math.abs(now - target) < .0004) now = target; const moving = now !== before;
      if (still && !moving && !dirty) return;                                        // নড়াচড়া কম চাইলে শুধু দরকারে আঁকা
      if (!moving && !dirty && Q !== QUALITY.full && t - lastDraw < 30) return;       // থেমে থাকলে ফোনে ৩০ ফ্রেম, ব্যাটারি বাঁচে
      if (moving || Q === QUALITY.full) watch(ms); lastDraw = t; time += dt; dirty = false; draw();
    };
    requestAnimationFrame(tick);
    window.JK = { tier, renderer, go(c, t = 1.5) { now = target = c; time = t; draw(); }, get state() { return { tier, scale, now, target, post: !!post, size: [renderer.domElement.width, renderer.domElement.height], calls: renderer.info.render.calls }; } };   // পরীক্ষার জন্য
  } catch (e) { console.error(e); fail(); }
})();
