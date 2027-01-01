import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

function makeContactShadowTex() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 60);
  grad.addColorStop(0, "rgba(8, 8, 14, 0.55)");
  grad.addColorStop(0.55, "rgba(8, 8, 14, 0.22)");
  grad.addColorStop(1, "rgba(8, 8, 14, 0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(c);
}

function findBone(root, ...candidates) {
  let found = null;
  const set = new Set();
  for (const c of candidates) {
    set.add(c);
    set.add(T.PropertyBinding.sanitizeNodeName(c));
  }
  root.traverse((o) => {
    if (!found && set.has(o.name)) found = o;
  });
  return found;
}

// Reusable scratch math objects for zero-GC per-frame IK & bone aiming
const _p0 = new T.Vector3();
const _p1 = new T.Vector3();
const _p2 = new T.Vector3();
const _dir = new T.Vector3();
const _pole = new T.Vector3();
const _curDir = new T.Vector3();
const _targetDir = new T.Vector3();
const _invParentQ = new T.Quaternion();
const _deltaQ = new T.Quaternion();
const _goalQ = new T.Quaternion();
const _worldQ = new T.Quaternion();

function aimBone(bone, child, targetWorldDir, weight) {
  if (!bone || !child || weight <= 0.001) return;
  bone.updateWorldMatrix(true, false);
  child.updateWorldMatrix(true, false);
  bone.getWorldPosition(_p0);
  child.getWorldPosition(_p1);
  _curDir.subVectors(_p1, _p0);
  if (_curDir.lengthSq() < 1e-6) return;
  _curDir.normalize();
  _targetDir.copy(targetWorldDir).normalize();
  _deltaQ.setFromUnitVectors(_curDir, _targetDir);
  bone.getWorldQuaternion(_worldQ);
  _goalQ.multiplyQuaternions(_deltaQ, _worldQ);
  if (bone.parent) {
    bone.parent.getWorldQuaternion(_invParentQ).invert();
    _goalQ.premultiply(_invParentQ);
  }
  bone.quaternion.slerp(_goalQ, T.MathUtils.clamp(weight, 0, 1));
}

function solveTwoBoneIK(upper, fore, hand, targetWorldPos, poleWorldDir, weight) {
  if (!upper || !fore || !hand || weight <= 0.001) return;
  upper.updateWorldMatrix(true, true);
  upper.getWorldPosition(_p0);
  fore.getWorldPosition(_p1);
  hand.getWorldPosition(_p2);

  const l1 = _p0.distanceTo(_p1);
  const l2 = _p1.distanceTo(_p2);
  if (l1 < 0.02 || l2 < 0.02) return;

  _dir.subVectors(targetWorldPos, _p0);
  const maxReach = (l1 + l2) * 0.985;
  const minReach = Math.abs(l1 - l2) + 0.04;
  const d = T.MathUtils.clamp(_dir.length(), minReach, maxReach);
  _dir.normalize();

  const cosA = T.MathUtils.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));

  _pole.copy(poleWorldDir);
  _pole.addScaledVector(_dir, -_pole.dot(_dir));
  if (_pole.lengthSq() < 1e-5) _pole.set(0, 0, -1);
  _pole.normalize();

  const elbowWorld = _p0
    .clone()
    .addScaledVector(_dir, l1 * cosA)
    .addScaledVector(_pole, l1 * sinA);

  const upperDir = elbowWorld.clone().sub(_p0).normalize();
  aimBone(upper, fore, upperDir, weight);

  fore.updateWorldMatrix(true, true);
  fore.getWorldPosition(_p1);
  const foreDir = targetWorldPos.clone().sub(_p1).normalize();
  aimBone(fore, hand, foreDir, weight);
}

/**
 * Smooth out blocky shoulder caps on the prototype shirt/kurti geometry
 * so the sleeves slope naturally like the character reference.
 */
function refineGarmentGeometry(mesh) {
  const pos = mesh.geometry?.attributes?.position;
  if (!pos) return;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ax = Math.abs(x);
    // Taper protruding deltoid/shoulder corners (y in [1.26, 1.45], |x| > 0.145)
    if (y > 1.25 && y < 1.46 && ax > 0.145) {
      const t = T.MathUtils.smoothstep(ax, 0.145, 0.25) * T.MathUtils.smoothstep(y, 1.25, 1.41);
      pos.setX(i, x * (1 - 0.14 * t));
      pos.setY(i, y - 0.032 * t);
      pos.setZ(i, z * (1 - 0.06 * t));
    }
  }
  pos.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
}

