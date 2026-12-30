import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const {
  instance: { exports: c },
} = await WebAssembly.instantiate(
  Buffer.from(readFileSync("public/core.b64", "utf8"), "base64"),
  { env: { draw() {} } },
);
c.harbor();
for (let i = 0; i < 12; i++) {
  if (i > 1) c.recover();
  for (let n = 0; n < 460 && c.core_next_ring() === i; n++)
    c.core_step(1 / 120, 0, 0, 0);
  assert.equal(c.core_next_ring(), i + 1);
}
assert.equal(c.core_finished(), 1);
c.restart(1);
assert.equal(c.core_score(), 0);
let ev = 0;
for (let n = 0; n < 1200; n++) ev |= c.core_step(1 / 120, 0, -1, 0);
assert.ok(ev & 4);
console.log("12 gates, finish, restart, collision OK");
const route = [];
const sim = (
  await WebAssembly.instantiate(
    Buffer.from(readFileSync("public/core.b64", "utf8"), "base64"),
    {
      env: {
        draw(k, x, y, z) {
          if (k === 5) route.push([x, y, z]);
        },
      },
    },
  )
).instance.exports;
sim.harbor();
for (let n = 0; n < 120 * 90 && !sim.core_finished(); n++) {
  const [x, y, z] = route[sim.core_next_ring()];
  const dx = x - sim.core_x(),
    dz = z - sim.core_z(),
    dy = y - sim.core_y();
  const da = sim.core_yaw() - Math.atan2(dx, dz);
  const steer = Math.atan2(Math.sin(da), Math.cos(da)) * 4;
  const pitch = Math.atan2(dy, Math.hypot(dx, dz));
  const ev = sim.core_step(1 / 120, steer, (pitch - sim.core_pitch()) * 5, 0);
  if (ev & 4) throw Error("collision before " + sim.core_next_ring());
}
assert.equal(sim.core_finished(), 1);
console.log("Direct flight", sim.core_time());
