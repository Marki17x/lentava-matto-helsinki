import * as T from "three";
import R from "@dimforge/rapier3d-compat";
const v = (x, y, z) => new T.Vector3(x, y, z),
  ivory = 0xfff1d0,
  ink = 0x202c44,
  red = 0xee4323,
  gold = 0xffb52b;
export function piece(parent, x, y, z, w, h, d, c, shape = 0) {
  const geometry =
    shape === 1
      ? new T.BoxGeometry()
      : shape === 2
        ? new T.CylinderGeometry(0.5, 0.5, 1, 16)
        : new T.SphereGeometry(0.5, 24, 16);
  const m = new T.Mesh(
    geometry,
    new T.MeshStandardMaterial({ color: c, roughness: 0.6 }),
  );
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  parent.add(m);
  return m;
}
export async function actors(scene) {
  await R.init();
  const root = new T.Group(),
    models = [new T.Group(), new T.Group(), new T.Group()];
  scene.add(root);
  root.add(...models);
  const [man, rug, sheep] = models,
    parts = [],
    flames = [];
  function limb(x, y, z, w, h, d, c, parent = -1, anchor, hinge = false) {
    const group = new T.Group();
    man.add(group);
    group.position.set(x, y, z);
    piece(group, 0, 0, 0, w, h, d, c);
    parts.push({
      group,
      w,
      h,
      d,
      parent,
      anchor,
      hinge,
      rest: group.position.clone(),
    });
    return group;
  }
  const body = limb(0, 0.15, 0, 0.78, 1.08, 0.56, red);
  const helmet = limb(0, 0.93, 0, 0.85, 0.85, 0.85, ivory, 0, v(0, 0.57, 0));
  piece(helmet, 0, 0.01, -0.17, 0.91, 0.53, 0.74, ink);
  piece(helmet, 0, 0.02, 0, 0.16, 0.85, 0.86, red);
  piece(helmet, 0, -0.01, -0.2, 0.92, 0.57, 0.67, 0x353c54);
  piece(helmet, 0, 0.015, -0.235, 0.89, 0.51, 0.68, 0x10243b);
  piece(helmet, 0.1, 0.152, -0.51, 0.39, 0.034, 0.064, 0x8ddcef).rotation.z =
    -0.13;
  piece(helmet, -0.17, 0.146, -0.51, 0.09, 0.03, 0.044, ivory);
  piece(helmet, 0, 0.03, 0.42, 0.13, 0.12, 0.028, gold, 1);
  piece(body, 0, 0.383, 0, 0.59, 0.14, 0.53, ink, 2);
  piece(body, 0, -0.31, 0, 0.65, 0.14, 0.48, ink, 2);
  piece(body, 0, -0.31, -0.246, 0.16, 0.11, 0.06, gold, 1);
  piece(body, 0, 0.14, -0.27, 0.26, 0.23, 0.055, ivory, 1);
  piece(body, 0, 0.14, -0.305, 0.21, 0.17, 0.025, ink, 1);
  piece(body, 0.04, 0.16, -0.322, 0.07, 0.03, 0.01, 0x67f1fd, 1);
  piece(body, -0.05, 0.16, -0.322, 0.05, 0.03, 0.01, gold, 1);
  piece(body, 0, 0.08, 0.51, 0.28, 0.46, 0.05, 0x344962, 1);
  for (let i = 0; i < 4; i++)
    piece(
      body,
      0,
      0.19 - i * 0.075,
      0.542,
      0.21,
      0.029,
      0.03,
      i === 0 ? gold : ink,
      1,
    );
  limb(0, -0.37, 0, 0.63, 0.39, 0.48, ink, 0, v(0, -0.25, 0));
  piece(body, 0, 0.05, 0.32, 0.6, 0.85, 0.36, ink, 1);
  for (const s of [-1, 1]) {
    piece(body, s * 0.23, 0.11, -0.205, 0.09, 0.61, 0.09, ink, 1).rotation.z =
      -s * 0.18;
    piece(body, s * 0.23, 0.12, -0.26, 0.105, 0.095, 0.036, gold, 1);
    piece(body, s * 0.28, -0.35, 0.42, 0.32, 0.06, 0.32, 0xff9632, 2);
    piece(body, s * 0.28, 0.36, 0.42, 0.26, 0.11, 0.26, red, 2);
    piece(helmet, s * 0.414, 0, 0, 0.12, 0.32, 0.32, gold);
    piece(body, s * 0.28, 0.08, 0.42, 0.3, 0.85, 0.3, ivory);
    piece(body, s * 0.28, -0.27, 0.42, 0.29, 0.19, 0.29, ink, 2);
    piece(body, s * 0.28, 0.1, 0.42, 0.31, 0.14, 0.31, red, 2);
    const f = piece(body, s * 0.28, -0.72, 0.42, 0.19, 0.89, 0.19, gold);
    f.material = new T.MeshBasicMaterial({ color: 0xffe684 });
    flames.push(f);
    const arm = limb(
      0.54 * s,
      0.17,
      0,
      0.33,
      0.62,
      0.34,
      ivory,
      0,
      v(0.38 * s, 0.42, 0),
    );
    arm.rotation.z = s * 0.48;
    piece(arm, 0, 0.08, 0, 0.335, 0.12, 0.345, red, 2);
    piece(arm, 0, -0.18, 0, 0.287, 0.09, 0.294, ink, 2);
    const hand = limb(
      0.74 * s,
      -0.32,
      0.08,
      0.3,
      0.59,
      0.32,
      red,
      parts.length - 1,
      v(0.68 * s, -0.08, 0),
      true,
    );
    piece(hand, 0, -0.08, 0, 0.31, 0.07, 0.32, gold, 2);
    piece(hand, 0, -0.2, 0, 0.32, 0.32, 0.34, ink);
    limb(0.2 * s, -0.77, 0, 0.37, 0.61, 0.41, red, 2, v(0.19 * s, -0.49, 0));
    const boot = limb(
      0.22 * s,
      -1.23,
      0.16,
      0.35,
      0.64,
      0.4,
      ivory,
      parts.length - 1,
      v(0.2 * s, -1.02, 0),
      true,
    );
    boot.rotation.x = -0.5;
    piece(boot, 0, -0.25, -0.06, 0.39, 0.32, 0.57, ink);
  }
  const cloth = new T.PlaneGeometry(3.2, 4.6, 20, 36);
  cloth.rotateX(-Math.PI / 2);
  const tex = document.createElement("canvas");
  tex.width = 512;
  tex.height = 768;
  const ctx = tex.getContext("2d");
  for (const [b, c] of [
    [0, "#ffb835"],
    [8, "#261e51"],
    [26, "#bc2943"],
    [50, "#ffc64b"],
    [58, "#6f163e"],
  ]) {
    ctx.fillStyle = c;
    ctx.fillRect(b, b, 512 - 2 * b, 768 - 2 * b);
  }
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.translate(256, 165 + i * 218);
    ctx.rotate(0.7854);
    for (const [r, c] of [
      [80, "#ffd766"],
      [70, "#192a52"],
      [48, "#19b3b0"],
      [31, "#ffca4e"],
      [20, "#b42534"],
    ]) {
      ctx.fillStyle = c;
      ctx.fillRect(-r, -r, r * 2, r * 2);
    }
    ctx.restore();
  }
  const map = new T.CanvasTexture(tex);
  map.colorSpace = T.SRGBColorSpace;
  rug.add(
    new T.Mesh(cloth, new T.MeshBasicMaterial({ map, side: T.DoubleSide })),
  );
  for (let i = -12; i <= 12; i++)
    piece(rug, i * 0.13, 0, 2.38, 0.05, 0.05, 0.28, gold);
  for (const x of [-0.35, 0.35])
    for (const z of [-0.56, 0.56])
      piece(sheep, x, -0.48, z, 0.21, 0.76, 0.22, ink);
  piece(sheep, 0, 0.15, 0, 1.52, 1.37, 2, ivory);
  for (let i = 0; i < 80; i++) {
    const a = i * 2.4,
      b = Math.acos(1 - i / 40);
    piece(
      sheep,
      0.68 * Math.cos(a) * Math.sin(b),
      0.17 + 0.59 * Math.sin(a) * Math.sin(b),
      0.87 * Math.cos(b),
      0.46,
      0.46,
      0.46,
      ivory,
    );
  }
  piece(sheep, 0, 0.51, -1, 0.86, 0.96, 0.78, ink);
  piece(sheep, 0, 0.18, 1, 0.43, 0.45, 0.5, ivory);
  for (const s of [-1, 1]) {
    piece(sheep, s * 0.52, 0.7, -1, 0.57, 0.23, 0.27, ink);
    piece(sheep, s * 0.19, 0.56, -1.34, 0.14, 0.19, 0.13, ivory);
    piece(sheep, s * 0.19, 0.56, -1.4, 0.08, 0.1, 0.06, ink);
  }
  piece(sheep, 0, 0.15, -0.82, 1.27, 1.25, 0.25, red);
  let world,
    clock = 0;
  function reset() {
    if (world) world.free();
    world = null;
    clock = 0;
    for (const p of parts) {
      man.add(p.group);
      p.group.position.copy(p.rest);
      p.group.quaternion.copy(p.q);
    }
  }
  for (const p of parts) p.q = p.group.quaternion.clone();
  function crash(floor, velocity) {
    world = new R.World(v(0, -15, 0));
    world.timestep = 1 / 60;
    world.createCollider(
      R.ColliderDesc.cuboid(100, 1, 100).setTranslation(
        root.position.x,
        floor - 1,
        root.position.z,
      ),
    );
    for (const p of parts) {
      scene.attach(p.group);
      const { position: a, quaternion: q } = p.group;
      p.rb = world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(a.x, a.y, a.z)
          .setRotation(q)
          .setLinvel(velocity.x, 3, velocity.z)
          .setAngvel(v(4, 1, 2)),
      );
      world.createCollider(
        R.ColliderDesc.cuboid(
          p.w * 0.41,
          p.h * 0.42,
          p.d * 0.41,
        ).setRestitution(0.22),
        p.rb,
      );
      if (p.parent < 0) continue;
      const parent = parts[p.parent],
        joint = man.localToWorld(p.anchor.clone());
      const anchors = [parent, p].map((b) =>
        b.group.worldToLocal(joint.clone()),
      );
      const j = world.createImpulseJoint(
        p.hinge
          ? R.JointData.revolute(...anchors, v(1, 0, 0))
          : R.JointData.spherical(...anchors),
        parent.rb,
        p.rb,
        true,
      );
      j.setContactsEnabled(false);
      if (p.hinge) j.setLimits(-1.55, 1.55);
    }
  }
  function update(t, dt, boost) {
    for (const f of flames) {
      f.visible = !world;
      f.scale.y = (boost ? 1.7 : 0.72) + 0.16 * Math.sin(40 * t);
      f.position.y = -0.34 - f.scale.y * 0.44;
    }
    const a = cloth.attributes.position;
    if (rug.visible) {
      for (let i = 0; i < a.count; i++)
        a.setY(
          i,
          0.14 * Math.sin(a.getZ(i) * 2 - t * 7) + 0.09 * a.getX(i) ** 2,
        );
      a.needsUpdate = true;
    }
    if (world) {
      clock += dt;
      while (clock >= 1 / 60) {
        world.step();
        clock -= 1 / 60;
      }
      for (const p of parts) {
        p.group.position.copy(p.rb.translation());
        p.group.quaternion.copy(p.rb.rotation());
      }
    }
  }
  return { root, models, crash, reset, update, torso: body };
}
