import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

// ============================================================
// Wish Reveal Timings (synchronized with noel.mp4)
// ============================================================
const WISH_REVEALS = [
  { id: 'wish-title', start: 15.0, end: 16.6 },
  { id: 'wish-cn-1',  start: 16.4, end: 17.5 },
  { id: 'wish-cn-2',  start: 17.2, end: 18.2 },
  { id: 'wish-cn-3',  start: 18.0, end: 19.0 },
  { id: 'wish-en',    start: 18.8, end: 19.7 },
];

// ============================================================
// Math & Easing Helpers
// ============================================================
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const easeInOutCubic = (t) => {
  const c = clamp(t, 0, 1);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
};
const easeOutQuint = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 5);

function createRng(seed = 20261225) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const rand = createRng(12252026);

// ============================================================
// DOM References (Greeting Text)
// ============================================================
const canvas = document.getElementById('scene-canvas');
const wishEls = WISH_REVEALS.map((w) => ({
  ...w,
  el: document.getElementById(w.id),
}));

function updateWishText(t) {
  for (const w of wishEls) {
    if (!w.el) continue;
    const p = smoothstep(w.start, w.end, t);
    if (p <= 0.001) {
      w.el.style.opacity = '0';
      w.el.style.setProperty('--reveal', '0%');
    } else {
      w.el.style.opacity = String(Math.min(1, p * 2.2));
      w.el.style.setProperty('--reveal', `${(p * 105).toFixed(2)}%`);
    }
  }
}

// ============================================================
// Three.js Scene, Camera, Renderer, Rock-Steady Dreamy Bloom
// ============================================================
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
// Phones: cap pixel ratio at 1.5 for smooth 60fps; desktop up to 2
function getPixelRatioCap() {
  const small = Math.min(window.innerWidth, window.innerHeight) < 760;
  return Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2);
}
renderer.setPixelRatio(getPixelRatioCap());
renderer.setSize(window.innerWidth, window.innerHeight);

// Particle sprite sizes scale with viewport height so the tree looks identical
// on short landscape phones, tall portrait phones and big desktop monitors
// (prevents the additive glow over-packing into a white blob on small screens).
function getPointScale() {
  return renderer.getPixelRatio() * clamp(window.innerHeight / 720, 0.42, 1.6);
}
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
  44,
  window.innerWidth / window.innerHeight,
  0.1,
  200
);
camera.position.set(0, 0.35, 15.6);

// ============================================================
// Responsive framing: keep the whole tree + heart in view on any aspect ratio.
// Portrait phones: camera pulls back so the tree width fits, and the tree is
// lifted into the upper part of the screen, leaving room for the greeting below.
// ============================================================
const BASE_CAM_DIST = 15.6;
const TAN_HALF_VFOV = Math.tan(THREE.MathUtils.degToRad(44 / 2));
const view = { scale: 1, yOffset: 0, portrait: 0 };

function updateViewFit() {
  const aspect = window.innerWidth / window.innerHeight;
  // 0 on landscape/desktop, 1 on tall phones (aspect <= 0.55)
  const portrait = clamp((1.0 - aspect) / 0.45, 0, 1);
  const requiredHalfWidth = 4.25; // tree radius + glints + ribbon margin
  const distForWidth = requiredHalfWidth / (TAN_HALF_VFOV * aspect);
  view.scale = Math.max(1, distForWidth / BASE_CAM_DIST, 1 + 0.35 * portrait);
  view.portrait = portrait;
  const halfH = BASE_CAM_DIST * view.scale * TAN_HALF_VFOV;
  view.yOffset = -portrait * 0.24 * halfH;
}
updateViewFit();

const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);

// Constant, rock-steady bloom (NEVER pulsed by heartbeat -> ZERO flashing!)
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.66, // silky luxurious glow
  0.58, // smooth wide halo
  0.46  // threshold
);
composer.addPass(bloomPass);

// Lights for 3D crystal shards, portal rings & gift box
const ambientLight = new THREE.AmbientLight(0x642254, 1.8);
scene.add(ambientLight);

const centerLight = new THREE.PointLight(0xff92cf, 11, 45, 1.3);
centerLight.position.set(0, 0.5, 5.5);
scene.add(centerLight);

const keyLight = new THREE.DirectionalLight(0xfff0f8, 2.5);
keyLight.position.set(6, 10, 11);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0xe452ac, 1.8);
rimLight.position.set(-8, -3, -6);
scene.add(rimLight);

const worldGroup = new THREE.Group();
scene.add(worldGroup);

function createGlowTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  g.addColorStop(0.18, 'rgba(255, 204, 232, 0.72)');
  g.addColorStop(0.48, 'rgba(232, 78, 162, 0.18)');
  g.addColorStop(1.0, 'rgba(160, 18, 100, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function createStarburstTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  g.addColorStop(0.08, 'rgba(255, 218, 238, 0.68)');
  g.addColorStop(0.24, 'rgba(240, 92, 175, 0.14)');
  g.addColorStop(0.55, 'rgba(180, 20, 110, 0.0)');
  g.addColorStop(1.0, 'rgba(180, 20, 110, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  for (let a = 0; a < 4; a++) {
    ctx.save();
    ctx.translate(128, 128);
    ctx.rotate((a * Math.PI) / 4);
    const len = a % 2 === 0 ? 118 : 72;
    const wid = a % 2 === 0 ? 5.2 : 3.0;
    const sg = ctx.createLinearGradient(-len, 0, len, 0);
    sg.addColorStop(0, 'rgba(255, 185, 226, 0)');
    sg.addColorStop(0.5, 'rgba(255, 255, 255, 0.94)');
    sg.addColorStop(1, 'rgba(255, 185, 226, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(0, 0, len, wid, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  return new THREE.CanvasTexture(c);
}

const glowTex = createGlowTexture();
const starburstTex = createStarburstTexture();

// ============================================================
// 0. Deep Cosmic Night Backdrop with Subtle Plum-Magenta Aurora
//    (100% NaN-safe math: uses x*x instead of pow(x, 2.0)!)
// ============================================================
function buildAuroraBackdrop() {
  const geo = new THREE.PlaneGeometry(210, 130);
  const mat = new THREE.ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;

      void main() {
        vec2 uv = vUv;
        vec3 base = vec3(0.0010, 0.0003, 0.0018);

        float w1 = sin(uv.x * 4.5 + uTime * 0.10) * 0.07 + cos(uv.x * 2.2 - uTime * 0.07) * 0.05;
        float d1 = (uv.y - (0.78 + w1)) * 4.2;
        float b1 = exp(-(d1 * d1));

        float w2 = cos(uv.x * 3.6 - uTime * 0.08) * 0.06 + sin(uv.x * 6.4 + uTime * 0.12) * 0.03;
        float d2 = (uv.y - (0.63 + w2)) * 5.0;
        float b2 = exp(-(d2 * d2));

        float cDist = length((uv - vec2(0.48, 0.45)) * vec2(1.55, 1.25));
        float centerGlow = exp(-cDist * 2.6);

        vec3 col = base
          + vec3(0.013, 0.0015, 0.011) * b1
          + vec3(0.008, 0.0010, 0.009) * b2
          + vec3(0.017, 0.0022, 0.012) * centerGlow;

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, 0, -58);
  mesh.renderOrder = -10;
  scene.add(mesh);
  return { mesh, mat };
}

const auroraBackdrop = buildAuroraBackdrop();

// ============================================================
// 1. Background Cosmic Starfield & Drifting Snow Bokeh
// ============================================================
function buildStarfield() {
  const count = 2000;
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const colors = new Float32Array(count * 3);

  const palette = [
    new THREE.Color('#ffffff'),
    new THREE.Color('#ffecf6'),
    new THREE.Color('#ffc2e2'),
    new THREE.Color('#f0d8ff'),
  ];

  for (let i = 0; i < count; i++) {
    const isForegroundSnow = i < 340;
    if (isForegroundSnow) {
      positions[i * 3] = (rand() - 0.5) * 36;
      positions[i * 3 + 1] = (rand() - 0.5) * 24;
      positions[i * 3 + 2] = -2 + (rand() - 0.5) * 14;
      sizes[i] = 0.85 + Math.pow(rand(), 2.2) * 2.2;
    } else {
      const r = 13 + rand() * 54;
      const theta = rand() * Math.PI * 2;
      positions[i * 3] = Math.cos(theta) * r;
      positions[i * 3 + 1] = (rand() - 0.5) * 44;
      positions[i * 3 + 2] = Math.sin(theta) * r - 12;
      sizes[i] = 0.75 + Math.pow(rand(), 2.2) * 2.8;
    }

    phases[i] = rand() * Math.PI * 2;
    const c = palette[Math.floor(rand() * palette.length)];
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: getPointScale() },
    },
    vertexShader: `
      attribute float aSize;
      attribute float aPhase;
      attribute vec3 aColor;
      uniform float uTime;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec3 pos = position;
        pos.y = mod(pos.y - uTime * (0.15 + fract(aPhase) * 0.18) + 22.0, 44.0) - 22.0;
        pos.x += sin(uTime * 0.35 + aPhase) * 0.22;
        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = aSize * uPixelRatio * (34.0 / max(2.0, -mvPosition.z));
        vColor = aColor;
        vAlpha = 0.40 + 0.60 * (0.5 + 0.5 * sin(uTime * (1.3 + fract(aPhase * 3.1) * 1.8) + aPhase));
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;
        float glow = exp(-d * d * 16.0);
        gl_FragColor = vec4(clamp(vColor, 0.0, 1.5), clamp(glow * vAlpha * 0.88, 0.0, 1.0));
      }
    `,
  });

  const points = new THREE.Points(geo, mat);
  scene.add(points);
  return { points, mat };
}

