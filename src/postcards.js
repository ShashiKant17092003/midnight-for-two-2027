// Original illustrated postcards. These remain available offline.
export function postcard(index = 0) {
  const colors = [
    ["#233054", "#cb8a8e", "#f6cda0"],
    ["#123c51", "#57a9ad", "#d5d896"],
    ["#332f52", "#b487ab", "#ffceb5"],
    ["#182f56", "#8199ce", "#f4cc8e"],
    ["#284746", "#82aa9b", "#f2d89d"],
    ["#53395c", "#dda68e", "#ffe4ae"],
  ][index % 6];
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 384;
  const g = c.getContext("2d"),
    sky = g.createLinearGradient(0, 0, 0, 384);
  colors.forEach((v, i) => sky.addColorStop(i / 2, v));
  g.fillStyle = sky;
  g.fillRect(0, 0, 512, 384);
  let seed = 24561 + index * 261;
  const rand = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
  g.fillStyle = "#fff4c4";
  for (let i = 0; i < 40; i++) {
    g.globalAlpha = 0.25 + rand() * 0.7;
    g.beginPath();
    g.arc(rand() * 512, rand() * 215, rand() * 1.6 + 0.45, 0, 7);
    g.fill();
  }
  g.globalAlpha = 1;
  g.fillStyle = colors[2];
  g.beginPath();
  g.arc(300 + rand() * 100, 75 + rand() * 40, 28, 0, 7);
  g.fill();
  for (let k = 0; k < 3; k++) {
    g.fillStyle = ["#79798c", "#47566e", "#263950"][k];
    g.beginPath();
    g.moveTo(-50, 384);
    let x = -60;
    while (x < 590) {
      g.lineTo(x, 220 + 48 * k + rand() * 22);
      const xx = x + 35 + rand() * 35,
        yy = 120 + 55 * k + rand() * 45;
      g.lineTo(xx, yy);
      x = xx + 50 + rand() * 40;
    }
    g.lineTo(590, 384);
    g.fill();
  }
  for (let i = 0; i < 33; i++) {
    const x = rand() * 512,
      y = 323 + rand() * 67,
      h = 20 + rand() * 62;
    g.fillStyle = "#192e3d";
    for (let k = 0; k < 3; k++) {
      const yy = y - h + k * h * 0.21,
        w = h * (0.1 + k * 0.035);
      g.beginPath();
      g.moveTo(x, yy);
      g.lineTo(x - w, yy + h * 0.4);
      g.lineTo(x + w, yy + h * 0.4);
      g.fill();
    }
  }
  return c.toDataURL("image/jpeg", 0.84);
}
