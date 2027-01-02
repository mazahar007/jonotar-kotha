
/* ════════════════════════════════════════════════════════════════
   আকাশ: বিকেলের রোদ থেকে তারাভরা রাত
   ════════════════════════════════════════════════════════════════ */
function makeSky(shared) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...shared },
    vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 vD;uniform vec3 uSun;uniform float uNight,uDusk,uTime;${NOISE}
      void main(){ vec3 d=normalize(vD); float h=max(d.y,0.), s=max(dot(d,uSun),0.);
        vec3 day=mix(vec3(1.10,.66,.30),vec3(.98,.74,.50),smoothstep(0.,.13,h)); day=mix(day,vec3(.34,.52,.70),smoothstep(.07,.45,h)); day=mix(day,vec3(.17,.30,.50),smoothstep(.45,1.,h));
        day+=vec3(1.,.50,.16)*(pow(s,7.)*.55)+vec3(1.,.72,.38)*(pow(s,60.)*1.1+smoothstep(.9988,.9994,s)*16.);
        vec2 q=d.xz/(d.y+.14); float c=fbm3(vec3(q*vec2(.55,1.3)+uTime*.004,1.))*1.1; float cl=smoothstep(.46,.78,c)*smoothstep(.02,.2,d.y);
        day=mix(day,mix(vec3(.74,.55,.48),vec3(1.25,.90,.58),smoothstep(.44,.72,fbm3(vec3(q*vec2(.55,1.3)+uSun.xz*.25,1.))*1.1+s*.25)),cl*.75);
        vec3 dusk=mix(vec3(.95,.34,.13),vec3(.42,.22,.34),smoothstep(0.,.22,h)); dusk=mix(dusk,vec3(.09,.12,.28),smoothstep(.1,.6,h)); dusk=mix(dusk,vec3(.55,.26,.25),cl*.5);
        vec3 col=mix(day,dusk,uDusk);
        vec3 ni=mix(vec3(.075,.085,.15),vec3(.012,.022,.060),smoothstep(0.,.5,h)); ni+=vec3(.10,.045,.02)*pow(1.-h,14.);
        vec3 g=floor(d*210.); float st=step(.9972,h31(g))*smoothstep(.45,.0,length(fract(d*210.)-.5)); ni+=st*vec3(.9,.95,1.1)*(.6+.4*sin(uTime*2.+h31(g+3.)*40.))*smoothstep(.06,.3,d.y)*1.6;
        vec3 md=normalize(vec3(-.52,.36,-.62)); float m=dot(d,md); ni+=vec3(.9,.92,.85)*smoothstep(.99925,.99945,m)*2.2*(.8+.2*vn(d*60.))+vec3(.16,.20,.30)*pow(max(m,0.),90.); ni=mix(ni,ni*.7+vec3(.02,.025,.04),cl*.6);
        gl_FragColor=vec4(mix(col,ni,uNight),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const m = new Mesh(new THREE.IcosahedronGeometry(100, 4), mat); m.frustumCulled = false; m.renderOrder = -10; return m;
}
/* আকাশকেই আয়নার ছবি বানানো: রং, ক্রোম আর কাচে এটাই প্রতিফলিত হয় */
function bakeReflection(renderer, sky, groundColor) {
  const s = new THREE.Scene(), p = new THREE.PMREMGenerator(renderer), k = new Mesh(sky.geometry, sky.material); k.frustumCulled = false; s.add(k);
  const g = new Mesh(new THREE.CircleGeometry(60, 32).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: groundColor })); g.position.y = -2.2; s.add(g);
  const t = p.fromScene(s, .012, .1, 200).texture; p.dispose(); return t;
}

/* ════════════════════════════════════════════════════════════════
   কৌশল ৫: Shadow Mapping  +  কৌশল ৮: Emissive Materials (রাত)
   একটাই নিচু, উষ্ণ সূর্য; নরম ছায়া গাড়ি আর মাটিতে পড়ে। ছায়া শুধু তখনই নতুন করে
   আঁকা হয় যখন কিছু নড়ে। শেষে সূর্য ডোবে আর LAMPS তালিকার সব বাতি জ্বলে।
   ════════════════════════════════════════════════════════════════ */
