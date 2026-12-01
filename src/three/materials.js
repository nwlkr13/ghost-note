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

function fade(t) {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function hash2(ix, iy) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function vnoise(x, y, px, py) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = fade(x - x0);
  const fy = fade(y - y0);
  const mod = (n, p) => ((n % p) + p) % p;
  const h = (ix, iy) => hash2(mod(ix, px), mod(iy, py));
  const v00 = h(x0, y0);
  const v10 = h(x0 + 1, y0);
  const v01 = h(x0, y0 + 1);
  const v11 = h(x0 + 1, y0 + 1);
  return v00 + (v10 - v00) * fx + (v01 - v00) * fy + (v00 - v10 - v01 + v11) * fx * fy;
}

function fbm(x, y, px, py, octaves) {
  let amp = 0.5;
  let sum = 0;
  let norm = 0;
  let fx = x;
  let fy = y;
  let ppx = px;
  let ppy = py;
  for (let i = 0; i < octaves; i++) {
    sum += amp * vnoise(fx, fy, ppx, ppy);
    norm += amp;
    amp *= 0.5;
    fx *= 2;
    fy *= 2;
    ppx *= 2;
    ppy *= 2;
  }
  return sum / norm;
}

function fbmUV(u, v, freq, octaves) {
  return fbm(u * freq, v * freq, freq, freq, octaves);
}

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0 || 1)));
  return t * t * (3 - 2 * t);
}

function paintCanvas(size, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const img = ctx.createImageData(size, size);
  paint(img.data, size);
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function cloneRepeat(tex, repeat) {
  const map = tex.clone();
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeat[0], repeat[1]);
  map.anisotropy = Math.max(tex.anisotropy || 1, 8);
  map.needsUpdate = true;
  return map;
}

function shellTileRepeat(piece, tileInches) {
  const diameter = piece.diameter || 14;
  const depth = Math.max(piece.depth || tileInches, 0.5);
  return [(Math.PI * diameter) / tileInches, depth / tileInches];
}

const WRAP = new Set(["oyster-black-pearl", "copper-mist", "finishply-dark"]);

function attachWrapSeam(material, diameter) {
  const width = 0.25 / (Math.PI * Math.max(diameter || 14, 1));
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSeamWidth = { value: width };
    shader.vertexShader = `#define USE_UV\n${shader.vertexShader}`;
    shader.fragmentShader = `#define USE_UV\nuniform float uSeamWidth;\n${shader.fragmentShader}`;
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `#include <map_fragment>
      {
        float seamDx = abs(vUv.x - 0.04);
        seamDx = min(seamDx, 1.0 - seamDx);
        float lip = smoothstep(uSeamWidth * 2.8, uSeamWidth * 1.1, seamDx);
        float line = smoothstep(uSeamWidth * 1.15, uSeamWidth * 0.3, seamDx);
        diffuseColor.rgb += vec3(0.2, 0.2, 0.21) * lip * (1.0 - line);
        diffuseColor.rgb *= mix(1.0, 0.1, line);
      }`
    );
  };
}

function attachRainforest(material) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = `#define USE_UV\n${shader.vertexShader}`;
    shader.fragmentShader = `#define USE_UV\n${shader.fragmentShader}`;
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `#include <map_fragment>
      {
        float edge = smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.7, vUv.y);
        float dx = abs(vUv.x - 0.25);
        dx = min(dx, 1.0 - dx);
        float pool = exp(-dx * dx * 34.0);
        vec3 dark = vec3(0.045, 0.1, 0.055);
        vec3 mid = vec3(0.46, 0.64, 0.2);
        vec3 bright = vec3(0.9, 1.02, 0.4);
        vec3 burst = mix(dark, mid, edge);
        burst = mix(burst, bright, pool * edge);
        diffuseColor.rgb *= burst;
      }`
    );
  };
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
  for (const key of cache.keys()) {
    if (!String(key).startsWith("proc:")) cache.delete(key);
  }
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

