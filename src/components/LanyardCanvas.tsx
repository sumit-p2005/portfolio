import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, extend, useFrame, useThree } from '@react-three/fiber';
import {
  BallCollider,
  CuboidCollider,
  Physics,
  RapierRigidBody,
  RigidBody,
  useBeforePhysicsStep,
  useRopeJoint,
  useSphericalJoint,
} from '@react-three/rapier';
import { MeshLineGeometry, MeshLineMaterial } from 'meshline';
import * as THREE from 'three';
import { PROFILE } from '../data/portfolio';

extend({ MeshLineGeometry, MeshLineMaterial });

/**
 * Single tuning config for the Rapier + MeshLine ID card simulation.
 */
export const LANYARD_CONFIG = {
  // Physics solver
  gravity: -30,
  damping: 1.8, // linear & angular damping on dynamic bodies
  timeStep: 1 / 60, // fixed timestep with interpolation enabled

  // Strap geometry & elastic limits
  segmentRest: 1.05, // 3 segments -> 3.15 resting total (~185px visible), 1.8x -> 5.67 (~365px visible)
  maxStretch: 1.8, // hard rope limit at 1.8x resting length per segment
  springStiffness: 26, // softer rubber spring-damper forces (pre-loaded for 0 rest sag!)
  springDamping: 2.2, // lively 2-3 bounce decay
  rubberProgressive: 2.4, // pull gets gradually harder as stretch nears 1.8x
  curveSamples: 36,
  baseLineWidth: 0.62,
  minWidthFactor: 0.6, // band thins down to ~60% width at 1.8x stretch
  thinExponent: 0.87, // 1 / 1.8^0.87 ≈ 0.60

  // Body masses (exact so pre-loaded rest tension gives zero gravity sag)
  chainMass: 0.15,
  cardMass: 1.6,

  // Card dimensions (~40% larger than original 2.76 × 4.12)
  cardWidth: 3.6,
  cardHeight: 5.4,
  cardThick: 0.1,
  clipHeight: 0.28,
  cardAttachY: 2.82, // spherical joint anchor in card local space

  // Throw & orientation safety caps
  maxThrowSpeed: 10.5, // world units / s
  maxThrowSpin: 5.0, // rad / s
  selfRightStrength: 3.2, // soft torque aligning card toward front/back face
  flipTorqueGain: 7.5,
  idleSwayForce: 0.45,

  // Smooth render lerp for intermediate chain bodies (anti-jitter)
  lerpMinSpeed: 12,
  lerpMaxSpeed: 48,

  // Phone tilt (deviceorientation)
  tiltMaxDeg: 35,
  tiltSmooth: 6.5,
  tiltWakeEpsilon: 0.15,
} as const;

const TEX_W = 1280;
const TEX_H = 1920;
const REST_TOTAL = LANYARD_CONFIG.segmentRest * 3;
const SEG_MAX = LANYARD_CONFIG.segmentRest * LANYARD_CONFIG.maxStretch;

export interface LanyardCanvasProps {
  flipped: boolean;
  onToggleFlip: () => void;
  resetSignal: number;
  inView: boolean;
  tiltEnabled: boolean;
  reducedMotion: boolean;
}

/** Procedural violet + coral woven band texture with visible hash marks that elongate on stretch */
function makeStrapTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#5b3df5';
  ctx.fillRect(0, 0, c.width, c.height);

  // MeshLine maps U along the length and V across the width!
  // Crisp woven tick marks so pattern elongation is unmistakably visible as the band stretches.
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  for (let x = 0; x < c.width; x += 32) {
    ctx.fillRect(x, 6, 4, 18);
    ctx.fillRect(x, c.height - 24, 4, 18);
  }
  ctx.fillStyle = 'rgba(5,5,5,0.24)';
  for (let x = 16; x < c.width; x += 32) {
    ctx.fillRect(x, 0, 3, c.height);
  }

  // Subtle lengthwise sheen lines
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  for (let y = 0; y < c.height; y += 16) {
    ctx.fillRect(0, y, c.width, 2);
  }

  // Continuous coral center stripe running along the full length of the band
  ctx.fillStyle = '#ff5c39';
  ctx.fillRect(0, c.height * 0.38, c.width, c.height * 0.24);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/** Crisp 1280×1920 front card texture (original photo, readable small text) */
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

  // Lanyard slot cutout
  ctx.fillStyle = '#fafaf7';
  ctx.fillRect(TEX_W / 2 - 114, 56, 228, 36);

  ctx.fillStyle = '#fafaf7';
  ctx.font = '800 60px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('LPU · B.TECH CSE', TEX_W / 2, 192);

  // Violet portrait frame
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

