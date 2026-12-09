import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const canvas = document.querySelector("#viewer");
const status = document.querySelector("#load-status");
const range = document.querySelector("#conversion");
const percent = document.querySelector("#percent");
const button = document.querySelector("#playback");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

async function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, premultipliedAlpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const target = new THREE.WebGLRenderTarget(1, 1, { samples: Math.min(renderer.capabilities.maxSamples, 4) });

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera();
  const { scene: human } = await new GLTFLoader().loadAsync("/assets/models/humano.glb");
  const bounds = new THREE.Box3().setFromObject(human);
  const bustSize = bounds.getSize(new THREE.Vector3());
  const bustCenter = bounds.getCenter(new THREE.Vector3());
  camera.position.set(0, bustCenter.y + 0.12, 3);
  camera.lookAt(0, bustCenter.y, 0);
  human.rotation.y = -0.26;
  scene.add(human, new THREE.HemisphereLight(0xcbdcff, 0x33323c, 1.0));
  for (const [color, power, position] of [
    [0xfff2db, 2.65, [-4, 4, 4]],
    [0x9ab4ff, 1.0, [3, 1, 2]],
    [0xffc205, 3.1, [2, 2, -4]],
  ]) {
    const light = new THREE.DirectionalLight(color, power);
    light.position.set(...position);
    scene.add(light);
  }

  const characters = ".:-+*01x#%@";
  const atlas = document.createElement("canvas");
  atlas.width = characters.length * 32;
  atlas.height = 48;
  const ink = atlas.getContext("2d");
  ink.font = "40px monospace";
  ink.fillStyle = "white";
  ink.textAlign = "center";
  ink.textBaseline = "middle";
  [...characters].forEach((character, index) => ink.fillText(character, index * 32 + 16, 24));

  const glyphs = new THREE.CanvasTexture(atlas);
  glyphs.minFilter = THREE.LinearFilter;
  glyphs.generateMipmaps = false;
  const uniforms = {
    surface: { value: target.texture },
    glyphs: { value: glyphs },
    glyphCount: { value: characters.length },
    grid: { value: new THREE.Vector2() },
    progress: { value: 0 },
  };
  const screen = new THREE.Scene();
  const screenCamera = new THREE.Camera();
  screen.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D surface;
      uniform sampler2D glyphs;
      uniform float glyphCount;
      uniform vec2 grid;
      uniform float progress;
      varying vec2 vUv;

      void main() {
        vec4 solid = texture2D(surface, vUv);
        vec2 cell = floor(vUv * grid);
        vec2 center = (cell + 0.5) / grid;
        vec2 letter = fract(vUv * grid);
        float grain = fract(sin(dot(cell, vec2(19.19, 78.23))) * 15358.5453);
        float wave = mix(1.045, -0.045, progress) + 0.025 * sin(center.x * 24.0);
        float distance = center.y - wave + (grain - 0.5) * 0.048;
        float sweep = exp(-abs(distance) * 52.0);
        float ascii = smoothstep(-0.012, 0.012, distance);

        vec4 sampleColor = texture2D(surface, center);
        float shade = dot(sampleColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        float intensity = clamp(pow(shade / (shade + 0.65), 0.64), 0.0, 0.999);
        float glyph = floor(intensity * glyphCount);
        float mark = texture2D(glyphs, vec2((glyph + letter.x) / glyphCount, letter.y)).a;
        float glyphAlpha = smoothstep(0.22, 0.7, sampleColor.a) * mark;
        vec3 amber = mix(vec3(0.43, 0.24, 0.045), vec3(1.85, 1.25, 0.38), intensity);
        amber += sweep * vec3(1.0, 0.63, 0.14);

        float alpha = mix(solid.a, glyphAlpha, ascii);
        vec3 metal = solid.rgb + sweep * vec3(0.5, 0.24, 0.035);
        vec3 color = mix(metal * solid.a, amber * glyphAlpha, ascii) / max(alpha, 0.001);
        gl_FragColor = vec4(color, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })));

  let progress = 0;
  let playing = false;
  let lastFrame = 0;
  let wait = 0;
  const duration = 5.5;

  function render() {
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(screen, screenCamera);
  }

  function setProgress(value) {
    progress = value;
    uniforms.progress.value = value;
    range.value = Math.round(value * 100);
    percent.value = `${range.value} %`;
  }

  function play(value) {
    playing = value;
    button.textContent = playing ? "Pausar" : progress === 1 ? "Repetir" : "Reproducir";
    lastFrame = 0;
    renderer.setAnimationLoop(playing ? frame : null);
  }

  function frame(time) {
    const delta = lastFrame ? Math.min((time - lastFrame) / 1000, 0.05) : 0;
    lastFrame = time;
    wait -= delta;
    if (!reducedMotion.matches && !dragging) {
      human.rotation.y += delta * 0.087;
    }
    if (wait <= 0) setProgress(Math.min(1, progress + delta / duration));
    render();
    if (progress === 1) play(false);
  }

  let dragging;
  canvas.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    dragging = { id: event.pointerId, x: event.clientX };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (dragging?.id !== event.pointerId) return;
    human.rotation.y += (event.clientX - dragging.x) * 0.012;
    dragging.x = event.clientX;
    render();
  });
  canvas.addEventListener("lostpointercapture", () => { dragging = undefined; });
  canvas.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    human.rotation.y += event.key === "ArrowLeft" ? -0.17 : 0.17;
    render();
  });

  button.addEventListener("click", () => {
    if (!playing && progress === 1) setProgress(0);
    wait = progress === 0 && !reducedMotion.matches ? 0.8 : 0;
    play(!playing);
  });
  range.addEventListener("input", () => {
    setProgress(Number(range.value) / 100);
    play(false);
    render();
  });
  reducedMotion.addEventListener("change", () => {
    if (reducedMotion.matches) play(false);
  });

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    const aspect = width / height;
    const halfHeight = Math.max(bustSize.y * 0.57, bustSize.x * 0.55 / aspect);
    const halfWidth = halfHeight * aspect;
    camera.left = -halfWidth;
    camera.right = halfWidth;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    target.setSize(size.x, size.y);
    uniforms.grid.value.set(Math.ceil(width / 4.2), Math.ceil(height / 6.3));
    render();
  }
  resize();
  new ResizeObserver(resize).observe(canvas);
  status.hidden = true;
  range.disabled = false;
  button.disabled = false;

  if (!reducedMotion.matches) {
    wait = 1.4;
    play(true);
  }
}

start().catch((error) => {
  console.error(error);
  status.textContent = "No se pudo abrir la vista 3D. Puedes descargar el modelo GLB.";
});