function makeLights(Q, scene, shared, anim, lampHead) {
  const sun = new THREE.DirectionalLight('#ffb777', 4); sun.castShadow = true;
  sun.shadow.mapSize.setScalar(Q.shadow); const c = sun.shadow.camera; c.left = -9.5; c.right = 9.5; c.top = 7.5; c.bottom = -6.5; c.near = 1; c.far = 60;
  sun.shadow.bias = -.0004; sun.shadow.normalBias = .022; sun.shadow.radius = Q.shadow > 2000 ? 3.2 : 2; scene.add(sun, sun.target); sun.target.position.set(-.6, .6, .3);
  const sky = new THREE.HemisphereLight('#a9c4dd', '#6b5334', .35); scene.add(sky);
  const room = [v3(-1.6, 2.15, .1), v3(.1, 2.15, .1)].map(p => { const l = new THREE.PointLight('#ffdcae', 1, 5.5, 1.9); l.position.copy(p); scene.add(l); return l; });
  const porch = new THREE.PointLight('#ffb35c', 0, 9, 1.8); porch.position.set(-.8, 2.35, 2.2); scene.add(porch);
  const street = new THREE.SpotLight('#ffc078', 0, 20, 1.05, .8, 1.6); street.position.copy(lampHead); street.target.position.set(lampHead.x + .6, 0, lampHead.z + .8); scene.add(street, street.target);
  const head = new THREE.SpotLight('#ffe6b8', 0, 34, .40, .75, 1.25); head.position.set(3.0, .92, 0); head.target.position.set(12, -.1, 0); scene.add(head, head.target);
  /* বাতির রশ্মি আর আভা */
  const beamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, c: { value: new Color('#ffdca0') } }, vertexShader: 'varying vec2 u;varying vec3 n,e;void main(){u=uv;n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);e=normalize(-p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 u;varying vec3 n,e;uniform float k;uniform vec3 c;void main(){float f=pow(abs(dot(normalize(n),normalize(e))),1.6);gl_FragColor=vec4(c*k*f*pow(u.y,2.6),1.);}' });
  const beams = new Group(); beams.visible = false; scene.add(beams);
  for (const h of anim.heads) { const L = 7.5, b = new Mesh(new THREE.CylinderGeometry(.10, 1.5, L, 36, 1, true).translate(0, -L / 2, 0), beamMat); b.position.copy(h); b.rotation.z = PI / 2 - .045; beams.add(b); }
  { const L = 4.7, b = new Mesh(new THREE.CylinderGeometry(.14, 2.3, L, 36, 1, true).translate(0, -L / 2, 0), beamMat); b.position.copy(lampHead); beams.add(b); }
  const halo = new THREE.CanvasTexture((() => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.12, 'rgba(255,255,255,.5)'); r.addColorStop(.4, 'rgba(255,255,255,.1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return cv; })());
  const halos = [...anim.heads.map(p => [p.clone().add(v3(.1, 0, 0)), 1.7, '#ffe2ad', 1.1]), [lampHead, 2.2, '#ffb968', .9]].map(([p, s, col, k]) => { const m = new THREE.SpriteMaterial({ map: halo, color: col, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0, fog: false }), o = new THREE.Sprite(m); o.position.copy(p); o.scale.setScalar(s * (Q.post ? .8 : 1.15)); scene.add(o); return { m, k }; });
  /* জোনাকি */
  const nF = Q === QUALITY.lite ? 40 : 110, fp = new Float32Array(nF * 3), fs = new Float32Array(nF); for (let i = 0; i < nF; i++) { const a = rnd() * PI * 2, r = rr(4.5, 15); fp.set([Math.cos(a) * r, rr(.3, 1.9), Math.sin(a) * r], i * 3); fs[i] = rnd() * 9; }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3)); fg.setAttribute('seed', new THREE.BufferAttribute(fs, 1));
  const flies = new THREE.Points(fg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: shared.uTime, uNight: shared.uNight, px: { value: 1 } }, vertexShader: 'attribute float seed;uniform float uTime,px;varying float a;void main(){vec3 p=position+vec3(sin(uTime*.5+seed*3.),sin(uTime*.8+seed)*.3,cos(uTime*.43+seed*2.))*.5;a=pow(max(0.,sin(uTime*1.4+seed*5.)),2.);vec4 m=modelViewMatrix*vec4(p,1.);gl_PointSize=px*26./-m.z*3.;gl_Position=projectionMatrix*m;}', fragmentShader: 'varying float a;uniform float uNight;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(.75,1.,.25)*(exp(-d*d*9.)*2.2+exp(-d*d*2.5)*.18)*a*uNight*smoothstep(1.,.7,d),1.);}' })); flies.frustumCulled = false; flies.visible = false; scene.add(flies);

  const az = 62 * PI / 180, cDay = new Color('#ffb777'), cLow = new Color('#ff5a1c'), cMoon = new Color('#8fb0e8'), fDay = new Color('#e8a866'), fDusk = new Color('#7a4a48'), fNight = new Color('#0b1222');
  let env = null;
  /* k = 0 বিকেল ... 1 রাত */
  return {
    flies, set(k, envDay, envNight) {
      const down = smoothstep(k, 0, .5), night = smoothstep(k, .38, .85), on = smoothstep(k, .30, .72), moon = k > .56;
      const el = lerp(16, 2.5, down) * PI / 180; shared.uSun.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
      shared.uNight.value = night; shared.uDusk.value = smoothstep(k, .05, .45);
      const d = moon ? v3(-.45, .62, .64).normalize() : shared.uSun.value; sun.position.copy(sun.target.position).addScaledVector(d, 30);
      sun.color.copy(moon ? cMoon : cDay); if (!moon) sun.color.lerp(cLow, down); sun.intensity = moon ? .42 * smoothstep(k, .6, .85) : 5.2 * (1 - smoothstep(k, .22, .54));
      shared.uSunCol.value.copy(sun.color).multiplyScalar(sun.intensity * (moon ? .12 : .2));
      sky.intensity = lerp(.35, .16, night); sky.color.set(night > .5 ? '#33466e' : '#a9c4dd');
      const e = k < .5 ? envDay : envNight; if (env !== e) scene.environment = env = e;
      scene.environmentIntensity = k < .5 ? lerp(.72, .10, smoothstep(k, .05, .5)) : lerp(.35, 1.25, smoothstep(k, .5, .8));
      scene.fog.color.copy(fDay).lerp(fDusk, shared.uDusk.value).lerp(fNight, night); scene.fog.density = lerp(.0125, .017, night);
      for (const l of LAMPS) l.mat.emissiveIntensity = lerp(l.day, l.night, on);
      room.forEach(l => l.intensity = lerp(1.3, 4.2, on)); porch.intensity = 30 * on; street.intensity = 120 * on; head.intensity = 190 * on;
      beamMat.uniforms.k.value = .15 * on; beams.visible = on > .01; flies.visible = night > .02; halos.forEach(h => h.m.opacity = h.k * on * (Q.post ? .55 : .8));
      return on;
    }, shadowKey: k => Math.round(k * 60),
  };
}

