import { useEffect, useRef } from "react";

/**
 * The Compare verdict, performed on a REAL 3-D brass balance scale
 * (three.js, lazy-loaded only when a comparison renders): modelled
 * pillar, beam and lathe-turned pans under real lights with soft
 * shadows, standing on a table in a warm room. The products are
 * physical packet boxes whose front face carries the product photo
 * (drawn onto a packet texture with crimped seals). The packets
 * drop onto the pans, the beam wobbles on a damped swing and
 * settles tipped toward the winner while the pans hang level like
 * real pans, and the WINNER stamp slams in as an overlay.
 *
 * If WebGL or the library is unavailable the scene simply stays
 * empty — the verdict banner above it still carries the result.
 * Keyed by the parent on the two barcodes, so a new pair replays.
 */

export type ScaleProduct = {
  name: string;
  imageUrl: string | null;
  score: number;
};

const PACKET_W = 0.78;
const PACKET_H = 0.88;
const PACKET_D = 0.24;
const PAN_X = 1.55;
const DISH_Y = -1.02;
const PACKET_REST_Y = DISH_Y + 0.02 + PACKET_H / 2;

export function BalanceScale({
  a,
  b,
  winner,
}: {
  a: ScaleProduct;
  b: ScaleProduct;
  winner: "a" | "b" | "tie";
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const labelARef = useRef<HTMLDivElement>(null);
  const labelBRef = useRef<HTMLDivElement>(null);
  // three.js rotation.z: positive lifts the RIGHT pan. The winner's
  // pan goes DOWN, so a left winner means a positive final tilt.
  const finalTilt = winner === "a" ? 0.105 : winner === "b" ? -0.105 : 0;
  const winnerProduct = winner === "a" ? a : winner === "b" ? b : null;

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let disposed = false;
    let cleanup = () => {};

    (async () => {
      try {
        const THREE = await import("three");
        const { RoomEnvironment } = await import("three/addons/environments/RoomEnvironment.js");
        if (disposed || !mountRef.current) return;

        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        const renderer = new THREE.WebGLRenderer({ antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.06;
        mount.appendChild(renderer.domElement);
        renderer.domElement.style.display = "block";

        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0xf4edda);
        scene.fog = new THREE.Fog(0xf4edda, 13, 30);

        const pmrem = new THREE.PMREMGenerator(renderer);
        scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

        const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
        camera.position.set(0, 2.4, 6.4);
        camera.lookAt(0, 1.22, 0);

        // ---- lights -------------------------------------------------
        scene.add(new THREE.HemisphereLight(0xfff6e0, 0x8a7a55, 0.5));
        const key = new THREE.DirectionalLight(0xfff1d6, 2.6);
        key.position.set(3.5, 6, 4);
        key.castShadow = true;
        key.shadow.mapSize.set(2048, 2048);
        key.shadow.camera.left = -4.5;
        key.shadow.camera.right = 4.5;
        key.shadow.camera.top = 5;
        key.shadow.camera.bottom = -2;
        key.shadow.camera.far = 20;
        key.shadow.bias = -0.0004;
        key.shadow.radius = 4;
        scene.add(key);
        const fill = new THREE.DirectionalLight(0xdfe8ff, 0.55);
        fill.position.set(-4, 3, 2.5);
        scene.add(fill);

        // ---- the room ------------------------------------------------
        const floor = new THREE.Mesh(
          new THREE.PlaneGeometry(50, 50),
          new THREE.MeshStandardMaterial({ color: 0xd8c69c, roughness: 0.95, metalness: 0 }),
        );
        floor.rotation.x = -Math.PI / 2;
        floor.receiveShadow = true;
        scene.add(floor);
        const wall = new THREE.Mesh(
          new THREE.PlaneGeometry(50, 16),
          new THREE.MeshStandardMaterial({ color: 0xf4edda, roughness: 1, metalness: 0 }),
        );
        wall.position.set(0, 8, -3.4);
        wall.receiveShadow = true;
        scene.add(wall);

        // ---- materials ----------------------------------------------
        const brass = new THREE.MeshStandardMaterial({
          color: 0xcfa844,
          metalness: 1,
          roughness: 0.3,
          envMapIntensity: 1.0,
        });
        const brassDark = new THREE.MeshStandardMaterial({
          color: 0x8a6d2f,
          metalness: 1,
          roughness: 0.45,
          envMapIntensity: 0.8,
        });
        const steel = new THREE.MeshStandardMaterial({
          color: 0x8a8a8a,
          metalness: 1,
          roughness: 0.38,
          envMapIntensity: 0.7,
        });

        const solid = (m: InstanceType<typeof THREE.Object3D>) => {
          m.traverse((o) => {
            if (o instanceof THREE.Mesh) {
              o.castShadow = true;
              o.receiveShadow = true;
            }
          });
          return m;
        };

        // ---- the scale ----------------------------------------------
        const scale = new THREE.Group();
        scene.add(scale);

        const base1 = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.74, 0.1, 56), brass);
        base1.position.y = 0.05;
        const base2 = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.54, 0.13, 56), brass);
        base2.position.y = 0.16;
        const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.032, 16, 64), brassDark);
        baseRing.rotation.x = Math.PI / 2;
        baseRing.position.y = 0.23;
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.078, 1.95, 24), brass);
        pillar.position.y = 0.22 + 1.95 / 2;
        const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.02, 12, 40), brassDark);
        ring1.rotation.x = Math.PI / 2;
        ring1.position.y = 0.62;
        const ring2 = ring1.clone();
        ring2.position.y = 1.78;
        scale.add(solid(base1), solid(base2), solid(baseRing), solid(pillar), solid(ring1), solid(ring2));

        const beam = new THREE.Group();
        beam.position.y = 2.2;
        scale.add(beam);
        const beamBar = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.075, 0.075), brass);
        const beamTop = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.028, 0.028), brassDark);
        beamTop.position.y = 0.05;
        const pivot = new THREE.Mesh(new THREE.SphereGeometry(0.115, 28, 20), brass);
        const finialL = new THREE.Mesh(new THREE.SphereGeometry(0.062, 20, 14), brassDark);
        finialL.position.x = -1.85;
        const finialR = finialL.clone();
        finialR.position.x = 1.85;
        const needle = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.24, 16), brassDark);
        needle.rotation.x = Math.PI;
        needle.position.y = -0.17;
        beam.add(solid(beamBar), solid(beamTop), solid(pivot), solid(finialL), solid(finialR), solid(needle));

        // a strut (chain) between two points
        const strut = (p: InstanceType<typeof THREE.Vector3>, q: InstanceType<typeof THREE.Vector3>) => {
          const dir = new THREE.Vector3().subVectors(q, p);
          const len = dir.length();
          const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, len, 8), steel);
          mesh.position.copy(p).addScaledVector(dir, 0.5);
          mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
          mesh.castShadow = true;
          return mesh;
        };

        // ---- packet textures ----------------------------------------
        const packetTexture = (product: ScaleProduct) => {
          const canvas = document.createElement("canvas");
          canvas.width = 512;
          canvas.height = 640;
          const ctx = canvas.getContext("2d")!;
          const tex = new THREE.CanvasTexture(canvas);
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = 4;
          const drawBase = () => {
            const g = ctx.createLinearGradient(0, 0, 0, 640);
            g.addColorStop(0, "#fffef9");
            g.addColorStop(0.72, "#f4efdd");
            g.addColorStop(1, "#e7dec2");
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, 512, 640);
            ctx.fillStyle = "rgba(90,75,40,0.10)";
            for (let x = 0; x < 512; x += 12) {
              ctx.fillRect(x, 0, 5, 46);
              ctx.fillRect(x, 594, 5, 46);
            }
            ctx.fillStyle = "rgba(0,0,0,0.08)";
            ctx.fillRect(0, 46, 512, 2);
            ctx.fillRect(0, 592, 512, 2);
          };
          const drawFallback = () => {
            ctx.fillStyle = "#8a6d2f";
            ctx.font = "700 190px Georgia, serif";
            ctx.textAlign = "center";
            ctx.fillText(product.name.charAt(0).toUpperCase() || "?", 256, 360);
            ctx.font = "600 34px Georgia, serif";
            ctx.fillStyle = "#5c4a1e";
            const words = product.name.split(" ");
            const lines: string[] = [];
            let line = "";
            for (const w of words) {
              if ((line + " " + w).trim().length > 16) {
                lines.push(line.trim());
                line = w;
              } else line += " " + w;
            }
            if (line.trim()) lines.push(line.trim());
            lines.slice(0, 3).forEach((l, i) => ctx.fillText(l, 256, 440 + i * 44));
          };
          const finish = () => {
            const gloss = ctx.createLinearGradient(0, 0, 512, 640);
            gloss.addColorStop(0, "rgba(255,255,255,0.20)");
            gloss.addColorStop(0.35, "rgba(255,255,255,0)");
            ctx.fillStyle = gloss;
            ctx.fillRect(0, 0, 512, 640);
            tex.needsUpdate = true;
          };
          drawBase();
          if (product.imageUrl) {
            const img = new Image();
            img.crossOrigin = "anonymous";
            img.onload = () => {
              drawBase();
              const box = { x: 40, y: 66, w: 432, h: 500 };
              const s = Math.min(box.w / img.width, box.h / img.height);
              const w = img.width * s;
              const h = img.height * s;
              ctx.drawImage(img, box.x + (box.w - w) / 2, box.y + (box.h - h) / 2, w, h);
              finish();
            };
            img.onerror = () => {
              drawBase();
              drawFallback();
              finish();
            };
            img.src = product.imageUrl;
          } else {
            drawFallback();
            finish();
          }
          return tex;
        };

        const makePacket = (product: ScaleProduct) => {
          const side = new THREE.MeshStandardMaterial({ color: 0xd9cfab, roughness: 0.62, metalness: 0.02 });
          const top = new THREE.MeshStandardMaterial({ color: 0xefe8d0, roughness: 0.62, metalness: 0.02 });
          const back = new THREE.MeshStandardMaterial({ color: 0xe2d8ba, roughness: 0.62, metalness: 0.02 });
          const front = new THREE.MeshStandardMaterial({
            map: packetTexture(product),
            roughness: 0.5,
            metalness: 0.02,
          });
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(PACKET_W, PACKET_H, PACKET_D), [
            side,
            side,
            top,
            side,
            front,
            back,
          ]);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          return mesh;
        };

        // ---- pans -----------------------------------------------------
        const dishProfile = [
          new THREE.Vector2(0.0, 0.0),
          new THREE.Vector2(0.3, 0.012),
          new THREE.Vector2(0.44, 0.042),
          new THREE.Vector2(0.5, 0.09),
          new THREE.Vector2(0.515, 0.125),
        ];
        const makePan = (product: ScaleProduct) => {
          const pan = new THREE.Group();
          pan.position.set(0, -0.03, 0);
          for (let k = 0; k < 3; k++) {
            const ang = ((90 + k * 120) * Math.PI) / 180;
            pan.add(
              strut(
                new THREE.Vector3(0, 0, 0),
                new THREE.Vector3(0.5 * Math.cos(ang), DISH_Y + 0.11, 0.5 * Math.sin(ang)),
              ),
            );
          }
          const dish = new THREE.Mesh(new THREE.LatheGeometry(dishProfile, 56), brass);
          dish.material = brass;
          (dish.material as InstanceType<typeof THREE.MeshStandardMaterial>).side = THREE.DoubleSide;
          dish.position.y = DISH_Y;
          dish.castShadow = true;
          dish.receiveShadow = true;
          pan.add(dish);
          const packet = makePacket(product);
          packet.position.y = PACKET_REST_Y + 1.6;
          pan.add(packet);
          return { pan, packet };
        };

        const panA = makePan(a);
        panA.pan.position.x = -PAN_X;
        const panB = makePan(b);
        panB.pan.position.x = PAN_X;
        beam.add(panA.pan, panB.pan);

        // ---- sizing ---------------------------------------------------
        const resize = () => {
          const w = mount.clientWidth;
          const h = mount.clientHeight;
          if (!w || !h) return;
          renderer.setSize(w, h, false);
          const aspect = w / h;
          camera.aspect = aspect;
          camera.position.z = aspect >= 1.35 ? 6.4 : Math.min(10.5, 6.4 * (1.35 / aspect));
          camera.updateProjectionMatrix();
        };
        resize();
        const ro = new ResizeObserver(resize);
        ro.observe(mount);

        // ---- label tracking ------------------------------------------
        const labelFor = (dishObj: InstanceType<typeof THREE.Object3D>) => {
          const v = new THREE.Vector3();
          return (el: HTMLDivElement | null) => {
            if (!el) return;
            dishObj.getWorldPosition(v);
            v.y += DISH_Y - 0.38;
            v.project(camera);
            const w = mount.clientWidth;
            const h = mount.clientHeight;
            el.style.transform = `translate(-50%, 0) translate(${(v.x * 0.5 + 0.5) * w}px, ${(-v.y * 0.5 + 0.5) * h}px)`;
          };
        };
        const trackA = labelFor(panA.pan);
        const trackB = labelFor(panB.pan);

        // ---- animation -------------------------------------------------
        const clock = new THREE.Clock();
        let raf = 0;
        const easeOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
        const render = () => {
          const t = reduced ? 10 : clock.getElapsedTime();
          // packets drop in, staggered
          const dropY = (delay: number) => {
            const local = Math.min(1, Math.max(0, (t - delay) / 0.8));
            return PACKET_REST_Y + (1 - easeOutCubic(local)) * 1.6;
          };
          panA.packet.position.y = dropY(0.25);
          panB.packet.position.y = dropY(0.6);
          // beam: damped wobble settling onto the final tilt
          const phase = Math.max(0, t - 1.45);
          const tilt =
            finalTilt * (1 - Math.exp(-1.7 * phase)) +
            0.15 * Math.exp(-1.12 * phase) * Math.sin(5.3 * phase);
          beam.rotation.z = reduced ? finalTilt : tilt;
          // pans hang level, with a fading pendulum lag
          const hang = (i: number) =>
            -beam.rotation.z + (reduced ? 0 : 0.055 * Math.exp(-1.0 * phase) * Math.sin(4.6 * phase + i * 0.8));
          panA.pan.rotation.z = hang(0);
          panB.pan.rotation.z = hang(1);
          trackA(labelARef.current);
          trackB(labelBRef.current);
          const labelsIn = reduced || t > 1.1;
          for (const el of [labelARef.current, labelBRef.current]) {
            if (el) el.style.opacity = labelsIn ? "1" : "0";
          }
          renderer.render(scene, camera);
          if (!reduced && !disposed) raf = requestAnimationFrame(render);
        };
        render();

        cleanup = () => {
          cancelAnimationFrame(raf);
          ro.disconnect();
          scene.traverse((o) => {
            if (o instanceof THREE.Mesh) {
              o.geometry.dispose();
              const mats = Array.isArray(o.material) ? o.material : [o.material];
              mats.forEach((m) => {
                const withMap = m as InstanceType<typeof THREE.MeshStandardMaterial>;
                withMap.map?.dispose();
                m.dispose();
              });
            }
          });
          pmrem.dispose();
          renderer.dispose();
          renderer.domElement.remove();
        };
      } catch {
        // WebGL / library unavailable — the verdict banner still
        // carries the result; the stage just stays a calm backdrop.
      }
    })();

    return () => {
      disposed = true;
      cleanup();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const labelCls =
    "pointer-events-none absolute top-0 left-0 z-10 w-[180px] text-center opacity-0 transition-opacity duration-500 will-change-transform";
  return (
    <div
      className="relative mx-auto h-[430px] w-full max-w-[680px] overflow-hidden rounded-xl select-none"
      role="img"
      aria-label={
        winner === "tie"
          ? `A balance scale weighing ${a.name} against ${b.name}: dead even`
          : `A balance scale weighing ${a.name} against ${b.name}: ${winnerProduct?.name} wins`
      }
    >
      {/* warm room backdrop (also what remains if WebGL is unavailable) */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, #f8f4e7 0%, #f2ebd7 52%, #e7dcbc 68%, #d9c99e 100%)",
        }}
        aria-hidden="true"
      />
      <div ref={mountRef} className="absolute inset-0 [&>canvas]:h-full [&>canvas]:w-full" aria-hidden="true" />

      <p className="text-eyebrow absolute top-3 right-0 left-0 z-10 text-center text-zinc-500">
        The balance decides
      </p>

      <div ref={labelARef} className={labelCls} aria-hidden="true">
        <p className="line-clamp-2 text-xs leading-tight font-medium [text-shadow:0_1px_0_rgba(255,255,255,0.55)]">
          {a.name}
        </p>
        <p className="mt-0.5 font-mono text-[11px] text-zinc-600 tabular-nums">{a.score}/100</p>
      </div>
      <div ref={labelBRef} className={labelCls} aria-hidden="true">
        <p className="line-clamp-2 text-xs leading-tight font-medium [text-shadow:0_1px_0_rgba(255,255,255,0.55)]">
          {b.name}
        </p>
        <p className="mt-0.5 font-mono text-[11px] text-zinc-600 tabular-nums">{b.score}/100</p>
      </div>

      {winnerProduct ? (
        <div
          className={`score-stamp pointer-events-none absolute top-[47%] z-20 flex size-[84px] rotate-[-10deg] flex-col items-center justify-center rounded-full border-[3px] border-safe bg-card/90 text-center text-safe shadow-lg ${
            winner === "a" ? "left-[5%]" : "right-[5%]"
          }`}
          style={{ animationDelay: "3.6s" }}
          aria-hidden="true"
        >
          <span className="pointer-events-none absolute inset-1 rounded-full border border-current opacity-60" />
          <span className="font-mono text-[6.5px] font-semibold tracking-[0.22em]">PURELABEL</span>
          <span className="font-display text-[15px] leading-tight font-bold tracking-wide">WINNER</span>
          <span className="font-mono text-[9.5px] font-semibold">{winnerProduct.score}/100</span>
        </div>
      ) : (
        <div className="absolute top-[46%] left-1/2 z-20 -translate-x-1/2" aria-hidden="true">
          <div
            className="score-stamp pointer-events-none relative flex size-[84px] rotate-[-10deg] flex-col items-center justify-center rounded-full border-[3px] border-zinc-400 bg-card/90 text-center text-zinc-500 shadow-lg"
            style={{ animationDelay: "3.6s" }}
          >
            <span className="pointer-events-none absolute inset-1 rounded-full border border-current opacity-60" />
            <span className="font-mono text-[6.5px] font-semibold tracking-[0.22em]">PURELABEL</span>
            <span className="font-display text-[15px] leading-tight font-bold tracking-wide">EVEN</span>
            <span className="font-mono text-[9.5px] font-semibold">TIED</span>
          </div>
        </div>
      )}
    </div>
  );
}
