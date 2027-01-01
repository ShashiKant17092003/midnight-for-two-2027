import "./style.css";
import { icon, brand } from "./icons.js";
import { createAmbience } from "./audio.js";
const app = document.querySelector("#app");
if (location.pathname.replace(/\/$/, "") === "/admin") {
  import("./admin.js").then((m) => m.admin(app));
} else {
  app.innerHTML = `<div class="experience" data-stage="walk"><canvas id="world" aria-label="A couple walking beneath fairy lights in a snowy forest"></canvas><div class="shade"></div>
<header><a class="brand" href="/" aria-label="Afterglow home">${brand}</a><ol class="chapters" aria-label="Journey progress"><li>The road</li><li>The gate</li><li>The house</li></ol><div class="header-actions"><button class="glass compact" id="quality-btn" aria-label="Graphics quality"><span>Auto</span></button><button class="glass compact" id="cine-btn" aria-label="Toggle cinematic camera" aria-pressed="false"><span>Cine</span></button><button class="glass compact" id="fs-btn" aria-label="Toggle fullscreen"><span>⛶</span></button><button class="glass" id="reset-view" aria-label="Reset camera view">${icon("compass")}<span>Reset view</span></button><button class="glass" id="sound" aria-label="Mute music">${icon("sound")}<span>Sound on</span></button></div></header><div class="gate-banner" aria-live="polite"><small id="direction"></small><strong id="gate-banner-label"></strong></div><div id="transition-light"></div>
<div class="stagecopy"><div class="eyebrow"><i></i><span id="chapter">CHAPTER ONE</span></div><h1 id="title">The memory<br><em>road.</em></h1><p id="hint">Follow the lanterns through the gardens.</p><div class="metro-actions"><button class="gold" id="propose-yes" hidden>Yes, always ♥</button><button class="gold" id="action" hidden></button></div><div id="house-tools" hidden><div class="photo-nav"><button id="prev" aria-label="Previous wall photo">‹</button><button id="open-frame">Open photo</button><button id="next" aria-label="Next wall photo">›</button></div><button id="rings">Memory rings</button><button id="replay">Replay walk</button></div><div class="zone-nav" aria-label="Explore areas"><button class="zone-pill active" data-zone="road">Gardens &amp; Road</button><button class="zone-pill" data-zone="metro">Kanpur Metro</button><button class="zone-pill" data-zone="lift">Lift Moment</button></div></div>
<div class="controls"><div class="joystick" id="joy" aria-label="Drag to walk"><span class="north">⌃</span><span class="south">⌃</span><span class="west">⌃</span><span class="east">⌃</span><b id="knob"></b></div><div class="keyhelp"><div class="keys"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></div><small>or arrow keys to walk</small></div></div>
<footer><span class="date">${icon("moon")}<span id="date">01.01.2027</span></span><div class="route"><span>Path to the gate</span><i><b id="fill"></b></i><span id="pct">0%</span></div><button id="help" aria-label="Open controls and credits">${icon("help")}</button></footer>
<dialog id="guide"><div class="dialoginner"><button class="close" aria-label="Close guide">${icon("close")}</button><div class="eyebrow"><i></i>AFTERGLOW</div><h2>How to walk</h2><p>Drag the joystick, or use WASD or the arrow keys. Drag anywhere on the scene to look 360° around and pinch or scroll to zoom. Explore the lush gardens, visit the memory gates, continue to the <strong>Kanpur Metro</strong> proposal moment, and step into the <strong>Lift</strong> for an intimate moment together.</p><a class="adminlink" href="/admin">${icon("lock")} Admin studio</a></div></dialog>
<dialog id="photo"><div class="photo-view"><div class="photo-stage" id="photo-stage"><img alt="Enlarged memory" draggable="false"></div><div class="photo-actions"><button class="glass" id="photo-prev" aria-label="Previous photo">‹ Prev</button><span class="photo-counter" id="photo-counter"></span><button class="glass" id="photo-next" aria-label="Next photo">Next ›</button><button class="glass" id="close-photo">Close</button></div></div></dialog>
<div class="loading"><span>${icon("star")}</span><p>Lighting the path…</p></div></div>`;
  (async () => {
    const { world } = await import("./world.js"),
      $ = (s) => document.querySelector(s),
      exp = $(".experience"),
      soundBtn = $("#sound"),
      action = $("#action"),
      guide = $("#guide"),
      photo = $("#photo");
    let scene,
      lastPct = -1,
      muted = false;
    try {
      muted = localStorage.getItem("afterglow-muted") === "yes";
    } catch {}
    const ambience = createAmbience();
    const audio = new Audio("/midnight.mp3");
    audio.loop = true;
    audio.volume = 0.48;
    audio.preload = "none";
    let playing = false;
    function syncSound() {
      audio.muted = muted;
      ambience.setMuted(muted);
      soundBtn.innerHTML =
        icon(muted ? "mute" : "sound") +
        "<span>Sound " +
        (muted ? "off" : "on") +
        "</span>";
      soundBtn.setAttribute("aria-label", muted ? "Unmute music" : "Mute music");
      soundBtn.setAttribute("aria-pressed", String(muted));
    }
    syncSound();
    soundBtn.onclick = () => {
      muted = !muted;
      syncSound();
      try {
        localStorage.setItem("afterglow-muted", muted ? "yes" : "no");
      } catch {}
      if (playing && !muted) audio.play().catch(() => {});
    };
    audio.addEventListener("error", () => {
      if (!audio.src.endsWith("/midnight.mp3")) {
        audio.src = "/midnight.mp3";
        if (playing) audio.play().catch(() => {});
      }
    });
    const proposeYes = $("#propose-yes");
    function onStage(stage, info) {
      exp.dataset.stage = stage;
      ambience.setScene(stage);
      const inHouse = stage === "memories",
        inMetro = stage === "metro",
        inLift = stage === "lift",
        step = inHouse || inLift ? 2 : stage === "walk" ? 0 : 1;
      document.querySelectorAll(".chapters li").forEach((li, i) => {
        li.classList.toggle("active", i === step);
        li.classList.toggle("done", i < step);
        if (i === step) li.setAttribute("aria-current", "step");
        else li.removeAttribute("aria-current");
      });
      document.querySelectorAll(".zone-pill").forEach((b) => {
        const z = b.dataset.zone;
        b.classList.toggle(
          "active",
          (z === "metro" && inMetro) ||
            (z === "lift" && inLift) ||
            (z === "road" && !inMetro && !inLift),
        );
      });
      $("#chapter").textContent = inLift
        ? "JUST US TWO"
        : inMetro
          ? "KANPUR METRO · PLATFORM 1"
          : inHouse
            ? "INSIDE THE HOUSE"
            : stage === "walk"
              ? "GARDENS & MEMORY ROAD"
              : "THE SIDE PATH";
      $("#direction").textContent = inLift
        ? "FLOOR ∞ · ALONE TOGETHER"
        : inMetro
          ? "KANPUR METRO · PROPOSAL ZONE"
          : inHouse
            ? "MEMORY HOUSE"
            : stage === "walk"
              ? "UP AHEAD"
              : stage === "turn"
                ? "TURNING " + info.side.toUpperCase()
                : "GATE ON THE " + info.side.toUpperCase();
      $("#gate-banner-label").textContent = inLift
        ? "A Quiet Moment ♥"
        : inMetro
          ? info.accepted
            ? "She Said Yes! ♥"
            : "Moti Jheel · Forever"
          : (inHouse ? "" : (info.side === "left" ? "← " : "") + "Gate · ") +
            info.label +
            (!inHouse && info.side === "right" ? " →" : "");
      $("#date").textContent = inMetro
        ? "Kanpur Metro"
        : inLift
          ? "Just Us Two"
          : "Gate " + info.number + " / " + info.total;
      if (inLift) $("#title").innerHTML = "A quiet<br><em>kiss. ♥</em>";
      else if (inMetro)
        $("#title").innerHTML = info.accepted
          ? "Forever begins<br><em>here. ♥</em>"
          : "Will you be<br><em>mine forever?</em>";
      else if (stage === "walk")
        $("#title").innerHTML = "The memory<br><em>road.</em>";
      else $("#title").textContent = inHouse ? info.message : info.label;
      $("#hint").textContent = inLift
        ? "The doors close, the lights soften, and time slows down."
        : inMetro
          ? "Under the warm platform lights, with petals falling around you."
          : inHouse
            ? info.rings
              ? "Tap an orbiting memory."
              : "Look around the walls or tap a frame."
            : stage === "walk"
              ? "Explore the gardens and lanterns, or continue to Kanpur Metro."
              : stage === "junction"
                ? "Take this turn, or keep walking."
                : stage === "gate"
                  ? "Your memory house is beyond these doors."
                  : "";
      proposeYes.hidden = !inMetro || info.accepted;
      action.hidden = ![
        "junction",
        "gate",
        "memories",
        "metro",
        "lift",
      ].includes(stage);
      action.textContent = inLift
        ? "Back to Metro"
        : inMetro
          ? "Step into Lift ♥"
          : inHouse
            ? "Back to road"
            : stage === "gate"
              ? "Enter house"
              : "Turn " + info.side;
      $("#house-tools").hidden = !inHouse;
      $("#rings").textContent = info.rings ? "Wall gallery" : "Memory rings";
      $(".photo-nav").hidden = info.rings;
      $("#open-frame").textContent =
        "Photo " + (info.index + 1) + " / " + info.count;
      $("#prev").disabled = $("#next").disabled = info.count < 2;
    }
    function onProgress(p) {
      let pct = Math.round(100 * p);
      if (pct !== lastPct) {
        lastPct = pct;
        $("#pct").textContent = pct + "%";
        $("#fill").style.width = pct + "%";
      }
    }
    const photoImg = photo.querySelector("img"),
      photoStage = $("#photo-stage"),
      photoPrev = $("#photo-prev"),
      photoNext = $("#photo-next"),
      photoCounter = $("#photo-counter");
    let lightboxSources = [],
      lightboxIndex = 0;
    function renderLightbox(dir = 0) {
      if (!lightboxSources.length) return;
      photoImg.classList.remove("slide-in-next", "slide-in-prev", "dragging");
      photoImg.style.transform = "";
      photoImg.src = lightboxSources[lightboxIndex];
      if (dir !== 0) {
        void photoImg.offsetWidth;
        photoImg.classList.add(dir > 0 ? "slide-in-next" : "slide-in-prev");
      }
      const multi = lightboxSources.length > 1;
      photoPrev.hidden = photoNext.hidden = !multi;
      photoCounter.hidden = !multi;
      photoCounter.textContent = lightboxIndex + 1 + " / " + lightboxSources.length;
    }
    function stepLightbox(dir) {
      if (lightboxSources.length < 2) return;
      lightboxIndex =
        (lightboxIndex + dir + lightboxSources.length) % lightboxSources.length;
      renderLightbox(dir);
    }
    function onPhoto(src, list, idx) {
      lightboxSources = Array.isArray(list) && list.length ? list : [src];
      lightboxIndex =
        typeof idx === "number" && idx >= 0 && idx < lightboxSources.length
          ? idx
          : 0;
      renderLightbox(0);
      photo.showModal();
      scene.pause(true);
    }
    const loadingEl = $(".loading");
    function showWebGLFallback(err) {
      console.error(err);
      const hasGL2 =
        typeof WebGL2RenderingContext !== "undefined" &&
        !!document.createElement("canvas").getContext("webgl2");
      const reason = !hasGL2
        ? "WebGL 2 graphics acceleration is disabled or unsupported in this browser."
        : "The 3D graphics context could not be started (" +
          (err?.message || "GPU memory busy") +
          ").";
      loadingEl.hidden = false;
      loadingEl.innerHTML = `<span>${icon("star")}</span><h2>3D View Unavailable</h2><p>${reason}</p><div class="fallback-actions"><button class="gold" id="retry-webgl">Retry 3D Scene</button><button class="glass" id="fallback-photos">Browse Memory Photos</button><a class="glass" href="/admin">Admin Studio</a></div>`;
      $("#retry-webgl").onclick = () => {
        loadingEl.innerHTML = `<span>${icon("star")}</span><p>Retrying 3D scene…</p>`;
        initWorld();
      };
      $("#fallback-photos").onclick = async () => {
        try {
          const res = await fetch("/api/content", {
            signal: AbortSignal.timeout(5000),
          });
          if (res.ok) {
            const data = await res.json();
            const imgs = (data.houses || [])
              .flatMap((h) => h.photos || [])
              .map((k) => "/api/media?file=" + encodeURIComponent(k));
            if (imgs.length) {
              onPhoto(imgs[0], imgs, 0);
              return;
            }
          }
        } catch {}
        loadingEl.querySelector("p").textContent =
          "No uploaded photos found yet. Open Admin Studio to add memories.";
      };
    }
    function initWorld() {
      try {
        scene = world($("#world"), {
          stage: onStage,
          progress: onProgress,
          photo: (src, list, idx) => onPhoto(src, list, idx),
          fade: (v) => {
            $("#transition-light").style.opacity = v;
          },
          contextLost: () => {
            loadingEl.hidden = false;
            loadingEl.innerHTML = `<span>${icon("star")}</span><p>Graphics context paused by device…</p><button class="gold" id="reload-webgl">Reload Scene</button>`;
            $("#reload-webgl").onclick = () => location.reload();
          },
          contextRestored: () => {
            loadingEl.hidden = true;
          },
        });
        loadingEl.hidden = true;
        window.__afterglowPerf = () => scene.perf();
        if (new URLSearchParams(location.search).has("perf")) {
          const hud = document.createElement("div");
          hud.id = "perf-hud";
          exp.append(hud);
          setInterval(() => {
            const p = scene.perf();
            hud.textContent = `${p.fps} FPS · ${p.frameMs}ms · ${p.calls} calls · ${p.triangles} tris · dpr ${p.pixelRatio}`;
          }, 500);
        }
        return true;
      } catch (e) {
        showWebGLFallback(e);
        return false;
      }
    }
    if (!initWorld()) return;
    function startMusic() {
      ambience.start();
      if (playing) return;
      playing = true;
      if (!muted) audio.play().catch(() => {});
    }
    ["pointerdown", "keydown", "click"].forEach((ev) =>
      window.addEventListener(ev, startMusic, { once: true, capture: true }),
    );
    const qualities = ["auto", "high", "medium", "low"],
      qLabels = { auto: "Auto", high: "High", medium: "Med", low: "Low" },
      qBtn = $("#quality-btn"),
      cBtn = $("#cine-btn"),
      fBtn = $("#fs-btn");
    qBtn.onclick = () => {
      const next = qualities[(qualities.indexOf(scene.quality) + 1) % qualities.length];
      scene.setQuality(next);
      qBtn.querySelector("span").textContent = qLabels[next];
    };
    cBtn.onclick = () => {
      const next = !scene.cinematic;
      scene.setCinematic(next);
      cBtn.classList.toggle("active", next);
      cBtn.setAttribute("aria-pressed", String(next));
    };
    if (!document.documentElement.requestFullscreen) fBtn.hidden = true;
    fBtn.onclick = () => {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else document.documentElement.requestFullscreen?.().catch(() => {});
    };
    action.onclick = () => {
      startMusic();
      if (["junction", "gate", "metro"].includes(scene.state)) {
        scene.enter();
        return;
      }
      if (scene.state === "memories" || scene.state === "lift") {
        scene.leave();
      }
    };
    proposeYes.onclick = () => {
      startMusic();
      scene.celebrateProposal();
    };
    document.querySelectorAll(".zone-pill").forEach((btn) => {
      btn.onclick = () => {
        startMusic();
        scene.goTo(btn.dataset.zone);
      };
    });
    $("#prev").onclick = () => scene.step(-1);
    $("#next").onclick = () => scene.step(1);
    $("#open-frame").onclick = () => scene.openPhoto();
    $("#rings").onclick = () => scene.toggleRings();
    $("#reset-view").onclick = () => scene.resetView();
    $("#replay").onclick = () => {
      scene.reset();
    };
    $("#help").onclick = () => {
      guide.showModal();
      scene.pause(true);
    };
    guide.querySelector("button").onclick = () => guide.close();
    $("#close-photo").onclick = () => photo.close();
    photoPrev.onclick = () => stepLightbox(-1);
    photoNext.onclick = () => stepLightbox(1);
    let swipeId = null,
      swipeStartX = 0,
      swipeDX = 0;
    photoStage.addEventListener("pointerdown", (e) => {
      if (lightboxSources.length < 2) return;
      swipeId = e.pointerId;
      swipeStartX = e.clientX;
      swipeDX = 0;
      photoImg.classList.remove("slide-in-next", "slide-in-prev");
      photoImg.classList.add("dragging");
      try {
        photoStage.setPointerCapture(swipeId);
      } catch {}
    });
    photoStage.addEventListener("pointermove", (e) => {
      if (e.pointerId !== swipeId) return;
      swipeDX = e.clientX - swipeStartX;
      photoImg.style.transform = `translateX(${swipeDX}px)`;
    });
    function endSwipe(e) {
      if (e.pointerId !== swipeId) return;
      photoImg.classList.remove("dragging");
      const dx = swipeDX;
      swipeId = null;
      swipeDX = 0;
      if (Math.abs(dx) > 45) stepLightbox(dx < 0 ? 1 : -1);
      else photoImg.style.transform = "";
    }
    photoStage.addEventListener("pointerup", endSwipe);
    photoStage.addEventListener("pointercancel", endSwipe);
    window.addEventListener("keydown", (e) => {
      if (!photo.open) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        stepLightbox(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        stepLightbox(-1);
      }
    });
    [guide, photo].forEach((dlg) => {
      dlg.addEventListener("close", () => scene.pause(false));
      dlg.addEventListener("click", (e) => {
        if (e.target === dlg) dlg.close();
      });
    });
    let pointerId = null;
    const joy = $("#joy"),
      knob = $("#knob");
    function moveStick(e) {
      const rect = joy.getBoundingClientRect(),
        dx = e.clientX - rect.left - rect.width / 2,
        dy = e.clientY - rect.top - rect.height / 2,
        max = rect.width * 0.31,
        k = Math.min(1, max / (Math.hypot(dx, dy) || 1));
      knob.style.transform = "translate(" + dx * k + "px," + dy * k + "px)";
      scene.stick((dx * k) / max, (dy * k) / max);
    }
    joy.onpointerdown = (e) => {
      if (pointerId === null) {
        pointerId = e.pointerId;
        joy.setPointerCapture(pointerId);
        moveStick(e);
      }
    };
    joy.onpointermove = (e) => {
      if (e.pointerId === pointerId) moveStick(e);
    };
    joy.onlostpointercapture = () => {
      pointerId = null;
      scene.stick(0, 0);
      knob.style.transform = "none";
    };
    joy.onpointerup = joy.onpointercancel = (e) => {
      if (e.pointerId === pointerId && joy.hasPointerCapture(pointerId))
        joy.releasePointerCapture(pointerId);
    };
    try {
      const res = await fetch("/api/content", {
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.houses) || Array.isArray(data.photos)) {
          scene.setContent(data);
          if (data.music)
            audio.src = "/api/media?file=" + encodeURIComponent(data.music);
        }
      }
    } catch {}
  })();
}
