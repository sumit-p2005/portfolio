import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, extend, useFrame, useThree } from '@react-three/fiber';
import {
  CuboidCollider,
  Physics,
  RapierRigidBody,
  RigidBody,
  useBeforePhysicsStep,
  useRopeJoint,
} from '@react-three/rapier';
import { MeshLineGeometry, MeshLineMaterial } from 'meshline';
import * as THREE from 'three';
import { PROFILE } from '../data/portfolio';

extend({ MeshLineGeometry, MeshLineMaterial });

/**
 * Single tuning config for the simplified, rock-solid single-element ID card physics.
 * - Fixed 1/120s timestep with clamped frame gaps
 * - Pull-only elastic impulse scaled by fixed timestep (never pushes)
 * - No free-moving middle bodies that can kink
 * - Zero idle sway; bodies sleep cleanly at exact 0 speed
 */
export const LANYARD_CONFIG = {
  // Physics solver
  gravity: -30,
  timeStep: 1 / 120,
  maxFrameDt: 0.05,
  linearDamping: 1.5,
  angularDamping: 2.5,
  cardMass: 1.6,

  // Single stretchy band between fixed anchor and card clip
  unloadedRestLength: 1.95, // unloaded spring rest length
  springStiffness: 44, // pull-only Hookean stiffness (k)
  dampingRatio: 0.35, // zeta ≈ 0.35 along the band
  lateralAirDrag: 2.0, // flat-card air drag so wide sideways flicks settle cleanly <= 3s
  maxStretchRatio: 1.8, // hard rope limit relative to loaded resting length
  rubberProgressive: 1.6, // smooth progressive pull hardening while dragging

  // Band visuals (MeshLine)
  curveSamples: 32,
  baseLineWidth: 0.58,
  minWidthFactor: 0.6, // thins smoothly down to 60% width at full stretch
  thinExponent: 0.87,

  // Card dimensions (~40% larger than original)
  cardWidth: 3.6,
  cardHeight: 5.4,
  cardThick: 0.1,
  clipHeight: 0.28,
  cardAttachY: 2.82, // clip attachment point in card local space

  // Velocity caps & clean rest sleep
  maxLinSpeed: 10.0, // world units / s
  maxAngSpeed: 4.5, // rad / s
  sleepLinThreshold: 0.22,
  sleepAngThreshold: 0.18,
  sleepDistThreshold: 0.18,
  sleepHoldSeconds: 0.18,

  // Phone tilt (OFF until user taps Enable tilt; ignores < 3° jitter)
  tiltMaxDeg: 35,
  tiltDeadzoneDeg: 3,
  tiltSmooth: 6.5,
} as const;

const TEX_W = 1280;
const TEX_H = 1920;
const LOADED_REST_LENGTH =
  LANYARD_CONFIG.unloadedRestLength +
  (LANYARD_CONFIG.cardMass * Math.abs(LANYARD_CONFIG.gravity)) / LANYARD_CONFIG.springStiffness;
const MAX_ROPE_LENGTH = LOADED_REST_LENGTH * LANYARD_CONFIG.maxStretchRatio;
const BAND_DAMPING =
  LANYARD_CONFIG.dampingRatio *
  2 *
  Math.sqrt(LANYARD_CONFIG.springStiffness * LANYARD_CONFIG.cardMass);

export interface LanyardCanvasProps {
  flipped: boolean;
  onToggleFlip: () => void;
  resetSignal: number;
  inView: boolean;
  tiltEnabled: boolean;
  reducedMotion: boolean;
  onTelemetry?: (speed: number, angSpeed: number, sleeping: boolean, dist: number) => void;
}

