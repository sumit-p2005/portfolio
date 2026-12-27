import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { PROFILE } from '../data/portfolio';

export interface LanyardCanvasProps {
  flipped: boolean;
  onToggleFlip: () => void;
  resetSignal: number;
}

/**
 * Single source of truth for all ID card & elastic strap physics tuning.
 * All integration runs on a fixed 1/120s timestep so 60Hz and 144Hz behave identically.
 */
export const LANYARD_PHYSICS = {
  fixedDt: 1 / 120,
  maxFrameDt: 0.05,
  nodeCount: 16,
  ribbonSamples: 40,
  verletIterations: 8,

  // Strap geometry & elastic limits
  restLength: 2.35,
  maxStretch: 1.8, // stretches smoothly up to 1.8x resting length
  resistanceCurve: 1.15, // tanh asymptotic pull resistance
  baseBandWidth: 0.42,
  thinExponent: 0.72, // width = baseBandWidth / stretch^thinExponent

  // Heavy card spring-mass feel (2-3 soft bounces, settles in ~3-4s)
  cardMass: 1.85,
  gravity: -11.5,
  sagGravity: -24,
  springStiffness: 20.5, // elastic restore when stretched beyond restLength
  springDamping: 2.35, // soft vertical bounce damping (~0.19 damping ratio)
  verletDamping: 0.985, // strap wave damping per 1/120s step

  // Swing, twist, and flip oscillators
  swingStiffness: 9.0,
  swingDamping: 1.6,
  twistStiffness: 10.0,
  twistDamping: 1.85,
  flipStiffness: 14.5,
  flipDamping: 3.3,

  // Grab point spring & flick safety caps
  grabStiffness: 34.0,
  grabDamping: 7.5,
  grabTorqueGain: 1.4,
  maxReleaseSpeed: 8.5, // world units / s
  maxReleaseSpin: 4.5, // rad / s

  // Gentle idle sway (disabled when prefers-reduced-motion is active)
  idleSwayAmp: 0.14,
  idleSwayFreq: 0.68,
  idleTwistAmp: 0.035,
} as const;

const TEX_W = 1280;
const TEX_H = 1920;

// Sharp ~40% larger card design (unchanged dimensions & texture fidelity)
const CARD_W = 3.6;
const CARD_H = 5.4;
const CARD_THICK = 0.1;
const CLIP_H = 0.28;
const CARD_CENTER_OFFSET = CARD_H / 2 + CLIP_H * 0.42;

const SEG_REST = LANYARD_PHYSICS.restLength / (LANYARD_PHYSICS.nodeCount - 1);

/** Procedural woven strap texture (violet band with coral center stripe) */
function makeStrapTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#5b3df5';
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let x = 0; x < c.width; x += 12) {
    ctx.fillRect(x, 0, 2, c.height);
  }
  ctx.fillStyle = 'rgba(5,5,5,0.1)';
  for (let y = 0; y < c.height; y += 8) {
    ctx.fillRect(0, y, c.width, 2);
  }

  ctx.fillStyle = '#ff5c39';
  ctx.fillRect(c.width * 0.4, 0, c.width * 0.2, c.height);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 4);
  tex.needsUpdate = true;
  return tex;
}

/** Crisp 1280×1920 front card texture (original photo, larger readable small text) */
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

interface VerletNode {
  x: number;
  y: number;
  z: number;
  px: number;
  py: number;
  pz: number;
}

function createInitialNodes(anchorX: number, anchorY: number): VerletNode[] {
  return Array.from({ length: LANYARD_PHYSICS.nodeCount }, (_, i) => {
    const x = anchorX;
    const y = anchorY - i * SEG_REST;
    return { x, y, z: 0, px: x, py: y, pz: 0 };
  });
}

