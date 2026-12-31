import * as T from "three";
import { worldAt, type Season } from "./gardenWorld";

// Group a garden's repeated shapes by material and geometry to keep draw calls low.
export function buildGarden(
  scene: T.Scene,
  season: Season,
  xp: number,
  high: boolean,
  night: boolean,
  wind: { value: number },
) {
  const shapes = {
    rock: new T.IcosahedronGeometry(1, 0),
    ball: new T.SphereGeometry(1, 12, 8),
    twig: new T.CylinderGeometry(0.66, 1, 1, 6),
    pine: new T.ConeGeometry(1, 1, 7),
    block: new T.BoxGeometry(),
    pot: new T.CylinderGeometry(1, 1, 1, 36),
    rim: new T.TorusGeometry(1, 0.018, 5, 48),
    dome: new T.SphereGeometry(1, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2),
  };
  const materials = {
    leaf: new T.MeshLambertMaterial({ flatShading: true }),
    lit: new T.MeshBasicMaterial(),
    pane: new T.MeshPhongMaterial({
      transparent: true,
      opacity: 0.48,
      shininess: 65,
      depthWrite: false,
    }),
  };
  const batches = new Map<
    string,
    {
      shape: keyof typeof shapes;
      mat: keyof typeof materials;
      items: [T.Matrix4, T.Color][];
    }
  >();
  const obj = new T.Object3D();
  const up = new T.Vector3(0, 1, 0);
  const V = T.Vector3,
    tau = Math.PI * 2;
  let state = 19;
  const rand = () =>
    (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  function paint(
    shape: keyof typeof shapes,
    color: string,
    mat: keyof typeof materials = "leaf",
  ) {
    const key = shape + mat;
    if (!batches.has(key)) batches.set(key, { shape, mat, items: [] });
    obj.updateMatrix();
    batches.get(key)!.items.push([obj.matrix.clone(), new T.Color(color)]);
  }
  function add(
    shape: keyof typeof shapes,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    mat: keyof typeof materials = "leaf",
    turn = 0,
  ) {
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    obj.rotation.set(shape === "rim" ? -Math.PI / 2 : 0, turn, 0);
    paint(shape, color, mat);
  }
  function bar(a: T.Vector3, b: T.Vector3, w: number, color: string) {
    const delta = b.clone().sub(a);
    obj.position.lerpVectors(a, b, 0.5);
    obj.scale.set(w, delta.length(), w);
    obj.quaternion.setFromUnitVectors(up, delta.normalize());
    paint("twig", color);
  }
  const buds = {
    Spring: ["#f386a5", "#e19cbe", "#ffe1cf", "#af588b"],
    Summer: ["#628a4f", "#93b963", "#d0d97d", "#357462"],
    Autumn: ["#cf5425", "#ff912d", "#ffc04b", "#a23333"],
    Winter: ["#8ca2bb", "#c7d8e7", "#fff9f0", "#657da2"],
  }[season];
  const snowy = season === "Winter",
    unlock = worldAt(xp);
  const grass = snowy ? "#b6ceda" : "#407560",
    iron = "#293238",
    gold = "#ad7643";
  const bulb = night ? "#ffbc57" : "#ffe0a1";
  // Layered ridges recede into exponential fog.
  for (let j = 0; j < 3; j++)
    for (let i = -45; i <= 45; i++) {
      const x = i * 1.8,
        z = -39 + j * 10 + rand() * 2;
      const h =
        1.8 + (2 - j) * 1.1 + Math.sin(x * 0.19 + j) * 1.45 + rand() * 0.85;
      add("rock", x, -0.45, z, 6, h, 6, ["#7c658a", "#536483", "#315365"][j]);
      for (let k = 0; k < 5; k++)
        add(
          "pine",
          x + rand() * 2,
          h * 0.58,
          z + 1,
          0.54,
          1.4 + rand() * 1.8,
          0.55,
          "#204756",
        );
    }
  function tree(x: number, y: number, z: number, k: number) {
    const origin = new V(x, y, z),
      heart = new V(x + k * 0.24, y + 1.8 * k, z);
    bar(origin, heart, k * 0.26, "#402f3a");
    for (let j = 0; j < 9; j++) {
      const a = j * 2.4,
        reach = (0.6 + rand() * 1.2) * k;
      const tip = heart
        .clone()
        .add(
          new V(
            Math.cos(a) * reach,
            (0.82 + rand() * 1.66) * k,
            Math.sin(a) * reach,
          ),
        );
      const joint = heart.clone().lerp(tip, 0.56);
      joint.y -= 0.37 * k;
      bar(heart, joint, 0.125 * k, "#4d3036");
      bar(joint, tip, 0.079 * k, "#5c3b44");
      for (let t = 0; t < (high ? 32 : 17); t++) {
        const size = k * (0.13 + 0.4 * rand()),
          dy = rand();
        add(
          "rock",
          tip.x + (rand() - 0.5) * 1.7 * k,
          tip.y + dy * k * 0.76,
          tip.z + (rand() - 0.5) * 1.5 * k,
          size * 1.42,
          size * 0.78,
          size,
          buds[dy < 0.2 ? 3 : Math.floor(rand() * 3)],
          "leaf",
          rand() * 6,
        );
      }
    }
  }
  // The island and terraced foundations.
  const cx = 1.35,
    cz = -1.7;
  add("ball", cx, -0.39, cz, 6.6, 0.94, 3.1, grass);
  for (let i = 0; i < 36; i++) {
    const a = (i * tau) / 36;
    add(
      "rock",
      cx + Math.cos(a) * 5.9,
      0.03,
      cz + 2.81 * Math.sin(a),
      0.41 + rand() * 0.55,
      0.19 + rand() * 0.24,
      0.48,
      "#43545a",
    );
  }
  for (let i = 0; i < 5; i++)
    add(
      "pot",
      cx,
      0.11 + 0.135 * i,
      cz,
      3.6 - i * 0.13,
      0.15,
      3.6 - i * 0.13,
      i % 2 ? "#aa8058" : "#7b5b4d",
    );
  const at = (a: number, h: number, r: number) =>
    new V(cx + r * Math.cos(a), h, cz + r * Math.sin(a));
  const radius = 2.62,
    eave = 3.23;
  add("pot", cx, 1.96, cz, radius, 2.54, radius, "#76bcc0", "pane");
  add("dome", cx, eave, cz, radius, 2.1, radius, "#96d4dd", "pane");
  for (let i = 0; i < 28; i++) {
    const a = (i * tau) / 28;
    bar(at(a, 0.69, radius), at(a, eave, radius), i % 2 ? 0.034 : 0.068, iron);
    let prev = at(a, eave, radius);
    for (let j = 1; j <= 10; j++) {
      const t = (j * Math.PI) / 20,
        p = at(a, eave + 2.1 * Math.sin(t), radius * Math.cos(t));
      bar(prev, p, 0.033, i % 2 ? iron : gold);
      prev = p;
    }
    const b = a + tau / 56;
    bar(at(a, 2.5, radius), at(b, 3.09, radius), 0.023, gold);
    bar(at(b, 3.09, radius), at(a + tau / 28, 2.5, radius), 0.023, gold);
    const lamp = at(a, 2.91, radius + 0.05);
    add("ball", lamp.x, lamp.y, lamp.z, 0.047, 0.055, 0.047, bulb, "lit");
    if (i % 2 === 0) {
      const p = at(a, 0.85, 1.74);
      add("pine", p.x, 1.3, p.z, 0.36, 1 + rand() * 1.6, 0.36, "#225950");
    }
  }
  for (const y of [0.75, 1.08, 2.49, 3.14, 3.25, 3.8, 4.7, 5.24]) {
    const r =
      y <= eave ? radius : radius * Math.sqrt(1 - ((y - eave) / 2.1) ** 2);
    add("rim", cx, y, cz, r, r, r, y === 3.25 || y === 0.75 ? iron : gold);
  }
  add("pot", cx, 5.36, cz, 0.32, 0.28, 0.32, gold);
  add("pine", cx, 5.87, cz, 0.15, 0.9, 0.15, iron);
  add("ball", cx, 6.32, cz, 0.086, 0.086, 0.086, bulb, "lit");
  add("pot", cx, 2.04, cz, 0.89, 2.73, 0.89, "#ffb357", "lit");
  add("block", cx, 1.68, cz + radius, 0.95, 1.96, 0.18, iron);
  for (const s of [-1, 1])
    add(
      "block",
      cx + s * 0.21,
      1.69,
      cz + radius + 0.11,
      0.35,
      1.72,
      0.08,
      bulb,
      "lit",
    );
  const lights: number[][] = [];
  function lamp(x: number, y: number, z: number) {
    add("pot", x, y + 0.48, z, 0.047, 1, 0.047, iron);
    add("pot", x, y + 1, z, 0.13, 0.32, 0.13, bulb, "lit");
    add("pine", x, y + 1.23, z, 0.21, 0.19, 0.21, iron);
    lights.push([x, y + 1, z]);
  }
  for (const s of [-1, 1]) {
    lamp(cx + s * 1.23, 0.62, 1);
    lamp(cx + s * 3.46, 0.29, -0.5);
    tree(cx + s * 4.42, 0.22, -1.9, 0.77);
    for (let i = 0; i < 40; i++) {
      const z = rand() * 23 - 15,
        x = s * (6 + rand() * 6 + z * 0.24);
      add("ball", x, -0.21, z, 2.1, 0.7, 2.1, grass);
      const h = 1.55 + rand() * 3.4;
      const width = 0.55 + rand() * 0.49;
      add("twig", x, h * 0.29, z, 0.085, h * 0.6, 0.085, "#413735");
      for (let layer = 0; layer < 4; layer++) {
        const bottom = h * (0.12 + layer * 0.175),
          height = h * (0.46 - layer * 0.031),
          w = width * (1 - layer * 0.16);
        add(
          "pine",
          x,
          bottom + height * 0.5,
          z,
          w,
          height,
          w,
          layer % 2 ? "#265853" : "#18474e",
        );
        if (snowy)
          add(
            "pine",
            x,
            bottom + height * 0.69,
            z,
            w * 0.79,
            height * 0.71,
            w * 0.79,
            "#c9e1ea",
          );
      }
    }
    tree(s * 6.6, 0, 8, 1.42);
    if (unlock.orchard)
      for (let j = 0; j < 3; j++) tree(s * (6 + j * 0.6), 0, j * 1.7, 0.87);
    if (unlock.lanterns)
      for (let j = 0; j < 5; j++) lamp(s * (4.2 + 0.25 * j), 0, 2 + j * 1.37);
  }
  for (let i = 0; i < 110; i++) {
    const x = (rand() - 0.5) * 19,
      z = 11.1 + rand() * 2.5 - Math.abs(x) * 0.22;
    add("rock", x, -0.16, z, 1.08, 0.44 + rand() * 0.39, 1, grass);
    for (let j = 0; j < 15; j++) {
      const X = x + rand(),
        Z = z + rand() - 0.5,
        h = 0.44 + rand() * 0.48;
      add("pine", X, h * 0.5, Z, 0.053, h, 0.053, "#398363");
      if (j % 3 === 0) add("rock", X, h, Z, 0.064, 0.059, 0.06, buds[j % 4]);
    }
  }
  if (unlock.lilies)
    for (let i = 0; i < 46; i++) {
      const x = rand() * 8 - 4,
        z = 5 + rand() * 4;
      add("pot", x, 0.017, z, 0.22, 0.025, 0.18, "#38745c");
      for (let j = -2; j <= 2; j++)
        add(
          "rock",
          x + j * 0.045,
          0.085,
          z,
          0.04,
          0.1,
          0.06,
          j % 2 ? "#ff8fb2" : "#fff2d2",
        );
    }
  for (const { shape, mat, items } of batches.values()) {
    const group = new T.InstancedMesh(
      shapes[shape],
      materials[mat],
      items.length,
    );
    items.forEach(([matrix, color], i) => {
      group.setMatrixAt(i, matrix);
      group.setColorAt(i, color);
    });
    if (mat === "leaf" && (shape === "pine" || shape === "rock")) {
      const leafy = materials.leaf.clone();
      leafy.onBeforeCompile = (shader) => {
        shader.uniforms.breeze = wind;
        shader.vertexShader =
          "uniform float breeze;\n" +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            `
          #include <begin_vertex>
          vec3 origin=instanceMatrix[3].xyz;
          float k=smoothstep(-0.45,0.4,position.y)*step(0.1,origin.y)*step(-8.,origin.z);
          transformed.x+=k*.052*sin(breeze*1.4+origin.x*.67+origin.z*.27);
        `,
          );
      };
      group.material = leafy;
      group.addEventListener("dispose", () => leafy.dispose());
    }
    group.castShadow = group.receiveShadow = high && mat === "leaf";
    scene.add(group);
  }
  // Small additive haloes around the lamps.
  const image = document.createElement("canvas");
  image.width = image.height = 64;
  const ctx = image.getContext("2d")!,
    g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "#ffc76b");
  g.addColorStop(0.24, "#ff90285e");
  g.addColorStop(1, "#ff762000");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const map = new T.CanvasTexture(image);
  const material = new T.SpriteMaterial({
    map,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  for (const [x, y, z] of lights) {
    const lamp = new T.Sprite(material);
    lamp.scale.setScalar(1.88);
    lamp.position.set(x, y, z + 0.12);
    scene.add(lamp);
  }
  return () => {
    map.dispose();
    material.dispose();
    Object.values(shapes).forEach((s) => s.dispose());
    Object.values(materials).forEach((m) => m.dispose());
  };
}
