import * as THREE from "three";
import {
  badgeGeometry,
  clawGeometry,
  lugGeometry,
  lugLayout,
  makeArm,
  makeFeltWasher,
  makeFloatingFrame,
  makeFloorBracket,
  makeLeg,
  makePedal,
  makeRail,
  makeSnareWires,
  makeSpur,
  makeStand,
  makeThreePoint,
  makeThrowoff,
  makeTomPost,
  nutGeometry,
  rodGeometry,
  washerGeometry,
} from "./hardware.js";
import { cymbalMaterial, feltMaterial, headMaterial, hoopMaterial, metalMaterial, shellMaterial } from "./materials.js";

const Y = new THREE.Vector3(0, 1, 0);

function lathe(radius, points, segments = 64) {
  const pts = points.map(([x, y]) => new THREE.Vector2(radius + x, y));
  return new THREE.LatheGeometry(pts, segments);
}

function remapShellUv(geo) {
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const span = maxY - minY || 1;
  for (let i = 0; i < uv.count; i++) {
    uv.setY(i, (pos.getY(i) - minY) / span);
  }
  uv.needsUpdate = true;
  return geo;
}

function shellGeometry(radius, depth, edge) {
  const h = depth / 2;
  const lip = edge === "round" ? 0.28 : 0.06;
  const wall = 0.18;
  return remapShellUv(lathe(0, [
    [radius - wall, -h + 0.05],
    [radius - lip, -h + 0.16],
    [radius - 0.02, -h + 0.42],
    [radius, -h + 0.7],
    [radius, h - 0.7],
    [radius - 0.02, h - 0.42],
    [radius - lip, h - 0.16],
    [radius - wall, h - 0.05],
    [radius - wall - 0.12, h - 0.12],
    [radius - wall - 0.12, -h + 0.12],
  ]));
}

function hoopGeometry(radius, style) {
  const profiles = {
    triple: [
      [0.02, 0.22], [0.22, 0.2], [0.3, 0.14], [0.3, 0.08], [0.16, 0.06], [0.16, 0.0],
      [0.26, -0.02], [0.26, -0.1], [0.14, -0.12], [0.14, -0.18], [0.28, -0.2], [0.28, -0.26], [0.02, -0.26],
    ],
    flange: [
      [0.02, 0.16], [0.22, 0.16], [0.26, 0.1], [0.26, 0.04], [0.12, 0.02], [0.12, -0.04],
      [0.26, -0.06], [0.26, -0.16], [0.02, -0.16],
    ],
    extended: [
      [0.04, 0.18], [0.34, 0.16], [0.36, 0.08], [0.14, 0.04], [0.14, -0.06], [0.36, -0.1], [0.36, -0.18], [0.04, -0.18],
    ],
    diecast: [
      [0.04, 0.26], [0.32, 0.24], [0.38, 0.12], [0.38, -0.16], [0.28, -0.24], [0.04, -0.24],
    ],
    wood: [
      [0.02, 0.36], [0.28, 0.32], [0.46, 0.16], [0.46, -0.16], [0.28, -0.32], [0.02, -0.36],
    ],
  };
  return lathe(radius, profiles[style] || profiles.triple, 72);
}

function headGeometry(radius) {
  const pts = [];
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = Math.max(0.02, radius * 0.985 * t);
    const crown = 0.14 * (1 - t * t);
    pts.push(new THREE.Vector2(r, crown));
  }
  return new THREE.LatheGeometry(pts, 56);
}

function placeAround(mesh, count, radius, y) {
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + 0.25;
    dummy.position.set(Math.cos(a) * radius, y, Math.sin(a) * radius);
    dummy.rotation.set(0, Math.PI / 2 - a, 0);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
}