function sampleWrap(finish, u, v, x, y) {
  if (finish === "oyster-black-pearl") {
    const f = 5;
    const q1 = fbmUV(u, v, f, 4);
    const q2 = fbmUV(u + 0.37, v + 0.13, f, 4);
    const wu = u + (q1 - 0.5) * 0.18;
    const wv = v + (q2 - 0.5) * 0.18;
    const r1 = fbmUV(wu, wv, f, 3);
    const r2 = fbmUV(wu + 0.19, wv + 0.47, f, 3);
    const pu = wu + (r1 - 0.5) * 0.12;
    const pv = wv + (r2 - 0.5) * 0.12;
    const n = fbmUV(pu, pv, f * 2, 4);
    const ridged = 1 - Math.abs(n * 2 - 1);
    const patch = smoothstep(0.58, 0.76, n);
    const vein = smoothstep(0.88, 0.98, ridged);
    let light = Math.min(1, patch * 0.95 + vein * 0.8);
    const flake = fbmUV(u + 0.1, v + 0.3, 18, 2);
    const speck = flake > 0.78 ? (flake - 0.78) / 0.22 : 0;
    const glitter = hash2(x, y) > 0.997 ? 0.55 : 0;
    light = Math.min(1, light + speck * 0.2 * (0.4 + light) + glitter * (0.3 + 0.5 * light));
    const tint = fbmUV(u + 0.2, v + 0.8, 5, 2);
    const cool = smoothstep(0.48, 0.82, tint);
    const warm = smoothstep(0.52, 0.18, tint);
    return {
      r: 8 + light * (214 + warm * 22 - cool * 10),
      g: 8 + light * (216 + warm * 4 - cool * 2),
      b: 10 + light * (222 + cool * 16 - warm * 12),
      bump: speck * 0.85 + glitter * 0.45,
      thick: n,
    };
  }
  if (finish === "copper-mist") {
    const m = fbmUV(u, v, 4, 3);
    const flake = fbmUV(u + 0.2, v + 0.4, 26, 2);
    const micro = hash2(x, y);
    const base = 0.94 + (m - 0.5) * 0.07;
    const spark = flake > 0.55 ? (flake - 0.55) / 0.45 : 0;
    const glint = micro > 0.955 ? (micro - 0.955) / 0.045 : 0;
    return {
      r: 168 * base + spark * 78 + glint * 64,
      g: 84 * base + spark * 46 + glint * 36,
      b: 46 * base + spark * 22 + glint * 16,
      bump: spark * 0.75 + glint * 0.35,
      thick: 0,
    };
  }
  const n = fbmUV(u, v, 3, 2);
  const base = 11 + (n - 0.5) * 5;
  const h = hash2(x, y);
  let r = base;
  let g = base;
  let b = base + 1;
  let bump = 0;
  if (h > 0.9972) {
    const s = 150 + ((h - 0.9972) / 0.0028) * 90;
    r = g = b = s;
    bump = 1;
  } else if (h > 0.988) {
    const s = 22 + ((h - 0.988) / 0.0092) * 18;
    r = g = b = s;
    bump = 0.22;
  }
  return { r, g, b, bump, thick: 0 };
}

