import * as T from "three";

function makeFabricTex(baseHex, accentHex) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = baseHex;
  g.fillRect(0, 0, 128, 128);
  // Subtle woven wool/cashmere diagonal twill & soft fold shading
  for (let y = 0; y < 128; y += 2) {
    g.fillStyle = y % 4 === 0 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.04)";
    g.fillRect(0, y, 128, 1);
  }
  for (let x = 0; x < 128; x += 4) {
    g.fillStyle = accentHex;
    g.globalAlpha = 0.05;
    g.fillRect(x, 0, 1, 128);
  }
  g.globalAlpha = 1;
  const tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function makeFabricBump() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = "#808080";
  g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) {
    g.fillStyle = y % 4 === 0 ? "#969696" : "#6c6c6c";
    g.fillRect(0, y, 128, 1);
  }
  // Subtle vertical garment drape folds
  const grad = g.createLinearGradient(0, 0, 128, 0);
  grad.addColorStop(0, "rgba(255,255,255,0.12)");
  grad.addColorStop(0.25, "rgba(0,0,0,0.12)");
  grad.addColorStop(0.5, "rgba(255,255,255,0.1)");
  grad.addColorStop(0.75, "rgba(0,0,0,0.12)");
  grad.addColorStop(1, "rgba(255,255,255,0.12)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

const mat = (c, extra = {}) =>
  new T.MeshStandardMaterial({
    color: c,
    roughness: extra.roughness ?? 0.78,
    metalness: extra.metalness ?? 0.04,
    envMapIntensity: extra.envMapIntensity ?? 0.75,
    ...extra,
  });

export function makeCouple() {
  const group = new T.Group(),
    rigs = [];

  const fabricBump = makeFabricBump();
  const maleCoatTex = makeFabricTex("#2d536b", "#497996");
  const femaleCoatTex = makeFabricTex("#b86b68", "#d98f8b");
  const scarfTex = makeFabricTex("#d8b998", "#fff0dc");

  // Shared lightweight geometries
  const sphereGeo = new T.SphereGeometry(1, 14, 12);
  const boxGeo = new T.BoxGeometry(1, 1, 1);

  for (const [i, dir] of [
    [0, 1],
    [1, -1],
  ]) {
    const isHer = i === 1;
    const root = new T.Group(),
      body = new T.Group();
    root.position.x = -dir * 0.42;
    root.add(body);
    group.add(root);

    const coat = mat(isHer ? "#c77874" : "#345d78", {
        map: isHer ? femaleCoatTex : maleCoatTex,
        bumpMap: fabricBump,
        bumpScale: 0.015,
        roughness: 0.84,
      }),
      trim = mat(isHer ? "#f2d8bf" : "#be6850", {
        map: scarfTex,
        roughness: 0.86,
      }),
      skin = new T.MeshPhysicalMaterial({
        color: "#d4956c",
        roughness: 0.56,
        metalness: 0.0,
        clearcoat: 0.06,
        clearcoatRoughness: 0.7,
        sheen: 0.25,
        sheenColor: new T.Color("#ffb899"),
        envMapIntensity: 0.65,
      }),
      hair = mat("#2b1e23", { roughness: 0.68, envMapIntensity: 0.8 }),
      boots = mat("#272128", { roughness: 0.42, metalness: 0.12, envMapIntensity: 0.9 }),
      sole = mat("#161318", { roughness: 0.85 }),
      pants = mat(isHer ? "#4b3949" : "#252f42", { roughness: 0.82 }),
      buttonMat = mat("#d6b274", { metalness: 0.75, roughness: 0.28 }),
      blushMat = new T.MeshBasicMaterial({
        color: "#f2859a",
        transparent: true,
        opacity: 0,
      });

    const ell = (p, m, x, y, z, a, b, c) => {
      const o = new T.Mesh(sphereGeo, m);
      o.position.set(x, y, z);
      o.scale.set(a, b, c);
      p.add(o);
      return o;
    };

    const tube = (p, m, start, end, r, top = r) => {
      const a = new T.Vector3(...start),
        b = new T.Vector3(...end),
        v = b.clone().sub(a);
      const o = new T.Mesh(new T.CylinderGeometry(top, r, v.length(), 12), m);
      o.position.copy(a.add(b).multiplyScalar(0.5));
      o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize());
      p.add(o);
      return o;
    };

    // Detailed articulated legs (hip -> thigh -> knee -> calf -> boot)
    const legs = [];
    for (const side of [-1, 1]) {
      const hipPivot = new T.Group();
      hipPivot.position.set(side * (isHer ? 0.095 : 0.105), 0.78, 0);
      body.add(hipPivot);
      tube(hipPivot, pants, [0, -0.36, 0], [0, 0, 0], 0.068, 0.088);

      const kneePivot = new T.Group();
      kneePivot.position.set(0, -0.36, 0);
      hipPivot.add(kneePivot);
      ell(kneePivot, pants, 0, 0, 0, 0.068, 0.065, 0.068);
      tube(kneePivot, pants, [0, -0.35, 0], [0, 0, 0], 0.056, 0.068);

      // Sculpted boot with cuff, upper, toe box, and sole
      tube(kneePivot, boots, [0, -0.38, 0], [0, -0.24, 0], 0.066, 0.062);
      ell(kneePivot, boots, 0, -0.39, -0.045, 0.068, 0.046, 0.115);
      const bootSole = new T.Mesh(boxGeo, sole);
      bootSole.position.set(0, -0.425, -0.042);
      bootSole.scale.set(0.125, 0.024, 0.22);
      kneePivot.add(bootSole);

      legs.push({ hip: hipPivot, knee: kneePivot });
    }

    // Tailored adult torso & coat with subtle waist cinch, flared coat skirt, lapels & buttons
    const chest = new T.Group();
    chest.position.set(0, 0.78, 0);
    body.add(chest);

    // Coat lower skirt
    tube(chest, coat, [0, -0.14, 0], [0, 0.16, 0], isHer ? 0.235 : 0.205, isHer ? 0.165 : 0.18);
    // Waist belt / cinch
    tube(chest, isHer ? trim : boots, [0, 0.15, 0], [0, 0.19, 0], isHer ? 0.168 : 0.183, isHer ? 0.168 : 0.183);
    // Upper torso / tapered shoulders (no flat cylinder rim)
    tube(chest, coat, [0, 0.18, 0], [0, 0.54, 0], isHer ? 0.165 : 0.182, isHer ? 0.138 : 0.155);
    ell(chest, coat, 0, 0.51, 0, isHer ? 0.205 : 0.235, 0.095, 0.145);

    // Coat buttons down front (-Z)
    for (const by of [0.06, 0.22, 0.36]) {
      ell(chest, buttonMat, 0, by, -0.182, 0.014, 0.014, 0.008);
    }

    // Cozy layered scarf around neck
    tube(chest, trim, [0, 0.52, 0], [0, 0.64, 0], 0.138, 0.125);
    tube(chest, trim, [dir * -0.07, 0.54, -0.11], [dir * -0.09, 0.32, -0.16], 0.042, 0.036);

    // Neck + Head pivot with sculpted face, blinking eyelids, layered hair
    const head = new T.Group();
    head.position.set(0, 0.66, 0);
    chest.add(head);

    // Neck
    tube(head, skin, [0, -0.03, 0], [0, 0.08, 0], 0.058, 0.054);
    // Cranium & jaw
    ell(head, skin, 0, 0.18, -0.005, 0.138, 0.162, 0.136);
    ell(head, skin, 0, 0.105, -0.025, 0.108, 0.09, 0.108);
    // Refined nose
    ell(head, skin, 0, 0.165, -0.138, 0.014, 0.021, 0.017);

    if (isHer) {
      // Layered hair crown, bangs, flowing side locks & low romantic bun
      ell(head, hair, 0, 0.23, 0.015, 0.146, 0.132, 0.146);
      ell(head, hair, -0.062, 0.242, -0.086, 0.082, 0.058, 0.062);
      ell(head, hair, 0.062, 0.242, -0.086, 0.082, 0.058, 0.062);
      ell(head, hair, 0, 0.1, 0.085, 0.135, 0.175, 0.092);
      ell(head, hair, -0.102, 0.125, 0.02, 0.048, 0.155, 0.068);
      ell(head, hair, 0.102, 0.125, 0.02, 0.048, 0.155, 0.068);
      ell(head, hair, 0.078, 0.17, 0.118, 0.074, 0.078, 0.074);
      ell(head, trim, 0.078, 0.16, 0.124, 0.082, 0.028, 0.028);
    } else {
      // Textured dark hair + stylish knit beanie
      ell(head, hair, 0, 0.225, 0.015, 0.144, 0.115, 0.144);
      ell(head, hair, 0, 0.215, -0.095, 0.115, 0.048, 0.055);
      ell(head, trim, 0, 0.285, 0.012, 0.148, 0.105, 0.146);
      tube(head, trim, [0, 0.225, 0.012], [0, 0.275, 0.012], 0.149, 0.147);
      ell(head, trim, 0.01, 0.388, 0.015, 0.04, 0.036, 0.04);
    }

    const eyes = [];
    const eyelids = [];
    const blushes = [];
    const scleraMat = new T.MeshBasicMaterial({ color: "#f8f4ef" });
    const catchMat = new T.MeshBasicMaterial({ color: "#ffffff" });
    for (const side of [-1, 1]) {
      // Ears
      ell(head, skin, side * 0.135, 0.165, 0.0, 0.022, 0.036, 0.02);
      // Eyebrows
      const brow = ell(head, hair, side * 0.052, 0.218, -0.126, 0.026, 0.006, 0.008);
      brow.rotation.z = side * -0.08;
      // Sclera + Iris + Catchlight
      ell(head, scleraMat, side * 0.052, 0.185, -0.127, 0.018, 0.016, 0.008);
      const iris = ell(head, hair, side * 0.052, 0.185, -0.131, 0.012, 0.014, 0.007);
      eyes.push(iris);
      ell(head, catchMat, side * 0.056, 0.19, -0.136, 0.0038, 0.0038, 0.003);
      // Upper eyelid for natural blinking & kiss eyes-closed
      const lid = ell(head, skin, side * 0.052, 0.194, -0.131, 0.02, 0.016, 0.01);
      lid.scale.y = 0.002;
      eyelids.push(lid);
      // Soft cheek blush
      blushes.push(
        ell(head, blushMat, side * 0.082, 0.142, -0.118, 0.03, 0.018, 0.012),
      );
    }

    // Gentle warm smile arc on front of face (-Z)
    const smile = new T.Mesh(
      new T.TorusGeometry(0.028, 0.005, 6, 16, Math.PI),
      new T.MeshBasicMaterial({ color: "#8a4245" }),
    );
    smile.position.set(0, 0.125, -0.136);
    smile.rotation.z = Math.PI;
    head.add(smile);

    // Helper to build articulated arm (upper -> elbow -> forearm -> detailed hand w/ thumb & fingers)
    function makeArm(xOff, sideSign) {
      const shoulder = new T.Group();
      shoulder.position.set(xOff, 0.52, 0);
      chest.add(shoulder);

      tube(shoulder, coat, [0, 0, 0], [sideSign * 0.045, -0.25, 0], 0.058, 0.068);
      const elbow = new T.Group();
      elbow.position.set(sideSign * 0.045, -0.25, 0);
      shoulder.add(elbow);
      ell(elbow, coat, 0, 0, 0, 0.058, 0.055, 0.058);
      tube(elbow, coat, [0, 0, 0], [sideSign * 0.025, -0.22, -0.02], 0.046, 0.056);

      // Detailed hand with palm, thumb & 4 fingers
      const hand = new T.Group();
      hand.position.set(sideSign * 0.025, -0.24, -0.025);
      elbow.add(hand);
      ell(hand, skin, 0, -0.025, 0, 0.034, 0.04, 0.024);
      // Thumb
      ell(hand, skin, -sideSign * 0.024, -0.02, -0.018, 0.011, 0.022, 0.011);
      // Fingers
      for (let f = 0; f < 4; f++) {
        ell(
          hand,
          skin,
          (f - 1.5) * 0.013,
          -0.064,
          -0.004,
          0.0085,
          0.024,
          0.009,
        );
      }
      return { shoulder, elbow, hand };
    }

    const outerArm = makeArm(-dir * (isHer ? 0.195 : 0.225), -dir);
    const innerArm = makeArm(dir * (isHer ? 0.195 : 0.225), dir);

    // Open velvet ring box held by the guy (i === 0) during proposal
    let ringBox = null;
    let ringBoxLight = null;
    if (!isHer) {
      ringBox = new T.Group();
      ringBox.position.set(dir * 0.02, -0.07, -0.07);
      ringBox.visible = false;
      innerArm.hand.add(ringBox);

      const velvet = mat("#4d1323", { roughness: 0.65 });
      const cushion = mat("#f6e7dc", { roughness: 0.9 });
      const base = new T.Mesh(new T.BoxGeometry(0.16, 0.075, 0.14), velvet);
      ringBox.add(base);
      const pad = new T.Mesh(new T.BoxGeometry(0.13, 0.022, 0.115), cushion);
      pad.position.y = 0.038;
      ringBox.add(pad);
      // Hinged open lid
      const lid = new T.Mesh(new T.BoxGeometry(0.16, 0.058, 0.14), velvet);
      lid.position.set(0, 0.09, 0.068);
      lid.rotation.x = -1.18;
      ringBox.add(lid);
      // Sparkling gold engagement ring inside
      const rBand = new T.Mesh(
        new T.TorusGeometry(0.038, 0.009, 10, 28),
        new T.MeshStandardMaterial({
          color: "#ffe196",
          metalness: 0.92,
          roughness: 0.14,
          emissive: "#d48a28",
          emissiveIntensity: 0.9,
        }),
      );
      rBand.position.set(0, 0.065, 0);
      ringBox.add(rBand);
      const rGem = new T.Mesh(
        new T.OctahedronGeometry(0.022, 0),
        new T.MeshBasicMaterial({ color: "#f2fdff", toneMapped: false }),
      );
      rGem.position.set(0, 0.108, 0);
      ringBox.add(rGem);
      ringBoxLight = new T.PointLight("#ffe4ad", 0, 2.8, 1.8);
      ringBoxLight.position.set(0, 0.2, -0.04);
      ringBox.add(ringBoxLight);
    }

    rigs.push({
      root,
      body,
      chest,
      head,
      outerArm,
      innerArm,
      legs,
      eyes,
      eyelids,
      blushes,
      blushMat,
      smile,
      ringBox,
      ringBoxLight,
      phase: i * 1.05,
      dir,
      nextBlink: 1.8 + i * 1.4,
      blinkProg: 0,
    });
  }

  let propAmt = 0;
  let kissAmt = 0;

  return {
    group,
    update(t, walk, dt, pose = "walk", accepted = false) {
      const targetProp = pose === "proposal" ? 1 : 0;
      const targetKiss = pose === "kiss" ? 1 : 0;
      propAmt = T.MathUtils.lerp(propAmt, targetProp, 1 - Math.exp(-dt * 2.8));
      kissAmt = T.MathUtils.lerp(kissAmt, targetKiss, 1 - Math.exp(-dt * 2.2));

      for (let idx = 0; idx < rigs.length; idx++) {
        const r = rigs[idx];
        const swing = Math.sin(t * 7.6 + r.phase) * walk;
        const breath = Math.sin(t * 2.1 + idx * 0.7);

        // Natural periodic blinking
        if (t > r.nextBlink) {
          r.blinkProg += dt * 7.5;
          if (r.blinkProg >= Math.PI) {
            r.blinkProg = 0;
            r.nextBlink = t + 2.8 + Math.random() * 2.4;
          }
        }
        const blinkAmt = r.blinkProg > 0 ? Math.sin(r.blinkProg) : 0;
        const eyesClosed = pose === "kiss" && kissAmt > 0.48;
        const lidScale = eyesClosed ? 0.019 : 0.002 + blinkAmt * 0.017;
        for (const lid of r.eyelids) {
          lid.scale.y = T.MathUtils.lerp(lid.scale.y, lidScale, 1 - Math.exp(-dt * 16));
        }

        // Smooth blush & smile expression
        const blushTarget =
          pose === "proposal"
            ? accepted
              ? 0.56
              : 0.4
            : pose === "kiss"
              ? 0.5
              : 0.12;
        r.blushMat.opacity = T.MathUtils.lerp(
          r.blushMat.opacity,
          blushTarget,
          1 - Math.exp(-dt * 4),
        );
        r.smile.scale.setScalar(
          pose === "proposal" && idx === 1 ? (accepted ? 1.25 : 1.08) : 0.95,
        );

        // Subtle chest breathing
        r.chest.scale.set(
          1 + breath * 0.008,
          1 + breath * 0.006,
          1 + breath * 0.01,
        );

        if (r.ringBox) {
          r.ringBox.visible = propAmt > 0.15;
          r.ringBoxLight.intensity = r.ringBox.visible
            ? (1.7 + Math.sin(t * 4) * 0.4) * propAmt
            : 0;
        }

        if (pose === "proposal") {
          const u = propAmt;
          if (idx === 0) {
            // Him: drops gracefully onto one knee facing her (+X)
            r.root.position.x = T.MathUtils.lerp(r.root.position.x, -0.58, 1 - Math.exp(-dt * 4));
            r.root.position.z = T.MathUtils.lerp(r.root.position.z, 0.08, 1 - Math.exp(-dt * 4));
            r.root.rotation.y = T.MathUtils.lerp(
              r.root.rotation.y,
              -Math.PI / 2,
              1 - Math.exp(-dt * 5),
            );
            r.body.position.y = -0.34 * u + breath * 0.007;
            r.body.rotation.x = -0.08 * u;
            r.body.rotation.z = 0;
            // Articulated kneeling: front thigh forward + knee bent down; back thigh back + knee bent
            r.legs[0].hip.rotation.x = 1.22 * u;
            r.legs[0].knee.rotation.x = -1.25 * u;
            r.legs[1].hip.rotation.x = -0.78 * u;
            r.legs[1].knee.rotation.x = -0.82 * u;
            // Head looks lovingly up at her
            r.head.rotation.x = 0.28 * u + Math.sin(t * 1.6) * 0.02;
            r.head.rotation.y = 0;
            r.head.rotation.z = 0.04 * u;
            // Inner arm holds open glowing ring box forward (+X) & up toward her
            r.innerArm.shoulder.rotation.set(1.22 * u, 0.08 * u, -0.14 * u);
            r.innerArm.elbow.rotation.set(0.24 * u, 0, 0);
            // Outer arm gently rests near knee/heart for balance
            r.outerArm.shoulder.rotation.set(0.45 * u, 0, 0.16 * u);
            r.outerArm.elbow.rotation.set(0.22 * u, 0, 0);
            if (r.ringBox) {
              r.ringBox.rotation.x = -1.42 * u;
              r.ringBox.rotation.y = 0.1;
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
            const hop = accepted ? Math.abs(Math.sin(t * 4.2)) * 0.028 : 0;
            r.body.position.y = breath * 0.008 + hop;
            r.body.rotation.x = -0.05 * u;
            r.body.rotation.z = Math.sin(t * 1.9) * 0.02;
            r.legs[0].hip.rotation.x = 0.08 * u;
            r.legs[0].knee.rotation.x = -0.08 * u;
            r.legs[1].hip.rotation.x = -0.08 * u;
            r.legs[1].knee.rotation.x = 0;
            // Looks gently down toward him
            r.head.rotation.x = -0.22 * u + (accepted ? Math.sin(t * 5) * 0.04 : 0);
            r.head.rotation.y = 0;
            r.head.rotation.z = 0.05 * u;
            // Both arms swing forward and bend strongly at elbows up near her mouth/heart
            r.innerArm.shoulder.rotation.set(0.92 * u, -0.16 * u, 0.28 * u);
            r.innerArm.elbow.rotation.set(1.42 * u, 0, 0);
            r.outerArm.shoulder.rotation.set(0.88 * u, 0, -0.26 * u);
            r.outerArm.elbow.rotation.set(1.38 * u, 0, 0);
          }
        } else if (pose === "kiss") {
          const u = kissAmt;
          const sway = Math.sin(t * 1.15) * 0.014 * u;
          const sep = T.MathUtils.lerp(0.44, 0.29, u);
          r.root.position.x = T.MathUtils.lerp(
            r.root.position.x,
            -r.dir * sep,
            1 - Math.exp(-dt * 3),
          );
          r.root.position.z = T.MathUtils.lerp(r.root.position.z, 0, 1 - Math.exp(-dt * 3));
          r.root.rotation.y = T.MathUtils.lerp(
            r.root.rotation.y,
            idx === 0 ? -Math.PI / 2 : Math.PI / 2,
            1 - Math.exp(-dt * 4),
          );
          r.body.position.y = Math.sin(t * 1.5 + idx) * 0.004;
          r.body.rotation.x = -0.07 * u;
          r.body.rotation.z = sway;
          r.legs[0].hip.rotation.x = 0.04 * u;
          r.legs[0].knee.rotation.x = -0.04 * u;
          r.legs[1].hip.rotation.x = -0.04 * u;
          r.legs[1].knee.rotation.x = 0;
          if (idx === 0) {
            r.head.rotation.x = -0.04 * u;
            r.head.rotation.y = 0;
            r.head.rotation.z = 0.12 * u;
            // His arms wrap around her waist without passing through her torso
            r.innerArm.shoulder.rotation.set(0.68 * u, 0.28 * u, -0.44 * u);
            r.innerArm.elbow.rotation.set(1.25 * u, 0, 0);
            r.outerArm.shoulder.rotation.set(0.72 * u, -0.22 * u, 0.42 * u);
            r.outerArm.elbow.rotation.set(1.18 * u, 0, 0);
          } else {
            r.head.rotation.x = 0.06 * u;
            r.head.rotation.y = 0;
            r.head.rotation.z = -0.12 * u;
            // Her inner hand gently lifts to his cheek, outer wraps his shoulder
            r.innerArm.shoulder.rotation.set(1.12 * u, -0.28 * u, 0.42 * u);
            r.innerArm.elbow.rotation.set(1.42 * u, 0, 0);
            r.outerArm.shoulder.rotation.set(0.88 * u, 0.24 * u, -0.42 * u);
            r.outerArm.elbow.rotation.set(1.22 * u, 0, 0);
          }
        } else {
          // Default walking together & holding hands
          r.root.position.x = T.MathUtils.lerp(
            r.root.position.x,
            -r.dir * 0.36,
            1 - Math.exp(-dt * 5),
          );
          r.root.position.z = T.MathUtils.lerp(r.root.position.z, 0, 1 - Math.exp(-dt * 5));
          r.root.rotation.y = T.MathUtils.lerp(r.root.rotation.y, 0, 1 - Math.exp(-dt * 6));
          r.body.rotation.x = -0.02 * walk;
          r.body.rotation.z = 0;
          // Subtle affectionate glance toward each other while idle
          const lookEachOther = (1 - walk) * r.dir * 0.12 * Math.max(0, Math.sin(t * 0.45));
          r.head.rotation.set(breath * 0.015, lookEachOther, 0);
          r.body.position.y =
            0.01 * Math.sin(t * 1.9) + Math.abs(swing) * 0.036;

          // Articulated leg & knee stride
          r.legs[0].hip.rotation.x = swing * 0.56;
          r.legs[0].knee.rotation.x = -Math.max(0, -swing) * 0.48;
          r.legs[1].hip.rotation.x = -swing * 0.56;
          r.legs[1].knee.rotation.x = -Math.max(0, swing) * 0.48;

          // Outer arm swings naturally with elbow bend
          r.outerArm.shoulder.rotation.set(-swing * 0.36, 0, 0);
          r.outerArm.elbow.rotation.set(0.18 + Math.max(0, -swing) * 0.22, 0, 0);

          // Inner arms reach INWARD (+r.dir) so their hands meet and hold together
          r.innerArm.shoulder.rotation.set(0.18 + swing * 0.06, 0, r.dir * 0.36);
          r.innerArm.elbow.rotation.set(0.28, 0, 0);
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
