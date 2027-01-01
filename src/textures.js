import * as T from "three";

const cache = new Map();

function makeTex(key, size, draw) {
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  draw(g, size);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  cache.set(key, tex);
  return tex;
}

function makeLinearTex(key, size, draw) {
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  draw(g, size);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.NoColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  cache.set(key, tex);
  return tex;
}

function heightToNormalTex(key, size, heightFn, strength = 2.0, repeat = 1) {
  if (cache.has(key)) return cache.get(key);
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      h[y * size + x] = heightFn(x, y, size);
    }
  }
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  const img = g.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (h[y * size + xp] - h[y * size + xm]) * strength;
      const dy = (h[yp * size + x] - h[ym * size + x]) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);
      const idx = (y * size + x) * 4;
      d[idx] = ((nx * inv * 0.5 + 0.5) * 255) | 0;
      d[idx + 1] = ((ny * inv * 0.5 + 0.5) * 255) | 0;
      d[idx + 2] = ((nz * inv * 0.5 + 0.5) * 255) | 0;
      d[idx + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.NoColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  cache.set(key, tex);
  return tex;
}

export function stoneTex() {
  const tex = makeTex("stone", 256, (g, s) => {
    g.fillStyle = "#6c7a8c";
    g.fillRect(0, 0, s, s);
    let seed = 4123;
    const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    for (let y = 0; y < 8; y++) {
      const off = (y % 2) * 16;
      for (let x = -1; x < 8; x++) {
        const shade = 118 + ((rand() * 34) | 0);
        g.fillStyle = `rgb(${shade - 6}, ${shade + 2}, ${shade + 14})`;
        g.fillRect(x * 32 + off + 2, y * 32 + 2, 28, 28);
        g.fillStyle = "rgba(235, 244, 255, 0.14)";
        g.fillRect(x * 32 + off + 2, y * 32 + 2, 28, 3);
      }
    }
  });
  tex.repeat.set(1, 1);
  return tex;
}

export function gardenGroundTex() {
  const tex = makeTex("gardenGround", 512, (g, s) => {
    g.fillStyle = "#6f889e";
    g.fillRect(0, 0, s, s);
    let seed = 8821;
    const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < 900; i++) {
      const x = rand() * s,
        y = rand() * s,
        r = 4 + rand() * 18;
      g.fillStyle =
        rand() > 0.45
          ? "rgba(155, 184, 206, 0.18)"
          : "rgba(52, 82, 92, 0.16)";
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
  });
  tex.repeat.set(28, 28);
  return tex;
}

export function woodTex() {
  return makeTex("wood", 256, (g, s) => {
    g.fillStyle = "#6c4e43";
    g.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 6) {
      g.fillStyle = y % 12 === 0 ? "rgba(42,26,22,0.22)" : "rgba(190,145,112,0.12)";
      g.fillRect(0, y, s, 3);
    }
  });
}

