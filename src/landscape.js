import * as T from "three";
import { stonePBR, groundPBR, woodPBR, barkPBR } from "./textures.js";
export const SPACING = 18,
  station = (i) => 10 + i * SPACING,
  side = (i) => (i % 2 ? -1 : 1);
export const roadX = (s) => 3.1 * Math.sin(s * 0.15) - 0.8 * Math.sin(s * 0.3);
const geo = {
  box: new T.BoxGeometry(),
  column: new T.CylinderGeometry(1, 1, 1, 8),
  pine: new T.ConeGeometry(1, 1, 7),
  gem: new T.IcosahedronGeometry(1, 0),
  puff: new T.IcosahedronGeometry(1, 1),
  arch: new T.TorusGeometry(1, 0.032, 8, 32, Math.PI),
  ring: new T.CylinderGeometry(1, 1.15, 1, 16),
};
const materials = new Map();
export function mat(color, lit = true, pbr = null) {
  const texId = pbr ? pbr.uuid || pbr.map?.uuid || "" : "";
  const key = color + lit + texId;
  if (!materials.has(key)) {
    const isGold = color === "#c59d65" || color === "#c9a16d";
    const isIron = color === "#20262e" || color === "#28303b";
    const isWater = color === "#16384a" || color === "#1b4459";
    const map = pbr && pbr.isTexture ? pbr : pbr?.map || null;
    const normalMap = pbr && !pbr.isTexture ? pbr.normalMap || null : null;
    const roughnessMap = pbr && !pbr.isTexture ? pbr.roughnessMap || null : null;
    const aoMap = pbr && !pbr.isTexture ? pbr.aoMap || null : null;
    materials.set(
      key,
      lit
        ? new T.MeshStandardMaterial({
            color,
            map,
            normalMap,
            normalScale: normalMap ? new T.Vector2(0.85, 0.85) : undefined,
            roughnessMap,
            aoMap,
            aoMapIntensity: aoMap ? 0.55 : undefined,
            roughness: isGold ? 0.24 : isIron ? 0.34 : isWater ? 0.08 : map ? 0.72 : 0.78,
            metalness: isGold ? 0.78 : isIron ? 0.72 : isWater ? 0.85 : map ? 0.06 : 0.04,
            envMapIntensity: isGold ? 1.25 : isIron ? 1.15 : isWater ? 1.55 : map ? 0.88 : 0.65,
            flatShading: !map && !isGold && !isIron && !isWater,
          })
        : new T.MeshBasicMaterial({ color, toneMapped: false }),
    );
  }
  return materials.get(key);
}
function batches(group) {
  const bins = new Map(),
    obj = new T.Object3D();
  function put(
    type,
    color,
    x,
    y,
    z,
    w,
    h,
    d,
    ry = 0,
    rz = 0,
    lit = true,
    tex = null,
  ) {
    const texId = tex ? tex.uuid || tex.map?.uuid || "" : "";
    const key = [type, color, lit, texId].join("|");
    if (!bins.has(key)) bins.set(key, { type, color, lit, tex, items: [] });
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    obj.rotation.set(0, ry, rz);
    obj.updateMatrix();
    bins.get(key).items.push(obj.matrix.clone());
  }
  function finish() {
    for (const { type, color, lit, tex, items } of bins.values()) {
      const ins = new T.InstancedMesh(
        geo[type],
        mat(color, lit, tex),
        items.length,
      );
      items.forEach((m, i) => ins.setMatrixAt(i, m));
      ins.castShadow = lit;
      ins.receiveShadow = lit;
      group.add(ins);
    }
  }
  return { put, finish };
}
function signPlate(text, w, h) {
  const c = document.createElement("canvas");
  c.width = 768;
  c.height = 160;
  const g = c.getContext("2d");
  g.fillStyle = "#172d39";
  g.fillRect(0, 0, 768, 160);
  g.strokeStyle = "#ddba7c";
  g.lineWidth = 4;
  g.strokeRect(7, 7, 754, 146);
  g.fillStyle = "#ffebba";
  g.textAlign = "center";
  g.textBaseline = "middle";
  const chars = Array.from(text),
    lines =
      chars.length > 28
        ? [
            chars.slice(0, Math.ceil(chars.length / 2)).join(""),
            chars.slice(Math.ceil(chars.length / 2)).join(""),
          ]
        : [text];
  g.font = lines.length === 1 ? "59px Georgia, serif" : "45px Georgia, serif";
  lines.forEach((ln, i) =>
    g.fillText(ln, 384, lines.length === 1 ? 82 : 54 + i * 55, 700),
  );
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide }),
  );
}
export function landscape(scene, samples) {
  const root = new T.Group();
  scene.add(root);
  const chunks = new Map(),
    sTex = stonePBR(),
    wTex = woodPBR(),
    bTex = barkPBR();
  let houses = [],
    cur = -100;
  const ground = new T.Mesh(
    new T.PlaneGeometry(240, 240),
    mat("#8ea5bc", true, groundPBR()),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.04;
  ground.receiveShadow = true;
  root.add(ground);
  const gardenGlow = new T.PointLight("#ffcf8c", 6.5, 16, 1.6);
  gardenGlow.position.set(0, 2.4, 0);
  root.add(gardenGlow);
  const mountains = new T.Group();
  root.add(mountains);
  const clouds = new T.Group();
  root.add(clouds);
  {
    const mb = batches(mountains);
    let ms = 9021;
    const mrand = () =>
      (ms = (Math.imul(ms, 1664525) + 1013904223) >>> 0) / 4294967296;
    // Near forested foothills (mid-ground 360° silhouette)
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2 + (mrand() - 0.5) * 0.14,
        rad = 46 + mrand() * 14,
        x = Math.cos(a) * rad,
        z = Math.sin(a) * rad,
        h = 9 + mrand() * 7,
        w = h * (1.2 + mrand() * 0.5),
        ry = mrand() * Math.PI;
      mb.put("puff", i % 2 ? "#1b2e3d" : "#22384a", x, h * 0.25, z, w, h * 0.65, w, ry);
    }
    // Distant alpine peaks with snow caps
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2 + (mrand() - 0.5) * 0.1,
        rad = i % 2 ? 74 + mrand() * 14 : 94 + mrand() * 18,
        x = Math.cos(a) * rad,
        z = Math.sin(a) * rad,
        h = i % 2 ? 18 + mrand() * 14 : 26 + mrand() * 18,
        w = h * (0.7 + mrand() * 0.35),
        ry = mrand() * Math.PI;
      mb.put("pine", i % 2 ? "#24364d" : "#1c2c40", x, h * 0.45, z, w, h, w, ry);
      mb.put("pine", "#9fb4c9", x, h * 0.72, z, w * 0.46, h * 0.46, w * 0.46, ry);
    }
    mb.finish();
    // Soft moonlit night clouds drifting in 360° sky
    const cloudMat = new T.MeshBasicMaterial({
      color: "#385278",
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    const cloudInst = new T.InstancedMesh(geo.puff, cloudMat, 54);
    const cObj = new T.Object3D();
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + mrand() * 0.2,
        rad = 64 + mrand() * 28,
        cx = Math.cos(a) * rad,
        cz = Math.sin(a) * rad,
        cy = 28 + mrand() * 10;
      for (let p = 0; p < 3; p++) {
        cObj.position.set(
          cx + (p - 1) * 4.2,
          cy + (p === 1 ? 0.9 : -0.3),
          cz + (mrand() - 0.5) * 3.0,
        );
        cObj.scale.set(5.5 + mrand() * 3.5, 1.4 + mrand() * 0.8, 3.8 + mrand() * 2.5);
        cObj.rotation.set(0, a, 0);
        cObj.updateMatrix();
        cloudInst.setMatrixAt(i * 3 + p, cObj.matrix);
      }
    }
    clouds.add(cloudInst);
  }
  function makeChunk(idx) {
    const g = new T.Group(),
      { put, finish } = batches(g);
    let seed = (idx + 10037) * 531;
    const rand = () =>
        (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
      st = station(idx),
      sd = side(idx),
      rx = roadX(st),
      s0 = st - 9,
      stones = ["#8b99a8", "#a2aab2", "#76879c", "#939dac"],
      gold = "#c59d65",
      glow = "#ffdd94",
      wood = "#574751",
      blooms = ["#f06f8c", "#f7bc59", "#c09cf0", "#fff0d8", "#e85d6b"];
    for (let i = 0; i < 36; i++) {
      const s = s0 + i * 0.5,
        slope = (roadX(s + 0.25) - roadX(s - 0.25)) / 0.5;
      for (let k = 0; k < 5; k++)
        put("box", stones[(rand() * 4) | 0], roadX(s) + (k - 2) * 0.87, 0.013, -s, 0.89, 0.07, 0.55, 0, 0, true, sTex);
      for (const b of [-1, 1])
        put("box", "#9baebc", roadX(s) + b * 2.28, 0.067, -s, 0.18, 0.13, 0.55 * Math.hypot(1, slope), -Math.atan(slope));
    }
    // Romantic garden clearing on the opposite side of the gate (or alternating)
    const gs = st - 1.5,
      gsd = -sd,
      grx = roadX(gs),
      gx = grx + gsd * 8.2,
      gz = -gs;
    // Winding stone garden pathway from main road to garden plaza
    for (let p = 0; p < 14; p++) {
      const u = p / 13,
        px = grx + gsd * (2.1 + u * 6.0),
        pz = gz + Math.sin(u * Math.PI) * 1.15;
      put("box", stones[p % 4], px, 0.022, pz, 0.62, 0.06, 0.95, 0, 0, true, sTex);
      if (p % 3 === 1) {
        put("column", wood, px, 0.28, pz + 0.78, 0.04, 0.55, 0.04);
        put("gem", glow, px, 0.62, pz + 0.78, 0.09, 0.13, 0.09, 0, 0, false);
      }
    }
    // Fairy-lit garden arch at entrance to garden clearing
    put("arch", gold, grx + gsd * 3.1, 1.45, gz + 0.45, 1.35, 1.35, 1.35, Math.PI / 2);
    for (let k = 0; k <= 6; k++) {
      const a = (k / 6) * Math.PI;
      put(
        "gem",
        glow,
        grx + gsd * 3.1,
        1.45 + Math.sin(a) * 1.35,
        gz + 0.45 + Math.cos(a) * 1.35,
        0.075,
        0.075,
        0.075,
        0,
        0,
        false,
      );
    }
    // Stone garden plaza & tiered fountain
    put("ring", "#7e8e9e", gx, 0.03, gz, 2.8, 0.08, 2.8, 0, 0, true, sTex);
    put("ring", "#a8b7c7", gx, 0.28, gz, 1.45, 0.42, 1.45);
    put("ring", "#7ce2f2", gx, 0.5, gz, 1.24, 0.06, 1.24, 0, 0, false);
    put("column", "#b5c3d1", gx, 0.78, gz, 0.26, 0.85, 0.26);
    put("ring", "#bfd0de", gx, 1.15, gz, 0.72, 0.22, 0.72);
    put("ring", "#9cf0ff", gx, 1.26, gz, 0.58, 0.05, 0.58, 0, 0, false);
    put("gem", "#d9f9ff", gx, 1.56, gz, 0.14, 0.24, 0.14, 0, 0, false);
    // Cozy wooden garden benches facing the fountain
    for (const bzOff of [-3.3, 3.3]) {
      const bz = gz + bzOff,
        rot = bzOff > 0 ? 0 : Math.PI;
      put("box", wood, gx, 0.42, bz, 1.65, 0.08, 0.54, rot, 0, true, wTex);
      put("box", wood, gx, 0.78, bz + (bzOff > 0 ? 0.23 : -0.23), 1.65, 0.48, 0.07, rot, 0, true, wTex);
      for (const lx of [-0.68, 0.68]) {
        put("box", "#2d3540", gx + lx, 0.21, bz, 0.08, 0.42, 0.5);
        put("box", "#2d3540", gx + lx, 0.56, bz, 0.07, 0.28, 0.52);
      }
      // Warm lantern beside each bench
      put("column", "#37404a", gx + 1.15, 0.95, bz, 0.05, 1.9, 0.05);
      put("box", glow, gx + 1.15, 1.98, bz, 0.2, 0.26, 0.2, 0, 0, false);
    }
    // Colorful flower beds around the garden & along the road
    for (let f = 0; f < 26; f++) {
      const fa = (f / 26) * Math.PI * 2 + rand() * 0.2,
        fr = 2.95 + rand() * 1.9,
        fx = gx + Math.cos(fa) * fr,
        fz = gz + Math.sin(fa) * fr;
      put("gem", f % 2 ? "#1e4d3b" : "#2b634b", fx, 0.14, fz, 0.42, 0.24, 0.42, rand() * 3);
      for (let b = 0; b < 3; b++) {
        put(
          "gem",
          blooms[(f + b) % blooms.length],
          fx + (rand() - 0.5) * 0.45,
          0.28 + rand() * 0.14,
          fz + (rand() - 0.5) * 0.45,
          0.11,
          0.11,
          0.11,
          0,
          0,
          false,
        );
      }
    }
    // Reflective garden pond & romantic arched wooden bridge beyond the plaza
    const pondX = gx + gsd * 6.1,
      pondZ = gz;
    put("ring", "#5a6875", pondX, 0.02, pondZ, 3.3, 0.07, 2.5, 0, 0, true, sTex);
    put("ring", "#16384a", pondX, 0.055, pondZ, 2.95, 0.025, 2.2, 0, 0, true);
    for (let r = 0; r < 14; r++) {
      const ra = (r / 14) * Math.PI * 2;
      put("gem", stones[r % 4], pondX + Math.cos(ra) * 3.05, 0.09, pondZ + Math.sin(ra) * 2.28, 0.34, 0.16, 0.28, ra);
    }
    for (let l = 0; l < 4; l++) {
      const la = l * 1.55 + 0.4;
      put("ring", "#245946", pondX + Math.cos(la) * 1.4, 0.075, pondZ + Math.sin(la) * 0.9, 0.22, 0.02, 0.22);
      put("gem", l % 2 ? "#f6a9c6" : "#fff1d6", pondX + Math.cos(la) * 1.4, 0.11, pondZ + Math.sin(la) * 0.9, 0.08, 0.07, 0.08, 0, 0, false);
    }
    // Arched wooden bridge spanning the pond
    for (let b = 0; b < 11; b++) {
      const u = b / 10,
        bx = pondX + (u - 0.5) * 4.4,
        archY = 0.18 + Math.sin(u * Math.PI) * 0.58;
      put("box", wood, bx, archY, pondZ, 0.36, 0.07, 1.32, 0, Math.cos(u * Math.PI) * 0.28, true, wTex);
      if (b === 0 || b === 5 || b === 10) {
        for (const rz of [-0.6, 0.6]) {
          put("column", wood, bx, archY + 0.36, pondZ + rz, 0.045, 0.72, 0.045, 0, 0, true, wTex);
          if (b === 5) put("gem", glow, bx, archY + 0.78, pondZ + rz, 0.09, 0.12, 0.09, 0, 0, false);
        }
      }
    }
    put("arch", gold, pondX, 0.72, pondZ - 0.6, 2.15, 0.42, 0.7, 0);
    put("arch", gold, pondX, 0.72, pondZ + 0.6, 2.15, 0.42, 0.7, 0);
    // Roadside flower borders
    for (let i = 0; i < 12; i++) {
      const fs = s0 + i * 1.5,
        b = i % 2 ? -1 : 1;
      if (idx >= 0 && b === sd && Math.abs(fs - st) < 4.5) continue;
      const fx = roadX(fs) + b * 2.95;
      put("gem", "#204e3c", fx, 0.12, -fs, 0.38, 0.2, 0.38);
      put("gem", blooms[i % blooms.length], fx, 0.26, -fs, 0.12, 0.12, 0.12, 0, 0, false);
    }
    const swayGroup = new T.Group();
    g.add(swayGroup);
    const swayBatch = batches(swayGroup);
    const blossoms = ["#f4a8c4", "#f9c6d7", "#e889ad"];
    for (let i = 0; i < 28; i++) {
      const s = s0 + rand() * 18,
        b = i % 2 ? -1 : 1,
        off = b * (4.4 + rand() * 18);
      if (idx >= 0 && b === sd && Math.abs(s - st) < 5.7 && Math.abs(off) < 17)
        continue;
      if (b === gsd && Math.abs(s - gs) < 5.8 && Math.abs(off) < 19)
        continue;
      const x = roadX(s) + off,
        h = 2.6 + rand() * 4.2,
        kind = i % 5;
      if (kind === 0) {
        // Cherry blossom tree with swaying pink canopy & fallen petals
        const trunkH = h * 0.48;
        put("column", "#5c4238", x, trunkH * 0.5, -s, 0.13, trunkH, 0.13, 0, 0, true, bTex);
        for (let c = 0; c < 4; c++) {
          const ca = (c / 4) * Math.PI * 2 + rand(),
            cr = 0.42 + rand() * 0.35;
          swayBatch.put(
            "puff",
            blossoms[c % blossoms.length],
            x + Math.cos(ca) * cr,
            trunkH + 0.55 + (c === 0 ? 0.35 : 0),
            -s + Math.sin(ca) * cr,
            0.95 + rand() * 0.35,
            0.72 + rand() * 0.25,
            0.95 + rand() * 0.35,
            rand() * 3,
          );
        }
        put("gem", "#f6bfd4", x + (rand() - 0.5) * 1.1, 0.03, -s + (rand() - 0.5) * 1.1, 0.16, 0.02, 0.16, 0, 0, false);
      } else if (kind === 1) {
        // Leafy nocturnal deciduous tree
        const trunkH = h * 0.46;
        put("column", "#4d3830", x, trunkH * 0.5, -s, 0.12, trunkH, 0.12, 0, 0, true, bTex);
        for (let c = 0; c < 3; c++) {
          swayBatch.put(
            "puff",
            c % 2 ? "#1d4b4a" : "#285e54",
            x + (c - 1) * 0.45,
            trunkH + 0.5 + (c === 1 ? 0.38 : 0),
            -s + (rand() - 0.5) * 0.5,
            0.92,
            0.8,
            0.92,
            rand() * 3,
          );
        }
      } else {
        // Snow-dusted pine tree
        put("column", wood, x, h * 0.2, -s, 0.1, h * 0.4, 0.1, 0, 0, true, bTex);
        for (let j = 0; j < 4; j++) {
          const w = h * (0.23 - j * 0.04),
            ch = h * (0.46 - j * 0.04),
            cy = h * (0.15 + j * 0.19) + ch / 2,
            ry = rand() * 5;
          put("pine", j % 2 ? "#25515c" : "#173f4d", x, cy, -s, w, ch, w, ry);
          put("pine", j % 2 ? "#b0c5d6" : "#819fab", x, cy + ch * 0.12, -s, w * 0.78, ch * 0.79, w * 0.78, ry);
        }
      }
    }
    swayBatch.finish();
    g.userData.sway = swayGroup;
    const wires = [];
    function wire(a, b) {
      for (let i = 0; i < 11; i++) {
        const t0 = i / 11,
          t1 = (i + 1) / 11,
          pt = (t) =>
            new T.Vector3()
              .lerpVectors(a, b, t)
              .add(new T.Vector3(0, -0.62 * Math.sin(Math.PI * t), 0)),
          p0 = pt(t0);
        wires.push(...p0.toArray(), ...pt(t1).toArray());
        if (i % 2 === 1)
          put("gem", glow, p0.x, p0.y - 0.035, p0.z, 0.059, 0.082, 0.059, 0, 0, false);
      }
    }
    for (const s of [s0 + 1, s0 + 7, s0 + 13]) {
      const lx = roadX(s);
      for (const b of [-1, 1]) {
        if (idx >= 0 && b === sd && Math.abs(s - st) < 2.8) continue;
        put("column", wood, lx + b * 2.7, 1.95, -s, 0.07, 3.9, 0.07);
        put("column", "#4c4e5a", lx + b * 2.5, 0.47, -s, 0.06, 0.94, 0.06);
        put("box", glow, lx + b * 2.5, 1.12, -s, 0.22, 0.33, 0.22, 0, 0, false);
        put("pine", wood, lx + b * 2.5, 1.34, -s, 0.24, 0.18, 0.24, Math.PI / 4);
      }
      wire(new T.Vector3(lx - 2.7, 3.88, -s), new T.Vector3(lx + 2.7, 3.88, -s));
    }
    const wg = new T.BufferGeometry();
    wg.setAttribute("position", new T.Float32BufferAttribute(wires, 3));
    g.add(new T.LineSegments(wg, new T.LineBasicMaterial({ color: "#60595d" })));
    const doors = [];
    let plate, pic;
    if (idx >= 0 && idx < houses.length) {
      const h = houses[idx];
      for (let j = 0; j < 16; j++)
        for (let k = -1; k <= 1; k++)
          put("box", stones[(j + k + 4) % 4], rx + sd * (2 + j * 0.54), 0.035, -st + k * 0.66, 0.53, 0.08, 0.62, 0, 0, true, sTex);
      const gx = rx + sd * 7;
      const iron = "#20262e";
      for (const k of [-1, 1]) {
        const pz = -st + k * 1.54;
        // Carved stone plinth, shaft & capital
        put("box", "#607382", gx, 0.18, pz, 0.64, 0.36, 0.64, 0, 0, true, sTex);
        put("box", "#4e6575", gx, 1.58, pz, 0.46, 2.52, 0.46, 0, 0, true, sTex);
        put("box", "#6f8291", gx, 2.95, pz, 0.58, 0.24, 0.58, 0, 0, true, sTex);
        put("gem", gold, gx, 3.22, pz, 0.14, 0.18, 0.14);
        // Hanging wrought-iron lantern bracket & warm lantern
        put("box", iron, gx - sd * 0.36, 2.48, pz, 0.42, 0.045, 0.045);
        put("column", iron, gx - sd * 0.52, 2.34, pz, 0.02, 0.24, 0.02);
        put("box", glow, gx - sd * 0.52, 2.14, pz, 0.18, 0.24, 0.18, 0, 0, false);
        put("pine", iron, gx - sd * 0.52, 2.31, pz, 0.18, 0.12, 0.18, Math.PI / 4);
        // Decorative planter & roses flanking pillar base
        put("box", "#5c6c78", gx - sd * 0.12, 0.18, pz + k * 0.58, 0.48, 0.32, 0.46, 0, 0, true, sTex);
        put("gem", "#1f513e", gx - sd * 0.12, 0.42, pz + k * 0.58, 0.3, 0.22, 0.3);
        put("gem", "#f06f8c", gx - sd * 0.18, 0.54, pz + k * 0.54, 0.09, 0.09, 0.09, 0, 0, false);
        put("gem", "#f7bc59", gx - sd * 0.08, 0.52, pz + k * 0.65, 0.08, 0.08, 0.08, 0, 0, false);
      }
      put("arch", gold, gx, 2.44, -st, 1.54, 1.52, 1.45, (-sd * Math.PI) / 2);
      put("arch", iron, gx, 2.44, -st, 1.62, 1.6, 1.45, (-sd * Math.PI) / 2);
      for (const k of [-1, 1]) {
        const door = new T.Group();
        door.position.set(gx, 0.02, -st + k * 1.38);
        g.add(door);
        doors.push(door);
        const db = batches(door);
        for (let m = 0; m <= 5; m++) {
          const bh = 2.52 + 0.21 * Math.sin(m * 0.3);
          db.put("box", iron, 0, bh / 2, -k * m * 0.265, 0.056, bh, 0.044);
          db.put("pine", gold, 0, bh + 0.09, -k * m * 0.265, 0.045, 0.14, 0.045);
        }
        for (const bh of [0.22, 0.46, 1.52, 2.4])
          db.put("box", gold, 0, bh, -k * 0.67, 0.06, 0.055, 1.35);
        // Ornamental gold medallion at gate center
        db.put("gem", gold, 0, 1.52, -k * 0.67, 0.13, 0.18, 0.07);
        db.finish();
      }
      const rot = (-sd * Math.PI) / 2,
        hx = rx + sd * 12;
      put("box", "#725c65", hx, 1.75, -st, 4.25, 3.5, 6.25);
      for (const k of [-1.9, 1.9]) {
        put("box", glow, hx - sd * 2.15, 1.65, -st + k, 0.065, 1.05, 1.05, 0, 0, false);
        put("box", wood, hx - sd * 2.2, 1.65, -st + k, 0.05, 1.12, 0.075);
      }
      put("box", "#463a44", hx - sd * 2.15, 1.28, -st, 0.09, 2.56, 1.49);
      put("pine", "#91a9bd", hx, 3.89, -st, 3.65, 1.9, 4.6, Math.PI / 4);
      // Gold frame backing for gate photo
      put("box", gold, gx - sd * 0.12, 3.87, -st, 0.06, 0.88, 1.16);
      plate = signPlate(h.label, 3.4, 0.7);
      plate.position.set(gx - sd * 0.14, 3.05, -st);
      plate.rotation.y = rot;
      g.add(plate);
      pic = new T.Mesh(
        new T.PlaneGeometry(1.04, 0.76),
        new T.MeshBasicMaterial({ color: "#fff4d4" }),
      );
      pic.rotation.y = rot;
      pic.position.set(gx - sd * 0.16, 3.87, -st);
      g.add(pic);
      const gk = h.gate || h.photos[0],
        url = gk ? "/api/media?file=" + encodeURIComponent(gk) : samples[idx % samples.length],
        onLoad = (tex) => {
          if (g.userData.disposed) {
            tex.dispose();
            return;
          }
          tex.colorSpace = T.SRGBColorSpace;
          pic.material.map = tex;
          pic.material.needsUpdate = true;
        };
      new T.TextureLoader().load(url, onLoad, undefined, () => {
        if (gk && !g.userData.disposed)
          new T.TextureLoader().load(samples[idx % samples.length], onLoad);
      });
    }
    finish();
    root.add(g);
    return {
      g,
      doors,
      dispose() {
        g.userData.disposed = true;
        root.remove(g);
        g.traverse((o) => {
          if (o.isInstancedMesh) o.dispose();
          if (o.isLineSegments) {
            o.geometry.dispose();
            o.material.dispose();
          }
        });
        for (const o of [plate, pic])
          if (o) {
            o.material.map?.dispose();
            o.material.dispose();
            o.geometry.dispose();
          }
      },
    };
  }
  function update(pos, elapsed = 0) {
    ground.position.z = -pos;
    mountains.position.z = -pos;
    clouds.position.z = -pos;
    clouds.rotation.y = elapsed * 0.008;
    for (const [k, v] of chunks) {
      if (v.g?.userData?.sway)
        v.g.userData.sway.rotation.z = Math.sin(elapsed * 1.15 + k * 1.3) * 0.011;
    }
    const h = Math.floor((pos - 1) / SPACING);
    const nearIdx = Math.max(0, Math.round((pos - 10) / SPACING)),
      gs = station(nearIdx) - 1.5,
      gsd = -side(nearIdx);
    gardenGlow.position.set(roadX(gs) + gsd * 8.2, 2.5, -gs);
    if (h !== cur) {
      cur = h;
      for (const [k, v] of chunks)
        if (k < h - 2 || k > h + 2) {
          v.dispose();
          chunks.delete(k);
        }
      for (
        let k = Math.max(-2, h - 2);
        k <= Math.min(houses.length + 1, h + 2);
        k++
      )
        if (!chunks.has(k)) chunks.set(k, makeChunk(k));
    }
  }
  return {
    root,
    update,
    setHouses(list) {
      for (const v of chunks.values()) v.dispose();
      chunks.clear();
      cur = -100;
      houses = list;
      update(0);
    },
    open(idx, amt) {
      chunks.get(idx)?.doors.forEach((d, k) => {
        d.rotation.y = (k ? 1 : -1) * side(idx) * amt * 1.45;
      });
    },
  };
}
