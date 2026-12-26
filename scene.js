// v2 — scroll-driven 3D journey.
// Scroll position becomes a single value `u` (0 → 1). The camera flies through five zones:
//   hero blob → twisting tunnel → spiral of project screenshots → 4D tesseract → impossible triangle.
import * as THREE from './vendor/three.module.min.js';

const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = document.getElementById('gl');

const hasWebGL2 = () => {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch (_) { return false; }
};

if (reduce || !canvas || !hasWebGL2()) {
  root.classList.add('no-gl');
} else {
  try { init(); } catch (err) {
    console.warn('3D scene disabled:', err);
    root.classList.remove('gl');
    root.classList.add('no-gl');
  }
}

function init() {
  root.classList.add('gl');

  /* ---------------- helpers ---------------- */
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

  const PAL = {
    pink: 0xFF3D7F, blue: 0x2B59FF, yellow: 0xFFE14D, lime: 0xD8FF3D,
    orange: 0xFF6A1F, mint: 0x2EE6A6, red: 0xFF2E3B, cream: 0xFFF3DF, ink: 0x120E17,
  };
  const POP = [PAL.pink, PAL.yellow, PAL.blue, PAL.mint, PAL.orange, PAL.lime];

  let mobile = matchMedia('(max-width: 760px)').matches;
  // "stacked" = a tall or narrow window: 3D sits above the text instead of beside it
  let stacked = innerWidth / innerHeight < 1.15;
  root.classList.toggle('gl-stack', stacked);
  // the free space to the right of a project card, as fractions of the viewport (set in computeAnchors)
  const side = { cx: 0.72, w: 0.5 };

  /* ---------------- renderer / scene / camera ---------------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.5 : 1.75));
  renderer.setSize(innerWidth, innerHeight, false);

  const scene = new THREE.Scene();
  const bg = new THREE.Color(PAL.cream);
  scene.background = bg;
  scene.fog = new THREE.Fog(PAL.cream, 14, 70);

  const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 500);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x2a2233, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(6, 10, 8);
  scene.add(sun);

  const loader = new THREE.TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const tex = (url) => {
    const t = loader.load(url);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAniso;
    return t;
  };

  /* =========================================================
     ZONE 1 — iridescent noise blob with orbiting app icons
     ========================================================= */
  const NOISE = /* glsl */`
    vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
    vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
    vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
    vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
    float snoise(vec3 v){
      const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
      vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
      vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
      vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
      i=mod289(i);
      vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
      float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
      vec4 j=p-49.0*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
      vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
      vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
      vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
      vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
      vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
      vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
      p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
      vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
      return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
    }`;

  const blobMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uAmp: { value: 1 },
      uMouse: { value: new THREE.Vector2() },
      uCols: { value: [PAL.pink, PAL.orange, PAL.yellow, PAL.mint, PAL.blue].map((c) => new THREE.Color(c)) },
    },
    vertexShader: /* glsl */`
      uniform float uTime; uniform float uAmp; uniform vec2 uMouse;
      varying vec3 vN; varying vec3 vV; varying float vD;
      ${NOISE}
      float field(vec3 p){
        return snoise(p*0.9 + vec3(uTime*0.22, uMouse.x*0.6, uMouse.y*0.6))*0.42
             + snoise(p*2.3 - uTime*0.35)*0.12;
      }
      void main(){
        float d = field(position) * uAmp;
        vec3 p = position + normal * d;
        // finite-difference normal so the lighting follows the wobble
        vec3 t = normalize(cross(normal, vec3(0.0,1.0,0.001)));
        vec3 b = normalize(cross(normal, t));
        float e = 0.02;
        vec3 pt = position + t*e; pt += normalize(pt) * field(pt) * uAmp;
        vec3 pb = position + b*e; pb += normalize(pb) * field(pb) * uAmp;
        vec3 n = normalize(cross(pt - p, pb - p));
        if (dot(n, normal) < 0.0) n = -n;
        vD = d;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vN = normalize(normalMatrix * n);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform vec3 uCols[5];
      varying vec3 vN; varying vec3 vV; varying float vD;
      vec3 pal(float t){
        t = fract(t) * 5.0;
        int i = int(floor(t)); float f = smoothstep(0.0, 1.0, fract(t));
        return mix(uCols[i], uCols[(i + 1) % 5], f);
      }
      void main(){
        vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
        float fres = pow(1.0 - abs(dot(n, vV)), 2.0);
        vec3 col = pal(vD * 1.6 + fres * 0.9 + uTime * 0.04 + n.y * 0.25);
        vec3 L = normalize(vec3(0.4, 0.8, 0.6));
        float spec = pow(max(dot(reflect(-L, n), vV), 0.0), 28.0);
        float diff = 0.65 + 0.35 * max(dot(n, L), 0.0);
        col = col * diff + vec3(1.0) * spec * 0.7;
        // ink rim: the same thick outline as the rest of the site
        col = mix(col, vec3(0.07, 0.055, 0.09), smoothstep(0.78, 0.9, fres));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });

  const blobGroup = new THREE.Group();
  scene.add(blobGroup);
  const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(1.7, mobile ? 48 : 96), blobMat);
  blobGroup.add(blob);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(2.7, 0.06, 12, 160),
    new THREE.MeshBasicMaterial({ color: PAL.ink }),
  );
  ring.rotation.x = 1.2;
  blobGroup.add(ring);

  const iconUrls = ['img/chronos-icon.webp', 'img/kiljoy-logo.webp?v=2', 'img/ytmujik-icon.webp', 'img/sist-erp-logo.webp'];
  const iconCubes = iconUrls.map((url, i) => {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.72, 0.72),
      new THREE.MeshStandardMaterial({ map: tex(url), roughness: 0.35, metalness: 0.05 }),
    );
    m.userData = { r: 2.7 + (i % 2) * 0.5, speed: 0.45 + i * 0.12, phase: (i / iconUrls.length) * Math.PI * 2, tilt: 0.5 - i * 0.28 };
    blobGroup.add(m);
    return m;
  });

  /* =========================================================
     ZONE 2 — twisting tunnel of round and square rings
     ========================================================= */
  const TUN_START = -8, TUN_STEP = 1.45, TUN_N = mobile ? 40 : 52;
  const tunnelCenter = (z) => {
    const k = clamp((-3 - z) / 10);
    return V(Math.sin((z + 3) * 0.08) * 2.4 * k, Math.cos((z + 3) * 0.055) * 1.8 * k - 1.8 * k, z);
  };
  const roundGeo = new THREE.TorusGeometry(3.0, 0.09, 10, 80);
  const squareGeo = new THREE.TorusGeometry(3.5, 0.14, 6, 4);
  const tunnel = new THREE.Group();
  scene.add(tunnel);
  const rings = [];
  for (let i = 0; i < TUN_N; i++) {
    const z = TUN_START - i * TUN_STEP;
    const m = new THREE.Mesh(i % 2 ? squareGeo : roundGeo, new THREE.MeshBasicMaterial({ color: POP[i % POP.length] }));
    m.position.copy(tunnelCenter(z));
    m.userData = { base: i * 0.22, dir: i % 2 ? 1 : -1, i };
    tunnel.add(m);
    rings.push(m);
  }

  /* ---------------- confetti cubes everywhere ---------------- */
  const STAR_N = mobile ? 260 : 520;
  const stars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), new THREE.MeshBasicMaterial(), STAR_N);
  {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
    for (let i = 0; i < STAR_N; i++) {
      let x = (Math.random() - 0.5) * 60, y = (Math.random() - 0.5) * 40;
      const z = 18 - Math.random() * 260;
      if (z < -5 && z > -85 && Math.abs(x) < 5 && Math.abs(y) < 5) { x += Math.sign(x || 1) * 6; y += Math.sign(y || 1) * 4; }
      e.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      q.setFromEuler(e);
      const s = 0.6 + Math.random() * 1.6;
      m.compose(V(x, y, z), q, V(s, s, s));
      stars.setMatrixAt(i, m);
      stars.setColorAt(i, c.set(POP[i % POP.length]));
    }
  }
  scene.add(stars);

  /* =========================================================
     ZONE 3 — spiral staircase of project screenshots
     ========================================================= */
  const HX = { z0: -92, dz: -9, r: 7, dth: -Math.PI * 0.4 };
  const helixPoint = (c, rad = HX.r, dzOff = 0) => {
    const th = c * HX.dth;
    return V(Math.cos(th) * rad, Math.sin(th) * rad, HX.z0 + c * HX.dz + dzOff);
  };

  const ytCanvas = document.createElement('canvas');
  ytCanvas.width = 1280; ytCanvas.height = 800;
  const ytTex = new THREE.CanvasTexture(ytCanvas);
  ytTex.colorSpace = THREE.SRGBColorSpace;
  const drawYT = (icon) => {
    const g = ytCanvas.getContext('2d');
    g.fillStyle = '#2EE6A6'; g.fillRect(0, 0, 1280, 800);
    g.fillStyle = '#120E17';
    g.beginPath(); g.roundRect(140, 110, 1000, 580, 48); g.fill();
    if (icon) g.drawImage(icon, 200, 170, 220, 220);
    g.fillStyle = '#FFF3DF';
    g.font = '800 96px "Bricolage Grotesque", system-ui, sans-serif';
    g.fillText('YT-MUJIK', 460, 260);
    g.font = '500 34px "JetBrains Mono", monospace';
    g.fillText('ad-free · tray playback · 50–80 MB', 464, 330);
    const cols = ['#2EE6A6', '#FFE14D', '#FF3D7F'];
    for (let i = 0; i < 24; i++) {
      const h = 60 + Math.abs(Math.sin(i * 1.7)) * 190;
      g.fillStyle = cols[i % 3];
      g.fillRect(200 + i * 38, 640 - h, 26, h);
    }
    ytTex.needsUpdate = true;
  };
  drawYT(null);
  const ytImg = new Image();
  ytImg.onload = () => (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => drawYT(ytImg));
  ytImg.src = 'img/ytmujik-icon.webp';

  // Dot Standby: a live dot-matrix clock drawn on a canvas, redrawn each minute
  const DOTF = window.DOT_FONT;
  const dotCanvas = document.createElement('canvas');
  dotCanvas.width = 1280; dotCanvas.height = 800;
  const dotTex = new THREE.CanvasTexture(dotCanvas);
  dotTex.colorSpace = THREE.SRGBColorSpace;
  let dotShown = '';
  const drawDot = () => {
    const d = new Date();
    const str = String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0');
    if (str === dotShown) return;
    dotShown = str;
    const g = dotCanvas.getContext('2d');
    g.fillStyle = '#FFF3DF'; g.fillRect(0, 0, 1280, 800);
    g.fillStyle = '#FF2E3B'; g.beginPath(); g.roundRect(120, 96, 1060, 520, 80); g.fill();
    g.fillStyle = '#120E17'; g.beginPath(); g.roundRect(96, 72, 1060, 520, 80); g.fill();
    g.fillStyle = '#0B090E'; g.beginPath(); g.roundRect(126, 102, 1000, 460, 60); g.fill();
    const R = 13, S = 36, gw = 5 * S, gap = 54;
    const total = 4 * gw + 3 * gap + 30;
    let x0 = 626 - total / 2;
    const y0 = 160;
    for (let k = 0; k < 4; k++) {
      if (k === 2) {
        g.fillStyle = '#FF2E3B';
        g.beginPath(); g.arc(x0 - gap / 2 + 15, y0 + 2 * S, R, 0, 7); g.fill();
        g.beginPath(); g.arc(x0 - gap / 2 + 15, y0 + 4 * S, R, 0, 7); g.fill();
        x0 += 30;
      }
      const rows = DOTF ? DOTF[str[k]] : ['11111', '10001', '10001', '10001', '10001', '10001', '11111'];
      for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) {
        const on = rows[r][c] === '1';
        g.fillStyle = on ? '#FF2E3B' : 'rgba(255,243,223,0.09)';
        g.beginPath(); g.arc(x0 + c * S + S / 2, y0 + r * S + S / 2, on ? R : R * 0.55, 0, 7); g.fill();
      }
      x0 += gw + gap;
    }
    g.fillStyle = 'rgba(255,243,223,0.75)';
    g.font = '500 34px "JetBrains Mono", monospace';
    g.textAlign = 'center';
    g.fillText(new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short' }).format(d), 626, 500);
    g.textAlign = 'left';
    const tiles = ['#2B59FF', '#FF3D7F', '#FFE14D', '#2EE6A6', '#FF6A1F', '#D8FF3D', '#FF2E3B', '#120E17'];
    tiles.forEach((col, i) => {
      g.fillStyle = '#120E17'; g.beginPath(); g.roundRect(150 + i * 126 + 6, 650 + 6, 104, 104, 22); g.fill();
      g.fillStyle = col; g.beginPath(); g.roundRect(150 + i * 126, 650, 104, 104, 22); g.fill();
      g.strokeStyle = '#120E17'; g.lineWidth = 4; g.stroke();
    });
    dotTex.needsUpdate = true;
  };
  drawDot();
  if (document.fonts) document.fonts.ready.then(() => { dotShown = ''; drawDot(); });
  setInterval(drawDot, 1000);

  // Robot Brain Lab: a real recording, playing on its panel. Loaded only when you get close to it.
  const labPoster = tex('img/brain-lab-flag.webp');
  const labVideo = document.createElement('video');
  Object.assign(labVideo, { muted: true, loop: true, playsInline: true, preload: 'none', src: 'img/brain-lab-flag.mp4' });
  const labTex = new THREE.VideoTexture(labVideo);
  labTex.colorSpace = THREE.SRGBColorSpace;

  const panelsData = [
    { map: tex('img/chronos-commands.webp'), ar: 1236 / 846, color: PAL.blue },
    { map: tex('img/kiljoy-dashboard.webp'), ar: 1240 / 800, color: PAL.lime },
    { map: tex('img/sist-attendance.webp'), ar: 1400 / 875, color: PAL.pink },
    { map: tex('img/satquery-live.webp'), ar: 1400 / 875, color: PAL.orange },
    { map: tex('img/techblitz-live.webp'), ar: 1400 / 875, color: PAL.red },
    { map: ytTex, ar: 1280 / 800, color: PAL.mint },
    { map: dotTex, ar: 1280 / 800, color: PAL.red },
    { map: labPoster, ar: 960 / 600, color: PAL.yellow },
  ];
  const PSTEP = 0.36 / (panelsData.length - 1);   // scroll per panel; the last arrives at u = 0.66, before the lab at 0.70
  const helix = new THREE.Group();
  scene.add(helix);
  const panels = panelsData.map((d, k) => {
    const W = 7.2, H = W / d.ar;
    const outer = new THREE.Group();
    outer.position.copy(helixPoint(k));
    outer.up.set(0, 0, 1);
    outer.lookAt(V(0, 0, outer.position.z));
    const inner = new THREE.Group();
    outer.add(inner);
    const add = (w, h, color, x, y, z, map) => {
      const mat = map ? new THREE.MeshBasicMaterial({ map, toneMapped: false }) : new THREE.MeshBasicMaterial({ color });
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      p.position.set(x, y, z);
      inner.add(p);
      return p;
    };
    add(W + 0.9, H + 0.9, PAL.cream, 0.3, -0.3, -0.12);
    add(W + 0.9, H + 0.9, PAL.ink, 0, 0, -0.08);
    add(W + 0.5, H + 0.5, d.color, 0, 0, -0.04);
    const screen = add(W, H, 0, 0, 0, 0, d.map);
    helix.add(outer);
    return { outer, inner, k, screen };
  });

  class HelixCurve extends THREE.Curve {
    constructor(rad, off) { super(); this.rad = rad; this.off = off; }
    getPoint(t, target = new THREE.Vector3()) {
      const c = -1.5 + t * (panelsData.length + 2.5);
      return target.copy(helixPoint(c, this.rad, this.off));
    }
  }
  [[HX.r + 2.2, -2.6, PAL.pink], [HX.r + 2.2, 2.6, PAL.yellow], [HX.r + 3.4, 0, PAL.mint]].forEach(([rad, off, color], i) => {
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(new HelixCurve(rad, off), mobile ? 260 : 420, i === 2 ? 0.05 : 0.11, 8, false),
      new THREE.MeshBasicMaterial({ color }),
    );
    helix.add(tube);
  });

  /* =========================================================
     ZONE 4 — a 4D tesseract, rotated by your scroll
     ========================================================= */
  const T_CENTER = V(0, 0, -177);
  const verts4 = [];
  for (let i = 0; i < 16; i++) verts4.push([(i & 1) ? 1 : -1, (i & 2) ? 1 : -1, (i & 4) ? 1 : -1, (i & 8) ? 1 : -1]);
  const edges4 = [];
  for (let a = 0; a < 16; a++) for (let b = a + 1; b < 16; b++) {
    const diff = a ^ b;
    if ((diff & (diff - 1)) === 0) edges4.push([a, b]);
  }
  const tess = new THREE.Group();
  tess.position.copy(T_CENTER);
  scene.add(tess);
  const edgeMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.07, 0.07, 1, 10, 1),
    new THREE.MeshStandardMaterial({ color: PAL.ink, roughness: 0.4 }),
    edges4.length,
  );
  const nodeMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.2, 20, 14),
    new THREE.MeshStandardMaterial({ color: PAL.pink, roughness: 0.3 }),
    16,
  );
  tess.add(edgeMesh, nodeMesh);
  const labCubes = [];
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.6, 0.6),
      new THREE.MeshStandardMaterial({ color: POP[i % POP.length], roughness: 0.35 }),
    );
    m.userData = { a: (i / 10) * Math.PI * 2, r: 5.4 + (i % 3) * 0.6, y: ((i % 5) - 2) * 0.8 };
    tess.add(m);
    labCubes.push(m);
  }
  const p3 = Array.from({ length: 16 }, () => V());
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), UP = V(0, 1, 0);
  const updateTesseract = (angle) => {
    const ca = Math.cos(angle), sa = Math.sin(angle);
    const cb = Math.cos(angle * 0.7), sb = Math.sin(angle * 0.7);
    const cc = Math.cos(angle * 0.37), sc = Math.sin(angle * 0.37);
    for (let i = 0; i < 16; i++) {
      let [x, y, z, w] = verts4[i];
      [x, w] = [x * ca - w * sa, x * sa + w * ca]; // XW plane
      [y, z] = [y * cb - z * sb, y * sb + z * cb]; // YZ plane
      [x, y] = [x * cc - y * sc, x * sc + y * cc]; // XY plane
      const k = 2.4 / (2.6 - w);                   // 4D → 3D perspective
      p3[i].set(x * k, y * k, z * k);
    }
    edges4.forEach(([a, b], idx) => {
      const A = p3[a], B = p3[b];
      const mid = A.clone().add(B).multiplyScalar(0.5);
      const dir = B.clone().sub(A);
      const len = dir.length();
      tmpQ.setFromUnitVectors(UP, dir.normalize());
      tmpM.compose(mid, tmpQ, V(1, len, 1));
      edgeMesh.setMatrixAt(idx, tmpM);
    });
    for (let i = 0; i < 16; i++) {
      tmpM.compose(p3[i], tmpQ.identity(), V(1, 1, 1));
      nodeMesh.setMatrixAt(i, tmpM);
    }
    edgeMesh.instanceMatrix.needsUpdate = true;
    nodeMesh.instanceMatrix.needsUpdate = true;
  };

  /* =========================================================
     ZONE 5 — impossible (Penrose) triangle
     Three straight bars. From one exact viewing direction the
     open end lines up with the start, so it looks closed.
     ========================================================= */
  const P_CENTER = V(0, 0, -221);
  const L = 4, TH = 1;
  const penMat = new THREE.ShaderMaterial({
    uniforms: { uA: { value: new THREE.Color(PAL.yellow) }, uB: { value: new THREE.Color(PAL.blue) }, uC: { value: new THREE.Color(PAL.cream) } },
    vertexShader: /* glsl */`varying vec3 vN; void main(){ vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */`
      uniform vec3 uA; uniform vec3 uB; uniform vec3 uC; varying vec3 vN;
      void main(){ vec3 n = abs(normalize(vN)); vec3 c = uA*n.x + uB*n.y + uC*n.z; gl_FragColor = vec4(c,1.0);
      #include <colorspace_fragment>
      }`,
  });
  const pen = new THREE.Group();
  pen.position.copy(P_CENTER);
  scene.add(pen);
  const penInner = new THREE.Group();
  penInner.position.set(-L * 0.5, -L * 0.5, -L * 0.5);
  pen.add(penInner);
  // bar A along +x, bar B along +y, bar C along +z (ending where it visually meets bar A's start)
  const bars = [
    { size: [L + TH, TH, TH], pos: [L / 2, 0, 0], out: V(0, -1, -1) },
    { size: [TH, L + TH, TH], pos: [L, L / 2, 0], out: V(1, 0, -1) },
    { size: [TH, TH, L], pos: [L, L, L / 2 + TH / 2], out: V(1, 1, 0) },
  ].map((b) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...b.size), penMat);
    m.position.set(...b.pos);
    m.userData = { home: m.position.clone(), out: b.out.normalize() };
    penInner.add(m);
    return m;
  });
  const MAGIC = V(1, 1, 1).normalize(); // the one direction where the illusion works

  /* =========================================================
     Scroll → u  (anchored to the page's own sections)
     ========================================================= */
  const $ = (s) => document.querySelector(s);
  const els = {
    dive: $('#dive'), work: $('#work'), lab: $('#lab'), stack: $('#stack'), closing: $('#contact'),
    projs: Array.from(document.querySelectorAll('.proj')), diveWord: $('.dive__word'),
  };
  let anchors = [[0, 0], [1, 1]];
  const docTop = (el) => el.getBoundingClientRect().top + scrollY;
  const computeAnchors = () => {
    const vh = innerHeight;
    const box = document.querySelector('.proj__box');
    if (box) {
      const r = box.getBoundingClientRect();
      const gut = parseFloat(getComputedStyle(box.closest('.wrap')).paddingRight) || 24;
      const left = r.right + 40, right = innerWidth - gut;
      side.w = Math.max(0.2, (right - left) / innerWidth);
      side.cx = (left + right) / 2 / innerWidth;
    }
    const max = Math.max(1, root.scrollHeight - vh);
    const A = [[0, 0], [docTop(els.dive), 0.10]];
    if (els.projs[0]) A.push([docTop(els.projs[0]) - vh * 0.35, 0.26]);
    els.projs.forEach((p, k) => A.push([docTop(p) + p.offsetHeight / 2 - vh / 2, 0.30 + PSTEP * k]));
    A.push([docTop(els.lab) - vh * 0.5, 0.70]);
    A.push([docTop(els.stack) - vh * 0.5, 0.81]);
    A.push([docTop(els.closing) - vh, 0.92]);
    A.push([max, 1]);
    for (let i = 1; i < A.length; i++) if (A[i][0] <= A[i - 1][0]) A[i][0] = A[i - 1][0] + 1;
    anchors = A;
  };
  const uFromScroll = (y) => {
    if (y <= anchors[0][0]) return anchors[0][1];
    for (let i = 1; i < anchors.length; i++) {
      const [y1, u1] = anchors[i];
      if (y <= y1) {
        const [y0, u0] = anchors[i - 1];
        return lerp(u0, u1, (y - y0) / (y1 - y0));
      }
    }
    return 1;
  };

  /* =========================================================
     Camera poses per zone
     ========================================================= */
  const look = (pos, target, up = UP, roll = 0) => {
    const m = new THREE.Matrix4().lookAt(pos, target, up);
    const q = new THREE.Quaternion().setFromRotationMatrix(m);
    if (roll) q.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), roll));
    return q;
  };
  const pose = (p, q, fov = 50, ox = 0, oy = 0) => ({ p, q, fov, ox, oy });

  const heroBlobHome = () => (stacked ? V(0.6, 2.3, -1) : V(3.7, 0.15, 0));

  const poseHero = (s) => {
    const e = easeInOut(s);
    const p = V(0, 0, lerp(9.5, -3, e));
    const t = V(0, 0, lerp(0, -20, e));
    return pose(p, look(p, t, UP, e * 0.6), lerp(50, 62, e));
  };
  const poseTunnel = (s) => {
    const e = easeInOut(s);
    const z = lerp(-3, -84, s);
    const p = tunnelCenter(z);
    const t = tunnelCenter(z - 8);
    const roll = 0.6 + e * Math.PI * 2;                // a full barrel roll
    return pose(p, look(p, t, UP, roll), 58 + Math.sin(Math.PI * s) * 30);
  };
  const poseHelix = (c) => {
    const th = c * HX.dth;
    const z = HX.z0 + c * HX.dz;
    const back = stacked ? 4.2 : 2.6;
    const p = V(-Math.cos(th) * back, -Math.sin(th) * back, z + 0.4);
    const t = V(Math.cos(th) * HX.r, Math.sin(th) * HX.r, z);
    // pick the field of view so the whole framed screenshot (about 8.1 x 5.5 units) fits its slot
    const D = HX.r + back, aspect = innerWidth / innerHeight, deg = 360 / Math.PI;
    if (stacked) {
      // top ~40% of the screen, ~90% of its width
      const tn = Math.max(5.5 / (0.4 * 2 * D), 8.1 / (0.9 * 2 * D * aspect));
      return pose(p, look(p, t, V(0, 0, 1)), Math.atan(tn) * deg, 0, 0.2);
    }
    // beside the card: fit the free space on the right, centred in it
    const tn = Math.max(5.5 / (0.8 * 2 * D), 8.1 / (0.92 * side.w * 2 * D * aspect), Math.tan(25 / deg));
    return pose(p, look(p, t, V(0, 0, 1)), Math.atan(tn) * deg, -(side.cx - 0.5), 0);
  };
  const poseLab = (s) => {
    const phi = -0.7 + s * 2.6;
    const p = T_CENTER.clone().add(V(Math.sin(phi) * 11, 1.2 + Math.sin(s * Math.PI) * 2.5, Math.cos(phi) * 11));
    return pose(p, look(p, T_CENTER), 50, mobile ? 0 : -0.22, mobile ? 0.12 : 0);
  };
  const posePenrose = (s) => {
    const e = easeOut(clamp(s * 1.12));
    const away = (1 - e) * 1.25;                        // swing off the magic angle…
    const dir = MAGIC.clone().applyAxisAngle(UP, away).applyAxisAngle(V(1, 0, 0), (1 - e) * -0.35);
    const p = P_CENTER.clone().add(dir.multiplyScalar(mobile ? lerp(120, 92, e) : lerp(70, 48, e)));
    return pose(p, look(p, P_CENTER), 16, mobile ? 0 : -0.24, mobile ? 0.2 : 0);
  };

  const SEG = [
    { a: 0.0, b: 0.10, f: (u) => poseHero(clamp(u / 0.10)) },
    { a: 0.10, b: 0.255, f: (u) => poseTunnel(clamp((u - 0.10) / 0.155)) },
    { a: 0.255, b: 0.70, f: (u) => poseHelix((u - 0.30) / PSTEP) },
    { a: 0.70, b: 0.92, f: (u) => poseLab(clamp((u - 0.70) / 0.22)) },
    { a: 0.92, b: 1.0, f: (u) => posePenrose(clamp((u - 0.92) / 0.08)) },
  ];
  const BLEND = 0.018;
  const cameraPose = (u) => {
    let i = SEG.findIndex((s) => u < s.b);
    if (i < 0) i = SEG.length - 1;
    const cur = SEG[i].f(u);
    // blend into the neighbouring zone near each boundary: a fast whip between scenes
    const near = (b, A, B) => {
      const k = smooth(clamp((u - (b - BLEND)) / (2 * BLEND)));
      const pa = A.f(Math.min(u, b)), pb = B.f(Math.max(u, b));
      return pose(pa.p.lerp(pb.p, k), pa.q.slerp(pb.q, k), lerp(pa.fov, pb.fov, k), lerp(pa.ox, pb.ox, k), lerp(pa.oy, pb.oy, k));
    };
    if (i < SEG.length - 1 && u > SEG[i].b - BLEND) return near(SEG[i].b, SEG[i], SEG[i + 1]);
    if (i > 0 && u < SEG[i].a + BLEND) return near(SEG[i].a, SEG[i - 1], SEG[i]);
    return cur;
  };

  /* ---------------- background + fog keyframes ---------------- */
  const BGK = [
    [0, PAL.cream, 14, 70], [0.06, PAL.cream, 14, 70], [0.11, PAL.ink, 6, 46],
    [0.25, PAL.ink, 6, 46], [0.29, PAL.ink, 9, 34], [0.68, PAL.ink, 9, 34],
    [0.72, PAL.yellow, 14, 60], [0.80, PAL.yellow, 14, 60], [0.83, PAL.blue, 14, 60],
    [0.93, PAL.blue, 14, 60], [0.965, PAL.pink, 80, 160], [1, PAL.pink, 80, 160],
  ].map(([u, c, n, f]) => [u, new THREE.Color(c), n, f]);
  const applyBg = (u) => {
    let i = 1;
    while (i < BGK.length - 1 && u > BGK[i][0]) i++;
    const [u0, c0, n0, f0] = BGK[i - 1], [u1, c1, n1, f1] = BGK[i];
    const k = smooth(clamp((u - u0) / (u1 - u0)));
    bg.copy(c0).lerp(c1, k);
    scene.fog.color.copy(bg);
    scene.fog.near = lerp(n0, n1, k);
    scene.fog.far = lerp(f0, f1, k);
  };

  /* ---------------- input ---------------- */
  const mouse = new THREE.Vector2(), mouseS = new THREE.Vector2();
  addEventListener('pointermove', (e) => {
    mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  }, { passive: true });

  const resize = () => {
    mobile = matchMedia('(max-width: 760px)').matches;
    stacked = innerWidth / innerHeight < 1.15;
    root.classList.toggle('gl-stack', stacked);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.5 : 1.75));
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    computeAnchors();
  };
  addEventListener('resize', resize);
  new ResizeObserver(() => computeAnchors()).observe(document.body);
  computeAnchors();

  /* ---------------- loop ---------------- */
  let uS = uFromScroll(scrollY);
  let time = 0, last = performance.now();
  const ox = { v: 0 }, oy = { v: 0 };

  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    const dtReal = Math.min(0.5, Math.max(0, now - last) / 1000);   // so the camera keeps up when frames are slow
    last = now;
    const calm = root.classList.contains('calm');
    if (!calm) time += dt;

    // camera follows scroll with a little inertia, so the flight feels smooth
    const uT = uFromScroll(scrollY);
    uS += (uT - uS) * (1 - Math.pow(0.0008, dtReal));
    const u = clamp(uS);
    mouseS.lerp(mouse, 1 - Math.pow(0.002, dt));

    applyBg(u);

    // zone 1: blob drifts from the side into the middle, then the camera dives through it
    const sH = clamp(u / 0.10);
    const eH = easeInOut(sH);
    blobGroup.visible = u < 0.16;
    if (blobGroup.visible) {
      const home = heroBlobHome();
      blobGroup.position.copy(home.lerp(V(0, 0, -1.2), eH));
      const sc = (stacked ? 0.72 : 1) * lerp(1, 1.9, eH);
      blobGroup.scale.setScalar(sc);
      blob.rotation.set(time * 0.15 + mouseS.y * 0.4, time * 0.2 + mouseS.x * 0.6, 0);
      ring.rotation.z = time * 0.3;
      blobMat.uniforms.uTime.value = time;
      blobMat.uniforms.uAmp.value = 1 + eH * 0.8;
      blobMat.uniforms.uMouse.value.copy(mouseS);
      iconCubes.forEach((c) => {
        const d = c.userData, a = d.phase + time * d.speed;
        c.position.set(Math.cos(a) * d.r, Math.sin(a) * d.r * 0.45 + Math.sin(a * 2) * 0.3, Math.sin(a) * d.r * Math.cos(d.tilt));
        c.rotation.set(time * 0.8 + d.phase, time * 0.6, 0);
      });
    }

    // zone 2: rings twist and pulse. They stay hidden until the camera is inside the blob,
    // then burst open ring by ring as you fall through it.
    const blobR = 1.7 * (stacked ? 0.72 : 1) * lerp(1, 1.9, eH);
    const inside = u < 0.16 ? blobGroup.position.z + blobR * 0.35 - camera.position.z : 99;
    tunnel.visible = inside > 0 && u < 0.32;
    if (tunnel.visible) {
      const open = clamp(inside / 2.2);
      rings.forEach((r) => {
        const d = r.userData;
        const pop = easeInOut(clamp(open * 1.6 - d.i * 0.012));
        r.rotation.z = d.base + time * 0.6 * d.dir + u * 8 * d.dir;
        r.scale.setScalar(Math.max(0.001, pop * (1 + Math.sin(time * 2.2 + d.i * 0.45) * 0.07)));
      });
    }

    // zone 3: panels bob gently
    helix.visible = u > 0.2 && u < 0.76;
    const labNear = u > 0.60 && u < 0.72 && !calm;
    if (labNear && labVideo.paused) {
      labVideo.play().then(() => {
        const m = panels[panels.length - 1].screen.material;
        if (m.map !== labTex) { m.map = labTex; m.needsUpdate = true; }   // recompile: video colours are decoded in the shader
      }).catch(() => { /* the poster stays */ });
    } else if (!labNear && !labVideo.paused) labVideo.pause();
    if (helix.visible) panels.forEach(({ inner, k }) => { inner.position.z = Math.sin(time * 1.1 + k) * 0.18; inner.rotation.y = Math.sin(time * 0.7 + k) * 0.05; });

    // zone 4: scroll spins the tesseract through the 4th dimension
    tess.visible = u > 0.62 && u < 0.97;
    if (tess.visible) {
      updateTesseract(time * 0.35 + u * 14);
      labCubes.forEach((c) => {
        const d = c.userData, a = d.a + time * 0.4 + u * 4;
        c.position.set(Math.cos(a) * d.r, d.y + Math.sin(a * 2) * 0.4, Math.sin(a) * d.r);
        c.rotation.set(a, a * 0.7, 0);
      });
    }

    // zone 5: bars fly in and lock into the impossible triangle
    pen.visible = u > 0.86;
    if (pen.visible) {
      const sP = clamp((u - 0.92) / 0.08);
      const e = easeOut(clamp(sP * 1.12));
      bars.forEach((b, i) => {
        const d = b.userData;
        b.position.copy(d.home).addScaledVector(d.out, (1 - e) * (4 + i));
      });
      pen.quaternion.setFromAxisAngle(MAGIC, time * 0.25); // spinning around the magic axis keeps the illusion
    }

    stars.rotation.z = time * 0.01;

    // camera
    const P = cameraPose(u);
    camera.position.copy(P.p);
    camera.quaternion.copy(P.q);
    const par = 1 - clamp((u - 0.9) / 0.03);
    camera.translateX(mouseS.x * 0.35 * par);
    camera.translateY(mouseS.y * 0.22 * par);
    camera.fov = P.fov;
    ox.v = P.ox; oy.v = P.oy;
    if (Math.abs(ox.v) > 0.001 || Math.abs(oy.v) > 0.001) {
      camera.setViewOffset(innerWidth, innerHeight, ox.v * innerWidth, oy.v * innerHeight, innerWidth, innerHeight);
    } else if (camera.view && camera.view.enabled) {
      camera.clearViewOffset();
    }
    camera.updateProjectionMatrix();

    // the "16 projects deep" word zooms past you in the tunnel
    if (els.diveWord) {
      const r = els.dive.getBoundingClientRect();
      const p = clamp(-r.top / Math.max(1, r.height - innerHeight));
      els.diveWord.style.setProperty('--dz', (1 + Math.pow(p, 1.6) * 7).toFixed(3));
      els.diveWord.style.setProperty('--do', (1 - smooth(clamp((p - 0.35) / 0.3))).toFixed(3));
    }

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  // expose a tiny hook for automated checks
  window.__scene = {
    get u() { return uS; },
    scrollFor(u) { // scroll position that maps to a given u
      let lo = 0, hi = Math.max(1, root.scrollHeight - innerHeight);
      for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (uFromScroll(mid) < u) lo = mid; else hi = mid; }
      return hi;
    },
  };
}
