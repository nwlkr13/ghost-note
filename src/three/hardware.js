import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const cache = new Map();
const Y = new THREE.Vector3(0, 1, 0);

function cached(key, build) {
  if (!cache.has(key)) cache.set(key, build());
  return cache.get(key);
}

function roundedRect(w, h, r) {
  const shape = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const rr = Math.max(0.02, Math.min(r, hw - 0.01, hh - 0.01));
  shape.moveTo(-hw + rr, -hh);
  shape.lineTo(hw - rr, -hh);
  shape.absarc(hw - rr, -hh + rr, rr, -Math.PI / 2, 0, false);
  shape.lineTo(hw, hh - rr);
  shape.absarc(hw - rr, hh - rr, rr, 0, Math.PI / 2, false);
  shape.lineTo(-hw + rr, hh);
  shape.absarc(-hw + rr, hh - rr, rr, Math.PI / 2, Math.PI, false);
  shape.lineTo(-hw, -hh + rr);
  shape.absarc(-hw + rr, -hh + rr, rr, Math.PI, Math.PI * 1.5, false);
  return shape;
}

function plate(w, h, d, r = 0.12) {
  const geo = new THREE.ExtrudeGeometry(roundedRect(w, h, r), {
    depth: d,
    bevelEnabled: true,
    bevelThickness: Math.min(0.05, d * 0.22),
    bevelSize: Math.min(0.045, r * 0.45),
    bevelSegments: 2,
    curveSegments: 5,
  });
  geo.translate(0, 0, -d / 2);
  return geo;
}

function extruded(shape, d, bevel = 0.04) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: d,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.8,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.translate(0, 0, -d / 2);
  return geo;
}

function teardropShape(w, h) {
  const shape = new THREE.Shape();
  shape.moveTo(0, h / 2);
  shape.bezierCurveTo(w * 0.62, h * 0.22, w * 0.42, -h * 0.25, 0, -h / 2);
  shape.bezierCurveTo(-w * 0.42, -h * 0.25, -w * 0.62, h * 0.22, 0, h / 2);
  return shape;
}

function ellipseShape(w, h) {
  const shape = new THREE.Shape();
  shape.absellipse(0, 0, w / 2, h / 2, 0, Math.PI * 2, false, 0);
  return shape;
}

function diamondShape(w, h) {
  const shape = new THREE.Shape();
  shape.moveTo(0, h / 2);
  shape.lineTo(w / 2, 0);
  shape.lineTo(0, -h / 2);
  shape.lineTo(-w / 2, 0);
  shape.closePath();
  return shape;
}

function tube(radius, length, sides = 12) {
  const body = new THREE.CylinderGeometry(radius, radius, Math.max(0.2, length - radius * 1.2), sides);
  const capA = new THREE.SphereGeometry(radius, sides, 8);
  capA.translate(0, length / 2 - radius * 0.15, 0);
  const capB = capA.clone();
  capB.translate(0, -length + radius * 0.3, 0);
  return mergeGeometries([body, capA, capB]);
}

export function lugLayout(style, depth) {
  if (style === "turret" || style === "mini" || style === "streamlined") {
    const h = style === "mini" ? 0.46 : style === "turret" ? 0.62 : 1.35;
    const inset = style === "streamlined" ? 0.85 : 0.42;
    return { pairs: true, height: h, offsets: [depth / 2 - inset, -depth / 2 + inset] };
  }
  const spans = {
    imperial: Math.min(depth * 0.72, depth - 1.4),
    phonic: Math.min(depth * 0.78, depth - 1.1),
    cast: Math.min(depth * 0.64, depth - 1.5),
    tube: Math.min(3.1, depth * 0.58),
    "brady-tube": Math.min(3.5, depth * 0.62),
    "diamond-tube": Math.min(3.3, depth * 0.6),
    "bread-butter": 1.7,
    streamline: 2.35,
  };
  return { pairs: false, height: Math.max(0.8, spans[style] || depth * 0.55), offsets: [0] };
}

export function lugGeometry(style, depth) {
  const { height } = lugLayout(style, depth);
  const key = `lug:${style}:${height.toFixed(2)}`;
  return cached(key, () => {
    if (style === "mini") return plate(0.42, height, 0.34, 0.1);
    if (style === "turret") {
      const pts = [
        new THREE.Vector2(0.16, -height / 2),
        new THREE.Vector2(0.24, -height / 2 + 0.06),
        new THREE.Vector2(0.2, 0),
        new THREE.Vector2(0.23, height / 2 - 0.08),
        new THREE.Vector2(0.16, height / 2),
      ];
      return new THREE.LatheGeometry(pts, 16);
    }
    if (style === "streamlined") return extruded(teardropShape(0.62, height), 0.36, 0.045);
    if (style === "bread-butter") return extruded(ellipseShape(0.92, height), 0.46, 0.07);
    if (style === "streamline") return tube(0.28, height, 14);
    if (style === "tube") return tube(0.22, height, 12);
    if (style === "brady-tube") return plate(0.62, height, 0.4, 0.16);
    if (style === "diamond-tube") return extruded(diamondShape(0.55, height), 0.42, 0.05);
    if (style === "imperial") {
      const body = plate(0.92, height, 0.4, 0.28);
      const boss = extruded(ellipseShape(0.72, Math.min(1.15, height * 0.28)), 0.22, 0.04);
      boss.translate(0, 0, 0.22);
      return mergeGeometries([body, boss]);
    }
    if (style === "phonic") {
      const body = plate(0.7, height, 0.34, 0.1);
      const ridge = plate(0.28, height * 0.55, 0.12, 0.06);
      ridge.translate(0, 0, 0.2);
      return mergeGeometries([body, ridge]);
    }
    const body = plate(0.72, height, 0.4, 0.16);
    const block = plate(0.98, Math.min(1.05, height * 0.32), 0.22, 0.08);
    block.translate(0, 0, 0.24);
    return mergeGeometries([body, block]);
  });
}