const starfield = buildStarfield();

// ============================================================
// 2. Phase 1: Star Gate Portal & Warp Tunnel Streaks
// ============================================================
function buildPortal() {
  const group = new THREE.Group();
  worldGroup.add(group);

  const ringMatCore = new THREE.MeshStandardMaterial({
    color: 0xffa6d8,
    emissive: 0xe6459d,
    emissiveIntensity: 1.35,
    metalness: 0.65,
    roughness: 0.2,
    transparent: true,
    opacity: 1,
  });

  const ringMatArc = new THREE.MeshStandardMaterial({
    color: 0xffc2e6,
    emissive: 0xc92e86,
    emissiveIntensity: 0.95,
    metalness: 0.78,
    roughness: 0.18,
    transparent: true,
    opacity: 0.94,
  });

  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0xffdaf0,
    emissive: 0xf45cb2,
    emissiveIntensity: 1.25,
    metalness: 0.35,
    roughness: 0.12,
    flatShading: true,
    transparent: true,
    opacity: 0.96,
  });

  const ringConfigs = [
    { r: 3.3, tube: 0.048, tiltX: 0.42, tiltY: -0.28, speed: 0.65, arcs: 5 },
    { r: 4.1, tube: 0.062, tiltX: 0.34, tiltY: 0.24,  speed: -0.52, arcs: 6 },
    { r: 4.9, tube: 0.054, tiltX: 0.50, tiltY: -0.18, speed: 0.38, arcs: 7 },
    { r: 5.7, tube: 0.040, tiltX: 0.28, tiltY: 0.32,  speed: -0.28, arcs: 5 },
  ];

  const rings = [];
  const shardGeo = new THREE.OctahedronGeometry(0.18, 0);
  shardGeo.scale(0.42, 1.55, 0.42);

  for (const cfg of ringConfigs) {
    const rGroup = new THREE.Group();
    rGroup.rotation.set(cfg.tiltX, cfg.tiltY, rand() * Math.PI * 2);

    rGroup.add(
      new THREE.Mesh(new THREE.TorusGeometry(cfg.r, cfg.tube * 0.55, 14, 128), ringMatCore)
    );

    for (let a = 0; a < cfg.arcs; a++) {
      const arcLen = 0.35 + rand() * 0.68;
      const startAngle = (a / cfg.arcs) * Math.PI * 2 + rand() * 0.25;
      const seg = new THREE.Mesh(
        new THREE.TorusGeometry(cfg.r + (rand() - 0.5) * 0.14, cfg.tube * (1.2 + rand() * 0.8), 10, 42, arcLen),
        ringMatArc
      );
      seg.rotation.z = startAngle;
      rGroup.add(seg);

      const shard = new THREE.Mesh(shardGeo, crystalMat);
      const ang = startAngle + arcLen * 0.5;
      shard.position.set(Math.cos(ang) * (cfg.r + 0.24), Math.sin(ang) * (cfg.r + 0.24), (rand() - 0.5) * 0.2);
      shard.rotation.z = ang + Math.PI * 0.5;
      rGroup.add(shard);
    }

    rGroup.userData = { speed: cfg.speed, tiltX: cfg.tiltX, tiltY: cfg.tiltY };
    group.add(rGroup);
    rings.push(rGroup);
  }

  const centerDiamondGeo = new THREE.OctahedronGeometry(0.78, 0);
  centerDiamondGeo.scale(0.5, 1.48, 0.5);
  const centerDiamond = new THREE.Mesh(centerDiamondGeo, crystalMat);
  group.add(centerDiamond);

  const centerFlare = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffa8dc,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  centerFlare.scale.set(3.2, 3.2, 1);
  group.add(centerFlare);

  const streakCount = 260;
  const streakPositions = new Float32Array(streakCount * 6);
  const streakData = [];
  for (let i = 0; i < streakCount; i++) {
    const angle = rand() * Math.PI * 2;
    const radius = 0.8 + Math.pow(rand(), 0.7) * 8.2;
    const z = (rand() - 0.5) * 34;
    const len = 1.6 + rand() * 3.8;
    streakData.push({ angle, radius, z, len, speed: 18 + rand() * 24 });
  }
  const streakGeo = new THREE.BufferGeometry();
  streakGeo.setAttribute('position', new THREE.BufferAttribute(streakPositions, 3));
  const streakMat = new THREE.LineBasicMaterial({
    color: 0xff9ad6,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const warpLines = new THREE.LineSegments(streakGeo, streakMat);
  worldGroup.add(warpLines);

  return {
    group,
    rings,
    centerDiamond,
    centerFlare,
    ringMatCore,
    ringMatArc,
    crystalMat,
    warpLines,
    streakData,
    streakGeo,
    streakMat,
  };
}

const portal = buildPortal();

// ============================================================
// 3. Phase 2 & 4: Translucent Crystalline Pink Gift Box
// ============================================================
function buildGiftBox() {
  const group = new THREE.Group();
  group.position.set(-2.95, -3.62, 1.15);
  group.rotation.set(0.16, 0.46, -0.04);
  worldGroup.add(group);

  const boxMat = new THREE.MeshStandardMaterial({
    color: 0xe882ba,
    emissive: 0x7a164e,
    emissiveIntensity: 0.38,
    roughness: 0.22,
    metalness: 0.35,
    transparent: true,
    opacity: 0.42,
  });

  const ribbonMat = new THREE.MeshStandardMaterial({
    color: 0xffe8f5,
    emissive: 0xd45ca2,
    emissiveIntensity: 0.65,
    roughness: 0.22,
    metalness: 0.25,
    transparent: true,
    opacity: 0.88,
  });

  const edgeMat = new THREE.LineBasicMaterial({
    color: 0xffe2f4,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
  });

  const baseGeo = new THREE.BoxGeometry(0.96, 0.76, 0.96);
  group.add(new THREE.Mesh(baseGeo, boxMat));
  group.add(new THREE.LineSegments(new THREE.EdgesGeometry(baseGeo), edgeMat));
  group.add(
    new THREE.Mesh(new THREE.BoxGeometry(0.99, 0.78, 0.13), ribbonMat),
    new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.78, 0.99), ribbonMat)
  );

  const innerCore = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffe4f4,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  innerCore.position.set(0, 0.32, 0);
  innerCore.scale.set(1.55, 1.55, 1);
  group.add(innerCore);

  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.38, -0.49);
  group.add(lidPivot);

  const lidGeo = new THREE.BoxGeometry(1.04, 0.18, 1.04);
  const lidMesh = new THREE.Mesh(lidGeo, boxMat);
  lidMesh.position.set(0, 0.09, 0.49);
  lidPivot.add(lidMesh);

  const lidEdges = new THREE.LineSegments(new THREE.EdgesGeometry(lidGeo), edgeMat);
  lidEdges.position.copy(lidMesh.position);
  lidPivot.add(lidEdges);

  const lidR1 = new THREE.Mesh(new THREE.BoxGeometry(1.07, 0.20, 0.14), ribbonMat);
  lidR1.position.copy(lidMesh.position);
  const lidR2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.20, 1.07), ribbonMat);
  lidR2.position.copy(lidMesh.position);
  lidPivot.add(lidR1, lidR2);

  const bowLoopGeo = new THREE.TorusGeometry(0.15, 0.032, 10, 24);
  const bowL = new THREE.Mesh(bowLoopGeo, ribbonMat);
  bowL.position.set(-0.13, 0.24, 0.49);
  bowL.rotation.set(0.35, 0.2, 0.45);
  const bowR = new THREE.Mesh(bowLoopGeo, ribbonMat);
  bowR.position.set(0.13, 0.24, 0.49);
  bowR.rotation.set(0.35, -0.2, -0.45);
  lidPivot.add(bowL, bowR);

  // Gift-unwrap rising stardust flecks
  const fleckCount = 520;
  const fStart = new Float32Array(fleckCount * 3);
  const fEnd = new Float32Array(fleckCount * 3);
  const fDelay = new Float32Array(fleckCount);
  const fSize = new Float32Array(fleckCount);
  for (let i = 0; i < fleckCount; i++) {
    fStart[i * 3] = -2.95 + (rand() - 0.5) * 0.9;
    fStart[i * 3 + 1] = -3.62 + (rand() - 0.5) * 0.75;
    fStart[i * 3 + 2] = 1.15 + (rand() - 0.5) * 0.9;

    const h = rand();
    const r = (1 - h) * 3.3 * (0.3 + rand() * 0.7);
    const ang = rand() * Math.PI * 2;
    fEnd[i * 3] = Math.cos(ang) * r;
    fEnd[i * 3 + 1] = -3.9 + h * 8.0;
    fEnd[i * 3 + 2] = Math.sin(ang) * r;

    fDelay[i] = rand() * 0.55;
    fSize[i] = 0.8 + rand() * 1.8;
  }
  const fGeo = new THREE.BufferGeometry();
  fGeo.setAttribute('position', new THREE.BufferAttribute(fStart, 3));
  fGeo.setAttribute('aEnd', new THREE.BufferAttribute(fEnd, 3));
  fGeo.setAttribute('aDelay', new THREE.BufferAttribute(fDelay, 1));
  fGeo.setAttribute('aSize', new THREE.BufferAttribute(fSize, 1));

  const fMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uProgress: { value: 0 },
      uPixelRatio: { value: getPointScale() },
    },
    vertexShader: `
      attribute vec3 aEnd;
      attribute float aDelay;
      attribute float aSize;
      uniform float uProgress;
      uniform float uPixelRatio;
      varying float vAlpha;

      void main() {
        float t = clamp((uProgress - aDelay) / max(0.01, 1.0 - aDelay), 0.0, 1.0);
        float ease = t * t * (3.0 - 2.0 * t);
        vec3 pos = mix(position, aEnd, ease);
        float swirl = sin(ease * 3.14159) * 1.2;
        float ang = ease * 4.5 + aDelay * 12.0;
        pos.x += cos(ang) * swirl * 0.5;
        pos.z += sin(ang) * swirl * 0.5;
        pos.y += sin(ease * 3.14159) * 0.75;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = aSize * uPixelRatio * (30.0 / max(1.0, -mvPosition.z));
        vAlpha = sin(t * 3.14159) * step(0.001, uProgress);
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;
        float g = exp(-d * d * 18.0);
        gl_FragColor = vec4(vec3(1.0, 0.80, 0.92), clamp(g * vAlpha * 0.85, 0.0, 1.0));
      }
    `,
  });
  worldGroup.add(new THREE.Points(fGeo, fMat));

  group.visible = false;
  return { group, lidPivot, boxMat, ribbonMat, edgeMat, innerCore, fMat };
}

