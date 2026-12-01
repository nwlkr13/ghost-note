import * as THREE from "three";
import woodColorUrl from "../assets/textures/fine_grained_wood_col_1k.jpg?url";
import woodNormalUrl from "../assets/textures/fine_grained_wood_nor_gl_1k.jpg?url";
import woodRoughUrl from "../assets/textures/fine_grained_wood_rough_1k.jpg?url";

const cache = new Map();

export const woodTextureUrls = {
  color: woodColorUrl,
  normal: woodNormalUrl,
  rough: woodRoughUrl,
};

const wood = {
  color: null,
  normal: null,
  rough: null,
};

function canvasTexture(canvas, { srgb = true, repeat = [1, 1] } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = 8;
  return tex;
}

function makeCanvas(w, h, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d"), canvas);
  return canvas;
}

function normalFromHeight(source, strength) {
  const w = source.width;
  const h = source.height;
  const src = source.getContext("2d").getImageData(0, 0, w, h).data;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(w, h);
  const sample = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const nx = (sample(x - 1, y) - sample(x + 1, y)) * strength;
      const ny = (sample(x, y - 1) - sample(x, y + 1)) * strength;
      const nz = 1;
      const len = Math.hypot(nx, ny, nz) || 1;
      const i = (y * w + x) * 4;
      img.data[i] = (nx / len * 0.5 + 0.5) * 255;
      img.data[i + 1] = (ny / len * 0.5 + 0.5) * 255;
      img.data[i + 2] = (nz / len * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function liftWood(image) {
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(image, 0, 0);
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = img.data;
  let sum = 0;
  const count = data.length / 4;
  for (let i = 0; i < data.length; i += 4) sum += data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11;
  const mean = sum / count / 255 || 0.2;
  for (let i = 0; i < data.length; i += 4) {
    for (let k = 0; k < 3; k++) {
      const v = data[i + k] / 255;
      const centered = (v - mean) * 1.8 + 0.82;
      data[i + k] = Math.max(0, Math.min(255, centered * 255));
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvasTexture(canvas, { repeat: [4, 2] });
}

export function registerWoodMaps(textures) {
  if (!textures?.color?.image) return;
  wood.color = liftWood(textures.color.image);
  wood.normal = textures.normal;
  wood.rough = textures.rough;
  [wood.normal, wood.rough].forEach((tex) => {
    tex.colorSpace = THREE.NoColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 2);
    tex.anisotropy = 8;
    tex.needsUpdate = true;
  });
  cache.clear();
}

const WOOD = new Set([
  "clear-lacquer",
  "real-wood",
  "natural-maple",
  "natural-satin",
  "natural-jarrah",
  "red-mahogany",
  "ply-gloss",
]);

const species = {
  "clear-lacquer": { color: "#e7c79a", roughness: 0.32, clearcoat: 0.78 },
  "real-wood": { color: "#f0d2a8", roughness: 0.34, clearcoat: 0.7 },
  "natural-maple": { color: "#e8c48a", roughness: 0.4, clearcoat: 0.35 },
  "natural-satin": { color: "#f3dcc0", roughness: 0.62, clearcoat: 0.12 },
  "natural-jarrah": { color: "#9c4034", roughness: 0.38, clearcoat: 0.55 },
  "red-mahogany": { color: "#7a3028", roughness: 0.36, clearcoat: 0.62 },
  "ply-gloss": { color: "#8d5344", roughness: 0.28, clearcoat: 0.8 },
};

function proceduralFinish(finish) {
  if (cache.has(`proc:${finish}`)) return cache.get(`proc:${finish}`);
  const size = 512;
  const height = makeCanvas(size, size, (ctx) => {
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, size, size);
    if (finish === "oyster-black-pearl") {
      ctx.fillStyle = "#141414";
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 70; i++) {
        ctx.strokeStyle = `rgba(${180 + (i % 3) * 20},${180 + (i % 5) * 10},${190 + (i % 4) * 12},${0.35 + (i % 4) * 0.12})`;
        ctx.lineWidth = i % 6 === 0 ? 3 : 1.1;
        const y = (i * 29) % size;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(80, y - 50, 200, y + 70, 320, y - 20);
        ctx.bezierCurveTo(400, y - 55, 460, y + 30, size, y + 6);
        ctx.stroke();
      }
    } else if (finish === "copper-mist") {
      const g = ctx.createLinearGradient(0, 0, 0, size);
      g.addColorStop(0, "#e7b07a");
      g.addColorStop(0.45, "#b56a3c");
      g.addColorStop(1, "#6a3418");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 420; i++) {
        const x = (i * 47) % size;
        const y = (i * 83) % size;
        const r = i % 7 === 0 ? 2.2 : 0.7;
        ctx.fillStyle = `rgba(255,236,210,${i % 3 === 0 ? 0.9 : 0.45})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (finish === "finishply-dark") {
      ctx.fillStyle = "#12121a";
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 500; i++) {
        ctx.fillStyle = "rgba(230,230,255,0.9)";
        ctx.beginPath();
        ctx.arc((i * 47) % size, (i * 91) % size, i % 8 === 0 ? 1.6 : 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (finish === "rainforest") {
      const g = ctx.createRadialGradient(size / 2, size / 2, 20, size / 2, size / 2, size * 0.55);
      g.addColorStop(0, "#d5f0cf");
      g.addColorStop(0.35, "#3d7a52");
      g.addColorStop(0.72, "#14382a");
      g.addColorStop(1, "#07110e");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = "rgba(8,20,12,0.45)";
      for (let i = 0; i < 40; i++) {
        const x = (i / 40) * size;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.bezierCurveTo(x + 8, 160, x - 6, 320, x + 3, size);
        ctx.stroke();
      }
    }
  });
  const color = canvasTexture(height, { repeat: finish === "rainforest" ? [1, 1] : [2, 1] });
  const normal = canvasTexture(normalFromHeight(height, finish === "copper-mist" ? 3.2 : 2.4), {
    srgb: false,
    repeat: color.repeat.toArray(),
  });
  const rough = canvasTexture(makeCanvas(size, size, (ctx) => {
    ctx.fillStyle = finish === "natural-satin" ? "#9a9a9a" : "#5a5a5a";
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(height, 0, 0);
  }), { srgb: false, repeat: color.repeat.toArray() });
  const pack = { map: color, normalMap: normal, roughnessMap: rough };
  cache.set(`proc:${finish}`, pack);
  return pack;
}

const metalColors = {
  chrome: "#d7dbe0",
  nickel: "#c9c3b2",
  brass: "#c6a15e",
};

let metalRough = null;
function metalRoughness() {
  if (metalRough) return metalRough;
  metalRough = canvasTexture(makeCanvas(256, 256, (ctx) => {
    ctx.fillStyle = "#2a2a2a";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1800; i++) {
      const v = 28 + (i % 17);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect((i * 17) % 256, (i * 29) % 256, 1, 1);
    }
  }), { srgb: false, repeat: [2, 2] });
  return metalRough;
}

export function metalMaterial(kind = "chrome", roughness = 0.16) {
  const key = `metal:${kind}:${roughness}`;
  if (cache.has(key)) return cache.get(key);
  const mat = new THREE.MeshPhysicalMaterial({
    color: metalColors[kind] || metalColors.chrome,
    metalness: 1,
    roughness,
    roughnessMap: metalRoughness(),
    clearcoat: kind === "chrome" ? 0.25 : 0.08,
    envMapIntensity: 1.35,
  });
  cache.set(key, mat);
  return mat;
}

export function shellMaterial(build, piece) {
  const finish = piece.finish || build.finish;
  const shell = piece.shell || build.shell;
  const key = `shell:${shell}:${finish}:${wood.color ? 1 : 0}`;
  if (cache.has(key)) return cache.get(key);
  if (finish === "chrome" || finish === "chrome-over-brass" || shell === "steel") {
    const mat = metalMaterial("chrome", finish === "chrome-over-brass" ? 0.18 : 0.1);
    cache.set(key, mat);
    return mat;
  }
  if (shell === "brass" && finish !== "nickel-brass") {
    const mat = metalMaterial("brass", 0.26);
    cache.set(key, mat);
    return mat;
  }
  if (finish === "nickel-brass") {
    const mat = metalMaterial("nickel", 0.3);
    cache.set(key, mat);
    return mat;
  }
  if (WOOD.has(finish) && wood.color) {
    const spec = species[finish];
    const mat = new THREE.MeshPhysicalMaterial({
      color: spec.color,
      map: wood.color,
      normalMap: wood.normal,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughnessMap: wood.rough,
      roughness: spec.roughness,
      metalness: 0.02,
      clearcoat: spec.clearcoat,
      clearcoatRoughness: 0.16,
      envMapIntensity: 0.7,
    });
    cache.set(key, mat);
    return mat;
  }
  const maps = proceduralFinish(finish);
  const lacquer = finish !== "natural-satin";
  const mat = new THREE.MeshPhysicalMaterial({
    map: maps.map,
    normalMap: maps.normalMap,
    normalScale: new THREE.Vector2(finish === "oyster-black-pearl" ? 0.55 : 0.8, finish === "oyster-black-pearl" ? 0.55 : 0.8),
    roughnessMap: maps.roughnessMap,
    color: "#ffffff",
    roughness: finish === "copper-mist" ? 0.32 : 0.28,
    metalness: finish === "copper-mist" ? 0.42 : finish === "oyster-black-pearl" ? 0.22 : 0.04,
    clearcoat: lacquer ? 0.8 : 0.1,
    clearcoatRoughness: 0.14,
    envMapIntensity: 0.9,
  });
  cache.set(key, mat);
  return mat;
}

export function headMaterial(kind) {
  const key = `head:${kind}`;
  if (cache.has(key)) return cache.get(key);
  const size = 512;
  const albedo = makeCanvas(size, size, (ctx) => {
    ctx.fillStyle = kind === "calfskin" ? "#e4cfa0" : "#f3f0e8";
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = kind === "calfskin" ? "rgba(120,86,42,0.35)" : "rgba(90,80,70,0.18)";
    for (let i = 0; i < 22; i++) {
      ctx.beginPath();
      ctx.ellipse(size / 2, size / 2, 18 + i * 11, 18 + i * 11, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (kind === "coated") {
      for (let i = 0; i < 2500; i++) {
        ctx.fillStyle = "rgba(255,255,255,0.15)";
        ctx.fillRect((i * 13) % size, (i * 29) % size, 1, 1);
      }
    }
  });
  const mat = new THREE.MeshPhysicalMaterial({
    map: canvasTexture(albedo),
    normalMap: canvasTexture(normalFromHeight(albedo, 1.4), { srgb: false }),
    roughness: kind === "calfskin" ? 0.78 : 0.62,
    metalness: 0,
    clearcoat: kind === "coated" ? 0.08 : 0,
    envMapIntensity: 0.25,
    side: THREE.DoubleSide,
  });
  cache.set(key, mat);
  return mat;
}

export function hoopMaterial(build, hoop) {
  if (hoop === "wood") {
    const key = `hoop-wood:${wood.color ? 1 : 0}`;
    if (cache.has(key)) return cache.get(key);
    const mat = new THREE.MeshPhysicalMaterial({
      color: "#d7b07a",
      map: wood.color || null,
      normalMap: wood.normal || null,
      roughnessMap: wood.rough || null,
      roughness: 0.46,
      metalness: 0.02,
      clearcoat: 0.28,
    });
    cache.set(key, mat);
    return mat;
  }
  const metal = build.hoopMetal || build.hardware || "chrome";
  return metalMaterial(metal, hoop === "diecast" ? 0.18 : 0.12);
}

let cymbalMaps = null;
function hammerMaps() {
  if (cymbalMaps) return cymbalMaps;
  const size = 512;
  const height = makeCanvas(size, size, (ctx) => {
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 46; i++) {
      const y = (i / 46) * size;
      ctx.strokeStyle = "rgba(255,255,255,0.45)";
      ctx.lineWidth = i % 4 === 0 ? 1.6 : 0.6;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y + Math.sin(i * 1.7) * 1.2);
      ctx.stroke();
    }
    for (let i = 0; i < 220; i++) {
      const x = (i * 53) % size;
      const y = (i * 97) % size;
      const r = 3 + (i % 5);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, "rgba(255,255,255,0.85)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  cymbalMaps = {
    normal: canvasTexture(normalFromHeight(height, 4.5), { srgb: false, repeat: [1, 1] }),
    rough: canvasTexture(height, { srgb: false, repeat: [1, 1] }),
  };
  return cymbalMaps;
}

export function cymbalMaterial(finish = "traditional") {
  const key = `cymbal:${finish}`;
  if (cache.has(key)) return cache.get(key);
  const maps = hammerMaps();
  const brilliant = finish === "brilliant";
  const mat = new THREE.MeshPhysicalMaterial({
    color: brilliant ? "#e0c27a" : "#9a7344",
    metalness: 1,
    roughness: brilliant ? 0.22 : 0.46,
    normalMap: maps.normal,
    normalScale: new THREE.Vector2(brilliant ? 0.35 : 0.55, brilliant ? 0.35 : 0.55),
    roughnessMap: maps.rough,
    clearcoat: brilliant ? 0.35 : 0.08,
    clearcoatRoughness: 0.25,
    envMapIntensity: 1.15,
    side: THREE.DoubleSide,
  });
  cache.set(key, mat);
  return mat;
}

export function feltMaterial() {
  if (cache.has("felt")) return cache.get("felt");
  const mat = new THREE.MeshStandardMaterial({ color: "#d8d2c6", roughness: 0.92, metalness: 0 });
  cache.set("felt", mat);
  return mat;
}