/* ════════════════════════════════════════════════════════════════
   কৌশল ৬: Depth of Field  (সঙ্গে রাতের হালকা bloom)
   ছবিটা আগে একটা লুকানো পর্দায় আঁকা হয়, দূরত্বসহ। গাড়ি যতটা জায়গা জুড়ে আছে ততটা
   ধারালো থাকে; তার সামনে আর পেছনে যত দূরে যায় তত ঝাপসা।
   ════════════════════════════════════════════════════════════════ */
function makePost(renderer, Q) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new THREE.Scene(), tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const quad = new Mesh(tri); quad.frustumCulled = false; sc.add(quad);
  const rt = (samples = 0, depth = false) => { const t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples, depthBuffer: depth, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); if (depth) { t.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); } return t; };
  const main = rt(Q.msaa, true), half = rt(), blur = rt(), mips = [0, 1, 2, 3, 4].map(() => rt()), ups = [0, 1, 2, 3].map(() => rt());
  const pass = (fs, u) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: u, vertexShader: 'varying vec2 u;void main(){u=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;\n' + fs });
  const T = t => ({ value: t ? t.texture : null }), V = (x, y) => ({ value: new Vector2(x, y) }), dof = { focus: { value: 10 }, range: { value: 3 }, fall: { value: 9 }, nearFall: { value: 3 }, near: { value: .1 }, far: { value: 300 }, maxR: { value: 10 } };
  const COC = `uniform sampler2D tD;uniform float focus,range,fall,nearFall,near,far;
    float coc(vec2 p){float z=texture2D(tD,p).r,d=near*far/(far-z*(far-near));float e=d-focus;return e>0.?clamp((e-range)/(fall+e*.35),0.,1.):-clamp((-e-range)/nearFall,0.,1.);}`;
  const mHalf = pass(`${COC} uniform sampler2D tC;uniform vec2 px;void main(){vec3 c=vec3(0.);float w=0.,k=0.;for(int i=0;i<4;i++){vec2 o=(vec2(float(i&1),float(i>>1))-.5)*px;vec3 s=min(texture2D(tC,u+o).rgb,vec3(9.));float q=1./(1.+max(s.r,max(s.g,s.b))*.5);c+=s*q;w+=q;float e=coc(u+o);k=abs(e)>abs(k)?e:k;}gl_FragColor=vec4(c/w,k);}`, { tC: T(main), tD: { value: main.depthTexture }, px: V(1, 1), ...dof });
  const mBlur = pass(`uniform sampler2D tH;uniform vec2 px;uniform float maxR;
    void main(){vec4 c0=texture2D(tH,u);float r0=abs(c0.a)*maxR;vec3 col=c0.rgb;float tot=1.,nearHit=max(0.,-c0.a),a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832;
      const int N=${Q.dofTaps || 8};
      for(int i=1;i<=N;i++){float r=sqrt(float(i)/float(N))*maxR;a+=2.39996323;vec4 s=texture2D(tH,u+vec2(cos(a),sin(a))*r*px);float sr=abs(s.a)*maxR;
        if(s.a>c0.a&&s.a>0.)sr=min(sr,max(r0,0.)*2.); float m=smoothstep(r-1.,r+1.,sr);col+=mix(col/tot,s.rgb,m);tot+=1.;nearHit+=m*max(0.,-s.a)*(2./float(N));}
      gl_FragColor=vec4(col/tot,max(smoothstep(.04,.32,abs(c0.a)),clamp(nearHit*1.5,0.,1.)));}`, { tH: T(half), px: V(1, 1), maxR: dof.maxR });
  const mDown = pass(`uniform sampler2D tH;uniform vec2 px;uniform float cut;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=(vec2(float(i&1),float(i>>1))-.5)*2.*px;c+=texture2D(tH,u+o).rgb;}c*=.25;float b=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*(cut>0.?smoothstep(cut,cut*2.2,b):1.),1.);}`, { tH: T(), px: V(1, 1), cut: { value: 0 } });
  const mUp = pass(`uniform sampler2D tH,tB;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++)c+=texture2D(tH,u+vec2(float(x),float(y))*px).rgb*(x==0?2.:1.)*(y==0?2.:1.);gl_FragColor=vec4(c/16.+texture2D(tB,u).rgb,1.);}`, { tH: T(), tB: T(), px: V(1, 1) });
  const mOut = pass(`uniform sampler2D tC,tB,tG;uniform float bloom,uNight,uTime;
    vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
    void main(){vec3 c=texture2D(tC,u).rgb;vec4 b=texture2D(tB,u);c=mix(c,b.rgb,b.a);c+=texture2D(tG,u).rgb*bloom;
      vec2 q=u-.5;c*=1.-dot(q,q)*.62; c=aces(c*mix(1.5,1.15,uNight)); float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,mix(1.07,1.12,uNight)); c=pow(c,vec3(1./2.2));
      c+=(fract(sin(dot(gl_FragCoord.xy+fract(uTime)*60.,vec2(12.9898,78.233)))*43758.5453)-.5)*.018; gl_FragColor=vec4(c,1.);}`, { tC: T(main), tB: T(blur), tG: T(ups[0]), bloom: { value: .1 }, uNight: { value: 0 }, uTime: { value: 0 } });
  const go = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(sc, cam); };
  let W = 1, H = 1;
  return {
    dof, size(w, h) { W = w; H = h; main.setSize(w, h); const hw = w >> 1, hh = h >> 1; half.setSize(hw, hh); blur.setSize(hw, hh); mips.forEach((m, i) => m.setSize(Math.max(2, hw >> i + 1), Math.max(2, hh >> i + 1))); ups.forEach((m, i) => m.setSize(Math.max(2, hw >> i + 1), Math.max(2, hh >> i + 1))); mHalf.uniforms.px.value.set(1 / w, 1 / h); mBlur.uniforms.px.value.set(1 / hw, 1 / hh); dof.maxR.value = h / 2 * .0165; },
    render(scene, camera, night, time) {
      dof.near.value = camera.near; dof.far.value = camera.far;
      renderer.setRenderTarget(main); renderer.render(scene, camera); go(mHalf, half); go(mBlur, blur);
      let src = half; mips.forEach((m, i) => { mDown.uniforms.tH.value = src.texture; mDown.uniforms.px.value.set(.5 / src.width, .5 / src.height); mDown.uniforms.cut.value = i ? 0 : 1.15; go(mDown, m); src = m; });
      for (let i = 3; i >= 0; i--) { mUp.uniforms.tH.value = src.texture; mUp.uniforms.tB.value = mips[i].texture; mUp.uniforms.px.value.set(1 / src.width, 1 / src.height); go(mUp, ups[i]); src = ups[i]; }
      mOut.uniforms.bloom.value = lerp(.035, .20, night); mOut.uniforms.uNight.value = night; mOut.uniforms.uTime.value = time; go(mOut, null);
    },
  };
}
