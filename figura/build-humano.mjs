// bun figura/build-humano.mjs
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { BufferAttribute, BufferGeometry, Color, Group, Mesh, MeshStandardMaterial } from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { MarchingCubes } from "three/addons/objects/MarchingCubes.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

const resolution = 208;
const material = new MeshStandardMaterial({ color: 0xc4ccd6, metalness: 0.18, roughness: 0.46 });
const sculpt = new MarchingCubes(resolution, material, false, false, 160_000);
sculpt.isolation = 0;
sculpt.field.fill(-0.14);

function smoothMax(a, b, blend) {
  const overlap = Math.max(blend - Math.abs(a - b), 0) / blend;
  return Math.max(a, b) + overlap * overlap * blend * 0.25;
}

function ellipsoid([x, y, z], [rx, ry, rz], turn = 0, blend = 0.027, carve = false) {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  // Keep two extra samples around the blend for marching cubes' normal calculation.
  const padding = blend + sculpt.delta * 3;
  const minRadius = Math.min(rx, ry, rz);
  const toVoxel = (coordinate) => (coordinate + 1) / sculpt.delta;
  const bounds = (center, radius) => [
    Math.max(0, Math.floor(toVoxel(center - radius - padding))),
    Math.min(resolution - 1, Math.ceil(toVoxel(center + radius + padding))),
  ];
  const [x0, x1] = bounds(x, Math.hypot(rx * c, ry * s));
  const [y0, y1] = bounds(y, Math.hypot(rx * s, ry * c));
  const [z0, z1] = bounds(z, rz);
  for (let iz = z0; iz <= z1; iz++) {
    const depth = (iz * sculpt.delta - 1 - z) / rz;
    for (let iy = y0; iy <= y1; iy++) {
      const dy = iy * sculpt.delta - 1 - y;
      const row = (iz * resolution + iy) * resolution;
      for (let ix = x0; ix <= x1; ix++) {
        const dx = ix * sculpt.delta - 1 - x;
        const u = (dx * c + dy * s) / rx;
        const v = (dy * c - dx * s) / ry;
        const length = Math.sqrt(u * u + v * v + depth * depth);
        const gradient = Math.sqrt((u / rx) ** 2 + (v / ry) ** 2 + (depth / rz) ** 2);
        const distance = gradient > 0 ? length * (1 - length) / gradient : minRadius;
        if (distance < -padding) continue;
        const index = ix + row;
        const current = sculpt.field[index];
        sculpt.field[index] = carve
          ? -smoothMax(-current, distance, blend)
          : smoothMax(current, distance, blend);
      }
    }
  }
}

// Cranium, facial planes, neck and upper torso.
ellipsoid([0, 0.539, -0.065], [0.284, 0.351, 0.278]);
ellipsoid([0, 0.56, 0.044], [0.264, 0.263, 0.196], 0, 0.061);
ellipsoid([0, 0.297, 0.028], [0.243, 0.244, 0.217], 0, 0.069);
ellipsoid([0, 0.162, 0.022], [0.213, 0.213, 0.191], 0, 0.049);
ellipsoid([0, 0.029, 0.137], [0.127, 0.081, 0.108], 0, 0.049);
ellipsoid([0, -0.197, -0.078], [0.155, 0.337, 0.144], 0, 0.092);
ellipsoid([0, -0.554, -0.072], [0.553, 0.3, 0.239], 0, 0.083);
ellipsoid([0, -0.22, 0.041], [0.041, 0.074, 0.032], 0, 0.027);

for (const side of [-1, 1]) {
  const part = (x, y, z, rx, ry, rz, turn = 0, blend = 0.027, carve = false) =>
    ellipsoid([x * side, y, z], [rx, ry, rz], turn * side, blend, carve);

  // Trapezius, deltoids, clavicles and neck tendons.
  part(0.258, -0.377, -0.124, 0.292, 0.102, 0.146, -0.36, 0.083);
  part(0.47, -0.501, -0.071, 0.155, 0.164, 0.173, 0.29, 0.083);
  part(0.242, -0.563, 0.08, 0.245, 0.132, 0.106, 0.11, 0.062);
  part(0.235, -0.425, 0.087, 0.219, 0.051, 0.056, -0.07, 0.052);
  part(0.106, -0.165, 0.022, 0.048, 0.24, 0.073, -0.26, 0.044);

  // Jaw angles, cheekbones and the orbital rim.
  part(0.164, 0.162, -0.005, 0.068, 0.119, 0.114, -0.25, 0.047);
  part(0.156, 0.317, 0.094, 0.106, 0.101, 0.127, -0.28, 0.046);
  part(0.117, 0.45, 0.146, 0.115, 0.043, 0.116, -0.13, 0.039);
  part(0.127, 0.373, 0.152, 0.103, 0.048, 0.108, 0.11, 0.032);

  // Outer ear, lobe, concha and tragus.
  part(0.277, 0.351, -0.034, 0.059, 0.117, 0.069, -0.16, 0.03);
  part(0.276, 0.268, -0.013, 0.047, 0.044, 0.048, 0.16, 0.024);
  part(0.31, 0.362, 0.025, 0.032, 0.079, 0.047, -0.22, 0.012, true);
  part(0.299, 0.336, 0.011, 0.017, 0.046, 0.022, -0.26, 0.013);
  part(0.287, 0.325, 0.033, 0.023, 0.027, 0.024, 0.18, 0.013);
}