export function clawGeometry() {
  return cached("claw", () => {
    const stem = plate(0.28, 0.85, 0.22, 0.06);
    const cap = plate(0.62, 0.16, 0.22, 0.04);
    cap.translate(0.16, 0.42, 0);
    const lip = plate(0.16, 0.32, 0.18, 0.04);
    lip.translate(0.42, 0.22, 0);
    return mergeGeometries([stem, cap, lip]);
  });
}

export function nutGeometry() {
  return cached("nut", () => new THREE.CylinderGeometry(0.13, 0.13, 0.1, 6));
}

export function washerGeometry() {
  return cached("washer", () => new THREE.CylinderGeometry(0.16, 0.16, 0.035, 10));
}

export function rodGeometry(length) {
  const key = `rod:${length.toFixed(2)}`;
  return cached(key, () => new THREE.CylinderGeometry(0.055, 0.055, length, 8));
}

function mesh(geo, material, x, y, z) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

export function makeThrowoff(material) {
  const g = new THREE.Group();
  g.add(mesh(plate(1.15, 0.72, 0.16, 0.08), material, 0, 0, 0));
  const cam = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.22, 12), material);
  cam.rotation.x = Math.PI / 2;
  cam.position.set(0.15, 0.05, 0.16);
  cam.castShadow = true;
  g.add(cam);
  const lever = mesh(plate(1.25, 0.14, 0.1, 0.05), material, 0.85, 0.28, 0.12);
  lever.rotation.z = -0.35;
  g.add(lever);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), material);
  knob.position.set(1.45, 0.55, 0.12);
  g.add(knob);
  return g;
}

export function makeThreePoint(material) {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.42);
  shape.lineTo(0.38, -0.32);
  shape.lineTo(-0.38, -0.32);
  shape.closePath();
  g.add(mesh(extruded(shape, 0.14, 0.03), material, 0, 0, 0));
  [-0.22, 0.22].forEach((x) => {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.28, 8), material);
    pin.rotation.x = Math.PI / 2;
    pin.position.set(x, -0.18, 0.08);
    g.add(pin);
  });
  const lever = mesh(plate(0.9, 0.12, 0.08, 0.04), material, 0.55, 0.15, 0.1);
  lever.rotation.z = 0.4;
  g.add(lever);
  return g;
}

export function makeFloatingFrame(radius, material) {
  const g = new THREE.Group();
  const bar = (y) => mesh(plate(radius * 1.15, 0.1, 0.1, 0.03), material, 0, y, 0);
  g.add(bar(0));
  g.add(bar(-0.42));
  const side = mesh(plate(0.1, 0.52, 0.1, 0.03), material, radius * 0.52, -0.21, 0);
  g.add(side);
  const wires = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.012, radius * 1.05, 4), material, 16);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 16; i++) {
    dummy.position.set(0, -0.2, (i - 7.5) * 0.07);
    dummy.rotation.z = Math.PI / 2;
    dummy.updateMatrix();
    wires.setMatrixAt(i, dummy.matrix);
  }
  g.add(wires);
  const lever = makeThrowoff(material);
  lever.position.set(radius * 0.72, -0.1, 0);
  lever.scale.setScalar(0.7);
  g.add(lever);
  return g;
}

export function makeSnareWires(radius, material) {
  const g = new THREE.Group();
  const wires = new THREE.InstancedMesh(new THREE.BoxGeometry(radius * 1.7, 0.02, 0.035), material, 18);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 18; i++) {
    dummy.position.set(0, 0, (i - 8.5) * 0.055);
    dummy.updateMatrix();
    wires.setMatrixAt(i, dummy.matrix);
  }
  g.add(wires);
  g.add(mesh(plate(0.7, 0.08, 0.35, 0.03), material, -radius * 0.72, 0, 0));
  return g;
}

export function makePedal(material, felt) {
  const g = new THREE.Group();
  const board = mesh(plate(1.15, 0.12, 4.2, 0.06), material, 0, 0.35, 1.4);
  board.rotation.x = -0.22;
  g.add(board);
  g.add(mesh(plate(1.3, 0.1, 0.9, 0.05), material, 0, 0.08, -0.55));
  const beaterArm = mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 8), material, 0, 1.7, -0.15);
  beaterArm.rotation.x = 0.25;
  g.add(beaterArm);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), felt);
  head.scale.set(1, 1, 0.45);
  head.position.set(0, 3.15, 0.55);
  head.castShadow = true;
  g.add(head);
  const spring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 6, 14), material);
  spring.position.set(0.35, 1.1, -0.2);
  g.add(spring);
  return g;
}