function addLugs(group, piece, build, radius, depth) {
  if (build.lug === "chassis") return;
  const metal = metalMaterial(build.hardware || "chrome", build.lug === "brady-tube" ? 0.28 : 0.14);
  const layout = lugLayout(build.lug, depth);
  const geo = lugGeometry(build.lug, depth);
  const mesh = new THREE.InstancedMesh(geo, metal, piece.lugs * layout.offsets.length);
  mesh.castShadow = true;
  const dummy = new THREE.Object3D();
  const r = radius + 0.26;
  let index = 0;
  for (let i = 0; i < piece.lugs; i++) {
    const a = (i / piece.lugs) * Math.PI * 2 + 0.25;
    layout.offsets.forEach((y) => {
      dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      dummy.rotation.set(0, Math.PI / 2 - a, build.lug === "streamlined" && y < 0 ? Math.PI : 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
      index += 1;
    });
  }
  mesh.instanceMatrix.needsUpdate = true;
  group.add(mesh);
}

function addRods(group, piece, build, radius, depth) {
  if (build.lug === "chassis") return;
  const metal = metalMaterial(build.hardware || "chrome", 0.12);
  const count = piece.lugs;
  const rods = new THREE.InstancedMesh(rodGeometry(depth + 0.55), metal, count);
  const nuts = new THREE.InstancedMesh(nutGeometry(), metal, count * 2);
  const washers = new THREE.InstancedMesh(washerGeometry(), metal, count * 2);
  const dummy = new THREE.Object3D();
  const r = radius + 0.2;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + 0.25;
    dummy.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    rods.setMatrixAt(i, dummy.matrix);
    [depth / 2 + 0.12, -depth / 2 - 0.12].forEach((y, k) => {
      dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      dummy.updateMatrix();
      nuts.setMatrixAt(i * 2 + k, dummy.matrix);
      dummy.position.y = y + (y > 0 ? 0.08 : -0.08);
      dummy.updateMatrix();
      washers.setMatrixAt(i * 2 + k, dummy.matrix);
    });
  }
  rods.instanceMatrix.needsUpdate = true;
  nuts.instanceMatrix.needsUpdate = true;
  washers.instanceMatrix.needsUpdate = true;
  rods.castShadow = true;
  group.add(rods, nuts, washers);
}

function addHoop(group, radius, y, style, build, claws) {
  const mesh = new THREE.Mesh(hoopGeometry(radius, style), hoopMaterial(build, style));
  mesh.position.y = y;
  mesh.castShadow = true;
  group.add(mesh);
  if (style !== "wood" || !claws) return;
  const metal = metalMaterial(build.hardware || "chrome", 0.16);
  const inst = new THREE.InstancedMesh(clawGeometry(), metal, claws);
  placeAround(inst, claws, radius + 0.42, y);
  inst.castShadow = true;
  group.add(inst);
}

function addBadge(group, build, radius, depth) {
  if (!build.badge || build.badge === "none") return;
  const mat = metalMaterial(build.hardware === "brass" ? "brass" : "nickel", 0.34);
  const mesh = new THREE.Mesh(badgeGeometry(build.badge), mat);
  const a = 0.35;
  mesh.position.set(Math.sin(a) * (radius + 0.12), depth * 0.02, Math.cos(a) * (radius + 0.12));
  mesh.lookAt(0, mesh.position.y, 0);
  group.add(mesh);
}

function addStrainer(group, build, radius, depth) {
  const metal = metalMaterial(build.hardware || "chrome", 0.18);
  if (build.strainer === "floating") {
    const frame = makeFloatingFrame(radius, metal);
    frame.position.y = -depth / 2 - 0.55;
    group.add(frame);
    return;
  }
  if (build.strainer === "three-point") {
    const plate = makeThreePoint(metal);
    plate.position.set(radius + 0.2, -depth * 0.22, 0);
    plate.rotation.y = Math.PI / 2;
    group.add(plate);
  } else {
    const lever = makeThrowoff(metal);
    lever.position.set(radius + 0.15, -depth * 0.12, 0);
    lever.rotation.y = Math.PI / 2;
    group.add(lever);
  }
  const wires = makeSnareWires(radius, metalMaterial("chrome", 0.35));
  wires.position.y = -depth / 2 - 0.28;
  group.add(wires);
}

function addRing(group, radius, y, material, tube = 0.07) {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 8, 48), material);
  mesh.rotation.x = Math.PI / 2;
  mesh.position.y = y;
  mesh.castShadow = true;
  group.add(mesh);
}

