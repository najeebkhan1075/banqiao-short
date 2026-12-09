// Banqiao Dam (1975): Typhoon Nina, extreme rain, 62 dams failed,
// flood across Henan. Memorial tone: no bodies, no jokes, death toll
// stated carefully in narration only. Bridge look values unchanged
// (day az75/el48, golden az6/el7, ink #030303, plum #241726, grain OFF).
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, boxGeo, V, lam, prop, Kit, kitClone } from "./build";
import { beam, ctex, planksHD, grassHD, cloudHD, roofHD } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, splashFx, sparkFx } from "./cast";
import { FPS, D0, SHOTS, camAt, smooth, clamp01, FOREGROUND, ShotDef } from "./story";

const KENNEY = ["tree_oak", "tree_default", "tree_fat", "tree_cone", "tree-high-round", "plant_bushLarge",
  "plant_bush", "hedge", "flower_redA", "flower_yellowA", "flower_purpleA", "grass_large", "grass"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};
const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
const SUN_SHOT: Record<number, { az?: number; el?: number }> = {};
function quadUp(x0: number, x1: number, z0: number, z1: number, u: number, v: number, dy = 0) {
  const y = D0 + dy, g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
};
const bx = (mat: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
  mesh(boxGeo(V(x0, y0, z0), V(x1, y1, z1), 0), mat);
const sph = (mat: THREE.Material, r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
  const m = mesh(new THREE.SphereGeometry(r, 18, 14), mat, x, y, z); m.scale.set(sx, sy, sz); return m;
};
const cyl = (mat: THREE.Material, r0: number, r1: number, h: number, x: number, y: number, z: number, seg = 16) =>
  mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat, x, y, z);