interface BandProps {
  flipped: boolean;
  onToggleFlip: () => void;
  resetSignal: number;
  reducedMotion: boolean;
  wakeSignalRef: React.MutableRefObject<number>;
}

function normalizeAngle(a: number) {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

function Band({ flipped, onToggleFlip, resetSignal, reducedMotion, wakeSignalRef }: BandProps) {
  const { gl, camera, viewport, size } = useThree();

  const fixed = useRef<RapierRigidBody>(null);
  const j1 = useRef<RapierRigidBody>(null);
  const j2 = useRef<RapierRigidBody>(null);
  const j3 = useRef<RapierRigidBody>(null);
  const card = useRef<RapierRigidBody>(null);
  const bandMeshRef = useRef<THREE.Mesh<MeshLineGeometry, MeshLineMaterial>>(null);

  const [dragged, setDragged] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [assets, setAssets] = useState<{ img: HTMLImageElement | null; ready: boolean }>({
    img: null,
    ready: false,
  });

  // Hidden anchor positioned cleanly above the top edge of the Contact canvas
  const anchorY = camera.position.y + viewport.height / 2 + 0.55;

  // Scratch vectors (zero per-frame GC)
  const math = useMemo(
    () => ({
      v0: new THREE.Vector3(),
      v1: new THREE.Vector3(),
      v2: new THREE.Vector3(),
      v3: new THREE.Vector3(),
      rayVec: new THREE.Vector3(),
      rayDir: new THREE.Vector3(),
      hit: new THREE.Vector3(),
      dragPlane: new THREE.Plane(new THREE.Vector3(0, 0, 1), 0),
      raycaster: new THREE.Raycaster(),
      ndc: new THREE.Vector2(),
      quat: new THREE.Quaternion(),
      euler: new THREE.Euler(0, 0, 0, 'YXZ'),
      grabOffset: new THREE.Vector3(),
      lastTarget: new THREE.Vector3(),
      estVel: new THREE.Vector3(),
      lerped1: new THREE.Vector3(0, anchorY - LANYARD_CONFIG.segmentRest, 0),
      lerped2: new THREE.Vector3(0, anchorY - LANYARD_CONFIG.segmentRest * 2, 0),
      curve: new THREE.CatmullRomCurve3(
        [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()],
        false,
        'chordal'
      ),
      lastWakeSeen: 0,
      moved: false,
      startClientX: 0,
      startClientY: 0,
      pendingThrow: false,
      throwVel: new THREE.Vector3(),
      lastTime: 0,
      simTime: 0,
    }),
    []
  );

  // MeshLine objects created once and reused cleanly
  const lineGeo = useMemo(() => new MeshLineGeometry(), []);
  const strapTex = useMemo(() => makeStrapTexture(), []);
  const maxAniso = useMemo(() => gl.capabilities.getMaxAnisotropy(), [gl]);

  const lineMat = useMemo(() => {
    const m = new MeshLineMaterial({
      resolution: new THREE.Vector2(Math.max(1, size.width), Math.max(1, size.height)),
      lineWidth: LANYARD_CONFIG.baseLineWidth,
      sizeAttenuation: 1,
      useMap: 1,
      map: strapTex,
      repeat: new THREE.Vector2(3, 1),
      color: '#ffffff',
      opacity: 1,
    });
    return m;
  }, [strapTex]);

  useEffect(() => {
    lineMat.resolution.set(Math.max(1, size.width), Math.max(1, size.height));
  }, [lineMat, size.width, size.height]);

  // Load BOTH fonts and original photo before rendering 1280×1920 textures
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

  // Chain: fixed -> j1 -> j2 -> j3 (hard rope cap at 1.8x rest per segment, custom spring-damper forces below)
  // Card hangs on a spherical joint so it swings and twists freely.
  useRopeJoint(fixed, j1, [[0, 0, 0], [0, 0, 0], SEG_MAX]);
  useRopeJoint(j1, j2, [[0, 0, 0], [0, 0, 0], SEG_MAX]);
  useRopeJoint(j2, j3, [[0, 0, 0], [0, 0, 0], SEG_MAX]);

  useSphericalJoint(j3, card, [
    [0, 0, 0],
    [0, LANYARD_CONFIG.cardAttachY, 0],
  ]);

  // Pre-loaded progressive rubber spring-damper forces applied each exact Rapier physics step:
  // - Holds card at exact resting length with ZERO gravity pre-sag
  // - Pull builds gradually harder as each segment stretches toward 1.8x
  // - Snaps back cleanly with 2-3 lively bounces on release
  useBeforePhysicsStep(() => {
    if (reducedMotion || !fixed.current || !j1.current || !j2.current || !j3.current) return;

    const bodies = [fixed.current, j1.current, j2.current, j3.current];
    const isDynamic = [false, true, true, true];
    const gMag = Math.abs(LANYARD_CONFIG.gravity);
    const segRest = LANYARD_CONFIG.segmentRest;
    const maxSegStretch = segRest * (LANYARD_CONFIG.maxStretch - 1);

    // Clear accumulated user forces before applying fresh step forces
    for (let i = 1; i < bodies.length; i++) {
      bodies[i].resetForces(false);
    }

    // Exact static weight supported by each segment (from bottom up)
    const loadMasses = [
      LANYARD_CONFIG.chainMass * 3 + LANYARD_CONFIG.cardMass, // fixed -> j1
      LANYARD_CONFIG.chainMass * 2 + LANYARD_CONFIG.cardMass, // j1 -> j2
      LANYARD_CONFIG.chainMass * 1 + LANYARD_CONFIG.cardMass, // j2 -> j3
    ];

    for (let i = 0; i < 3; i++) {
      const a = bodies[i];
      const b = bodies[i + 1];
      const pa = a.translation();
      const pb = b.translation();
      const va = a.linvel();
      const vb = b.linvel();

      const dx = pb.x - pa.x;
      const dy = pb.y - pa.y;
      const dz = pb.z - pa.z;
      const dist = Math.hypot(dx, dy, dz) || 1e-5;
      const nx = dx / dist;
      const ny = dy / dist;
      const nz = dz / dist;

      // Slack segment: gentle zero tension so band curves & sags freely
      const stretch = dist - segRest;
      const relVx = vb.x - va.x;
      const relVy = vb.y - va.y;
      const relVz = vb.z - va.z;
      const relVAlong = relVx * nx + relVy * ny + relVz * nz;

      let forceMag = 0;
      if (stretch >= -0.04) {
        // Preload holds the exact resting weight at stretch = 0 (zero rest sag!)
        const preload = loadMasses[i] * gMag;
        const posStretch = Math.max(0, stretch);
        const norm = Math.min(1.5, posStretch / maxSegStretch);
        // Progressive rubber hardening as segment nears 1.8x resting length
        const elastic =
          LANYARD_CONFIG.springStiffness *
          posStretch *
          (1 + norm * norm * LANYARD_CONFIG.rubberProgressive);
        const damper = LANYARD_CONFIG.springDamping * relVAlong;
        forceMag = Math.max(0, preload + elastic + damper);
      }

      if (forceMag > 0) {
        const fx = -nx * forceMag;
        const fy = -ny * forceMag;
        const fz = -nz * forceMag;
        if (isDynamic[i]) {
          a.addForce({ x: -fx, y: -fy, z: -fz }, false);
        }
        if (isDynamic[i + 1]) {
          b.addForce({ x: fx, y: fy, z: fz }, false);
        }
      }
    }

    // Soft lateral self-center on chain when idle so release snaps back smoothly
    if (card.current && !dragged) {
      const cardMass = LANYARD_CONFIG.cardMass;
      const cp = card.current.translation();
      const cv = card.current.linvel();
      card.current.resetForces(false);
      // Very gentle centering only on small residual horizontal sway
      if (Math.hypot(cv.x, cv.y) < 12) {
        card.current.addForce({ x: -cp.x * cardMass * 0.25, y: 0, z: 0 }, false);
      }
    }
  });

  // Update cursor nicely
  useEffect(() => {
    gl.domElement.style.cursor = dragged ? 'grabbing' : hovered ? 'grab' : 'default';
  }, [gl, dragged, hovered]);

  // Reset button snaps all bodies cleanly to neutral hanging pose
  useEffect(() => {
    if (resetSignal === 0) return;
    const ay = anchorY;
    const sr = LANYARD_CONFIG.segmentRest;
    j1.current?.setTranslation({ x: 0, y: ay - sr, z: 0 }, true);
    j2.current?.setTranslation({ x: 0, y: ay - sr * 2, z: 0 }, true);
    j3.current?.setTranslation({ x: 0, y: ay - sr * 3, z: 0 }, true);
    card.current?.setTranslation(
      { x: 0, y: ay - sr * 3 - LANYARD_CONFIG.cardAttachY, z: 0 },
      true
    );
    const targetQ = math.quat.setFromEuler(
      math.euler.set(0, flipped ? Math.PI : 0, 0, 'YXZ')
    );
    card.current?.setRotation({ x: targetQ.x, y: targetQ.y, z: targetQ.z, w: targetQ.w }, true);
    [j1, j2, j3, card].forEach((ref) => {
      ref.current?.setLinvel({ x: 0, y: 0, z: 0 }, true);
      ref.current?.setAngvel({ x: 0, y: 0, z: 0 }, true);
      ref.current?.wakeUp();
    });
    math.lerped1.set(0, ay - sr, 0);
    math.lerped2.set(0, ay - sr * 2, 0);
  }, [resetSignal, anchorY, flipped, math]);

  // Apply gentle rotational impulse on Flip button toggle
  const prevFlipRef = useRef(flipped);
  useEffect(() => {
    if (prevFlipRef.current === flipped) return;
    prevFlipRef.current = flipped;
    if (reducedMotion) {
      const targetQ = math.quat.setFromEuler(
        math.euler.set(0, flipped ? Math.PI : 0, 0, 'YXZ')
      );
      card.current?.setRotation({ x: targetQ.x, y: targetQ.y, z: targetQ.z, w: targetQ.w }, true);
      card.current?.setAngvel({ x: 0, y: 0, z: 0 }, true);
      return;
    }
    [j1, j2, j3, card].forEach((ref) => ref.current?.wakeUp());
    const dir = flipped ? 1 : -1;
    card.current?.setAngvel({ x: 0, y: dir * 4.2, z: 0 }, true);
  }, [flipped, reducedMotion, math]);

  // Window pointer tracking & conditional scroll blocking ONLY while dragging the card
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
      // Queue capped release velocity to apply once Rapier switches back to dynamic
      const maxS = LANYARD_CONFIG.maxThrowSpeed;
      math.throwVel.copy(math.estVel);
      if (math.throwVel.length() > maxS) {
        math.throwVel.setLength(maxS);
      }
      math.pendingThrow = true;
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
    const dt = Math.min(rawDt, 0.05);
    math.simTime += dt;

    if (!fixed.current || !j1.current || !j2.current || !j3.current || !card.current) return;

    // Wake sleeping bodies if phone gravity tilt changed
    if (wakeSignalRef.current !== math.lastWakeSeen) {
      math.lastWakeSeen = wakeSignalRef.current;
      [j1, j2, j3, card].forEach((ref) => ref.current?.wakeUp());
    }

    // Apply capped throw velocity on first frame after switching back to dynamic
    if (math.pendingThrow && !dragged) {
      math.pendingThrow = false;
      card.current.wakeUp();
      card.current.setLinvel(
        { x: math.throwVel.x, y: math.throwVel.y, z: 0 },
        true
      );
      const av = card.current.angvel();
      card.current.setAngvel(
        {
          x: Math.max(-LANYARD_CONFIG.maxThrowSpin, Math.min(LANYARD_CONFIG.maxThrowSpin, av.x)),
          y: Math.max(-LANYARD_CONFIG.maxThrowSpin, Math.min(LANYARD_CONFIG.maxThrowSpin, av.y)),
          z: Math.max(-LANYARD_CONFIG.maxThrowSpin, Math.min(LANYARD_CONFIG.maxThrowSpin, av.z)),
        },
        true
      );
    }

    // Reduced motion: keep card completely still facing target side
    if (reducedMotion) {
      const sr = LANYARD_CONFIG.segmentRest;
      math.v0.set(0, anchorY, 0);
      math.v1.set(0, anchorY - sr, 0);
      math.v2.set(0, anchorY - sr * 2, 0);
      math.v3.set(0, anchorY - sr * 3, 0);
      math.curve.points[0].copy(math.v0);
      math.curve.points[1].copy(math.v1);
      math.curve.points[2].copy(math.v2);
      math.curve.points[3].copy(math.v3);
      lineGeo.setPoints(math.curve.getPoints(LANYARD_CONFIG.curveSamples));
      lineMat.lineWidth = LANYARD_CONFIG.baseLineWidth;
      return;
    }

    // Kinematic drag following the exact grab offset, clamped only to screen edges
    if (dragged) {
      math.raycaster.setFromCamera(math.ndc, state.camera);
      math.raycaster.ray.intersectPlane(math.dragPlane, math.hit);

      let tx = math.hit.x - math.grabOffset.x;
      let ty = math.hit.y - math.grabOffset.y;

      // Keep card inside visible screen edges (generous bottom pull so 1.8x stretch never clips!)
      const halfW = LANYARD_CONFIG.cardWidth * 0.46;
      const halfH = LANYARD_CONFIG.cardHeight * 0.48;
      const minX = -viewport.width / 2 + halfW;
      const maxX = viewport.width / 2 - halfW;
      const minY = state.camera.position.y - viewport.height / 2 + halfH + 0.08;
      const maxY = anchorY - LANYARD_CONFIG.cardAttachY * 0.5;

      // Progressive rubber pull mapping (feels gradually tighter like rubber, no sudden wall)
      const rawDx = tx;
      const rawDy = ty + LANYARD_CONFIG.cardAttachY - anchorY;
      const maxDist = REST_TOTAL * LANYARD_CONFIG.maxStretch;
      const rawDist = Math.hypot(rawDx, rawDy);
      if (rawDist > REST_TOTAL && rawDist > 1e-4) {
        const span = maxDist - REST_TOTAL;
        const norm = (rawDist - REST_TOTAL) / span;
        // Soft tanh saturation smoothly approaches 1.8x resting length
        const effDist = REST_TOTAL + span * Math.tanh(norm * 1.15);
        const s = effDist / rawDist;
        tx = rawDx * s;
        ty = anchorY + rawDy * s - LANYARD_CONFIG.cardAttachY;
      }

      tx = Math.max(minX, Math.min(maxX, tx));
      ty = Math.max(minY, Math.min(maxY, ty));

      // Smooth release velocity estimate
      const elapsed = Math.max(0.008, dt);
      const instVx = (tx - math.lastTarget.x) / elapsed;
      const instVy = (ty - math.lastTarget.y) / elapsed;
      math.estVel.x = math.estVel.x * 0.65 + instVx * 0.35;
      math.estVel.y = math.estVel.y * 0.65 + instVy * 0.35;
      math.lastTarget.set(tx, ty, 0);

      [card, j1, j2, j3, fixed].forEach((ref) => ref.current?.wakeUp());
      card.current.setNextKinematicTranslation({ x: tx, y: ty, z: 0 });
    } else {
      // Dynamic mode: soft self-righting toward front or back face + gentle breeze
      const r = card.current.rotation();
      math.quat.set(r.x, r.y, r.z, r.w);
      math.euler.setFromQuaternion(math.quat, 'YXZ');

      const targetYaw = flipped ? Math.PI : 0;
      const yawErr = normalizeAngle(targetYaw - math.euler.y);
      const av = card.current.angvel();
      const vyTorque = yawErr * LANYARD_CONFIG.flipTorqueGain - av.y * LANYARD_CONFIG.selfRightStrength;
      card.current.setAngvel(
        {
          x: Math.max(-LANYARD_CONFIG.maxThrowSpin, Math.min(LANYARD_CONFIG.maxThrowSpin, av.x)),
          y: Math.max(-LANYARD_CONFIG.maxThrowSpin, Math.min(LANYARD_CONFIG.maxThrowSpin, av.y + vyTorque * dt)),
          z: Math.max(-LANYARD_CONFIG.maxThrowSpin, Math.min(LANYARD_CONFIG.maxThrowSpin, av.z)),
        },
        false
      );

      // Keep vertical/horizontal card bounce lively & clean within view
      const tPos = card.current.translation();
      const lv = card.current.linvel();
      const minX = -viewport.width / 2 + LANYARD_CONFIG.cardWidth * 0.44;
      const maxX = viewport.width / 2 - LANYARD_CONFIG.cardWidth * 0.44;
      const minY = state.camera.position.y - viewport.height / 2 + LANYARD_CONFIG.cardHeight * 0.44;
      if (tPos.x < minX || tPos.x > maxX || tPos.y < minY) {
        card.current.setTranslation(
          {
            x: Math.max(minX, Math.min(maxX, tPos.x)),
            y: Math.max(minY, tPos.y),
            z: tPos.z,
          },
          true
        );
        card.current.setLinvel(
          {
            x: tPos.x < minX && lv.x < 0 ? -lv.x * 0.35 : tPos.x > maxX && lv.x > 0 ? -lv.x * 0.35 : lv.x,
            y: tPos.y < minY && lv.y < 0 ? -lv.y * 0.3 : lv.y,
            z: lv.z,
          },
          true
        );
      }
    }

    // Update smooth Catmull-Rom MeshLine from anchor -> j1 -> j2 -> j3
    const pFixed = fixed.current.translation();
    const p1 = j1.current.translation();
    const p2 = j2.current.translation();
    const p3 = j3.current.translation();

    math.v0.set(pFixed.x, pFixed.y, pFixed.z);
    math.v1.set(p1.x, p1.y, p1.z);
    math.v2.set(p2.x, p2.y, p2.z);
    math.v3.set(p3.x, p3.y, p3.z);

    // Frame-rate-independent smoothing on intermediate nodes prevents micro-jitter
    const d1 = Math.max(0.1, Math.min(1, math.lerped1.distanceTo(math.v1)));
    const d2 = Math.max(0.1, Math.min(1, math.lerped2.distanceTo(math.v2)));
    const s1 = LANYARD_CONFIG.lerpMinSpeed + d1 * (LANYARD_CONFIG.lerpMaxSpeed - LANYARD_CONFIG.lerpMinSpeed);
    const s2 = LANYARD_CONFIG.lerpMinSpeed + d2 * (LANYARD_CONFIG.lerpMaxSpeed - LANYARD_CONFIG.lerpMinSpeed);
    math.lerped1.lerp(math.v1, 1 - Math.exp(-s1 * dt));
    math.lerped2.lerp(math.v2, 1 - Math.exp(-s2 * dt));

    math.curve.points[0].copy(math.v3);
    math.curve.points[1].copy(math.lerped2);
    math.curve.points[2].copy(math.lerped1);
    math.curve.points[3].copy(math.v0);

    lineGeo.setPoints(math.curve.getPoints(LANYARD_CONFIG.curveSamples));

    // Thin MeshLine down to ~60% width as total chain length stretches toward 1.8x
    const totalLen =
      math.v0.distanceTo(math.v1) + math.v1.distanceTo(math.v2) + math.v2.distanceTo(math.v3);
    const stretchRatio = Math.max(0.95, totalLen / REST_TOTAL);
    const widthFactor = Math.max(
      LANYARD_CONFIG.minWidthFactor,
      Math.min(1.02, 1 / Math.pow(stretchRatio, LANYARD_CONFIG.thinExponent))
    );
    lineMat.lineWidth = LANYARD_CONFIG.baseLineWidth * widthFactor;
  });

  const segmentProps = {
    type: 'dynamic' as const,
    canSleep: true,
    colliders: false as const,
    angularDamping: LANYARD_CONFIG.damping,
    linearDamping: LANYARD_CONFIG.damping,
  };

  const sr = LANYARD_CONFIG.segmentRest;

  return (
    <>
      <group>
        {/* Fixed anchor hidden above the top edge */}
        <RigidBody ref={fixed} position={[0, anchorY, 0]} {...segmentProps} type="fixed" />

        {/* Three small dynamic chain bodies with explicit mass for exact preload */}
        <RigidBody ref={j1} position={[0, anchorY - sr, 0]} {...segmentProps}>
          <BallCollider args={[0.1]} mass={LANYARD_CONFIG.chainMass} />
        </RigidBody>
        <RigidBody ref={j2} position={[0, anchorY - sr * 2, 0]} {...segmentProps}>
          <BallCollider args={[0.1]} mass={LANYARD_CONFIG.chainMass} />
        </RigidBody>
        <RigidBody ref={j3} position={[0, anchorY - sr * 3, 0]} {...segmentProps}>
          <BallCollider args={[0.1]} mass={LANYARD_CONFIG.chainMass} />
        </RigidBody>

        {/* Card rigid body attached via spherical joint */}
        <RigidBody
          ref={card}
          position={[0, anchorY - sr * 3 - LANYARD_CONFIG.cardAttachY, 0]}
          {...segmentProps}
          type={dragged ? 'kinematicPosition' : 'dynamic'}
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
              if (!card.current) return;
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
              setDragged(true);
            }}
          >
            {/* Metal lanyard clip locked at top of card */}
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
      </group>

      {/* Smooth curved MeshLine band (depthTest enabled so it tucks behind clip/card) */}
      <mesh ref={bandMeshRef} geometry={lineGeo} material={lineMat} frustumCulled={false} />
    </>
  );
}

