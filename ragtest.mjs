import * as T from "three";
import { actors } from "./actors.js";
import assert from "node:assert/strict";
global.document = {
  createElement() {
    return {
      getContext() {
        return {
          save() {},
          restore() {},
          translate() {},
          rotate() {},
          fillRect() {},
        };
      },
    };
  },
};
const scene = new T.Scene(),
  p = await actors(scene);
for (let i = 0; i < 5; i++) {
  p.root.position.set(1, 30, 2);
  p.root.rotation.set(0.1, 0.6, 0.4);
  p.crash(27, new T.Vector3(1, 0, 5));
  assert.equal(scene.children.length, 12);
  for (let n = 0; n < 132; n++) {
    p.update(n / 60, 1 / 60, false);
    for (const part of scene.children.slice(1))
      if (!(part.position.distanceTo(p.torso.position) < 2.6)) {
        console.log(i, n, part.position, p.torso.position);
        process.exit(1);
      }
  }
  assert.ok(p.torso.position.y < 29);
  p.reset();
  assert.equal(scene.children.length, 1);
}
console.log("5 ragdoll impacts and resets OK");
