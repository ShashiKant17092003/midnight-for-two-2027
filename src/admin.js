import { brand, icon } from "./icons.js";
const media = (k) => "/api/media?file=" + encodeURIComponent(k);
async function request(path, method = "GET", data) {
  const options = { method, credentials: "same-origin", cache: "no-store" };
  if (data) {
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify(data);
  }
  const url =
    method === "GET"
      ? "/api/" + path + (path.includes("?") ? "&" : "?") + "_t=" + Date.now()
      : "/api/" + path;
  const res = await fetch(url, options),
    result = await res.json();
  if (!res.ok)
    throw Object.assign(Error(result.error || "Request failed."), {
      status: res.status,
    });
  return result;
}
async function compress(file) {
  if (!file.type.startsWith("image/")) throw Error("Choose an image file.");
  const url = URL.createObjectURL(file),
    img = new Image();
  try {
    img.src = url;
    await img.decode();
    const ratio = Math.min(
        1,
        1280 / Math.max(img.naturalWidth, img.naturalHeight),
      ),
      c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.naturalWidth * ratio));
    c.height = Math.max(1, Math.round(img.naturalHeight * ratio));
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#f3e8dc";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.8));
    if (!blob || blob.size > 1500000) throw Error("Try a smaller image.");
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}
export async function admin(app) {
  app.innerHTML = `<div class="studio"><nav><a href="/" class="brand">${brand}</a><a href="/" class="back">Return to the walk ↗</a></nav><main class="desk"><div class="eyebrow"><i></i> ADMIN STUDIO</div><h1 id="heading">Your album.</h1><p class="status" role="status"></p><div id="panel"></div></main></div>`;
  const panel = app.querySelector("#panel"),
    status = app.querySelector(".status"),
    heading = app.querySelector("#heading");
  let houseId, config, album, busy = false;
  function note(t) {
    status.textContent = t;
  }
  function signin() {
    heading.textContent = "Studio sign-in.";
    panel.innerHTML = `<form class="sheet" id="signin"><label>Email address<input type="email" name="email" autocomplete="username" required></label><label>Password<input type="password" name="password" autocomplete="current-password" required></label><button class="gold">Sign in ${icon("arrow")}</button></form>`;
    panel.querySelector("form").onsubmit = (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      run(async () => {
        await request("session", "POST", {
          email: f.get("email"),
          password: f.get("password"),
        });
        album = await request("content");
        studio();
        note("Signed in.");
      });
    };
  }
  async function run(fn) {
    if (busy) return;
    busy = true;
    panel.inert = true;
    note("Working…");
    try {
      await fn();
    } catch (e) {
      if (e.status === 401) signin();
      if (e.status === 409) {
        album = await request("content");
        studio();
      }
      note(e.message);
    } finally {
      busy = false;
      panel.inert = false;
    }
  }
  async function save(action, extra = {}) {
    let lastErr;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        album = await request("content", "POST", {
          action,
          houseId,
          revision: album.revision,
          ...extra,
        });
        return;
      } catch (e) {
        lastErr = e;
        if (e.status !== 409 || attempt === 2) throw e;
        await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
        album = await request("content");
        if (!album.houses.some((x) => x.id === houseId)) {
          houseId = album.houses[0]?.id;
          throw e;
        }
      }
    }
    throw lastErr;
  }
  async function uploadFile(file, kind) {
    const isPhoto = kind === "photo";
    let blob;
    if (isPhoto) blob = await compress(file);
    else {
      if (!/\.mp3$/i.test(file.name) || file.size > 20 * 1024 * 1024 || !file.size)
        throw Error("Choose an MP3 up to 20 MB.");
      blob = new Blob([file], { type: "audio/mpeg" });
    }
    const key = "media/" + crypto.randomUUID() + (isPhoto ? ".jpg" : ".mp3");
    if (config.local) {
      if (
        !(
          await fetch("/api/upload?file=" + encodeURIComponent(key), {
            method: "POST",
            headers: { "Content-Type": blob.type },
            body: blob,
          })
        ).ok
      )
        throw Error("Upload failed. Please sign in and try again.");
    } else {
      const { upload } = await import("@vercel/blob/client");
      await upload(key, blob, {
        handleUploadUrl: "/api/upload",
        access: "private",
        contentType: blob.type,
        multipart: blob.size > 4 * 1024 * 1024,
      });
    }
    return key;
  }
  function studio() {
    const h = album.houses.find((x) => x.id === houseId) || album.houses[0];
    houseId = h.id;
    heading.textContent = "Memory houses.";
    panel.innerHTML = `<section class="sheet"><h2>Gates along the road</h2><label>House to edit<select id="house-select"></select></label><form id="new-house"><label>New gate name or date<input id="new-label" maxlength="60" placeholder="Our first trip" required></label><button class="gold">Add gate</button></form><button id="delete-house" class="text-button">Remove empty gate</button></section><section class="sheet"><div class="sectionhead"><h2>Photographs</h2><small id="count"></small></div><p>These photos hang on the walls of the selected house.</p><label class="upload">Add photographs<input id="photos" type="file" accept="image/*" multiple></label><div id="photos-list"></div></section>
<form class="sheet" id="settings"><h2>The gate &amp; greeting</h2><label>Gate photograph<select id="gate"></select></label><label>Gate name or date<input type="text" id="date-edit" maxlength="60" required></label><label>New Year message<input id="message" maxlength="60" required></label><button class="gold">Save changes</button></form>
<section class="sheet"><h2>Background music</h2><p id="music-label"></p><audio id="preview" controls preload="none"></audio><label class="upload">Replace MP3<input id="music-file" type="file" accept=".mp3,audio/mpeg"></label></section>
<button class="text-button" id="logout">Sign out</button>`;
    const $ = (s) => panel.querySelector(s),
      list = $("#photos-list"),
      gate = $("#gate");
    for (const x of album.houses) $("#house-select").add(new Option(x.label, x.id));
    $("#house-select").value = houseId;
    $("#house-select").onchange = (e) => {
      houseId = e.target.value;
      studio();
      note("");
    };
    $("#new-house").onsubmit = (e) => {
      e.preventDefault();
      const label = $("#new-label").value;
      run(async () => {
        await save("new-house", { label });
        houseId = album.houses.at(-1).id;
        studio();
        note("Gate added to the road.");
      });
    };
    $("#delete-house").hidden = h.photos.length > 0 || album.houses.length === 1;
    $("#delete-house").onclick = () => {
      if (confirm("Remove this empty gate from the road?"))
        run(async () => {
          await save("delete-house");
          studio();
          note("Gate removed.");
        });
    };
    $("#count").textContent = h.photos.length + " / 24";
    $("#date-edit").value = h.label;
    $("#message").value = h.message;
    gate.add(new Option("First photo or illustrated placeholder", ""));
    h.photos.forEach((key, i) => {
      gate.add(new Option("Photo " + (i + 1), key));
      const row = document.createElement("div");
      row.className = "albumrow";
      const img = document.createElement("img");
      img.src = media(key);
      img.alt = "Memory " + (i + 1);
      row.append(img);
      const span = document.createElement("span");
      span.textContent = "Photo " + (i + 1);
      row.append(span);
      for (const [label, action, dir, disabled] of [
        ["↑", "move", -1, i === 0],
        ["↓", "move", 1, i === h.photos.length - 1],
        ["Delete", "remove", 0, false],
      ]) {
        const btn = document.createElement("button");
        btn.textContent = label;
        btn.disabled = disabled;
        btn.setAttribute(
          "aria-label",
          action === "remove"
            ? "Delete photo " + (i + 1)
            : "Move photo " + (i + 1) + (dir < 0 ? " earlier" : " later"),
        );
        btn.onclick = () => {
          if (action === "remove" && !confirm("Delete photo " + (i + 1) + " from the site?"))
            return;
          run(async () => {
            await save(action, { key, direction: dir });
            studio();
            note("Album updated.");
          });
        };
        row.append(btn);
      }
      list.append(row);
      if (album.houses.length > 1) {
        const sel = document.createElement("select");
        sel.setAttribute("aria-label", "Move photo " + (i + 1) + " to another house");
        sel.add(new Option("Move to another house…", ""));
        for (const w of album.houses)
          if (w.id !== h.id) sel.add(new Option(w.label, w.id));
        sel.onchange = () => {
          if (sel.value)
            run(async () => {
              await save("transfer", { key, destination: sel.value });
              studio();
              note("Photo moved.");
            });
        };
        list.append(sel);
      }
    });
    gate.value = h.gate || "";
    $("#photos").onchange = (e) => {
      const files = [...e.target.files];
      if (!files.length) return;
      run(async () => {
        album = await request("content");
        const cur = album.houses.find((x) => x.id === houseId) || album.houses[0];
        houseId = cur.id;
        if (files.length + cur.photos.length > 24)
          throw Error("Choose up to " + (24 - cur.photos.length) + " more photos.");
        let added = 0;
        const skipped = [];
        try {
          for (let i = 0; i < files.length; i++) {
            const file = files[i];
            note("Uploading " + (i + 1) + " of " + files.length + "…");
            try {
              const key = await uploadFile(file, "photo");
              await save("add", { key });
              added++;
            } catch (err) {
              if (err && err.status === 401) throw err;
              skipped.push(file.name || "image " + (i + 1));
              note("Skipped " + (file.name || "image " + (i + 1)) + "…");
            }
          }
        } finally {
          studio();
        }
        if (skipped.length) {
          const preview =
            skipped.slice(0, 3).join(", ") +
            (skipped.length > 3 ? "…" : "");
          note(
            (added ? "Added " + added + " photo" + (added === 1 ? "" : "s") + ". " : "No photos added. ") +
              "Skipped " +
              skipped.length +
              " unreadable image" +
              (skipped.length === 1 ? "" : "s") +
              " (" +
              preview +
              ").",
          );
        } else {
          note(added === 1 ? "Photo added." : "Added " + added + " photos.");
        }
      });
    };
    $("#music-label").textContent =
      (album.music ? "Your uploaded track" : "Original midnight instrumental") +
      " · Plays when the gate opens.";
    $("#preview").src = album.music ? media(album.music) : "/midnight.mp3";
    $("#music-file").onchange = (e) => {
      const file = e.target.files[0];
      if (file)
        run(async () => {
          const key = await uploadFile(file, "music");
          await save("music", { key });
          studio();
          note("Music replaced.");
        });
    };
    $("#settings").onsubmit = (e) => {
      e.preventDefault();
      run(async () => {
        await save("settings", {
          label: $("#date-edit").value,
          message: $("#message").value,
          gate: gate.value || null,
        });
        note("Gate and greeting saved.");
      });
    };
    $("#logout").onclick = () =>
      run(async () => {
        await request("session", "DELETE");
        signin();
        note("Signed out.");
      });
  }
  try {
    config = await request("session");
    if (config.admin) {
      album = await request("content");
      studio();
    } else {
      signin();
      if (!config.configured)
        note("Finish the admin setup in the project guide to sign in.");
    }
  } catch {
    note("The studio could not connect. Refresh to try again.");
  }
}