const gift = buildGiftBox();

// ============================================================
// 4. MAGNIFICENT CHAMPAGNE-ROSE & FLOWING LIGHT-ARC CHRISTMAS TREE
//    - 100% NaN-FREE GLSL (zero pow(0, y) -> ZERO flashing on Windows D3D11!)
//    - 240 curved flowing incandescent pearl-pink light-ribbon brushstrokes
//      sweeping along the pine boughs (creates the signature luxury look of noel.mp4!)
//    - 42,000 fine champagne-rose, sakura-pink & diamond-white snow particles
//    - 2,200 sparkling 4-point diamond star-flares & pearl bokeh lights
// ============================================================
const TREE_HEIGHT = 8.45;
const TREE_BASE_Y = -4.08;
const TREE_MAX_R = 3.68;

function generateRegalSpruceBoughs() {
  const boughs = [];
  const numTiers = 16;
  for (let tier = 0; tier < numTiers; tier++) {
    const tf = tier / (numTiers - 1);
    const h = Math.pow(tf, 1.02) * 0.975;
    const tierY = TREE_BASE_Y + 0.16 + h * (TREE_HEIGHT - 0.20);

    const countInTier = Math.max(5, Math.round(17 - tf * 10));
    const tierOffset = tier * 1.17;

    for (let j = 0; j < countInTier; j++) {
      const angle = tierOffset + (j / countInTier) * Math.PI * 2 + (rand() - 0.5) * 0.22;
      const envelope = Math.pow(1.0 - h, 0.83);
      const lenJitter = 0.86 + rand() * 0.28;
      const len = TREE_MAX_R * envelope * lenJitter;
      const droop = (0.24 + (1.0 - h) * 0.44) * (0.85 + rand() * 0.3);

      boughs.push({
        h,
        y0: tierY + (rand() - 0.5) * 0.14,
        len,
        angle,
        droop,
      });
    }
  }
  return boughs;
}

const pineBoughs = generateRegalSpruceBoughs();

// 100% NaN-safe morphing chunk (uses (1-f)*(1-f)*(1-f) instead of pow(1-f, 3.0)!)
const MORPH_VERTEX_CHUNK = `
  mat2 rot2(float a) {
    float s = sin(a), c = cos(a);
    return mat2(c, -s, s, c);
  }

  vec3 computeMorphedPos(vec3 basePos, vec3 giftOrigin, vec3 scatterDir, float phase, float uTime, float uForm, float uCharge, float uScatter, float uSwirl, out float outFormFactor) {
    float delay = fract(phase * 1.37) * 0.34;
    float f = clamp((uForm - delay) / max(0.01, 1.0 - delay), 0.0, 1.0);
    float invF = 1.0 - f;
    float fEase = 1.0 - invF * invF * invF;
    outFormFactor = f;

    vec3 pos = mix(giftOrigin, basePos, fEase);

    float formSwirl = sin(fEase * 3.14159) * (1.0 - fEase) * 3.6;
    pos.xz = rot2(formSwirl + (1.0 - fEase) * 2.1) * pos.xz;
    pos.y += sin(fEase * 3.14159) * 1.25;

    pos *= (1.0 - uCharge * 0.055);

    if (uScatter > 0.0001) {
      pos += scatterDir * uScatter;
      float vortexAng = uSwirl * (2.6 + fract(phase * 2.3) * 2.4);
      pos.xz = rot2(vortexAng) * pos.xz;
    }

    pos.x += sin(uTime * 1.1 + phase * 5.0) * 0.016;
    pos.y += cos(uTime * 0.9 + phase * 4.0) * 0.016;
    return pos;
  }
`;

