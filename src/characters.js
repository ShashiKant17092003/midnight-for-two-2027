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
  const tex = new T.CanvasTexture(c);
  return tex;
}

function stripRootMotion(clip) {
  const cloned = clip.clone();
  for (const track of cloned.tracks) {
    // Rocketbox animations move Bip01 or Bip01 Pelvis in X/Z for root motion.
    // Lock X/Z to frame 0 so walking stays in-place while preserving vertical Y bounce.
    if (
      /^(Bip01|Bip01 Pelvis)\.position$/i.test(track.name) &&
      track.values.length >= 3
    ) {
      const x0 = track.values[0];
      const z0 = track.values[2];
      for (let i = 0; i < track.values.length; i += 3) {
        track.values[i] = x0;
        track.values[i + 2] = z0;
      }
    }
  }
  return cloned;
}

function findBone(root, name) {
  const sanitized = T.PropertyBinding.sanitizeNodeName(name);
  let found = null;
  root.traverse((o) => {
    if (!found && (o.name === sanitized || o.name === name)) found = o;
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

/**
 * Aim a bone so its child-pointing axis aligns with `targetWorldDir`, blended by `weight`.
 */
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

/**
 * Analytical 2-bone IK solver in world space for natural hand-holding.
 */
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

  // Law of cosines for shoulder angle
  const cosA = T.MathUtils.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));

  // Orthonormal bend plane using pole vector (elbow points backward/outward)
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

function setMorph(morphMeshes, name, value) {
  for (const m of morphMeshes) {
    const idx = m.morphTargetDictionary?.[name];
    if (idx !== undefined && m.morphTargetInfluences) {
      m.morphTargetInfluences[idx] = value;
    }
  }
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

function buildWinterScarf() {
  const g = new T.Group();
  const mat = new T.MeshStandardMaterial({
    color: "#e6c3ab",
    roughness: 0.88,
    metalness: 0.02,
    envMapIntensity: 0.6,
  });
  const collar = new T.Mesh(new T.TorusGeometry(0.085, 0.03, 10, 24), mat);
  collar.rotation.x = Math.PI / 2;
  collar.scale.set(1.05, 1.15, 0.85);
  g.add(collar);
  const tail = new T.Mesh(new T.BoxGeometry(0.065, 0.24, 0.022), mat);
  tail.position.set(0.045, -0.12, 0.078);
  tail.rotation.set(-0.18, 0, -0.12);
  g.add(tail);
  return g;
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
    // Standing side-by-side facing +Z:
    // Male (i=0, dir=1) on -X (left), Female (i=1, dir=-1) on +X (right).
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
      bones: {},
      morphMeshes: [],
      nextBlink: 1.6 + i * 1.3,
      blinkProg: 0,
      ready: false,
    });
  }

  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);

  // Load optimized MIT-licensed Rocketbox GLB human models & motion-captured clips
  Promise.all([
    loader.loadAsync("/models/male.glb"),
    loader.loadAsync("/models/female.glb"),
    loader.loadAsync("/models/anims-male.glb"),
    loader.loadAsync("/models/anims-female.glb"),
  ])
    .then(([maleGltf, femaleGltf, maleAnims, femaleAnims]) => {
      const configs = [
        { rig: rigs[0], gltf: maleGltf, anims: maleAnims, targetH: 1.78 },
        { rig: rigs[1], gltf: femaleGltf, anims: femaleAnims, targetH: 1.66 },
      ];
      for (const { rig, gltf, anims, targetH } of configs) {
        const scene = gltf.scene;
        const box = new T.Box3().setFromObject(scene);
        const size = box.getSize(new T.Vector3());
        const scale = size.y > 0.1 ? targetH / size.y : 1;
        scene.scale.setScalar(scale);
        scene.position.set(0, -box.min.y * scale, 0);

        scene.traverse((o) => {
          if (o.isMesh || o.isSkinnedMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
            o.frustumCulled = false;
            if (o.morphTargetDictionary) rig.morphMeshes.push(o);
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            for (const m of mats) {
              if (!m) continue;
              m.envMapIntensity = 0.72;
              if (/opacity/i.test(m.name)) {
                m.alphaTest = 0.35;
                m.transparent = false;
                m.depthWrite = true;
                m.side = T.DoubleSide;
              } else if (/head/i.test(m.name)) {
                // Warm natural South Asian skin & rich dark hair balance
                m.color.set("#dfbaa2");
                m.roughness = Math.max(0.48, m.roughness ?? 0.58);
                m.metalness = 0.0;
              } else {
                m.roughness = Math.max(0.58, m.roughness ?? 0.72);
              }
            }
          }
        });

        rig.root.add(scene);
        rig.model = scene;

        // Cache key Bip01 skeleton bones
        const names = [
          "Pelvis",
          "Spine",
          "Spine1",
          "Spine2",
          "Neck",
          "Head",
          "L UpperArm",
          "L Forearm",
          "L Hand",
          "R UpperArm",
          "R Forearm",
          "R Hand",
          "L Thigh",
          "L Calf",
          "L Foot",
          "R Thigh",
          "R Calf",
          "R Foot",
        ];
        for (const n of names) {
          rig.bones[n] = findBone(scene, `Bip01 ${n}`);
        }

        // Attach glowing ring box to male's inner (left) hand
        if (!rig.isHer && rig.ringBox && rig.bones["L Hand"]) {
          rig.bones["L Hand"].add(rig.ringBox);
          rig.ringBox.position.set(0.06, 0, 0.04);
          rig.ringBox.rotation.set(0, 0, 0);
        }

        // Setup AnimationMixer with in-place stripped walk & idle clips
        const mixer = new T.AnimationMixer(scene);
        rig.mixer = mixer;
        const idleClip =
          anims.animations.find((a) => a.name === "idle") || anims.animations[0];
        const walkClipRaw =
          anims.animations.find((a) => a.name === "stroll") ||
          anims.animations.find((a) => a.name === "walk") ||
          anims.animations[0];

        if (idleClip) {
          rig.idleAction = mixer.clipAction(idleClip);
          rig.idleAction.play();
        }
        if (walkClipRaw) {
          const walkClip = stripRootMotion(walkClipRaw);
          rig.walkAction = mixer.clipAction(walkClip);
          rig.walkAction.setEffectiveWeight(0);
          rig.walkAction.play();
        }
        rig.ready = true;
      }
    })
    .catch((err) => {
      console.warn("Could not load GLB characters:", err);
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
      propAmt = T.MathUtils.lerp(propAmt, targetProp, 1 - Math.exp(-dt * 2.8));
      kissAmt = T.MathUtils.lerp(kissAmt, targetKiss, 1 - Math.exp(-dt * 2.2));
      const poseBlend = Math.max(propAmt, kissAmt);
      const walkWeight = poseBlend > 0.25 ? 0 : walk;

      // 1. Update positions, root orientations (+Z forward), and AnimationMixers
      for (let idx = 0; idx < rigs.length; idx++) {
        const r = rigs[idx];

        if (pose === "proposal") {
          if (idx === 0) {
            // Male on left (-X), rotates +PI/2 so his +Z forward faces +X (toward her)
            r.root.position.x = T.MathUtils.lerp(r.root.position.x, -0.58, 1 - Math.exp(-dt * 4));
            r.root.position.z = T.MathUtils.lerp(r.root.position.z, 0.06, 1 - Math.exp(-dt * 4));
            r.root.rotation.y = T.MathUtils.lerp(r.root.rotation.y, Math.PI / 2, 1 - Math.exp(-dt * 5));
            if (r.model) r.model.position.y = T.MathUtils.lerp(r.model.position.y, -0.44 * propAmt, 1 - Math.exp(-dt * 6));
          } else {
            // Female on right (+X), rotates -PI/2 so her +Z forward faces -X (toward him)
            const targetX = accepted ? 0.42 : 0.48;
            r.root.position.x = T.MathUtils.lerp(r.root.position.x, targetX, 1 - Math.exp(-dt * 3));
            r.root.position.z = T.MathUtils.lerp(r.root.position.z, 0.06, 1 - Math.exp(-dt * 3));
            r.root.rotation.y = T.MathUtils.lerp(r.root.rotation.y, -Math.PI / 2, 1 - Math.exp(-dt * 5));
            if (r.model) r.model.position.y = T.MathUtils.lerp(r.model.position.y, 0, 1 - Math.exp(-dt * 6));
          }
        } else if (pose === "kiss") {
          const sep = T.MathUtils.lerp(0.36, 0.17, kissAmt);
          r.root.position.x = T.MathUtils.lerp(r.root.position.x, -r.dir * sep, 1 - Math.exp(-dt * 3));
          r.root.position.z = T.MathUtils.lerp(r.root.position.z, 0, 1 - Math.exp(-dt * 3));
          r.root.rotation.y = T.MathUtils.lerp(
            r.root.rotation.y,
            idx === 0 ? Math.PI / 2 : -Math.PI / 2,
            1 - Math.exp(-dt * 4),
          );
          if (r.model) r.model.position.y = T.MathUtils.lerp(r.model.position.y, 0, 1 - Math.exp(-dt * 6));
        } else {
          // Side-by-side walking/idling facing +Z
          r.root.position.x = T.MathUtils.lerp(r.root.position.x, -r.dir * 0.34, 1 - Math.exp(-dt * 5));
          r.root.position.z = T.MathUtils.lerp(r.root.position.z, 0, 1 - Math.exp(-dt * 5));
          r.root.rotation.y = T.MathUtils.lerp(r.root.rotation.y, 0, 1 - Math.exp(-dt * 6));
          if (r.model) r.model.position.y = T.MathUtils.lerp(r.model.position.y, 0, 1 - Math.exp(-dt * 6));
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
            // Match stride playback speed to actual movement speed to eliminate foot sliding
            r.walkAction.timeScale = 0.85 + walkWeight * 0.6;
          }
          r.mixer.update(dt);
        }

        // Natural blinking & facial expressions via ARKit morph targets
        if (t > r.nextBlink) {
          r.blinkProg += dt * 8.0;
          if (r.blinkProg >= Math.PI) {
            r.blinkProg = 0;
            r.nextBlink = t + 2.6 + Math.random() * 2.5;
          }
        }
        const blinkVal =
          pose === "kiss" && kissAmt > 0.45
            ? Math.min(1, kissAmt * 1.1)
            : r.blinkProg > 0
              ? Math.sin(r.blinkProg)
              : 0;
        const smileVal =
          pose === "proposal"
            ? accepted
              ? 0.82
              : 0.55
            : pose === "kiss"
              ? 0.45
              : 0.25;

        if (r.morphMeshes.length) {
          setMorph(r.morphMeshes, "AK_09_EyeBlinkLeft", blinkVal);
          setMorph(r.morphMeshes, "AK_10_EyeBlinkRight", blinkVal);
          setMorph(r.morphMeshes, "AK_44_MouthSmileLeft", smileVal);
          setMorph(r.morphMeshes, "AK_45_MouthSmileRight", smileVal);
          setMorph(r.morphMeshes, "AK_19_EyeSquintLeft", smileVal * 0.35);
          setMorph(r.morphMeshes, "AK_20_EyeSquintRight", smileVal * 0.35);
          const surprise = pose === "proposal" && idx === 1 ? propAmt * 0.35 : 0;
          setMorph(r.morphMeshes, "AK_03_BrowInnerUp", surprise);
        }
      }

      // 2. Post-mixer skeletal IK & romantic pose overrides
      const male = rigs[0];
      const female = rigs[1];
      if (!male.ready || !female.ready) return;

      // Subtle affectionate head glance toward each other when idle
      if (pose === "walk" && walk < 0.15) {
        const glance = (1 - walk / 0.15) * 0.16 * Math.max(0, Math.sin(t * 0.45));
        if (male.bones["Head"]) male.bones["Head"].rotation.y -= glance;
        if (female.bones["Head"]) female.bones["Head"].rotation.y += glance;
      }

      // Hand-holding 2-bone IK during walking & idling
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
        _handTarget.y = group.position.y + 0.91 + Math.sin(t * 7.6) * 0.012 * walk;
        // Slight forward lead in couple.group +Z direction
        _aimVec.set(0, 0, 0.09).applyQuaternion(group.quaternion);
        _handTarget.add(_aimVec);

        // Pole vector slightly backward (-Z in couple space) and down so elbows bend naturally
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

      // Proposal pose (Kanpur Metro)
      if (propAmt > 0.02) {
        const u = propAmt;
        group.updateWorldMatrix(true, true);
        // Male kneeling: left thigh forward (+X in couple space), calf down; right thigh back (-X), calf back
        const fwd = new T.Vector3(1, 0, 0).applyQuaternion(group.quaternion);
        const up = new T.Vector3(0, 1, 0).applyQuaternion(group.quaternion);
        const side = new T.Vector3(0, 0, 1).applyQuaternion(group.quaternion);

        // Male kneeling legs
        aimBone(male.bones["L Thigh"], male.bones["L Calf"], fwd.clone().multiplyScalar(0.9).addScaledVector(up, -0.25), u);
        aimBone(male.bones["L Calf"], male.bones["L Foot"], up.clone().multiplyScalar(-1), u);
        aimBone(male.bones["R Thigh"], male.bones["R Calf"], fwd.clone().multiplyScalar(-0.45).addScaledVector(up, -0.88), u);
        aimBone(male.bones["R Calf"], male.bones["R Foot"], fwd.clone().multiplyScalar(-0.92).addScaledVector(up, -0.35), u);

        // Male holds glowing ring box up toward her
        const ringGoal = female.root
          .getWorldPosition(new T.Vector3())
          .addScaledVector(up, 1.08)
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
        // Male looks up at her
        if (male.bones["Head"]) male.bones["Head"].rotation.x -= 0.25 * u;

        // Female reacts with hands near her heart/mouth
        const fHeart = female.root
          .getWorldPosition(new T.Vector3())
          .addScaledVector(up, 1.32)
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
        if (female.bones["Head"]) female.bones["Head"].rotation.x += 0.18 * u;
      }

      // Kiss pose (Lift Moment)
      if (kissAmt > 0.02) {
        const u = kissAmt;
        group.updateWorldMatrix(true, true);
        const toHer = new T.Vector3(1, 0, 0).applyQuaternion(group.quaternion);
        const up = new T.Vector3(0, 1, 0).applyQuaternion(group.quaternion);
        const side = new T.Vector3(0, 0, 1).applyQuaternion(group.quaternion);

        const herPos = female.root.getWorldPosition(new T.Vector3());
        const hisPos = male.root.getWorldPosition(new T.Vector3());

        // His arms gently around her waist (L is on -side, R is on +side when facing +X)
        _poleVec.copy(toHer).multiplyScalar(-0.4).addScaledVector(up, -0.5);
        solveTwoBoneIK(
          male.bones["L UpperArm"],
          male.bones["L Forearm"],
          male.bones["L Hand"],
          herPos.clone().addScaledVector(up, 0.98).addScaledVector(side, -0.18),
          _poleVec.clone().addScaledVector(side, -0.7),
          u,
        );
        solveTwoBoneIK(
          male.bones["R UpperArm"],
          male.bones["R Forearm"],
          male.bones["R Hand"],
          herPos.clone().addScaledVector(up, 0.98).addScaledVector(side, 0.18),
          _poleVec.clone().addScaledVector(side, 0.7),
          u,
        );

        // Her left hand gently on his cheek (+side), right arm on his shoulder (-side)
        _poleVec.copy(toHer).multiplyScalar(0.4).addScaledVector(up, -0.5);
        solveTwoBoneIK(
          female.bones["L UpperArm"],
          female.bones["L Forearm"],
          female.bones["L Hand"],
          hisPos.clone().addScaledVector(up, 1.48).addScaledVector(side, 0.08),
          _poleVec.clone().addScaledVector(side, 0.6),
          u,
        );
        solveTwoBoneIK(
          female.bones["R UpperArm"],
          female.bones["R Forearm"],
          female.bones["R Hand"],
          hisPos.clone().addScaledVector(up, 1.28).addScaledVector(side, -0.16),
          _poleVec.clone().addScaledVector(side, -0.6),
          u,
        );

        if (male.bones["Head"]) {
          male.bones["Head"].rotation.x += 0.1 * u;
          male.bones["Head"].rotation.z += 0.12 * u;
        }
        if (female.bones["Head"]) {
          female.bones["Head"].rotation.x -= 0.12 * u;
          female.bones["Head"].rotation.z -= 0.12 * u;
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