function makeDrum(piece, build, playKey) {
  const local = {
    ...build,
    shell: piece.shell || build.shell,
    finish: piece.finish || build.finish,
    strainer: piece.strainer || build.strainer,
    hardware: piece.hardware || build.hardware,
  };
  const radius = piece.diameter / 2;
  const depth = piece.depth;
  const group = new THREE.Group();
  group.name = piece.role;
  group.userData.play = {
    key: playKey,
    kind: piece.role === "rack" || piece.role === "floor" ? "tom" : piece.role,
    diameter: piece.diameter,
    depth: piece.depth,
  };

  if (local.lug === "chassis") {
    const shell = new THREE.Mesh(shellGeometry(radius * 0.9, depth * 0.7, "sharp"), shellMaterial(local, piece));
    shell.castShadow = true;
    group.add(shell);
    addHoop(group, radius, depth * 0.52, "diecast", local);
    const chassis = new THREE.Mesh(lathe(0, [
      [radius + 0.05, -0.28],
      [radius + 0.22, -0.18],
      [radius + 0.28, 0],
      [radius + 0.22, 0.18],
      [radius + 0.05, 0.28],
    ], 64), metalMaterial("chrome", 0.14));
    chassis.position.y = -depth * 0.38;
    chassis.castShadow = true;
    group.add(chassis);
    const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.11, depth * 0.95, 10), metalMaterial("chrome", 0.12), piece.lugs);
    placeAround(posts, piece.lugs, radius + 0.02, 0.05);
    posts.castShadow = true;
    group.add(posts);
    const head = new THREE.Mesh(headGeometry(radius * 0.9), headMaterial(local.head));
    head.position.y = depth * 0.52;
    group.add(head);
    addStrainer(group, local, radius, depth);
    return group;
  }

  const shell = new THREE.Mesh(shellGeometry(radius, depth, build.edge || "sharp"), shellMaterial(local, piece));
  shell.castShadow = true;
  shell.receiveShadow = true;
  group.add(shell);
  if (build.rings) {
    const ringMetal = metalMaterial(local.hardware, 0.4);
    addRing(group, radius + 0.02, depth * 0.36, ringMetal);
    addRing(group, radius + 0.02, -depth * 0.36, ringMetal);
  }
  if (build.bead) addRing(group, radius + 0.05, 0, metalMaterial("nickel", 0.26), 0.08);
  addHoop(group, radius, depth / 2 + 0.08, piece.hoop, local, piece.lugs);
  addHoop(group, radius, -depth / 2 - 0.08, piece.hoop === "wood" ? "triple" : piece.hoop, local);
  const head = new THREE.Mesh(headGeometry(radius), headMaterial(local.head));
  head.position.y = depth / 2 + 0.02;
  group.add(head);
  addLugs(group, piece, local, radius, depth);
  addRods(group, piece, local, radius, depth);
  addBadge(group, local, radius, depth);
  if (piece.role === "snare") addStrainer(group, local, radius, depth);
  return group;
}

function cymbalGeometry(diameter) {
  const radius = diameter / 2;
  const bell = Math.max(0.9, radius * 0.18);
  const pts = [
    new THREE.Vector2(0.05, 0.22),
    new THREE.Vector2(bell * 0.4, 0.48),
    new THREE.Vector2(bell, 0.3),
    new THREE.Vector2(bell + 0.3, 0.16),
    new THREE.Vector2(radius * 0.55, 0.1),
    new THREE.Vector2(radius * 0.82, 0.05),
    new THREE.Vector2(radius * 0.95, -0.02),
    new THREE.Vector2(radius, -0.09),
  ];
  return new THREE.LatheGeometry(pts, 80);
}

function cymbalMesh(diameter, finish, play) {
  const mesh = new THREE.Mesh(cymbalGeometry(diameter), cymbalMaterial(finish));
  mesh.userData.play = play;
  mesh.castShadow = true;
  return mesh;
}

function placeCymbals(group, spec, hardware, spread = 16, finish = "traditional") {
  if (!spec) return;
  const metal = metalMaterial(hardware, 0.16);
  const felt = feltMaterial();
  const stands = [];
  if (spec.hat) stands.push({ role: "hat", x: -spread, z: spread * 0.55, sizes: [spec.hat, spec.hat], gap: 1.15, h: 20, hat: true });
  if (spec.crash) stands.push({ role: "crash", x: -spread * 1.02, z: spread * 0.05, sizes: [spec.crash], h: 28, tilt: 0.55 });
  if (spec.ride) stands.push({ role: "ride", x: spread, z: -spread * 0.28, sizes: [spec.ride], h: 24, tilt: 0.12 });
  stands.forEach((standSpec) => {
    const stand = makeStand(standSpec.h, 7.5, metal);
    stand.position.set(standSpec.x, 0, standSpec.z);
    standSpec.sizes.forEach((size, i) => {
      const play = { key: standSpec.role, kind: standSpec.role, diameter: size };
      const cymbal = cymbalMesh(size, finish, play);
      cymbal.position.y = standSpec.h - i * (standSpec.gap || 0);
      cymbal.rotation.x = -(standSpec.tilt || 0);
      stand.add(cymbal);
      const feltWasher = makeFeltWasher(felt);
      feltWasher.position.y = cymbal.position.y - 0.12;
      stand.add(feltWasher);
    });
    if (standSpec.hat) {
      const clutch = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.7, 10), metal);
      clutch.position.y = standSpec.h - 0.55;
      stand.add(clutch);
    }
    group.add(stand);
  });
}

function placeDrum(group, drum, x, y, z) {
  drum.position.set(x, y + drum.userData.depth / 2, z);
  group.add(drum);
}

function orient(object, from, to) {
  const delta = to.clone().sub(from);
  const length = delta.length() || 1;
  const dir = delta.multiplyScalar(1 / length);
  object.quaternion.setFromUnitVectors(Y, dir);
  object.position.copy(from).add(dir.multiplyScalar(length / 2));
}