function proceduralFinish(finish) {
  if (cache.has(`proc:${finish}`)) return cache.get(`proc:${finish}`);
  const size = 1024;
  const bump = paintCanvas(size, () => {});
  const color = paintCanvas(size, (data) => {
    const bumps = bump.getContext("2d").getImageData(0, 0, size, size);
    const bv = bumps.data;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const sample = sampleWrap(finish, x / size, y / size, x, y);
        const i = (y * size + x) * 4;
        data[i] = Math.max(0, Math.min(255, sample.r));
        data[i + 1] = Math.max(0, Math.min(255, sample.g));
        data[i + 2] = Math.max(0, Math.min(255, sample.b));
        data[i + 3] = 255;
        const h = Math.max(0, Math.min(255, 128 + sample.bump * 96));
        bv[i] = bv[i + 1] = bv[i + 2] = h;
        bv[i + 3] = 255;
        if (finish === "oyster-black-pearl") {
          const t = Math.max(0, Math.min(255, sample.thick * 255));
          bv[i] = h;
          bv[i + 1] = t;
        }
      }
    }
    bump.getContext("2d").putImageData(bumps, 0, 0);
  });
  const tile = finish === "oyster-black-pearl" ? 3 : finish === "copper-mist" ? 2.5 : 2;
  const normalStrength = finish === "oyster-black-pearl" ? 1.7 : finish === "finishply-dark" ? 2.1 : 2.5;
  let thicknessMap = null;
  if (finish === "oyster-black-pearl") {
    const thick = paintCanvas(size, (data) => {
      const src = bump.getContext("2d").getImageData(0, 0, size, size).data;
      for (let i = 0; i < data.length; i += 4) {
        data[i] = data[i + 1] = data[i + 2] = src[i + 1];
        data[i + 3] = 255;
      }
    });
    thicknessMap = canvasTexture(thick, { srgb: false, repeat: [1, 1] });
  }
  const pack = {
    tile,
    map: canvasTexture(color, { repeat: [1, 1] }),
    normalMap: canvasTexture(normalFromHeight(bump, normalStrength), { srgb: false, repeat: [1, 1] }),
    roughnessMap: canvasTexture(paintCanvas(size, (data) => {
      const src = color.getContext("2d").getImageData(0, 0, size, size).data;
      for (let i = 0; i < data.length; i += 4) {
        const light = src[i] * 0.3 + src[i + 1] * 0.59 + src[i + 2] * 0.11;
        const rough = finish === "finishply-dark" ? (light > 40 ? 188 : 236) : 236 - light * 0.1;
        data[i] = data[i + 1] = data[i + 2] = Math.max(0, Math.min(255, rough));
        data[i + 3] = 255;
      }
    }), { srgb: false, repeat: [1, 1] }),
    thicknessMap,
  };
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
  const diameter = piece.diameter || 14;
  const depth = piece.depth || 8;
  const sized = WOOD.has(finish) || finish === "rainforest" || WRAP.has(finish);
  const key = sized
    ? `shell:${shell}:${finish}:${diameter}x${depth}:${wood.color ? 1 : 0}`
    : `shell:${shell}:${finish}:${wood.color ? 1 : 0}`;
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
  if (finish === "rainforest" && wood.color) {
    const repeat = shellTileRepeat(piece, 8);
    const mat = new THREE.MeshPhysicalMaterial({
      color: "#ffffff",
      map: cloneRepeat(wood.color, repeat),
      normalMap: cloneRepeat(wood.normal, repeat),
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughnessMap: cloneRepeat(wood.rough, repeat),
      roughness: 0.34,
      metalness: 0.02,
      clearcoat: 0.84,
      clearcoatRoughness: 0.12,
      envMapIntensity: 0.72,
    });
    attachRainforest(mat);
    cache.set(key, mat);
    return mat;
  }
  if (WOOD.has(finish) && wood.color) {
    const spec = species[finish];
    const repeat = shellTileRepeat(piece, 8);
    const mat = new THREE.MeshPhysicalMaterial({
      color: spec.color,
      map: cloneRepeat(wood.color, repeat),
      normalMap: cloneRepeat(wood.normal, repeat),
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughnessMap: cloneRepeat(wood.rough, repeat),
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
  const repeat = shellTileRepeat(piece, maps.tile || 3);
  const map = cloneRepeat(maps.map, repeat);
  const normalMap = cloneRepeat(maps.normalMap, repeat);
  const roughnessMap = cloneRepeat(maps.roughnessMap, repeat);
  if (finish === "oyster-black-pearl") {
    const mat = new THREE.MeshPhysicalMaterial({
      color: "#ffffff",
      map,
      normalMap,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughnessMap,
      roughness: 0.22,
      metalness: 0.12,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      iridescence: 0.5,
      iridescenceIOR: 1.2,
      iridescenceThicknessRange: [80, 400],
      iridescenceThicknessMap: maps.thicknessMap ? cloneRepeat(maps.thicknessMap, repeat) : null,
      envMapIntensity: 1.05,
    });
    attachWrapSeam(mat, diameter);
    cache.set(key, mat);
    return mat;
  }
  if (finish === "copper-mist") {
    const mat = new THREE.MeshPhysicalMaterial({
      color: "#ffffff",
      map,
      normalMap,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughnessMap,
      roughness: 0.3,
      metalness: 0.46,
      clearcoat: 0.94,
      clearcoatRoughness: 0.1,
      envMapIntensity: 1,
    });
    attachWrapSeam(mat, diameter);
    cache.set(key, mat);
    return mat;
  }
  if (finish === "finishply-dark") {
    const mat = new THREE.MeshPhysicalMaterial({
      color: "#ffffff",
      map,
      normalMap,
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughnessMap,
      roughness: 0.2,
      metalness: 0.08,
      clearcoat: 0.96,
      clearcoatRoughness: 0.06,
      envMapIntensity: 0.88,
    });
    attachWrapSeam(mat, diameter);
    cache.set(key, mat);
    return mat;
  }
  const mat = new THREE.MeshPhysicalMaterial({
    color: "#ffffff",
    map,
    normalMap,
    roughnessMap,
    roughness: 0.34,
    metalness: 0.04,
    clearcoat: 0.4,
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
