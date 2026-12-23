// The 3D look of the skills, drawn live with WebGL (the browser's own 3D). Looks only: nothing here changes who gets hit.
// The recipe, from the Blender video: take a 3D shape, wrap noise around it, keep only the bright part of the noise (sharp strips),
// make the outside glow and the inside dark, drop a shadow on the floor, and dissolve it by keeping less and less.
// A skill = a few shapes added together: see LOOKS. If WebGL or this file is missing, the game uses the flat sprites in sprites/fx/.
const fx3d = (() => {
  // ---------- Colours: main strip, bright core, dark inside ----------
  const INK = {
    fire:  { main: [1, .36, .07], core: [1, .88, .5], dark: [.3, .04, .02], glow: '#ff5a1a' },
    water: { main: [.16, .6, 1], core: [.82, .98, 1], dark: [.02, .1, .32], glow: '#2f8dff' },
    ice:   { main: [.5, .86, 1], core: [.96, 1, 1], dark: [.12, .32, .62], glow: '#7fd4ff' },
    air:   { main: [.36, .95, .62], core: [.92, 1, .94], dark: [.02, .24, .16], glow: '#5fe8a0' },
    earth: { main: [.93, .6, .24], core: [1, .9, .64], dark: [.2, .11, .05], glow: '#d08a3a' },
    rock:  { main: [.62, .48, .36], core: [.95, .8, .58], dark: [.17, .12, .11], glow: '#d08a3a' },
    magma: { main: [.42, .2, .15], core: [1, .55, .12], dark: [.1, .04, .05], glow: '#ff5a1a' },
    spark: { main: [.72, .56, 1], core: [1, .99, .86], dark: [.18, .08, .45], glow: '#a98aff' },
    grave: { main: [.44, .17, .9], core: [.82, .6, 1], dark: [.08, .02, .18], glow: '#9a4dff' },
    stone: { main: [.36, .35, .43], core: [.68, .66, .66], dark: [.1, .09, .14], glow: '#9a4dff' },
  };

  // ---------- The shader: one flat grid that the graphics card bends into each shape ----------
  const DOME = 0, TUBE = 1, DISC = 2, BLADE = 3, BALL = 4, ROCK = 5, SPIKE = 6, WAVE = 7, BOLT = 8;
  const TILT = 0.76; // how squashed a circle on the floor looks; 1 = seen from straight above
  const NOISE = `
    float hash(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
    float noise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
      return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
                 mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
  const VERT = `#version 300 es
    precision highp float; precision highp int;
    in vec2 a; uniform int shape; uniform vec4 P; uniform vec3 at, size; uniform vec2 view; uniform float turn, t, seed, tumble; uniform bool lying, shade;
    out vec2 uv; out vec3 pos3, outward; out float side;
    const float PI=3.14159265, Q=${TILT}, C=${Math.sqrt(1 - TILT * TILT)};
    ${NOISE}
    mat2 rot(float r){ return mat2(cos(r),sin(r),-sin(r),cos(r)); }
    void main(){
      float u=a.x, v=a.y; uv=a;
      if(shape==5){ u=floor(u*8.+.5)/8.; v=floor(v*6.+.5)/6.; }   // few corners = a chiselled rock
      if(shape==6) u=floor(u*5.+.5)/5.;
      float th=u*2.*PI; vec2 c=vec2(cos(th),sin(th)); vec3 p, o;
      if(shape==0){ float e=v*PI*.5; p=vec3(c*cos(e),sin(e)); o=p; }
      else if(shape==1){ p=vec3(c*mix(P.x,P.y,pow(v,P.z)),v); p.xy+=P.w*v*vec2(sin(v*5.+t*6.),cos(v*4.+t*5.)); o=vec3(c,.0); }
      else if(shape==2){ float r=mix(P.x,1.,v); p=vec3(c*r,P.y*r*r); o=vec3(0,0,1); }
      else if(shape==3){ float g=(u-.5)*P.x, w=P.y*pow(max(sin(PI*u),0.),.8), r=1.-w*v; p=vec3(cos(g)*r-.7,sin(g)*r,P.z*(1.-v)*w); o=vec3(0,0,1); }
      else if(shape==4||shape==5){ float e=(v-.5)*PI; p=vec3(c*cos(e),sin(e)); o=p;
        if(shape==5){ vec3 k=vec3(fract(u)*8.,v*6.,0.); if(v<.01||v>.99) k.x=0.; p*=.78+.44*hash(k+seed); }
        p.xz=rot(tumble)*p.xz; p.xy=rot(tumble*.4)*p.xy; o=p; }
      else if(shape==6){ p=vec3(c*(1.-v)*(.8+.2*v),v); p.x+=P.x*v*v; o=vec3(c,.3); }
      else if(shape==7){ float y=(u-.5)*2., h=pow(max(cos(y*1.5),0.),.4)*(.6+.65*noise(vec3(y*4.,seed,t*2.5))), f=v*3.3, r=1.-.45*v; p=vec3((-cos(f)*r*.8+.1)*h-y*y*.9,y,(sin(f)*r+.35*v)*h); o=vec3(-cos(f),0,sin(f)); }
      else { float s=v*11., i=floor(s), n=seed+floor(t*24.); vec2 j0=vec2(hash(vec3(i,n,1.)),hash(vec3(i,n,2.)))-.5, j1=vec2(hash(vec3(i+1.,n,1.)),hash(vec3(i+1.,n,2.)))-.5;
        p=vec3(mix(j0,j1,s-i)*P.y*sin(PI*min(1.,v*1.1+.02)),v); p.x+=(u-.5)*P.x*(.5+v); o=vec3(0,1,0); }
      p*=size; o/=max(size,vec3(.001));
      if(lying){ p=vec3(p.z,p.x,p.y); o=vec3(o.z,o.x,o.y); }      // stand the shape's height along the way it flies
      float cs=cos(turn), sn=sin(turn);
      float ty=(shape==3||shape==7||lying)?1./Q:1.;               // flying shapes keep their true length in every direction
      p=vec3(p.x*cs-p.y*sn, p.x*sn*ty+p.y*cs, p.z); o=vec3(o.x*cs-o.y*sn, o.x*sn+o.y*cs, o.z);
      pos3=p; outward=o; side=p.y;
      float z=p.z+at.z; vec2 s=at.xy+vec2(p.x,p.y*Q-z*C);
      if(shade) s=at.xy+vec2(p.x+z*.55,p.y*Q+z*.12);              // the shadow: the same shape pressed flat, away from the light
      float depth=(at.y/Q+p.y)*C+z*Q;
      gl_Position=vec4(s.x/view.x*2.,-s.y/view.y*2.,clamp(-depth/4000.,-1.,1.),1.);
    }`;
  const FRAG = `#version 300 es
    precision highp float; precision highp int;
    in vec2 uv; in vec3 pos3, outward; in float side; out vec4 ink;
    uniform vec3 main_, core, dark; uniform vec4 wrap; uniform float t, seed, cut, top, base, half_; uniform bool shade, solid; uniform int shape;
    const float PI=3.14159265; const vec3 EYE=vec3(0,${Math.sqrt(1 - TILT * TILT)},${TILT});
    ${NOISE}
    void main(){
      if(half_*side<0.) discard;                                   // far half first, then the characters, then the near half
      if(solid){
        vec3 n=normalize(cross(dFdx(pos3),dFdy(pos3))); if(dot(n,EYE)<0.) n=-n;
        if(shade){ ink=vec4(0,0,0,.45); return; }
        float l=dot(n,normalize(vec3(-.5,.1,.85))); l=floor(l*4.+.5)/4.;
        vec3 col=mix(dark,main_,clamp(l*1.1+.1,0.,1.)); if(l>.85) col=mix(main_,core,.55);
        float vein=abs(noise(vec3(uv*vec2(8.,6.),seed))-.5); if(vein<cut) col=core;   // glowing cracks
        ink=vec4(col,1); return;
      }
      float g=uv.x*2.*PI+uv.y*wrap.z+t*wrap.w; bool open=shape==3||shape==7||shape==8;
      vec3 q=open?vec3(uv.x*wrap.x*2.,uv.y*wrap.y-t*wrap.w,seed):vec3(cos(g)*wrap.x,sin(g)*wrap.x,uv.y*wrap.y+seed);
      float n=(noise(q)*.68+noise(q*2.3+7.)*.32-.5)*1.7+.5;
      float keep=n-cut-top*uv.y-base*(1.-uv.y);
      float w=fwidth(keep)+.0001, on=clamp(keep/w+.5,0.,1.); if(on<.05) discard;
      if(shade){ ink=vec4(0,0,0,.38); return; }
      bool inside=!open&&shape!=2&&dot(outward,EYE)<0.;
      float hot=shape==2?.5:.36; vec3 col=keep>hot?core:mix(main_,core,keep>.22?.35:0.); if(keep<.045) col=mix(dark,main_,.45);
      if(inside) col=mix(dark,main_,keep>.2?.38:.08);
      if(shape==7){ col=mix(dark,main_,clamp(floor(uv.y*5.+n*1.6)/4.,0.,1.)); if(uv.y>.62+.3*n||n>.86) col=core; } // a wave: dark at its foot, foam on the crest
      ink=vec4(col*on,on);
    }`;

  // ---------- Setting up ----------
  let gl = null, sheet = null, U = {}, smooth = null, rough = null, res = 0.75, slow = 0, last = 0, // res: how sharp the 3D is drawn; it drops by itself on a slow computer
      soft = [], parts = [], lights = [], now = 0;
  const seeds = new WeakMap(), seedOf = o => { if (!seeds.has(o)) seeds.set(o, Math.random() * 60); return seeds.get(o); };
  function start() {
    if (typeof document === 'undefined' || typeof WebGL2RenderingContext === 'undefined') return;
    sheet = document.createElement('canvas');
    const g = sheet.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true }); if (!g) return;
    sheet.addEventListener('webglcontextlost', () => { gl = null; }); // the graphics card gave up: back to the flat sprites
    const prog = g.createProgram();
    for (const [kind, src] of [[g.VERTEX_SHADER, VERT], [g.FRAGMENT_SHADER, FRAG]]) {
      const s = g.createShader(kind); g.shaderSource(s, src); g.compileShader(s);
      if (!g.getShaderParameter(s, g.COMPILE_STATUS)) { console.error('fx3d shader:', g.getShaderInfoLog(s)); return; }
      g.attachShader(prog, s);
    }
    g.bindAttribLocation(prog, 0, 'a'); g.linkProgram(prog);
    if (!g.getProgramParameter(prog, g.LINK_STATUS)) { console.error('fx3d link:', g.getProgramInfoLog(prog)); return; }
    g.useProgram(prog);
    for (let i = 0; i < g.getProgramParameter(prog, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(prog, i).name; U[n] = g.getUniformLocation(prog, n); }
    const pts = [], idx = [];
    const grid = (nu, nv) => { // a sheet of small triangles; returns where it sits in the list
      const first = pts.length / 2, from = idx.length;
      for (let v = 0; v <= nv; v++) for (let u = 0; u <= nu; u++) pts.push(u / nu, v / nv);
      for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) { const k = first + v * (nu + 1) + u; idx.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1); }
      return { from: from * 2, count: idx.length - from };
    };
    smooth = grid(48, 24); rough = grid(40, 6); // rocks and spikes are chiselled, so they need far fewer
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array(pts), g.STATIC_DRAW);
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), g.STATIC_DRAW);
    g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL); g.enable(g.SAMPLE_ALPHA_TO_COVERAGE); g.clearColor(0, 0, 0, 0);
    soft = [4, 8].map(k => { const c = document.createElement('canvas'); c.k = k; return c; });
    gl = g;
  }

  // ---------- Building blocks. R = radius, H = height, cut = how much is cut away (0.4 = a lot stays, 1 = all gone) ----------
  // wrap = [how broken up around, how many strips up, how much they twist, how fast they spin]
  const add = (shape, ink, x, y, o) => parts.push({ shape, ink: INK[ink], x, y, z: 0, size: [1, 1, 1], turn: 0, P: [0, 0, 1, 0], wrap: [1, 6, 2, 3], cut: 0.5, top: 0, base: 0, seed: 0, tumble: 0, ...o });
  const dome = (ink, x, y, R, cut, o) => add(DOME, ink, x, y, { size: [R, R, R], wrap: [0.8, 7, 2.5, 4], cut, ...o });
  const ring = (ink, x, y, R, inner, cut, o) => add(DISC, ink, x, y, { size: [R, R, R], z: 1, P: [inner, 0, 0, 0], wrap: [1, 4, 1.5, 3], cut, flat: true, ...o });
  const tube = (ink, x, y, r0, r1, H, cut, o) => add(TUBE, ink, x, y, { size: [1, 1, H], P: [r0, r1, 1, 0], wrap: [0.9, 6, 2, 5], cut, ...o });
  const crown = (ink, x, y, R, H, cut, o) => tube(ink, x, y, R * 0.55, R, H, cut, { wrap: [4.5, 0.6, 0.4, 0.6], top: 0.45, base: -0.15, ...o }); // jagged teeth, like a splash
  const ball = (ink, x, y, R, cut, o) => add(BALL, ink, x, y, { size: [R, R, R], wrap: [1, 5, 2, 6], cut, ...o });
  const rock = (ink, x, y, R, o) => add(ROCK, ink, x, y, { size: [R, R, R], solid: true, cut: 0, ...o });
  const spike = (ink, x, y, R, H, o) => add(SPIKE, ink, x, y, { size: [R, R, H], solid: true, cut: 0, ...o });
  const tail = (ink, x, y, z, a, r, L, cut, o) => add(TUBE, ink, x, y, { z, lying: true, turn: a + Math.PI, size: [r, r, L], P: [1, 0.25, 1, 0], wrap: [1.6, 3, 3, 9], top: 0.4, cut, noShade: true, ...o }); // streams out behind a shot
  const light = (ink, x, y, r, a) => lights.push({ x, y, r, color: INK[ink].glow, a });
  const out = k => 1 - (1 - k) ** 3;                         // fast, then slowing down
  const melt = (k, from = 0.5) => 0.38 + 0.75 * Math.max(0, (k - from) / (1 - from)); // cut value: whole until `from`, gone at the end
  const TAU = Math.PI * 2;
  function chunks(ink, x, y, n, R, r, k, s) { // rocks thrown up and out, landing at R
    for (let i = 0; i < n; i++) { const a = i / n * TAU + s, d = R * (0.5 + 0.5 * ((i * 7 + 3) % 5) / 4) * out(k); rock(ink, x + Math.cos(a) * d, y + Math.sin(a) * d * TILT, r * (1 - k * k) * (0.7 + (i % 3) * 0.25), { z: Math.sin(k * Math.PI) * R * 0.6, seed: s + i, tumble: k * 9 + i }); }
  }
  function burst(e, n, d, k, H) { // n tongues of fire, H high, break out of the ground in a circle d away, each with a glowing stone tooth in it
    const h = Math.sin(k * Math.PI); if (h < 0.02) return;
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + e.s, x = e.x + Math.cos(a) * d, y = e.y + Math.sin(a) * d;
      tube('fire', x, y, 22, 5, H * h, melt(k, 0.5) - 0.22, { seed: e.s + i, wrap: [1.2, 2.5, 3, 7], top: 0.3 });
      spike('magma', x, y, 11, H * 0.55 * h, { P: [0.6, 0, 0, 0], turn: a, seed: i, cut: 0.12 });
    }
  }
  function boom(ink, x, y, R, k, s) { // the video's explosion: a ball swells, strips tear open, a ring runs along the floor
    const g = out(Math.min(1, k * 1.6));
    dome(ink, x, y, R * 0.78 * g, 0.02 + 1.05 * Math.min(1, k * 1.15), { seed: s, base: 0.05 });
    ring(ink, x, y, R * (0.35 + 0.75 * out(k)), 0.45 + 0.5 * k, melt(k, 0.25), { seed: s });
    crown(ink, x, y, R * (0.5 + 0.5 * out(k)), R * 0.75 * Math.sin(Math.min(1, k * 1.3) * Math.PI * 0.85), melt(k, 0.3), { seed: s + 3 });
    light(ink, x, y, R * 2.2, 0.8 * (1 - k));
  }

  // ---------- What each skill is made of. e: x, y, a = heading, t = seconds alive, k = 0 (new) to 1 (over), R = radius, s = random number ----------
  function spout(e, R, H) { // a column of water shoots out of the ground and falls back: a tall tube, a crown of spray at its foot and a ring that runs to the edge
    const up = Math.sin(Math.min(1, e.k * 1.25 + 0.12) * Math.PI) ** 0.6, wide = R * out(Math.min(1, e.k * 2.5)), end = melt(e.k, 0.4);
    if (up > 0.03) { tube('water', e.x, e.y, R * 0.5, R * 0.3, H * up, end - 0.12, { seed: e.s, wrap: [1.4, 3, 2, 9], top: 0.35 }); crown('water', e.x, e.y, wide * 0.95, R * 0.75 * up, end, { seed: e.s + 3 }); }
    ring('water', e.x, e.y, 0, 0.72, end, { size: [wide, wide / TILT, 1], seed: e.s + 5, wrap: [2, 1.5, 1, 2] });
    light('water', e.x, e.y, R * 2.2, 0.6 * (1 - e.k));
  }
  const LOOKS = {
    fireball(e) { ball('fire', e.x, e.y, 13, 0.12, { z: 12, seed: e.s }); tail('fire', e.x, e.y, 12, e.a, 13, 52, 0.36, { seed: e.s }); light('fire', e.x, e.y, 60, 0.6); },
    fireball_hit(e) { boom('fire', e.x, e.y, 70, e.k, e.s); },
    flamethrower(e) { const r = 7 + 22 * e.k; ball('fire', e.x, e.y, r, 0.2 + 0.6 * e.k * e.k, { z: 10 + 8 * e.k, seed: e.s, wrap: [1.3, 3, 1.5, 4], noShade: e.s > 20 }); light('fire', e.x, e.y, r * 2.2, 0.25 * (1 - e.k)); },
    meteorwarn(e) { ring('fire', e.x, e.y, 75, 0.88, 0.2); ring('fire', e.x, e.y, 75 * e.k, 0.3, 0.55, { seed: 5 }); },
    meteors(e) { const a = Math.PI / 4; rock('magma', e.x, e.y, 20, { seed: e.s, tumble: e.t * 7, cut: 0.07, noShade: true }); tail('fire', e.x, e.y, 0, a, 21, 105, 0.3, { seed: e.s }); tail('fire', e.x, e.y, 0, a, 13, 70, 0.2, { seed: e.s + 9 }); light('fire', e.x, e.y, 90, 0.6); },
    meteors_hit(e) { boom('fire', e.x, e.y, 80, e.k, e.s); chunks('magma', e.x, e.y, 7, 85, 9, e.k, e.s); },
    waterjet(e) { tail('water', e.x + Math.cos(e.a) * 16, e.y + Math.sin(e.a) * 16, 11, e.a, 9, 74, 0.3, { P: [0.15, 1, 0.5, 0], seed: e.s, wrap: [1, 4, 7, 14], top: 0.3 }); ball('water', e.x + Math.cos(e.a) * 10, e.y + Math.sin(e.a) * 10, 7, 0.1, { z: 11, seed: e.s }); light('water', e.x, e.y, 55, 0.55); },
    waterjet_hit(e) { crown('water', e.x, e.y, 30 * (0.4 + 0.6 * out(e.k)), 34 * Math.sin(e.k * 2.6), melt(e.k, 0.3), { seed: e.s }); ring('water', e.x, e.y, 36 * out(e.k), 0.5, melt(e.k, 0.2), { seed: e.s }); light('water', e.x, e.y, 60, 0.6 * (1 - e.k)); },
    tidalwave(e) {
      const g = Math.min(1, e.t * 6), end = Math.max(0, e.k - 0.75) * 3.2;
      add(WAVE, 'water', e.x, e.y, { size: [30 * g, 66, 50 * g], turn: e.a, wrap: [6, 1.2, 0, 1.6], cut: -0.2 + end, top: 0.45, seed: e.s });
      for (let i = -2; i <= 2; i++) { const d = 14 - i * i * 8; crown('water', e.x + Math.cos(e.a) * d - Math.sin(e.a) * i * 25, e.y + Math.sin(e.a) * d + Math.cos(e.a) * i * 25, 17, 20 * g, 0.3 + end, { seed: e.s + i * 7, wrap: [3, 1, 0.4, 3] }); } // spray along its foot
      light('water', e.x, e.y, 110, 0.6);
    },
    whirlpool(e) {
      const R = e.R * e.g;
      ring('water', e.x, e.y, R, 0.08, 0.42 + e.end, { P: [0.08, 0.12, 0, 0], wrap: [1.1, 2.2, 9, 5] });
      ring('water', e.x, e.y, R, 0.86, 0.36 + e.end, { seed: 4, wrap: [1.4, 1.5, 1, 3] });
      tube('water', e.x, e.y, R * 0.98, R * 0.8, 26, 0.56 + e.end, { wrap: [1.1, 3, 1, 3.5] });
      tube('water', e.x, e.y, R * 0.3, R * 0.12, 70 * e.g, 0.46 + e.end, { wrap: [1, 5, 4, 9], top: 0.2 });
      light('water', e.x, e.y, R * 1.5, 0.55);
    },
    windblade(e) { for (const [d, c, r] of [[0, 0.1, 42], [-13, 0.4, 35], [-25, 0.52, 28]]) add(BLADE, 'air', e.x + Math.cos(e.a) * d, e.y + Math.sin(e.a) * d, { z: 12, size: [r, r, r], turn: e.a, P: [2.9, 0.4, 0.5, 0], wrap: [2, 3, 0, 5], cut: c, base: -0.15, seed: e.s }); light('air', e.x, e.y, 65, 0.5); },
    windblade_hit(e) { for (let i = 0; i < 2; i++) add(BLADE, 'air', e.x, e.y, { z: 12, size: [30, 30, 30], turn: e.s + i * 2.4 + e.k * 2, P: [2.6, 0.45, 0.4, 0], wrap: [2, 3, 0, 2], cut: melt(e.k, 0.1) - 0.2, seed: e.s }); ring('air', e.x, e.y, 30 * out(e.k), 0.6, melt(e.k, 0.2)); },
    cyclone(e) {
      const R = e.R * e.g;
      tube('air', e.x, e.y, R * 0.92, R, 64 * e.g, 0.55 + e.end, { wrap: [0.9, 5, 1.6, 7], top: 0.12 });
      tube('air', e.x, e.y, R * 0.74, R * 0.84, 46 * e.g, 0.62 + e.end, { wrap: [0.9, 4, 1.2, 10], seed: 9, top: 0.12 });
      ring('air', e.x, e.y, R, 0.72, 0.52 + e.end, { wrap: [1, 3, 1.5, 6] });
      light('air', e.x, e.y, R * 1.5, 0.4);
    },
    hurricane(e) { tail('air', e.x, e.y, 14, e.a, 9, 150, 0.42 + 0.5 * Math.abs(e.k * 2 - 1) ** 3, { P: [0.4, 1, 1, 0], wrap: [1.2, 3, 5, 12], top: 0.1, seed: e.s }); },
    gale(e) { // Hurricane's burst: a giant dome of wind rushing out from the wizard
      const R = e.R * out(e.k); dome('air', e.x, e.y, R, melt(e.k, 0.2) + 0.34, { wrap: [0.9, 26, 5, 3], seed: e.s, far: true, noShade: true }); ring('air', e.x, e.y, R, 0.88, melt(e.k, 0.2) + 0.1, { wrap: [1.4, 2, 1, 3], seed: e.s });
      tube('air', e.x, e.y, 60 + 60 * out(e.k), 90 + 110 * out(e.k), 90, melt(e.k, 0.1) + 0.2, { wrap: [0.9, 7, 2, 7], seed: e.s, top: 0.15 }); light('air', e.x, e.y, 260, 0.4 * (1 - e.k));
    },
    rockthrow(e) { rock('rock', e.x, e.y, 15, { z: 13, seed: e.s, tumble: e.t * 11 }); tail('earth', e.x, e.y, 13, e.a, 13, 44, 0.48, { seed: e.s }); light('earth', e.x, e.y, 45, 0.35); },
    rockthrow_hit(e) { chunks('rock', e.x, e.y, 6, 38, 6, e.k, e.s); crown('earth', e.x, e.y, 30 * (0.5 + 0.5 * out(e.k)), 24, melt(e.k, 0.2), { seed: e.s }); ring('earth', e.x, e.y, 38 * out(e.k), 0.6, melt(e.k, 0.2)); },
    spikes(e) {
      const up = out(Math.min(1, e.k * 5)) * (e.k > 0.7 ? 1 - (e.k - 0.7) / 0.3 : 1);
      for (const [dx, dy, r, h] of [[0, 0, 12, 58], [-17, 5, 9, 36], [16, 7, 9, 40], [5, -13, 8, 34]]) spike('rock', e.x + dx, e.y + dy, r, h * up, { P: [dx * 0.05, 0, 0, 0], seed: e.s + dx, cut: 0.025, turn: e.s });
      ring('earth', e.x, e.y, 34 * out(e.k), 0.4, melt(e.k, 0.2), { seed: e.s }); crown('earth', e.x, e.y, 32, 26 * up, 0.3 + e.k * 0.8, { seed: e.s }); light('earth', e.x, e.y, 60, 0.5 * (1 - e.k));
    },
    avalanche(e) { rock('rock', e.x, e.y, 32, { z: 24, seed: e.s, tumble: e.t * 7 }); tail('earth', e.x, e.y, 8, e.a, 24, 80, 0.45, { seed: e.s }); ring('earth', e.x, e.y, 40, 0.3, 0.6, { seed: e.s }); },
    avalanche_hit(e) { LOOKS.rockthrow_hit(e); },
    earthquake(e) {
      const R = e.R;
      ring('earth', e.x, e.y, R * out(e.k), 0.75, melt(e.k, 0.4), { seed: e.s, wrap: [2, 2, 1, 1] }); ring('earth', e.x, e.y, R * 0.7 * out(e.k), 0.7, melt(e.k, 0.2), { seed: e.s + 4 });
      for (let i = 0; i < 22; i++) { // stone teeth burst up, the inner circle first
        const row = i < 8 ? 0.42 : 0.82, a = i * (i < 8 ? TAU / 8 : TAU / 14) + e.s, q = Math.min(1, Math.max(0, (e.k - row * 0.35) * 2)), h = Math.sin(q * Math.PI);
        if (h > 0.02) spike('rock', e.x + Math.cos(a) * R * row, e.y + Math.sin(a) * R * row * TILT, 14, 62 * h, { P: [0.6, 0, 0, 0], turn: a, seed: i, cut: 0.03 });
      }
      chunks('rock', e.x, e.y, 9, R * 0.7, 9, e.k, e.s); light('earth', e.x, e.y, R * 1.3, 0.6 * (1 - e.k));
    },
    lightning(e) { // a bolt from the sky; e is where it lands
      const w = 1 - e.k;
      add(BOLT, 'spark', e.x, e.y, { size: [1, 1, 330], P: [8 * w, 60, 0, 0], cut: -1, seed: e.s, noShade: true }); add(BOLT, 'spark', e.x, e.y, { size: [1, 1, 240], P: [4 * w, 110, 0, 0], cut: 0.35, seed: e.s + 30, noShade: true });
      dome('spark', e.x, e.y, 30 * out(e.k), melt(e.k, 0.1), { seed: e.s }); ring('spark', e.x, e.y, 46 * out(e.k), 0.6, melt(e.k, 0.2), { seed: e.s }); light('spark', e.x, e.y, 95, 0.6 * w);
    },
    magmaarmor(e) {
      const R = e.R * e.g;
      dome('fire', e.x, e.y, R * 0.95, 0.5 + e.end, { wrap: [0.9, 6, 2.5, 3], far: true }); ring('fire', e.x, e.y, R, 0.7, 0.42 + e.end, { wrap: [1.3, 3, 1.5, 3] });
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + e.t * 2.6; rock('magma', e.x + Math.cos(a) * R * 0.92, e.y + Math.sin(a) * R * 0.92 * TILT, 10 * e.g * (1 - e.end), { z: 16 + 5 * Math.sin(e.t * 4 + i * 2), seed: i * 5, tumble: e.t * 3 + i, cut: 0.08, back: Math.sin(a) < 0 }); }
      light('fire', e.x, e.y, R * 1.7, 0.5);
    },
    firestorm(e) {
      const R = e.R * e.g;
      tube('fire', e.x, e.y, R * 0.3, R, 130 * e.g, 0.44 + e.end, { P: [R * 0.3, R, 1.3, 7], wrap: [0.9, 6, 3, 9], top: 0.2 }); tube('fire', e.x, e.y, R * 0.16, R * 0.6, 105 * e.g, 0.3 + e.end, { P: [R * 0.16, R * 0.6, 1.2, 7], wrap: [1, 5, 4, 13], seed: 8, top: 0.25 });
      crown('fire', e.x, e.y, R, 38, 0.36 + e.end, { wrap: [4, 0.8, 1, 4] }); ring('fire', e.x, e.y, R * 1.05, 0.4, 0.5 + e.end); light('fire', e.x, e.y, R * 2.3, 0.65);
    },
    iceshot(e) {
      for (const [d, r, L] of [[0, 6.5, 26]]) { spike('ice', e.x + Math.cos(e.a) * d, e.y + Math.sin(e.a) * d, r, L, { z: 12, lying: true, turn: e.a, seed: e.s }); spike('ice', e.x, e.y, r, L * 0.5, { z: 12, lying: true, turn: e.a + Math.PI, seed: e.s }); }
      tail('ice', e.x, e.y, 12, e.a, 7, 44, 0.42, { seed: e.s }); light('ice', e.x, e.y, 42, 0.5);
    },
    iceshot_hit(e) { const h = out(Math.min(1, e.k * 4)) * (1 - e.k ** 3); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + e.s; spike('ice', e.x + Math.cos(a) * 9, e.y + Math.sin(a) * 6, 5, 30 * h, { P: [2.6, 0, 0, 0], turn: a, seed: i }); } ring('ice', e.x, e.y, 32 * out(e.k), 0.5, melt(e.k, 0.2)); light('ice', e.x, e.y, 50, 0.6 * (1 - e.k)); },
    tornado(e) {
      const R = e.R * e.g;
      tube('air', e.x, e.y, R * 0.18, R, 150 * e.g, 0.5 + e.end, { P: [R * 0.18, R, 1.5, 9], wrap: [0.8, 7, 2.5, 9] }); tube('air', e.x, e.y, R * 0.1, R * 0.62, 125 * e.g, 0.4 + e.end, { P: [R * 0.1, R * 0.62, 1.4, 9], wrap: [0.8, 6, 3, 13], seed: 6 });
      ring('earth', e.x, e.y, R * 0.9, 0.25, 0.52 + e.end, { wrap: [1.2, 2.5, 4, 6] });
      for (let i = 0; i < 6; i++) { const h = (i / 6 + e.t * 0.25) % 1, a = i * 2.4 + e.t * 6, r = R * (0.3 + 0.75 * h); rock('rock', e.x + Math.cos(a) * r, e.y + Math.sin(a) * r * TILT, 6 * (1 - h * 0.4), { z: h * 130, seed: i, tumble: e.t * 8 + i, back: Math.sin(a) < 0 }); }
      light('air', e.x, e.y, R * 1.6, 0.4);
    },
    // Cindermane, the Volcano boss. Its circles are drawn as wide as they are high, because that is the ground they hit
    pounce_hit(e) {
      const R = e.R, wide = R * (0.35 + 0.65 * out(Math.min(1, e.k * 2)));
      boom('fire', e.x, e.y, R * 0.9, e.k, e.s);
      burst(e, 10, R * 0.8, Math.min(1, e.k * 1.15), 90);
      ring('fire', e.x, e.y, 0, 0.8, melt(e.k, 0.35), { size: [wide, wide / TILT, 1], seed: e.s + 8, wrap: [2, 1.5, 1, 2] });
      chunks('magma', e.x, e.y, 9, R, 12, e.k, e.s); light('fire', e.x, e.y, R * 2.6, 0.5 * (1 - e.k));
    },
    breath(e) { // one ball of its fire, with a tail of flame streaming out behind it
      const r = e.r, own = { seed: e.s, noShade: true, back: e.s % 2 < 1 }; // half of them behind the characters, so you stand inside the fire
      ball('fire', e.x, e.y, r, 0.12 + 0.3 * e.k * e.k, { ...own, lying: true, turn: e.a, size: [r, r * 0.6, e.long], wrap: [1.3, 3, 1.5, 4] }); // half its width, height and length: flat, because height is drawn as further up the screen
      tail('fire', e.x, e.y, 0, e.a, r * 0.8, 40 + 50 * e.k, 0.35 + 0.3 * e.k, own);
      if (e.s % 4 < 1) light('fire', e.x, e.y, r * 4, 0.3);
    },
    quake_hit(e) { // a ring of fire runs out to the edge, and 16 bursts of fire and magma break out of the ground, the inner ones first
      const R = e.R, wide = R * out(Math.min(1, e.k * 1.8)), circle = r => [r, r / TILT, 1];
      ring('fire', e.x, e.y, 0, 0.82, melt(e.k, 0.4), { size: circle(wide), seed: e.s, wrap: [2, 1.5, 1, 1] });
      ring('fire', e.x, e.y, 0, 0.35, 0.5 + 0.55 * e.k, { size: circle(wide * 0.95), seed: e.s + 4, wrap: [1.6, 3, 1, 2] });
      burst(e, 6, R * 0.45, Math.min(1, e.k * 1.4), 95); burst(e, 10, R * 0.86, Math.min(1, Math.max(0, e.k - 0.1) * 1.25), 120);
      chunks('magma', e.x, e.y, 10, R * 0.9, 12, e.k, e.s); light('fire', e.x, e.y, R * 1.5, 0.8 * (1 - e.k));
    },
    // Tidemaw, the Sea boss. Its circles too are as wide as they are high
    geyser_hit(e) { spout(e, e.R, e.R * 1.9); },
    column_hit(e) { spout(e, e.R, e.R * 3); spout({ ...e, s: e.s + 9 }, e.R * 0.6, e.R * 2); },
    jet(e) { tail('water', e.x, e.y, 0, e.a, e.r, 85, 0.42, { seed: e.s, P: [0.9, 0.7, 0.6, 0], wrap: [1.6, 3, 5, 14], top: 0.3 }); }, // a piece of its stream
    jet_hit(e) { crown('water', e.x, e.y, e.r * 1.25, e.r * 1.1, 0.42, { seed: e.s }); light('water', e.x, e.y, e.r * 4, 0.5); }, // the splash at its front
    wave(e) { add(WAVE, 'water', e.x, e.y, { size: [e.r * 0.9, e.wide * 0.6, 34], turn: e.a, wrap: [3, 1.2, 0, 1.6], cut: -0.1, top: 0.45, seed: e.s }); }, // one crest of the closing wave
    // Gravewing, the Air boss. Its circles too are as wide as they are high
    fist_hit(e) {
      const R = e.R, wide = R * out(Math.min(1, e.k * 2.2));
      ring('grave', e.x, e.y, 0, 0.7, melt(e.k, 0.4), { size: [wide, wide / TILT, 1], seed: e.s, wrap: [2, 1.5, 1, 1] });
      crown('stone', e.x, e.y, R * 0.7, R * 0.6 * Math.sin(Math.min(1, e.k * 1.3) * Math.PI * 0.85), melt(e.k, 0.4), { seed: e.s }); chunks('stone', e.x, e.y, 8, R, 11, e.k, e.s); light('grave', e.x, e.y, R * 2, 0.6 * (1 - e.k));
    },
    graveburst(e) { // its breath running out over the ground; r = how far it has come
      const R = e.r, size = [R, R / TILT, 1];
      ring('grave', e.x, e.y, 0, 0.5, 0.5 + 0.2 * e.k, { size, seed: e.s, wrap: [2, 1.5, 1, 2] });
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + 0.3; tube('grave', e.x + Math.cos(a) * R * 0.88, e.y + Math.sin(a) * R * 0.88, 15, 5, 34 + (i % 3) * 12, 0.36, { seed: i, wrap: [1.2, 2.5, 3, 7], top: 0.3 }); }
      light('grave', e.x, e.y, R * 1.8, 0.6);
    },
    rockfall_hit(e) { const R = e.R, wide = R * out(Math.min(1, e.k * 2)); ring('stone', e.x, e.y, 0, 0.75, melt(e.k, 0.3), { size: [wide, wide / TILT, 1], seed: e.s, wrap: [2, 1.5, 1, 1] }); chunks('stone', e.x, e.y, 7, R, 11, e.k, e.s); light('grave', e.x, e.y, R * 1.8, 0.4 * (1 - e.k)); },
    darksun_hit(e) {
      const R = e.R, wide = R * (0.3 + 0.7 * out(Math.min(1, e.k * 2)));
      boom('grave', e.x, e.y, R * 0.6, e.k, e.s); ring('grave', e.x, e.y, 0, 0.8, melt(e.k, 0.35), { size: [wide, wide / TILT, 1], seed: e.s + 8, wrap: [2, 1.5, 1, 2] }); light('grave', e.x, e.y, R * 1.8, 0.35 * (1 - e.k));
    },
    crash_hit(e) {
      const R = e.R, wide = R * (0.35 + 0.65 * out(Math.min(1, e.k * 2)));
      boom('stone', e.x, e.y, R * 0.7, e.k, e.s); ring('grave', e.x, e.y, 0, 0.8, melt(e.k, 0.35), { size: [wide, wide / TILT, 1], seed: e.s + 8, wrap: [2, 1.5, 1, 2] }); chunks('stone', e.x, e.y, 12, R, 15, e.k, e.s); light('grave', e.x, e.y, R * 2.2, 0.6 * (1 - e.k));
    },
    frozen(e) { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.5; spike('ice', e.x + Math.cos(a) * e.R, e.y + Math.sin(a) * e.R * TILT, e.R * 0.32, e.R * (0.9 + (i % 3) * 0.35), { P: [0.5, 0, 0, 0], turn: a, seed: i, back: Math.sin(a) < 0 }); } },
  };

  // ---------- Each picture: collect the shapes, then draw the far halves, then (after the characters) the near halves ----------
  const seen = (o, cam, r) => Math.abs(o.x - cam.x) < cam.w / 2 + r && Math.abs(o.y - cam.y) < cam.h / 2 + r;
  function collect(world, cam) { // false = no 3D here, use the sprites
    if (!gl) return false;
    parts = []; lights = []; now = world.time;
    for (const z of world.zones) if (LOOKS[z.fx]) { const t = (z.max || z.life) - z.life; LOOKS[z.fx]({ x: z.x, y: z.y, t, R: z.r, g: 0.15 + 0.85 * out(Math.min(1, t / 0.35)), end: 0.7 * Math.max(0, 1 - z.life / 0.45), s: 0 }); }
    for (const p of world.shots) if (LOOKS[p.style.fx] && seen(p, cam, 120)) LOOKS[p.style.fx]({ x: p.x, y: p.y, a: Math.atan2(p.vy, p.vx), t: p.max - p.life, k: 1 - p.life / p.max, s: seedOf(p) });
    for (const f of world.effects) { const id = f.hit ? f.fx + '_hit' : f.fx; if (!LOOKS[id] || !seen(f, cam, f.size + 200)) continue; const t = f.max - f.life; LOOKS[id]({ x: f.x + (f.vx || 0) * t, y: f.y + (f.vy || 0) * t, a: f.ang || 0, t, k: Math.min(1, t / f.max), R: f.size / 2, s: seedOf(f) }); }
    for (const p of world.puffs || []) if (seen(p, cam, 120)) LOOKS[p.look || 'breath']({ ...p, x: p.x + p.dx, y: p.y + p.dy }); // Cindermane's fire, from its mouth; Tidemaw's water
    for (const e of world.enemies) if (e.icy && seen(e, cam, 60)) LOOKS.frozen({ x: e.x, y: e.y + e.r * 0.6, R: e.r + 4 });
    if (world.calm) for (const l of lights) l.a *= 0.4; // the K switch: softer light
    return true;
  }
  function one(p, half, shade) {
    const i = p.ink;
    gl.uniform1i(U.shape, p.shape); gl.uniform4fv(U.P, p.P); gl.uniform3f(U.at, p.x - one.cam.x, p.y - one.cam.y, p.z); gl.uniform3fv(U.size, p.size);
    gl.uniform1f(U.turn, p.turn); gl.uniform1f(U.seed, p.seed); gl.uniform1f(U.tumble, p.tumble); gl.uniform1i(U.lying, p.lying ? 1 : 0); gl.uniform1i(U.shade, shade ? 1 : 0); gl.uniform1i(U.solid, p.solid ? 1 : 0);
    gl.uniform3fv(U.main_, i.main); gl.uniform3fv(U.core, i.core); gl.uniform3fv(U.dark, i.dark); gl.uniform4fv(U.wrap, p.wrap);
    gl.uniform1f(U.cut, p.cut); gl.uniform1f(U.top, p.top); gl.uniform1f(U.base, p.base); gl.uniform1f(U.half_, half);
    const m = p.solid ? rough : smooth; gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, m.from);
  }
  function paint(ctx, layer, cam) { // layer: 'back' (floor, shadows, far halves) or 'front'
    if (!gl || !parts.length) { last = 0; return; }
    if (layer === 'front') { // pictures coming slower than 40 a second for a while: draw the 3D less sharp
      const at = performance.now(), gap = at - last; if (last && gap < 250) slow += (gap - slow) * 0.03; last = at;
      if (slow > 25 && res > 0.35) { res *= 0.75; slow = 16; }
    }
    const W = Math.round(ctx.canvas.width * res), H = Math.round(ctx.canvas.height * res);
    if (sheet.width !== W || sheet.height !== H) { sheet.width = W; sheet.height = H; for (const c of soft) { c.width = Math.ceil(W / c.k); c.height = Math.ceil(H / c.k); } }
    gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(U.view, cam.w, cam.h); gl.uniform1f(U.t, now); one.cam = cam;
    if (layer === 'back') {
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); for (const p of parts) if (!p.flat && !p.noShade) one(p, 0, true); gl.enable(gl.DEPTH_TEST); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      for (const p of parts) if (p.flat) one(p, 0, false); else if (p.back) one(p, 0, false); else if (!p.lying && !p.solid && p.back === undefined) one(p, -1, false);
    } else for (const p of parts) if (!p.flat && !p.back && !p.far) one(p, p.lying || p.solid ? 0 : 1, false);
    const x = cam.x - cam.w / 2, y = cam.y - cam.h / 2;
    ctx.save(); ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = true; ctx.drawImage(sheet, x, y, cam.w, cam.h);
    let from = sheet; ctx.globalCompositeOperation = 'lighter'; // glow: a small blurry copy laid on top
    if (layer === 'front') for (const c of soft) { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.imageSmoothingEnabled = true; g.drawImage(from, 0, 0, c.width, c.height); ctx.globalAlpha = 0.3; ctx.drawImage(c, x, y, cam.w, cam.h); from = c; }
    ctx.restore();
  }
  start();
  return { collect, paint, get lights() { return lights; }, get on() { return !!gl; }, get count() { return parts.length; }, get res() { return res; }, LOOKS };
})();