/** Procedural violet + coral woven band texture with crisp ticks that elongate on stretch */
function makeStrapTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#5b3df5';
  ctx.fillRect(0, 0, c.width, c.height);

  // MeshLine maps U along length and V across width
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  for (let x = 0; x < c.width; x += 32) {
    ctx.fillRect(x, 6, 4, 18);
    ctx.fillRect(x, c.height - 24, 4, 18);
  }
  ctx.fillStyle = 'rgba(5,5,5,0.22)';
  for (let x = 16; x < c.width; x += 32) {
    ctx.fillRect(x, 0, 3, c.height);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  for (let y = 0; y < c.height; y += 16) {
    ctx.fillRect(0, y, c.width, 2);
  }

  // Continuous coral center stripe running lengthwise
  ctx.fillStyle = '#ff5c39';
  ctx.fillRect(0, c.height * 0.38, c.width, c.height * 0.24);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/** Crisp 1280×1920 front card texture */
function makeFrontTextureCanvas(img: HTMLImageElement | null) {
  const c = document.createElement('canvas');
  c.width = TEX_W;
  c.height = TEX_H;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  ctx.fillStyle = '#fafaf7';
  ctx.fillRect(0, 0, TEX_W, TEX_H);

  ctx.fillStyle = '#050505';
  ctx.fillRect(0, 0, TEX_W, 256);
  ctx.fillStyle = '#ff5c39';
  ctx.fillRect(0, 240, TEX_W, 18);

  ctx.fillStyle = '#fafaf7';
  ctx.fillRect(TEX_W / 2 - 114, 56, 228, 36);

  ctx.fillStyle = '#fafaf7';
  ctx.font = '800 60px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('LPU · B.TECH CSE', TEX_W / 2, 192);

  const bx = 152;
  const by = 336;
  const bw = TEX_W - 304;
  const bh = 864;
  ctx.fillStyle = '#5b3df5';
  ctx.fillRect(bx, by, bw, bh);

  if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
    const scale = Math.min((bw - 24) / img.naturalWidth, (bh - 16) / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, (TEX_W - dw) / 2, by + bh - dh, dw, dh);
  }

  ctx.fillStyle = '#0d0d0d';
  ctx.textAlign = 'center';
  ctx.font = '800 108px "JetBrains Mono", monospace';
  ctx.fillText('SUMIT PATEL', TEX_W / 2, 1364);

  ctx.fillStyle = '#5b3df5';
  ctx.font = '800 52px "JetBrains Mono", monospace';
  ctx.fillText('CODE -> UI DEVELOPER', TEX_W / 2, 1456);

  ctx.fillStyle = '#0d0d0d';
  ctx.fillRect(152, 1526, TEX_W - 304, 7);

  ctx.font = '800 50px "JetBrains Mono", monospace';
  ctx.fillText(`CGPA ${PROFILE.cgpa} · 2025-2029`, TEX_W / 2, 1622);

  ctx.fillStyle = '#050505';
  ctx.fillRect(256, 1690, TEX_W - 512, 118);
  ctx.fillStyle = '#5ee7ff';
  ctx.font = '800 52px "JetBrains Mono", monospace';
  ctx.fillText(`@${PROFILE.githubUsername}`, TEX_W / 2, 1768);

  return c;
}

