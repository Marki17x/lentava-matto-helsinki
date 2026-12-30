import * as T from "three";
import { piece } from "./actors";
export function harbor(scene, core, batches) {
  const sun = new T.DirectionalLight(0xffda98, 2.7);
  sun.position.set(6, 5, 3);
  scene.add(sun, new T.HemisphereLight(0xffebdc, 0x927c9c, 1.8));
  scene.fog = new T.FogExp2(0xffc7a8, 0.0023);
  const vertexShader =
    "varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}";
  const sky = new T.Mesh(
    new T.SphereGeometry(2900, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      vertexShader,
      fragmentShader: `
varying vec3 p;
void main(){
vec3 d=normalize(p-cameraPosition);
float a=distance(d,normalize(vec3(.48,.16,-1.)));
vec3 c=mix(vec3(1.,.79,.65),vec3(.99,.53,.42),smoothstep(.0,.18,d.y));
c=mix(c,vec3(.17,.37,.64),smoothstep(.13,.57,d.y));
c+=vec3(.42,.34,.12)*exp(-a*6.)+vec3(.35,.68,.6)*(1.-smoothstep(.061,.064,a));
gl_FragColor=vec4(c,1.);}`,
    }),
  );
  scene.add(sky);
  const time = { value: 0 };
  const sea = new T.Mesh(
    new T.PlaneGeometry(4600, 4600),
    new T.ShaderMaterial({
      uniforms: { time },
      vertexShader,
      fragmentShader: `
varying vec3 p;uniform float time;
void main(){
vec3 dir=normalize(p-cameraPosition);
float u=p.x*.51+sin(p.z*1.1+time);
float v=p.z*3.+sin(u+time)+sin(p.x*.2-time);
float wave=sin(v)*.5+sin(v*1.8+u)*.3+sin(v*.45+time)*.2;
float glint=max(0.,1.-abs(dir.x-.43+wave*.21)*5.)*max(0.,-dir.z);
vec3 c=mix(vec3(.055,.32,.45),vec3(.32,.68,.71),.35+wave*.24);
c+=vec3(1.,.65,.3)*(glint*.56+smoothstep(.64,.8,wave)*(.24+glint));
gl_FragColor=vec4(mix(c,vec3(1.,.79,.67),smoothstep(180.,850.,length(cameraPosition-p))),1.);}`,
    }),
  );
  sea.rotation.x = -Math.PI / 2;
  scene.add(sea);
  const tex = document.createElement("canvas");
  tex.width = 256;
  tex.height = 128;
  const ctx = tex.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, 256, 128);
  for (let x = 10; x < 250; x += 24)
    for (let y = 8; y < 125; y += 30) {
      ctx.fillStyle = "#a49381";
      ctx.fillRect(x - 2, y - 2, 15, 23);
      ctx.fillStyle = (x * y) % 7 === 0 ? "#ffe797" : "#475372";
      ctx.fillRect(x, y, 11, 19);
      ctx.fillStyle = "#fff";
      ctx.fillRect(x + 5, y, 1, 19);
      ctx.fillRect(x, y + 5, 11, 1);
      ctx.fillRect(x - 3, y + 19, 17, 2);
    }
  const map = new T.CanvasTexture(tex);
  map.colorSpace = T.SRGBColorSpace;
  const geo = [
    new T.BoxGeometry(),
    new T.IcosahedronGeometry(0.5, 1),
    new T.CylinderGeometry(0.5, 0.5, 1, 16),
    new T.CylinderGeometry(0.14, 0.707, 1, 4).rotateY(Math.PI / 4),
    new T.BoxGeometry(),
  ];
  const a = new T.Object3D();
  for (let k = 0; k < 5; k++) {
    const list = batches[k],
      mesh = new T.InstancedMesh(
        geo[k],
        new T.MeshLambertMaterial({
          map: k === 4 ? map : null,
          flatShading: true,
        }),
        list.length,
      );
    list.forEach(([x, y, z, w, h, d, c], i) => {
      a.position.set(x, y, z);
      a.scale.set(w, h, d);
      a.updateMatrix();
      mesh.setMatrixAt(i, a.matrix);
      mesh.setColorAt(i, new T.Color(c));
    });
    scene.add(mesh);
  }
  const wheel = new T.Group();
  scene.add(wheel);
  wheel.position.set(148, 39, 154);
  for (const r of [28, 30])
    wheel.add(
      new T.Mesh(
        new T.TorusGeometry(r, 0.55, 6, 80),
        new T.MeshBasicMaterial({ color: 0xfff3cf }),
      ),
    );
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12;
    piece(wheel, 0, 0, 0, 0.2, 58, 0.2, 0xfff3cf, 1).rotation.z = a;
    piece(wheel, 30 * Math.sin(a), 30 * Math.cos(a), 0, 4, 4, 5, 0x216281, 1);
  }
  for (const s of [-1, 1])
    piece(scene, 148 + 7 * s, 20, 154, 2, 41, 3, 0xffffff, 1).rotation.z =
      s * 0.36;
  const rings = batches[5].map(([x, y, z], i) => {
    const ring = new T.Group(),
      prev = batches[5][i - 1] || [0, 36, 360];
    ring.position.set(x, y, z);
    ring.lookAt(...prev.slice(0, 3));
    for (const [r, w, c] of [
      [19, 1, 0xff9a17],
      [18, 0.35, 0xfff6b2],
      [21, 0.16, 0xffe691],
    ])
      ring.add(
        new T.Mesh(
          new T.TorusGeometry(r, w, 8, 72),
          new T.MeshBasicMaterial({ color: c }),
        ),
      );
    scene.add(ring);
    return ring;
  });
  const gems = batches[6].map(([x, y, z]) => {
    const m = new T.Mesh(
      new T.OctahedronGeometry(2),
      new T.MeshBasicMaterial({ color: 0x63ffe9 }),
    );
    m.scale.y = 1.6;
    m.position.set(x, y, z);
    scene.add(m);
    return m;
  });
  return {
    rings,
    update(t, mode) {
      time.value = t;
      wheel.rotation.z = t * 0.067;
      const n = core.core_next_ring();
      rings.forEach((m, i) => (m.visible = mode === 0 && i === n));
      gems.forEach((m, i) => {
        m.visible = !core.core_gem_taken(i);
        m.rotation.y = t * 2;
      });
    },
  };
}
