/* ============================================================
   PRISMA® Studio — cena WebGL do hero (Three.js)
   Blob orgânico com displacement por ruído simplex + fresnel,
   campo de partículas e parallax de mouse/scroll.
   ============================================================ */

import * as THREE from "three";

const canvas = document.getElementById("webgl");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if (canvas && !reducedMotion) {
  init();
} else if (canvas) {
  canvas.style.display = "none";
}

function init() {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
  } catch (e) {
    canvas.style.display = "none";
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    45,
    window.innerWidth / window.innerHeight,
    0.1,
    100
  );
  camera.position.set(0, 0, 6);

  /* ---------- Shaders do blob ---------- */
  // Simplex noise 3D (implementação clássica de Ashima Arts / Ian McEwan, domínio público)
  const noiseGLSL = /* glsl */ `
    vec3 mod289(vec3 x){return x - floor(x * (1.0/289.0)) * 289.0;}
    vec4 mod289(vec4 x){return x - floor(x * (1.0/289.0)) * 289.0;}
    vec4 permute(vec4 x){return mod289(((x*34.0)+10.0)*x);}
    vec4 taylorInvSqrt(vec4 r){return 1.79284291400159 - 0.85373472095314 * r;}
    float snoise(vec3 v){
      const vec2 C = vec2(1.0/6.0, 1.0/3.0);
      const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
      vec3 i  = floor(v + dot(v, C.yyy));
      vec3 x0 = v - i + dot(i, C.xxx);
      vec3 g = step(x0.yzx, x0.xyz);
      vec3 l = 1.0 - g;
      vec3 i1 = min(g.xyz, l.zxy);
      vec3 i2 = max(g.xyz, l.zxy);
      vec3 x1 = x0 - i1 + C.xxx;
      vec3 x2 = x0 - i2 + C.yyy;
      vec3 x3 = x0 - D.yyy;
      i = mod289(i);
      vec4 p = permute(permute(permute(
                i.z + vec4(0.0, i1.z, i2.z, 1.0))
              + i.y + vec4(0.0, i1.y, i2.y, 1.0))
              + i.x + vec4(0.0, i1.x, i2.x, 1.0));
      float n_ = 0.142857142857;
      vec3 ns = n_ * D.wyz - D.xzx;
      vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
      vec4 x_ = floor(j * ns.z);
      vec4 y_ = floor(j - 7.0 * x_);
      vec4 x = x_ * ns.x + ns.yyyy;
      vec4 y = y_ * ns.x + ns.yyyy;
      vec4 h = 1.0 - abs(x) - abs(y);
      vec4 b0 = vec4(x.xy, y.xy);
      vec4 b1 = vec4(x.zw, y.zw);
      vec4 s0 = floor(b0)*2.0 + 1.0;
      vec4 s1 = floor(b1)*2.0 + 1.0;
      vec4 sh = -step(h, vec4(0.0));
      vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
      vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
      vec3 p0 = vec3(a0.xy, h.x);
      vec3 p1 = vec3(a0.zw, h.y);
      vec3 p2 = vec3(a1.xy, h.z);
      vec3 p3 = vec3(a1.zw, h.w);
      vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
      p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
      vec4 m = max(0.5 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
      m = m * m;
      return 105.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
    }
  `;

  const blobVertex = /* glsl */ `
    uniform float uTime;
    uniform float uAmp;
    uniform vec2 uMouse;
    varying float vNoise;
    varying vec3 vNormal;
    varying vec3 vViewDir;
    ${noiseGLSL}
    void main() {
      float t = uTime * 0.35;
      float mouseInfluence = length(uMouse) * 0.6;
      float n = snoise(normal * 1.4 + vec3(t, t * 0.8, t * 0.6));
      float n2 = snoise(normal * 3.2 - vec3(t * 0.5)) * 0.35;
      float displacement = (n + n2) * (uAmp + mouseInfluence * 0.25);
      vec3 newPosition = position + normal * displacement;
      vNoise = n;
      vNormal = normalize(normalMatrix * normal);
      vec4 mvPosition = modelViewMatrix * vec4(newPosition, 1.0);
      vViewDir = normalize(-mvPosition.xyz);
      gl_Position = projectionMatrix * mvPosition;
    }
  `;

  const blobFragment = /* glsl */ `
    uniform vec3 uColorA;
    uniform vec3 uColorB;
    uniform vec3 uColorRim;
    varying float vNoise;
    varying vec3 vNormal;
    varying vec3 vViewDir;
    void main() {
      float mixv = smoothstep(-1.0, 1.0, vNoise);
      vec3 color = mix(uColorA, uColorB, mixv);
      float fresnel = pow(1.0 - clamp(dot(vNormal, vViewDir), 0.0, 1.0), 2.5);
      color = mix(color, uColorRim, fresnel * 0.9);
      gl_FragColor = vec4(color, 1.0);
    }
  `;

  const blobMaterial = new THREE.ShaderMaterial({
    vertexShader: blobVertex,
    fragmentShader: blobFragment,
    uniforms: {
      uTime: { value: 0 },
      uAmp: { value: 0.32 },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uColorA: { value: new THREE.Color("#1a0d05") },
      uColorB: { value: new THREE.Color("#ff5318") },
      uColorRim: { value: new THREE.Color("#f4f0e6") },
    },
  });

  const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 64), blobMaterial);
  blob.position.set(1.6, 0.35, 0);
  scene.add(blob);

  /* ---------- Partículas ---------- */
  const COUNT = 700;
  const positions = new Float32Array(COUNT * 3);
  for (let i = 0; i < COUNT; i++) {
    // distribuição em casca esférica ao redor do blob
    const r = 2.6 + Math.random() * 4.5;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.7;
    positions[i * 3 + 2] = r * Math.cos(phi) * 0.6 - 1.0;
  }
  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const particleMat = new THREE.PointsMaterial({
    color: 0xf4f0e6,
    size: 0.018,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const particles = new THREE.Points(particleGeo, particleMat);
  scene.add(particles);

  /* ---------- Interação: mouse + scroll ---------- */
  const mouse = new THREE.Vector2(0, 0);
  const mouseTarget = new THREE.Vector2(0, 0);

  window.addEventListener("mousemove", (e) => {
    mouseTarget.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouseTarget.y = -((e.clientY / window.innerHeight) * 2 - 1);
  });

  let scrollFactor = 0;
  window.addEventListener(
    "scroll",
    () => {
      scrollFactor = Math.min(window.scrollY / window.innerHeight, 1.5);
    },
    { passive: true }
  );

  /* ---------- Pausa quando fora da viewport ---------- */
  let isVisible = true;
  const observer = new IntersectionObserver(
    (entries) => {
      isVisible = entries[0].isIntersecting;
    },
    { threshold: 0 }
  );
  observer.observe(canvas);

  /* ---------- Resize ---------- */
  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    layout();
  });

  function layout() {
    // em telas estreitas, centraliza e afasta o blob
    if (window.innerWidth < 760) {
      blob.position.set(0, 0.9, -1.2);
      blob.scale.setScalar(0.85);
    } else {
      blob.position.set(1.6, 0.35, 0);
      blob.scale.setScalar(1);
    }
  }
  layout();

  /* ---------- Loop ---------- */
  const clock = new THREE.Clock();

  function animate() {
    requestAnimationFrame(animate);
    if (!isVisible) return;

    const t = clock.getElapsedTime();

    // suaviza o mouse (lerp)
    mouse.x += (mouseTarget.x - mouse.x) * 0.04;
    mouse.y += (mouseTarget.y - mouse.y) * 0.04;

    blobMaterial.uniforms.uTime.value = t;
    blobMaterial.uniforms.uMouse.value.copy(mouse);

    blob.rotation.y = t * 0.12 + mouse.x * 0.4;
    blob.rotation.x = mouse.y * -0.3 + scrollFactor * 0.5;

    // scroll afasta o blob e some suavemente
    blob.position.y = (window.innerWidth < 760 ? 0.9 : 0.35) + scrollFactor * 1.6;
    blobMaterial.uniforms.uAmp.value = 0.32 + scrollFactor * 0.25;

    particles.rotation.y = t * 0.025 + mouse.x * 0.05;
    particles.rotation.x = mouse.y * 0.03;

    camera.position.x = mouse.x * 0.25;
    camera.position.y = mouse.y * 0.18;
    camera.lookAt(0.8, 0.2, 0);

    renderer.render(scene, camera);
  }
  animate();
}