/** Crisp 1280×1920 back card texture */
function makeBackTextureCanvas() {
  const c = document.createElement('canvas');
  c.width = TEX_W;
  c.height = TEX_H;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  ctx.fillStyle = '#050505';
  ctx.fillRect(0, 0, TEX_W, TEX_H);

  ctx.fillStyle = '#5b3df5';
  ctx.fillRect(0, 0, TEX_W, 256);
  ctx.fillStyle = '#fafaf7';
  ctx.fillRect(TEX_W / 2 - 114, 56, 228, 36);
  ctx.font = '800 60px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('CONTACT', TEX_W / 2, 192);

  ctx.textAlign = 'left';
  const rows: Array<[string, string, string]> = [
    ['EMAIL', PROFILE.email, '#ffe66d'],
    ['GITHUB', `github.com/${PROFILE.githubUsername}`, '#5ee7ff'],
    ['LINKEDIN', 'sumit-patel-79a28937a', '#ff6ac1'],
    ['CAMPUS', PROFILE.university, '#e8e8e8'],
    ['LOCATION', PROFILE.location, '#e8e8e8'],
  ];

  let y = 446;
  for (const [k, v, col] of rows) {
    ctx.fillStyle = '#b8b8b8';
    ctx.font = '800 42px "JetBrains Mono", monospace';
    ctx.fillText(k, 108, y);
    ctx.fillStyle = col;
    ctx.font = '800 50px "JetBrains Mono", monospace';
    ctx.fillText(v, 108, y + 76);
    ctx.fillStyle = 'rgba(232,232,232,0.22)';
    ctx.fillRect(108, y + 132, TEX_W - 216, 4);
    y += 238;
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#b8b8b8';
  ctx.font = '400 44px "JetBrains Mono", monospace';
  ctx.fillText('Drag to swing · Click to flip', TEX_W / 2, 1796);

  return c;
}

function normalizeAngle(a: number) {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

interface BandProps {
  flipped: boolean;
  onToggleFlip: () => void;
  resetSignal: number;
  reducedMotion: boolean;
  wakeSignalRef: React.MutableRefObject<number>;
  onTelemetry?: (speed: number, angSpeed: number, sleeping: boolean, dist: number) => void;
}

function SingleElasticLanyard({
  flipped,
  onToggleFlip,
  resetSignal,
  reducedMotion,
  wakeSignalRef,
  onTelemetry,
}: BandProps) {
  const { gl, camera, viewport, size } = useThree();
  const fixed = useRef<RapierRigidBody>(null);
  const card = useRef<RapierRigidBody>(null);
  const [dragged, setDragged] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [assets, setAssets] = useState<{ img: HTMLImageElement | null; ready: boolean }>({
    img: null,
    ready: false,
  });

  // Fixed anchor hidden cleanly above the top edge of the Contact canvas
  const anchorY = camera.position.y + viewport.height / 2 + 0.5;
  const restCardY = anchorY - LOADED_REST_LENGTH - LANYARD_CONFIG.cardAttachY;

  const math = useMemo(
    () => ({
      anchor: new THREE.Vector3(0, anchorY, 0),
      clipOff: new THREE.Vector3(0, LANYARD_CONFIG.cardAttachY, 0),
      clipWorld: new THREE.Vector3(),
      cardPos: new THREE.Vector3(),
      d: new THREE.Vector3(),
      n: new THREE.Vector3(),
      vCenter: new THREE.Vector3(),
      angVel: new THREE.Vector3(),
      vClip: new THREE.Vector3(),
      rCross: new THREE.Vector3(),
      imp: new THREE.Vector3(),
      ctrl1: new THREE.Vector3(),
      ctrl2: new THREE.Vector3(),
      quat: new THREE.Quaternion(),
      euler: new THREE.Euler(0, 0, 0, 'YXZ'),
      hit: new THREE.Vector3(),
      dragPlane: new THREE.Plane(new THREE.Vector3(0, 0, 1), 0),
      raycaster: new THREE.Raycaster(),
      ndc: new THREE.Vector2(),
      grabOffset: new THREE.Vector3(),
      lastTarget: new THREE.Vector3(),
      estVel: new THREE.Vector3(),
      curve: new THREE.CatmullRomCurve3(
        [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()],
        false,
        'chordal'
      ),
      moved: false,
      startClientX: 0,
      startClientY: 0,
      pendingThrow: false,
      throwVel: new THREE.Vector3(),
      flipActive: false,
      stillTimer: 0,
      lastWakeSeen: 0,
      lastTelTime: 0,
      elapsed: 0,
      initializedRest: false,
    }),
    []
  );
  math.anchor.set(0, anchorY, 0);

  const lineGeo = useMemo(() => new MeshLineGeometry(), []);
  const strapTex = useMemo(() => makeStrapTexture(), []);
  const maxAniso = useMemo(() => gl.capabilities.getMaxAnisotropy(), [gl]);
  const lineMat = useMemo(
    () =>
      new MeshLineMaterial({
        resolution: new THREE.Vector2(Math.max(1, size.width), Math.max(1, size.height)),
        lineWidth: LANYARD_CONFIG.baseLineWidth,
        sizeAttenuation: 1,
        useMap: 1,
        map: strapTex,
        repeat: new THREE.Vector2(3, 1),
        color: '#ffffff',
        opacity: 1,
      }),
    [strapTex]
  );

  useEffect(() => {
    lineMat.resolution.set(Math.max(1, size.width), Math.max(1, size.height));
  }, [lineMat, size.width, size.height]);

  useEffect(() => {
    let active = true;
    const imgPromise = new Promise<HTMLImageElement | null>((resolve) => {
      const i = new Image();
      i.crossOrigin = 'anonymous';
      i.src = PROFILE.portrait;
      i.onload = () => {
        if (typeof i.decode === 'function') {
          i.decode().then(() => resolve(i)).catch(() => resolve(i));
        } else {
          resolve(i);
        }
      };
      i.onerror = () => resolve(null);
    });
    const fontsPromise =
      typeof document !== 'undefined' && document.fonts
        ? Promise.allSettled([
            document.fonts.load('400 44px "JetBrains Mono"'),
            document.fonts.load('800 60px "JetBrains Mono"'),
            document.fonts.ready,
          ])
        : Promise.resolve();

    Promise.all([imgPromise, fontsPromise]).then(([img]) => {
      if (active) setAssets({ img, ready: true });
    });
    return () => {
      active = false;
    };
  }, []);

  const frontTex = useMemo(() => {
    const t = new THREE.CanvasTexture(makeFrontTextureCanvas(assets.ready ? assets.img : null));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAniso;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  }, [assets, maxAniso]);

  const backTex = useMemo(() => {
    const t = new THREE.CanvasTexture(makeBackTextureCanvas());
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAniso;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  }, [assets.ready, maxAniso]);

  useEffect(() => {
    strapTex.anisotropy = maxAniso;
  }, [strapTex, maxAniso]);

  useEffect(() => {
    return () => {
      lineGeo.dispose();
      lineMat.dispose();
      strapTex.dispose();
      frontTex.dispose();
      backTex.dispose();
    };
  }, [lineGeo, lineMat, strapTex, frontTex, backTex]);

  // Safety hard rope cap at 1.8x loaded resting length directly from fixed anchor to card clip
  useRopeJoint(fixed, card, [[0, 0, 0], [0, LANYARD_CONFIG.cardAttachY, 0], MAX_ROPE_LENGTH]);

  // Cursor hint
  useEffect(() => {
    gl.domElement.style.cursor = dragged ? 'grabbing' : hovered ? 'grab' : 'default';
  }, [gl, dragged, hovered]);

  // Helper to place the card instantaneously at exact sleeping rest
  const snapToRest = (targetFlipped: boolean) => {
    if (!card.current) return;
    card.current.setTranslation({ x: 0, y: restCardY, z: 0 }, false);
    const q = math.quat.setFromEuler(math.euler.set(0, targetFlipped ? Math.PI : 0, 0, 'YXZ'));
    card.current.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, false);
    card.current.setLinvel({ x: 0, y: 0, z: 0 }, false);
    card.current.setAngvel({ x: 0, y: 0, z: 0 }, false);
    card.current.resetForces(true);
    card.current.resetTorques(true);
    card.current.sleep();
    math.stillTimer = 0;
    math.flipActive = false;
    math.pendingThrow = false;
    math.estVel.set(0, 0, 0);
  };

  // Start completely still on initial mount
  useEffect(() => {
    if (!card.current || math.initializedRest) return;
    math.initializedRest = true;
    snapToRest(flipped);
  });

  // Reset returns card to rest instantly with zero speed
  useEffect(() => {
    if (resetSignal === 0) return;
    snapToRest(flipped);
  }, [resetSignal]);

  // Flip button starts one finite flip transition (no permanent forced rotation)
  const prevFlipRef = useRef(flipped);
  useEffect(() => {
    if (prevFlipRef.current === flipped) return;
    prevFlipRef.current = flipped;
    if (reducedMotion) {
      snapToRest(flipped);
      return;
    }
    math.flipActive = true;
    math.stillTimer = 0;
    card.current?.wakeUp();
  }, [flipped, reducedMotion]);

  // Fixed 1/120s physics step using impulses (ZERO addForce accumulation, pull-only elastic band!)
  useBeforePhysicsStep(() => {
    const body = card.current;
    if (!body || reducedMotion || dragged) return;
    if (body.isSleeping() && !math.flipActive) return;

    const dt = LANYARD_CONFIG.timeStep;
    const p = body.translation();
    const r = body.rotation();
    const lv = body.linvel();
    const av = body.angvel();

    math.cardPos.set(p.x, p.y, p.z);
    math.quat.set(r.x, r.y, r.z, r.w);
    math.vCenter.set(lv.x, lv.y, lv.z);
    math.angVel.set(av.x, av.y, av.z);

    // Exact world-space clip position & velocity
    math.clipOff.set(0, LANYARD_CONFIG.cardAttachY, 0).applyQuaternion(math.quat);
    math.clipWorld.copy(math.cardPos).add(math.clipOff);
    math.rCross.crossVectors(math.angVel, math.clipOff);
    math.vClip.copy(math.vCenter).add(math.rCross);

    // Pull-only elastic impulse (ONLY when dist > unloadedRestLength — NEVER pushes!)
    math.d.copy(math.clipWorld).sub(math.anchor);
    const dist = math.d.length();
    if (dist > LANYARD_CONFIG.unloadedRestLength && dist > 1e-5) {
      math.n.copy(math.d).divideScalar(dist);
      const stretch = dist - LANYARD_CONFIG.unloadedRestLength;
      const vAlong = math.vClip.dot(math.n);
      const fMag = Math.max(0, LANYARD_CONFIG.springStiffness * stretch + BAND_DAMPING * vAlong);
      if (fMag > 0) {
        math.imp.copy(math.n).multiplyScalar(-fMag * dt);
        body.applyImpulseAtPoint(
          { x: math.imp.x, y: math.imp.y, z: math.imp.z },
          { x: math.clipWorld.x, y: math.clipWorld.y, z: math.clipWorld.z },
          false
        );
      }
    }

    // Gentle flat-card lateral air drag (impulse scaled by dt) so wide flicks settle cleanly <= 3s
    if (LANYARD_CONFIG.lateralAirDrag > 0) {
      const kAir = -LANYARD_CONFIG.lateralAirDrag * LANYARD_CONFIG.cardMass * dt;
      body.applyImpulse({ x: math.vCenter.x * kAir, y: 0, z: math.vCenter.z * kAir }, false);
    }

    // One-shot Flip spring ONLY while flipActive is true (turns off once settled)
    if (math.flipActive) {
      math.euler.setFromQuaternion(math.quat, 'YXZ');
      const targetYaw = flipped ? Math.PI : 0;
      const yawErr = normalizeAngle(targetYaw - math.euler.y);
      const yawImp = (yawErr * 14.0 - math.angVel.y * 4.5) * dt;
      body.applyTorqueImpulse({ x: 0, y: yawImp, z: 0 }, false);
      if (Math.abs(yawErr) < 0.025 && Math.abs(math.angVel.y) < 0.08) {
        math.flipActive = false;
      }
    }

    // Cap linear & angular velocity every physics step (no launching/looping)
    const lvAfter = body.linvel();
    const lSpeed = Math.hypot(lvAfter.x, lvAfter.y, lvAfter.z);
    if (lSpeed > LANYARD_CONFIG.maxLinSpeed) {
      const s = LANYARD_CONFIG.maxLinSpeed / lSpeed;
      body.setLinvel({ x: lvAfter.x * s, y: lvAfter.y * s, z: lvAfter.z * s }, false);
    }
    const avAfter = body.angvel();
    const aSpeed = Math.hypot(avAfter.x, avAfter.y, avAfter.z);
    if (aSpeed > LANYARD_CONFIG.maxAngSpeed) {
      const s = LANYARD_CONFIG.maxAngSpeed / aSpeed;
      body.setAngvel({ x: avAfter.x * s, y: avAfter.y * s, z: avAfter.z * s }, false);
    }

    // Clean sleep settlement check (zero residual jitter after ~2.5s)
    const nearRest =
      lSpeed < LANYARD_CONFIG.sleepLinThreshold &&
      aSpeed < LANYARD_CONFIG.sleepAngThreshold &&
      Math.abs(dist - LOADED_REST_LENGTH) < LANYARD_CONFIG.sleepDistThreshold &&
      Math.abs(math.clipWorld.x) < 0.14 &&
      !math.flipActive;
    if (nearRest) {
      math.stillTimer += dt;
      if (math.stillTimer >= LANYARD_CONFIG.sleepHoldSeconds) {
        snapToRest(flipped);
      }
    } else {
      math.stillTimer = 0;
    }
  });

  // Pointer drag tracking + conditional scroll blocking ONLY during card drag
  useEffect(() => {
    const dom = gl.domElement;

    const onMove = (e: PointerEvent) => {
      if (!dragged) return;
      if (Math.hypot(e.clientX - math.startClientX, e.clientY - math.startClientY) > 6) {
        math.moved = true;
      }
      const rect = dom.getBoundingClientRect();
      math.ndc.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
    };

    const onTouchMove = (e: TouchEvent) => {
      if (dragged) e.preventDefault();
    };

    const onUp = (e: PointerEvent) => {
      if (!dragged) return;
      setDragged(false);
      dom.style.touchAction = 'pan-y';
      try {
        if (dom.hasPointerCapture(e.pointerId)) {
          dom.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore synthetic release
      }
      if (!math.moved) {
        onToggleFlip();
        return;
      }
      // Cap throw speed on release
      math.throwVel.copy(math.estVel);
      const maxS = LANYARD_CONFIG.maxLinSpeed * 0.72;
      if (math.throwVel.length() > maxS) {
        math.throwVel.setLength(maxS);
      }
      math.pendingThrow = true;
      math.stillTimer = 0;
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    dom.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      dom.removeEventListener('touchmove', onTouchMove);
    };
  }, [gl, dragged, math, onToggleFlip]);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, LANYARD_CONFIG.maxFrameDt);
    math.elapsed += dt;
    const body = card.current;
    if (!body) return;

    // Wake body ONLY if user-enabled phone tilt shifted > 3 degrees
    if (wakeSignalRef.current !== math.lastWakeSeen) {
      math.lastWakeSeen = wakeSignalRef.current;
      math.stillTimer = 0;
      body.wakeUp();
    }

    // Apply capped throw velocity on first dynamic frame after drag release
    if (math.pendingThrow && !dragged) {
      math.pendingThrow = false;
      body.wakeUp();
      body.setLinvel({ x: math.throwVel.x, y: math.throwVel.y, z: 0 }, true);
    }

    // Kinematic drag following exact grab offset with progressive rubber pull curve
    if (dragged && !reducedMotion) {
      math.raycaster.setFromCamera(math.ndc, state.camera);
      math.raycaster.ray.intersectPlane(math.dragPlane, math.hit);

      let tx = math.hit.x - math.grabOffset.x;
      let ty = math.hit.y - math.grabOffset.y;

      // Progressive soft rubber resistance past loaded resting length (no sudden wall)
      const rawDx = tx;
      const rawDy = ty + LANYARD_CONFIG.cardAttachY - anchorY;
      const rawDist = Math.hypot(rawDx, rawDy);
      if (rawDist > LOADED_REST_LENGTH && rawDist > 1e-4) {
        const span = MAX_ROPE_LENGTH - LOADED_REST_LENGTH;
        const norm = (rawDist - LOADED_REST_LENGTH) / span;
        const effDist = LOADED_REST_LENGTH + span * Math.tanh(norm * 1.15);
        const s = effDist / rawDist;
        tx = rawDx * s;
        ty = anchorY + rawDy * s - LANYARD_CONFIG.cardAttachY;
      }

      // Keep card inside visible screen edges
      const halfW = LANYARD_CONFIG.cardWidth * 0.46;
      const halfH = LANYARD_CONFIG.cardHeight * 0.48;
      const minX = -viewport.width / 2 + halfW;
      const maxX = viewport.width / 2 - halfW;
      const minY = state.camera.position.y - viewport.height / 2 + halfH + 0.08;
      const maxY = anchorY - LANYARD_CONFIG.cardAttachY * 0.5;
      tx = Math.max(minX, Math.min(maxX, tx));
      ty = Math.max(minY, Math.min(maxY, ty));

      const elapsed = Math.max(0.016, dt);
      const instVx = (tx - math.lastTarget.x) / elapsed;
      const instVy = (ty - math.lastTarget.y) / elapsed;
      math.estVel.x = math.estVel.x * 0.65 + instVx * 0.35;
      math.estVel.y = math.estVel.y * 0.65 + instVy * 0.35;
      math.lastTarget.set(tx, ty, 0);

      body.wakeUp();
      body.setNextKinematicTranslation({ x: tx, y: ty, z: 0 });
    }

    // Update single smooth Catmull-Rom curve directly between fixed anchor & card clip
    const p = body.translation();
    const r = body.rotation();
    math.cardPos.set(p.x, p.y, p.z);
    math.quat.set(r.x, r.y, r.z, r.w);
    math.clipOff.set(0, LANYARD_CONFIG.cardAttachY, 0).applyQuaternion(math.quat);
    math.clipWorld.copy(math.cardPos).add(math.clipOff);

    math.d.copy(math.clipWorld).sub(math.anchor);
    const dist = math.d.length();
    const slack = Math.max(0, LOADED_REST_LENGTH - dist);

    // Smooth curve bends gently when slack or moving, straightens cleanly when taut
    math.ctrl1.copy(math.anchor).lerp(math.clipWorld, 0.33);
    math.ctrl2.copy(math.anchor).lerp(math.clipWorld, 0.67);
    if (slack > 0.01) {
      const sag = Math.min(0.9, slack * 0.55);
      math.ctrl1.x += sag * 0.55;
      math.ctrl1.y -= sag * 0.2;
      math.ctrl2.x += sag * 0.65;
      math.ctrl2.y -= sag * 0.25;
    }

    math.curve.points[0].copy(math.clipWorld);
    math.curve.points[1].copy(math.ctrl2);
    math.curve.points[2].copy(math.ctrl1);
    math.curve.points[3].copy(math.anchor);
    lineGeo.setPoints(math.curve.getPoints(LANYARD_CONFIG.curveSamples));

    // Thin smoothly down to 60% width as band stretches beyond loaded resting length
    const stretchRatio = Math.max(0.96, dist / LOADED_REST_LENGTH);
    const widthFactor = Math.max(
      LANYARD_CONFIG.minWidthFactor,
      Math.min(1.02, 1 / Math.pow(stretchRatio, LANYARD_CONFIG.thinExponent))
    );
    lineMat.lineWidth = LANYARD_CONFIG.baseLineWidth * widthFactor;

    // Emit lightweight telemetry every ~100ms (used for data attributes / verification)
    if (onTelemetry && math.elapsed - math.lastTelTime > 0.1) {
      math.lastTelTime = math.elapsed;
      const lv = body.linvel();
      const av = body.angvel();
      onTelemetry(
        Math.hypot(lv.x, lv.y, lv.z),
        Math.hypot(av.x, av.y, av.z),
        body.isSleeping(),
        dist
      );
    }
  });

  return (
    <>
      {/* Fixed anchor hidden above top edge */}
      <RigidBody ref={fixed} position={[0, anchorY, 0]} type="fixed" colliders={false} />

      {/* Single hanging card body — no free-moving middle bodies that can kink */}
      <RigidBody
        ref={card}
        position={[0, restCardY, 0]}
        type={dragged ? 'kinematicPosition' : 'dynamic'}
        canSleep
        colliders={false}
        linearDamping={LANYARD_CONFIG.linearDamping}
        angularDamping={LANYARD_CONFIG.angularDamping}
      >
        <CuboidCollider
          args={[
            LANYARD_CONFIG.cardWidth / 2,
            LANYARD_CONFIG.cardHeight / 2,
            LANYARD_CONFIG.cardThick / 2,
          ]}
          mass={LANYARD_CONFIG.cardMass}
        />

        <group
          onPointerOver={() => setHovered(true)}
          onPointerOut={() => setHovered(false)}
          onPointerDown={(e) => {
            e.stopPropagation();
            if (!card.current || reducedMotion) return;
            const dom = gl.domElement;
            math.moved = false;
            math.startClientX = e.clientX;
            math.startClientY = e.clientY;
            dom.style.touchAction = 'none';
            try {
              dom.setPointerCapture(e.pointerId);
            } catch {
              // Ignore synthetic events
            }
            const rect = dom.getBoundingClientRect();
            math.ndc.set(
              ((e.clientX - rect.left) / rect.width) * 2 - 1,
              -((e.clientY - rect.top) / rect.height) * 2 + 1
            );
            const t = card.current.translation();
            math.grabOffset.set(e.point.x - t.x, e.point.y - t.y, 0);
            math.lastTarget.set(t.x, t.y, 0);
            math.estVel.set(0, 0, 0);
            math.pendingThrow = false;
            math.stillTimer = 0;
            setDragged(true);
          }}
        >
          {/* Metal clip locked at top of card */}
          <mesh position={[0, LANYARD_CONFIG.cardAttachY - 0.04, 0]}>
            <boxGeometry args={[0.68, LANYARD_CONFIG.clipHeight, 0.16]} />
            <meshStandardMaterial color="#e8e8e8" metalness={0.82} roughness={0.22} />
          </mesh>

          {/* Dark card body rim */}
          <mesh>
            <boxGeometry
              args={[
                LANYARD_CONFIG.cardWidth + 0.04,
                LANYARD_CONFIG.cardHeight + 0.04,
                LANYARD_CONFIG.cardThick,
              ]}
            />
            <meshStandardMaterial color="#0d0d0d" roughness={0.38} />
          </mesh>

          {/* Front face: 1280×1920 sRGB, zero tone mapping */}
          <mesh position={[0, 0, LANYARD_CONFIG.cardThick / 2 + 0.004]}>
            <planeGeometry args={[LANYARD_CONFIG.cardWidth, LANYARD_CONFIG.cardHeight]} />
            <meshBasicMaterial map={frontTex} toneMapped={false} />
          </mesh>

          {/* Back face: 1280×1920 sRGB, zero tone mapping */}
          <mesh
            position={[0, 0, -(LANYARD_CONFIG.cardThick / 2 + 0.004)]}
            rotation={[0, Math.PI, 0]}
          >
            <planeGeometry args={[LANYARD_CONFIG.cardWidth, LANYARD_CONFIG.cardHeight]} />
            <meshBasicMaterial map={backTex} toneMapped={false} />
          </mesh>
        </group>
      </RigidBody>

      {/* Single smooth curved MeshLine band */}
      <mesh geometry={lineGeo} material={lineMat} frustumCulled={false} />
    </>
  );
}

