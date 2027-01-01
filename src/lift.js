import * as T from "three";
import { marbleTex, woodPBR, neonSignTex } from "./textures.js";

export function aestheticLift(scene) {
  const cabin = new T.Group();
  cabin.visible = false;
  scene.add(cabin);

  const mTex = marbleTex(),
    wPBR = woodPBR();
  const box = new T.BoxGeometry(),
    cyl = new T.CylinderGeometry(1, 1, 1, 12);
  const mats = new Map();
  function m(color, opts = {}) {
    const key = color + JSON.stringify({ ...opts, map: opts.map?.uuid || opts.map?.map?.uuid || "" });
    if (!mats.has(key)) {
      const pbr = opts.map;
      const map = pbr && pbr.isTexture ? pbr : pbr?.map || null;
      const normalMap = pbr && !pbr.isTexture ? pbr.normalMap || null : null;
      const roughnessMap = pbr && !pbr.isTexture ? pbr.roughnessMap || null : null;
      mats.set(
        key,
        opts.basic
          ? new T.MeshBasicMaterial({ color, toneMapped: false })
          : new T.MeshStandardMaterial({
              color,
              roughness: opts.roughness ?? 0.45,
              metalness: opts.metalness ?? 0.15,
              envMapIntensity: opts.envMapIntensity ?? 1.0,
              map,
              normalMap,
              roughnessMap,
              emissive: opts.emissive ?? 0x000000,
              emissiveIntensity: opts.emissiveIntensity ?? 0,
            }),
      );
    }
    return mats.get(key);
  }
  function part(color, x, y, z, w, h, d, opts = {}) {
    const mesh = new T.Mesh(opts.cyl ? cyl : box, m(color, opts));
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    if (opts.ry) mesh.rotation.y = opts.ry;
    cabin.add(mesh);
    return mesh;
  }

  // Terrazzo marble floor & warm brushed-gold inlay border
  part("#ede3d8", 0, -0.05, 0, 5.4, 0.12, 5.4, { map: mTex, roughness: 0.28, envMapIntensity: 1.2 });
  part("#d9b372", 0, 0.015, 0, 4.6, 0.01, 4.6, { metalness: 0.82, roughness: 0.18, envMapIntensity: 1.4 });
  part("#f2e8de", 0, 0.02, 0, 4.4, 0.01, 4.4, { map: mTex, roughness: 0.24, envMapIntensity: 1.25 });

  // Ceiling with recessed halo & perimeter LED cove lighting
  part("#2a222b", 0, 3.85, 0, 5.6, 0.16, 5.6);
  const haloMat = new T.MeshBasicMaterial({ color: "#ffe7bd", toneMapped: false });
  const halo = new T.Mesh(new T.TorusGeometry(1.45, 0.05, 10, 64), haloMat);
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 3.74;
  cabin.add(halo);

  // Vanity rim light material (transitions warm/amber as doors close)
  const rimMat = new T.MeshBasicMaterial({ color: "#ffe8c2", toneMapped: false });
  // Optimized mirror material reflecting environment & warm rose-gold tint
  const mirrorMat = new T.MeshStandardMaterial({
    color: "#c6d6e6",
    metalness: 0.94,
    roughness: 0.06,
    envMapIntensity: 1.65,
    emissive: "#52252a",
    emissiveIntensity: 0,
  });

  const doors = [];
  const w = 2.65;
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    const g = new T.Group();
    g.rotation.y = a;
    cabin.add(g);
    const wp = (c, x, y, z, sx, sy, sz, opts = {}) => {
      const mesh = new T.Mesh(box, opts.mat || m(c, opts));
      mesh.position.set(x, y, z);
      mesh.scale.set(sx, sy, sz);
      g.add(mesh);
      return mesh;
    };
    // Wall backing, dark polished wood wainscot & LED cove strip
    wp("#d6c5b6", 0, 1.9, -w, 5.3, 3.8, 0.12, { roughness: 0.6 });
    wp("#5c4038", 0, 0.45, -w + 0.07, 5.2, 0.9, 0.06, { map: wPBR, roughness: 0.42 });
    wp("#e5be79", 0, 0.92, -w + 0.09, 5.2, 0.07, 0.08, { metalness: 0.82, roughness: 0.18, envMapIntensity: 1.35 });
    wp("#e5be79", 0, 3.65, -w + 0.09, 5.2, 0.08, 0.08, { metalness: 0.82, roughness: 0.18, envMapIntensity: 1.35 });
    wp("#ffe8c2", 0, 3.72, -w + 0.12, 4.9, 0.04, 0.05, { mat: rimMat });
    if (k !== 2) {
      wp("#e5be79", 0, 2.25, -w + 0.08, 3.3, 2.35, 0.06, { metalness: 0.82, roughness: 0.18, envMapIntensity: 1.35 });
      wp("#c6d6e6", 0, 2.25, -w + 0.12, 3.12, 2.18, 0.03, { mat: mirrorMat });
      // Brushed-gold cabin handrail
      wp("#e5be79", 0, 1.05, -w + 0.18, 3.4, 0.05, 0.06, { metalness: 0.84, roughness: 0.18, envMapIntensity: 1.4 });
      for (const sx of [-1.62, 1.62])
        wp("#ffe8c2", sx, 2.25, -w + 0.13, 0.06, 2.15, 0.04, { mat: rimMat });
    } else {
      // Sliding brushed-gold elevator doors that close smoothly when entering
      for (const side of [-1, 1]) {
        const door = wp("#d8b67b", side * 1.45, 1.55, -w + 0.09, 1.65, 3.05, 0.07, {
          metalness: 0.78,
          roughness: 0.22,
          envMapIntensity: 1.35,
        });
        doors.push({ mesh: door, side });
      }
      // Illuminated floor indicator above doors & multi-button gold control panel
      wp("#1b1620", 0, 3.25, -w + 0.11, 0.95, 0.34, 0.05);
      wp("#ffd996", 0, 3.25, -w + 0.14, 0.52, 0.14, 0.02, { basic: true });
      wp("#2a222b", 2.0, 1.6, -w + 0.1, 0.36, 0.84, 0.05);
      wp("#e5be79", 2.0, 1.6, -w + 0.09, 0.4, 0.88, 0.03, { metalness: 0.8 });
      for (const by of [1.82, 1.66, 1.5, 1.34])
        wp(by === 1.66 ? "#ff9ec4" : "#ffe09e", 2.0, by, -w + 0.135, 0.1, 0.1, 0.02, { basic: true });
    }
  }

  // Fairy-light garland draped along the main back mirror
  for (let i = 0; i <= 10; i++) {
    const u = i / 10,
      fx = (u - 0.5) * 3.1,
      fy = 3.35 - Math.sin(u * Math.PI) * 0.28;
    part("#ffdfa8", fx, fy, -w + 0.18, 0.06, 0.06, 0.06, { basic: true });
  }

  // Romantic signage inside the lift
  const plaque = new T.Mesh(
    new T.PlaneGeometry(1.4, 0.35),
    new T.MeshBasicMaterial({ map: neonSignTex("Just Us Two ♥"), side: T.DoubleSide }),
  );
  plaque.position.set(0, 3.12, -w + 0.17);
  cabin.add(plaque);

  const floorSign = new T.Mesh(
    new T.PlaneGeometry(1.1, 0.28),
    new T.MeshBasicMaterial({ map: neonSignTex("FLOOR ∞ · US"), side: T.DoubleSide }),
  );
  floorSign.position.set(0, 3.25, w - 0.16);
  floorSign.rotation.y = Math.PI;
  cabin.add(floorSign);

  // Cute brass corner planters with leafy stems & pink blossoms
  for (const [px, pz] of [
    [-2.15, -2.15],
    [2.15, -2.15],
  ]) {
    part("#d9b372", px, 0.28, pz, 0.26, 0.52, 0.26, { cyl: true, metalness: 0.7, roughness: 0.25 });
    part("#2c684d", px, 0.75, pz, 0.36, 0.45, 0.36);
    part("#f58aa4", px + 0.1, 0.96, pz, 0.1, 0.1, 0.1, { basic: true });
    part("#ffe2a6", px - 0.09, 0.92, pz + 0.08, 0.09, 0.09, 0.09, { basic: true });
  }

  // Soft floating glowing hearts & bokeh particles for the kiss moment
  const heartCount = 28;
  const hc = document.createElement("canvas");
  hc.width = hc.height = 64;
  const hg = hc.getContext("2d");
  hg.fillStyle = "#ff9db8";
  hg.beginPath();
  hg.moveTo(32, 50);
  hg.bezierCurveTo(6, 34, 10, 12, 32, 24);
  hg.bezierCurveTo(54, 12, 58, 34, 32, 50);
  hg.fill();
  const hGeo = new T.BufferGeometry(),
    hArr = new Float32Array(heartCount * 3);
  for (let i = 0; i < heartCount; i++) {
    hArr[i * 3] = (Math.random() - 0.5) * 3.4;
    hArr[i * 3 + 1] = 0.4 + Math.random() * 2.8;
    hArr[i * 3 + 2] = (Math.random() - 0.5) * 3.2;
  }
  hGeo.setAttribute("position", new T.BufferAttribute(hArr, 3));
  const heartMat = new T.PointsMaterial({
    size: 0.26,
    map: new T.CanvasTexture(hc),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const hearts = new T.Points(hGeo, heartMat);
  cabin.add(hearts);

  // Soft warm golden shimmer bokeh particles
  const bokehCount = 40;
  const bGeo = new T.BufferGeometry(),
    bArr = new Float32Array(bokehCount * 3);
  for (let i = 0; i < bokehCount; i++) {
    bArr[i * 3] = (Math.random() - 0.5) * 3.6;
    bArr[i * 3 + 1] = 0.35 + Math.random() * 2.9;
    bArr[i * 3 + 2] = (Math.random() - 0.5) * 3.6;
  }
  bGeo.setAttribute("position", new T.BufferAttribute(bArr, 3));
  const bc = document.createElement("canvas");
  bc.width = bc.height = 32;
  const bg = bc.getContext("2d"),
    bgrad = bg.createRadialGradient(16, 16, 0, 16, 16, 16);
  bgrad.addColorStop(0, "#fff2d1");
  bgrad.addColorStop(0.45, "rgba(255,190,158,0.75)");
  bgrad.addColorStop(1, "rgba(255,190,158,0)");
  bg.fillStyle = bgrad;
  bg.fillRect(0, 0, 32, 32);
  const bokehMat = new T.PointsMaterial({
    size: 0.24,
    map: new T.CanvasTexture(bc),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const bokeh = new T.Points(bGeo, bokehMat);
  cabin.add(bokeh);

  // Lights that transition from bright neutral to soft warm intimate glow
  const topLight = new T.PointLight("#ffe6c7", 17, 12, 1.5);
  topLight.position.set(0, 3.3, 0);
  cabin.add(topLight);
  const faceLight = new T.PointLight("#fff0de", 9.5, 8, 1.4);
  faceLight.position.set(0, 1.7, 1.3);
  cabin.add(faceLight);
  const warmGlow = new T.PointLight("#ff8aa8", 0, 9, 1.5);
  warmGlow.position.set(0, 1.9, -1.6);
  cabin.add(warmGlow);

  const brightTop = new T.Color("#ffe6c7"),
    intimateTop = new T.Color("#ffb08f");
  const brightFace = new T.Color("#fff0de"),
    intimateFace = new T.Color("#ffd0b5");
  const brightRim = new T.Color("#fff2db"),
    intimateRim = new T.Color("#ffba94");
  const brightHalo = new T.Color("#ffe7bd"),
    intimateHalo = new T.Color("#ff9f87");

  let enterTime = 0;

  function view(t, camera, lookTarget, dt, isPortrait, orbit, reduced = false) {
    enterTime += dt;
    // Doors close smoothly over first ~1.5s
    const doorAmt = T.MathUtils.smoothstep(enterTime, 0.15, 1.65);
    for (const d of doors) {
      d.mesh.position.x = T.MathUtils.lerp(d.side * 1.48, d.side * 0.83, doorAmt);
    }
    // Lighting softens & warms into intimate glow reflected in the mirrors
    const mood = T.MathUtils.smoothstep(enterTime, 0.6, 2.8);
    topLight.color.lerpColors(brightTop, intimateTop, mood);
    topLight.intensity = T.MathUtils.lerp(17, 9.5, mood);
    faceLight.color.lerpColors(brightFace, intimateFace, mood);
    faceLight.intensity = T.MathUtils.lerp(9.5, 5.8, mood);
    warmGlow.intensity = T.MathUtils.lerp(0, 7.2, mood) * (0.94 + Math.sin(t * 1.4) * 0.06);
    rimMat.color.lerpColors(brightRim, intimateRim, mood);
    haloMat.color.lerpColors(brightHalo, intimateHalo, mood);
    mirrorMat.emissiveIntensity = mood * 0.28;

    // Gentle rising hearts & golden bokeh particles
    const showFx = !reduced && mood > 0.1;
    hearts.visible = showFx;
    bokeh.visible = showFx;
    if (showFx) {
      heartMat.opacity = mood * 0.72;
      bokehMat.opacity = mood * 0.65;
      for (let i = 0; i < heartCount * 3; i += 3) {
        hArr[i + 1] += dt * (0.28 + (i % 5) * 0.03);
        hArr[i] += Math.sin(t * 1.2 + i) * dt * 0.12;
        if (hArr[i + 1] > 3.4) hArr[i + 1] = 0.45;
      }
      hGeo.attributes.position.needsUpdate = true;
      for (let i = 0; i < bokehCount * 3; i += 3) {
        bArr[i + 1] += dt * (0.14 + (i % 3) * 0.04);
        if (bArr[i + 1] > 3.45) bArr[i + 1] = 0.3;
      }
      bGeo.attributes.position.needsUpdate = true;
    }

    // Subtle slow cinematic camera pan & gentle breath zoom around the couple
    const autoYaw = reduced ? 0.16 : Math.sin(enterTime * 0.24) * 0.48;
    const yaw = (orbit ? orbit.yaw : 0) + (orbit && orbit.manual ? 0 : autoYaw);
    const pitch = T.MathUtils.clamp(orbit ? orbit.pitch : 0.06, -0.45, 0.62);
    const baseDist = isPortrait ? 2.18 : 1.98;
    const autoDist = reduced ? baseDist : baseDist - mood * 0.2 + Math.sin(enterTime * 0.35) * 0.06;
    const dist = T.MathUtils.clamp(
      orbit && orbit.manual ? orbit.dist : autoDist,
      1.15,
      2.5,
    );
    const goal = new T.Vector3(
      T.MathUtils.clamp(Math.sin(yaw) * Math.cos(pitch) * dist, -2.25, 2.25),
      T.MathUtils.clamp(1.42 + Math.sin(pitch) * dist, 0.55, 3.2),
      T.MathUtils.clamp(Math.cos(yaw) * Math.cos(pitch) * dist, -2.25, 2.25),
    );
    const look = new T.Vector3(0, 1.38 - Math.sin(pitch) * 0.14, 0);
    const k = 1 - Math.exp(-dt * (orbit && orbit.dragging ? 16 : 3.5));
    camera.position.lerp(goal, k);
    lookTarget.lerp(look, k);
  }

  return {
    cabin,
    open() {
      cabin.visible = true;
      enterTime = 0;
      for (const d of doors) {
        d.mesh.position.x = d.side * 1.48;
      }
      warmGlow.intensity = 0;
      mirrorMat.emissiveIntensity = 0;
    },
    close() {
      cabin.visible = false;
    },
    get isIntimate() {
      return enterTime > 0.75;
    },
    view,
  };
}
