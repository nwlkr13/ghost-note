import { Component, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { ContactShadows, OrbitControls, useTexture } from "@react-three/drei";
import * as THREE from "three";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";
import hdriUrl from "../assets/hdri/studio_small_03_1k.hdr?url";
import { createKitObject } from "../three/kitFactory.js";
import { registerWoodMaps, woodTextureUrls } from "../three/materials.js";

class ViewerError extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed) return this.props.fallback;
    return this.props.children;
  }
}

function Studio() {
  const { scene, gl } = useThree();
  useLayoutEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    pmrem.compileEquirectangularShader();
    let disposed = false;
    let envMap = null;
    new RGBELoader().load(hdriUrl, (hdr) => {
      const target = pmrem.fromEquirectangular(hdr);
      hdr.dispose();
      if (disposed) {
        target.dispose();
        return;
      }
      envMap = target.texture;
      scene.environment = envMap;
      scene.environmentIntensity = 0.72;
    });
    return () => {
      disposed = true;
      envMap?.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return (
    <>
      <ambientLight intensity={0.12} />
      <hemisphereLight args={["#f2efe6", "#141414", 0.28]} />
      <directionalLight
        position={[12, 22, 14]}
        intensity={1.15}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0004}
        shadow-camera-near={1}
        shadow-camera-far={90}
        shadow-camera-left={-40}
        shadow-camera-right={40}
        shadow-camera-top={40}
        shadow-camera-bottom={-40}
      />
      <directionalLight position={[-10, 8, -6]} intensity={0.6} color="#d6e2ff" />
    </>
  );
}

function Fit({ object, close = false }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls);
  const size = useThree((s) => s.size);
  useLayoutEffect(() => {
    if (!object) return;
    const box = new THREE.Box3().setFromObject(object);
    if (box.isEmpty()) return;
    const center = box.getCenter(new THREE.Vector3());
    const dims = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(dims.x, dims.y, dims.z, 6);
    const fov = (camera.fov * Math.PI) / 180;
    const dist = ((maxDim / 2) / Math.tan(fov / 2)) * (close ? 0.38 : 1.12);
    camera.position.set(center.x + dist * 0.78, center.y + dist * 0.36, center.z + dist * 0.82);
    camera.near = Math.max(0.05, dist / 80);
    camera.far = dist * 12;
    camera.updateProjectionMatrix();
    camera.lookAt(center);
    if (controls) {
      controls.target.copy(center);
      controls.minDistance = maxDim * (close ? 0.12 : 0.45);
      controls.maxDistance = maxDim * (close ? 2.2 : 3.2);
      controls.update();
    }
  }, [object, camera, controls, size.width, size.height, close]);
  return null;
}

let studioFloorMap = null;
function floorTexture() {
  if (studioFloorMap) return studioFloorMap;
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(size, size);
  const data = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
      n = Math.imul(n ^ (n >>> 13), 1274126177);
      const h = ((n ^ (n >>> 16)) >>> 0) / 4294967296;
      const v = 226 + Math.floor((h - 0.5) * 18);
      const i = (y * size + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = v;
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.anisotropy = 4;
  studioFloorMap = tex;
  return tex;
}

function Cove() {
  const floor = floorTexture();
  const wall = { roughness: 0.96, metalness: 0 };
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[220, 220]} />
        <meshStandardMaterial color="#161616" map={floor} roughness={0.94} metalness={0} />
      </mesh>
      <mesh position={[4, 58, -46]} receiveShadow>
        <planeGeometry args={[210, 140]} />
        <meshStandardMaterial color="#1a1a1a" {...wall} />
      </mesh>
      <mesh position={[-52, 58, -6]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[110, 140]} />
        <meshStandardMaterial color="#161616" {...wall} />
      </mesh>
      <mesh position={[64, 58, -36]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[42, 140]} />
        <meshStandardMaterial color="#1c1c1c" {...wall} />
      </mesh>
    </group>
  );
}

function nudge(node) {
  const base = node.userData.restScale || node.scale.x || 1;
  node.userData.restScale = base;
  node.scale.setScalar(base * 1.045);
  const cymbal = node.userData.play && ["hat", "crash", "ride"].includes(node.userData.play.kind);
  const restZ = node.userData.restZ ?? node.rotation.z;
  node.userData.restZ = restZ;
  if (cymbal) node.rotation.z = restZ + 0.14;
  window.setTimeout(() => {
    node.scale.setScalar(base);
    if (cymbal) node.rotation.z = restZ;
  }, 90);
}