// Build 240 curved flowing silky glowing light-brushstrokes sweeping around the pine boughs!
// THIS gives the tree the unmistakable luxurious, flowing, illuminated brushwork of noel.mp4!
function buildFlowingLightArcs(sharedUniforms) {
  const arcCount = 240;
  const segsPerArc = 10; // smooth curved 10-segment ribbon!
  const vertsPerArc = (segsPerArc + 1) * 2;
  const trisPerArc = segsPerArc * 2;

  const posArr = new Float32Array(arcCount * vertsPerArc * 3);
  const offsetArr = new Float32Array(arcCount * vertsPerArc * 3);
  const uvArr = new Float32Array(arcCount * vertsPerArc * 2);
  const giftArr = new Float32Array(arcCount * vertsPerArc * 3);
  const scatterArr = new Float32Array(arcCount * vertsPerArc * 3);
  const colArr = new Float32Array(arcCount * vertsPerArc * 3);
  const phaseArr = new Float32Array(arcCount * vertsPerArc);
  const idxArr = new Uint32Array(arcCount * trisPerArc * 3);

  const cPearlWhite = new THREE.Color(1.30, 1.12, 1.22);
  const cChampagnePink = new THREE.Color(1.08, 0.56, 0.82);

  for (let a = 0; a < arcCount; a++) {
    // Area-weighted vertical distribution from base to upper tree
    const h = 1.0 - Math.pow(rand(), 0.72);
    const coneR = TREE_MAX_R * Math.pow(1.0 - h * 0.96, 0.83);
    const baseAngle = rand() * Math.PI * 2;
    const sweepDir = rand() < 0.5 ? 1 : -1;
    // Graceful sweeping arc length around the tree circumference
    const arcAngSpan = (0.36 + rand() * 0.58) * (0.65 + 0.35 * (1.0 - h));
    const yStart = TREE_BASE_Y + 0.18 + h * (TREE_HEIGHT - 0.32);
    const yDrop = (0.18 + rand() * 0.34) * (0.55 + 0.45 * (1.0 - h));
    const rScale = 0.72 + rand() * 0.36;
    const halfWidth = (0.022 + rand() * 0.036) * (0.65 + 0.35 * (1.0 - h));

    const gx = -2.95 + (rand() - 0.5) * 0.85;
    const gy = -3.4 + (rand() - 0.5) * 0.65;
    const gz = 1.15 + (rand() - 0.5) * 0.85;

    const st = rand() * Math.PI * 2;
    const sp = Math.acos(2 * rand() - 1);
    const sd = 5.5 + rand() * 14.0;
    const sx = Math.sin(sp) * Math.cos(st) * sd;
    const sy = Math.cos(sp) * sd * 0.78;
    const sz = Math.sin(sp) * Math.sin(st) * sd;

    const col = rand() < 0.58
      ? cPearlWhite.clone().lerp(cChampagnePink, rand() * 0.4)
      : cChampagnePink.clone().lerp(cPearlWhite, rand() * 0.5);
    const ph = rand() * Math.PI * 2;

    // Sample curve spine points
    const spine = [];
    for (let s = 0; s <= segsPerArc; s++) {
      const u = s / segsPerArc;
      const ang = baseAngle + sweepDir * u * arcAngSpan;
      // Flare slightly outward near tip of each brushstroke like feathery pine bough light!
      const rad = coneR * rScale * (0.86 + 0.18 * Math.sin(u * Math.PI));
      const y = Math.max(TREE_BASE_Y - 0.06, yStart - yDrop * u * u + Math.sin(u * Math.PI) * 0.08);
      spine.push(new THREE.Vector3(Math.cos(ang) * rad, y, Math.sin(ang) * rad));
    }

    const vBase = a * vertsPerArc;
    for (let s = 0; s <= segsPerArc; s++) {
      const u = s / segsPerArc;
      const p = spine[s];
      const pPrev = spine[Math.max(0, s - 1)];
      const pNext = spine[Math.min(segsPerArc, s + 1)];
      const tangent = new THREE.Vector3().subVectors(pNext, pPrev).normalize();
      // Ribbon faces outward from tree axis so it's always lushly visible
      const radialOut = new THREE.Vector3(p.x, 0.2, p.z).normalize();
      const side = new THREE.Vector3().crossVectors(tangent, radialOut);
      if (side.lengthSq() < 0.0001) side.set(0, 1, 0);
      side.normalize();

      // Smooth spindle taper (0 at ends, full width in middle)
      const taper = Math.sin(u * Math.PI);
      const w = halfWidth * (0.15 + 0.85 * taper);

      for (let k = 0; k < 2; k++) {
        const vi = vBase + s * 2 + k;
        const sign = k === 0 ? -1 : 1;
        posArr[vi * 3] = p.x;
        posArr[vi * 3 + 1] = p.y;
        posArr[vi * 3 + 2] = p.z;

        offsetArr[vi * 3] = side.x * w * sign;
        offsetArr[vi * 3 + 1] = side.y * w * sign;
        offsetArr[vi * 3 + 2] = side.z * w * sign;

        uvArr[vi * 2] = u;
        uvArr[vi * 2 + 1] = k;

        giftArr[vi * 3] = gx;
        giftArr[vi * 3 + 1] = gy;
        giftArr[vi * 3 + 2] = gz;

        scatterArr[vi * 3] = sx;
        scatterArr[vi * 3 + 1] = sy;
        scatterArr[vi * 3 + 2] = sz;

        colArr[vi * 3] = col.r;
        colArr[vi * 3 + 1] = col.g;
        colArr[vi * 3 + 2] = col.b;
        phaseArr[vi] = ph;
      }
    }

    const iBase = a * trisPerArc * 3;
    for (let s = 0; s < segsPerArc; s++) {
      const i0 = vBase + s * 2;
      const i1 = i0 + 1;
      const i2 = i0 + 2;
      const i3 = i0 + 3;
      const o = iBase + s * 6;
      idxArr[o] = i0;
      idxArr[o + 1] = i2;
      idxArr[o + 2] = i1;
      idxArr[o + 3] = i1;
      idxArr[o + 4] = i2;
      idxArr[o + 5] = i3;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  geo.setAttribute('aOffset', new THREE.BufferAttribute(offsetArr, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  geo.setAttribute('aGiftOrigin', new THREE.BufferAttribute(giftArr, 3));
  geo.setAttribute('aScatter', new THREE.BufferAttribute(scatterArr, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(colArr, 3));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phaseArr, 1));
  geo.setIndex(new THREE.BufferAttribute(idxArr, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: sharedUniforms,
    vertexShader: `
      attribute vec3 aOffset;
      attribute vec3 aGiftOrigin;
      attribute vec3 aScatter;
      attribute vec3 aColor;
      attribute float aPhase;

      uniform float uTime;
      uniform float uForm;
      uniform float uCharge;
      uniform float uScatter;
      uniform float uSwirl;
      uniform float uOpacity;

      varying vec2 vUv;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vPhase;

      ${MORPH_VERTEX_CHUNK}

      void main() {
        float fFactor;
        vec3 center = computeMorphedPos(position, aGiftOrigin, aScatter, aPhase, uTime, uForm, uCharge, uScatter, uSwirl, fFactor);
        float offsetScale = smoothstep(0.12, 0.85, fFactor) * (1.0 - uScatter * 0.75);
        vec3 pos = center + aOffset * offsetScale;

        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        vUv = uv;
        vColor = aColor;
        vPhase = aPhase;

        float shimmer = 0.62 + 0.38 * sin(uTime * (2.0 + fract(aPhase * 4.3) * 2.2) + aPhase * 6.2831);
        vAlpha = uOpacity * shimmer * smoothstep(0.08, 0.28, fFactor) * (1.0 - uScatter * 0.65);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vPhase;

      void main() {
        // 100% NaN-safe smooth silky brushstroke profile (NO pow(0, y)!)
        float along = sin(vUv.x * 3.14159);
        float across = max(0.0, 1.0 - abs(vUv.y - 0.5) * 2.0);
        float profile = along * along * across * across;

        // Flowing pearlescent light pulse gliding smoothly along each curved arc
        float dPulse = (vUv.x - fract(uTime * 0.28 + vPhase)) * 4.2;
        float flow = 0.68 + 0.55 * exp(-(dPulse * dPulse));

        vec3 col = mix(vColor, vec3(1.32, 1.22, 1.28), profile * 0.55);
        float alpha = clamp(profile * flow * vAlpha * 0.52, 0.0, 1.0);
        gl_FragColor = vec4(clamp(col, 0.0, 1.8), alpha);
      }
    `,
  });

  return new THREE.Mesh(geo, mat);
}

function buildCinematicTree() {
  const treeGroup = new THREE.Group();
  worldGroup.add(treeGroup);

  const sharedUniforms = {
    uTime: { value: 0 },
    uForm: { value: 0 },
    uCharge: { value: 0 },
    uScatter: { value: 0 },
    uSwirl: { value: 0 },
    uOpacity: { value: 0 },
    uPixelRatio: { value: getPointScale() },
  };

  // --- Layer 1: 240 Curved Flowing Pearl-Pink Light Brushstrokes ---
  treeGroup.add(buildFlowingLightArcs(sharedUniforms));

  // --- Layer 2: 44,000 Champagne-Rose, Sakura & Diamond-Snow Particles ---
  const totalCount = 44000;
  const fPos = new Float32Array(totalCount * 3);
  const fGift = new Float32Array(totalCount * 3);
  const fScatter = new Float32Array(totalCount * 3);
  const fColor = new Float32Array(totalCount * 3);
  const fSize = new Float32Array(totalCount);
  const fAlphaWeight = new Float32Array(totalCount);
  const fPhase = new Float32Array(totalCount);

  // Luxurious warm champagne-rose / pearl-sakura palette matching noel.mp4!
  const cWarmPlum      = new THREE.Color(0.52, 0.065, 0.28);
  const cChampagneRose = new THREE.Color(0.96, 0.26,  0.56);
  const cBlushPearl    = new THREE.Color(1.08, 0.60,  0.84);
  const cDiamondWhite  = new THREE.Color(1.26, 1.12,  1.20);

  const glowClusters = [];
  for (let c = 0; c < 180; c++) {
    const idx = Math.floor((1.0 - Math.pow(rand(), 0.76)) * pineBoughs.length);
    const b = pineBoughs[clamp(idx, 0, pineBoughs.length - 1)];
    const t = 0.22 + rand() * 0.72;
    const r = t * b.len;
    glowClusters.push({
      h: b.h,
      x: Math.cos(b.angle) * r,
      y: Math.max(TREE_BASE_Y + 0.05, b.y0 - b.droop * t * t + 0.04),
      z: Math.sin(b.angle) * r,
      radius: (0.14 + rand() * 0.22) * (0.55 + 0.45 * (1.0 - b.h)),
    });
  }

  for (let i = 0; i < totalCount; i++) {
    let tx, ty, tz, size, alphaW;
    const col = new THREE.Color();

    if (i < 6000) {
      // Soft velvety warm-rose inner core
      const h = 1.0 - Math.pow(rand(), 0.74);
      const maxCoreR = TREE_MAX_R * Math.pow(1.0 - h * 0.96, 0.83) * 0.56;
      const r = Math.pow(rand(), 0.65) * maxCoreR;
      const a = rand() * Math.PI * 2;
      tx = Math.cos(a) * r;
      tz = Math.sin(a) * r;
      ty = TREE_BASE_Y + 0.20 + h * (TREE_HEIGHT - 0.30);

      col.copy(cChampagneRose).lerp(cBlushPearl, 0.35 + rand() * 0.65);
      size = 1.5 + rand() * 1.9;
      alphaW = 0.20 * (0.52 + 0.48 * (1.0 - h));
    } else if (i < 33000) {
      // Sculptural feathery 3D spruce boughs & V-fronds
      const idx = Math.floor((1.0 - Math.pow(rand(), 0.75)) * pineBoughs.length);
      const bough = pineBoughs[clamp(idx, 0, pineBoughs.length - 1)];
      const tLen = 0.06 + Math.pow(rand(), 0.78) * 0.96;

      const subTwigSide = rand() < 0.5 ? 1 : -1;
      const subTwigDist = Math.pow(rand(), 0.85) * (0.09 + (1.0 - bough.h) * 0.22) * Math.sin(Math.min(1.0, tLen) * Math.PI * 0.92);
      const r = tLen * bough.len + subTwigDist * 0.45;
      const sideOffset = subTwigSide * subTwigDist * 0.88 + (rand() - 0.5) * 0.07;
      const vRand = rand() - 0.5;
      const vertOffset = vRand * (0.08 + (1.0 - bough.h) * 0.14);

      const cosA = Math.cos(bough.angle);
      const sinA = Math.sin(bough.angle);
      tx = cosA * r - sinA * sideOffset;
      tz = sinA * r + cosA * sideOffset;
      ty = bough.y0 - bough.droop * tLen * tLen - subTwigDist * 0.18 + vertOffset;
      if (ty < TREE_BASE_Y - 0.12) {
        ty = TREE_BASE_Y - 0.12 + rand() * 0.22;
      }

      const apexBalance = 0.52 + 0.48 * (1.0 - bough.h);
      const pick = rand();

      if (vRand > 0.08 && tLen > 0.36 && pick < 0.48) {
        col.copy(cBlushPearl).lerp(cDiamondWhite, 0.48 + rand() * 0.52);
        alphaW = 0.54 * apexBalance;
      } else if (vRand < -0.08 || pick < 0.30) {
        col.copy(cWarmPlum).lerp(cChampagneRose, rand());
        alphaW = 0.44 * apexBalance;
      } else {
        col.copy(cChampagneRose).lerp(cBlushPearl, rand() * 0.92);
        alphaW = 0.48 * apexBalance;
      }
      size = (0.62 + Math.pow(rand(), 1.75) * 1.32) * (0.76 + 0.24 * (1.0 - bough.h));
    } else if (i < 39500) {
      // Warm incandescent fairy-light bokeh clusters inside boughs
      const gc = glowClusters[i % glowClusters.length];
      const rad = Math.pow(rand(), 0.75) * gc.radius;
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      tx = gc.x + Math.sin(phi) * Math.cos(theta) * rad * 1.35;
      ty = gc.y + Math.cos(phi) * rad * 0.65;
      tz = gc.z + Math.sin(phi) * Math.sin(theta) * rad * 1.35;

      const coreProx = 1.0 - rad / Math.max(0.01, gc.radius);
      col.copy(cBlushPearl).lerp(cDiamondWhite, 0.48 + coreProx * 0.52);
      size = 0.70 + coreProx * 1.40;
      alphaW = (0.30 + coreProx * 0.40) * (0.55 + 0.45 * (1.0 - gc.h));
    } else {
      // Fine misty snow skirt & effervescent outer stardust aura
      const isBaseMist = rand() < 0.45;
      if (isBaseMist) {
        const r = Math.pow(rand(), 0.62) * (TREE_MAX_R * 1.04);
        const a = rand() * Math.PI * 2;
        tx = Math.cos(a) * r;
        tz = Math.sin(a) * r;
        ty = TREE_BASE_Y - 0.04 + (rand() - 0.5) * 0.24;
      } else {
        const h = 1.0 - Math.pow(rand(), 0.78);
        const coneR = TREE_MAX_R * Math.pow(1.0 - h * 0.96, 0.83);
        const r = coneR * (0.86 + rand() * 0.34);
        const a = rand() * Math.PI * 2;
        tx = Math.cos(a) * r;
        tz = Math.sin(a) * r;
        ty = TREE_BASE_Y + 0.1 + h * (TREE_HEIGHT - 0.15) + (rand() - 0.5) * 0.26;
      }
      col.copy(cChampagneRose).lerp(cDiamondWhite, rand() * 0.82);
      size = 0.38 + Math.pow(rand(), 2.0) * 0.75;
      alphaW = 0.38;
    }

    fPos[i * 3] = tx;
    fPos[i * 3 + 1] = ty;
    fPos[i * 3 + 2] = tz;

    fGift[i * 3] = -2.95 + (rand() - 0.5) * 0.85;
    fGift[i * 3 + 1] = -3.4 + (rand() - 0.5) * 0.65;
    fGift[i * 3 + 2] = 1.15 + (rand() - 0.5) * 0.85;

    const sTheta = rand() * Math.PI * 2;
    const sPhi = Math.acos(2 * rand() - 1);
    const sDist = 5.0 + Math.pow(rand(), 0.72) * 15.0;
    fScatter[i * 3] = Math.sin(sPhi) * Math.cos(sTheta) * sDist;
    fScatter[i * 3 + 1] = Math.cos(sPhi) * sDist * 0.78;
    fScatter[i * 3 + 2] = Math.sin(sPhi) * Math.sin(sTheta) * sDist;

    fColor[i * 3] = col.r;
    fColor[i * 3 + 1] = col.g;
    fColor[i * 3 + 2] = col.b;
    fSize[i] = size;
    fAlphaWeight[i] = alphaW;
    fPhase[i] = rand() * Math.PI * 2;
  }

  const foliageGeo = new THREE.BufferGeometry();
  foliageGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
  foliageGeo.setAttribute('aGiftOrigin', new THREE.BufferAttribute(fGift, 3));
  foliageGeo.setAttribute('aScatter', new THREE.BufferAttribute(fScatter, 3));
  foliageGeo.setAttribute('aColor', new THREE.BufferAttribute(fColor, 3));
  foliageGeo.setAttribute('aSize', new THREE.BufferAttribute(fSize, 1));
  foliageGeo.setAttribute('aAlphaW', new THREE.BufferAttribute(fAlphaWeight, 1));
  foliageGeo.setAttribute('aPhase', new THREE.BufferAttribute(fPhase, 1));

  const foliageMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: sharedUniforms,
    vertexShader: `
      attribute vec3 aGiftOrigin;
      attribute vec3 aScatter;
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aAlphaW;
      attribute float aPhase;

      uniform float uTime;
      uniform float uForm;
      uniform float uCharge;
      uniform float uScatter;
      uniform float uSwirl;
      uniform float uOpacity;
      uniform float uPixelRatio;

      varying vec3 vColor;
      varying float vAlpha;

      ${MORPH_VERTEX_CHUNK}

      void main() {
        float fFactor;
        vec3 pos = computeMorphedPos(position, aGiftOrigin, aScatter, aPhase, uTime, uForm, uCharge, uScatter, uSwirl, fFactor);

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float twinkle = 0.68 + 0.32 * sin(uTime * (2.2 + fract(aPhase * 6.7) * 3.0) + aPhase * 6.2831);
        gl_PointSize = aSize * (1.0 + uCharge * 0.14) * uPixelRatio * (42.0 / max(1.0, -mvPosition.z));

        vColor = aColor * (1.0 + uCharge * 0.22);
        vAlpha = uOpacity * aAlphaW * twinkle * smoothstep(0.0, 0.14, fFactor);
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;
        float core = exp(-d * d * 26.0);
        float halo = exp(-d * d * 8.0) * 0.36;
        vec3 col = mix(vColor, vec3(1.16, 1.08, 1.12), core * 0.34);
        gl_FragColor = vec4(clamp(col, 0.0, 1.8), clamp((core + halo) * vAlpha, 0.0, 1.0));
      }
    `,
  });

  treeGroup.add(new THREE.Points(foliageGeo, foliageMat));

  // --- Layer 3: 2,200 Sparkling 4-Point Diamond Star-Flares & Pearl Bokeh Lights ---
  const glintCount = 2200;
  const gPos = new Float32Array(glintCount * 3);
  const gGift = new Float32Array(glintCount * 3);
  const gScatter = new Float32Array(glintCount * 3);
  const gSize = new Float32Array(glintCount);
  const gPhase = new Float32Array(glintCount);

  for (let i = 0; i < glintCount; i++) {
    const idx = Math.floor((1.0 - Math.pow(rand(), 0.78)) * pineBoughs.length);
    const bough = pineBoughs[clamp(idx, 0, pineBoughs.length - 1)];
    const tLen = 0.25 + rand() * 0.76;
    const r = tLen * bough.len;
    const a = bough.angle + (rand() - 0.5) * 0.32;

    gPos[i * 3] = Math.cos(a) * r;
    gPos[i * 3 + 1] = Math.max(TREE_BASE_Y - 0.06, bough.y0 - bough.droop * tLen * tLen + (rand() - 0.5) * 0.15);
    gPos[i * 3 + 2] = Math.sin(a) * r;

    gGift[i * 3] = -2.95 + (rand() - 0.5) * 0.85;
    gGift[i * 3 + 1] = -3.4 + (rand() - 0.5) * 0.65;
    gGift[i * 3 + 2] = 1.15 + (rand() - 0.5) * 0.85;

    const st = rand() * Math.PI * 2;
    const sp = Math.acos(2 * rand() - 1);
    const sd = 5.5 + rand() * 14.5;
    gScatter[i * 3] = Math.sin(sp) * Math.cos(st) * sd;
    gScatter[i * 3 + 1] = Math.cos(sp) * sd * 0.8;
    gScatter[i * 3 + 2] = Math.sin(sp) * Math.sin(st) * sd;

    gSize[i] = (0.90 + Math.pow(rand(), 2.2) * 2.6) * (0.68 + 0.32 * (1.0 - bough.h));
    gPhase[i] = rand() * Math.PI * 2;
  }

  const glintGeo = new THREE.BufferGeometry();
  glintGeo.setAttribute('position', new THREE.BufferAttribute(gPos, 3));
  glintGeo.setAttribute('aGiftOrigin', new THREE.BufferAttribute(gGift, 3));
  glintGeo.setAttribute('aScatter', new THREE.BufferAttribute(gScatter, 3));
  glintGeo.setAttribute('aSize', new THREE.BufferAttribute(gSize, 1));
  glintGeo.setAttribute('aPhase', new THREE.BufferAttribute(gPhase, 1));

  const glintMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: sharedUniforms,
    vertexShader: `
      attribute vec3 aGiftOrigin;
      attribute vec3 aScatter;
      attribute float aSize;
      attribute float aPhase;

      uniform float uTime;
      uniform float uForm;
      uniform float uCharge;
      uniform float uScatter;
      uniform float uSwirl;
      uniform float uOpacity;
      uniform float uPixelRatio;

      varying float vAlpha;

      ${MORPH_VERTEX_CHUNK}

      void main() {
        float fFactor;
        vec3 pos = computeMorphedPos(position, aGiftOrigin, aScatter, aPhase, uTime, uForm, uCharge, uScatter, uSwirl, fFactor);
        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        // 100% NaN-safe sparkle (uses s*s instead of pow(0.0, 2.5)!)
        float s = 0.5 + 0.5 * sin(uTime * (3.0 + fract(aPhase * 9.3) * 3.8) + aPhase * 6.2831);
        float sparkle = s * s * s;
        gl_PointSize = aSize * (0.72 + sparkle * 0.62) * uPixelRatio * (46.0 / max(1.0, -mvPosition.z));
        vAlpha = uOpacity * (0.24 + sparkle * 0.76) * smoothstep(0.05, 0.25, fFactor);
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;
        float core = exp(-d * d * 36.0);
        float crossH = exp(-abs(uv.y) * 28.0) * exp(-abs(uv.x) * 7.0);
        float crossV = exp(-abs(uv.x) * 28.0) * exp(-abs(uv.y) * 7.0);
        float star = core + (crossH + crossV) * 0.52;
        vec3 col = mix(vec3(1.0, 0.70, 0.88), vec3(1.36, 1.28, 1.32), core);
        gl_FragColor = vec4(clamp(col, 0.0, 1.8), clamp(star * vAlpha * 0.78, 0.0, 1.0));
      }
    `,
  });

  treeGroup.add(new THREE.Points(glintGeo, glintMat));

  return { treeGroup, sharedUniforms };
}