export function makeSpur(material) {
  const g = new THREE.Group();
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 4.2, 8), material);
  leg.position.y = -1.6;
  leg.castShadow = true;
  g.add(leg);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), material);
  tip.position.y = -3.7;
  g.add(tip);
  g.add(mesh(plate(0.55, 0.7, 0.28, 0.06), material, 0, 0.55, 0.12));
  return g;
}

export function makeStand(height, reach, material) {
  const g = new THREE.Group();
  const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, height * 0.62, 10), material);
  upper.position.y = height * 0.69;
  upper.castShadow = true;
  g.add(upper);
  const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, height * 0.42, 10), material);
  lower.position.y = height * 0.21;
  lower.castShadow = true;
  g.add(lower);
  const knuckle = mesh(plate(0.55, 0.28, 0.55, 0.06), material, 0, height * 0.4, 0);
  g.add(knuckle);
  const len = Math.hypot(reach, height * 0.38);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, len, 8), material);
    const dir = new THREE.Vector3(Math.cos(a) * reach, -height * 0.38, Math.sin(a) * reach).normalize();
    leg.quaternion.setFromUnitVectors(Y, dir);
    leg.position.set(Math.cos(a) * reach * 0.48, height * 0.2, Math.sin(a) * reach * 0.48);
    leg.castShadow = true;
    g.add(leg);
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), material);
    foot.position.set(Math.cos(a) * reach, 0.08, Math.sin(a) * reach);
    g.add(foot);
  }
  return g;
}

export function makeFeltWasher(felt) {
  const washer = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 12), felt);
  washer.castShadow = true;
  return washer;
}

export function makeTomPost(material, height) {
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, height, 10), material);
  post.castShadow = true;
  g.add(post);
  const lock = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.22, 12), material);
  lock.position.y = height * 0.15;
  g.add(lock);
  g.add(mesh(plate(0.7, 0.45, 0.28, 0.06), material, 0, height * 0.35, 0.2));
  return g;
}

export function makeArm(material) {
  const g = new THREE.Group();
  const vertical = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 3.2, 8), material);
  vertical.castShadow = true;
  g.add(vertical);
  const horizontal = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 4.2, 8), material);
  horizontal.rotation.z = Math.PI / 2;
  horizontal.position.y = 1.5;
  horizontal.castShadow = true;
  g.add(horizontal);
  const joint = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), material);
  joint.position.y = 1.5;
  g.add(joint);
  const lock = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.18, 10), material);
  lock.position.y = -1.3;
  g.add(lock);
  return g;
}

export function makeRail(material, width) {
  const g = new THREE.Group();
  g.add(mesh(plate(width, 0.22, 0.28, 0.06), material, 0, 0, 0));
  [-1, 1].forEach((side) => {
    const clamp = mesh(plate(0.45, 0.55, 0.4, 0.06), material, side * width * 0.32, 0.15, 0);
    g.add(clamp);
  });
  return g;
}

export function makeFloorBracket(material) {
  return mesh(plate(0.48, 0.7, 0.32, 0.08), material, 0, 0, 0);
}

export function makeLeg(material, length) {
  const g = new THREE.Group();
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, length, 8), material);
  tube.castShadow = true;
  g.add(tube);
  const foot = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), material);
  foot.position.y = -length / 2;
  g.add(foot);
  return g;
}

export function badgeGeometry(kind) {
  return cached(`badge:${kind}`, () => {
    let shape;
    if (kind === "round") {
      shape = new THREE.Shape();
      shape.absarc(0, 0, 0.72, 0, Math.PI * 2, false);
    } else if (kind === "hex") {
      shape = new THREE.Shape();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        const x = Math.cos(a) * 0.62;
        const y = Math.sin(a) * 0.62;
        if (i === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
      }
      shape.closePath();
    } else if (kind === "keystone") {
      shape = new THREE.Shape();
      shape.moveTo(-0.55, 0.42);
      shape.lineTo(0.55, 0.42);
      shape.lineTo(0.36, -0.5);
      shape.lineTo(-0.36, -0.5);
      shape.closePath();
    } else if (kind === "cloud") {
      shape = new THREE.Shape();
      shape.moveTo(-0.9, 0.05);
      shape.bezierCurveTo(-0.9, 0.55, -0.4, 0.6, -0.2, 0.15);
      shape.bezierCurveTo(-0.05, 0.7, 0.25, 0.7, 0.35, 0.12);
      shape.bezierCurveTo(0.7, 0.55, 0.95, 0.2, 0.85, -0.05);
      shape.bezierCurveTo(0.5, -0.35, -0.5, -0.35, -0.9, 0.05);
    } else if (kind === "oval") {
      shape = ellipseShape(1.5, 0.9);
    } else {
      shape = roundedRect(1.55, 0.56, 0.12);
    }
    return extruded(shape, 0.07, 0.02);
  });
}