/**
 * Build reference-matched voluminous wavy hair & subtle eyelids on the head bone.
 */
function buildHairAndEyelids(isHer) {
  const g = new T.Group();
  const hairMat = new T.MeshStandardMaterial({
    color: "#141115",
    roughness: 0.64,
    metalness: 0.04,
    envMapIntensity: 0.65,
  });
  const sphere = new T.SphereGeometry(1, 14, 12);
  const addEll = (x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => {
    const m = new T.Mesh(sphere, hairMat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    g.add(m);
    return m;
  };

  if (isHer) {
    // Lush, long wavy black hair flowing behind her shoulders (clear of forehead/eyes)
    addEll(0, 0.165, -0.045, 0.116, 0.095, 0.118);
    addEll(0, 0.03, -0.105, 0.128, 0.175, 0.072, 0.1, 0, 0);
    addEll(0, -0.15, -0.12, 0.132, 0.195, 0.06, 0.06, 0, 0);
    addEll(-0.088, -0.02, -0.075, 0.042, 0.17, 0.052, 0.04, 0, -0.06);
    addEll(0.088, -0.02, -0.075, 0.042, 0.17, 0.052, 0.04, 0, 0.06);
    addEll(0, -0.26, -0.122, 0.108, 0.13, 0.048, 0.05, 0, 0);
  } else {
    // Voluminous tousled black wavy hair on crown & back (clear of forehead/glasses)
    addEll(0, 0.175, -0.038, 0.114, 0.078, 0.118);
    addEll(-0.025, 0.192, -0.008, 0.072, 0.044, 0.072, -0.1, 0, 0.15);
    addEll(0.028, 0.19, -0.01, 0.068, 0.042, 0.068, -0.08, 0, -0.12);
    addEll(0, 0.08, -0.098, 0.102, 0.092, 0.052);
  }

  return g;
}

function buildRingBox() {
  const ringBox = new T.Group();
  ringBox.visible = false;
  const velvet = new T.MeshStandardMaterial({ color: "#4d1323", roughness: 0.65 });
  const cushion = new T.MeshStandardMaterial({ color: "#f6e7dc", roughness: 0.9 });
  const base = new T.Mesh(new T.BoxGeometry(0.14, 0.065, 0.12), velvet);
  ringBox.add(base);
  const pad = new T.Mesh(new T.BoxGeometry(0.115, 0.02, 0.1), cushion);
  pad.position.y = 0.033;
  ringBox.add(pad);
  const lid = new T.Mesh(new T.BoxGeometry(0.14, 0.05, 0.12), velvet);
  lid.position.set(0, 0.08, 0.058);
  lid.rotation.x = -1.18;
  ringBox.add(lid);
  const rBand = new T.Mesh(
    new T.TorusGeometry(0.034, 0.008, 10, 24),
    new T.MeshStandardMaterial({
      color: "#ffe196",
      metalness: 0.92,
      roughness: 0.14,
      emissive: "#d48a28",
      emissiveIntensity: 0.9,
    }),
  );
  rBand.position.set(0, 0.058, 0);
  ringBox.add(rBand);
  const rGem = new T.Mesh(
    new T.OctahedronGeometry(0.02, 0),
    new T.MeshBasicMaterial({ color: "#f2fdff", toneMapped: false }),
  );
  rGem.position.set(0, 0.095, 0);
  ringBox.add(rGem);
  const ringBoxLight = new T.PointLight("#ffe4ad", 0, 2.8, 1.8);
  ringBoxLight.position.set(0, 0.18, -0.03);
  ringBox.add(ringBoxLight);
  return { ringBox, ringBoxLight };
}

export function makeCouple() {
  // Standardized forward axis for `couple.group` and both `root`s is +Z.
  const group = new T.Group();
  const shadowTex = makeContactShadowTex();
  const shadowMat = new T.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.85,
  });
  const shadowGeo = new T.CircleGeometry(0.32, 20);

  const rigs = [];
  for (const [i, dir] of [
    [0, 1],
    [1, -1],
  ]) {
    const isHer = i === 1;
    const root = new T.Group();
    // Side-by-side facing +Z: Shashi (i=0, dir=1) on -X, Partner (i=1, dir=-1) on +X.
    root.position.x = -dir * 0.34;
    group.add(root);

    const contactShadow = new T.Mesh(shadowGeo, shadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.01;
    root.add(contactShadow);

    const { ringBox, ringBoxLight } = !isHer
      ? buildRingBox()
      : { ringBox: null, ringBoxLight: null };
    if (ringBox) {
      ringBox.position.set(0, 0.9, 0.35);
      root.add(ringBox);
    }

    rigs.push({
      root,
      isHer,
      dir,
      contactShadow,
      ringBox,
      ringBoxLight,
      model: null,
      mixer: null,
      idleAction: null,
      walkAction: null,
      sitAction: null,
      bones: {},
      baseY: 0,
      ready: false,
    });
  }

  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);

  // Shared scale preserves natural height difference between Shashi and Partner
  const SHARED_SCALE = 1.04;

  Promise.all([
    loader.loadAsync("/models/shashi.glb"),
    loader.loadAsync("/models/partner.glb"),
  ])
    .then(([shashiGltf, partnerGltf]) => {
      const configs = [
        { rig: rigs[0], gltf: shashiGltf },
        { rig: rigs[1], gltf: partnerGltf },
      ];
      for (const { rig, gltf } of configs) {
        const scene = gltf.scene;
        scene.scale.setScalar(SHARED_SCALE);
        scene.updateMatrixWorld(true);
        const box = new T.Box3().setFromObject(scene);
        rig.baseY = -box.min.y;
        scene.position.set(0, rig.baseY, 0);

        scene.traverse((o) => {
          if (o.isMesh || o.isSkinnedMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
            o.frustumCulled = false;

            const mats = Array.isArray(o.material) ? o.material : [o.material];
            for (const m of mats) {
              if (!m) continue;
              m.envMapIntensity = 0.65;
              if (/Teal cotton|Ikat textile/i.test(m.name)) {
                refineGarmentGeometry(o);
                m.roughness = 0.82;
                m.metalness = 0.02;
              } else if (/skin/i.test(m.name)) {
                m.color.set(rig.isHer ? "#c48462" : "#ba7c5a");
                m.roughness = 0.58;
                m.metalness = 0.0;
              } else if (/likeness/i.test(m.name)) {
                m.roughness = 0.56;
                m.metalness = 0.0;
                m.envMapIntensity = 0.52;
              } else if (/hair highlights/i.test(m.name)) {
                m.color.set("#1f191d");
                m.roughness = 0.58;
              } else if (/hair/i.test(m.name)) {
                m.color.set("#141115");
                m.roughness = 0.64;
                m.metalness = 0.04;
              } else if (/denim|trousers/i.test(m.name)) {
                m.roughness = 0.84;
              } else if (/sneakers|flats|soles/i.test(m.name)) {
                m.roughness = 0.55;
              }
            }
          }
        });

        rig.root.add(scene);
        rig.model = scene;

        // Cache skeleton bones (supporting both dot-separated & Three.js sanitized names)
        const boneMap = {
          hips: ["hips"],
          spine: ["spine"],
          chest: ["chest"],
          neck: ["neck"],
          head: ["head"],
          "L UpperArm": ["upper_arm.L", "Bip01 L UpperArm"],
          "L Forearm": ["forearm.L", "Bip01 L Forearm"],
          "L Hand": ["hand.L", "Bip01 L Hand"],
          "R UpperArm": ["upper_arm.R", "Bip01 R UpperArm"],
          "R Forearm": ["forearm.R", "Bip01 R Forearm"],
          "R Hand": ["hand.R", "Bip01 R Hand"],
          "L Thigh": ["thigh.L", "Bip01 L Thigh"],
          "L Calf": ["shin.L", "Bip01 L Calf"],
          "L Foot": ["foot.L", "Bip01 L Foot"],
          "R Thigh": ["thigh.R", "Bip01 R Thigh"],
          "R Calf": ["shin.R", "Bip01 R Calf"],
          "R Foot": ["foot.R", "Bip01 R Foot"],
        };
        for (const [key, candidates] of Object.entries(boneMap)) {
          rig.bones[key] = findBone(scene, ...candidates);
        }

        // Add reference-matched voluminous black hair attached to head bone
        if (rig.bones.head) {
          const extraHair = buildHairAndEyelids(rig.isHer);
          rig.bones.head.add(extraHair);
        }

        // Attach glowing ring box to Shashi's inner (left) hand
        if (!rig.isHer && rig.ringBox && rig.bones["L Hand"]) {
          rig.bones["L Hand"].add(rig.ringBox);
          rig.ringBox.position.set(0, 0.06, 0.05);
          rig.ringBox.rotation.set(0, 0, 0);
        }

        // Setup AnimationMixer with crossfaded idle & hold_hands_walk clips
        const mixer = new T.AnimationMixer(scene);
        rig.mixer = mixer;
        const idleClip =
          gltf.animations.find((a) => a.name === "idle") || gltf.animations[0];
        const walkClip =
          gltf.animations.find((a) => a.name === "hold_hands_walk") ||
          gltf.animations.find((a) => a.name === "walk") ||
          gltf.animations[0];
        const sitClip = gltf.animations.find((a) => a.name === "sit");

        if (idleClip) {
          rig.idleAction = mixer.clipAction(idleClip);
          rig.idleAction.play();
        }
        if (walkClip) {
          rig.walkAction = mixer.clipAction(walkClip);
          rig.walkAction.setEffectiveWeight(0);
          rig.walkAction.play();
        }
        if (sitClip) {
          rig.sitAction = mixer.clipAction(sitClip);
          rig.sitAction.setEffectiveWeight(0);
          rig.sitAction.play();
        }
        rig.ready = true;
      }
    })
    .catch((err) => {
      console.warn("Could not load personalized GLB characters:", err);
    });

  let propAmt = 0;
  let kissAmt = 0;
  const _handTarget = new T.Vector3();
  const _shL = new T.Vector3();
  const _shR = new T.Vector3();
  const _poleVec = new T.Vector3();
  const _aimVec = new T.Vector3();

  return {
    group,
    rigs,
    update(t, walk, dt, pose = "walk", accepted = false) {
      const targetProp = pose === "proposal" ? 1 : 0;
      const targetKiss = pose === "kiss" ? 1 : 0;
      propAmt = pose === "kiss" ? 0 : T.MathUtils.lerp(propAmt, targetProp, 1 - Math.exp(-dt * 2.8));
      kissAmt = T.MathUtils.lerp(kissAmt, targetKiss, 1 - Math.exp(-dt * 2.2));
      const poseBlend = Math.max(propAmt, kissAmt);
      const walkWeight = poseBlend > 0.25 ? 0 : walk;

      for (let idx = 0; idx < rigs.length; idx++) {
        const r = rigs[idx];

        if (pose === "proposal") {
          if (idx === 0) {
            r.root.position.x = T.MathUtils.lerp(r.root.position.x, -0.56, 1 - Math.exp(-dt * 4));
            r.root.position.z = T.MathUtils.lerp(r.root.position.z, 0.06, 1 - Math.exp(-dt * 4));
            r.root.rotation.y = T.MathUtils.lerp(r.root.rotation.y, Math.PI / 2, 1 - Math.exp(-dt * 5));
            if (r.model) {
              r.model.position.y = T.MathUtils.lerp(
                r.model.position.y,
                r.baseY - 0.36 * propAmt,
                1 - Math.exp(-dt * 6),
              );
            }
          } else {
            const targetX = accepted ? 0.42 : 0.48;
            r.root.position.x = T.MathUtils.lerp(r.root.position.x, targetX, 1 - Math.exp(-dt * 3));
            r.root.position.z = T.MathUtils.lerp(r.root.position.z, 0.06, 1 - Math.exp(-dt * 3));
            r.root.rotation.y = T.MathUtils.lerp(r.root.rotation.y, -Math.PI / 2, 1 - Math.exp(-dt * 5));
            if (r.model) r.model.position.y = T.MathUtils.lerp(r.model.position.y, r.baseY, 1 - Math.exp(-dt * 6));
          }
        } else if (pose === "kiss") {
          const sep = T.MathUtils.lerp(0.34, 0.14, kissAmt);
          r.root.position.x = T.MathUtils.lerp(r.root.position.x, -r.dir * sep, 1 - Math.exp(-dt * 3));
          r.root.position.z = T.MathUtils.lerp(r.root.position.z, 0, 1 - Math.exp(-dt * 3));
          r.root.rotation.y = T.MathUtils.lerp(
            r.root.rotation.y,
            idx === 0 ? Math.PI / 2 : -Math.PI / 2,
            1 - Math.exp(-dt * 4),
          );
          if (r.model) r.model.position.y = T.MathUtils.lerp(r.model.position.y, r.baseY, 1 - Math.exp(-dt * 6));
        } else {
          r.root.position.x = T.MathUtils.lerp(r.root.position.x, -r.dir * 0.34, 1 - Math.exp(-dt * 5));
          r.root.position.z = T.MathUtils.lerp(r.root.position.z, 0, 1 - Math.exp(-dt * 5));
          r.root.rotation.y = T.MathUtils.lerp(r.root.rotation.y, 0, 1 - Math.exp(-dt * 6));
          if (r.model) r.model.position.y = T.MathUtils.lerp(r.model.position.y, r.baseY, 1 - Math.exp(-dt * 6));
        }

        if (r.ringBox) {
          r.ringBox.visible = propAmt > 0.15;
          r.ringBoxLight.intensity = r.ringBox.visible
            ? (1.8 + Math.sin(t * 4) * 0.4) * propAmt
            : 0;
        }

        if (r.mixer) {
          if (r.idleAction) r.idleAction.setEffectiveWeight(1 - walkWeight);
          if (r.walkAction) {
            r.walkAction.setEffectiveWeight(walkWeight);
            r.walkAction.timeScale = 0.9 + walkWeight * 0.5;
          }
          r.mixer.update(dt);
        }
      }

      const male = rigs[0];
      const female = rigs[1];
      if (!male.ready || !female.ready) return;

      // Synchronize walking gait phase between Shashi and Partner
      if (male.walkAction && female.walkAction && walkWeight > 0.05) {
        const dur = female.walkAction.getClip().duration || 1;
        female.walkAction.time = male.walkAction.time % dur;
      }

      // Subtle affectionate head glance & breathing when idle
      if (pose === "walk" && walk < 0.15) {
        const glance = (1 - walk / 0.15) * 0.14 * Math.max(0, Math.sin(t * 0.45));
        if (male.bones.head) male.bones.head.rotation.y -= glance;
        if (female.bones.head) female.bones.head.rotation.y += glance;
      }

      // Synchronized two-avatar hand-holding IK during idle & walk
      const handHoldWeight = Math.max(0, 1 - poseBlend * 1.4);
      if (
        handHoldWeight > 0.02 &&
        male.bones["L UpperArm"] &&
        female.bones["R UpperArm"]
      ) {
        group.updateWorldMatrix(true, true);
        male.bones["L UpperArm"].getWorldPosition(_shL);
        female.bones["R UpperArm"].getWorldPosition(_shR);
        _handTarget.addVectors(_shL, _shR).multiplyScalar(0.5);
        _handTarget.y = group.position.y + 0.88 + Math.sin(t * 7.0) * 0.014 * walk;
        _aimVec.set(0, 0, 0.09).applyQuaternion(group.quaternion);
        _handTarget.add(_aimVec);

        _poleVec.set(0, -0.35, -1).applyQuaternion(group.quaternion).normalize();
        solveTwoBoneIK(
          male.bones["L UpperArm"],
          male.bones["L Forearm"],
          male.bones["L Hand"],
          _handTarget,
          _poleVec,
          handHoldWeight,
        );
        solveTwoBoneIK(
          female.bones["R UpperArm"],
          female.bones["R Forearm"],
          female.bones["R Hand"],
          _handTarget,
          _poleVec,
          handHoldWeight,
        );
      }

      // Kanpur Metro Proposal pose
      if (propAmt > 0.02) {
        const u = propAmt;
        group.updateWorldMatrix(true, true);
        const fwd = new T.Vector3(1, 0, 0).applyQuaternion(group.quaternion);
        const up = new T.Vector3(0, 1, 0).applyQuaternion(group.quaternion);
        const side = new T.Vector3(0, 0, 1).applyQuaternion(group.quaternion);

        aimBone(male.bones["L Thigh"], male.bones["L Calf"], fwd.clone().multiplyScalar(0.9).addScaledVector(up, -0.25), u);
        aimBone(male.bones["L Calf"], male.bones["L Foot"], up.clone().multiplyScalar(-1), u);
        aimBone(male.bones["R Thigh"], male.bones["R Calf"], fwd.clone().multiplyScalar(-0.45).addScaledVector(up, -0.88), u);
        aimBone(male.bones["R Calf"], male.bones["R Foot"], fwd.clone().multiplyScalar(-0.92).addScaledVector(up, -0.35), u);

        const ringGoal = female.root
          .getWorldPosition(new T.Vector3())
          .addScaledVector(up, 1.06)
          .addScaledVector(fwd, -0.45);
        _poleVec.copy(up).multiplyScalar(-1);
        solveTwoBoneIK(
          male.bones["L UpperArm"],
          male.bones["L Forearm"],
          male.bones["L Hand"],
          ringGoal,
          _poleVec,
          u,
        );
        if (male.bones.head) male.bones.head.rotation.x -= 0.24 * u;

        const fHeart = female.root
          .getWorldPosition(new T.Vector3())
          .addScaledVector(up, 1.28)
          .addScaledVector(fwd, -0.18);
        _poleVec.copy(fwd).multiplyScalar(-0.4).addScaledVector(up, -0.9);
        solveTwoBoneIK(
          female.bones["L UpperArm"],
          female.bones["L Forearm"],
          female.bones["L Hand"],
          fHeart.clone().addScaledVector(side, 0.07),
          _poleVec,
          u,
        );
        solveTwoBoneIK(
          female.bones["R UpperArm"],
          female.bones["R Forearm"],
          female.bones["R Hand"],
          fHeart.clone().addScaledVector(side, -0.07),
          _poleVec,
          u,
        );
        if (female.bones.head) female.bones.head.rotation.x += 0.16 * u;
      }

      // Lift Moment Kiss pose
      if (kissAmt > 0.02) {
        const u = kissAmt;
        group.updateWorldMatrix(true, true);
        const toHer = new T.Vector3(1, 0, 0).applyQuaternion(group.quaternion);
        const up = new T.Vector3(0, 1, 0).applyQuaternion(group.quaternion);
        const side = new T.Vector3(0, 0, 1).applyQuaternion(group.quaternion);

        const herPos = female.root.getWorldPosition(new T.Vector3());
        const hisPos = male.root.getWorldPosition(new T.Vector3());

        _poleVec.copy(toHer).multiplyScalar(-0.4).addScaledVector(up, -0.5);
        solveTwoBoneIK(
          male.bones["L UpperArm"],
          male.bones["L Forearm"],
          male.bones["L Hand"],
          herPos.clone().addScaledVector(up, 0.96).addScaledVector(side, -0.18),
          _poleVec.clone().addScaledVector(side, -0.7),
          u,
        );
        solveTwoBoneIK(
          male.bones["R UpperArm"],
          male.bones["R Forearm"],
          male.bones["R Hand"],
          herPos.clone().addScaledVector(up, 0.96).addScaledVector(side, 0.18),
          _poleVec.clone().addScaledVector(side, 0.7),
          u,
        );

        _poleVec.copy(toHer).multiplyScalar(0.4).addScaledVector(up, -0.5);
        solveTwoBoneIK(
          female.bones["L UpperArm"],
          female.bones["L Forearm"],
          female.bones["L Hand"],
          hisPos.clone().addScaledVector(up, 1.44).addScaledVector(side, 0.08),
          _poleVec.clone().addScaledVector(side, 0.6),
          u,
        );
        solveTwoBoneIK(
          female.bones["R UpperArm"],
          female.bones["R Forearm"],
          female.bones["R Hand"],
          hisPos.clone().addScaledVector(up, 1.24).addScaledVector(side, -0.16),
          _poleVec.clone().addScaledVector(side, -0.6),
          u,
        );

        if (male.bones.head) {
          male.bones.head.rotation.x += 0.1 * u;
          male.bones.head.rotation.z += 0.12 * u;
        }
        if (female.bones.head) {
          female.bones.head.rotation.x -= 0.12 * u;
          female.bones.head.rotation.z -= 0.12 * u;
        }
      }
    },
    async replace(urls) {
      await Promise.all(
        urls.map(async (url, i) => {
          if (!url) return;
          try {
            const gltf = await loader.loadAsync(url),
              r = rigs[i],
              s = gltf.scene,
              box = new T.Box3().setFromObject(s),
              size = box.getSize(new T.Vector3()),
              center = box.getCenter(new T.Vector3());
            if (!size.y) return;
            if (r.model) r.model.visible = false;
            const k = (r.isHer ? 1.66 : 1.78) / size.y;
            s.scale.multiplyScalar(k);
            s.position.set(-center.x * k, -box.min.y * k, -center.z * k);
            r.root.add(s);
            r.mixer = new T.AnimationMixer(s);
            for (const name of ["idle", "walk"]) {
              const clip = gltf.animations.find(
                (a) => a.name.toLowerCase() === name,
              );
              if (clip) r[name + "Action"] = r.mixer.clipAction(clip).play();
            }
          } catch {
            console.warn("Could not load a replacement character.");
          }
        }),
      );
    },
  };
}