function Rig({ flipped, onToggleFlip, resetSignal }: LanyardCanvasProps) {
  const { gl, camera, viewport } = useThree();
  const clipGroupRef = useRef<THREE.Group>(null);
  const cardGroupRef = useRef<THREE.Group>(null);
  const ribbonMeshRef = useRef<THREE.Mesh>(null);
  const [assets, setAssets] = useState<{ img: HTMLImageElement | null; ready: boolean }>({
    img: null,
    ready: false,
  });
  const [reducedMotion, setReducedMotion] = useState(false);

  // Anchor hidden cleanly above the top edge of the canvas
  const anchorX = 0;
  const anchorY = camera.position.y + viewport.height / 2 + 0.45;
  const anchorRef = useRef({ x: anchorX, y: anchorY });
  anchorRef.current.x = anchorX;
  anchorRef.current.y = anchorY;

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Wait for BOTH fonts and original photo before rendering 1280×1920 textures
  useEffect(() => {
    let active = true;
    const loadImg = new Promise<HTMLImageElement | null>((resolve) => {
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
    const loadFonts =
      typeof document !== 'undefined' && document.fonts
        ? Promise.allSettled([
            document.fonts.load('400 44px "JetBrains Mono"'),
            document.fonts.load('800 60px "JetBrains Mono"'),
            document.fonts.ready,
          ])
        : Promise.resolve();

    Promise.all([loadImg, loadFonts]).then(([loadedImg]) => {
      if (active) setAssets({ img: loadedImg, ready: true });
    });

    return () => {
      active = false;
    };
  }, []);

  const maxAniso = useMemo(() => gl.capabilities.getMaxAnisotropy(), [gl]);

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

  const strapTex = useMemo(() => {
    const t = makeStrapTexture();
    t.anisotropy = maxAniso;
    return t;
  }, [maxAniso]);

  // Pre-allocated curved ribbon geometry (zero GC per frame)
  const ribbonGeo = useMemo(() => {
    const samples = LANYARD_PHYSICS.ribbonSamples;
    const vertCount = (samples + 1) * 2;
    const positions = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const indices: number[] = [];

    for (let i = 0; i <= samples; i++) {
      const v = i / samples;
      uvs[i * 4 + 0] = 0;
      uvs[i * 4 + 1] = v;
      uvs[i * 4 + 2] = 1;
      uvs[i * 4 + 3] = v;
      if (i < samples) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    g.setIndex(indices);
    return g;
  }, []);

  useEffect(() => {
    return () => {
      frontTex.dispose();
      backTex.dispose();
      strapTex.dispose();
      ribbonGeo.dispose();
    };
  }, [frontTex, backTex, strapTex, ribbonGeo]);

  // Scratch math objects (zero allocations per frame)
  const scratch = useMemo(
    () => ({
      pts: Array.from({ length: LANYARD_PHYSICS.nodeCount }, () => new THREE.Vector3()),
      curve: new THREE.CatmullRomCurve3(
        Array.from({ length: LANYARD_PHYSICS.nodeCount }, () => new THREE.Vector3()),
        false,
        'centripetal'
      ),
      pos: new THREE.Vector3(),
      tan: new THREE.Vector3(),
      front: new THREE.Vector3(),
      side: new THREE.Vector3(),
      dragPlane: new THREE.Plane(new THREE.Vector3(0, 0, 1), 0),
      raycaster: new THREE.Raycaster(),
      ndc: new THREE.Vector2(),
      hit: new THREE.Vector3(),
      localHit: new THREE.Vector3(),
    }),
    []
  );

  // Heavy card + 16-node Verlet strap state with fixed 1/120s accumulator
  const simRef = useRef({
    nodes: createInitialNodes(anchorX, anchorY),
    // Clip hinge point carried by heavy card mass
    clipX: anchorX,
    clipY: anchorY - LANYARD_PHYSICS.restLength,
    clipZ: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    // Card rotation states
    tiltZ: 0,
    tiltVelZ: 0,
    twistY: 0,
    twistVelY: 0,
    flipY: flipped ? Math.PI : 0,
    flipVelY: 0,
    // Fixed timestep accumulator
    acc: 0,
    time: 0,
    // Drag state: exact local point on the card where user grabbed
    dragging: false,
    moved: false,
    sx: 0,
    sy: 0,
    grabLocalX: 0,
    grabLocalY: 0,
    pointerWorldX: anchorX,
    pointerWorldY: anchorY - LANYARD_PHYSICS.restLength - CARD_CENTER_OFFSET,
    initialized: false,
  });

  // Reset physics cleanly when viewport changes on first mount
  useEffect(() => {
    const s = simRef.current;
    if (!s.initialized) {
      s.initialized = true;
      s.clipX = anchorX;
      s.clipY = anchorY - LANYARD_PHYSICS.restLength;
      s.nodes = createInitialNodes(anchorX, anchorY);
    }
  }, [anchorX, anchorY]);

  // Reset swing button
  useEffect(() => {
    if (resetSignal === 0) return;
    const s = simRef.current;
    s.clipX = anchorRef.current.x;
    s.clipY = anchorRef.current.y - LANYARD_PHYSICS.restLength;
    s.clipZ = 0;
    s.vx = 0;
    s.vy = 0;
    s.vz = 0;
    s.tiltZ = 0;
    s.tiltVelZ = 0;
    s.twistY = 0;
    s.twistVelY = 0;
    s.flipVelY = 0;
    s.nodes = createInitialNodes(anchorRef.current.x, anchorRef.current.y);
  }, [resetSignal]);

  // Physical kick on Flip button
  const prevFlippedRef = useRef(flipped);
  useEffect(() => {
    if (prevFlippedRef.current === flipped) return;
    prevFlippedRef.current = flipped;
    const s = simRef.current;
    if (reducedMotion) {
      s.flipY = flipped ? Math.PI : 0;
      s.flipVelY = 0;
    } else {
      s.flipVelY += (flipped ? 1 : -1) * 3.8;
      s.vx += (flipped ? -0.45 : 0.45);
    }
  }, [flipped, reducedMotion]);

  // Convert pointer client coords to world coords on z = 0
  const clientToWorld = (clientX: number, clientY: number) => {
    const rect = gl.domElement.getBoundingClientRect();
    scratch.ndc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    scratch.raycaster.setFromCamera(scratch.ndc, camera);
    scratch.raycaster.ray.intersectPlane(scratch.dragPlane, scratch.hit);
    return scratch.hit;
  };

  // Progressive soft clamp to screen edges only (no inner invisible box!)
  const keepCardOnScreen = (s: typeof simRef.current) => {
    const viewW = viewport.width;
    const viewH = viewport.height;
    const halfW = CARD_W * 0.42;
    const halfH = CARD_H * 0.42;

    const minX = -viewW / 2 + halfW;
    const maxX = viewW / 2 - halfW;
    const minY = camera.position.y - viewH / 2 + halfH + CARD_CENTER_OFFSET;
    const maxY = anchorRef.current.y - 0.5;

    if (s.clipX < minX) {
      s.clipX = minX;
      if (s.vx < 0) s.vx *= -0.3;
    } else if (s.clipX > maxX) {
      s.clipX = maxX;
      if (s.vx > 0) s.vx *= -0.3;
    }
    if (s.clipY < minY) {
      s.clipY = minY;
      if (s.vy < 0) s.vy *= -0.25;
    } else if (s.clipY > maxY) {
      s.clipY = maxY;
      if (s.vy > 0) s.vy *= -0.2;
    }
  };

  // Build smooth Catmull-Rom ribbon from the 16 Verlet nodes
  const updateRibbon = (twistTotal: number) => {
    const s = simRef.current;
    const { pts, curve, pos, tan, front, side } = scratch;
    const nCount = LANYARD_PHYSICS.nodeCount;
    const samples = LANYARD_PHYSICS.ribbonSamples;

    let totalLen = 0;
    for (let i = 0; i < nCount; i++) {
      pts[i].set(s.nodes[i].x, s.nodes[i].y, s.nodes[i].z);
      if (i > 0) totalLen += pts[i].distanceTo(pts[i - 1]);
    }
    curve.points = pts;

    // Gradual elastic thinning when stretched beyond rest length
    const stretchRatio = Math.max(0.92, totalLen / LANYARD_PHYSICS.restLength);
    const bandWidth =
      LANYARD_PHYSICS.baseBandWidth / Math.pow(stretchRatio, LANYARD_PHYSICS.thinExponent);
    const halfW = bandWidth / 2;

    const posAttr = ribbonGeo.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;

    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      curve.getPoint(t, pos);
      curve.getTangent(t, tan).normalize();

      // Smooth twist along ribbon from hidden top anchor (0) to card twist
      const localTwist = twistTotal * t * 0.7;
      front.set(Math.sin(localTwist), 0, Math.cos(localTwist));
      side.crossVectors(tan, front);
      if (side.lengthSq() < 1e-5) {
        side.set(1, 0, 0);
      } else {
        side.normalize();
      }

      const idx = i * 6;
      arr[idx + 0] = pos.x - side.x * halfW;
      arr[idx + 1] = pos.y - side.y * halfW;
      arr[idx + 2] = pos.z - side.z * halfW;
      arr[idx + 3] = pos.x + side.x * halfW;
      arr[idx + 4] = pos.y + side.y * halfW;
      arr[idx + 5] = pos.z + side.z * halfW;
    }

    posAttr.needsUpdate = true;
    ribbonGeo.computeVertexNormals();
  };

  // Single fixed 1/120s physics step (identical behavior on 60Hz and 144Hz!)
  const stepPhysics = (dt: number) => {
    const s = simRef.current;
    const ax = anchorRef.current.x;
    const ay = anchorRef.current.y;
    const P = LANYARD_PHYSICS;
    s.time += dt;

    // 1. Forces on the heavy card hinge point (divided by cardMass for heavy feel)
    let fx = 0;
    let fy = P.gravity * P.cardMass;
    let fz = 0;

    // Gentle idle breeze sway when not dragging
    if (!s.dragging) {
      fx +=
        Math.sin(s.time * P.idleSwayFreq) * P.idleSwayAmp +
        Math.sin(s.time * (P.idleSwayFreq * 1.73) + 1.2) * (P.idleSwayAmp * 0.45);
      fz += Math.cos(s.time * 0.52) * 0.04;
    }

    // True elastic tether force (only pulls when stretched past restLength — sags when slack!)
    const dx = s.clipX - ax;
    const dy = s.clipY - ay;
    const dz = s.clipZ;
    const dist = Math.hypot(dx, dy, dz) || 1e-5;
    const maxLen = P.restLength * P.maxStretch;

    // Card resting equilibrium accounts for static weight below restLength
    const restEquilibrium = P.restLength + (Math.abs(P.gravity) * P.cardMass) / P.springStiffness;
    if (dist > P.restLength) {
      const nx = dx / dist;
      const ny = dy / dist;
      const nz = dz / dist;
      const rawStretch = dist - P.restLength;
      // Progressive rubber resistance curve — builds gradually as you pull toward 1.8x
      const ratio = Math.max(0, (dist - restEquilibrium) / (maxLen - restEquilibrium));
      const effStretch =
        rawStretch * (1 + Math.pow(ratio, 2.0) * 2.2);
      const vDotN = s.vx * nx + s.vy * ny + s.vz * nz;
      const fMag = -P.springStiffness * effStretch - P.springDamping * vDotN;
      fx += nx * fMag;
      fy += ny * fMag;
      fz += nz * fMag;
    } else {
      // Gentle air drag when slack so card drifts heavily downward
      fx += -s.vx * 0.65;
      fy += -s.vy * 0.35;
      fz += -s.vz * 0.65;
    }

    // 2. Drag spring pulling from the EXACT grabbed local spot on the card (plus natural torque!)
    if (s.dragging) {
      const cosZ = Math.cos(s.tiltZ);
      const sinZ = Math.sin(s.tiltZ);
      // Local grab point relative to clip hinge (card hangs along local -Y)
      const relX = s.grabLocalX;
      const relY = s.grabLocalY - CARD_CENTER_OFFSET;
      const rWorldX = relX * cosZ - relY * sinZ;
      const rWorldY = relX * sinZ + relY * cosZ;
      const grabWorldX = s.clipX + rWorldX;
      const grabWorldY = s.clipY + rWorldY;

      // Soft progressive target limit around 1.8x max stretch (no brick wall!)
      let tx = s.pointerWorldX;
      let ty = s.pointerWorldY;
      const ptToAnchorX = tx - ax;
      const ptToAnchorY = ty - ay;
      const maxPtDist = maxLen + CARD_H * 0.9;
      const ptDist = Math.hypot(ptToAnchorX, ptToAnchorY) || 1e-5;
      if (ptDist > P.restLength + CARD_H * 0.4) {
        const base = P.restLength + CARD_H * 0.4;
        const span = Math.max(0.5, maxPtDist - base);
        const norm = (ptDist - base) / span;
        const smoothDist = base + span * Math.tanh(norm * P.resistanceCurve);
        const scale = smoothDist / ptDist;
        tx = ax + ptToAnchorX * scale;
        ty = ay + ptToAnchorY * scale;
      }

      const errX = tx - grabWorldX;
      const errY = ty - grabWorldY;
      const gFx = P.grabStiffness * errX - P.grabDamping * s.vx;
      const gFy = P.grabStiffness * errY - P.grabDamping * s.vy;
      fx += gFx;
      fy += gFy;

      // Torque tau = r x F rotates the card naturally around the exact spot grabbed!
      const torque = (rWorldX * gFy - rWorldY * gFx) * 0.08 * P.grabTorqueGain;
      s.tiltVelZ += torque * dt;
      // Subtle Y twist from pulling off-center horizontally
      s.twistVelY += -s.grabLocalX * errX * 1.15 * dt;
    }

    // Semi-implicit Euler integration for heavy card hinge (a = F / cardMass)
    const invMass = 1 / P.cardMass;
    s.vx += fx * invMass * dt;
    s.vy += fy * invMass * dt;
    s.vz += fz * invMass * dt;
    // Gentle global air resistance
    const airDamp = Math.pow(0.992, dt * 120);
    s.vx *= airDamp;
    s.vy *= airDamp;
    s.vz *= airDamp;

    s.clipX += s.vx * dt;
    s.clipY += s.vy * dt;
    s.clipZ += s.vz * dt;

    // Gentle screen-edge containment ONLY
    keepCardOnScreen(s);

    // 3. Natural pendulum tilt oscillator (follows strap angle when hanging + inertia)
    const strapAngle = Math.atan2(s.clipX - ax, -(s.clipY - ay));
    const tiltTarget = s.dragging ? s.tiltZ * 0.92 + strapAngle * 0.08 : strapAngle * 0.9;
    s.tiltVelZ += (-P.swingStiffness * (s.tiltZ - tiltTarget) - P.swingDamping * s.tiltVelZ) * dt;
    s.tiltZ += s.tiltVelZ * dt;
    s.tiltZ = Math.max(-0.85, Math.min(0.85, s.tiltZ));

    // 4. Twist & Flip damped harmonic oscillators
    const targetFlip = flipped ? Math.PI : 0;
    s.flipVelY += (-P.flipStiffness * (s.flipY - targetFlip) - P.flipDamping * s.flipVelY) * dt;
    s.flipY += s.flipVelY * dt;

    const twistTarget =
      Math.sin(s.time * 0.62) * P.idleTwistAmp + Math.max(-0.35, Math.min(0.35, s.vx * 0.04));
    s.twistVelY +=
      (-P.twistStiffness * (s.twistY - twistTarget) - P.twistDamping * s.twistVelY) * dt;
    s.twistY += s.twistVelY * dt;

    // 5. 16-node Verlet strap chain suspended between hidden top anchor & live clip hinge
    const nCount = P.nodeCount;
    for (let i = 1; i < nCount - 1; i++) {
      const n = s.nodes[i];
      const vx = (n.x - n.px) * P.verletDamping;
      const vy = (n.y - n.py) * P.verletDamping;
      const vz = (n.z - n.pz) * P.verletDamping;
      n.px = n.x;
      n.py = n.y;
      n.pz = n.z;

      // Subtle lateral bow when slack so strap sags visibly like a real loose band!
      const sagForce = dist < P.restLength * 0.98 ? P.sagGravity : P.sagGravity * 0.35;
      const breeze = Math.sin(s.time * 0.9 + i * 0.4) * 0.3;
      n.x += vx + breeze * dt * dt;
      n.y += vy + sagForce * dt * dt;
      n.z += vz + (dist < P.restLength ? Math.sin(i * 0.3) * 1.4 : 0) * dt * dt;
    }

    // Soft Verlet constraints (slack segments bend & sag freely — NO rigid rod!)
    const segMaxLen = (P.restLength * P.maxStretch) / (nCount - 1);
    for (let iter = 0; iter < P.verletIterations; iter++) {
      s.nodes[0].x = ax;
      s.nodes[0].y = ay;
      s.nodes[0].z = 0;
      s.nodes[nCount - 1].x = s.clipX;
      s.nodes[nCount - 1].y = s.clipY;
      s.nodes[nCount - 1].z = s.clipZ;

      for (let i = 0; i < nCount - 1; i++) {
        const a = s.nodes[i];
        const b = s.nodes[i + 1];
        const sx = b.x - a.x;
        const sy = b.y - a.y;
        const sz = b.z - a.z;
        const sd = Math.hypot(sx, sy, sz) || 1e-5;

        // When taut: softly distribute elastic stretch evenly along chain!
        // When slack: almost zero push so the ribbon curves and sags naturally!
        const targetLen = dist > P.restLength ? Math.min(segMaxLen, dist / (nCount - 1)) : SEG_REST;
        const diff = sd - targetLen;
        if (diff <= 0 && dist < P.restLength * 0.97) {
          continue; // let band sag smoothly!
        }
        const stiffness = diff > 0 ? 0.52 : 0.08;
        const corr = (diff / sd) * stiffness;

        const wA = i === 0 ? 0 : 0.5;
        const wB = i + 1 === nCount - 1 ? 0 : 0.5;
        const wSum = wA + wB || 1;
        a.x += sx * corr * (wA / wSum);
        a.y += sy * corr * (wA / wSum);
        a.z += sz * corr * (wA / wSum);
        b.x -= sx * corr * (wB / wSum);
        b.y -= sy * corr * (wB / wSum);
        b.z -= sz * corr * (wB / wSum);
      }
    }
  };

  // Window pointer handlers + conditional touch scroll blocking ONLY during card drag
  useEffect(() => {
    const dom = gl.domElement;

    const onMove = (e: PointerEvent) => {
      const s = simRef.current;
      if (!s.dragging) return;
      if (Math.hypot(e.clientX - s.sx, e.clientY - s.sy) > 6) s.moved = true;
      const world = clientToWorld(e.clientX, e.clientY);
      s.pointerWorldX = world.x;
      s.pointerWorldY = world.y;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (simRef.current.dragging) e.preventDefault();
    };

    const onUp = (e: PointerEvent) => {
      const s = simRef.current;
      if (!s.dragging) return;
      s.dragging = false;
      dom.style.touchAction = 'pan-y';
      dom.style.cursor = 'grab';
      try {
        if (dom.hasPointerCapture(e.pointerId)) {
          dom.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore synthetic pointer capture release
      }

      if (!s.moved) {
        onToggleFlip();
        return;
      }

      // Cap release velocity & spin so a fast flick never launches the card!
      const P = LANYARD_PHYSICS;
      const speed = Math.hypot(s.vx, s.vy);
      if (speed > P.maxReleaseSpeed) {
        const k = P.maxReleaseSpeed / speed;
        s.vx *= k;
        s.vy *= k;
      }
      s.tiltVelZ = Math.max(-P.maxReleaseSpin, Math.min(P.maxReleaseSpin, s.tiltVelZ));
      s.twistVelY = Math.max(-P.maxReleaseSpin, Math.min(P.maxReleaseSpin, s.twistVelY));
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
  }, [gl, camera, onToggleFlip]);

  useFrame((_, rawDt) => {
    const s = simRef.current;
    const clampedDt = Math.min(rawDt, LANYARD_PHYSICS.maxFrameDt);

    if (reducedMotion) {
      s.clipX = anchorRef.current.x;
      s.clipY = anchorRef.current.y - LANYARD_PHYSICS.restLength;
      s.clipZ = 0;
      s.tiltZ = 0;
      s.twistY = 0;
      s.flipY = flipped ? Math.PI : 0;
      s.nodes = createInitialNodes(anchorRef.current.x, anchorRef.current.y);
      updateRibbon(0);
      if (clipGroupRef.current) {
        clipGroupRef.current.position.set(s.clipX, s.clipY, 0);
        clipGroupRef.current.rotation.set(0, 0, 0);
      }
      if (cardGroupRef.current) {
        cardGroupRef.current.rotation.set(0, s.flipY, 0);
      }
      return;
    }

    // Fixed 1/120s accumulator: identical feel on 60Hz, 120Hz, and 144Hz displays
    s.acc += clampedDt;
    const fdt = LANYARD_PHYSICS.fixedDt;
    while (s.acc >= fdt) {
      stepPhysics(fdt);
      s.acc -= fdt;
    }

    const targetFlip = flipped ? Math.PI : 0;
    const totalTwist = s.twistY + (s.flipY - targetFlip) * 0.14;
    updateRibbon(totalTwist);

    if (clipGroupRef.current) {
      clipGroupRef.current.position.set(s.clipX, s.clipY, s.clipZ);
      clipGroupRef.current.rotation.set(0, 0, s.tiltZ);
    }
    if (cardGroupRef.current) {
      cardGroupRef.current.rotation.set(0, s.flipY + s.twistY, 0);
    }
  });

  return (
    <group>
      {/* Smooth curved 16-node elastic Verlet strap ribbon (anchor hidden above top edge) */}
      <mesh ref={ribbonMeshRef} geometry={ribbonGeo} frustumCulled={false}>
        <meshStandardMaterial
          map={strapTex}
          roughness={0.62}
          metalness={0.05}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Metal clip + heavy ID card attached to strap end */}
      <group ref={clipGroupRef} position={[anchorX, anchorY - LANYARD_PHYSICS.restLength, 0]}>
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[0.68, CLIP_H, 0.16]} />
          <meshStandardMaterial color="#e8e8e8" metalness={0.82} roughness={0.22} />
        </mesh>

        <group
          ref={cardGroupRef}
          position={[0, -CARD_CENTER_OFFSET, 0]}
          onPointerDown={(e) => {
            e.stopPropagation();
            const s = simRef.current;
            const dom = gl.domElement;
            s.dragging = true;
            s.moved = false;
            s.sx = e.clientX;
            s.sy = e.clientY;
            dom.style.touchAction = 'none';
            dom.style.cursor = 'grabbing';
            try {
              dom.setPointerCapture(e.pointerId);
            } catch {
              // Ignore synthetic pointer capture
            }

            // Record the EXACT local spot on the card that was grabbed
            const world = clientToWorld(e.clientX, e.clientY);
            s.pointerWorldX = world.x;
            s.pointerWorldY = world.y;
            if (cardGroupRef.current) {
              scratch.localHit.copy(world);
              cardGroupRef.current.worldToLocal(scratch.localHit);
              s.grabLocalX = Math.max(-CARD_W / 2, Math.min(CARD_W / 2, scratch.localHit.x));
              s.grabLocalY = Math.max(-CARD_H / 2, Math.min(CARD_H / 2, scratch.localHit.y));
            } else {
              s.grabLocalX = 0;
              s.grabLocalY = 0;
            }
          }}
          onPointerOver={() => {
            if (!simRef.current.dragging) gl.domElement.style.cursor = 'grab';
          }}
          onPointerOut={() => {
            if (!simRef.current.dragging) gl.domElement.style.cursor = 'default';
          }}
        >
          {/* Solid dark card rim/body */}
          <mesh>
            <boxGeometry args={[CARD_W + 0.04, CARD_H + 0.04, CARD_THICK]} />
            <meshStandardMaterial color="#0d0d0d" roughness={0.38} />
          </mesh>
          {/* Front face: exact sRGB, ZERO tone mapping */}
          <mesh position={[0, 0, CARD_THICK / 2 + 0.004]}>
            <planeGeometry args={[CARD_W, CARD_H]} />
            <meshBasicMaterial map={frontTex} toneMapped={false} />
          </mesh>
          {/* Back face: exact sRGB, ZERO tone mapping */}
          <mesh position={[0, 0, -(CARD_THICK / 2 + 0.004)]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[CARD_W, CARD_H]} />
            <meshBasicMaterial map={backTex} toneMapped={false} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

export default function LanyardCanvas(props: LanyardCanvasProps) {
  const [fallback, setFallback] = useState(false);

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
      camera={{ position: [0, 0.25, 11.4], fov: 48 }}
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
      <Rig {...props} />
    </Canvas>
  );
}
