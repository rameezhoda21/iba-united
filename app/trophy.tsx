import { useEffect, useRef, useState } from "react";
import { Trophy } from "lucide-react";

export function CupModel() {
  const ref = useRef<HTMLCanvasElement>(null),
    dial = useRef<HTMLInputElement>(null);
  const [fallback, fail] = useState(false);
  useEffect(() => {
    let stopped = false,
      dispose: (() => void) | undefined;
    import("three")
      .then((T) => {
        const canvas = ref.current,
          input = dial.current;
        if (stopped || !canvas || !input) return;
        const renderer = new T.WebGLRenderer({
          canvas,
          alpha: true,
          antialias: true,
          powerPreference: "low-power",
        });
        renderer.setSize(500, 500, false);
        const scene = new T.Scene(),
          camera = new T.OrthographicCamera(-1.9, 1.9, 1.9, -1.9, 0.1, 30);
        camera.position.set(0, 2.95, 9);
        camera.lookAt(0, 1.66, 0);
        const cup = new T.Group();
        scene.add(cup);
        const gold = new T.MeshPhongMaterial({
          color: 0xeab759,
          specular: 0xfffae2,
          shininess: 64,
          side: T.DoubleSide,
        });
        const bronze = new T.MeshPhongMaterial({
          color: 0x935413,
          specular: 0xffdb86,
          side: T.DoubleSide,
        });
        const stone = new T.MeshPhongMaterial({
          color: 0x25171f,
          specular: 0x684653,
        });
        const parts: TGeometry[] = [];
        type TGeometry = import("three").BufferGeometry;
        function mesh(geo: TGeometry, mat = gold) {
          parts.push(geo);
          const obj = new T.Mesh(geo, mat);
          cup.add(obj);
          return obj;
        }
        // Revolve the bowl and stem profiles, including the inner lip visible from above.
        function lathe(profile: number[][], mat = gold) {
          mesh(
            new T.LatheGeometry(
              profile.map(([r, y]) => new T.Vector2(r, y)),
              80,
            ),
            mat,
          );
        }
        lathe(
          [
            [0, 0],
            [0.86, 0],
            [0.86, 0.12],
            [0.78, 0.18],
            [0.73, 0.48],
            [0.65, 0.54],
            [0, 0.54],
          ],
          stone,
        );
        lathe(
          [
            [0.87, 0.08],
            [0.87, 0.14],
            [0.79, 0.17],
            [0.79, 0.2],
          ],
          bronze,
        );
        lathe([
          [0.76, 0.45],
          [0.76, 0.52],
          [0.55, 0.59],
          [0.51, 0.65],
          [0.29, 0.73],
          [0.17, 0.88],
          [0.15, 1.14],
          [0.24, 1.26],
          [0.25, 1.34],
          [0.17, 1.4],
          [0.45, 1.51],
          [0.68, 1.7],
          [0.82, 1.96],
          [0.92, 2.32],
          [0.98, 2.8],
          [1.04, 3],
          [1.05, 3.1],
          [0.99, 3.1],
          [0.9, 2.76],
          [0.77, 2.04],
          [0.54, 1.72],
          [0, 1.51],
        ]);
        for (const [r, y] of [
          [1.04, 3.09],
          [0.99, 2.88],
          [0.24, 1.3],
          [0.54, 0.63],
          [0.75, 0.5],
        ]) {
          const ring = mesh(new T.TorusGeometry(r, 0.034, 10, 72));
          ring.rotation.x = Math.PI / 2;
          ring.position.y = y;
        }
        for (const side of [-1, 1]) {
          const curve = new T.CatmullRomCurve3(
            [
              [0.93, 2.69],
              [1.32, 2.84],
              [1.5, 2.7],
              [1.44, 2.31],
              [1.18, 2],
              [0.68, 1.71],
            ].map(([x, y]) => new T.Vector3(x * side, y, 0)),
          );
          mesh(new T.TubeGeometry(curve, 36, 0.075, 10, false));
        }
        const plate = mesh(new T.BoxGeometry(0.76, 0.21, 0.07), gold);
        plate.position.set(0, 0.32, 0.76);
        scene.add(new T.HemisphereLight(0xffecd2, 0x6c2940, 1.3));
        for (const [x, y, z, power] of [
          [-4, 6, 3, 2.1],
          [4, 4, -2, 3],
          [2, 1, 4, 0.8],
        ]) {
          const light = new T.DirectionalLight(0xfff3ce, power);
          light.position.set(x, y, z);
          scene.add(light);
        }
        // Render only on input. No idle animation loop.
        const draw = () => {
          cup.rotation.y = (Number(input.value) * Math.PI) / 180;
          renderer.render(scene, camera);
        };
        input.addEventListener("input", draw);
        draw();
        canvas.dataset.ready = "true";
        dispose = () => {
          input.removeEventListener("input", draw);
          parts.forEach((p) => p.dispose());
          [gold, bronze, stone].forEach((m) => m.dispose());
          renderer.dispose();
          renderer.forceContextLoss();
        };
      })
      .catch(() => {
        if (!stopped) fail(true);
      });
    return () => {
      stopped = true;
      dispose?.();
    };
  }, []);
  return (
    <div className="plinth">
      {fallback ? (
        <Trophy size={108} />
      ) : (
        <>
          <canvas aria-label="Gold championship cup" role="img" ref={ref} />
          <label>
            Rotate trophy
            <input
              ref={dial}
              type="range"
              min="-180"
              max="180"
              defaultValue="0"
            />
          </label>
        </>
      )}
    </div>
  );
}