export function marbleTex() {
  const tex = makeTex("marble", 256, (g, s) => {
    g.fillStyle = "#dfd5ca";
    g.fillRect(0, 0, s, s);
    let seed = 7319;
    const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < 180; i++) {
      g.fillStyle =
        rand() > 0.5 ? "rgba(196, 162, 114, 0.25)" : "rgba(120, 112, 108, 0.18)";
      g.beginPath();
      g.arc(rand() * s, rand() * s, 1 + rand() * 3.2, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = "rgba(182, 152, 110, 0.25)";
    g.lineWidth = 2;
    g.strokeRect(2, 2, s - 4, s - 4);
  });
  tex.repeat.set(3, 3);
  return tex;
}

export function metroSignTex(title, subtitle = "KANPUR METRO · कानपुर मेट्रो") {
  const c = document.createElement("canvas");
  c.width = 768;
  c.height = 192;
  const g = c.getContext("2d");
  g.fillStyle = "#102847";
  g.fillRect(0, 0, 768, 192);
  g.fillStyle = "#f26522";
  g.fillRect(0, 0, 768, 22);
  g.fillRect(0, 170, 768, 22);
  g.strokeStyle = "#ffffff";
  g.lineWidth = 4;
  g.strokeRect(14, 28, 740, 136);
  g.fillStyle = "#ffd99a";
  g.font = "600 24px Inter, Segoe UI, Arial, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(subtitle, 384, 68);
  g.fillStyle = "#ffffff";
  g.font = "bold 46px Georgia, serif";
  g.fillText(title, 384, 122, 700);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

export function neonSignTex(text) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = "#1f1821";
  g.fillRect(0, 0, 512, 128);
  g.strokeStyle = "#f4c57e";
  g.lineWidth = 5;
  g.strokeRect(8, 8, 496, 112);
  g.shadowColor = "#ffbe7b";
  g.shadowBlur = 16;
  g.fillStyle = "#ffe8c2";
  g.font = "italic 44px Georgia, serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, 256, 66);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

export function stonePBR() {
  const map = stoneTex();
  const blockHeight = (x, y, s) => {
    const row = Math.floor(y / 32);
    const off = (row % 2) * 16;
    const lx = ((x - off + s) % 32);
    const ly = y % 32;
    const inGap = lx < 2 || lx > 29 || ly < 2 || ly > 29;
    if (inGap) return 0.15;
    const bevel = Math.min(lx - 2, 29 - lx, ly - 2, 29 - ly);
    const edge = Math.min(1, bevel / 3.5);
    const grain = Math.sin(x * 0.45 + y * 0.31) * 0.05;
    return 0.65 + edge * 0.3 + grain;
  };
  const normalMap = heightToNormalTex("stone_n", 128, (x, y, s) => blockHeight(x * 2, y * 2, s * 2), 2.4, 1);
  const roughnessMap = makeLinearTex("stone_r", 128, (g, s) => {
    g.fillStyle = "#d8d8d8";
    g.fillRect(0, 0, s, s);
    for (let y = 0; y < 8; y++) {
      const off = (y % 2) * 8;
      for (let x = -1; x < 8; x++) {
        g.fillStyle = (x + y) % 2 === 0 ? "#8e8e8e" : "#9c9c9c";
        g.fillRect(x * 16 + off + 1, y * 16 + 1, 14, 14);
      }
    }
  });
  const aoMap = makeLinearTex("stone_ao", 128, (g, s) => {
    g.fillStyle = "#7a7a7a";
    g.fillRect(0, 0, s, s);
    for (let y = 0; y < 8; y++) {
      const off = (y % 2) * 8;
      for (let x = -1; x < 8; x++) {
        g.fillStyle = "#ffffff";
        g.fillRect(x * 16 + off + 1, y * 16 + 1, 14, 14);
      }
    }
  });
  return { map, normalMap, roughnessMap, aoMap };
}

export function groundPBR() {
  const map = gardenGroundTex();
  const normalMap = heightToNormalTex(
    "ground_n",
    128,
    (x, y) =>
      0.5 +
      0.22 * Math.sin(x * 0.24 + Math.cos(y * 0.18)) +
      0.16 * Math.cos(y * 0.29 - x * 0.11) +
      0.08 * Math.sin(x * 0.73 + y * 0.67),
    1.6,
    28,
  );
  const roughnessMap = makeLinearTex("ground_r", 128, (g, s) => {
    g.fillStyle = "#cfcfcf";
    g.fillRect(0, 0, s, s);
    let seed = 3191;
    const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < 160; i++) {
      g.fillStyle = rand() > 0.5 ? "rgba(155,155,155,0.35)" : "rgba(235,235,235,0.35)";
      g.beginPath();
      g.arc(rand() * s, rand() * s, 3 + rand() * 8, 0, Math.PI * 2);
      g.fill();
    }
  });
  roughnessMap.repeat.set(28, 28);
  return { map, normalMap, roughnessMap };
}

export function woodPBR() {
  const map = woodTex();
  const normalMap = heightToNormalTex(
    "wood_n",
    128,
    (x, y) => {
      const plank = Math.floor(y / 16);
      const seam = y % 16 < 1.5 ? 0.2 : 0.85;
      return seam + 0.08 * Math.sin(x * 0.22 + plank * 1.7);
    },
    1.8,
    1,
  );
  const roughnessMap = makeLinearTex("wood_r", 128, (g, s) => {
    g.fillStyle = "#989898";
    g.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 4) {
      g.fillStyle = y % 16 === 0 ? "#cfcfcf" : "#848484";
      g.fillRect(0, y, s, 2);
    }
  });
  return { map, normalMap, roughnessMap };
}

export function barkPBR() {
  const map = makeTex("bark", 128, (g, s) => {
    g.fillStyle = "#4d3a31";
    g.fillRect(0, 0, s, s);
    let seed = 5517;
    const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    for (let x = 0; x < s; x += 5) {
      g.fillStyle = rand() > 0.4 ? "rgba(32,22,18,0.42)" : "rgba(104,80,66,0.25)";
      g.fillRect(x, 0, 2 + ((rand() * 3) | 0), s);
    }
  });
  const normalMap = heightToNormalTex(
    "bark_n",
    128,
    (x, y) => 0.5 + 0.32 * Math.sin(x * 0.52 + Math.sin(y * 0.14) * 1.4),
    2.2,
    1,
  );
  return { map, normalMap };
}

