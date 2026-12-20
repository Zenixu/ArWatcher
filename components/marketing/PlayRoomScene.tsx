'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

/** Interaksi yang bisa dipicu dari kanvas maupun tombol di bawahnya. */
type RoomAction = 'tv' | 'lamp' | 'rain';

type RoomState = { tv: boolean; lamp: boolean; rain: boolean };

type RoomSceneApi = { toggle: (action: RoomAction) => void };

type PlayRoomSceneProps = {
  /** Dipanggil tiap state berubah supaya tombol di luar kanvas ikut sinkron. */
  onStateChange?: (state: RoomState) => void;
};

const WALL = 0x182131;
const FLOOR = 0x3b2a22;
const SOFA = 0xc2473a;
const SOFA_DARK = 0x8f2f27;
const WOOD = 0x6b4a35;
const LAMP_WARM = 0xffc37a;

/**
 * Menggambar tekstur layar TV: ikon play saat jeda, bar berjalan saat main.
 * Kanvas kecil 256x144 supaya pembaruan tiap frame tetap murah.
 */
function drawTvScreen(ctx: CanvasRenderingContext2D, playing: boolean, tick: number): void {
  const w = 256;
  const h = 144;
  ctx.fillStyle = playing ? '#12263a' : '#0b1220';
  ctx.fillRect(0, 0, w, h);
  if (playing) {
    // Bar warna lembut bergerak, meniru video yang sedang diputar.
    const bars = ['#e5322d', '#f2c94c', '#27ae60', '#2f80ed'];
    bars.forEach((color, index) => {
      const x = (tick * 1.4 + index * 64) % (w + 64) - 64;
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.75;
      ctx.fillRect(x, 24 + index * 6, 56, 14);
    });
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('LIVE', 16, 132);
  } else {
    ctx.fillStyle = '#f5f3ee';
    ctx.beginPath();
    ctx.moveTo(108, 46);
    ctx.lineTo(108, 98);
    ctx.lineTo(152, 72);
    ctx.closePath();
    ctx.fill();
  }
}

/**
 * Diorama ruang nonton 3D ringan yang bisa diklik: TV play/jeda, lampu
 * nyala/mati, dan jendela hujan. Tanpa model eksternal, tanpa multiplayer;
 * render berhenti saat keluar layar atau tab tersembunyi, dan menghormati
 * prefers-reduced-motion dengan satu frame statis.
 */
