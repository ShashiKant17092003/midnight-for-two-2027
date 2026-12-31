import * as T from "three";
import { roadX } from "./landscape.js";
import { marbleTex, metroSignTex, neonSignTex } from "./textures.js";
import { createLightShaft } from "./lighting.js";

export function kanpurMetro(scene) {
  const root = new T.Group();
  scene.add(root);

  const mTex = marbleTex();
  const box = new T.BoxGeometry(),
    cyl = new T.CylinderGeometry(1, 1, 1, 12);
  const mats = new Map();
  function m(color, opts = {}) {
    const key = color + JSON.stringify(opts);
    if (!mats.has(key))
      mats.set(
        key,
        opts.basic
          ? new T.MeshBasicMaterial({ color, ...opts.extra })
          : new T.MeshStandardMaterial({
              color,
              roughness: opts.roughness ?? 0.55,
              metalness: opts.metalness ?? 0.15,
              map: opts.map ?? null,
              emissive: opts.emissive ?? 0x000000,
              emissiveIntensity: opts.emissiveIntensity ?? 0,
            }),
      );
    return mats.get(key);
  }

  function addBox(parent, color, x, y, z, w, h, d, opts = {}) {
    const mesh = new T.Mesh(box, m(color, opts));
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    if (opts.ry) mesh.rotation.y = opts.ry;
    if (opts.rx) mesh.rotation.x = opts.rx;
    mesh.castShadow = !opts.basic;
    mesh.receiveShadow = !opts.basic;
    parent.add(mesh);
    return mesh;
  }

  // Platform & concourse (built around local (0,0,0), anchored at (roadX(metroS), 0, -metroS))
  const stationGroup = new T.Group();
  root.add(stationGroup);

  // Main marble platform deck & approach ramp
  addBox(stationGroup, "#e5ddd4", 0.5, 0.08, 0, 9.6, 0.18, 22, { map: mTex, roughness: 0.45 });
  // Tactile Kanpur Metro yellow safety strip along track edge
  addBox(stationGroup, "#f2c138", 4.95, 0.175, 0, 0.42, 0.02, 22, { basic: true });
  // Viaduct base & track bed
  addBox(stationGroup, "#4c5866", 7.3, -0.35, 0, 4.4, 0.75, 28);
  // Steel rails
  for (const rx of [6.45, 8.05])
    addBox(stationGroup, "#9aa6b5", rx, 0.07, 0, 0.1, 0.1, 28, { metalness: 0.7, roughness: 0.3 });

  // Modern Kanpur Metro canopy & columns
  for (const pz of [-8.5, -2.8, 2.8, 8.5]) {
    addBox(stationGroup, "#cfd8e3", -3.2, 2.4, pz, 0.32, 4.6, 0.32, { metalness: 0.3 });
    addBox(stationGroup, "#184785", -3.2, 4.45, pz, 0.4, 0.35, 0.4);
    // Warm platform bench
    addBox(stationGroup, "#7d5849", -2.2, 0.42, pz, 0.65, 0.08, 1.8);
    addBox(stationGroup, "#2a3542", -2.2, 0.22, pz - 0.65, 0.55, 0.38, 0.08);
    addBox(stationGroup, "#2a3542", -2.2, 0.22, pz + 0.65, 0.55, 0.38, 0.08);
  }
  // Sleek cantilevered roof canopy with Kanpur Metro orange & blue trim
  addBox(stationGroup, "#e6ecf2", 0.6, 4.72, 0, 9.2, 0.18, 22.4, { roughness: 0.4 });
  addBox(stationGroup, "#184785", 5.15, 4.72, 0, 0.22, 0.28, 22.6);
  addBox(stationGroup, "#f26522", 5.22, 4.56, 0, 0.12, 0.12, 22.6, { basic: true });
  // Overhead warm linear light strips
  for (const lx of [-1.2, 2.2])
    addBox(stationGroup, "#ffe6b8", lx, 4.6, 0, 0.22, 0.05, 19.5, { basic: true });

  // Station signage
  const mainSign = new T.Mesh(
    new T.PlaneGeometry(5.2, 1.25),
    new T.MeshBasicMaterial({
      map: metroSignTex("MOTI JHEEL · FOREVER", "KANPUR METRO · कानपुर मेट्रो"),
      side: T.DoubleSide,
    }),
  );
  mainSign.position.set(2.0, 3.65, -3.8);
  stationGroup.add(mainSign);

  const sideSign = new T.Mesh(
    new T.PlaneGeometry(4.2, 1.05),
    new T.MeshBasicMaterial({
      map: metroSignTex("PLATFORM 1 · LOVE LINE", "NEXT STOP: OUR FOREVER"),
      side: T.DoubleSide,
    }),
  );
  sideSign.position.set(-3.0, 3.3, 0);
  sideSign.rotation.y = Math.PI / 2;
  stationGroup.add(sideSign);

  // Sleek Kanpur Metro 3-coach train
  const train = new T.Group();
  train.position.set(7.25, 0.14, 0);
  stationGroup.add(train);
  for (let c = -1; c <= 1; c++) {
    const cz = c * 7.6;
    // Coach body
    addBox(train, "#e2e8f0", 0, 1.65, cz, 2.65, 2.75, 7.1, { metalness: 0.35, roughness: 0.32 });
    // Kanpur Metro signature orange & royal blue livery stripes
    addBox(train, "#f26522", -1.34, 1.05, cz, 0.04, 0.32, 7.05, { basic: true });
    addBox(train, "#184785", -1.34, 0.72, cz, 0.04, 0.22, 7.05);
    // Warm lit passenger windows
    for (let w = -2; w <= 2; w++)
      addBox(train, "#ffe7b3", -1.34, 1.92, cz + w * 1.25, 0.04, 0.75, 0.92, { basic: true });
    // Roof AC / pantograph unit
    addBox(train, "#98a6b5", 0, 3.12, cz, 1.5, 0.2, 3.4);
  }
  // Aerodynamic front nose & headlights
  addBox(train, "#1a293d", 0, 1.95, 11.2, 2.3, 1.15, 0.35);
  for (const hx of [-0.85, 0.85])
    addBox(train, "#fff3cc", hx, 0.95, 11.25, 0.38, 0.22, 0.15, { basic: true });

  // Aesthetic Lift entrance kiosk on the left side of the Metro concourse
  const liftPortal = new T.Group();
  liftPortal.position.set(-3.4, 0.17, 5.2);
  stationGroup.add(liftPortal);
  addBox(liftPortal, "#2e242c", 0, 1.55, 0, 1.8, 3.1, 2.2);
  addBox(liftPortal, "#e8c27a", 0.92, 1.55, 0, 0.12, 3.0, 1.7, {
    metalness: 0.7,
    roughness: 0.25,
    emissive: "#6b4312",
    emissiveIntensity: 0.35,
  });
  addBox(liftPortal, "#fff1d4", 0.88, 1.45, 0, 0.06, 2.55, 1.25, { basic: true });
  const liftSign = new T.Mesh(
    new T.PlaneGeometry(1.7, 0.44),
    new T.MeshBasicMaterial({ map: neonSignTex("LIFT · FOR TWO ♥"), side: T.DoubleSide }),
  );
  liftSign.position.set(0.99, 3.25, 0);
  liftSign.rotation.y = Math.PI / 2;
  liftPortal.add(liftSign);

  // Proposal stage spot & glowing ring aura
  const proposalSpot = new T.Group();
  proposalSpot.position.set(1.3, 0.18, 0);
  stationGroup.add(proposalSpot);
  const auraRing = new T.Mesh(
    new T.TorusGeometry(1.35, 0.04, 10, 64),
    new T.MeshBasicMaterial({ color: "#ffd78e", transparent: true, opacity: 0.75 }),
  );
  auraRing.rotation.x = Math.PI / 2;
  proposalSpot.add(auraRing);

  // Warm cinematic spotlight over the couple during proposal
  const propSpotLight = new T.SpotLight("#ffd9a3", 0, 14, Math.PI / 5.2, 0.65, 1.2);
  propSpotLight.position.set(0.2, 4.5, 1.1);
  propSpotLight.target.position.set(0, 0.7, 0);
  proposalSpot.add(propSpotLight);
  proposalSpot.add(propSpotLight.target);

  const propShaft = createLightShaft("#ffd899", 4.4, 1.55, 0);
  propShaft.mesh.position.set(0, 4.45, 0);
  proposalSpot.add(propShaft.mesh);

  // Subtle floating halo light behind the couple (doesn't block the ring box in his hand)
  const propRing = new T.Group();
  propRing.visible = false;
  propRing.position.set(0, 1.85, -0.45);
  proposalSpot.add(propRing);
  const propGlowDisc = new T.Mesh(
    new T.RingGeometry(0.45, 0.68, 48),
    new T.MeshBasicMaterial({
      color: "#ffe4a8",
      transparent: true,
      opacity: 0.25,
      side: T.DoubleSide,
    }),
  );
  propRing.add(propGlowDisc);

  const metroLight = new T.PointLight("#ffd69c", 14, 20, 1.5);
  metroLight.position.set(1.2, 4.1, 0);
  stationGroup.add(metroLight);

  // Falling rose petals for proposal moment
  const petalCount = 85;
  const pGeo = new T.BufferGeometry(),
    pArr = new Float32Array(petalCount * 3);
  for (let i = 0; i < petalCount; i++) {
    pArr[i * 3] = (Math.random() - 0.5) * 7.5;
    pArr[i * 3 + 1] = Math.random() * 4.5;
    pArr[i * 3 + 2] = (Math.random() - 0.5) * 8.5;
  }
  pGeo.setAttribute("position", new T.BufferAttribute(pArr, 3));
  const pc = document.createElement("canvas");
  pc.width = pc.height = 32;
  const pg = pc.getContext("2d");
  pg.fillStyle = "#ff9bb5";
  pg.beginPath();
  pg.ellipse(16, 16, 11, 7, 0.4, 0, Math.PI * 2);
  pg.fill();
  const petals = new T.Points(
    pGeo,
    new T.PointsMaterial({
      size: 0.28,
      map: new T.CanvasTexture(pc),
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    }),
  );
  petals.visible = false;
  proposalSpot.add(petals);

  // Shimmering golden sparkles around the couple during proposal
  const spCount = 55;
  const spGeo = new T.BufferGeometry(),
    spArr = new Float32Array(spCount * 3);
  for (let i = 0; i < spCount; i++) {
    const ang = Math.random() * Math.PI * 2,
      rad = 0.55 + Math.random() * 2.4;
    spArr[i * 3] = Math.cos(ang) * rad;
    spArr[i * 3 + 1] = 0.3 + Math.random() * 3.0;
    spArr[i * 3 + 2] = Math.sin(ang) * rad;
  }
  spGeo.setAttribute("position", new T.BufferAttribute(spArr, 3));
  const sc = document.createElement("canvas");
  sc.width = sc.height = 32;
  const sg = sc.getContext("2d"),
    sgrad = sg.createRadialGradient(16, 16, 0, 16, 16, 16);
  sgrad.addColorStop(0, "#fff8d6");
  sgrad.addColorStop(0.5, "rgba(255,212,128,0.85)");
  sgrad.addColorStop(1, "rgba(255,212,128,0)");
  sg.fillStyle = sgrad;
  sg.fillRect(0, 0, 32, 32);
  const sparkles = new T.Points(
    spGeo,
    new T.PointsMaterial({
      size: 0.32,
      map: new T.CanvasTexture(sc),
      transparent: true,
      opacity: 0.95,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  sparkles.visible = false;
  proposalSpot.add(sparkles);

  let anchorS = 46;
  function setAnchor(s) {
    anchorS = s;
    stationGroup.position.set(roadX(s), 0, -s);
  }
  setAnchor(anchorS);

  function update(t, dt, proposing, reduced, couplePos) {
    train.position.z = Math.sin(t * 0.25) * 0.35;
    if (proposing && couplePos) {
      proposalSpot.position.set(
        couplePos.x - stationGroup.position.x,
        0.18,
        couplePos.z - stationGroup.position.z,
      );
    }
    const targetSpot = proposing ? 26 : 0;
    propSpotLight.intensity = T.MathUtils.lerp(
      propSpotLight.intensity,
      targetSpot,
      1 - Math.exp(-dt * 3),
    );
    propShaft.setOpacity((propSpotLight.intensity / 26) * 0.14);
    propShaft.mesh.visible = propSpotLight.intensity > 0.3;
    metroLight.intensity = T.MathUtils.lerp(
      metroLight.intensity,
      proposing ? 8 : 14,
      1 - Math.exp(-dt * 3),
    );
    auraRing.scale.setScalar(1 + Math.sin(t * 2.4) * 0.045);
    propRing.visible = proposing;
    petals.visible = proposing && !reduced;
    sparkles.visible = proposing && !reduced;
    if (proposing) {
      propRing.position.y = 1.65 + Math.sin(t * 1.4) * 0.08;
      propGlowDisc.material.opacity = 0.14 + Math.sin(t * 2.2) * 0.06;
      if (!reduced) {
        for (let i = 0; i < petalCount * 3; i += 3) {
          pArr[i + 1] -= dt * 0.72;
          pArr[i] += Math.sin(t * 1.5 + i) * dt * 0.28;
          if (pArr[i + 1] < 0) pArr[i + 1] = 4.4;
        }
        pGeo.attributes.position.needsUpdate = true;
        for (let i = 0; i < spCount * 3; i += 3) {
          spArr[i + 1] += dt * (0.28 + (i % 5) * 0.04);
          if (spArr[i + 1] > 3.6) spArr[i + 1] = 0.25;
        }
        spGeo.attributes.position.needsUpdate = true;
      }
    }
  }

  return {
    root,
    setAnchor,
    get anchorS() {
      return anchorS;
    },
    get worldCenter() {
      return new T.Vector3(roadX(anchorS) + 1.3, 0.18, -anchorS);
    },
    get liftEntry() {
      return new T.Vector3(roadX(anchorS) - 2.3, 0.18, -anchorS + 5.2);
    },
    update,
  };
}
