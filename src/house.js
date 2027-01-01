import * as T from "three";
import { mat } from "./landscape.js";
import { woodPBR, marbleTex } from "./textures.js";
export function memoryHouse(scene, samples, loadTexture) {
  const room = new T.Group();
  room.visible = false;
  scene.add(room);
  const meshes = new Map(),
    dummy = new T.Object3D(),
    cube = new T.BoxGeometry(),
    wPBR = woodPBR(),
    mTex = marbleTex();
  function box(color, x, y, z, w, h, d, angle = 0, lit = true, tex = null) {
    const m = mat(color, lit, tex);
    if (!meshes.has(m)) meshes.set(m, []);
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.rotation.set(0, angle, 0);
    dummy.updateMatrix();
    meshes.get(m).push(dummy.matrix.clone());
  }
  const size = 4.65,
    gold = "#c9a16d";
  // Polished PBR hardwood floor & plank grooves
  box("#805f52", 0, -0.1, 0, 9.5, 0.2, 9.5, 0, true, wPBR);
  for (let i = -9; i <= 9; i++)
    box("#5c423f", i * 0.5, 0.003, 0, 0.018, 0.004, 9.4);
  // Luxury layered Persian carpet
  box("#875767", 0, 0.012, 0, 3.8, 0.015, 3.25);
  box("#bd9575", 0, 0.023, 0, 3.49, 0.012, 2.94);
  box("#765260", 0, 0.032, 0, 3.37, 0.008, 2.82);
  // Coffered ceiling & crown molding
  box("#dcc3a7", 0, 4.95, 0, 9.7, 0.14, 9.7);
  // Grand gold & crystal chandelier above room center
  box(gold, 0, 4.45, 0, 0.07, 0.9, 0.07);
  box(gold, 0, 3.96, 0, 1.05, 0.06, 0.06);
  box(gold, 0, 3.96, 0, 0.06, 0.06, 1.05);
  box(gold, 0, 3.85, 0, 0.24, 0.16, 0.24);
  for (const [cx, cz] of [
    [-0.5, 0],
    [0.5, 0],
    [0, -0.5],
    [0, 0.5],
    [-0.36, -0.36],
    [0.36, -0.36],
    [-0.36, 0.36],
    [0.36, 0.36],
  ]) {
    box(gold, cx, 4.02, cz, 0.08, 0.05, 0.08);
    box("#ffe7b3", cx, 4.12, cz, 0.065, 0.14, 0.065, 0, false);
    box("#d9f3ff", cx, 3.84, cz, 0.045, 0.12, 0.045, Math.PI / 4, false);
  }
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    function wall(c, u, y, depth, w, h, d, lit = true, tex = null) {
      const p = new T.Vector3(u, y, -size + depth).applyAxisAngle(
        new T.Vector3(0, 1, 0),
        a,
      );
      box(c, p.x, y, p.z, w, h, d, a, lit, tex);
    }
    wall("#be9986", 0, 2.43, 0, 9.5, 4.9, 0.12);
    wall("#354c51", 0, 0.56, 0.09, 9.4, 1.13, 0.1);
    for (const [y, h, c] of [
      [0.095, 0.13, "#283d44"],
      [1.13, 0.1, gold],
      [1.22, 0.042, "#735d52"],
      [4.51, 0.09, gold],
      [4.65, 0.18, "#e3c7a4"],
      [4.8, 0.1, "#6b5152"],
    ])
      wall(c, 0, y, 0.15, 9.5, h, 0.16);
    for (let u = -4; u <= 4; u++)
      wall("#486369", u * 1.03, 0.55, 0.16, 0.038, 0.89, 0.032);
    for (const u of [-3.86, 3.86]) {
      wall("#9c7856", u, 2.62, 0.16, 0.17, 0.57, 0.12);
      wall("#ffe1a5", u, 2.93, 0.28, 0.28, 0.34, 0.24, false);
      wall(gold, u, 2.72, 0.3, 0.33, 0.08, 0.31);
    }
    // Draped velvet curtain panels & corner wainscoting accent
    for (const u of [-4.22, 4.22]) {
      wall("#5e2c3e", u, 2.78, 0.2, 0.36, 3.35, 0.12);
      wall(gold, u, 4.46, 0.22, 0.44, 0.06, 0.14);
    }
    // Low luxury sofa & marble side table along wall base (below photo frames)
    if (k % 2 === 0) {
      wall("#5a3242", 0, 0.26, 0.62, 2.35, 0.4, 0.72);
      wall("#6e3f52", 0, 0.56, 0.34, 2.35, 0.44, 0.16);
      wall("#6e3f52", -1.1, 0.44, 0.62, 0.16, 0.36, 0.72);
      wall("#6e3f52", 1.1, 0.44, 0.62, 0.16, 0.36, 0.72);
      wall("#e8cfb2", -0.72, 0.52, 0.56, 0.34, 0.24, 0.18);
      wall("#d89aa8", 0.72, 0.52, 0.56, 0.34, 0.24, 0.18);
      wall(gold, 0, 0.22, 1.32, 0.9, 0.04, 0.55);
      wall("#dfd5ca", 0, 0.26, 1.32, 0.86, 0.04, 0.52, true, mTex);
    }
  }
  // Corner potted indoor plants & warm floor lamps
  for (const [px, pz] of [
    [-3.75, -3.75],
    [3.75, 3.75],
  ]) {
    box("#5c443e", px, 0.24, pz, 0.44, 0.48, 0.44);
    box(gold, px, 0.46, pz, 0.48, 0.05, 0.48);
    box("#3d2d28", px, 0.78, pz, 0.08, 0.7, 0.08);
    box("#265946", px, 1.15, pz, 0.52, 0.44, 0.52, 0.4);
    box("#316e56", px + 0.1, 1.36, pz - 0.08, 0.36, 0.32, 0.36, 0.9);
  }
  for (const [lx, lz] of [
    [3.75, -3.75],
    [-3.75, 3.75],
  ]) {
    box(gold, lx, 0.04, lz, 0.38, 0.06, 0.38);
    box(gold, lx, 0.95, lz, 0.06, 1.82, 0.06);
    box("#ffe3a8", lx, 1.88, lz, 0.38, 0.32, 0.38, 0, false);
  }
  for (const [m, list] of meshes) {
    const ins = new T.InstancedMesh(cube, m, list.length);
    list.forEach((mat4, i) => ins.setMatrixAt(i, mat4));
    room.add(ins);
  }
  const lamp = new T.PointLight("#ffc087", 23, 13, 2);
  lamp.position.set(0, 3.85, 0);
  room.add(lamp);
  const spirit = new T.Group();
  scene.add(spirit);
  spirit.visible = false;
  const sc = document.createElement("canvas");
  sc.width = sc.height = 96;
  const sg = sc.getContext("2d"),
    grad = sg.createRadialGradient(48, 48, 0, 48, 48, 48);
  for (const [stop, col] of [
    [0, "#fff8db"],
    [0.12, "#ffd8bd"],
    [0.26, "rgba(255,148,173,.8)"],
    [0.6, "rgba(255,105,158,.22)"],
    [1, "rgba(255,120,165,0)"],
  ])
    grad.addColorStop(stop, col);
  sg.fillStyle = grad;
  sg.fillRect(0, 0, 96, 96);
  const stex = new T.CanvasTexture(sc),
    trail = Array.from({ length: 32 }, (_, i) => {
      const sp = new T.Sprite(
        new T.SpriteMaterial({
          map: stex,
          color: i % 2 ? "#ffcbb0" : "#ffb1cb",
          blending: T.AdditiveBlending,
          transparent: true,
          depthWrite: false,
        }),
      );
      spirit.add(sp);
      return sp;
    }),
    heart = new T.Shape();
  heart.moveTo(0, -0.13);
  heart.bezierCurveTo(-0.36, 0.11, -0.115, 0.26, 0, 0.12);
  heart.bezierCurveTo(0.115, 0.26, 0.36, 0.11, 0, -0.13);
  const head = new T.Mesh(
    new T.ShapeGeometry(heart),
    new T.MeshBasicMaterial({ color: "#fff5d6", side: T.DoubleSide, toneMapped: false }),
  );
  spirit.add(head);
  const spiritCore = new T.Mesh(
    new T.ShapeGeometry(heart),
    new T.MeshBasicMaterial({ color: "#ff9ec4", side: T.DoubleSide, transparent: true, opacity: 0.65, toneMapped: false }),
  );
  spiritCore.scale.setScalar(1.38);
  spirit.add(spiritCore);
  const spiritSparkles = Array.from({ length: 14 }, (_, i) => {
    const sp = new T.Sprite(
      new T.SpriteMaterial({
        map: stex,
        color: i % 2 ? "#ffe8a6" : "#ff9ec4",
        blending: T.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    );
    spirit.add(sp);
    return sp;
  });
  const spiritLight = new T.PointLight("#ff90ac", 5.5, 4.5);
  spirit.add(spiritLight);
  const frames = [],
    rings = [];
  let gen = 0,
    index = 0,
    ringMode = false,
    sources = [];
  const ringAxes = [
    new T.Euler(0.72, 0, 0.24),
    new T.Euler(-0.68, 0, 0.96),
    new T.Euler(1.16, 0, -0.78),
    new T.Euler(0.32, 0, -1.12),
  ];
  for (let i = 0; i < 4; i++) {
    const r = new T.Mesh(
      new T.TorusGeometry(1.48 + i * 0.3, 0.056, 14, 96),
      new T.MeshStandardMaterial({
        color: "#ffe099",
        metalness: 0.85,
        roughness: 0.16,
        envMapIntensity: 1.45,
        emissive: "#d98c2b",
        emissiveIntensity: 0.85,
      }),
    );
    r.position.y = 1.45;
    room.add(r);
    rings.push(r);
  }
  const ringGlow = new T.PointLight("#ffd68a", 0, 6);
  ringGlow.position.set(0, 1.55, 0);
  room.add(ringGlow);
  const ringDustCount = 72;
  const ringDustGeo = new T.BufferGeometry();
  const ringDustArr = new Float32Array(ringDustCount * 3);
  ringDustGeo.setAttribute("position", new T.BufferAttribute(ringDustArr, 3));
  const ringDust = new T.Points(
    ringDustGeo,
    new T.PointsMaterial({
      size: 0.09,
      map: stex,
      color: "#ffe4a8",
      transparent: true,
      opacity: 0.85,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  ringDust.visible = false;
  room.add(ringDust);
  function clear() {
    gen++;
    for (const f of frames) {
      room.remove(f);
      f.traverse((o) => {
        if (o.userData.unique) {
          o.material.map?.dispose();
          o.material.dispose();
          o.geometry.dispose();
        }
      });
    }
    frames.length = 0;
  }
  function open(house, hi) {
    clear();
    index = 0;
    ringMode = false;
    const myGen = gen;
    sources = house.photos.length
      ? house.photos.map((k) => "/api/media?file=" + encodeURIComponent(k))
      : Array.from({ length: 10 }, (_, i) => samples[(hi + i) % samples.length]);
    const perWall = Math.ceil(sources.length / 4);
    sources.forEach((src, i) => {
      const wall = Math.floor(i / perWall),
        slot = i % perWall,
        count = Math.min(perWall, sources.length - wall * perWall),
        cols = Math.min(count, 3),
        rows = Math.ceil(count / 3),
        col = slot % 3,
        row = Math.floor(slot / 3),
        inRow = Math.min(cols, count - row * 3),
        uStep = cols === 2 ? 3.05 : 2.56,
        u = (col - (inRow - 1) / 2) * uStep,
        yStep = rows >= 3 ? 1.12 : 1.68,
        yTop = rows >= 3 ? 3.82 : 3.58,
        y = rows === 1 ? 2.65 : yTop - row * yStep,
        f = new T.Group(),
        angle = (wall * Math.PI) / 2;
      f.position
        .set(u, y, -size + 0.22)
        .applyAxisAngle(new T.Vector3(0, 1, 0), angle);
      f.rotation.y = angle;
      const fw = cols === 1 ? 3.15 : cols === 2 ? 2.55 : 2.25,
        fh = rows === 1 ? 2.12 : rows === 2 ? 1.54 : 0.98;
      function part(c, z, w, h, d) {
        const m = new T.Mesh(cube, mat(c));
        m.position.z = z;
        m.scale.set(w, h, d);
        f.add(m);
      }
      part("#493c3e", 0, fw + 0.15, fh + 0.15, 0.15);
      part(gold, 0.085, fw + 0.08, fh + 0.08, 0.048);
      part("#efe0c9", 0.12, fw, fh, 0.041);
      const art = new T.Mesh(
        new T.PlaneGeometry(fw - 0.16, fh - 0.16),
        new T.MeshBasicMaterial({ color: 0xffffff }),
      );
      art.userData.unique = true;
      art.position.z = 0.15;
      f.add(art);
      loadTexture(
        src,
        (tex) => {
          if (myGen !== gen) {
            tex.dispose();
            return;
          }
          art.material.map = tex;
          const imgR = tex.image.width / tex.image.height,
            boxR = (fw - 0.16) / (fh - 0.16);
          if (imgR > boxR) tex.repeat.x = boxR / imgR;
          else tex.repeat.y = imgR / boxR;
          tex.offset.set((1 - tex.repeat.x) / 2, (1 - tex.repeat.y) / 2);
          art.material.needsUpdate = true;
        },
        samples[(hi + i) % samples.length],
      );
      f.userData = { index: i, wall, home: f.position.clone(), angle };
      room.add(f);
      frames.push(f);
    });
    room.visible = true;
    return sources.length;
  }
  function animateSpirit(t, pos, cam, amt, reduced) {
    spirit.visible = amt > 0;
    if (!spirit.visible) return;
    spirit.position.copy(pos);
    const base = t * (reduced ? 0.22 : 1.15);
    for (let i = 0; i < trail.length; i++) {
      const a = base - i * 0.074,
        rad = 1.13 + 0.17 * Math.sin(a * 1.6),
        sp = trail[i];
      sp.position.set(
        Math.cos(a) * rad,
        1.26 + 0.53 * Math.sin(a * 1.65),
        Math.sin(a) * rad,
      );
      sp.scale.setScalar((i === 0 ? 0.68 : 0.16 * (1 - i / 34)) * amt);
      sp.material.opacity = amt * (1 - i / 34);
    }
    head.position.copy(trail[0].position);
    head.quaternion.copy(cam.quaternion);
    head.scale.setScalar(amt);
    spiritCore.position.copy(head.position);
    spiritCore.quaternion.copy(cam.quaternion);
    spiritCore.scale.setScalar(amt * (1.3 + 0.14 * Math.sin(t * 4.5)));
    for (let i = 0; i < spiritSparkles.length; i++) {
      const sp = spiritSparkles[i],
        sa = t * 2.1 + i * ((Math.PI * 2) / spiritSparkles.length),
        sr = 0.28 + 0.14 * Math.sin(t * 3.1 + i);
      sp.position.set(
        head.position.x + Math.cos(sa) * sr,
        head.position.y + Math.sin(sa * 1.4) * 0.24,
        head.position.z + Math.sin(sa) * sr,
      );
      sp.scale.setScalar((0.08 + 0.04 * Math.sin(t * 5 + i)) * amt);
      sp.material.opacity = amt * (0.55 + 0.4 * Math.sin(t * 4 + i));
    }
    spiritLight.position.copy(head.position);
    spiritLight.intensity = amt * 5.2;
  }
  function view(t, cam, target, dt, isPortrait, reduced, orbit) {
    const f = frames[index];
    if (!f) return;
    const goal = new T.Vector3(),
      look = new T.Vector3(),
      angle = f.userData.angle;
    if (ringMode) {
      const a = (reduced ? 0 : t * 0.1) + (orbit ? orbit.yaw : 0),
        pitch = T.MathUtils.clamp(orbit ? orbit.pitch : 0.21, -0.32, 1.1),
        dist = T.MathUtils.clamp(orbit ? orbit.dist : 3.45, 1.9, 4.3);
      goal.set(
        Math.sin(a) * Math.cos(pitch) * dist,
        T.MathUtils.clamp(1.55 + Math.sin(pitch) * dist, 0.45, 4.45),
        Math.cos(a) * Math.cos(pitch) * dist,
      );
      look.set(0, 1.35, 0);
    } else if (orbit && orbit.manual) {
      const a = angle + orbit.yaw,
        pitch = T.MathUtils.clamp(orbit.pitch, -0.85, 0.85),
        dist = T.MathUtils.clamp(orbit.dist, 1.4, 4.2);
      goal.set(
        T.MathUtils.clamp(Math.sin(a) * Math.cos(pitch) * dist, -4.15, 4.15),
        T.MathUtils.clamp(1.95 + Math.sin(pitch) * dist, 0.45, 4.45),
        T.MathUtils.clamp(Math.cos(a) * Math.cos(pitch) * dist, -4.15, 4.15),
      );
      look.set(0, T.MathUtils.clamp(1.95 - Math.sin(pitch) * 0.5, 0.6, 3.8), 0);
    } else {
      const dist = orbit
        ? T.MathUtils.clamp(orbit.dist, 1.6, 4.3)
        : isPortrait
          ? 3.54
          : 3.73;
      goal
        .set(0, 2.07, dist)
        .applyAxisAngle(new T.Vector3(0, 1, 0), angle);
      look.copy(f.userData.home);
      look.y -= 0.28;
    }
    const k = 1 - Math.exp(-dt * (orbit && orbit.dragging ? 16 : 6));
    cam.position.lerp(goal, k);
    target.lerp(look, k);
    rings.forEach((r, i) => {
      r.visible = ringMode;
      const base = ringAxes[i],
        spin = reduced ? 0 : t * (i % 2 ? -0.24 : 0.28);
      r.rotation.set(base.x, spin, base.z);
    });
    ringGlow.intensity = ringMode ? 7.5 : 0;
    ringDust.visible = ringMode && !reduced;
    if (ringDust.visible) {
      for (let i = 0; i < ringDustCount; i++) {
        const ri = i % 4,
          rad = 1.48 + ri * 0.3 + Math.sin(t * 1.4 + i) * 0.14,
          a = t * (ri % 2 ? -0.35 : 0.38) + (i * Math.PI * 2) / ringDustCount;
        const p = new T.Vector3(Math.cos(a) * rad, Math.sin(t * 2 + i) * 0.12, Math.sin(a) * rad);
        p.applyEuler(ringAxes[ri]);
        ringDustArr[i * 3] = p.x;
        ringDustArr[i * 3 + 1] = 1.45 + p.y;
        ringDustArr[i * 3 + 2] = p.z;
      }
      ringDustGeo.attributes.position.needsUpdate = true;
    }
    frames.forEach((fr, i) => {
      if (ringMode) {
        const ri = i % 4,
          rad = 1.48 + ri * 0.3 + 0.54,
          a =
            (reduced ? 0 : t * (ri % 2 ? -0.18 : 0.2)) +
            (i * 2 * Math.PI) / frames.length;
        const p = new T.Vector3(Math.cos(a) * rad, 0, Math.sin(a) * rad);
        p.applyEuler(ringAxes[ri]);
        fr.position.set(p.x, T.MathUtils.clamp(1.45 + p.y, 0.55, 4.1), p.z);
        fr.scale.setScalar(0.54);
        fr.lookAt(cam.position);
      } else {
        fr.position.copy(fr.userData.home);
        fr.rotation.set(0, fr.userData.angle, 0);
        fr.scale.setScalar(1);
      }
    });
  }
  return {
    room,
    open,
    view,
    animateSpirit,
    frames,
    get sources() {
      return sources;
    },
    get index() {
      return index;
    },
    get ringMode() {
      return ringMode;
    },
    step(d) {
      index = (index + d + frames.length) % frames.length;
    },
    toggle() {
      ringMode = !ringMode;
    },
    close() {
      clear();
      room.visible = false;
      spirit.visible = false;
    },
  };
}