/** Smoothly maps deviceorientation tilt relative to initial holding angle -> Rapier gravity */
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
      }

      const dBeta = e.beta - neutralBeta;
      const dGamma = e.gamma - neutralGamma;

      // Account for portrait vs landscape screen orientation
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

      const maxRad = (LANYARD_CONFIG.tiltMaxDeg * Math.PI) / 180;
      const rx = Math.max(-maxRad, Math.min(maxRad, (tiltX * Math.PI) / 180));
      const rz = Math.max(-maxRad, Math.min(maxRad, (tiltZ * Math.PI) / 180));
      const g = Math.abs(LANYARD_CONFIG.gravity);

      targetX = Math.sin(rx) * g;
      targetZ = Math.sin(rz) * g * 0.45;
      targetY = -Math.max(g * 0.72, Math.sqrt(Math.max(1, g * g - targetX * targetX - targetZ * targetZ)));
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;
      const k = 1 - Math.exp(-LANYARD_CONFIG.tiltSmooth * dt);
      const nx = curX + (targetX - curX) * k;
      const ny = curY + (targetY - curY) * k;
      const nz = curZ + (targetZ - curZ) * k;
      const delta = Math.hypot(nx - curX, ny - curY, nz - curZ);
      if (delta > LANYARD_CONFIG.tiltWakeEpsilon) {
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
        <Band
          flipped={props.flipped}
          onToggleFlip={props.onToggleFlip}
          resetSignal={props.resetSignal}
          reducedMotion={props.reducedMotion}
          wakeSignalRef={wakeSignalRef}
        />
      </Physics>
    </Canvas>
  );
}