const cableBetween = (mat: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, r = 0.04) => {
  const d = b.clone().sub(a), len = d.length();
  const m = mesh(new THREE.CylinderGeometry(r, r, len, 8), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
};

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private fgs: { o: THREE.Object3D; a: number; b: number }[] = [];
  private land = new THREE.Group(); private damG = new THREE.Group();
  private stormG = new THREE.Group(); private typhoon = new THREE.Group();
  private gaugeG = new THREE.Group(); private gaugeFill: THREE.Mesh | null = null;
  private phoneG = new THREE.Group(); private sandG = new THREE.Group(); private breachG = new THREE.Group();
  private cascadeG = new THREE.Group(); private bucketG = new THREE.Group();
  private floodG = new THREE.Group(); private memorialG = new THREE.Group();
  private rebuiltG = new THREE.Group();
  private reservoir: THREE.Mesh | null = null; private overtop: THREE.Mesh | null = null;
  private torrent: THREE.Mesh | null = null; private floodWater: THREE.Mesh | null = null;
  private rain: THREE.Mesh[] = []; private buckets: THREE.Group[] = [];
  private bucketWater: THREE.Mesh[] = []; private flames: THREE.Mesh[] = [];
  private cascadeSheets: THREE.Mesh[] = []; private spillStreams: THREE.Mesh[] = [];
  private gates: THREE.Mesh[] = []; private warnLamp: THREE.Mesh | null = null;
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph2 = new THREE.Sphere();

  constructor(kit: Kit) {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0.35);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 38, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK); this.clouds.push(m); R.add(m);
    }
    const M = (key: string, color: string) => lam(key, () => ({ color }));
    const cream = M("cream", "#f2e3c2"), white = M("white", "#f7f2e4"), stone = M("stoneGrey", "#b8ab94");
    const steelD = M("steelDark", "#3d444c"), black = M("nearBlack", "#23262e");
    const wood = lam("woodBeam", () => ({ map: beam() }));
    const planks = lam("planksHD", () => ({ map: planksHD() }));
    const glassSolid = M("glassSolid", "#7fb6c9");
    const yellow = M("ochre", "#e8b93a");
    const earth = M("damEarth", "#9a7d55"), earth2 = M("damEarth2", "#8a6f4a"), grassTop = M("damGrass", "#6a9a4c");
    const concrete = M("concrete", "#c9c2b2"), concrete2 = M("concrete2", "#b5ad9c");
    const waterM = M("reservoir", "#2f7fa3"), waterLight = M("waterLight", "#5fb2c9"), foam = M("foam", "#eef6f8");
    const mudWater = M("mudWater", "#4a7d8c");
    const darkCloud = M("stormCloud", "#66707f"), darkCloud2 = M("stormCloud2", "#7d8796");
    const houseCols = ["#e8d9b8", "#d9b48f", "#c9d4dc", "#e3c2a8", "#d8cfae"];
    const makeHouse = (G: THREE.Group, x: number, y: number, z: number, s: number, ci: number) => {
      const hg = new THREE.Group(); hg.position.set(x, y, z); hg.scale.setScalar(s);
      hg.add(bx(M("vHouse" + (ci % 5), houseCols[ci % 5]), -1.7, 0, -1.4, 1.7, 2.6, 1.4));
      const rf = mesh(new THREE.ConeGeometry(2.55, 1.5, 4), lam("vRoof" + (ci % 2), () => ({ map: roofHD(ci % 2 ? "#8f97a8" : "#a34a3a", ci % 2 === 1) })), 0, 3.35, 0);
      rf.rotation.y = Math.PI / 4; rf.scale.set(1.05, 1, 0.85); hg.add(rf);
      for (const wx of [-0.85, 0.85]) hg.add(bx(glassSolid, wx - 0.34, 1.15, 1.4, wx + 0.34, 1.95, 1.5));
      hg.add(bx(wood, -0.4, 0, 1.4, 0.4, 1.55, 1.52));
      G.add(hg); return hg;
    };
    { // land
      const G = this.land, b = new Batch();
      b.add(quadUp(-70, 70, -60, 45, 46, 34, -0.06), lam("bqGrass", () => ({ map: grassHD() })));
      b.build(G, false);
      for (let i = 0; i < 6; i++) {
        const hill = sph(M("bqHill" + (i % 3), ["#7d9c5a", "#8aa868", "#6e8f52"][i % 3]), 15, -46 + i * 18, -5.5, -36 - (i % 2) * 8, 1.25, 0.5, 0.7);
        hill.castShadow = false; G.add(hill);
      }
      const spots: [number, number, number][] = [[-11.5, 5.5, 1], [-15, 9, 1.1], [11.5, 5.5, 1], [15.5, 9.5, 1.1], [-13.5, 13, 0.9], [13.5, 13.5, 0.9], [-18, 4, 1], [18.5, 4.5, 1]];
      spots.forEach(([x, z, s], i) => makeHouse(G, x, 0, z, s, i));
      const b2 = new Batch();
      for (let i = 0; i < 16; i++) {
        const x = -30 + i * 4.1, z = i % 2 ? 7.5 + (i % 3) * 2.4 : -13 - (i % 4) * 2;
        if (Math.abs(x) < 14 && z > 0) continue;
        prop(b2, kit, i % 3 ? "tree_oak" : "tree_fat", x, 0, z, 5.5 + (i % 4));
      }
      b2.build(G, false);
      R.add(G);
    }
    { // main dam
      const G = this.damG;
      G.add(bx(grassTop, -15, 0, -1.5, 15, 1.4, 3.6));
      G.add(bx(earth, -15, 1.4, -1.5, 15, 2.8, 2.5));
      G.add(bx(grassTop, -15, 2.8, -1.5, 15, 4.0, 1.5));
      G.add(bx(grassTop, -15, 4.0, -1.5, 15, 4.28, 0.9));
      G.add(bx(concrete2, -15, 4.28, -0.55, 15, 4.52, 0.75));
      G.add(bx(concrete, -15, 4.52, -1.15, 15, 5.05, -0.8));
      const res = mesh(new THREE.PlaneGeometry(90, 42), waterM, 0, 3.4, -22);
      res.rotation.x = -Math.PI / 2; res.castShadow = false; this.reservoir = res; G.add(res);
      for (let i = 0; i < 10; i++) {
        const wcap = sph(foam, 1, -26 + ((i * 47) % 52), 3.48, -8 - ((i * 23) % 20), 2.2, 0.13, 0.7);
        wcap.castShadow = false; G.add(wcap);
      }
      const river = mesh(new THREE.PlaneGeometry(5.6, 40), mudWater, 0, 0.06, 15);
      river.rotation.x = -Math.PI / 2; river.castShadow = false; G.add(river);
      const slope = bx(grassTop, -15, -2.7, -0.14, 15, 2.7, 0.14);
      slope.position.set(0, 2.05, 2.78); slope.rotation.x = -0.484; G.add(slope);
      const spill = bx(concrete2, -1.15, -2.45, -0.1, 1.15, 2.45, 0.1);
      spill.position.set(0, 2.05, 3.02); spill.rotation.x = -0.484; G.add(spill);
      const spillWater = bx(waterLight, -0.5, -2.45, 0.1, 0.5, 2.45, 0.2);
      spillWater.position.set(0, 2.05, 3.02); spillWater.rotation.x = -0.484; G.add(spillWater);
      for (let i = 0; i < 6; i++) G.add(bx(concrete, -4.6 + i * 1.85 - 0.32, 4.5, -0.75, -4.6 + i * 1.85 + 0.32, 6.6, 0.35));
      G.add(bx(concrete2, -5.3, 6.6, -0.85, 5.3, 7.05, 0.45));
      for (let i = 0; i < 5; i++) {
        const gate = bx(M("gateSteel", "#7a97a8"), -3.68 + i * 1.85 - 0.72, 4.55, -0.55, -3.68 + i * 1.85 + 0.72, 6.45, -0.25);
        this.gates.push(gate); G.add(gate);
        G.add(cyl(yellow, 0.3, 0.3, 0.35, -3.68 + i * 1.85, 7.3, -0.2, 12));
      }
      const ch = new THREE.Group(); ch.position.set(7.6, 4.52, -0.1);
      ch.add(bx(cream, -1.5, 0, -1.1, 1.5, 2.0, 1.1));
      const crf = mesh(new THREE.ConeGeometry(2.3, 1.1, 4), lam("ctrlRoof", () => ({ map: roofHD("#a34a3a", false) })), 0, 2.55, 0);
      crf.rotation.y = Math.PI / 4; crf.scale.set(1.05, 1, 0.8); ch.add(crf);
      ch.add(bx(glassSolid, -1.0, 0.9, 1.1, 1.0, 1.6, 1.2));
      G.add(ch);
      for (const lx of [-9, -6.5, 6.5, 9.5]) {
        G.add(cyl(steelD, 0.07, 0.09, 2.4, lx, 5.7, 0.55, 8));
        G.add(sph(yellow, 0.22, lx, 7.0, 0.55));
      }
      for (let i = 0; i < 26; i++) {
        const sx = -6.2 + i * 0.5, row = i % 2;
        this.sandG.add(sph(M("sandbag" + row, row ? "#a98f62" : "#97805a"), 0.3, sx, 4.68 + row * 0.3, 0.95, 1.25, 0.58, 0.85));
      }
      this.sandG.visible = false; G.add(this.sandG);
      const over = bx(new THREE.MeshBasicMaterial({ color: "#bfe6f2", transparent: true, opacity: 0.75 }), -6.4, 1.2, 1.55, 6.4, 4.6, 1.85);
      over.castShadow = false; over.layers.set(NOINK); over.visible = false; this.overtop = over; G.add(over);
      const tor = bx(new THREE.MeshBasicMaterial({ color: "#9fd4e8", transparent: true, opacity: 0.9 }), -2.4, 0.1, 1.7, 2.4, 4.7, 3.4);
      tor.castShadow = false; tor.layers.set(NOINK); tor.visible = false; this.torrent = tor; G.add(tor);
      for (let i = 0; i < 12; i++) {
        const fb = sph(foam, 0.7, -3.4 + ((i * 53) % 68) / 10, 0.35, 3.6 + ((i * 37) % 30) / 10, 1.5, 0.55, 1);
        fb.castShadow = false; this.breachG.add(fb);
      }
      this.breachG.visible = false; G.add(this.breachG);
      for (let i = 0; i < 5; i++) {
        const st = bx(new THREE.MeshBasicMaterial({ color: "#bfe6f2", transparent: true, opacity: 0.8 }),
          -3.68 + i * 1.85 - 0.55, 0.4, 1.66, -3.68 + i * 1.85 + 0.55, 4.4, 1.9);
        st.castShadow = false; st.layers.set(NOINK); st.visible = false;
        this.spillStreams.push(st); G.add(st);
      }
      R.add(G);
    }
    { // storm + typhoon
      const G = this.stormG;
      for (let i = 0; i < 9; i++) {
        for (let j = 0; j < 3; j++) {
          const cl = sph((i + j) % 2 ? darkCloud : darkCloud2, 2.0 - j * 0.35,
            -22 + i * 5.5 + (j - 1) * 2.3, 14.2 + (i % 3) * 1.8 + (j === 1 ? 0.9 : 0), -22 - (i % 2) * 5, 1.45, 0.72, 1);
          cl.castShadow = false; G.add(cl);
        }
      }
      const rainMat = new THREE.MeshBasicMaterial({ color: "#cfe8f5", transparent: true, opacity: 0.5 });
      for (let i = 0; i < 90; i++) {
        const drop = mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.0, 5), rainMat,
          -17 + ((i * 61) % 340) / 10, 5 + ((i * 47) % 90) / 10, -8 + ((i * 53) % 170) / 10);
        drop.rotation.z = 0.22; drop.castShadow = false; drop.layers.set(NOINK);
        this.rain.push(drop); G.add(drop);
      }
      R.add(G);
      const T = this.typhoon;
      for (let arm = 0; arm < 3; arm++) for (let i = 0; i < 9; i++) {
        const a = arm * 2.1 + i * 0.42, r = 1.6 + i * 1.05;
        const puff = sph(i % 2 ? darkCloud2 : white, 1.5 - i * 0.07, Math.cos(a) * r, 10.6 - i * 0.12, -13 + Math.sin(a) * r * 0.55, 1.6, 0.5, 1);
        puff.castShadow = false; T.add(puff);
      }
      T.add(sph(foam, 1.3, 0, 10.8, -13, 1.4, 0.45, 1));
      T.visible = false; R.add(T);
    }
    { // rain gauge
      const G = this.gaugeG;
      G.add(bx(wood, -0.9, 0, -0.9, 0.9, 0.35, 0.9));
      const tube = cyl(new THREE.MeshPhongMaterial({ color: "#bfe6f2", transparent: true, opacity: 0.4, shininess: 80 }), 0.78, 0.78, 5.6, 0, 3.15, 0, 22);
      tube.castShadow = false; G.add(tube);
      const fill = cyl(waterM, 0.68, 0.68, 1, 0, 0.85, 0, 20); fill.castShadow = false;
      this.gaugeFill = fill; G.add(fill);
      const funnel = mesh(new THREE.ConeGeometry(1.35, 1.0, 22, 1, true), steelD, 0, 6.4, 0);
      funnel.rotation.x = Math.PI; G.add(funnel);
      for (let i = 0; i < 6; i++) G.add(bx(black, 0.72, 0.7 + i * 0.95, -0.06, 1.15, 0.82 + i * 0.95, 0.06));
      G.position.set(2.7, 0, 5.4); G.scale.setScalar(0.72); G.visible = false; R.add(G);
    }
    { // telephone poles, one fallen
      const G = this.phoneG;
      const tops: THREE.Vector3[] = [];
      for (let i = 0; i < 4; i++) {
        const px = -9 + i * 6, pz = 5.2;
        if (i === 2) {
          const fp = cyl(wood, 0.13, 0.17, 6.4, px + 1.6, 0.35, pz + 0.8, 10);
          fp.rotation.z = Math.PI / 2 - 0.12; fp.rotation.y = 0.4; G.add(fp);
          tops.push(V(px + 3.4, 0.7, pz + 1.6));
          continue;
        }
        G.add(cyl(wood, 0.13, 0.17, 6.4, px, 3.2, pz, 10));
        G.add(bx(wood, px - 1.1, 5.7, pz - 0.1, px + 1.1, 5.92, pz + 0.1));
        tops.push(V(px, 5.85, pz));
      }
      for (let i = 0; i < 3; i++) {
        const a = tops[i], b2 = tops[i + 1], mid = a.clone().add(b2).multiplyScalar(0.5); mid.y -= i === 1 ? 1.6 : 0.85;
        G.add(cableBetween(black, a, mid, 0.035)); G.add(cableBetween(black, mid, b2, 0.035));
      }
      G.visible = false; R.add(G);
    }
    { // cascade mini dams
      const G = this.cascadeG;
      for (let i = 0; i < 4; i++) {
        const dx = -10.5 + i * 7, dy = 2.6 - i * 0.62, dz = -5 - i * 1.2;
        const d = new THREE.Group(); d.position.set(dx, 0, dz);
        d.add(bx(grassTop, -3.6, 0, -1.2, 3.6, dy, 1.9)); // grounded earthen body
        d.add(bx(earth, -3.6, dy * 0.45, 1.55, 3.6, dy * 0.72, 1.95)); // earth band on face
        d.add(bx(concrete2, -3.6, dy, -1.2, 3.6, dy + 0.38, 0.9)); // crest
        for (let gI = 0; gI < 3; gI++) d.add(bx(concrete, -2.2 + gI * 2.2 - 0.28, dy + 0.38, -0.5, -2.2 + gI * 2.2 + 0.28, dy + 1.55, 0.3));
        d.add(bx(concrete2, -3.0, dy + 1.55, -0.6, 3.0, dy + 1.85, 0.4));
        d.add(bx(M("gateSteel", "#7a97a8"), -0.8, dy + 0.35, -0.35, 0.8, dy + 1.5, -0.05));
        const sheet = bx(new THREE.MeshBasicMaterial({ color: "#9fd4e8", transparent: true, opacity: 0.88 }), -1.25, 0.15, 1.98, 1.25, dy + 0.35, 2.3);
        sheet.castShadow = false; sheet.layers.set(NOINK); sheet.visible = false;
        this.cascadeSheets.push(sheet); d.add(sheet);
        const pool = mesh(new THREE.PlaneGeometry(8.5, 6), waterM, 0, dy + 0.12, -4.2);
        pool.rotation.x = -Math.PI / 2; pool.castShadow = false; d.add(pool);
        G.add(d);
      }
      G.visible = false; R.add(G);
    }
    { // buckets analogy
      const G = this.bucketG;
      G.add(bx(M("homeFloor", "#b98d5f"), -16, -0.35, -8, 16, 0, 10));
      G.add(bx(M("homeWall", "#f2dfc0"), -16, 0, -8.2, 16, 10.5, -7.6));
      G.add(bx(glassSolid, -11, 3.8, -7.65, -6, 8.2, -7.5));
      G.add(bx(white, -8.65, 3.8, -7.58, -8.35, 8.2, -7.46));
      G.add(bx(M("curtainB", "#4a7d8c"), -11.7, 3.6, -7.55, -10.7, 8.5, -7.35));
      G.add(bx(M("curtainB2", "#4a7d8c"), -6.3, 3.6, -7.55, -5.3, 8.5, -7.35));
      G.add(bx(planks, -7.5, 1.9, -1.9, 7.5, 2.25, 1.9));
      for (const [lx, lz] of [[-6.9, -1.4], [6.9, -1.4], [-6.9, 1.4], [6.9, 1.4]] as const)
        G.add(bx(wood, lx - 0.22, 0, lz - 0.22, lx + 0.22, 1.9, lz + 0.22));
      const bucketCols = ["#c0353a", "#e8a13a", "#3e8c6a", "#2c6aa8", "#7b5ac9"];
      for (let i = 0; i < 5; i++) {
        const bg = new THREE.Group(); bg.position.set(-5.6 + i * 2.8, 2.25, 0);
        const body = mesh(new THREE.CylinderGeometry(0.95, 0.72, 1.7, 20, 1, true),
          twoTone(new THREE.MeshPhongMaterial({ color: bucketCols[i], specular: "#ffffff", shininess: 55, side: THREE.DoubleSide }), 0.12), 0, 0.85, 0);
        bg.add(body);
        bg.add(cyl(M("bucketBase" + i, bucketCols[i]), 0.72, 0.72, 0.14, 0, 0.07, 0, 20));
        const wtr = cyl(waterLight, 0.88, 0.88, 0.16, 0, 1.58, 0, 20); wtr.castShadow = false; bg.add(wtr);
        bg.add(mesh(new THREE.TorusGeometry(0.9, 0.07, 8, 22, Math.PI), steelD, 0, 1.7, 0));
        this.buckets.push(bg); G.add(bg);
        const arc = mesh(new THREE.TorusGeometry(1.15, 0.17, 10, 20, Math.PI * 0.75),
          new THREE.MeshBasicMaterial({ color: "#9fd4e8", transparent: true, opacity: 0.9 }), -4.2 + i * 2.8, 3.6, 0);
        arc.rotation.z = -0.5; arc.castShadow = false; arc.layers.set(NOINK); arc.visible = false;
        this.bucketWater.push(arc); G.add(arc);
      }
      const rug = cyl(M("rugB", "#2c6aa8"), 3.2, 3.2, 0.08, 0, 0.05, 4.6, 28); rug.scale.z = 0.62; G.add(rug);
      G.visible = false; R.add(G);
    }
    { // floodplain
      const G = this.floodG;
      const fw = mesh(new THREE.PlaneGeometry(110, 80), mudWater, 0, 1.15, 2);
      fw.rotation.x = -Math.PI / 2; fw.castShadow = false; this.floodWater = fw; G.add(fw);
      for (let i = 0; i < 12; i++) {
        const wcap = sph(foam, 1, -24 + ((i * 53) % 48), 1.24, -6 + ((i * 37) % 26), 2.4, 0.14, 0.8);
        wcap.castShadow = false; G.add(wcap);
      }
      const roofSpots: [number, number][] = [[-9, 2], [-4.5, 7], [5, 4], [10, 9], [-13, 10], [1.5, 12], [13, 1], [-7, 14]];
      roofSpots.forEach(([x, z], i) => {
        const h = makeHouse(G, x, -1.55, z, 1.05, i); h.rotation.z = (i % 3 - 1) * 0.03;
      });
      const b = new Batch();
      for (let i = 0; i < 8; i++) prop(b, kit, i % 2 ? "tree_oak" : "tree_fat", -24 + i * 6.5, -2.6, -9 + (i % 3) * 4, 5.2 + (i % 3) * 0.7);
      b.build(G, false);
      const boat = new THREE.Group(); boat.position.set(0.4, 1.25, 6.2); boat.scale.setScalar(1.25); boat.rotation.y = -0.35;
      boat.add(bx(M("boatHull", "#a34a3a"), -2.3, 0, -0.85, 2.3, 0.75, 0.85));
      boat.add(bx(cream, -2.45, 0.75, -0.95, 2.45, 0.9, -0.72)); boat.add(bx(cream, -2.45, 0.75, 0.72, 2.45, 0.9, 0.95)); boat.add(bx(wood, -2.1, 0.45, -0.7, 2.1, 0.62, 0.7));
      boat.add(bx(wood, -0.9, 0.55, -0.7, -0.55, 0.8, 0.7));
      boat.add(bx(wood, 0.7, 0.55, -0.7, 1.05, 0.8, 0.7));
      G.add(boat);
      G.visible = false; R.add(G);
    }
    { // memorial
      const G = this.memorialG, b = new Batch();
      b.add(quadUp(-60, 60, -50, 35, 40, 28, -0.05), lam("memGrass", () => ({ map: grassHD() })));
      b.add(quadUp(-13, 13, -9, 9, 11, 8, 0.0), stone);
      for (let i = 0; i < 10; i++) {
        const x = -24 + i * 5.4, z = i % 2 ? 9.5 : -13 - (i % 3) * 3;
        if (Math.abs(x) < 11 && z > 0) continue;
        prop(b, kit, i % 3 ? "tree_oak" : "tree_fat", x, 0, z, 6.5 + (i % 4));
      }
      b.build(G, false);
      G.add(bx(concrete2, -6.2, 0, -4.6, 6.2, 4.6, -3.9));
      G.add(bx(concrete, -6.6, 4.6, -4.9, 6.6, 5.05, -3.6));
      G.add(bx(stone, -5.4, 0.7, -3.88, 5.4, 3.9, -3.78));
      G.add(bx(concrete2, -4.6, 0, -3.7, 4.6, 0.7, -1.9));
      const flowerCols = ["#ffffff", "#f2d06b", "#e88ca0", "#ffffff", "#c9a0dc"];
      for (let i = 0; i < 18; i++) {
        const fx = -4.1 + (i % 9) * 1.02, fz = -3.1 + Math.floor(i / 9) * 0.85;
        G.add(cyl(M("stem", "#3e7d4a"), 0.045, 0.045, 0.55, fx, 0.98, fz, 6));
        G.add(sph(M("memFlower" + (i % 5), flowerCols[i % 5]), 0.24, fx, 1.38, fz, 1, 0.82, 1));
      }
      for (let i = 0; i < 7; i++) {
        const cx = -3.6 + i * 1.2;
        G.add(cyl(white, 0.17, 0.19, 0.62, cx, 1.01, -2.15, 12));
        const fl = sph(new THREE.MeshBasicMaterial({ color: "#ffcf7a" }), 0.13, cx, 1.48, -2.15, 0.75, 1.5, 0.75);
        fl.castShadow = false; fl.layers.set(NOINK); this.flames.push(fl); G.add(fl);
      }
      makeHouse(G, 10.5, 0, -6, 1.25, 1);
      makeHouse(G, -11, 0, -7, 1.1, 3);
      G.visible = false; R.add(G);
    }
    { // rebuilt extras
      const G = this.rebuiltG;
      const tower = new THREE.Group(); tower.position.set(-8.6, 0, 4.5);
      for (const [lx, lz] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]] as const)
        tower.add(cyl(steelD, 0.11, 0.14, 7.6, lx, 3.8, lz, 8));
      tower.add(bx(cream, -1.5, 7.6, -1.5, 1.5, 9.4, 1.5));
      tower.add(bx(glassSolid, -1.2, 8.2, 1.5, 1.2, 9.1, 1.6));
      const trf = mesh(new THREE.ConeGeometry(2.5, 1.3, 4), lam("towerRoof", () => ({ map: roofHD("#a34a3a", false) })), 0, 10.05, 0);
      trf.rotation.y = Math.PI / 4; tower.add(trf);
      const lamp = sph(new THREE.MeshBasicMaterial({ color: "#ffe2a8" }), 0.34, 0, 7.15, 1.35);
      lamp.castShadow = false; this.warnLamp = lamp; tower.add(lamp);
      G.add(tower);
      const road = bx(M("roadGrey", "#8a8f9a"), 5.2, 0.02, 3.4, 8.6, 0.16, 17);
      road.rotation.x = -0.06; G.add(road);
      for (let i = 0; i < 5; i++) {
        G.add(cyl(steelD, 0.06, 0.06, 1.5, 5.5, 0.75 + i * 0.12, 4.5 + i * 2.8, 8));
        G.add(sph(yellow, 0.17, 5.5, 1.6 + i * 0.12, 4.5 + i * 2.8));
      }
      G.visible = false; R.add(G);
    }
    for (const fg of FOREGROUND) {
      const o = kitClone(kit, fg.kit, fg.s ?? 1);
      if (!o) continue;
      o.position.set(...fg.pos); o.rotation.y = fg.yaw ?? 0; o.visible = false;
      this.fgs.push({ o, a: fg.a, b: fg.b }); R.add(o);
    }
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(SUN_SHOT[id]?.az ?? L.az), el = THREE.MathUtils.degToRad(SUN_SHOT[id]?.el ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], tau = s.tau(t), L = LIGHTS[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
      m.visible = id === 2 || id === 3 || id === 14 || id === 15;
    }
    for (const g of this.fgs) g.o.visible = f >= g.a && f < g.b && g.a < s.b && g.b > s.a;
    const damShots = [1, 2, 3, 4, 5, 6, 7, 8, 14, 15];
    this.land.visible = damShots.includes(id) || id === 9;
    this.damG.visible = damShots.includes(id);
    this.stormG.visible = [1, 4, 5, 6, 7, 8].includes(id);
    this.typhoon.visible = id === 4;
    this.gaugeG.visible = id === 5;
    this.phoneG.visible = id === 6;
    this.cascadeG.visible = id === 1 || id === 9;
    this.bucketG.visible = id === 10;
    this.floodG.visible = id === 11;
    this.memorialG.visible = id === 12 || id === 13;
    this.rebuiltG.visible = id === 14;
    if (this.overtop) this.overtop.visible = id === 7;
    this.sandG.visible = id === 7;
    const breach = id === 8 ? smooth((tau - 31.248) / 0.9) : 0;
    if (this.torrent) { this.torrent.visible = breach > 0.02; this.torrent.scale.set(Math.max(0.05, breach), 1, 1); }
    this.breachG.visible = breach > 0.3 && id === 8;
    this.spillStreams.forEach((st) => { st.visible = false; });
    const gateLift = id === 14 ? smooth((tau - 59.767) / 1.6) * 1.15 : id === 15 ? 0.55 : 0;
    this.gates.forEach((g) => { g.position.y = gateLift; });
    const level = id <= 2 ? 3.1 : id === 3 ? 3.45 : id === 4 ? 3.8 + smooth((tau - 11.858) / 4.1) * 0.55
      : id === 5 ? 4.35 + smooth((tau - 15.957) / 3.4) * 0.45 : id === 6 ? 4.85 : id === 7 ? 5.0
      : id === 8 ? 5.0 - breach * 1.5 : id >= 14 ? 3.3 : 3.6;
    if (this.reservoir) this.reservoir.position.y = level;
    this.rain.forEach((drop, i) => {
      const cyc = ((t * 0.85 + i / 90) % 1);
      drop.position.y = 13.5 - cyc * 13;
    });
    if (this.typhoon.visible) this.typhoon.rotation.y = Math.sin(t * 0.35) * 0.35;
    if (this.gaugeFill) {
      const fillU = id === 5 ? 0.25 + smooth((tau - 15.957) / 3.2) * 0.75 : 0.3;
      this.gaugeFill.scale.y = 0.6 + fillU * 4.6;
      this.gaugeFill.position.y = 0.35 + (0.6 + fillU * 4.6) / 2;
    }
    this.cascadeSheets.forEach((sheet, i) => {
      sheet.visible = id === 9 ? tau > 32.3 + i * 0.75 : id === 1 ? tau > 2.02 + i * 0.35 : false;
    });
    this.buckets.forEach((bg, i) => {
      const tip = id === 10 ? smooth((tau - (36.2 + i * 0.62)) / 0.55) : 0;
      bg.rotation.z = -tip * 0.92;
      bg.position.y = 2.25 + tip * 0.55;
      if (this.bucketWater[i]) this.bucketWater[i].visible = tip > 0.25 && tip < 0.98 && i < 4;
    });
    if (this.floodWater) this.floodWater.position.y = 1.05 + Math.sin(t * 0.7) * 0.05;
    this.flames.forEach((fl, i) => {
      const s2 = 1 + Math.sin(t * 9 + i * 2.4) * 0.16;
      fl.scale.set(0.75 * s2, 1.08 + Math.sin(t * 11 + i) * 0.14, 0.75 * s2);
    });
    if (this.warnLamp) (this.warnLamp.material as THREE.MeshBasicMaterial).color.set(
      id === 14 && Math.sin(t * 4.2) > 0 ? "#ffd76a" : "#ffe2a8");
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right }, 0);
    splashFx(tau, st); sparkFx(tau, st, 0);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft);
      e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e2 of fused) e2.bind();
    return focus;
  }
}
