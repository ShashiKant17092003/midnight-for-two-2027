import * as T from "three";
import { landscape, roadX, station, side, SPACING } from "./landscape.js";
import { memoryHouse } from "./house.js";
import { kanpurMetro } from "./metro.js";
import { aestheticLift } from "./lift.js";
import { normalizeAlbum } from "../shared/houses.js";
import { makeCouple } from "./characters.js";
import { postcard } from "./postcards.js";
import {
  createNightEnvironment,
  createLightShaft,
  createPostPipeline,
} from "./lighting.js";
export const defaults = {
  date: "2027-01-01",
  message: "Happy New Year",
  photos: [],
  gate: null,
  music: null,
};
export function world(canvas, hooks) {
  const portrait = () => innerWidth < 700,
    lowEnd =
      (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) ||
      (navigator.deviceMemory && navigator.deviceMemory <= 4);
  let renderer;
  const attempts = [
    {
      canvas,
      antialias: !lowEnd,
      powerPreference: "high-performance",
    },
    {
      canvas,
      antialias: false,
      powerPreference: "default",
      failIfMajorPerformanceCaveat: false,
    },
  ];
  let webglError = null;
  for (const opts of attempts) {
    try {
      renderer = new T.WebGLRenderer(opts);
      break;
    } catch (err) {
      webglError = err;
    }
  }
  if (!renderer) {
    throw webglError || new Error("WebGL 2 context could not be initialized.");
  }
  const scene = new T.Scene();
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    paused = true;
    hooks.contextLost?.();
  });
  canvas.addEventListener("webglcontextrestored", () => {
    paused = false;
    last = performance.now();
    hooks.contextRestored?.();
  });
  renderer.shadowMap.enabled = !lowEnd;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  scene.fog = new T.FogExp2("#16253b", 0.0175);
  try {
    const envRT = createNightEnvironment(renderer);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.68;
  } catch (err) {
    console.warn("Night environment map skipped:", err);
  }
  const camera = new T.PerspectiveCamera(52, 1, 0.08, 195);
  const sky = new T.Mesh(
    new T.SphereGeometry(145, 32, 18),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        "varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 dir;void main(){vec3 d=normalize(dir);float h=max(d.y,0.);vec3 c=mix(vec3(.24,.32,.45),vec3(.065,.12,.255),smoothstep(-.08,.43,d.y));c=mix(c,vec3(.023,.043,.114),smoothstep(.28,.9,h));
    float a=atan(d.x,-d.z);float band=.27+.082*sin(a*3.3-.7)+.052*sin(a*6.1+1.);float veil=exp(-abs(h-band)*15.)*(.34+.24*sin(a*19.+h*4.)+.13*sin(a*39.));c+=vec3(.027,.103,.105)*veil;
    vec3 md=normalize(vec3(.30,.215,-1.));float r=length(d-md);c+=vec3(.36,.31,.19)*exp(-r*23.);float disc=1.-smoothstep(.028,.030,r);c=mix(c,vec3(1.,.916,.721),disc);gl_FragColor=vec4(c,1.);}`,
    }),
  );
  scene.add(sky);
  scene.add(new T.HemisphereLight(0x9bb8eb, 0x3b354a, 0.96));
  const moonLight = new T.DirectionalLight(0xb8d4ff, 1.88);
  moonLight.position.set(-10, 14, 8);
  moonLight.castShadow = !lowEnd;
  const smSize = portrait() ? 512 : 1024;
  moonLight.shadow.mapSize.set(smSize, smSize);
  moonLight.shadow.camera.left = -20;
  moonLight.shadow.camera.right = 20;
  moonLight.shadow.camera.top = 20;
  moonLight.shadow.camera.bottom = -20;
  moonLight.shadow.camera.near = 1;
  moonLight.shadow.camera.far = 55;
  moonLight.shadow.bias = -0.0004;
  moonLight.shadow.normalBias = 0.02;
  moonLight.shadow.radius = 2.5;
  scene.add(moonLight);
  scene.add(moonLight.target);

  // Dynamic warm golden lantern pools + volumetric-style shafts tracking the nearest road lanterns
  const lanternLightA = new T.PointLight("#ffbe73", 8.5, 14, 1.65);
  const lanternLightB = new T.PointLight("#ffbe73", 8.5, 14, 1.65);
  scene.add(lanternLightA, lanternLightB);
  const lanternShaftA = createLightShaft("#ffd899", 1.7, 0.72, 0.11);
  const lanternShaftB = createLightShaft("#ffd899", 1.7, 0.72, 0.11);
  scene.add(lanternShaftA.mesh, lanternShaftB.mesh);
  const samples = Array.from({ length: 6 }, (_, i) => postcard(i)),
    land = landscape(scene, samples),
    couple = makeCouple();
  couple.group.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  scene.add(couple.group);
  const shc = document.createElement("canvas");
  shc.width = shc.height = 64;
  const shg = shc.getContext("2d"),
    shgrad = shg.createRadialGradient(32, 32, 1, 32, 32, 32);
  shgrad.addColorStop(0, "rgba(9,19,44,.55)");
  shgrad.addColorStop(1, "rgba(9,19,44,0)");
  shg.fillStyle = shgrad;
  shg.fillRect(0, 0, 64, 64);
  const shadow = new T.Mesh(
    new T.PlaneGeometry(2.5, 1.15),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(shc),
      transparent: true,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.076;
  couple.group.add(shadow);
  const dot = document.createElement("canvas");
  dot.width = dot.height = 32;
  const dg = dot.getContext("2d"),
    dgrad = dg.createRadialGradient(16, 16, 0, 16, 16, 16);
  dgrad.addColorStop(0, "white");
  dgrad.addColorStop(0.55, "rgba(255,255,255,.9)");
  dgrad.addColorStop(1, "rgba(255,255,255,0)");
  dg.fillStyle = dgrad;
  dg.fillRect(0, 0, 32, 32);
  const dotTex = new T.CanvasTexture(dot);
  function points(count, size, color, opacity, fog = true) {
    const g = new T.BufferGeometry(),
      arr = new Float32Array(count * 3);
    g.setAttribute("position", new T.BufferAttribute(arr, 3));
    const obj = new T.Points(
      g,
      new T.PointsMaterial({
        color,
        size,
        map: dotTex,
        opacity,
        transparent: true,
        depthWrite: false,
        fog,
      }),
    );
    obj.frustumCulled = false;
    scene.add(obj);
    return { obj, geo: g, count, arr, attr: g.attributes.position };
  }
  const stars = points(950, 0.175, "#fff4d7", 0.92, false);
  for (let i = 0; i < stars.arr.length; i += 3) {
    const a = Math.random() * Math.PI * 2,
      e = Math.random() * 1.47 + 0.035;
    stars.arr.set(
      [
        103 * Math.cos(a) * Math.cos(e),
        103 * Math.sin(e),
        103 * Math.sin(a) * Math.cos(e),
      ],
      i,
    );
  }
  const snowScale = lowEnd ? 0.55 : portrait() ? 0.72 : 1;
  const snowLayers = [
    { size: 0.056, count: Math.round(70 * snowScale), speed: 0.72, sway: 0.12, op: 0.85, range: 20 },
    { size: 0.038, count: Math.round(130 * snowScale), speed: 0.52, sway: 0.08, op: 0.72, range: 28 },
    { size: 0.024, count: Math.round(110 * snowScale), speed: 0.36, sway: 0.05, op: 0.55, range: 36 },
  ].map((cfg) => {
    const p = points(cfg.count, cfg.size, "#f2f7ff", cfg.op, true);
    for (let i = 0; i < p.arr.length; i += 3)
      p.arr.set(
        [
          (Math.random() - 0.5) * cfg.range,
          Math.random() * 12,
          (Math.random() - 0.5) * cfg.range,
        ],
        i,
      );
    return { ...p, ...cfg };
  });
  const fireworks = [
    [-9, 9.2, -36, 0, "#f2c088"],
    [13, 10.5, -46, 2, "#f0aab5"],
    [-5, 11.2, -65, 4, "#cfcefb"],
    [22, 9.4, -14, 1.3, "#ffe4a8"],
    [-21, 9.8, 16, 3.1, "#f0aab5"],
    [14, 10.1, 28, 4.9, "#b8dcff"],
  ].map(([x, y, z, offset, color]) => {
    const p = points(336, 0.14, color, 0.87, false),
      dirs = [];
    for (let i = 0; i < 56; i++) {
      const a = (Math.PI * 2 * i) / 56,
        e = ((i * 1.618) % 1) * 1.6 - 0.8;
      dirs.push([
        Math.cos(a) * Math.cos(e),
        Math.sin(a) * Math.cos(e),
        Math.sin(e),
      ]);
    }
    return { ...p, x, y, z, offset, dirs };
  });
  const groundMist = points(Math.round(44 * snowScale), 2.8, "#6f8fb8", 0.075, true);
  for (let i = 0; i < groundMist.arr.length; i += 3) {
    groundMist.arr.set(
      [(Math.random() - 0.5) * 26, 0.25 + Math.random() * 0.65, (Math.random() - 0.5) * 26],
      i,
    );
  }
  const fireflies = points(Math.round(36 * snowScale), 0.13, "#ffe082", 0.85, false);
  for (let i = 0; i < fireflies.arr.length; i += 3) {
    fireflies.arr.set(
      [(Math.random() - 0.5) * 22, 0.35 + Math.random() * 1.9, (Math.random() - 0.5) * 22],
      i,
    );
  }
  const shootingGeo = new T.BufferGeometry().setFromPoints([
    new T.Vector3(0, 0, 0),
    new T.Vector3(2.8, 1.1, 0),
  ]);
  const shootingMat = new T.LineBasicMaterial({
    color: "#fff8e1",
    transparent: true,
    opacity: 0,
    depthWrite: false,
    toneMapped: false,
  });
  const shootingStar = new T.Line(shootingGeo, shootingMat);
  shootingStar.frustumCulled = false;
  scene.add(shootingStar);
  const fountainSpray = points(28, 0.075, "#c2f0ff", 0.82, true);
  const loader = new T.TextureLoader(),
    house = memoryHouse(scene, samples, loadTexture),
    metro = kanpurMetro(scene),
    lift = aestheticLift(scene);
  const defaultWalkDist = () => (portrait() ? 5.35 : 4.95),
    defaultHouseDist = () => (portrait() ? 3.54 : 3.73),
    defaultLiftDist = () => (portrait() ? 2.18 : 1.98);
  let houses = [],
    hi = 0,
    s = 0,
    off = 0,
    state = "walk",
    animT = 0,
    fromOff = 0,
    fromS = 0,
    walkBlend = 0,
    elapsed = 0,
    last = performance.now(),
    stick = { x: 0, y: 0 },
    lastStage = "",
    dprCap = portrait() ? (lowEnd ? 1.0 : 1.25) : lowEnd ? 1.25 : 1.5,
    slow = 0,
    reducedFx = lowEnd,
    fpsAvg = 60,
    frameMsAvg = 16.7,
    camYaw = 0,
    camPitch = 0.22,
    camDist = defaultWalkDist(),
    proposalAccepted = false,
    proposalTime = 0,
    proposalManual = false,
    qualityMode = "auto",
    cinematic = false;
  function setQuality(mode) {
    qualityMode = mode;
    if (mode === "low") {
      dprCap = 0.85;
      reducedFx = true;
      renderer.shadowMap.enabled = false;
      moonLight.castShadow = false;
    } else if (mode === "medium") {
      dprCap = portrait() ? 1.15 : 1.35;
      reducedFx = false;
      renderer.shadowMap.enabled = true;
      moonLight.castShadow = !lowEnd;
    } else if (mode === "high") {
      dprCap = Math.min(2, window.devicePixelRatio || 1.5);
      reducedFx = false;
      renderer.shadowMap.enabled = true;
      moonLight.castShadow = true;
    } else {
      dprCap = portrait() ? (lowEnd ? 1.0 : 1.25) : lowEnd ? 1.25 : 1.5;
      reducedFx = lowEnd;
      renderer.shadowMap.enabled = !lowEnd;
      moonLight.castShadow = !lowEnd;
    }
    resize();
  }
  const houseOrbit = {
      yaw: 0,
      pitch: 0.15,
      dist: defaultHouseDist(),
      manual: false,
      dragging: false,
    },
    liftOrbit = {
      yaw: 0,
      pitch: 0.06,
      dist: defaultLiftDist(),
      manual: false,
      dragging: false,
    };
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches,
    keys = new Set(),
    lookTarget = new T.Vector3(),
    tmp = new T.Vector3(),
    couplePos = couple.group.position;
  function loadTexture(url, ok, fallback) {
    loader.load(
      url,
      (tex) => {
        const img = tex.image;
        if (url.startsWith("/api/media") && Math.max(img.width, img.height) > 512) {
          const c = document.createElement("canvas"),
            k = 512 / Math.max(img.width, img.height);
          c.width = Math.max(1, Math.round(img.width * k));
          c.height = Math.max(1, Math.round(img.height * k));
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          tex.image = c;
          tex.needsUpdate = true;
        }
        tex.colorSpace = T.SRGBColorSpace;
        tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
        ok(tex);
      },
      undefined,
      () => {
        if (fallback) loadTexture(fallback, ok);
      },
    );
  }
  function setContent(raw) {
    houses = normalizeAlbum(raw).houses;
    land.setHouses(houses);
    metro.setAnchor(station(houses.length));
    reset();
  }
  function emitStage(force = false) {
    const h = houses[hi] || defaults,
      info = {
        label: h.label,
        message: h.message,
        side: side(hi) > 0 ? "right" : "left",
        number: hi + 1,
        total: houses.length,
        index: house.index,
        count: house.sources.length,
        rings: house.ringMode,
        accepted: proposalAccepted,
      },
      sig = [
        state,
        hi,
        info.label,
        info.index,
        info.rings,
        info.total,
        info.accepted,
      ].join("|");
    if (force || sig !== lastStage) {
      lastStage = sig;
      hooks.stage(state, info);
    }
  }
  let post = null;
  try {
    post = createPostPipeline(renderer, scene, camera);
  } catch (err) {
    console.warn("Selective bloom unavailable, using direct render:", err);
  }
  function resize() {
    const pr = Math.min(devicePixelRatio, dprCap, portrait() ? 1.25 : 1.5);
    renderer.setPixelRatio(pr);
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.fov = portrait() ? 61 : 49;
    camera.updateProjectionMatrix();
    post?.resize(innerWidth, innerHeight, pr);
  }
  resize();
  window.addEventListener("resize", resize);
  function prepareRoad() {
    land.root.visible = true;
    metro.root.visible = true;
    sky.visible = true;
    stars.obj.visible = true;
    scene.fog.density = 0.0175;
    house.close();
    lift.close();
    keys.clear();
    stick = { x: 0, y: 0 };
  }
  function resetView() {
    if (state === "memories") {
      houseOrbit.manual = false;
      houseOrbit.yaw = 0;
      houseOrbit.pitch = house.ringMode ? 0.21 : 0.15;
      houseOrbit.dist = house.ringMode ? 3.45 : defaultHouseDist();
    } else if (state === "lift") {
      liftOrbit.manual = false;
      liftOrbit.yaw = 0;
      liftOrbit.pitch = 0.06;
      liftOrbit.dist = defaultLiftDist();
    } else {
      proposalManual = false;
      camYaw = 0;
      camPitch = 0.22;
      camDist = defaultWalkDist();
    }
  }
  function reset() {
    prepareRoad();
    hi = 0;
    s = 0;
    off = 0;
    walkBlend = 0;
    state = "walk";
    animT = 0;
    proposalAccepted = false;
    proposalTime = 0;
    proposalManual = false;
    resetView();
    land.update(s);
    land.open(hi, 0);
    couplePos.set(roadX(0), 0.069, 0);
    couple.group.rotation.y = Math.PI;
    camera.position.set(couplePos.x, 2.52, 5.4);
    lookTarget.set(roadX(3), 1.55, -3);
    camera.lookAt(lookTarget);
    emitStage(true);
    hooks.progress(0);
  }
  function openLift() {
    state = "lift";
    land.root.visible = false;
    metro.root.visible = false;
    sky.visible = false;
    stars.obj.visible = false;
    scene.fog.density = 0;
    house.close();
    lift.open();
    liftOrbit.manual = false;
    liftOrbit.yaw = 0;
    liftOrbit.pitch = 0.06;
    liftOrbit.dist = defaultLiftDist();
    couplePos.set(0, 0.04, 0);
    couple.group.rotation.y = 0;
    camera.position.set(0, 1.48, defaultLiftDist());
    lookTarget.set(0, 1.38, 0);
    keys.clear();
    stick = { x: 0, y: 0 };
    emitStage(true);
  }
  function goTo(zone) {
    if (zone === "lift") {
      openLift();
      return;
    }
    prepareRoad();
    camYaw = 0;
    camPitch = 0.22;
    camDist = defaultWalkDist();
    proposalManual = false;
    if (zone === "metro") {
      s = metro.anchorS;
      off = 1.2;
      hi = houses.length - 1;
      state = "metro";
      proposalTime = 0;
      land.update(s);
      couplePos.set(roadX(s) + off, 0.18, -s);
      couple.group.rotation.y = Math.PI;
      camera.position.set(couplePos.x + 1.2, 2.15, couplePos.z + 4.3);
      lookTarget.set(couplePos.x, 1.15, couplePos.z);
      emitStage(true);
      return;
    }
    reset();
  }
  function leave() {
    if (state === "lift") {
      goTo("metro");
      return;
    }
    prepareRoad();
    s = station(hi);
    off = 0;
    camYaw = 0;
    camPitch = 0.22;
    camDist = defaultWalkDist();
    land.update(s);
    land.open(hi, 0);
    state = "junction";
    couplePos.set(roadX(s), 0.069, -s);
    couple.group.rotation.y = Math.PI;
    camera.position.set(couplePos.x, 2.55, couplePos.z + 5.4);
    lookTarget.set(roadX(s + 3), 1.55, couplePos.z - 3);
    emitStage(true);
  }
  function enter() {
    if (state === "metro") {
      openLift();
      return;
    }
    if (state === "junction") {
      state = "turn";
      fromOff = off;
      fromS = s;
      animT = 0;
      keys.clear();
      stick = { x: 0, y: 0 };
      emitStage();
      return;
    }
    if (state === "gate") {
      fromOff = off;
      fromS = s;
      animT = 0;
      state = "passing";
      keys.clear();
      stick = { x: 0, y: 0 };
      emitStage();
    }
  }
  let paused = false;
  function pause(v) {
    paused = v;
    keys.clear();
    stick = { x: 0, y: 0 };
    pointers.clear();
    houseOrbit.dragging = false;
    liftOrbit.dragging = false;
  }
  const moveKeys = [
    "KeyW",
    "KeyA",
    "KeyS",
    "KeyD",
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
  ];
  window.addEventListener("keydown", (e) => {
    if (!paused && moveKeys.includes(e.code)) {
      e.preventDefault();
      keys.add(e.code);
    }
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", () => {
    keys.clear();
    stick = { x: 0, y: 0 };
    pointers.clear();
    houseOrbit.dragging = false;
    liftOrbit.dragging = false;
  });
  const pointers = new Map();
  let lastPinch = 0,
    dragMoved = 0;
  function pinchDist() {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (paused) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (canvas.setPointerCapture) {
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {}
    }
    if (pointers.size === 1) {
      dragMoved = 0;
      houseOrbit.dragging = true;
      liftOrbit.dragging = true;
    } else if (pointers.size === 2) {
      lastPinch = pinchDist();
      dragMoved = 99;
    }
  });
  canvas.addEventListener("pointermove", (e) => {
    if (paused || !pointers.has(e.pointerId)) return;
    const prev = pointers.get(e.pointerId);
    const dx = e.clientX - prev.x,
      dy = e.clientY - prev.y;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      dragMoved += Math.hypot(dx, dy);
      const sens = portrait() ? 0.0068 : 0.0052;
      if (state === "memories") {
        houseOrbit.manual = true;
        houseOrbit.dragging = true;
        houseOrbit.yaw -= dx * sens;
        houseOrbit.pitch = T.MathUtils.clamp(
          houseOrbit.pitch + dy * sens,
          -0.85,
          0.95,
        );
      } else if (state === "lift") {
        liftOrbit.manual = true;
        liftOrbit.dragging = true;
        liftOrbit.yaw -= dx * sens;
        liftOrbit.pitch = T.MathUtils.clamp(
          liftOrbit.pitch + dy * sens,
          -0.45,
          0.62,
        );
      } else if (state !== "turn" && state !== "passing") {
        if (state === "metro") proposalManual = true;
        camYaw -= dx * sens;
        camPitch = T.MathUtils.clamp(camPitch + dy * sens, -0.25, 1.15);
      }
    } else if (pointers.size === 2) {
      const d = pinchDist(),
        delta = lastPinch - d;
      lastPinch = d;
      if (state === "memories") {
        houseOrbit.dist = T.MathUtils.clamp(
          houseOrbit.dist + delta * 0.012,
          1.4,
          4.3,
        );
      } else if (state === "lift") {
        liftOrbit.manual = true;
        liftOrbit.dist = T.MathUtils.clamp(
          liftOrbit.dist + delta * 0.01,
          1.15,
          2.5,
        );
      } else if (state !== "turn" && state !== "passing") {
        if (state === "metro") proposalManual = true;
        camDist = T.MathUtils.clamp(camDist + delta * 0.018, 2.2, 11.5);
      }
    }
  });
  function endPointer(e) {
    pointers.delete(e.pointerId);
    if (pointers.size === 0) {
      houseOrbit.dragging = false;
      liftOrbit.dragging = false;
    } else if (pointers.size === 2) lastPinch = pinchDist();
  }
  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (paused) return;
      e.preventDefault();
      if (state === "memories") {
        houseOrbit.dist = T.MathUtils.clamp(
          houseOrbit.dist + e.deltaY * 0.003,
          1.4,
          4.3,
        );
      } else if (state === "lift") {
        liftOrbit.manual = true;
        liftOrbit.dist = T.MathUtils.clamp(
          liftOrbit.dist + e.deltaY * 0.0025,
          1.15,
          2.5,
        );
      } else if (state !== "turn" && state !== "passing") {
        if (state === "metro") proposalManual = true;
        camDist = T.MathUtils.clamp(camDist + e.deltaY * 0.0045, 2.2, 11.5);
      }
    },
    { passive: false },
  );
  const ray = new T.Raycaster();
  canvas.addEventListener("click", (e) => {
    if (state !== "memories" || paused || dragMoved > 8) return;
    ray.setFromCamera(
      new T.Vector2(
        (e.clientX / innerWidth) * 2 - 1,
        -(e.clientY / innerHeight) * 2 + 1,
      ),
      camera,
    );
    const hit = ray.intersectObjects(house.frames, true)[0];
    if (hit) {
      const idx = hit.object.parent.userData.index;
      hooks.photo(house.sources[idx], house.sources, idx);
    }
  });
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (document.hidden || paused) return;
    if (qualityMode === "auto") {
      if (dt > 0.044) slow++;
      else slow = Math.max(0, slow - 2);
      if (slow > 45) {
        slow = 0;
        if (!reducedFx) {
          reducedFx = true;
          renderer.shadowMap.enabled = false;
          moonLight.castShadow = false;
        } else if (dprCap > 0.85) {
          dprCap = Math.max(0.85, dprCap - 0.15);
          resize();
        }
      }
    }
    elapsed += dt;
    let walkAmt = 0;
    if (state !== "memories" && state !== "lift") {
      if (state === "turn" || state === "passing") {
        animT += dt;
        const prevX = roadX(s) + off,
          prevZ = -s,
          isTurn = state === "turn",
          u = Math.min(1, animT / (isTurn ? 1.15 : 2.35)),
          eased = u * u * (3 - 2 * u);
        s = T.MathUtils.lerp(fromS, station(hi), eased);
        off = T.MathUtils.lerp(
          fromOff,
          side(hi) * (isTurn ? 5.65 : 11.1),
          eased,
        );
        const moveDx = roadX(s) + off - prevX,
          moveDz = -s - prevZ;
        if (Math.hypot(moveDx, moveDz) > 0.0015) {
          const targetYaw = Math.atan2(moveDx, moveDz),
            diff = Math.atan2(
              Math.sin(targetYaw - couple.group.rotation.y),
              Math.cos(targetYaw - couple.group.rotation.y),
            );
          couple.group.rotation.y += diff * (1 - Math.exp(-dt * 12));
        }
        walkAmt = 1;
        land.open(hi, isTurn ? 0 : T.MathUtils.smoothstep(u, 0, 0.52));
        if (!isTurn && u > 0.7) hooks.fade((u - 0.7) / 0.3);
        if (u === 1) {
          if (isTurn) {
            state = "gate";
            emitStage();
          } else {
            house.open(houses[hi], hi);
            state = "memories";
            houseOrbit.manual = false;
            houseOrbit.yaw = 0;
            houseOrbit.pitch = 0.15;
            houseOrbit.dist = defaultHouseDist();
            land.root.visible = false;
            metro.root.visible = false;
            sky.visible = false;
            stars.obj.visible = false;
            scene.fog.density = 0;
            couplePos.set(0, 0.04, 0);
            couple.group.rotation.y = 0;
            camera.position.set(0, 2.07, 3.65);
            lookTarget.set(0, 2.1, -4);
            emitStage(true);
            hooks.fade(0);
          }
        }
      } else {
        const sdCur = side(hi),
          turnCur = T.MathUtils.smoothstep(sdCur * off, 1.35, 5.4),
          roadYawCur = T.MathUtils.lerp(
            Math.atan((roadX(s + 1) - roadX(s - 1)) / 2),
            (sdCur * Math.PI) / 2,
            turnCur,
          ),
          orbitYawCur = roadYawCur + camYaw,
          cfx = Math.sin(orbitYawCur),
          cfz = -Math.cos(orbitYawCur);
        const ix =
            stick.x +
            Number(keys.has("KeyD") || keys.has("ArrowRight")) -
            Number(keys.has("KeyA") || keys.has("ArrowLeft")),
          iy =
            stick.y +
            Number(keys.has("KeyS") || keys.has("ArrowDown")) -
            Number(keys.has("KeyW") || keys.has("ArrowUp")),
          step = (4 * dt) / Math.max(1, Math.hypot(ix, iy)),
          prevS = s,
          prevOff = off,
          mx = cfx * -iy - cfz * ix,
          mz = cfz * -iy + cfx * ix;
        s = T.MathUtils.clamp(s - mz * step, -0.5, metro.anchorS + 6.5);
        if (Math.abs(off) > 1.65 && s < metro.anchorS - 6)
          s = T.MathUtils.clamp(s, station(hi) - 0.98, station(hi) + 0.98);
        const near = T.MathUtils.clamp(
            Math.round((s - station(0)) / SPACING),
            0,
            houses.length - 1,
          ),
          inJunction = Math.abs(s - station(near)) <= 1.18,
          inMetro = s >= metro.anchorS - 6.0;
        hi = inJunction
          ? near
          : T.MathUtils.clamp(
              Math.ceil((s - station(0) - 1.18) / SPACING),
              0,
              houses.length - 1,
            );
        const sd = side(hi);
        off = T.MathUtils.clamp(
          off + mx * step,
          inMetro ? -2.6 : inJunction && sd < 0 ? -5.95 : -1.65,
          inMetro ? 4.2 : inJunction && sd > 0 ? 5.95 : 1.65,
        );
        const worldDx = roadX(s) + off - (roadX(prevS) + prevOff),
          worldDz = prevS - s,
          movedDist = Math.hypot(worldDx, worldDz);
        walkAmt = Math.min(1, movedDist / Math.max(0.001, 4 * dt));
        state = inMetro
          ? "metro"
          : inJunction
            ? sd * off >= 4.65
              ? "gate"
              : "junction"
            : "walk";
        emitStage();
        if (walkAmt > 0.03 && movedDist > 0.0015) {
          const targetYaw = Math.atan2(worldDx, worldDz),
            diff = Math.atan2(
              Math.sin(targetYaw - couple.group.rotation.y),
              Math.cos(targetYaw - couple.group.rotation.y),
            );
          couple.group.rotation.y += diff * (1 - Math.exp(-dt * 10));
        }
      }
      if (state !== "memories" && state !== "lift") {
        land.update(s, elapsed);
        couplePos.set(roadX(s) + off, state === "metro" ? 0.18 : 0.069, -s);
        const sd = side(hi),
          turnBlend = T.MathUtils.smoothstep(sd * off, 1.35, 5.4),
          yaw = T.MathUtils.lerp(
            Math.atan((roadX(s + 1) - roadX(s - 1)) / 2),
            (sd * Math.PI) / 2,
            turnBlend,
          );
        const proposingNow = state === "metro" && walkAmt < 0.05;
        if (proposingNow) proposalTime += dt;
        else proposalTime = 0;

        if (proposingNow && !proposalManual) {
          // Smooth cinematic camera zoom & gentle orbit around the proposal
          const zoom = T.MathUtils.smoothstep(proposalTime, 0, 2.8);
          const autoYaw = reduced ? 0.0 : Math.sin(proposalTime * 0.2) * 0.34;
          const dist = portrait()
            ? T.MathUtils.lerp(4.6, 3.85, zoom)
            : T.MathUtils.lerp(4.0, 3.15, zoom);
          const pitch = T.MathUtils.lerp(0.22, 0.14, zoom);
          const cosP = Math.cos(pitch),
            sinP = Math.sin(pitch);
          tmp.set(
            couplePos.x + Math.sin(autoYaw) * cosP * dist,
            Math.max(0.8, couplePos.y + 0.92 + sinP * dist),
            couplePos.z + Math.cos(autoYaw) * cosP * dist,
          );
          camera.position.lerp(tmp, 1 - Math.exp(-dt * 2.5));
          lookTarget.lerp(
            tmp.set(couplePos.x - 0.08, couplePos.y + 0.72, couplePos.z),
            1 - Math.exp(-dt * 3.0),
          );
        } else {
          const cineYaw =
              cinematic && !pointers.size && state === "walk"
                ? Math.sin(elapsed * 0.28) * 0.42
                : 0,
            orbitYaw =
              state === "turn" || state === "passing"
                ? yaw
                : yaw + camYaw + cineYaw,
            pitch =
              state === "turn" || state === "passing"
                ? 0.22
                : cinematic && !pointers.size && state === "walk"
                  ? 0.16 + Math.sin(elapsed * 0.21) * 0.05
                  : camPitch,
            dist =
              state === "turn" || state === "passing"
                ? defaultWalkDist()
                : camDist,
            fx = Math.sin(orbitYaw),
            fz = -Math.cos(orbitYaw),
            cosP = Math.cos(pitch),
            sinP = Math.sin(pitch),
            camLerp = 1 - Math.exp(-dt * (pointers.size ? 14 : 6));
          tmp.set(
            couplePos.x - fx * cosP * dist,
            Math.max(0.45, couplePos.y + 1.45 + sinP * dist),
            couplePos.z - fz * cosP * dist,
          );
          // Camera collision clamp: stay above ground, outside house facades, and inside Metro edge
          tmp.y = Math.max(0.48, tmp.y);
          if (state === "metro") {
            tmp.x = Math.min(tmp.x, roadX(metro.anchorS) + 4.95);
          } else {
            const nearHouse = houses[hi];
            if (nearHouse) {
              const hst = station(hi),
                hsd = side(hi),
                hx = roadX(hst) + hsd * 12;
              if (Math.abs(tmp.x - hx) < 2.35 && Math.abs(tmp.z + hst) < 3.35) {
                tmp.x = hx - hsd * 2.4;
              }
            }
          }
          camera.position.lerp(tmp, camLerp);
          lookTarget.lerp(
            tmp.set(
              couplePos.x + fx * 1.4,
              Math.max(0.35, couplePos.y + 1.5 - sinP * 0.45),
              couplePos.z + fz * 1.4,
            ),
            camLerp,
          );
        }
        hooks.progress(
          T.MathUtils.clamp(
            (s - (hi ? station(hi - 1) : 0)) / (hi ? SPACING : station(0)),
            0,
            1,
          ),
        );
      }
    }
    if (state === "memories") {
      if (!house.ringMode) {
        const ix =
            stick.x +
            Number(keys.has("KeyD") || keys.has("ArrowRight")) -
            Number(keys.has("KeyA") || keys.has("ArrowLeft")),
          iy =
            stick.y +
            Number(keys.has("KeyS") || keys.has("ArrowDown")) -
            Number(keys.has("KeyW") || keys.has("ArrowUp"));
        if (Math.hypot(ix, iy) > 0.02) {
          tmp.subVectors(lookTarget, camera.position);
          tmp.y = 0;
          if (tmp.lengthSq() < 1e-5) tmp.set(0, 0, -1);
          tmp.normalize();
          const cfx = tmp.x,
            cfz = tmp.z,
            step = (2.8 * dt) / Math.max(1, Math.hypot(ix, iy)),
            mx = (cfx * -iy - cfz * ix) * step,
            mz = (cfz * -iy + cfx * ix) * step,
            prevX = couplePos.x,
            prevZ = couplePos.z;
          couplePos.x = T.MathUtils.clamp(couplePos.x + mx, -2.75, 2.75);
          couplePos.z = T.MathUtils.clamp(couplePos.z + mz, -2.75, 2.75);
          const dx = couplePos.x - prevX,
            dz = couplePos.z - prevZ,
            moved = Math.hypot(dx, dz);
          walkAmt = Math.min(1, moved / Math.max(0.001, 2.8 * dt));
          if (walkAmt > 0.03 && moved > 0.001) {
            const targetYaw = Math.atan2(dx, dz),
              diff = Math.atan2(
                Math.sin(targetYaw - couple.group.rotation.y),
                Math.cos(targetYaw - couple.group.rotation.y),
              );
            couple.group.rotation.y += diff * (1 - Math.exp(-dt * 10));
          }
        }
      }
      house.view(elapsed, camera, lookTarget, dt, portrait(), reduced, houseOrbit);
    }
    if (state === "lift")
      lift.view(elapsed, camera, lookTarget, dt, portrait(), liftOrbit, reduced);
    camera.lookAt(lookTarget);
    sky.position.copy(camera.position);
    stars.obj.position.copy(camera.position);
    moonLight.position.set(couplePos.x - 10, 14, couplePos.z + 8);
    moonLight.target.position.copy(couplePos);
    walkBlend = T.MathUtils.lerp(walkBlend, walkAmt, 1 - Math.exp(-dt * 9));
    const couplePose =
      state === "lift"
        ? lift.isIntimate
          ? "kiss"
          : "walk"
        : state === "metro" && walkAmt < 0.05
          ? "proposal"
          : "walk";
    if (couplePose === "proposal") {
      const diff = Math.atan2(
        Math.sin(-couple.group.rotation.y),
        Math.cos(-couple.group.rotation.y),
      );
      couple.group.rotation.y += diff * (1 - Math.exp(-dt * 5));
    }
    couple.update(elapsed, walkBlend, dt, couplePose, proposalAccepted);
    metro.update(elapsed, dt, state === "metro", reduced, couplePos);
    house.animateSpirit(
      elapsed,
      couplePos,
      camera,
      state === "passing"
        ? Math.min(1, animT * 2)
        : state === "memories"
          ? 1
          : 0,
      reduced,
    );
    const snowActive = !reduced && state !== "memories" && state !== "lift";
    const windX = Math.sin(elapsed * 0.25) * 0.42 + 0.16;
    const windZ = Math.cos(elapsed * 0.19) * 0.22;
    for (let li = 0; li < snowLayers.length; li++) {
      const sl = snowLayers[li];
      sl.obj.visible = snowActive && (!reducedFx || li < 2);
      if (!sl.obj.visible) continue;
      sl.obj.position.set(couplePos.x, 0, couplePos.z);
      const half = sl.range * 0.5;
      const activeCount = reducedFx ? Math.ceil(sl.count * 0.6) : sl.count;
      sl.geo.setDrawRange(0, activeCount);
      for (let i = 0; i < activeCount * 3; i += 3) {
        sl.arr[i + 1] -= dt * (sl.speed + (i % 7) * 0.045);
        if (sl.arr[i + 1] < 0) sl.arr[i + 1] = 12;
        sl.arr[i] += (windX + sl.sway * Math.sin(elapsed + i)) * dt;
        sl.arr[i + 2] += (windZ + sl.sway * 0.6 * Math.cos(elapsed * 0.8 + i)) * dt;
        if (sl.arr[i] > half) sl.arr[i] -= sl.range;
        else if (sl.arr[i] < -half) sl.arr[i] += sl.range;
        if (sl.arr[i + 2] > half) sl.arr[i + 2] -= sl.range;
        else if (sl.arr[i + 2] < -half) sl.arr[i + 2] += sl.range;
      }
      sl.attr.needsUpdate = true;
    }
    groundMist.obj.visible = snowActive && !reducedFx;
    if (groundMist.obj.visible) {
      groundMist.obj.position.set(couplePos.x, 0, couplePos.z);
      for (let i = 0; i < groundMist.arr.length; i += 3) {
        groundMist.arr[i] += windX * 0.45 * dt;
        if (groundMist.arr[i] > 13) groundMist.arr[i] = -13;
        else if (groundMist.arr[i] < -13) groundMist.arr[i] = 13;
      }
      groundMist.attr.needsUpdate = true;
    }
    fireflies.obj.visible = snowActive;
    if (fireflies.obj.visible) {
      fireflies.obj.position.set(couplePos.x, 0, couplePos.z);
      fireflies.obj.material.opacity = 0.55 + 0.35 * Math.sin(elapsed * 2.4);
      for (let i = 0; i < fireflies.arr.length; i += 3) {
        fireflies.arr[i] += Math.sin(elapsed * 0.9 + i) * 0.25 * dt;
        fireflies.arr[i + 1] += Math.cos(elapsed * 1.3 + i * 0.7) * 0.16 * dt;
        fireflies.arr[i + 2] += Math.cos(elapsed * 0.8 + i * 1.1) * 0.25 * dt;
      }
      fireflies.attr.needsUpdate = true;
    }
    const shootCycle = elapsed % 9.2;
    shootingStar.visible = snowActive && shootCycle < 1.1;
    if (shootingStar.visible) {
      const p = shootCycle / 1.1;
      const sx = camera.position.x + 28 - p * 44;
      const sy = 26 - p * 12;
      const sz = camera.position.z - 52 + p * 8;
      shootingStar.position.set(sx, sy, sz);
      shootingMat.opacity = Math.sin(p * Math.PI) * 0.95;
    }
    fountainSpray.obj.visible = snowActive;
    if (fountainSpray.obj.visible) {
      const nearIdx = Math.max(0, Math.round((s - 10) / SPACING));
      const gs = station(nearIdx) - 1.5;
      const fx = roadX(gs) - side(nearIdx) * 8.2;
      fountainSpray.obj.position.set(fx, 0, -gs);
      for (let i = 0; i < fountainSpray.count; i++) {
        const t = (elapsed * 1.25 + i / fountainSpray.count) % 1;
        const a = (i * 2.39996) % (Math.PI * 2);
        const r = t * 0.56;
        const idx = i * 3;
        fountainSpray.arr[idx] = Math.cos(a) * r;
        fountainSpray.arr[idx + 1] = 1.48 + (1.65 * t - 2.55 * t * t);
        fountainSpray.arr[idx + 2] = Math.sin(a) * r;
      }
      fountainSpray.attr.needsUpdate = true;
    }
    for (let fi = 0; fi < fireworks.length; fi++) {
      const fw = fireworks[fi];
      let age = (elapsed + fw.offset + 1.1) % 6.7;
      fw.obj.visible =
        state !== "memories" &&
        state !== "lift" &&
        !reduced &&
        (!reducedFx || fi < 3) &&
        age < 2.7;
      if (fw.obj.visible) {
        fw.obj.position.set(0, 0, -s);
        fw.obj.material.opacity =
          Math.min(1, age * 5) * Math.min(1, (2.7 - age) * 0.85);
        fw.dirs.forEach((d, i) => {
          for (let j = 0; j < 6; j++) {
            let ageJ = Math.max(0, age - j * 0.055),
              r = (1 - Math.exp(-ageJ * 1.25)) * 3.7,
              idx = (i * 6 + j) * 3;
            fw.arr[idx] = fw.x + d[0] * r;
            fw.arr[idx + 1] = fw.y + d[1] * r - ageJ * ageJ * 0.25;
            fw.arr[idx + 2] = fw.z + d[2] * r;
          }
        });
        fw.attr.needsUpdate = true;
      }
    }
    const onRoad = state !== "memories" && state !== "lift";
    lanternLightA.visible = lanternLightB.visible = onRoad;
    lanternShaftA.mesh.visible = lanternShaftB.mesh.visible = onRoad && !reduced;
    if (onRoad) {
      const ls = Math.round((s - 2) / 6) * 6 + 2;
      const lxA = roadX(ls) - 2.5,
        lxB = roadX(ls) + 2.5;
      lanternLightA.position.set(lxA, 1.35, -ls);
      lanternLightB.position.set(lxB, 1.35, -ls);
      lanternShaftA.mesh.position.set(lxA, 1.28, -ls);
      lanternShaftB.mesh.position.set(lxB, 1.28, -ls);
    }
    const useBloom = Boolean(post && !lowEnd && !reducedFx && !reduced);
    if (post) post.render(useBloom);
    else renderer.render(scene, camera);
  }
  setContent(defaults);
  requestAnimationFrame(frame);
  return {
    reset,
    resetView,
    enter,
    pause,
    setContent,
    goTo,
    celebrateProposal() {
      proposalAccepted = true;
      emitStage(true);
    },
    stick: (x, y) => {
      stick = { x, y };
    },
    leave,
    step(d) {
      if (state === "memories") {
        house.step(d);
        houseOrbit.manual = false;
        houseOrbit.yaw = 0;
        houseOrbit.pitch = 0.15;
        houseOrbit.dist = defaultHouseDist();
        emitStage(true);
      }
    },
    toggleRings() {
      if (state === "memories") {
        house.toggle();
        houseOrbit.manual = false;
        houseOrbit.yaw = 0;
        houseOrbit.pitch = house.ringMode ? 0.21 : 0.15;
        houseOrbit.dist = house.ringMode ? 3.45 : defaultHouseDist();
        emitStage(true);
      }
    },
    openPhoto() {
      if (state === "memories")
        hooks.photo(house.sources[house.index], house.sources, house.index);
    },
    get state() {
      return state;
    },
    setQuality,
    get quality() {
      return qualityMode;
    },
    setCinematic(on) {
      cinematic = Boolean(on);
    },
    get cinematic() {
      return cinematic;
    },
    perf() {
      return {
        fps: Math.round(fpsAvg),
        frameMs: Number(frameMsAvg.toFixed(1)),
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        points: renderer.info.render.points,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
        pixelRatio: renderer.getPixelRatio(),
        reducedFx,
      };
    },
  };
}
