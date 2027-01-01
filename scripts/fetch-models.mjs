import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const OUT_DIR = path.resolve("public/models");
const TARGETS = new Set([
  "Male_Adult_07.mid.glb",
  "Female_Adult_14.mid.glb",
  "LICENSE-ROCKETBOX.md",
  "CREDITS.md",
  "rocketbox-anims-male.glb",
  "rocketbox-anims-female.glb",
]);

const RENAME = {
  "Male_Adult_07.mid.glb": "male.glb",
  "Female_Adult_14.mid.glb": "female.glb",
  "rocketbox-anims-male.glb": "anims-male.glb",
  "rocketbox-anims-female.glb": "anims-female.glb",
};

function extractZipTargets(buf, outDir) {
  // Parse ZIP Central Directory (PK\x01\x02) from End of Central Directory (PK\x05\x06)
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65558); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("Invalid ZIP: EOCD not found");
  const cdOffset = buf.readUInt32LE(eocd + 16);
  const cdCount = buf.readUInt16LE(eocd + 10);
  let pos = cdOffset;
  for (let n = 0; n < cdCount; n++) {
    if (buf.readUInt32LE(pos) !== 0x02014b50) break;
    const method = buf.readUInt16LE(pos + 10);
    const compSize = buf.readUInt32LE(pos + 20);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const localHeaderOff = buf.readUInt32LE(pos + 42);
    const rawName = buf.toString("utf8", pos + 46, pos + 46 + nameLen);
    const base = path.posix.basename(rawName);
    pos += 46 + nameLen + extraLen + commentLen;

    if (!TARGETS.has(base)) continue;
    const lNameLen = buf.readUInt16LE(localHeaderOff + 26);
    const lExtraLen = buf.readUInt16LE(localHeaderOff + 28);
    const dataStart = localHeaderOff + 30 + lNameLen + lExtraLen;
    const slice = buf.subarray(dataStart, dataStart + compSize);
    const outData = method === 0 ? slice : zlib.inflateRawSync(slice);
    const outPath = path.join(outDir, RENAME[base] || base);
    fs.writeFileSync(outPath, outData);
    console.log(`Extracted ${outPath} (${outData.length} bytes)`);
  }
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const required = ["male.glb", "female.glb", "anims-male.glb", "anims-female.glb"];
  if (required.every((f) => fs.existsSync(path.join(OUT_DIR, f)))) {
    console.log("Models already present in public/models/");
    return;
  }

  const urls = [
    "https://github.com/ch-bas/rocketbox-threejs/releases/download/v0.3.1/rocketbox-threejs-mid.zip",
    "https://github.com/ch-bas/rocketbox-threejs/releases/download/v0.3.1/rocketbox-threejs-animations.zip",
  ];
  for (const url of urls) {
    console.log("Fetching", url);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    const buf = Buffer.from(await res.arrayBuffer());
    extractZipTargets(buf, OUT_DIR);
  }
}

main().catch((err) => {
  console.error("Failed to fetch Rocketbox models:", err);
  process.exit(1);
});