/**
 * Phone tilt (deviceorientation):
 * - OFF until user explicitly taps Enable tilt
 * - Ignores tilt changes under 3 degrees so card never wakes from micro-noise
 */
function useTiltedGravity(tiltEnabled: boolean, reducedMotion: boolean) {
  const [gravity, setGravity] = useState<[number, number, number]>([
    0,
    LANYARD_CONFIG.gravity,
    0,
  ]);
  const wakeSignalRef = useRef(0);

  useEffect(() => {
    if (!tiltEnabled || reducedMotion || typeof window === 'undefined') {
      setGravity([0, LANYARD_CONFIG.gravity, 0]);
      return;
    }

    let neutralBeta: number | null = null;
    let neutralGamma: number | null = null;
    let lastTiltXDeg = 0;
    let lastTiltZDeg = 0;
    let curX = 0;
    let curY: number = LANYARD_CONFIG.gravity;
    let curZ = 0;
    let targetX = 0;
    let targetY: number = LANYARD_CONFIG.gravity;
    let targetZ = 0;
    let raf = 0;
    let lastT = performance.now();

    const onOrient = (e: DeviceOrientationEvent) => {
      if (e.beta == null || e.gamma == null) return;
      if (neutralBeta === null || neutralGamma === null) {
        neutralBeta = e.beta;
        neutralGamma = e.gamma;
        return;
      }

      const dBeta = e.beta - neutralBeta;
      const dGamma = e.gamma - neutralGamma;

      const angle =
        typeof screen !== 'undefined' && screen.orientation
          ? screen.orientation.angle
          : ((window as unknown as { orientation?: number }).orientation ?? 0);

      let tiltX = dGamma;
      let tiltZ = dBeta;
      if (angle === 90) {
        tiltX = dBeta;
        tiltZ = -dGamma;
      } else if (angle === -90 || angle === 270) {
        tiltX = -dBeta;
        tiltZ = dGamma;
      } else if (angle === 180) {
        tiltX = -dGamma;
        tiltZ = -dBeta;
      }

      // Ignore changes under 3 degrees
      if (
        Math.abs(tiltX - lastTiltXDeg) < LANYARD_CONFIG.tiltDeadzoneDeg &&
        Math.abs(tiltZ - lastTiltZDeg) < LANYARD_CONFIG.tiltDeadzoneDeg
      ) {
        return;
      }
      lastTiltXDeg = tiltX;
      lastTiltZDeg = tiltZ;

      const maxRad = (LANYARD_CONFIG.tiltMaxDeg * Math.PI) / 180;
      const rx = Math.max(-maxRad, Math.min(maxRad, (tiltX * Math.PI) / 180));
      const rz = Math.max(-maxRad, Math.min(maxRad, (tiltZ * Math.PI) / 180));
      const g = Math.abs(LANYARD_CONFIG.gravity);

      targetX = Math.sin(rx) * g;
      targetZ = Math.sin(rz) * g * 0.45;
      targetY = -Math.max(
        g * 0.72,
        Math.sqrt(Math.max(1, g * g - targetX * targetX - targetZ * targetZ))
      );
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;
      const k = 1 - Math.exp(-LANYARD_CONFIG.tiltSmooth * dt);
      const nx = curX + (targetX - curX) * k;
      const ny = curY + (targetY - curY) * k;
      const nz = curZ + (targetZ - curZ) * k;
      if (Math.hypot(nx - curX, ny - curY, nz - curZ) > 0.25) {
        curX = nx;
        curY = ny;
        curZ = nz;
        wakeSignalRef.current += 1;
        setGravity([curX, curY, curZ]);
      }
      raf = requestAnimationFrame(tick);
    };

    window.addEventListener('deviceorientation', onOrient, { passive: true });
    raf = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener('deviceorientation', onOrient);
      cancelAnimationFrame(raf);
    };
  }, [tiltEnabled, reducedMotion]);

  return { gravity, wakeSignalRef };
}