const tree = buildCinematicTree();

// ============================================================
// 5. 3D Faceted Pink Crystal Shards & Shockwave Rings
// ============================================================
function buildCrystalShards() {
  const count = 220;
  const geo = new THREE.OctahedronGeometry(0.22, 0);
  geo.scale(0.36, 1.72, 0.30);

  const mat = new THREE.MeshStandardMaterial({
    color: 0xffd0ec,
    emissive: 0xe64ca0,
    emissiveIntensity: 0.92,
    metalness: 0.38,
    roughness: 0.14,
    flatShading: true,
    transparent: true,
    opacity: 0.88,
  });

  const inst = new THREE.InstancedMesh(geo, mat, count);
  inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  tree.treeGroup.add(inst);

  const shards = [];
  for (let i = 0; i < count; i++) {
    const bough = pineBoughs[Math.floor(rand() * pineBoughs.length)];
    const tLen = 0.45 + rand() * 0.48;
    const r = tLen * bough.len;
    const ang = bough.angle + (rand() - 0.5) * 0.25;

    const origin = new THREE.Vector3(
      Math.cos(ang) * r,
      Math.max(TREE_BASE_Y + 0.1, bough.y0 - bough.droop * tLen * tLen),
      Math.sin(ang) * r
    );

    const isHeroNear = i < 28;
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(2 * rand() - 1);
    const dist = isHeroNear ? 8.2 + rand() * 5.5 : 3.8 + rand() * 10.5;
    const target = new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta) * dist * 1.15,
      Math.cos(phi) * dist * 0.74,
      isHeroNear ? 5.2 + rand() * 7.2 : Math.sin(phi) * Math.sin(theta) * dist
    );

    shards.push({
      origin,
      target,
      treeRot: new THREE.Euler(0.35 + (rand() - 0.5) * 0.5, -ang + Math.PI * 0.5, 0.7 + (rand() - 0.5) * 0.5),
      rotSpeed: new THREE.Vector3((rand() - 0.5) * 2.4, (rand() - 0.5) * 2.4, (rand() - 0.5) * 2.4),
      treeScale: (0.14 + rand() * 0.16) * (1.0 - bough.h * 0.45),
      scatterScale: isHeroNear ? 1.05 + rand() * 1.35 : 0.52 + rand() * 0.95,
      vortexOffset: rand() * Math.PI * 2,
    });
  }

  const shockGroup = new THREE.Group();
  const shockMat = new THREE.MeshBasicMaterial({
    color: 0xffa4da,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const shockRing1 = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.026, 12, 120), shockMat);
  shockRing1.rotation.set(0.35, -0.25, 0);
  const shockRing2 = new THREE.Mesh(new THREE.TorusGeometry(1.22, 0.016, 12, 120), shockMat);
  shockRing2.rotation.set(-0.28, 0.4, 0.2);
  shockGroup.add(shockRing1, shockRing2);
  worldGroup.add(shockGroup);

  inst.visible = false;
  shockGroup.visible = false;

  return { inst, mat, shards, shockGroup, shockMat, dummy: new THREE.Object3D() };
}