// Bridge, tip, nostrils, philtrum and lips.
ellipsoid([0, 0.393, 0.217], [0.044, 0.119, 0.069], 0, 0.043);
ellipsoid([0, 0.329, 0.253], [0.044, 0.083, 0.058], 0, 0.035);
ellipsoid([0, 0.282, 0.279], [0.048, 0.044, 0.066], 0, 0.031);
ellipsoid([0, 0.192, 0.178], [0.102, 0.082, 0.076], 0, 0.031);
for (const side of [-1, 1]) {
  ellipsoid([side * 0.044, 0.267, 0.251], [0.036, 0.031, 0.053], side * -0.25, 0.024);
  ellipsoid([side * 0.038, 0.247, 0.285], [0.023, 0.014, 0.03], side * 0.17, 0.009, true);
  ellipsoid([side * 0.026, 0.143, 0.214], [0.068, 0.023, 0.052], side * -0.115, 0.022);
  ellipsoid([side * 0.085, 0.13, 0.245], [0.016, 0.013, 0.018], side * 0.18, 0.008, true);
  ellipsoid([side * 0.121, 0.409, 0.263], [0.083, 0.033, 0.1], side * 0.08, 0.012, true);
}
ellipsoid([0, 0.106, 0.214], [0.083, 0.026, 0.049], 0, 0.022);
ellipsoid([0, 0.127, 0.274], [0.089, 0.007, 0.035], 0, 0.008, true);
ellipsoid([0, 0.187, 0.255], [0.013, 0.028, 0.011], 0, 0.01, true);

// Close the bust along a softened plane through the upper chest.
const chestCut = -0.69;
const lastRow = Math.ceil((1 + chestCut + 0.035) / sculpt.delta);
for (let iz = 0; iz < resolution; iz++) {
  for (let iy = 0; iy <= lastRow; iy++) {
    const height = iy * sculpt.delta - 1 - chestCut;
    const row = (iz * resolution + iy) * resolution;
    for (let ix = 0; ix < resolution; ix++) {
      sculpt.field[row + ix] = -smoothMax(-sculpt.field[row + ix], -height, 0.035);
    }
  }
}

sculpt.update();
assert(sculpt.count > 0 && sculpt.count * 3 <= sculpt.positionArray.length);
const raw = new BufferGeometry();
raw.setAttribute("position", new BufferAttribute(sculpt.positionArray.slice(0, sculpt.count * 3), 3));
raw.setAttribute("normal", new BufferAttribute(sculpt.normalArray.slice(0, sculpt.count * 3), 3));
raw.normalizeNormals();
const geometry = mergeVertices(raw);
geometry.computeBoundingBox();
const { min, max } = geometry.boundingBox;
assert(Math.abs(min.y - chestCut) < sculpt.delta && max.y > 0.85);
assert(max.x - min.x > 1.15 && min.z < -0.25 && max.z > 0.34);

const human = new Group();
human.name = "Busto humano";
const bust = new Mesh(geometry, material);
bust.name = "Busto";
human.add(bust);

// Convex almond-shaped eyes with the iris and pupil painted into the mesh.
const eyeMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.35 });
const sclera = new Color(0xc7cbd0);
const iris = new Color(0x626d7d);
const pupil = new Color(0x222830);
const edge = new Color(0x707782);
for (const side of [-1, 1]) {
  const positions = [];
  const colors = [];
  const indices = [];
  const rows = 24;
  const columns = 56;
  function addEyeVertex(u, v) {
    const x = u * 0.08;
    const y = v * Math.cos(u * Math.PI / 2) * (v > 0 ? 0.027 : 0.023);
    const z = 0.238 + 0.031 * Math.sqrt(1 - u * u) * (1 - 0.3 * v * v) - x * side * 0.24;
    positions.push(side * 0.121 + x, 0.409 + y + x * side * 0.08, z);
    const radius = Math.hypot(x - 0.004, y - 0.003);
    let color = sclera;
    if (Math.max(Math.abs(u), Math.abs(v)) > 0.9) color = edge;
    if (radius < 0.026) color = iris;
    if (radius < 0.011) color = pupil;
    colors.push(color.r, color.g, color.b);
  }
  addEyeVertex(-1, 0);
  addEyeVertex(1, 0);
  for (let y = 0; y <= rows; y++) {
    for (let x = 1; x < columns; x++) addEyeVertex(x / columns * 2 - 1, y / rows * 2 - 1);
  }
  for (let y = 0; y < rows; y++) {
    const first = 2 + y * (columns - 1);
    const next = first + columns - 1;
    indices.push(0, first, next);
    for (let x = 0; x < columns - 2; x++) {
      indices.push(first + x, first + x + 1, next + x + 1, first + x, next + x + 1, next + x);
    }
    indices.push(next - 1, 1, next + columns - 2);
  }
  const eye = new BufferGeometry();
  eye.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  eye.setAttribute("color", new BufferAttribute(new Float32Array(colors), 3));
  eye.setIndex(indices);
  eye.computeVertexNormals();
  const mesh = new Mesh(eye, eyeMaterial);
  mesh.name = side < 0 ? "Ojo derecho" : "Ojo izquierdo";
  human.add(mesh);
}

// GLTFExporter uses FileReader to convert the final Blob in browsers.
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((buffer) => {
      this.result = buffer;
      this.onloadend();
    });
  }
};
const glb = await new GLTFExporter().parseAsync(human, { binary: true });
await writeFile(new URL("../assets/models/humano.glb", import.meta.url), new Uint8Array(glb));
