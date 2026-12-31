import * as T from "three";
import { mat } from "./landscape.js";
export function memoryHouse(scene, samples, loadTexture) {
  const room = new T.Group();
  room.visible = false;
  scene.add(room);
  const meshes = new Map(),
    dummy = new T.Object3D(),
    cube = new T.BoxGeometry();
  function box(color, x, y, z, w, h, d, angle = 0) {
    const m = mat(color);
    if (!meshes.has(m)) meshes.set(m, []);
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.rotation.set(0, angle, 0);
    dummy.updateMatrix();
    meshes.get(m).push(dummy.matrix.clone());
  }
  const size = 4.65,
    gold = "#c9a16d";
  box("#805f52", 0, -0.1, 0, 9.5, 0.2, 9.5);
  for (let i = -9; i <= 9; i++)
    box("#644947", i * 0.5, 0.003, 0, 0.018, 0.004, 9.4);
  box("#875767", 0, 0.012, 0, 3.8, 0.015, 3.25);
  box("#bd9575", 0, 0.023, 0, 3.49, 0.012, 2.94);
  box("#765260", 0, 0.032, 0, 3.37, 0.008, 2.82);
  box("#dcc3a7", 0, 4.95, 0, 9.7, 0.14, 9.7);
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    function wall(c, u, y, depth, w, h, d) {
      const p = new T.Vector3(u, y, -size + depth).applyAxisAngle(
        new T.Vector3(0, 1, 0),
        a,
      );
      box(c, p.x, y, p.z, w, h, d, a);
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
      wall("#ffe1a5", u, 2.93, 0.28, 0.28, 0.34, 0.24);
      wall(gold, u, 2.72, 0.3, 0.33, 0.08, 0.31);
    }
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
    new T.MeshBasicMaterial({ color: "#fff2cb", side: T.DoubleSide }),
  );
  spirit.add(head);
  const spiritLight = new T.PointLight("#ff90ac", 5, 4);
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
  ];
  for (let i = 0; i < 3; i++) {
    const r = new T.Mesh(
      new T.TorusGeometry(1.42 + i * 0.34, 0.052, 12, 96),
      new T.MeshStandardMaterial({
        color: "#ffd98a",
        metalness: 0.74,
        roughness: 0.2,
        emissive: "#d18228",
        emissiveIntensity: 0.72,
      }),
    );
    r.position.y = 1.45;
    room.add(r);
    rings.push(r);
  }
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
    spiritLight.position.copy(head.position);
    spiritLight.intensity = amt * 4.5;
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
    frames.forEach((fr, i) => {
      if (ringMode) {
        const ri = i % 3,
          rad = 1.42 + ri * 0.34 + 0.52,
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