function PlaySurface({ object, kit }) {
  const { camera, gl, scene } = useThree();
  const kitRef = useRef(kit);
  kitRef.current = kit;
  useEffect(() => {
    let unsub = () => {};
    let dead = false;
    import("../audio/engine.js").then((mod) => {
      if (dead) return;
      unsub = mod.onPulse((play) => {
        if (play.choked) return;
        object.traverse((node) => {
          const data = node.userData.play;
          if (!data) return;
          const same = data.key === play.key || (play.kind === "hat" && data.kind === "hat" && play.kind === "hat");
          if (same) nudge(node);
        });
      });
    });
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    let down = null;
    const onDown = (event) => {
      down = { x: event.clientX, y: event.clientY };
    };
    const onUp = (event) => {
      if (!down) return;
      const moved = Math.hypot(event.clientX - down.x, event.clientY - down.y);
      down = null;
      if (moved > 8) return;
      const rect = gl.domElement.getBoundingClientRect();
      ndc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      ray.setFromCamera(ndc, camera);
      const hits = ray.intersectObjects(scene.children, true);
      for (const hit of hits) {
        let node = hit.object;
        while (node) {
          if (node.userData && node.userData.play) {
            const velocity = event.shiftKey ? 1 : 0.76 + Math.random() * 0.22;
            import("../audio/engine.js").then((mod) => mod.trigger(kitRef.current, node.userData.play, velocity));
            return;
          }
          node = node.parent;
        }
      }
    };
    gl.domElement.addEventListener("pointerdown", onDown);
    gl.domElement.addEventListener("pointerup", onUp);
    return () => {
      dead = true;
      unsub();
      gl.domElement.removeEventListener("pointerdown", onDown);
      gl.domElement.removeEventListener("pointerup", onUp);
    };
  }, [object, camera, gl, scene]);
  return null;
}

function Stage({ kit, spin, close = false }) {
  const wood = useTexture(woodTextureUrls);
  const object = useMemo(() => {
    registerWoodMaps(wood);
    return createKitObject(kit);
  }, [kit, wood]);
  return (
    <>
      <Studio />
      <primitive object={object} />
      <Cove />
      <ContactShadows position={[0, 0.02, 0]} opacity={0.5} scale={90} blur={2.5} far={22} resolution={512} color="#000000" />
      <OrbitControls
        makeDefault
        enablePan={false}
        autoRotate={spin}
        autoRotateSpeed={spin ? 10 : 1.1}
        enableDamping
      />
      <PlaySurface object={object} kit={kit} />
      <Fit object={object} close={close} />
    </>
  );
}

export default function KitViewer({ kit, fill = false, spin = false, close = false }) {
  const fallback = kit.illustration ? (
    <img
      src={kit.illustration}
      alt={`${kit.make} ${kit.model} illustration`}
      style={{ width: "100%", height: fill ? "100%" : 300, objectFit: "contain" }}
    />
  ) : null;

  return (
    <ViewerError fallback={fallback}>
      <div style={{ ...styles.frame, height: fill ? "100%" : 320 }}>
        <Canvas
          shadows
          dpr={[1, 1.5]}
          camera={{ fov: 32, position: [40, 22, 46] }}
          gl={{
            antialias: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 0.92,
          }}
          onCreated={({ gl }) => {
            gl.shadowMap.enabled = true;
            gl.shadowMap.type = THREE.PCFSoftShadowMap;
          }}
        >
          <color attach="background" args={["#0a0a0a"]} />
          <Stage kit={kit} spin={spin} close={close} />
        </Canvas>
        <div style={styles.hint}>
          DRAG TO ROTATE
          {kit.build && kit.build.representative ? "  ·  REPRESENTATIVE SIZES" : ""}
        </div>
      </div>
    </ViewerError>
  );
}

const styles = {
  frame: {
    position: "relative",
    width: "100%",
    background: "#0a0a0a",
    border: "1px solid #1f1f1f",
    overflow: "hidden",
  },
  hint: {
    position: "absolute",
    left: 12,
    bottom: 10,
    fontFamily: "'Courier New', monospace",
    fontSize: 10,
    letterSpacing: "0.18em",
    color: "#555",
    pointerEvents: "none",
  },
};