const crystals = buildCrystalShards();

// ============================================================
// 6. Phase 8: Ethereal Pearl-Pink Silk Light Ribbon (100% NaN-FREE!)
// ============================================================
function buildSilkRibbon() {
  const turns = 1.85;
  const segments = 260;
  const pts = [];
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const y = -3.55 + u * 7.92; // reaches (0, 4.37, 0) right at heart base
    const coneR = TREE_MAX_R * Math.pow(1.0 - u * 0.992, 0.84) * 0.88;
    const angle = u * Math.PI * 2 * turns + Math.PI * 0.15;
    pts.push(new THREE.Vector3(Math.cos(angle) * coneR, y, Math.sin(angle) * coneR));
  }
  const curve = new THREE.CatmullRomCurve3(pts);

  // Soft wide silky light-veil (100% NaN-safe: edgeSoft * edgeSoft instead of pow!)
  const tubeGeo = new THREE.TubeGeometry(curve, 260, 0.15, 10, false);
  const tubeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uProgress: { value: 0 },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uProgress;
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        if (vUv.x > uProgress) discard;
        float bottomFade = smoothstep(0.0, 0.28, vUv.x);
        float edgeSoft = max(0.0, sin(vUv.y * 3.14159));
        float edgeSoft3 = edgeSoft * edgeSoft * edgeSoft;
        float dHead = (uProgress - vUv.x) * 8.0;
        float headGlow = exp(-(dHead * dHead)) * step(uProgress, 0.995);
        float shimmer = 0.82 + 0.18 * sin(uTime * 2.6 - vUv.x * 16.0);
        vec3 col = mix(vec3(1.0, 0.56, 0.82), vec3(1.22, 1.12, 1.18), headGlow * 0.55 + edgeSoft3 * 0.35);
        float alpha = clamp(bottomFade * edgeSoft3 * (0.14 * shimmer + headGlow * 0.30), 0.0, 1.0);
        gl_FragColor = vec4(clamp(col, 0.0, 1.8), alpha);
      }
    `,
  });
  const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);

  // 8,500 fine misty silk-stardust specks flowing up the ribbon
  const spCount = 8500;
  const spPos = new Float32Array(spCount * 3);
  const spU = new Float32Array(spCount);
  const spSize = new Float32Array(spCount);
  const spPhase = new Float32Array(spCount);

  for (let i = 0; i < spCount; i++) {
    const u = Math.pow(rand(), 0.85);
    const p = curve.getPointAt(u);
    const spread = (0.42 * (1.0 - u * 0.72)) * Math.pow(rand(), 1.35);
    const a = rand() * Math.PI * 2;
    spPos[i * 3] = p.x + Math.cos(a) * spread;
    spPos[i * 3 + 1] = p.y + (rand() - 0.5) * spread * 0.85;
    spPos[i * 3 + 2] = p.z + Math.sin(a) * spread;
    spU[i] = u;
    spSize[i] = 0.45 + Math.pow(rand(), 1.8) * 1.15;
    spPhase[i] = rand() * Math.PI * 2;
  }

  const spGeo = new THREE.BufferGeometry();
  spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
  spGeo.setAttribute('aU', new THREE.BufferAttribute(spU, 1));
  spGeo.setAttribute('aSize', new THREE.BufferAttribute(spSize, 1));
  spGeo.setAttribute('aPhase', new THREE.BufferAttribute(spPhase, 1));

  const spMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uProgress: { value: 0 },
      uTime: { value: 0 },
      uPixelRatio: { value: getPointScale() },
    },
    vertexShader: `
      attribute float aU;
      attribute float aSize;
      attribute float aPhase;
      uniform float uProgress;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying float vHot;

      void main() {
        vec3 pos = position;
        pos.y += sin(uTime * 1.9 + aPhase * 6.28) * 0.022;
        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = aSize * uPixelRatio * (38.0 / max(1.0, -mvPosition.z));

        float revealed = smoothstep(aU - 0.02, aU + 0.01, uProgress);
        float dHead = (uProgress - aU) * 7.5;
        float headGlow = exp(-(dHead * dHead)) * step(uProgress, 0.995);
        float fadeEnds = smoothstep(0.0, 0.22, aU) * (1.0 - 0.30 * smoothstep(0.82, 1.0, aU));
        float tw = 0.55 + 0.45 * sin(uTime * 3.4 + aPhase * 12.0 + aU * 20.0);

        vHot = headGlow;
        vAlpha = revealed * fadeEnds * (tw * 0.48 + headGlow * 0.85) * smoothstep(0.0, 0.03, uProgress);
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      varying float vHot;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;
        float g = exp(-d * d * 22.0);
        vec3 col = mix(vec3(1.0, 0.72, 0.90), vec3(1.26, 1.18, 1.22), vHot * 0.65 + g * 0.38);
        gl_FragColor = vec4(clamp(col, 0.0, 1.8), clamp(g * vAlpha * 0.62, 0.0, 1.0));
      }
    `,
  });

  const headFlare = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xfff0f8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  headFlare.scale.set(1.6, 1.6, 1);

  tree.treeGroup.add(tubeMesh, new THREE.Points(spGeo, spMat), headFlare);

  return { curve, tubeMat, spMat, headFlare };
}

const silkRibbon = buildSilkRibbon();

// ============================================================
// 7. Treetop Radiant Starburst Star -> Silky-Smooth Glowing Heart
// ============================================================
function buildTreetopOrnaments() {
  // --- Radiant Glowing Starburst Star ---
  const starGroup = new THREE.Group();
  starGroup.position.set(0, 4.48, 0);

  const starShape = new THREE.Shape();
  const outerR = 0.36;
  const innerR = 0.125;
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) starShape.moveTo(x, y);
    else starShape.lineTo(x, y);
  }
  starShape.closePath();

  const starGeo = new THREE.ExtrudeGeometry(starShape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  starGeo.center();

  const starMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.55, 1.38, 1.48),
    transparent: true,
    opacity: 1,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  starGroup.add(new THREE.Mesh(starGeo, starMat));

  const starHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: starburstTex,
      color: 0xffb8e2,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  starHalo.scale.set(1.65, 1.65, 1);
  starGroup.add(starHalo);
  starGroup.visible = false;
  worldGroup.add(starGroup);

  // --- Silky-Smooth Luminous Heart Topper ---
  const heartGroup = new THREE.Group();
  heartGroup.position.set(0, 4.34, 0);

  function sampleHeart(u, scale = 0.036) {
    const hx = 15.4 * Math.pow(Math.sin(u), 3);
    const hy = (13.5 * Math.cos(u) - 4.9 * Math.cos(2 * u) - 1.9 * Math.cos(3 * u) - 0.8 * Math.cos(4 * u)) + 17.0;
    return new THREE.Vector3(hx * scale, hy * scale, Math.sin(u * 2.0) * 0.02);
  }

  const curvePts = [];
  for (let i = 0; i <= 200; i++) {
    curvePts.push(sampleHeart((i / 200) * Math.PI * 2, 0.036));
  }
  const heartCurve = new THREE.CatmullRomCurve3(curvePts, true);

  const heartCoreMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.55, 1.38, 1.48),
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const heartCore = new THREE.Mesh(
    new THREE.TubeGeometry(heartCurve, 200, 0.022, 12, true),
    heartCoreMat
  );

  const heartGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.08, 0.42, 0.78),
    transparent: true,
    opacity: 0.44,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const heartGlow = new THREE.Mesh(
    new THREE.TubeGeometry(heartCurve, 200, 0.056, 12, true),
    heartGlowMat
  );

  const heartOuterMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.88, 0.24, 0.60),
    transparent: true,
    opacity: 0.18,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const heartOuter = new THREE.Mesh(
    new THREE.TubeGeometry(heartCurve, 200, 0.11, 12, true),
    heartOuterMat
  );

  const junctionFlare = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffc4e8,
      transparent: true,
      opacity: 0.56,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  junctionFlare.position.set(0, 0.08, 0);
  junctionFlare.scale.set(1.15, 1.15, 1);

  const hpCount = 450;
  const hpPos = new Float32Array(hpCount * 3);
  const hpSize = new Float32Array(hpCount);
  const hpPhase = new Float32Array(hpCount);
  for (let i = 0; i < hpCount; i++) {
    const u = rand() * Math.PI * 2;
    const p = sampleHeart(u, 0.036);
    const spread = 0.04 + 0.09 * Math.pow(rand(), 1.5);
    const a = rand() * Math.PI * 2;
    hpPos[i * 3] = p.x + Math.cos(a) * spread;
    hpPos[i * 3 + 1] = p.y + Math.sin(a) * spread;
    hpPos[i * 3 + 2] = p.z + (rand() - 0.5) * spread;
    hpSize[i] = 0.32 + rand() * 0.68;
    hpPhase[i] = rand() * Math.PI * 2;
  }
  const hpGeo = new THREE.BufferGeometry();
  hpGeo.setAttribute('position', new THREE.BufferAttribute(hpPos, 3));
  hpGeo.setAttribute('aSize', new THREE.BufferAttribute(hpSize, 1));
  hpGeo.setAttribute('aPhase', new THREE.BufferAttribute(hpPhase, 1));

  const hpMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uPixelRatio: { value: getPointScale() },
    },
    vertexShader: `
      attribute float aSize;
      attribute float aPhase;
      uniform float uTime;
      uniform float uOpacity;
      uniform float uPixelRatio;
      varying float vAlpha;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        float tw = 0.35 + 0.65 * sin(uTime * 4.0 + aPhase * 6.2831);
        gl_PointSize = aSize * uPixelRatio * (30.0 / max(1.0, -mvPosition.z));
        vAlpha = uOpacity * tw;
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;
        float g = exp(-d * d * 26.0);
        gl_FragColor = vec4(vec3(1.0, 0.80, 0.92), clamp(g * vAlpha * 0.55, 0.0, 1.0));
      }
    `,
  });

  heartGroup.add(heartCore, heartGlow, heartOuter, junctionFlare, new THREE.Points(hpGeo, hpMat));
  heartGroup.visible = false;
  worldGroup.add(heartGroup);

  return {
    starGroup,
    starMat,
    starHalo,
    heartGroup,
    heartCoreMat,
    heartGlowMat,
    heartOuterMat,
    junctionFlare,
    hpMat,
  };
}

const topper = buildTreetopOrnaments();

// ============================================================
// Main Animation Choreography
// ============================================================
let startTime = performance.now();

window.addEventListener('keydown', (e) => {
  if (e.key === 'r' || e.key === 'R') {
    startTime = performance.now();
  }
});

const urlParams = new URLSearchParams(window.location.search);
const forcedTimeParam = urlParams.has('t') ? parseFloat(urlParams.get('t')) : null;

function animate(now) {
  requestAnimationFrame(animate);

  const t = forcedTimeParam !== null && !Number.isNaN(forcedTimeParam)
    ? forcedTimeParam
    : (now - startTime) / 1000;

  updateWishText(t);

  auroraBackdrop.mat.uniforms.uTime.value = t;
  starfield.mat.uniforms.uTime.value = t;

  // Camera Choreography (grand, majestic framing!)
  const gateFly = easeInOutCubic(clamp(t / 2.25, 0, 1));
  const postGateSettle = smoothstep(2.0, 3.6, t);
  let camZ = lerp(15.0 * view.scale, 4.5, gateFly);
  camZ = lerp(camZ, BASE_CAM_DIST * view.scale, postGateSettle);

  const scatterCam = smoothstep(9.2, 10.3, t) * (1.0 - smoothstep(11.3, 13.2, t));
  camZ -= scatterCam * 1.5 * view.scale;

  const breatheX = Math.sin(t * 0.35) * 0.14;
  const breatheY = 0.42 + Math.cos(t * 0.28) * 0.08;
  // Fade the portrait lift in after the portal fly-through so the gate stays centered
  const yOff = view.yOffset * postGateSettle;
  camera.position.set(breatheX, breatheY + yOff, camZ);
  camera.lookAt(0, 0.36 + yOff, 0);

  const isWide = window.innerWidth > 760;
  // Extra-wide screens (landscape phones ~2.1:1) slide the tree a bit more left so it never touches the greeting
  const aspectNow = window.innerWidth / window.innerHeight;
  const shiftAmt = 0.35 + clamp((aspectNow - 1.8) / 0.4, 0, 1) * 0.9;
  worldGroup.position.x = smoothstep(14.6, 16.5, t) * (isWide && aspectNow > 1 ? -shiftAmt : 0);

  // Phase 1: Star Gate Portal (0.0s -> 2.45s)
  const portalVisible = t < 2.55;
  portal.group.visible = portalVisible;
  if (portalVisible) {
    const pFade = 1.0 - smoothstep(1.65, 2.45, t);
    const pExpand = 1.0 + Math.pow(smoothstep(0.6, 2.3, t), 2.0) * 3.6;
    portal.group.scale.setScalar(pExpand);
    portal.group.position.z = lerp(0, 10.5, Math.pow(smoothstep(0.5, 2.35, t), 1.8));

    for (const r of portal.rings) {
      r.rotation.z += r.userData.speed * (0.016 + gateFly * 0.045);
      r.rotation.x = r.userData.tiltX + Math.sin(t * 0.8) * 0.08;
    }

    portal.centerDiamond.rotation.y = t * 1.8;
    portal.centerDiamond.scale.setScalar(1.0 + smoothstep(0.5, 1.8, t) * 0.5);
    portal.ringMatCore.opacity = pFade;
    portal.ringMatArc.opacity = pFade * 0.92;
    portal.crystalMat.opacity = pFade;
    portal.centerFlare.material.opacity = pFade * 0.82;
  }

  // Warp Streaks
  const warpAlpha = smoothstep(0.55, 1.35, t) * (1.0 - smoothstep(1.9, 2.85, t));
  portal.warpLines.visible = warpAlpha > 0.005;
  if (portal.warpLines.visible) {
    portal.streakMat.opacity = warpAlpha * 0.68;
    const posAttr = portal.streakGeo.attributes.position;
    const arr = posAttr.array;
    for (let i = 0; i < portal.streakData.length; i++) {
      const s = portal.streakData[i];
      const z = ((s.z + t * s.speed) % 34) - 17;
      const x = Math.cos(s.angle) * s.radius;
      const y = Math.sin(s.angle) * s.radius;
      arr[i * 6] = x;
      arr[i * 6 + 1] = y;
      arr[i * 6 + 2] = z;
      arr[i * 6 + 3] = x * 1.08;
      arr[i * 6 + 4] = y * 1.08;
      arr[i * 6 + 5] = z + s.len * (0.6 + warpAlpha * 1.4);
    }
    posAttr.needsUpdate = true;
  }

  // Phase 2 & 4: Gift Box (1.9s -> 5.9s)
  const giftIn = smoothstep(1.9, 2.45, t);
  const giftUnwrap = smoothstep(4.8, 5.9, t);
  const giftAlpha = giftIn * (1.0 - giftUnwrap);
  gift.group.visible = giftAlpha > 0.01;
  if (gift.group.visible) {
    const s = easeOutCubic(giftIn) * (1.0 - giftUnwrap * 0.65);
    gift.group.scale.setScalar(Math.max(0.01, s));
    gift.group.position.y = -3.62 + Math.sin(t * 2.2) * 0.05 + giftUnwrap * 0.35;
    gift.group.rotation.y = 0.46 + Math.sin(t * 0.8) * 0.12 + giftUnwrap * 0.8;

    const lidOpen = easeOutCubic(clamp((t - 2.3) / 0.9, 0, 1));
    gift.lidPivot.rotation.x = -lidOpen * 1.28;
    gift.innerCore.material.opacity = lidOpen * giftAlpha * 0.78;

    gift.boxMat.opacity = 0.42 * giftAlpha;
    gift.ribbonMat.opacity = 0.88 * giftAlpha;
    gift.edgeMat.opacity = 0.90 * giftAlpha;
  }

  gift.fMat.uniforms.uProgress.value = clamp((t - 4.75) / 2.2, 0, 1);

  // Tree Choreography
  const formP = clamp((t - 2.5) / 2.2, 0, 1);
  const treeOpacity = smoothstep(2.4, 3.2, t);
  const chargeP = smoothstep(8.0, 9.15, t) * (1.0 - smoothstep(9.15, 9.5, t));

  const scatterOut = easeOutQuint(clamp((t - 9.2) / 1.35, 0, 1));
  const gatherBack = easeInOutCubic(clamp((t - 11.2) / 2.55, 0, 1));
  const scatterVal = scatterOut * (1.0 - gatherBack);
  const swirlVal = smoothstep(11.0, 12.6, t) * (1.0 - smoothstep(12.6, 13.9, t));

  const u = tree.sharedUniforms;
  u.uTime.value = t;
  u.uForm.value = formP;
  u.uCharge.value = chargeP;
  u.uScatter.value = scatterVal;
  u.uSwirl.value = swirlVal;
  u.uOpacity.value = treeOpacity;

  tree.treeGroup.rotation.y = t * 0.22;

  // 3D Crystal Shards
  const crystalAppear = smoothstep(3.6, 4.8, t);
  crystals.inst.visible = crystalAppear > 0.01;
  if (crystals.inst.visible) {
    crystals.mat.opacity = crystalAppear * (0.42 + scatterVal * 0.52 + chargeP * 0.25);
    const dummy = crystals.dummy;
    const pos = new THREE.Vector3();

    for (let i = 0; i < crystals.shards.length; i++) {
      const sh = crystals.shards[i];
      pos.lerpVectors(sh.origin, sh.target, scatterVal);

      if (scatterVal > 0.01) {
        pos.y += Math.sin(t * 1.4 + sh.vortexOffset) * 0.25 * scatterVal;
        if (swirlVal > 0.001) {
          const ang = swirlVal * 4.2 + sh.vortexOffset * swirlVal;
          const c = Math.cos(ang), s = Math.sin(ang);
          const nx = pos.x * c - pos.z * s;
          const nz = pos.x * s + pos.z * c;
          pos.x = nx;
          pos.z = nz;
        }
      }

      dummy.position.copy(pos);
      dummy.rotation.set(
        sh.treeRot.x + scatterVal * t * sh.rotSpeed.x,
        sh.treeRot.y + scatterVal * t * sh.rotSpeed.y,
        sh.treeRot.z + scatterVal * t * sh.rotSpeed.z
      );
      const sc = lerp(sh.treeScale, sh.scatterScale, scatterVal) * crystalAppear;
      dummy.scale.setScalar(Math.max(0.001, sc));
      dummy.updateMatrix();
      crystals.inst.setMatrixAt(i, dummy.matrix);
    }
    crystals.inst.instanceMatrix.needsUpdate = true;
  }

  const shockP = clamp((t - 9.15) / 1.15, 0, 1);
  crystals.shockGroup.visible = shockP > 0 && shockP < 1;
  if (crystals.shockGroup.visible) {
    crystals.shockGroup.scale.setScalar(0.5 + easeOutCubic(shockP) * 9.0);
    crystals.shockMat.opacity = (1.0 - shockP) * 0.78;
  }

  // Silky Gossamer Ribbon (14.2s+)
  const ribbonP = easeInOutCubic(clamp((t - 14.2) / 1.95, 0, 1));
  silkRibbon.tubeMat.uniforms.uProgress.value = ribbonP;
  silkRibbon.tubeMat.uniforms.uTime.value = t;
  silkRibbon.spMat.uniforms.uProgress.value = ribbonP;
  silkRibbon.spMat.uniforms.uTime.value = t;

  if (ribbonP > 0.005 && ribbonP < 0.995) {
    const headPt = silkRibbon.curve.getPointAt(ribbonP);
    silkRibbon.headFlare.position.copy(headPt);
    silkRibbon.headFlare.material.opacity = 0.88;
  } else {
    silkRibbon.headFlare.material.opacity = 0;
  }

  // Treetop Starburst Star -> Silky-Smooth Glowing Heart
  const starIn = smoothstep(3.6, 4.3, t);
  const starScatterHide = 1.0 - smoothstep(9.1, 9.4, t) * (1.0 - smoothstep(13.2, 13.8, t));
  const starToHeart = 1.0 - smoothstep(15.85, 16.35, t);
  const starAlpha = starIn * starScatterHide * starToHeart;

  topper.starGroup.visible = starAlpha > 0.01;
  if (topper.starGroup.visible) {
    topper.starGroup.scale.setScalar(0.75 + starAlpha * 0.25);
    topper.starGroup.rotation.y = t * 0.85;
    topper.starMat.opacity = starAlpha;
    topper.starHalo.material.opacity = starAlpha * 0.92;
  }

  // Gentle, silky heartbeat ONLY on the heart scale & subtle shimmer (NEVER touches bloomPass!)
  let heartBeat = 0;
  if (t >= 19.2) {
    const cycle = (t - 19.2) % 1.35;
    const lub = Math.exp(-((cycle - 0.15) / 0.095) * ((cycle - 0.15) / 0.095));
    const dub = Math.exp(-((cycle - 0.36) / 0.105) * ((cycle - 0.36) / 0.105)) * 0.62;
    heartBeat = Math.max(lub, dub);
  }

  const heartIn = easeOutCubic(clamp((t - 15.9) / 0.85, 0, 1));
  topper.heartGroup.visible = heartIn > 0.01;
  if (topper.heartGroup.visible) {
    const heartScale = heartIn * (1.0 + heartBeat * 0.085);
    topper.heartGroup.scale.setScalar(heartScale);
    topper.heartGroup.rotation.y = Math.sin(t * 0.65) * 0.16;
    topper.heartCoreMat.opacity = heartIn * (0.92 + heartBeat * 0.08);
    topper.heartGlowMat.opacity = heartIn * (0.42 + heartBeat * 0.14);
    topper.heartOuterMat.opacity = heartIn * (0.16 + heartBeat * 0.08);
    topper.junctionFlare.material.opacity = heartIn * (0.52 + heartBeat * 0.12);
    topper.hpMat.uniforms.uTime.value = t;
    topper.hpMat.uniforms.uOpacity.value = heartIn * (0.72 + heartBeat * 0.20);
  }

  // Bloom stays 100% rock-steady (only gently lifts during chargeIce at 8-9s)
  bloomPass.strength = 0.66 + chargeP * 0.16;
  composer.render();
}

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  updateViewFit();
  renderer.setPixelRatio(getPixelRatioCap());
  renderer.setSize(w, h);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(w, h);
  bloomPass.setSize(w, h);
  const pr = getPointScale();
  starfield.mat.uniforms.uPixelRatio.value = pr;
  tree.sharedUniforms.uPixelRatio.value = pr;
  gift.fMat.uniforms.uPixelRatio.value = pr;
  silkRibbon.spMat.uniforms.uPixelRatio.value = pr;
  topper.hpMat.uniforms.uPixelRatio.value = pr;
});

requestAnimationFrame(animate);
