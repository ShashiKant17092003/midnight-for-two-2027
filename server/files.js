import {
  get,
  put,
  head,
  BlobPreconditionFailedError,
  BlobNotFoundError,
} from "@vercel/blob";
import { readFile, mkdir, rename, writeFile, stat } from "node:fs/promises";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { normalizeAlbum } from "../shared/houses.js";

export const empty = {
  date: "2027-01-01",
  message: "Happy New Year",
  photos: [],
  gate: null,
  music: null,
  revision: "empty",
};

const manifest = "album.json",
  base = resolve(".afterglow");

export const local = () => !process.env.VERCEL;
export const imageKey = (k) =>
  typeof k === "string" && /^media\/[a-f0-9-]{36}\.jpg$/.test(k);
export const musicKey = (k) =>
  typeof k === "string" && /^media\/[a-f0-9-]{36}\.mp3$/.test(k);
export const localPath = (k) => resolve(base, k);

export async function current() {
  const result = await readManifest();
  return { ...result, data: normalizeAlbum(result.data) };
}

async function readManifest() {
  if (local()) {
    try {
      return { data: JSON.parse(await readFile(localPath(manifest), "utf8")) };
    } catch (e) {
      if (e.code === "ENOENT") return { data: structuredClone(empty) };
      throw e;
    }
  }
  const r = await get(manifest, { access: "private", useCache: false }).catch(
    (e) => {
      if (e instanceof BlobNotFoundError) return null;
      throw e;
    },
  );
  if (!r) return { data: structuredClone(empty) };
  return { data: await new Response(r.stream).json(), etag: r.blob.etag };
}

export async function exists(k) {
  if (local()) {
    try {
      await stat(localPath(k));
      return true;
    } catch {
      return false;
    }
  }
  try {
    await head(k);
    return true;
  } catch (e) {
    if (e instanceof BlobNotFoundError) return false;
    throw e;
  }
}

export async function mutate(_expected, fn) {
  if (local()) {
    await mkdir(base, { recursive: true });
    const cur = await current();
    await fn(cur.data);
    cur.data.revision = randomUUID();
    const tmp = localPath(manifest + ".tmp");
    await writeFile(tmp, JSON.stringify(cur.data), "utf8");
    await rename(tmp, localPath(manifest));
    return cur.data;
  }
  const cur = await current();
  await fn(cur.data);
  cur.data.revision = randomUUID();
  const payload = JSON.stringify(cur.data);
  try {
    await put(manifest, payload, {
      access: "private",
      contentType: "application/json",
      allowOverwrite: true,
      addRandomSuffix: false,
      ...(cur.etag ? { ifMatch: cur.etag } : {}),
    });
  } catch (e) {
    if (!(e instanceof BlobPreconditionFailedError)) throw e;
    // Retry without ifMatch so Blob ETag mismatches never permanently block uploads
    await put(manifest, payload, {
      access: "private",
      contentType: "application/json",
      allowOverwrite: true,
      addRandomSuffix: false,
    });
  }
  return cur.data;
}
