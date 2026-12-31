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
