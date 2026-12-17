// Three articulated rigs share primitives. The portrait is projected onto the
// front hemisphere, not reconstructed as a biometric scan. +Z faces the camera.
import * as T from "three";
import type { Footballer, PhotoSource } from "./model";

export function start(
  canvas: HTMLCanvasElement,
  players: Footballer[],
  walk: boolean,
  resolve: PhotoSource | undefined,
  finished: () => void,
  onLoss: () => void,
  closeUp = false,
  back = false,
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(
    Math.min(2, Math.max(1.5, window.devicePixelRatio || 1)),
  );
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-3, 3, 1.4, -1.4, 0.1, 30);
  const aim = closeUp ? 2.05 : 1.27;
  camera.position.set(0, aim + 0.075, 9);
  camera.lookAt(0, aim, 0);
  scene.add(new T.HemisphereLight(0xfff7e9, 0x687b97, 1.36));
  for (const [x, y, z, power, color] of [
    [-3, 5, 4, 2.05, 0xffebdc],
    [4, 3, -3, 4.7, 0xc3ebff],
    [-4, 2, -4, 3.4, 0xb9ddff],
  ]) {
    const lamp = new T.DirectionalLight(color, power);
    lamp.position.set(x, y, z);
    scene.add(lamp);
  }
  // Cross sections run from bottom to top: height, half-width, depth and
  // optional forward offset. The UV seam sits behind the player.
  const shapes = new Map<string, T.BufferGeometry>();
  type Ring = [number, number, number, number?];
  function contour(id: string, rings: Ring[], fabric = false) {
    if (shapes.has(id)) return shapes.get(id)!;
    const geo = new T.BufferGeometry(),
      points: number[] = [],
      coords: number[] = [],
      indices: number[] = [];
    const segments = fabric ? 64 : 36;
    for (let r = 0; r < rings.length; r++) {
      const [y, w, d, z = 0] = rings[r];
      const v = (y - rings[0][0]) / (rings[rings.length - 1][0] - rings[0][0]);
      for (let j = 0; j <= segments; j++) {
        const u = j / segments,
          a = (u - 0.5) * Math.PI * 2;
        const rumple = fabric
          ? 1 +
            (0.038 * Math.cos(a * 12 + v * 4) +
              0.02 * Math.sin(a * 19 - v * 7)) *
              (1 - v * 0.7)
          : 1;
        const x = Math.sin(a) * w * rumple;
        let depth = Math.cos(a) * d * rumple + z;
        if (id === "head" && Math.cos(a) > 0) {
          const bump = (xx: number, yy: number, rx: number, ry: number) =>
            Math.exp(-(((x - xx) / rx) ** 2 + ((y - yy) / ry) ** 2));
          depth +=
            0.034 * bump(0, -0.027, 0.025, 0.04) +
            0.012 * bump(0, 0.012, 0.017, 0.06) -
            0.009 * bump(Math.abs(x), 0.015, 0.055, 0.023) +
            0.01 * bump(0, -0.078, 0.057, 0.018);
        }
        // Sweep the fringe away from the forehead and taper it at the temples.
        const fringe =
          id === "hair"
            ? (1 - v) ** 1.4 *
              (0.038 * Math.cos(a) +
                0.008 * Math.sin(5 * a) +
                0.004 * Math.sin(17 * a))
            : 0;
        points.push(x, y + fringe, depth);
        coords.push(u, v);
        if (r && j) {
          const k = r * (segments + 1) + j;
          indices.push(
            k - segments - 2,
            k - segments - 1,
            k,
            k - segments - 2,
            k,
            k - 1,
          );
        }
      }
    }
    geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(coords, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    shapes.set(id, geo);
    return geo;
  }
  const ball = new T.SphereGeometry(1, 24, 16);
  const headShape = contour("head", [
    [-0.168, 0.003, 0.004, 0.069],
    [-0.156, 0.052, 0.058, 0.054],
    [-0.132, 0.084, 0.093, 0.032],
    [-0.097, 0.104, 0.116, 0.016],
    [-0.074, 0.109, 0.127, 0.01],
    [-0.046, 0.115, 0.14, 0.003],
    [-0.031, 0.121, 0.145],
    [-0.012, 0.128, 0.144],
    [0.012, 0.129, 0.143],
    [0.035, 0.126, 0.15],
    [0.061, 0.126, 0.153],
    [0.101, 0.124, 0.143],
    [0.142, 0.106, 0.119],
    [0.165, 0.068, 0.073],
    [0.171, 0.003, 0.003],
  ]);
  // A second skin follows the same nose, cheek and jaw geometry. Only the
  // forward surface receives the portrait; its perimeter fades into the head.
  const face = headShape.clone(),
    pos = face.getAttribute("position"),
    uv = face.getAttribute("uv");
  // Clip the overlay before replacing the original cylindrical UVs.
  const indices = face.getIndex()!;
  const front: number[] = [];
  for (let i = 0; i < indices.count; i += 3) {
    const triangle = [
      indices.getX(i),
      indices.getX(i + 1),
      indices.getX(i + 2),
    ];
    if (triangle.every((j) => Math.abs(uv.getX(j) - 0.5) <= 0.25))
      front.push(...triangle);
  }
  face.setIndex(front);
  for (let j = 0; j < pos.count; j++) {
    uv.setXY(j, 0.5 + pos.getX(j) * 3.14, 0.47 + pos.getY(j) * 2.94);
  }
  const shirt = contour(
    "shirt",
    [
      [0.002, 0.209, 0.134],
      [0.019, 0.216, 0.146],
      [0.047, 0.208, 0.143],
      [0.1, 0.197, 0.135],
      [0.125, 0.205, 0.14],
      [0.17, 0.194, 0.128],
      [0.245, 0.193, 0.129],
      [0.296, 0.203, 0.137],
      [0.323, 0.21, 0.14],
      [0.39, 0.224, 0.138],
      [0.46, 0.237, 0.145],
      [0.54, 0.253, 0.159],
      [0.6, 0.269, 0.161],
      [0.655, 0.283, 0.14],
      [0.688, 0.259, 0.122],
      [0.72, 0.166, 0.104],
      [0.747, 0.095, 0.088],
    ],
    true,
  );
  const hair = contour(
    "hair",
    [
      [0.071, 0.125, 0.122, -0.023],
      [0.095, 0.133, 0.156, -0.004],
      [0.14, 0.121, 0.155],
      [0.173, 0.094, 0.105],
      [0.193, 0.044, 0.052],
      [0.197, 0.002, 0.002],
    ],
    true,
  );
  const sleeve = contour(
    "sleeve",
    [
      [-0.247, 0.095, 0.095],
      [-0.228, 0.098, 0.097],
      [-0.15, 0.102, 0.105],
      [-0.068, 0.111, 0.125],
      [0.003, 0.105, 0.108],
      [0.055, 0.076, 0.084],
      [0.073, 0.01, 0.013],
    ],
    true,
  );
  const arms = contour("arm", [
    [-0.45, 0.06, 0.058],
    [-0.402, 0.062, 0.063],
    [-0.338, 0.078, 0.087],
    [-0.28, 0.082, 0.089],
    [-0.19, 0.081, 0.083],
  ]);
  const forearm = contour("forearm", [
    [-0.379, 0.043, 0.045],
    [-0.31, 0.045, 0.048],
    [-0.24, 0.052, 0.058],
    [-0.148, 0.067, 0.077],
    [-0.075, 0.072, 0.073],
    [0.008, 0.06, 0.061],
    [0.05, 0.035, 0.036],
  ]);
  const shorts = contour(
    "shorts",
    [
      [-0.435, 0.139, 0.145],
      [-0.414, 0.141, 0.148],
      [-0.315, 0.135, 0.15],
      [-0.23, 0.14, 0.156],
      [-0.13, 0.147, 0.16],
      [-0.024, 0.132, 0.145],
      [0.06, 0.101, 0.11],
    ],
    true,
  );
  const thigh = contour("thigh", [
    [-0.677, 0.077, 0.077],
    [-0.61, 0.081, 0.094, 0.01],
    [-0.54, 0.091, 0.104],
    [-0.46, 0.106, 0.119],
    [-0.337, 0.123, 0.132],
  ]);
  const calf = contour("calf", [
    [-0.574, 0.051, 0.058],
    [-0.475, 0.048, 0.055],
    [-0.33, 0.064, 0.076, -0.012],
    [-0.231, 0.082, 0.095, -0.014],
    [-0.158, 0.087, 0.098, -0.015],
    [-0.107, 0.081, 0.085, -0.006],
  ]);
  const boot = contour("boot", [
    [-0.654, 0.073, 0.19, 0.083],
    [-0.632, 0.075, 0.195, 0.085],
    [-0.603, 0.076, 0.184, 0.084],
    [-0.579, 0.071, 0.162, 0.068],
    [-0.554, 0.062, 0.118, 0.033],
    [-0.52, 0.058, 0.081, 0.003],
    [-0.509, 0.054, 0.072],
  ]);
  const materials = new Map<string, T.Material>(),
    textures: T.Texture[] = [];
  const paint = (colour: string) => {
    if (!materials.has(colour))
      materials.set(
        colour,
        new T.MeshStandardMaterial({ color: colour, roughness: 0.79 }),
      );
    return materials.get(colour)!;
  };
  function part(
    parent: T.Object3D,
    geometry: T.BufferGeometry,
    color: string | T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const mesh = new T.Mesh(
      geometry,
      typeof color === "string" ? paint(color) : color,
    );
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    parent.add(mesh);
    return mesh;
  }
  function pivot(parent: T.Object3D, x: number, y: number, z = 0) {
    const g = new T.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }
  let disposed = false,
    frame = 0,
    span = 0,
    t0 = 0,
    settled = false;
  const media = matchMedia("(prefers-reduced-motion: reduce)");
  function surface(w: number, h: number) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c.getContext("2d")!;
  }
  function texture(ctx: CanvasRenderingContext2D) {
    const tex = new T.CanvasTexture(ctx.canvas);
    tex.colorSpace = T.SRGBColorSpace;
    textures.push(tex);
    return tex;
  }
  const shade = surface(128, 128),
    fade = shade.createRadialGradient(64, 64, 0, 64, 64, 64);
  fade.addColorStop(0, "#000e");
  fade.addColorStop(0.43, "#0008");
  fade.addColorStop(1, "#0000");
  shade.fillStyle = fade;
  shade.fillRect(0, 0, 128, 128);
  const plane = new T.PlaneGeometry(1, 1);
  const shadow = new T.MeshBasicMaterial({
    map: texture(shade),
    transparent: true,
    depthWrite: false,
  });
  materials.set("shadow", shadow);
  // The torso UV seam is at the spine. Paint the back across both atlas edges.
  const source = new Image();
  if (players.some((p) => p.team === "IBA UNITED"))
    source.src = "/iba-season-kit.jpeg";
  function seasonFabric(
    p: Footballer,
    panel: "shirt" | "arm" | "left" | "right",
  ) {
    const ctx = surface(1024, 512);
    ctx.fillStyle = panel === "arm" ? "#481622" : "#171418";
    ctx.fillRect(0, 0, 1024, 512);
    const map = texture(ctx);
    const mat = new T.MeshStandardMaterial({ map, roughness: 0.85 });
    materials.set("season" + materials.size, mat);
    source
      .decode()
      .then(() => {
        if (disposed) return;
        if (panel === "shirt") {
          // Sample narrower rows at the waist so no background or sleeves wrap around.
          for (let y = 0; y < 512; y++) {
            const v = y / 512,
              w =
                v < 0.18
                  ? 155 + v * 300
                  : v < 0.45
                    ? 209 - (v - 0.18) * 135
                    : 172 + Math.abs(v - 0.62) * 48;
            ctx.drawImage(
              source,
              412 - w,
              165 + v * 599,
              2 * w,
              1.5,
              346,
              y,
              332,
              1,
            );
          }
          for (const x of [0, 1024]) {
            ctx.drawImage(source, 1035, 558, 302, 199, x - 256, 0, 512, 512);
            ctx.fillStyle = "#17131880";
            ctx.fillRect(x - 256, 0, 512, 512);
            ctx.textAlign = "center";
            ctx.fillStyle = "#eed6a1";
            ctx.font = "bold 17px Arial";
            ctx.fillText("IBA UNITED", x, 54);
            ctx.fillStyle = "#fff";
            ctx.font = "900 43px Arial";
            ctx.fillText(p.name.toUpperCase(), x, 122, 233);
            ctx.font = "900 239px Arial";
            ctx.fillText(String(p.number ?? ""), x, 339, 195);
          }
        } else if (panel === "arm") {
          ctx.drawImage(source, 151, 217, 62, 155, 0, 0, 1024, 512);
          ctx.fillStyle = "#100f12";
          ctx.fillRect(0, 446, 1024, 66);
          ctx.fillStyle = "#ebd2a3";
          ctx.fillRect(0, 464, 1024, 10);
        } else {
          const left = panel === "left";
          ctx.drawImage(
            source,
            left ? 228 : 432,
            791,
            165,
            241,
            256,
            0,
            512,
            512,
          );
          const x = left ? 254 : 770;
          ctx.fillStyle = "#471721";
          ctx.fillRect(x - 50, 0, 100, 512);
          ctx.fillStyle = "#ebd2a3";
          ctx.fillRect(x + (left ? 46 : -50), 0, 5, 512);
        }
        map.needsUpdate = true;
        canvas.dataset.kit = "season";
        renderer.render(scene, camera);
      })
      .catch(() => {
        /* Keep a plain dark kit when the asset is unavailable. */
      });
    return mat;
  }
  const panels = new Map<string, T.Material>();
  function sharedPanel(p: Footballer, panel: "arm" | "left" | "right") {
    if (!panels.has(panel)) panels.set(panel, seasonFabric(p, panel));
    return panels.get(panel)!;
  }
  // One canvas per shirt keeps number, ribbing and panels on the fabric as it turns.
  function jersey(p: Footballer, color: string) {
    const ctx = surface(1024, 512);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 1024, 512);
    for (let x = 0; x < 1024; x += 32) {
      ctx.fillStyle = "#00000012";
      ctx.fillRect(x, 0, 15, 512);
    }
    for (let y = 0; y < 512; y += 4) {
      ctx.fillStyle = "#ffffff0a";
      ctx.fillRect(0, y, 1024, 1);
    }
    for (const side of [-1, 1]) {
      ctx.fillStyle = "#131b32";
      ctx.fillRect(512 + side * 207 - 29, 0, 58, 512);
      ctx.fillStyle = "#f7e9d4";
      ctx.fillRect(512 + side * 169, 0, 6, 512);
      ctx.beginPath();
      ctx.moveTo(512 + side * 42, 0);
      ctx.lineTo(512 + side * 180, 90);
      ctx.lineTo(512 + side * 213, 82);
      ctx.lineTo(512 + side * 73, 0);
      ctx.fill();
    }
    ctx.fillStyle = "#fcf6e7";
    ctx.textAlign = "center";
    ctx.font = "bold 22px Arial";
    ctx.fillText((p.team || "IBA UNITED").toUpperCase(), 512, 184, 212);
    ctx.font = "900 146px Arial";
    ctx.fillText(String(p.number ?? p.name.charAt(0)), 512, 340, 177);
    ctx.beginPath();
    ctx.moveTo(578, 90);
    ctx.lineTo(619, 90);
    ctx.lineTo(615, 125);
    ctx.lineTo(599, 138);
    ctx.lineTo(582, 125);
    ctx.fill();
    ctx.fillStyle = "#202034";
    ctx.font = "bold 14px Arial";
    ctx.fillText(p.team === "Harbour FC" ? "HFC" : "IBA", 599, 115);
    ctx.fillStyle = "#fff";
    ctx.fillRect(405, 108, 36, 6);
    ctx.fillRect(413, 97, 28, 6);
    const mat = new T.MeshStandardMaterial({
      map: texture(ctx),
      roughness: 0.9,
    });
    materials.set("shirt" + materials.size, mat);
    return mat;
  }
  async function portrait(p: Footballer, head: T.Group, fallback: T.Group) {
    if (!p.photo) return;
    try {
      const src = resolve ? await resolve(p.photo) : p.photo;
      if (!src || disposed) return;
      const image = new Image();
      image.crossOrigin = "anonymous";
      image.referrerPolicy = "no-referrer";
      image.src = src;
      await image.decode();
      if (disposed) return;
      const c = document.createElement("canvas");
      c.width = c.height = 384;
      const ctx = c.getContext("2d")!;
      const n = Math.min(image.naturalWidth, image.naturalHeight);
      ctx.drawImage(
        image,
        (image.naturalWidth - n) / 2,
        (image.naturalHeight - n) / 2,
        n,
        n,
        0,
        0,
        384,
        384,
      );
      ctx.globalCompositeOperation = "destination-in";
      const mask = ctx.createRadialGradient(192, 184, 124, 192, 184, 182);
      mask.addColorStop(0, "#fff");
      mask.addColorStop(1, "transparent");
      ctx.fillStyle = mask;
      ctx.fillRect(0, 0, 384, 384);
      const tex = new T.CanvasTexture(c);
      tex.colorSpace = T.SRGBColorSpace;
      textures.push(tex);
      const mat = new T.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
      });
      materials.set("photo:" + materials.size, mat);
      fallback.visible = false;
      part(head, face, mat, 0, 0, 0.001, 1.006, 1.006, 1.006);
      canvas.dataset.faces = String(Number(canvas.dataset.faces || 0) + 1);
      renderer.render(scene, camera);
    } catch {
      /* A missing, expired or CORS-blocked photo keeps the modeled face. */
    }
  }
  const rigs = players.map((p, i) => {
    const home = p.team === "IBA UNITED";
    const skin = p.skin || "#bc805f",
      kit = home ? "#161216" : p.kit || "#871f42",
      dark = home ? "#101014" : "#111b32",
      white = "#f4f3e9";
    const root = pivot(scene, 0, 0),
      body = pivot(root, 0, 1.265),
      upper = pivot(body, 0, 0);
    const seed = Array.from(p.id).reduce((n, c) => n + c.charCodeAt(0), 0);
    root.scale.set(1 + ((seed % 5) - 2) * 0.023, 0.99 + (seed % 4) * 0.009, 1);
    const ground = part(root, plane, shadow, 0, 0.01, -0.08, 1.04, 0.175, 1);
    ground.rotation.x = -0.58;
    part(body, ball, dark, 0, -0.052, 0, 0.235, 0.134, 0.154);
    part(
      upper,
      shirt,
      home ? seasonFabric(p, "shirt") : jersey(p, kit),
      0,
      0,
      0,
      1,
      1,
      1,
    );
    part(upper, ball, skin, 0, 0.773, 0.005, 0.092, 0.163, 0.091);
    part(
      upper,
      ball,
      home ? "#eacda0" : white,
      0,
      0.728,
      0.005,
      0.133,
      0.026,
      0.117,
    );
    part(upper, ball, kit, 0, 0.738, 0.005, 0.12, 0.022, 0.107);
    const head = pivot(upper, 0, 0.961, 0.035);
    part(head, headShape, skin, 0, 0, 0, 1, 1, 1);
    const haircut = part(
      head,
      hair,
      "#211b1b",
      0,
      -0.008,
      0,
      1,
      1 + (seed % 4) * 0.085,
      1,
    );
    part(head, ball, "#211b1b", 0, 0.048, -0.067, 0.127, 0.139, 0.113);
    haircut.rotation.z = ((seed % 3) - 1) * 0.09;
    const features = pivot(head, 0, 0);
    part(features, ball, "#7e4139", 0, -0.079, 0.147, 0.035, 0.005, 0.005);
    const limbs = [-1, 1].map((side) => {
      part(head, ball, skin, side * 0.126, -0.007, -0.005, 0.022, 0.045, 0.026);
      part(
        features,
        ball,
        "#efe1d2",
        side * 0.049,
        0.012,
        0.129,
        0.025,
        0.009,
        0.007,
      );
      part(
        features,
        ball,
        "#231915",
        side * 0.049,
        0.012,
        0.136,
        0.009,
        0.009,
        0.004,
      );
      part(
        features,
        ball,
        "#312122",
        side * 0.051,
        0.039,
        0.141,
        0.035,
        0.006,
        0.009,
      ).rotation.z = -side * 0.14;
      const arm = pivot(upper, side * 0.262, 0.609);
      part(arm, sleeve, home ? sharedPanel(p, "arm") : kit, 0, 0, 0, 1, 1, 1);
      if (!home) part(arm, sleeve, white, 0, -0.221, 0, 1.02, 0.066, 1.02);
      part(arm, arms, skin, 0, 0, 0, 1, 1, 1);
      const elbow = pivot(arm, 0, -0.436);
      part(elbow, forearm, skin, 0, 0, 0, 1, 1, 1);
      part(elbow, ball, skin, 0, -0.418, 0, 0.046, 0.09, 0.065);
      for (let finger = 0; finger < 4; finger++)
        part(
          elbow,
          ball,
          skin,
          -side * 0.009,
          -0.49 + 0.006 * Math.abs(finger - 1),
          -0.039 + finger * 0.026,
          0.021,
          0.055,
          0.015,
        );
      part(
        elbow,
        ball,
        skin,
        -side * 0.03,
        -0.436,
        0.057,
        0.021,
        0.061,
        0.022,
      ).rotation.x = -0.52;
      const hip = pivot(body, side * 0.114, 0.014);
      part(
        hip,
        shorts,
        home ? sharedPanel(p, side < 0 ? "left" : "right") : dark,
        0,
        0,
        0,
        1,
        1,
        1,
      );
      if (!home) part(hip, shorts, kit, 0, -0.395, 0, 1.014, 0.06, 1.015);
      part(hip, thigh, skin, 0, 0, 0, 1, 1, 1);
      const knee = pivot(hip, 0, -0.606);
      part(knee, ball, skin, 0, -0.044, 0, 0.079, 0.146, 0.092);
      part(knee, calf, home ? dark : white, 0, 0, 0, 1, 1, 1);
      part(
        knee,
        calf,
        home ? "#eacda0" : kit,
        0,
        -0.096,
        0,
        1.022,
        0.069,
        1.022,
      );
      part(knee, calf, dark, 0, -0.145, 0, 1.025, 0.023, 1.025);
      const foot = pivot(knee, 0, 0);
      part(foot, boot, "#121725", 0, 0, 0, 1, 1, 1);
      part(
        foot,
        ball,
        seed % 2 ? "#b4e456" : "#f49751",
        0,
        -0.648,
        0.089,
        0.075,
        0.018,
        0.195,
      );
      for (let lace = 0; lace < 4; lace++)
        part(
          foot,
          ball,
          white,
          0,
          -0.538 - lace * 0.013,
          0.094 + lace * 0.026,
          0.047,
          0.006,
          0.008,
        );
      const contact = part(
        root,
        plane,
        shadow,
        side * 0.188,
        0.02,
        0.03,
        0.42,
        0.08,
        1,
      );
      contact.rotation.x = -0.3;
      return { side, arm, elbow, hip, knee, foot };
    });
    void portrait(p, head, features);
    return { root, body, upper, limbs, head, index: i };
  });
  let angle = 0;
  // March from left to right, filling the farthest spot first. Each foot swings
  // opposite the corresponding arm. Bend the trailing knee only on recovery.
  function pose(elapsed: number) {
    let complete = true;
    for (const { root, body, upper, limbs, head, index: i } of rigs) {
      const t =
        media.matches || !walk
          ? 1
          : T.MathUtils.clamp((elapsed - i * 0.63) / 1.75, 0, 1);
      if (t < 1) complete = false;
      const target = span * ((players.length - i - 0.5) / players.length - 0.5);
      const start = -span / 2 - 0.72;
      const u =
        t < 0.8 ? t / 0.9 : (0.8 + (t - 0.8) * (1 - (t - 0.8) / 0.4)) / 0.9;
      const amplitude = 1 - T.MathUtils.smoothstep(t, 0.79, 1);
      const phase = (target - start) * u * 5.6;
      root.position.x = T.MathUtils.lerp(start, target, u);
      root.rotation.y =
        angle +
        (back ? Math.PI : 0) +
        amplitude * 1.29 -
        (1 - amplitude) * target * 0.044;
      body.position.y =
        1.265 + amplitude * (0.045 * Math.abs(Math.sin(phase)) - 0.045);
      upper.rotation.y = 0.09 * Math.cos(phase) * amplitude;
      head.rotation.y =
        -0.25 * amplitude - 0.085 * Math.sign(target) * (1 - amplitude);
      head.rotation.z = (i - 1) * 0.032 * (1 - amplitude);
      for (const { side, arm, elbow, hip, knee, foot } of limbs) {
        const swing = side * Math.sin(phase) * amplitude;
        hip.rotation.x = 0.5 * swing - 0.075 * amplitude;
        hip.rotation.z = side * (0.069 - amplitude * 0.046);
        foot.rotation.y = side * 0.14 * (1 - amplitude);
        foot.rotation.x = -hip.rotation.x * 0.25;

        knee.rotation.x =
          0.76 * Math.max(0, side * Math.cos(phase)) * amplitude;
        arm.rotation.x = -0.44 * swing + side * 0.055 * (1 - amplitude);
        arm.rotation.z = side * (0.115 + 0.015 * amplitude);
        elbow.rotation.x = -0.21 - 0.22 * amplitude;
      }
    }
    renderer.render(scene, camera);
    if (complete && !settled) {
      settled = true;
      canvas.dataset.phase = "ready";
      finished();
    }
    return complete;
  }
  function tick(time: number) {
    if (disposed) return;
    if (!t0) t0 = time;
    if (!pose((time - t0) / 1000)) frame = requestAnimationFrame(tick);
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    const height = closeUp
      ? Math.max(1.012, (players.length * 0.91 * h) / w)
      : Math.max(2.76, (players.length * 1.05 * h) / w);
    span = (height * w) / h;
    camera.left = -span / 2;
    camera.right = span / 2;
    camera.top = height / 2;
    camera.bottom = -height / 2;
    camera.updateProjectionMatrix();
    pose(settled ? 100 : 0);
  }
  function lost(e: Event) {
    e.preventDefault();
    onLoss();
  }
  canvas.dataset.phase = "entering";
  canvas.dataset.faces = "0";
  canvas.addEventListener("webglcontextlost", lost);
  const observer = new ResizeObserver(resize);
  // A range input supports touch and keyboard without remounting WebGL.
  const dial = canvas
    .closest(".mr-stage")
    ?.querySelector<HTMLInputElement>(".turntable input");
  function rotate() {
    angle = (Number(dial?.value || 0) * Math.PI) / 180;
    if (settled) pose(100);
  }
  rotate();
  dial?.addEventListener("input", rotate);
  observer.observe(canvas);
  resize();
  if (!settled) frame = requestAnimationFrame(tick);
  return () => {
    disposed = true;
    cancelAnimationFrame(frame);
    dial?.removeEventListener("input", rotate);
    observer.disconnect();
    canvas.removeEventListener("webglcontextlost", lost);
    for (const item of [
      ball,
      plane,
      ...shapes.values(),
      face,
      ...materials.values(),
      ...textures,
    ])
      item.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };
}