export default function PlayRoomScene({ onStateChange }: PlayRoomSceneProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const apiRef = useRef<RoomSceneApi | null>(null);
  const [state, setState] = useState<RoomState>({ tv: false, lamp: true, rain: true });
  // Sinkronkan tombol luar dengan state internal kanvas.
  useEffect(() => {
    onStateChange?.(state);
  }, [state, onStateChange]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setClearColor(0x0c1220, 1);
    mount.appendChild(renderer.domElement);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x0c1220, 11, 18);
    const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 40);
    camera.position.set(0, 2.1, 6.6);
    camera.lookAt(0, 1.05, -0.6);

    // --- Ruangan ---
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(8, 0.2, 6),
      new THREE.MeshStandardMaterial({ color: FLOOR, roughness: 0.9 }),
    );
    floor.position.set(0, -0.1, 0);
    scene.add(floor);

    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(8, 3.4, 0.2),
      new THREE.MeshStandardMaterial({ color: WALL, roughness: 0.95 }),
    );
    backWall.position.set(0, 1.6, -3);
    scene.add(backWall);

    const rug = new THREE.Mesh(
      new THREE.CircleGeometry(1.6, 32),
      new THREE.MeshStandardMaterial({ color: 0x7a2e2a, roughness: 1 }),
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.01, 0.7);
    scene.add(rug);

    // --- Sofa ---
    const sofaMaterial = new THREE.MeshStandardMaterial({ color: SOFA, roughness: 0.8 });
    const sofaDark = new THREE.MeshStandardMaterial({ color: SOFA_DARK, roughness: 0.85 });
    const sofa = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.45, 1.1), sofaMaterial);
    seat.position.set(0, 0.35, 1.5);
    const back = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.9, 0.3), sofaMaterial);
    back.position.set(0, 0.95, 2.05);
    const armLeft = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.65, 1.1), sofaDark);
    armLeft.position.set(-1.6, 0.55, 1.5);
    const armRight = armLeft.clone();
    armRight.position.x = 1.6;
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.2, 0.7), sofaDark);
    cushion.position.set(-0.7, 0.68, 1.45);
    sofa.add(seat, back, armLeft, armRight, cushion);
    scene.add(sofa);

    // --- TV di dinding belakang ---
    const tvCanvas = document.createElement('canvas');
    tvCanvas.width = 256;
    tvCanvas.height = 144;
    const tvCtx = tvCanvas.getContext('2d');
    const tvTexture = new THREE.CanvasTexture(tvCanvas);
    tvTexture.colorSpace = THREE.SRGBColorSpace;
    if (tvCtx) drawTvScreen(tvCtx, false, 0);

    const stand = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 0.5, 0.6),
      new THREE.MeshStandardMaterial({ color: WOOD, roughness: 0.85 }),
    );
    stand.position.set(0, 0.25, -2.5);
    scene.add(stand);

    const tvFrame = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 1.5, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x0a0d14, roughness: 0.6 }),
    );
    tvFrame.position.set(0, 1.55, -2.75);
    tvFrame.userData.action = 'tv' satisfies RoomAction;
    scene.add(tvFrame);

    const tvScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 1.3),
      new THREE.MeshBasicMaterial({ map: tvTexture }),
    );
    tvScreen.position.set(0, 1.55, -2.68);
    tvScreen.userData.action = 'tv' satisfies RoomAction;
    scene.add(tvScreen);

    // --- Lampu berdiri di kanan ---
    const lampGroup = new THREE.Group();
    const lampBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.32, 0.08, 16),
      new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.7 }),
    );
    const lampPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 1.7, 10),
      new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.6 }),
    );
    lampPole.position.y = 0.88;
    const lampShade = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 0.55, 20, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: LAMP_WARM, emissiveIntensity: 0.4, side: THREE.DoubleSide }),
    );
    lampShade.position.y = 1.85;
    const lampBulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xfff1d6 }),
    );
    lampBulb.position.y = 1.78;
    lampGroup.add(lampBase, lampPole, lampShade, lampBulb);
    lampGroup.position.set(2.5, 0, 0.3);
    lampGroup.traverse((obj) => {
      obj.userData.action = 'lamp' satisfies RoomAction;
    });
    scene.add(lampGroup);

    const lampLight = new THREE.PointLight(LAMP_WARM, 22, 12, 2);
    lampLight.position.set(2.5, 1.75, 0.3);
    scene.add(lampLight);

    // --- Jendela kiri + hujan ---
    const windowGroup = new THREE.Group();
    const windowPane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.8, 1.4),
      new THREE.MeshStandardMaterial({ color: 0x2b4b6b, roughness: 0.4, emissive: 0x14293d, emissiveIntensity: 0.5 }),
    );
    windowPane.position.set(-2.9, 1.7, -1.4);
    windowPane.rotation.y = Math.PI / 2;
    windowGroup.add(windowPane);

    const rainCount = 90;
    const rainPositions = new Float32Array(rainCount * 3);
    const rainSpeeds = new Float32Array(rainCount);
    for (let i = 0; i < rainCount; i += 1) {
      rainPositions[i * 3] = -3.05;
      rainPositions[i * 3 + 1] = Math.random() * 1.4 + 1.0;
      rainPositions[i * 3 + 2] = -2.25 + Math.random() * 1.7;
      rainSpeeds[i] = 0.5 + Math.random() * 0.8;
    }
    const rainGeometry = new THREE.BufferGeometry();
    rainGeometry.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rain = new THREE.Points(
      rainGeometry,
      new THREE.PointsMaterial({ color: 0x9fd0ff, size: 0.045, transparent: true, opacity: 0.85 }),
    );
    windowGroup.add(rain);
    windowGroup.traverse((obj) => {
      obj.userData.action = 'rain' satisfies RoomAction;
    });
    scene.add(windowGroup);

    // --- Pencahayaan dasar ---
    scene.add(new THREE.AmbientLight(0x8fa3c7, 0.55));
    const keyLight = new THREE.DirectionalLight(0xbfd9e8, 0.9);
    keyLight.position.set(-3, 5, 4);
    scene.add(keyLight);

    // --- State dan render loop ---
    const local: RoomState = { tv: false, lamp: true, rain: true };
    let tick = 0;
    let frameId = 0;
    let visible = true;
    let running = false;

    function applyState(): void {
      lampLight.intensity = local.lamp ? 22 : 0;
      const shadeMaterial = lampShade.material as THREE.MeshStandardMaterial;
      shadeMaterial.emissiveIntensity = local.lamp ? 0.55 : 0.02;
      const bulbMaterial = lampBulb.material as THREE.MeshBasicMaterial;
      bulbMaterial.color.setHex(local.lamp ? 0xfff1d6 : 0x4b4438);
      rain.visible = local.rain;
      if (tvCtx) {
        drawTvScreen(tvCtx, local.tv, tick);
        tvTexture.needsUpdate = true;
      }
      setState({ ...local });
    }

    function renderFrame(): void {
      renderer.render(scene, camera);
    }

    function step(): void {
      frameId = 0;
      if (!running || !visible) return;
      if (local.tv || local.rain) {
        tick += 0.016;
        if (local.tv && tvCtx) {
          drawTvScreen(tvCtx, true, tick);
          tvTexture.needsUpdate = true;
        }
        if (local.rain) {
          const attr = rainGeometry.getAttribute('position') as THREE.BufferAttribute;
          for (let i = 0; i < rainCount; i += 1) {
            let y = attr.getY(i) - (rainSpeeds[i] ?? 0.7) * 0.035;
            if (y < 0.95) y = 2.4;
            attr.setY(i, y);
          }
          attr.needsUpdate = true;
        }
      }
      renderFrame();
      if (!reducedMotion) frameId = window.requestAnimationFrame(step);
    }

    function startLoop(): void {
      running = true;
      if (!frameId) step();
    }

    function stopLoop(): void {
      running = false;
      if (frameId) {
        window.cancelAnimationFrame(frameId);
        frameId = 0;
      }
    }

    function toggle(action: RoomAction): void {
      if (action === 'tv') local.tv = !local.tv;
      else if (action === 'lamp') local.lamp = !local.lamp;
      else local.rain = !local.rain;
      applyState();
      renderFrame();
      if (!reducedMotion && (local.tv || local.rain)) startLoop();
    }

    apiRef.current = { toggle };
    applyState();
    renderFrame();
    if (!reducedMotion) startLoop();

    // --- Ukuran kanvas mengikuti wadah (rasio 16:9) ---
    function resize(): void {
      const width = mount?.clientWidth ?? 0;
      const height = mount?.clientHeight ?? 0;
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderFrame();
    }
    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(mount);

    // --- Klik dan hover lewat raycast ---
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    function pick(event: PointerEvent): RoomAction | null {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(scene.children, true);
      for (const hit of hits) {
        const action = hit.object.userData.action as RoomAction | undefined;
        if (action) return action;
      }
      return null;
    }

    function handlePointerMove(event: PointerEvent): void {
      renderer.domElement.style.cursor = pick(event) ? 'pointer' : 'grab';
    }

    function handlePointerDown(event: PointerEvent): void {
      const action = pick(event);
      if (action) toggle(action);
    }

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);

    // --- Hemat baterai: berhenti saat tidak terlihat ---
    const intersection = new IntersectionObserver((entries) => {
      visible = entries[0]?.isIntersecting ?? true;
      if (visible) startLoop();
      else stopLoop();
    });
    intersection.observe(mount);
    function handleVisibility(): void {
      if (document.hidden) stopLoop();
      else if (visible) startLoop();
    }
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      stopLoop();
      resizeObserver.disconnect();
      intersection.disconnect();
      document.removeEventListener('visibilitychange', handleVisibility);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      apiRef.current = null;
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(material)) material.forEach((item) => item.dispose());
        else material?.dispose();
      });
      tvTexture.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  /** Meneruskan klik tombol UI ke scene 3D. */
  function handleToggle(action: RoomAction): void {
    apiRef.current?.toggle(action);
  }

  return (
    <div>
      <div
        ref={mountRef}
        role="img"
        aria-label="Ruang nonton 3D: TV di tengah, sofa, lampu di kanan, jendela hujan di kiri. Klik TV, lampu, atau jendela untuk mengubahnya."
        className="aspect-video w-full overflow-hidden rounded-xl border border-[var(--line-strong)] bg-[#0c1220]"
      />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => handleToggle('tv')}
          aria-pressed={state.tv}
          className={`btn-base min-h-11 px-4 text-xs ${
            state.tv ? 'btn-primary' : 'btn-secondary'
          }`}
        >
          {state.tv ? 'Jeda TV' : 'Putar TV'}
        </button>
        <button
          type="button"
          onClick={() => handleToggle('lamp')}
          aria-pressed={state.lamp}
          className={`btn-base min-h-11 px-4 text-xs ${
            state.lamp ? 'btn-primary' : 'btn-secondary'
          }`}
        >
          {state.lamp ? 'Matikan lampu' : 'Nyalakan lampu'}
        </button>
        <button
          type="button"
          onClick={() => handleToggle('rain')}
          aria-pressed={state.rain}
          className={`btn-base min-h-11 px-4 text-xs ${
            state.rain ? 'btn-primary' : 'btn-secondary'
          }`}
        >
          {state.rain ? 'Hentikan hujan' : 'Nyalakan hujan'}
        </button>
        <p className="w-full text-xs text-[var(--text-muted)] sm:w-auto sm:pl-2">
          Klik langsung TV, lampu, atau jendela di dalam ruangan.
        </p>
      </div>
    </div>
  );
}
