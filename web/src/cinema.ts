import { butterflies } from "./flight";
import * as T from "three";
import { gsap } from "gsap";
import type { Season, Sky } from "./gardenWorld";
import { buildGarden } from "./conservatory";
import {
  skyVertex,
  skyFragment,
  lakeVertex,
  lakeFragment,
} from "./gardenShaders";
import { frameScale, slowFrames } from "./cinemaSettings";

export function cinema(
  host: HTMLDivElement,
  sky: Sky,
  season: Season,
  xp: number,
  high: boolean,
  still: boolean,
  auto: boolean,
  tour: boolean,
  rare: boolean,
  fallback: () => void,
) {
  const renderer = new T.WebGLRenderer({
    antialias: high,
    powerPreference: high ? "high-performance" : "low-power",
  });
  const surface = renderer.domElement;
  renderer.shadowMap.enabled = high;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.debug.onShaderError = () => queueMicrotask(fallback);
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(43, 1, 0.1, 140),
    ref = new T.PerspectiveCamera();
  const night = sky === "Night",
    rain = sky === "Rain",
    day = sky === "Day";
  const [top, base, sunlight, haze] = night
    ? ["#090d34", "#645799", "#e0faff", "#34385e"]
    : rain
      ? ["#384a6d", "#b3c7d1", "#c0dfff", "#849aa5"]
      : day
        ? ["#367ecd", "#fff3ce", "#fffbd0", "#aed2d8"]
        : ["#605893", "#ffb079", "#ffdc80", "#d18b89"];
  const sun = new T.Vector3(-0.234, day ? 0.157 : 0.084, -1).normalize();
  const common = {
    clock: { value: 0 },
    sun: { value: sun },
    glow: { value: new T.Color(sunlight) },
    night: { value: +night },
    rain: { value: +rain },
  };
  const air = new T.Mesh(
    new T.SphereGeometry(95, 32, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        ...common,
        zenith: { value: new T.Color(top) },
        horizon: { value: new T.Color(base) },
      },
      vertexShader: skyVertex,
      fragmentShader: skyFragment,
    }),
  );
  air.renderOrder = -1;
  scene.add(air);
  scene.fog = new T.FogExp2(haze, rain ? 0.043 : 0.023);
  const key = new T.DirectionalLight(
    night ? 0x9cd2ff : 0xffe0ad,
    night ? 0.81 : rain ? 1.1 : 2.25,
  );
  key.castShadow = high;
  Object.assign(key.shadow.camera, {
    left: -14,
    right: 14,
    top: 14,
    bottom: -14,
    near: 0.1,
    far: 60,
  });
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = 0.025;
  scene.add(
    key,
    new T.HemisphereLight(
      night ? 0x93b7ff : 0xfff5f0,
      0x645a77,
      night ? 0.83 : 1.72,
    ),
  );
  const wind = { value: 0 };
  const disposeGarden = buildGarden(scene, season, xp, high, night, wind);
  const pool = new T.WebGLRenderTarget(high ? 960 : 512, high ? 540 : 288);
  const mirror = new T.Matrix4();
  const water = new T.Mesh(
    new T.PlaneGeometry(120, 120),
    new T.ShaderMaterial({
      vertexShader: lakeVertex,
      fragmentShader: lakeFragment,
      uniforms: {
        ...common,
        mirror: { value: mirror },
        time: { value: 0 },
        pool: { value: pool.texture },
      },
    }),
  );
  water.rotation.x = -Math.PI / 2;
  scene.add(water);
  let id = 0,
    last = -Infinity,
    disposed = false,
    near = false;
  const flock = night || rain || season === "Winter" ? null : butterflies(scene, high, rare);
  const fog = scene.fog;
  const motion = { angle: 0, zoom: 0, x: 0, y: 0 };
  const look = new T.Vector3();
  const start = performance.now();
  function paint(now: number) {
    if (disposed || document.hidden) return;
    const t = still ? 0 : (now - start) / 1000;
    wind.value = t;
    common.clock.value = t;
    fog.density = (rain ? .043 : .023) + Math.sin(t*.23)*.003;
    flock?.tick(t);
    const z = tour && !still ? 0.5 - 0.5 * Math.cos(t * 0.26) : motion.zoom,
      narrow = cam.aspect < 1;
    const aim = narrow ? 1.32 : 0.18;
    cam.position.set(
      aim + Math.sin(motion.angle)*(17.5-z*7.2) + motion.x * 0.68 + (tour ? 2.35 : 0.39) * Math.sin(t * 0.18),
      3.68 - z * 0.96 + motion.y * 0.28,
      (17.5 - z * 7.2)*Math.cos(motion.angle),
    );
    look.set(aim + (1.35 - aim) * z, 1.64 + 0.63 * z, 0);
    cam.lookAt(look);
    cam.updateMatrixWorld();
    key.position.set(-9 + Math.sin(t * 0.12) * 2, 10, 4);
    ref.copy(cam);
    ref.position.y *= -1;
    ref.lookAt(look.x, -look.y, look.z);
    ref.updateMatrixWorld();
    mirror.multiplyMatrices(ref.projectionMatrix, ref.matrixWorldInverse);
    water.visible = false;
    air.position.copy(ref.position);
    renderer.setRenderTarget(pool);
    renderer.render(scene, ref);
    water.visible = true;
    air.position.copy(cam.position);
    water.material.uniforms.time.value = t;
    renderer.setRenderTarget(null);
    renderer.render(scene, cam);
  }
  let sluggish = 0;
  function frame(now: number) {
    if (disposed || document.hidden) return;
    if (now - last >= (high ? 22 : 38)) {
      sluggish = slowFrames(sluggish, now - last);
      if (auto && sluggish >= 6) {
        fallback();
        return;
      }
      last = now;
      paint(now);
    }
    if (!still) id = requestAnimationFrame(frame);
  }
  function resize() {
    const w = Math.max(host.clientWidth, 1),
      h = Math.max(host.clientHeight, 1);
    cam.aspect = w / h;
    cam.fov = cam.aspect < 1 ? 56 : 43;
    cam.updateProjectionMatrix();
    renderer.setPixelRatio(frameScale(w, h, window.devicePixelRatio, high));
    renderer.setSize(w, h, false);
    if (still) resume();
  }
  function resume() {
    cancelAnimationFrame(id);
    last = -Infinity;
    if (!document.hidden) id = requestAnimationFrame(frame);
  }
  function pointer(e: PointerEvent) {
    if (still || e.pointerType !== "mouse") return;
    gsap.to(motion, {
      x: e.clientX / innerWidth - 0.5,
      y: e.clientY / innerHeight - 0.5,
      duration: 0.85,
      overwrite: "auto",
    });
  }
  function lost(e: Event) {
    e.preventDefault();
    fallback();
  }
  host.append(surface);
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  document.addEventListener("visibilitychange", resume);
  window.addEventListener("pointermove", pointer);
  surface.addEventListener("webglcontextlost", lost);
  resume();
  return {
    rotate(angle: number) {
      if (still) {
        motion.angle = angle;
        paint(performance.now());
      } else gsap.to(motion, {angle, duration:.55, overwrite:"auto"});
    },
    visit(on: boolean) {
      near = on;
      if (still) {
        motion.zoom = +near;
        paint(performance.now());
      } else
        gsap.to(motion, {
          zoom: +near,
          duration: 1.7,
          ease: "power2.inOut",
          overwrite: "auto",
        });
    },
    close() {
      disposed = true;
      flock?.close();
      cancelAnimationFrame(id);
      observer.disconnect();
      gsap.killTweensOf(motion);
      window.removeEventListener("pointermove", pointer);
      document.removeEventListener("visibilitychange", resume);
      surface.removeEventListener("webglcontextlost", lost);
      scene.traverse((o) => {
        if (o instanceof T.InstancedMesh) o.dispose();
      });
      disposeGarden();
      key.shadow.dispose();
      pool.dispose();
      for (const mesh of [air, water]) {
        mesh.material.dispose();
        mesh.geometry.dispose();
      }
      renderer.dispose();
      if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();
      surface.remove();
    },
  };
}
