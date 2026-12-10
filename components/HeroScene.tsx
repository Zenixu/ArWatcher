'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';

/**
 * Decorative Three.js scene for the landing hero: two viewer nodes joined
 * by a sync beam with a red pulse travelling between them, a floating play
 * triangle, and drifting video cards. Pure decoration — no text, no
 * controls, aria-hidden, and it never blocks the hero content.
 *
 * Loaded lazily (next/dynamic, ssr: false) so three.js stays out of the
 * first-load bundle. Rendering pauses when the hero is off-screen or the
 * tab is hidden, and prefers-reduced-motion gets a single static frame.
 */

const RED = 0xe5322d;
const SYNC = 0xbfd9e8;
const PAPER = 0xf5f3ee;
const LINE = 0x2b2f36;
const PARTICLE = 0x6b7078;

function cardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#15171B';
    ctx.fillRect(0, 0, 256, 160);
    ctx.strokeStyle = '#2B2F36';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 252, 156);
    // Play triangle
    ctx.fillStyle = '#2B2F36';
    ctx.beginPath();
    ctx.moveTo(112, 52);
    ctx.lineTo(112, 96);
    ctx.lineTo(152, 74);
    ctx.closePath();
    ctx.fill();
    // Timeline with moment markers
    ctx.fillStyle = '#2B2F36';
    ctx.fillRect(24, 128, 208, 6);
    ctx.fillStyle = '#7f2b28';
    ctx.fillRect(24, 128, 118, 6);
    [70, 142, 196].forEach((x) => ctx.fillRect(x, 122, 4, 18));
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export default function HeroScene() {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mount.appendChild(renderer.domElement);
    if (!reducedMotion) {
      renderer.domElement.style.opacity = '0';
      renderer.domElement.style.transition = 'opacity 600ms ease-out';
      window.requestAnimationFrame(() => {
        renderer.domElement.style.opacity = '1';
      });
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(0, 0.2, 11);

    const group = new THREE.Group();
    // Nudge the whole composition right so the headline column stays clean.
    group.position.x = 2.8;
    scene.add(group);

    const disposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    // Two viewer nodes
    const nodeGeo = track(new THREE.SphereGeometry(0.3, 32, 32));
    const nodeMatA = track(new THREE.MeshBasicMaterial({ color: SYNC, transparent: true, opacity: 0.4 }));
    const nodeMatB = track(new THREE.MeshBasicMaterial({ color: PAPER, transparent: true, opacity: 0.4 }));
    const nodeA = new THREE.Mesh(nodeGeo, nodeMatA);
    const nodeB = new THREE.Mesh(nodeGeo, nodeMatB);
    nodeA.position.set(-2.2, 0.9, 0);
    nodeB.position.set(2.2, 0.9, 0);
    group.add(nodeA, nodeB);

    // Sync beam between the nodes (slight arc)
    const beamCurve = new THREE.QuadraticBezierCurve3(
      nodeA.position.clone(),
      new THREE.Vector3(0, 1.75, 0),
      nodeB.position.clone(),
    );
    const beamGeo = track(
      new THREE.BufferGeometry().setFromPoints(beamCurve.getPoints(48)),
    );
    const beamMat = track(new THREE.LineBasicMaterial({ color: LINE }));
    group.add(new THREE.Line(beamGeo, beamMat));

    // Red pulse travelling along the beam, back and forth
    const pulseGeo = track(new THREE.SphereGeometry(0.14, 24, 24));
    const pulseMat = track(new THREE.MeshBasicMaterial({ color: RED }));
    const pulse = new THREE.Mesh(pulseGeo, pulseMat);
    group.add(pulse);


    // Floating video cards at different depths
    const texture = track(cardTexture());
    const cardGeo = track(new THREE.PlaneGeometry(2.3, 1.44));
    const cardMat = track(
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity: 0.25 }),
    );
    const cards: THREE.Mesh[] = [];
    const cardLayout: Array<[number, number, number, number]> = [
      [-5.5, -1.9, -0.8, 0.28],
      [5.6, -1.75, -1.1, -0.3],
      [-5.4, 2.2, -1.6, 0.18],
      [5.5, 2.3, -1.8, -0.2],
    ];
    cardLayout.forEach(([x, y, z, rotY], i) => {
      const card = new THREE.Mesh(cardGeo, cardMat);
      card.position.set(x, y, z);
      card.rotation.y = rotY;
      card.userData.phase = i * 1.7;
      card.userData.baseY = y;
      group.add(card);
      cards.push(card);
    });

    // Ambient particles, fixed light density
    const particleCount = 350;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 13;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 7;
      positions[i * 3 + 2] = -2.5 + Math.random() * 2.5;
    }
    const particleGeo = track(new THREE.BufferGeometry());
    particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const particleMat = track(
      new THREE.PointsMaterial({ color: PARTICLE, size: 0.045, transparent: true, opacity: 0.8 }),
    );
    const particles = new THREE.Points(particleGeo, particleMat);
    group.add(particles);

    // Sizing. Narrow mounts keep the same scene but pull it back into frame.
    // Targets are eased in the render loop so a resize never snaps.
    let targetScale = 1;
    let targetX = 2.8;
    let targetY = 0;
    let targetZ = 11;
    const resize = () => {
      const width = mount.clientWidth;
      const height = mount.clientHeight;
      if (width === 0 || height === 0) return;
      const narrow = width < 768;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      targetZ = narrow ? 14.5 : 11;
      targetScale = narrow ? 0.95 : 1;
      targetX = narrow ? 0 : 2.8;
      targetY = narrow ? -0.15 : 0;
      particleMat.size = narrow ? 0.075 : 0.045;
      // The mobile band sits on near-black, so the same opacities disappear.
      cardMat.opacity = narrow ? 0.55 : 0.25;
      nodeMatA.opacity = narrow ? 0.85 : 0.4;
      nodeMatB.opacity = narrow ? 0.85 : 0.4;
      if (reducedMotion) {
        group.scale.setScalar(targetScale);
        group.position.set(targetX, targetY, 0);
        camera.position.z = targetZ;
      }
    };
    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(mount);

    // Pointer parallax (window-level so it works over the hero copy too)
    let pointerX = 0;
    let pointerY = 0;
    const onPointerMove = (event: PointerEvent) => {
      pointerX = (event.clientX / window.innerWidth - 0.5) * 2;
      pointerY = (event.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    // Render loop, paused off-screen / hidden tab
    let raf = 0;
    let running = false;
    let visible = true;
    const clock = new THREE.Clock();

    const renderFrame = () => {
      const t = clock.getElapsedTime();

      // Ease toward the responsive layout instead of jumping between breakpoints.
      group.scale.setScalar(group.scale.x + (targetScale - group.scale.x) * 0.08);
      group.position.x += (targetX - group.position.x) * 0.08;
      group.position.y += (targetY - group.position.y) * 0.08;
      camera.position.z += (targetZ - camera.position.z) * 0.08;

      const pulseT = (Math.sin(t * 0.9) + 1) / 2;
      pulse.position.copy(beamCurve.getPoint(pulseT));
      const pulseScale = 1 + Math.sin(t * 3.2) * 0.18;
      pulse.scale.setScalar(pulseScale);

      nodeA.position.y = 0.9 + Math.sin(t * 1.3) * 0.08;
      nodeB.position.y = 0.9 + Math.sin(t * 1.3 + Math.PI) * 0.08;


      cards.forEach((card) => {
        card.position.y =
          (card.userData.baseY as number) + Math.sin(t * 1.1 + (card.userData.phase as number)) * 0.1;
      });

      particles.rotation.y = t * 0.014;

      camera.position.x += (pointerX * 0.7 - camera.position.x) * 0.04;
      camera.position.y += (0.2 - pointerY * 0.45 - camera.position.y) * 0.04;
      camera.lookAt(0, 0.15, 0);

      renderer.render(scene, camera);
    };

    const loop = () => {
      if (!running) return;
      raf = window.requestAnimationFrame(loop);
      renderFrame();
    };
    const start = () => {
      if (running || reducedMotion) return;
      running = true;
      loop();
    };
    const stop = () => {
      running = false;
      window.cancelAnimationFrame(raf);
    };

    // Paint once even when the mount starts below the fold, so the first
    // scroll reveals a finished frame instead of an empty canvas.
    renderFrame();
    if (!reducedMotion) start();

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true;
        if (visible && !document.hidden) start();
        else stop();
      },
      { threshold: 0.05 },
    );
    intersectionObserver.observe(mount);

    const onVisibility = () => {
      if (document.hidden) stop();
      else if (visible) start();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      stop();
      intersectionObserver.disconnect();
      resizeObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointermove', onPointerMove);
      disposables.forEach((item) => item.dispose());
      renderer.dispose();
      mount.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={mountRef} aria-hidden="true" className="pointer-events-none absolute inset-0" />;
}
