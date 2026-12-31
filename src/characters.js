import * as T from "three";

const mat = (c, extra = {}) =>
  new T.MeshStandardMaterial({ color: c, roughness: 0.83, ...extra });

export function makeCouple() {
  const group = new T.Group(),
    rigs = [];

  for (const [i, dir] of [
    [0, 1],
    [1, -1],
  ]) {
    const root = new T.Group(),
      body = new T.Group();
    root.position.x = -dir * 0.43;
    root.add(body);
    group.add(root);

    const coat = mat(i ? "#b96d69" : "#35617b"),
      trim = mat(i ? "#f5d3b7" : "#bf674f"),
      skin = mat("#cf9067"),
      hair = mat("#302328"),
      boots = mat("#302a32"),
      pants = mat(i ? "#584355" : "#2d364b"),
      blushMat = new T.MeshBasicMaterial({
        color: "#f2859a",
        transparent: true,
        opacity: 0,
      });

    const ell = (p, m, x, y, z, a, b, c) => {
      const o = new T.Mesh(new T.SphereGeometry(1, 12, 10), m);
      o.position.set(x, y, z);
      o.scale.set(a, b, c);
      p.add(o);
      return o;
    };
    const tube = (p, m, start, end, r, top = r) => {
      const a = new T.Vector3(...start),
        b = new T.Vector3(...end),
        v = b.clone().sub(a);
      const o = new T.Mesh(
        new T.CylinderGeometry(top, r, v.length(), 12),
        m,
      );
      o.position.copy(a.add(b).multiplyScalar(0.5));
      o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize());
      p.add(o);
      return o;
    };

    const legs = [];
    for (const side of [-1, 1]) {
      const pivot = new T.Group();
      pivot.position.set(side * 0.118, 0.69, 0);
      body.add(pivot);
      tube(pivot, pants, [0, -0.53, 0], [0, 0, 0], 0.08, 0.102);
      ell(pivot, boots, 0, -0.55, -0.034, 0.105, 0.119, 0.146);
      legs.push(pivot);
    }

    tube(body, coat, [0, 0.63, 0], [0, 1.27, 0], i ? 0.33 : 0.295, 0.249);
    ell(body, coat, 0, 1.25, 0, 0.27, 0.155, 0.226);
    tube(body, trim, [0, 1.29, 0], [0, 1.4, 0], 0.216, 0.2);
    tube(
      body,
      trim,
      [dir * -0.115, 1.18, 0.214],
      [dir * -0.115, 1.18, 0.214],
      0.068,
      0.068,
    );

    // Head pivot for natural tilts & nods during proposal and kiss
    const head = new T.Group();
    head.position.set(0, 1.42, 0);
    body.add(head);
    ell(head, skin, 0, 0.15, -0.008, 0.234, 0.27, 0.219);
    ell(head, hair, 0, 0.27, 0.025, 0.247, 0.185, 0.228);
    if (i) {
      ell(head, hair, 0, 0.04, 0.113, 0.243, 0.27, 0.156);
      ell(head, hair, 0.14, 0.26, 0.18, 0.139, 0.145, 0.134);
      ell(head, trim, 0.155, 0.21, 0.241, 0.09, 0.046, 0.035);
    } else {
      ell(head, trim, 0, 0.36, 0.016, 0.252, 0.164, 0.24);
      tube(head, trim, [0, 0.254, 0.017], [0, 0.328, 0.017], 0.251, 0.248);
      ell(head, trim, 0.03, 0.512, 0.022, 0.067, 0.062, 0.067);
    }

    const eyes = [];
    const blushes = [];
    for (const side of [-1, 1]) {
      ell(head, skin, side * 0.226, 0.12, 0, 0.041, 0.059, 0.04);
      eyes.push(
        ell(head, hair, side * 0.084, 0.17, -0.207, 0.02, 0.023, 0.012),
      );
      blushes.push(
        ell(head, blushMat, side * 0.128, 0.11, -0.185, 0.046, 0.028, 0.018),
      );
    }
    // Gentle warm smile arc on front of face (-Z)
    const smile = new T.Mesh(
      new T.TorusGeometry(0.05, 0.0085, 6, 16, Math.PI),
      new T.MeshBasicMaterial({ color: "#7a393c" }),
    );
    smile.position.set(0, 0.08, -0.22);
    smile.rotation.z = Math.PI;
    head.add(smile);

    // Outer arm pivot
    const outer = new T.Group();
    outer.position.set(-dir * 0.235, 1.27, 0);
    body.add(outer);
    tube(outer, coat, [0, 0, 0], [-dir * 0.09, -0.48, 0], 0.109, 0.083);
    ell(outer, skin, -dir * 0.09, -0.5, 0, 0.078, 0.094, 0.076);

    // Inner arm pivot (for holding hands, ring box, mouth/heart reaction, cheek/waist embrace)
    const inner = new T.Group();
    inner.position.set(dir * 0.225, 1.28, 0);
    body.add(inner);
    tube(inner, coat, [0, 0, 0], [dir * 0.12, -0.27, 0], 0.102, 0.082);
    tube(
      inner,
      coat,
      [dir * 0.12, -0.26, 0],
      [dir * 0.19, -0.41, -0.02],
      0.084,
      0.068,
    );
    ell(inner, skin, dir * 0.2, -0.42, -0.02, 0.074, 0.074, 0.069);

    // Open velvet ring box held by the guy (i === 0) during proposal
    let ringBox = null;
    let ringBoxLight = null;
    if (i === 0) {
      ringBox = new T.Group();
      ringBox.position.set(dir * 0.22, -0.44, -0.1);
      ringBox.visible = false;
      inner.add(ringBox);

      const velvet = mat("#4d1323", { roughness: 0.65 });
      const cushion = mat("#f6e7dc", { roughness: 0.9 });
      const base = new T.Mesh(new T.BoxGeometry(0.18, 0.085, 0.16), velvet);
      ringBox.add(base);
      const pad = new T.Mesh(new T.BoxGeometry(0.15, 0.025, 0.13), cushion);
      pad.position.y = 0.042;
      ringBox.add(pad);
      // Hinged open lid
      const lid = new T.Mesh(new T.BoxGeometry(0.18, 0.065, 0.16), velvet);
      lid.position.set(0, 0.1, 0.078);
      lid.rotation.x = -1.18;
      ringBox.add(lid);
      // Sparkling gold engagement ring inside
      const rBand = new T.Mesh(
        new T.TorusGeometry(0.042, 0.01, 10, 28),
        new T.MeshStandardMaterial({
          color: "#ffe196",
          metalness: 0.9,
          roughness: 0.14,
          emissive: "#d48a28",
          emissiveIntensity: 0.85,
        }),
      );
      rBand.position.set(0, 0.072, 0);
      ringBox.add(rBand);
      const rGem = new T.Mesh(
        new T.OctahedronGeometry(0.024, 0),
        new T.MeshBasicMaterial({ color: "#f2fdff" }),
      );
      rGem.position.set(0, 0.12, 0);
      ringBox.add(rGem);
      ringBoxLight = new T.PointLight("#ffe4ad", 0, 2.8, 1.8);
      ringBoxLight.position.set(0, 0.22, -0.04);
      ringBox.add(ringBoxLight);
    }

    rigs.push({
      root,
      body,
      head,
      outer,
      inner,
      legs,
      eyes,
      blushes,
      blushMat,
      smile,
      ringBox,
      ringBoxLight,
      phase: i * 1.05,
      dir,
    });
  }

  let propAmt = 0;
  let kissAmt = 0;

  return {
    group,
    update(t, walk, dt, pose = "walk", accepted = false) {
      const targetProp = pose === "proposal" ? 1 : 0;
      const targetKiss = pose === "kiss" ? 1 : 0;
      propAmt = T.MathUtils.lerp(propAmt, targetProp, 1 - Math.exp(-dt * 2.6));
      kissAmt = T.MathUtils.lerp(kissAmt, targetKiss, 1 - Math.exp(-dt * 2.0));

      for (let idx = 0; idx < rigs.length; idx++) {
        const r = rigs[idx],
          swing = Math.sin(t * 8 + r.phase) * walk;

        // Smooth blush & eyes state
        const blushTarget =
          pose === "proposal"
            ? accepted
              ? 0.58
              : 0.42
            : pose === "kiss"
              ? 0.5
              : 0;
        r.blushMat.opacity = T.MathUtils.lerp(
          r.blushMat.opacity,
          blushTarget,
          1 - Math.exp(-dt * 4),
        );
        const eyesClosed = pose === "kiss" && kissAmt > 0.48;
        for (const e of r.eyes) {
          e.scale.y = T.MathUtils.lerp(
            e.scale.y,
            eyesClosed ? 0.005 : 0.023,
            1 - Math.exp(-dt * 8),
          );
        }
        r.smile.scale.setScalar(
          pose === "proposal" && idx === 1 ? (accepted ? 1.25 : 1.08) : 0.92,
        );

        // Reset ring box by default
        if (r.ringBox) {
          r.ringBox.visible = propAmt > 0.15;
          r.ringBoxLight.intensity = r.ringBox.visible
            ? (1.6 + Math.sin(t * 4) * 0.4) * propAmt
            : 0;
        }

        if (pose === "proposal") {
          const u = propAmt;
          const breath = Math.sin(t * 2.2 + idx * 0.6) * 0.012;
          if (idx === 0) {
            // Him: drops gracefully onto one knee facing her (+X)
            r.root.position.x = T.MathUtils.lerp(r.root.position.x, -0.58, 1 - Math.exp(-dt * 4));
            r.root.position.z = T.MathUtils.lerp(r.root.position.z, 0.08, 1 - Math.exp(-dt * 4));
            r.root.rotation.y = T.MathUtils.lerp(
              r.root.rotation.y,
              -Math.PI / 2,
              1 - Math.exp(-dt * 5),
            );
            r.body.position.y = -0.34 * u + breath * 0.6;
            r.body.rotation.x = -0.1 * u;
            r.body.rotation.z = 0;
            // Front leg bent forward (+X swings down leg toward -Z front), back leg bent behind
            r.legs[0].rotation.x = 1.15 * u;
            r.legs[1].rotation.x = -1.05 * u;
            // Head looks lovingly up at her
            r.head.rotation.x = 0.28 * u + Math.sin(t * 1.6) * 0.02;
            r.head.rotation.z = 0.04 * u;
            // Inner arm holds open glowing ring box forward (+X) & up toward her
            r.inner.rotation.x = 1.32 * u;
            r.inner.rotation.z = -0.14 * u;
            r.inner.rotation.y = 0.08 * u;
            // Outer arm gently rests near knee/heart for balance
            r.outer.rotation.x = 0.45 * u;
            r.outer.rotation.z = 0.16 * u;
            if (r.ringBox) {
              // Counter-rotate to keep ring box upright facing her
              r.ringBox.rotation.x = -1.24 * u;
              r.ringBox.rotation.y = 0.1;
              r.ringBox.position.set(r.dir * 0.16, -0.45, -0.09);
            }
          } else {
            // Her: steps slightly closer, both hands raised forward (+X) near mouth/heart
            const targetX = accepted ? 0.42 : 0.48;
            r.root.position.x = T.MathUtils.lerp(
              r.root.position.x,
              targetX,
              1 - Math.exp(-dt * 3),
            );
            r.root.position.z = T.MathUtils.lerp(
              r.root.position.z,
              0.08,
              1 - Math.exp(-dt * 3),
            );
            r.root.rotation.y = T.MathUtils.lerp(
              r.root.rotation.y,
              Math.PI / 2,
              1 - Math.exp(-dt * 5),
            );
            const hop = accepted ? Math.abs(Math.sin(t * 4.2)) * 0.032 : 0;
            r.body.position.y = breath + hop;
            r.body.rotation.x = -0.06 * u;
            r.body.rotation.z = Math.sin(t * 1.9) * 0.025;
            r.legs[0].rotation.x = 0.1 * u;
            r.legs[1].rotation.x = -0.1 * u;
            // Looks gently down toward him
            r.head.rotation.x = -0.22 * u + (accepted ? Math.sin(t * 5) * 0.05 : 0);
            r.head.rotation.z = 0.06 * u;
            // Both arms swing FORWARD (+X) and inward near her mouth/heart
            r.inner.rotation.x = 1.48 * u;
            r.inner.rotation.z = 0.48 * u;
            r.inner.rotation.y = -0.14 * u;
            r.outer.rotation.x = 1.42 * u;
            r.outer.rotation.z = -0.44 * u;
          }
        } else if (pose === "kiss") {
          const u = kissAmt;
          const sway = Math.sin(t * 1.15) * 0.02 * u;
          // Step close together without clipping coats/heads
          const sep = T.MathUtils.lerp(0.45, 0.36, u);
          r.root.position.x = T.MathUtils.lerp(
            r.root.position.x,
            -r.dir * sep,
            1 - Math.exp(-dt * 3),
          );
          r.root.position.z = T.MathUtils.lerp(
            r.root.position.z,
            0,
            1 - Math.exp(-dt * 3),
          );
          r.root.rotation.y = T.MathUtils.lerp(
            r.root.rotation.y,
            idx === 0 ? -Math.PI / 2 : Math.PI / 2,
            1 - Math.exp(-dt * 4),
          );
          r.body.position.y = Math.sin(t * 1.5 + idx) * 0.006;
          // Gentle lean toward each other
          r.body.rotation.x = -0.09 * u;
          r.body.rotation.z = sway;
          r.legs[0].rotation.x = 0.04 * u;
          r.legs[1].rotation.x = -0.04 * u;
          // Opposite head tilts so kiss looks sweet & natural without nose clipping
          if (idx === 0) {
            r.head.rotation.x = -0.06 * u;
            r.head.rotation.z = 0.16 * u;
            // Arms reach FORWARD (+X) around her waist/back
            r.inner.rotation.x = 1.05 * u;
            r.inner.rotation.z = -0.32 * u;
            r.inner.rotation.y = 0.18 * u;
            r.outer.rotation.x = 1.15 * u;
            r.outer.rotation.z = 0.3 * u;
          } else {
            r.head.rotation.x = 0.08 * u;
            r.head.rotation.z = -0.16 * u;
            // Her inner hand gently lifts FORWARD (+X) to his cheek/neck, outer rests on his shoulder
            r.inner.rotation.x = 1.72 * u;
            r.inner.rotation.z = 0.32 * u;
            r.inner.rotation.y = -0.15 * u;
            r.outer.rotation.x = 1.25 * u;
            r.outer.rotation.z = -0.28 * u;
          }
        } else {
          // Default walking / idle pose
          r.root.position.x = T.MathUtils.lerp(
            r.root.position.x,
            -r.dir * 0.43,
            1 - Math.exp(-dt * 5),
          );
          r.root.position.z = T.MathUtils.lerp(
            r.root.position.z,
            0,
            1 - Math.exp(-dt * 5),
          );
          r.root.rotation.y = T.MathUtils.lerp(
            r.root.rotation.y,
            0,
            1 - Math.exp(-dt * 6),
          );
          r.body.rotation.x = 0;
          r.body.rotation.z = 0;
          r.head.rotation.set(0, 0, 0);
          r.body.position.y =
            0.013 * Math.sin(t * 1.9) + Math.abs(swing) * 0.043;
          r.legs[0].rotation.x = swing * 0.62;
          r.legs[1].rotation.x = -swing * 0.62;
          r.outer.rotation.x = -swing * 0.39;
          r.outer.rotation.z = 0;
          r.inner.rotation.set(0, 0, 0);
        }

        if (r.mixer) {
          r.walk?.setEffectiveWeight(walk);
          r.idle?.setEffectiveWeight(1 - walk);
          r.mixer.update(dt);
        }
      }
    },
    async replace(urls) {
      const { GLTFLoader } = await import(
        "three/addons/loaders/GLTFLoader.js"
      );
      await Promise.all(
        urls.map(async (url, i) => {
          if (!url) return;
          try {
            const gltf = await new GLTFLoader().loadAsync(url),
              r = rigs[i],
              s = gltf.scene,
              box = new T.Box3().setFromObject(s),
              size = box.getSize(new T.Vector3()),
              center = box.getCenter(new T.Vector3());
            if (!size.y) return;
            const k = 1.94 / size.y;
            s.scale.multiplyScalar(k);
            s.position.set(-center.x * k, -box.min.y * k, -center.z * k);
            r.root.add(s);
            r.body.visible = false;
            r.mixer = new T.AnimationMixer(s);
            for (const name of ["idle", "walk"]) {
              const clip = gltf.animations.find(
                (a) => a.name.toLowerCase() === name,
              );
              if (clip) r[name] = r.mixer.clipAction(clip).play();
            }
          } catch {
            console.warn("Could not load a replacement character.");
          }
        }),
      );
    },
  };
}