export function createKitObject(kit) {
  const build = kit.build;
  const root = new THREE.Group();
  if (!build) return root;
  root.name = `${kit.make} ${kit.model}`;
  const metal = metalMaterial(build.hardware || "chrome", 0.16);
  const felt = feltMaterial();

  if (build.kind === "cymbals") {
    placeCymbals(root, build.cymbals, build.hardware || "nickel", 16, build.cymbal || "traditional");
    return root;
  }

  if (build.kind === "snare") {
    const piece = build.pieces[0];
    const drum = makeDrum(piece, build, "snare");
    drum.userData.depth = piece.depth;
    const standMetal = metalMaterial(build.hoopMetal || build.hardware || "chrome", 0.16);
    const stand = makeStand(16, 8, standMetal);
    root.add(stand);
    drum.position.y = 16.15 + piece.depth / 2;
    root.add(drum);
    return root;
  }

  const bass = build.pieces.find((p) => p.role === "bass");
  const racks = build.pieces.filter((p) => p.role === "rack");
  const floors = build.pieces.filter((p) => p.role === "floor");
  const snare = build.pieces.find((p) => p.role === "snare");
  const bassRadius = bass.diameter / 2;

  const drum = makeDrum(bass, build, "bass");
  drum.userData.depth = bass.depth;
  drum.rotation.x = Math.PI / 2;
  drum.position.set(0, bassRadius + 0.6, 0);
  root.add(drum);

  const pedal = makePedal(metal, felt);
  pedal.position.set(0.4, 0, bass.depth / 2 + 0.4);
  root.add(pedal);
  [-1, 1].forEach((side) => {
    const spur = makeSpur(metal);
    spur.position.set(side * (bassRadius - 0.4), bassRadius * 0.55, -bass.depth * 0.15);
    spur.rotation.z = side * 0.7;
    spur.rotation.x = 0.25;
    root.add(spur);
  });

  const tomBase = bassRadius * 2 + 0.6;
  racks.forEach((piece, i) => {
    const tom = makeDrum(piece, build, `tom-${i}`);
    tom.userData.depth = piece.depth;
    const spread = racks.length === 1 ? -bass.diameter * 0.08 : (i === 0 ? -1 : 1) * bass.diameter * 0.2;
    placeDrum(root, tom, spread, tomBase, -1.2);
    if (build.mount === "rail" && i === 0) {
      const rail = makeRail(metal, bass.diameter * 0.7);
      rail.position.set(0, tomBase - 0.15, 0.2);
      root.add(rail);
    } else if (build.mount === "post") {
      const post = makeTomPost(metal, piece.depth + 1.6);
      post.position.set(spread * 0.25, tomBase + piece.depth * 0.2, 0.5);
      root.add(post);
    } else if (build.mount === "arm") {
      const arm = makeArm(metal);
      arm.position.set(spread * 0.35, tomBase + piece.depth * 0.15, 0.2);
      arm.rotation.y = spread > 0 ? -0.4 : 0.4;
      root.add(arm);
    }
  });

  floors.forEach((piece, i) => {
    const tom = makeDrum(piece, build, `tom-${racks.length + i}`);
    tom.userData.depth = piece.depth;
    const side = floors.length === 1 || i === floors.length - 1 ? 1 : -1;
    const x = side * (bassRadius + piece.diameter / 2 + 2.2);
    const z = 1.6;
    const bottom = 1.1;
    placeDrum(root, tom, x, bottom, z);
    const shellR = piece.diameter / 2;
    for (let n = 0; n < 3; n++) {
      const a = (n / 3) * Math.PI * 2 + 0.5;
      const top = new THREE.Vector3(
        x + Math.cos(a) * (shellR + 0.45),
        bottom + piece.depth * 0.78,
        z + Math.sin(a) * (shellR + 0.45),
      );
      const foot = new THREE.Vector3(
        x + Math.cos(a) * (shellR + 3.6),
        0.12,
        z + Math.sin(a) * (shellR + 3.6),
      );
      const length = top.distanceTo(foot);
      const leg = makeLeg(metal, length);
      leg.userData.length = length;
      orient(leg, top, foot);
      root.add(leg);
      const bracket = makeFloorBracket(metal);
      bracket.position.copy(top);
      bracket.lookAt(x, top.y, z);
      root.add(bracket);
    }
  });

  if (snare) {
    const snareDrum = makeDrum(snare, build, "snare");
    snareDrum.userData.depth = snare.depth;
    const sx = -(bassRadius + 2);
    const sz = bassRadius + 8;
    const stand = makeStand(15, 7.2, metal);
    stand.position.set(sx, 0, sz);
    root.add(stand);
    snareDrum.position.set(sx, 15.15 + snare.depth / 2, sz);
    root.add(snareDrum);
  }

  placeCymbals(root, build.cymbals, build.hardware, bassRadius + 7, build.cymbal || "traditional");
  return root;
}
