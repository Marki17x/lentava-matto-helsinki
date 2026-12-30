import * as T from "three";
import { actors } from "./actors";
import { harbor } from "./scene";
const $ = (id) => document.getElementById(id),
  main = document.querySelector("main"),
  title = document.querySelector("h1"),
  hud = $("hud"),
  info = $("info");
const touch = matchMedia("(pointer:coarse)").matches;
async function game() {
  const renderer = new T.WebGLRenderer({
    canvas: document.querySelector("canvas"),
    antialias: true,
  });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(54, 1, 0.1, 5000);
  function resize() {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(1.6, devicePixelRatio));
    renderer.setSize(innerWidth, innerHeight);
  }
  resize();
  window.onresize = resize;
  const batches = Array.from({ length: 7 }, () => []);
  const bytes = atob(await (await fetch("core.b64")).text());
  const { instance } = await WebAssembly.instantiate(
    Uint8Array.from(bytes, (c) => c.charCodeAt(0)),
    { env: { draw: (k, ...args) => batches[k].push(args) } },
  );
  const c = instance.exports;
  c.harbor();
  const world = harbor(scene, c, batches),
    player = await actors(scene),
    p = player.root;
  let mode = 0,
    state = "home",
    id = 0,
    crash = 0,
    t = 0,
    last = 0,
    flash = 0,
    stick = [0, 0],
    finger = null;
  const choices = [...$("select").children],
    keys = new Set();
  function choose(i) {
    id = i;
    choices.forEach((e, j) => {
      e.classList.toggle("sel", i === j);
      player.models[j].visible = i === j;
    });
  }
  choices.forEach((e, i) => (e.onclick = () => choose(i)));
  choose(0);
  function clear() {
    keys.clear();
    finger = null;
    stick = [0, 0];
    $("pad").firstChild.style.transform = "";
  }
  function screen(s) {
    state = s;
    clear();
    main.hidden = s === "play";
    hud.hidden = !main.hidden;
    $("select").hidden = $("free").hidden = s !== "home";
    $("menu").hidden = s === "home";
    $("back").hidden = mode === 1;
    title.textContent =
      { home: "Myötätuuli", pause: "Tauko", end: "Maalissa!" }[s] || "";
    $("start").textContent =
      s === "pause" ? "Jatka →" : s === "end" ? "Uudestaan →" : "Lennä →";
    info.textContent =
      s === "home"
        ? "Lennä 12 kultaportin läpi. " +
          (touch
            ? "Ohjaa vasemmalla peukalolla."
            : "Ohjaa nuolilla tai WASD. Turbo välilyönnillä, temppu T:llä.")
        : $("stats").textContent;
    if (s === "end") {
      try {
        let best = Math.min(
          c.core_time(),
          Number(localStorage.best12) || Infinity,
        );
        localStorage.best12 = best;
        info.textContent += " · Paras aika " + best.toFixed(1) + " s";
      } catch {}
    }
  }
  function start(m, s = "play") {
    mode = m;
    c.restart(m);
    player.reset();
    crash = flash = 0;
    screen(s);
  }
  $("start").disabled = $("free").disabled = false;
  $("start").onclick = () => (state === "pause" ? screen("play") : start(mode));
  $("free").onclick = () => start(1);
  $("menu").onclick = () => start(0, "home");
  $("pause").onclick = () => screen("pause");
  $("back").onclick = () => {
    if (!crash) c.recover();
  };
  $("roll").onclick = () => {
    if (!crash) c.core_trick();
  };
  onkeydown = (e) => {
    if (e.code === "Space") e.preventDefault();
    if (e.repeat) return;
    if (e.code === "Escape" && ["play", "pause"].includes(state))
      screen(state === "pause" ? "play" : "pause");
    else if (state === "play") {
      keys.add(e.code);
      if (e.code === "KeyT") $("roll").click();
      if (e.code === "KeyR" && !mode) $("back").click();
    } else if (e.code === "Enter") $("start").click();
  };
  onkeyup = (e) => keys.delete(e.code);
  onblur = () => {
    if (state === "play") screen("pause");
  };
  const pad = $("pad");
  pad.onpointerdown = (e) => {
    finger = e.pointerId;
    pad.setPointerCapture(finger);
    pad.onpointermove(e);
  };
  pad.onpointermove = (e) => {
    if (e.pointerId !== finger) return;
    const b = pad.getBoundingClientRect(),
      x = e.clientX - b.x - 59,
      y = e.clientY - b.y - 59,
      r = Math.max(43, Math.hypot(x, y));
    stick = [x / r, -y / r];
    pad.firstChild.style.transform =
      "translate(" + (x / r) * 38 + "px," + (y / r) * 38 + "px)";
  };
  pad.onlostpointercapture = () => {
    stick = [0, 0];
    finger = null;
    pad.firstChild.style.transform = "";
  };
  $("boost").onpointerdown = (e) => {
    $("boost").setPointerCapture(e.pointerId);
    keys.add("boost");
  };
  $("boost").onlostpointercapture = () => keys.delete("boost");
  const held = (a, b) => +(keys.has(a) || keys.has(b)),
    vec = (...a) => new T.Vector3(...a),
    up = vec(0, 1, 0);
  screen("home");
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (state === "pause" || state === "end") return;
    t += dt;
    flash -= dt;
    const home = state === "home",
      boost = held("Space", "boost");
    let ev = 0;
    if (crash) {
      crash -= dt;
      if (crash <= 0) {
        crash = 0;
        player.reset();
        if (!mode) c.recover();
        else c.resume_free();
      }
    } else if (!home) {
      const x =
          stick[0] + held("ArrowRight", "KeyD") - held("ArrowLeft", "KeyA"),
        y = stick[1] + held("ArrowUp", "KeyW") - held("ArrowDown", "KeyS");
      for (let left = dt; left > 0; left -= 1 / 120) {
        ev |= c.core_step(Math.min(left, 1 / 120), x, y, boost);
        if (ev & 12) break;
      }
    }
    const yaw = c.core_yaw(),
      dir = vec(Math.sin(yaw), 0, Math.cos(yaw));
    p.position.set(c.core_x(), c.core_y() + 0.06 * Math.sin(3 * t), c.core_z());
    p.rotation.set(
      c.core_pitch(),
      yaw - Math.PI,
      -0.65 * c.core_bank() + c.core_roll(),
      "YXZ",
    );
    if (home) p.rotation.y = 2.57 + 0.25 * Math.sin(t * 0.7);
    if (ev & 4 && id === 0 && !(ev & 8)) {
      crash = 2.2;
      player.crash(p.position.y - 2.6, dir.clone().multiplyScalar(5));
    }
    player.update(t, dt, boost);
    world.update(t, home ? 1 : mode);
    const target = crash ? player.torso.position : p.position;
    const portrait = camera.aspect < 0.95;
    camera.position
      .copy(target)
      .addScaledVector(
        dir,
        home
          ? portrait
            ? id === 1
              ? -12
              : -8
            : id === 1
              ? -7
              : -5
          : crash
            ? -7
            : portrait
              ? -10
              : -8,
      );
    camera.position.y += home ? 1.05 : crash ? 2 : 2.55;
    camera.lookAt(
      target
        .clone()
        .addScaledVector(dir, home ? 0 : 8)
        .addScaledVector(up, home ? 0 : 2 + c.core_pitch() * 7),
    );
    camera.fov = home ? 47 : 57 + (c.core_speed() - 47) * 0.22;
    camera.updateProjectionMatrix();
    if (home) {
      camera.projectionMatrix.elements[8] = portrait ? 0 : -0.43;
      camera.projectionMatrix.elements[9] = portrait ? 0.36 : 0.09;
    } else {
      $("stats").innerText =
        (mode ? "Vapaalento" : c.core_next_ring() + "/12") +
        " · " +
        c.core_score() +
        " p\n" +
        c.core_time().toFixed(1) +
        " s · " +
        Math.round(c.core_speed() * 3.6) +
        " km/h";
      const next = world.rings[c.core_next_ring()];
      $("arrow").textContent = "";
      if (next && !mode) {
        const delta = next.position
          .clone()
          .sub(p.position)
          .applyAxisAngle(up, Math.PI - yaw);
        const angle = Math.atan2(delta.x, -delta.z);
        $("arrow").textContent =
          (Math.abs(angle) > 0.18 ? (angle < 0 ? "◀ " : "▶ ") : "") +
          Math.round(delta.length()) +
          " m" +
          (Math.abs(delta.y) > 12 ? (delta.y > 0 ? " ↑" : " ↓") : "");
      }
      if (ev) {
        flash = 1;
        $("msg").textContent =
          ev & 4
            ? "Osuma!"
            : ev & 1
              ? "Portti +500"
              : ev & 2
                ? "Jalokivi +100"
                : ev & 16
                  ? "Kierre +50"
                  : "Käänny takaisin";
      }
      $("msg").hidden = flash <= 0;
      if (ev & 8) screen("end");
    }
    renderer.render(scene, camera);
  }
  renderer.setAnimationLoop(frame);
}
game().catch((e) => {
  info.textContent =
    "Lataus epäonnistui. Tarkista WebGL 2 ja lataa sivu uudelleen.";
  console.error(e);
});