export default function LanyardCanvas(props: LanyardCanvasProps) {
  const [fallback, setFallback] = useState(false);
  const { gravity, wakeSignalRef } = useTiltedGravity(props.tiltEnabled, props.reducedMotion);

  if (fallback) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <button
          type="button"
          onClick={props.onToggleFlip}
          className="w-80 cursor-pointer border border-[#e8e8e8]/30 bg-[#fafaf7] p-6 text-center text-[#0d0d0d]"
        >
          <img
            src={PROFILE.portrait}
            alt="Sumit Patel"
            className="mx-auto h-52 w-52 bg-[#5b3df5] object-contain object-bottom"
          />
          <p className="mt-4 text-xl font-extrabold">SUMIT PATEL</p>
          <p className="text-sm font-bold text-[#5b3df5]">CGPA {PROFILE.cgpa}</p>
        </button>
      </div>
    );
  }

  return (
    <Canvas
      dpr={Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2)}
      frameloop={props.inView ? 'always' : 'demand'}
      camera={{ position: [0, -0.35, 13.0], fov: 48 }}
      gl={{
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
        toneMapping: THREE.NoToneMapping,
      }}
      onCreated={({ gl }) => {
        gl.domElement.style.touchAction = 'pan-y';
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          setFallback(true);
        });
      }}
      style={{ width: '100%', height: '100%', touchAction: 'pan-y' }}
    >
      <ambientLight intensity={1.35} />
      <directionalLight position={[4, 5, 6]} intensity={1.2} />
      <directionalLight position={[-4, -2, 3]} intensity={0.45} color="#ff5c39" />
      <Physics
        gravity={gravity}
        timeStep={LANYARD_CONFIG.timeStep}
        interpolate
        paused={!props.inView || props.reducedMotion}
      >
        <SingleElasticLanyard
          flipped={props.flipped}
          onToggleFlip={props.onToggleFlip}
          resetSignal={props.resetSignal}
          reducedMotion={props.reducedMotion}
          wakeSignalRef={wakeSignalRef}
          onTelemetry={props.onTelemetry}
        />
      </Physics>
    </Canvas>
  );
}
