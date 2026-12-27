import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { PROFILE } from '../data/portfolio';

export interface LanyardCanvasProps {
  flipped: boolean;
  onToggleFlip: () => void;
  resetSignal: number;
}

const TEX_W = 1280;
const TEX_H = 1920;

// ~40% larger card mesh (3.60 × 5.40) with full sideways + downward elastic room inside box
const CARD_W = 3.6;
const CARD_H = 5.4;
const CARD_THICK = 0.1;
const CLIP_H = 0.28;
const CARD_CENTER_OFFSET = CARD_H / 2 + CLIP_H * 0.42;

// Elastic Verlet strap parameters
const NODE_COUNT = 10;
const ANCHOR_X = 0;
const ANCHOR_Y = 4.28;
const REST_LENGTH = 1.32;
const SEG_REST = REST_LENGTH / (NODE_COUNT - 1);
const MAX_STRETCH_RATIO = 1.56;
const RIBBON_SAMPLES = 24;
const BASE_BAND_WIDTH = 0.44;
const GRAVITY = -26;
const SUBSTEPS = 3;
const SOLVER_ITERS = 7;

/** Small procedural strap texture (violet band with crisp coral center stripe) */
function makeStrapTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#5b3df5';
  ctx.fillRect(0, 0, c.width, c.height);

  // Subtle vertical weave lines
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let x = 0; x < c.width; x += 12) {
    ctx.fillRect(x, 0, 2, c.height);
  }
  ctx.fillStyle = 'rgba(5,5,5,0.1)';
  for (let y = 0; y < c.height; y += 8) {
    ctx.fillRect(0, y, c.width, 2);
  }

  // Crisp coral center stripe
  ctx.fillStyle = '#ff5c39';
  ctx.fillRect(c.width * 0.4, 0, c.width * 0.2, c.height);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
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

  // Paper background
  ctx.fillStyle = '#fafaf7';
  ctx.fillRect(0, 0, TEX_W, TEX_H);

  // Header band
  ctx.fillStyle = '#050505';
  ctx.fillRect(0, 0, TEX_W, 256);
  ctx.fillStyle = '#ff5c39';
  ctx.fillRect(0, 240, TEX_W, 18);

  // Lanyard slot cutout
  ctx.fillStyle = '#fafaf7';
  ctx.fillRect(TEX_W / 2 - 114, 56, 228, 36);

  // Larger header text
  ctx.fillStyle = '#fafaf7';
  ctx.font = '800 60px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('LPU · B.TECH CSE', TEX_W / 2, 192);

  // Solid violet portrait block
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

  // Name
  ctx.fillStyle = '#0d0d0d';
  ctx.textAlign = 'center';
  ctx.font = '800 108px "JetBrains Mono", monospace';
  ctx.fillText('SUMIT PATEL', TEX_W / 2, 1364);

  // Role subtitle (larger small text)
  ctx.fillStyle = '#5b3df5';
  ctx.font = '800 52px "JetBrains Mono", monospace';
  ctx.fillText('CODE -> UI DEVELOPER', TEX_W / 2, 1456);

  // Divider bar
  ctx.fillStyle = '#0d0d0d';
  ctx.fillRect(152, 1526, TEX_W - 304, 7);

  // CGPA + graduation range (larger small text)
  ctx.font = '800 50px "JetBrains Mono", monospace';
  ctx.fillText(`CGPA ${PROFILE.cgpa} · 2025-2029`, TEX_W / 2, 1622);

  // GitHub handle badge
  ctx.fillStyle = '#050505';
  ctx.fillRect(256, 1690, TEX_W - 512, 118);
  ctx.fillStyle = '#5ee7ff';
  ctx.font = '800 52px "JetBrains Mono", monospace';
  ctx.fillText(`@${PROFILE.githubUsername}`, TEX_W / 2, 1768);

  return c;
}

/** Crisp 1280×1920 back card texture with bigger small text */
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

function createInitialNodes(): VerletNode[] {
  return Array.from({ length: NODE_COUNT }, (_, i) => {
    const x = ANCHOR_X;
    const y = ANCHOR_Y - i * SEG_REST;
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

  // Track prefers-reduced-motion live
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Wait for BOTH fonts and original photo to load before drawing 1280×1920 textures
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

  // Pre-allocated ribbon geometry (zero GC per frame)
  const ribbonGeo = useMemo(() => {
    const vertCount = (RIBBON_SAMPLES + 1) * 2;
    const positions = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const indices: number[] = [];

    for (let i = 0; i <= RIBBON_SAMPLES; i++) {
      const v = i / RIBBON_SAMPLES;
      uvs[i * 4 + 0] = 0;
      uvs[i * 4 + 1] = v;
      uvs[i * 4 + 2] = 1;
      uvs[i * 4 + 3] = v;
      if (i < RIBBON_SAMPLES) {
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

  // Pre-allocated scratch math objects (zero allocations inside useFrame)
  const scratch = useMemo(
    () => ({
      pts: Array.from({ length: NODE_COUNT }, () => new THREE.Vector3()),
      curve: new THREE.CatmullRomCurve3(
        Array.from({ length: NODE_COUNT }, () => new THREE.Vector3()),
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
      grabOffset: new THREE.Vector3(),
    }),
    []
  );

  // Simulation state
  const simRef = useRef({
    nodes: createInitialNodes(),
    flipAngle: flipped ? Math.PI : 0,
    flipVel: 0,
    twistAngle: 0,
    twistVel: 0,
    time: 0,
    dragging: false,
    moved: false,
    sx: 0,
    sy: 0,
    dragTargetX: ANCHOR_X,
    dragTargetY: ANCHOR_Y - REST_LENGTH,
    prevEndX: ANCHOR_X,
    prevEndY: ANCHOR_Y - REST_LENGTH,
    relVelX: 0,
    relVelY: 0,
  });

  // Gentle reset when user clicks "Reset swing"
  useEffect(() => {
    if (resetSignal === 0) return;
    const s = simRef.current;
    s.nodes = createInitialNodes();
    s.twistAngle = 0;
    s.twistVel = 0;
    s.flipVel = 0;
    s.relVelX = 0;
    s.relVelY = 0;
    s.dragTargetX = ANCHOR_X;
    s.dragTargetY = ANCHOR_Y - REST_LENGTH;
  }, [resetSignal]);

  // Add subtle twist impulse when Flip button toggles (unless reduced motion)
  const prevFlippedRef = useRef(flipped);
  useEffect(() => {
    if (prevFlippedRef.current === flipped) return;
    prevFlippedRef.current = flipped;
    const s = simRef.current;
    if (reducedMotion) {
      s.flipAngle = flipped ? Math.PI : 0;
      s.flipVel = 0;
    } else {
      // Gentle physical kick on flip
      s.flipVel += (flipped ? 1 : -1) * 4.5;
      s.nodes[NODE_COUNT - 1].px -= (flipped ? 0.04 : -0.04);
    }
  }, [flipped, reducedMotion]);

  // Helper to update ribbon mesh from current Verlet nodes
  const updateRibbon = (twistTotal: number) => {
    const s = simRef.current;
    const { pts, curve, pos, tan, front, side } = scratch;
    let totalLen = 0;
    for (let i = 0; i < NODE_COUNT; i++) {
      pts[i].set(s.nodes[i].x, s.nodes[i].y, s.nodes[i].z);
      if (i > 0) {
        totalLen += pts[i].distanceTo(pts[i - 1]);
      }
    }
    curve.points = pts;

    // Band thins realistically as it stretches (clearly visible elastic thinning)
    const stretchRatio = Math.max(0.9, Math.min(MAX_STRETCH_RATIO + 0.15, totalLen / REST_LENGTH));
    const bandWidth = BASE_BAND_WIDTH / Math.pow(stretchRatio, 0.85);
    const halfW = bandWidth / 2;

    const posAttr = ribbonGeo.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;

    for (let i = 0; i <= RIBBON_SAMPLES; i++) {
      const t = i / RIBBON_SAMPLES;
      curve.getPoint(t, pos);
      curve.getTangent(t, tan).normalize();

      // Smoothly twist ribbon face from anchor (0 rad) to card twist angle
      const localTwist = twistTotal * t * 0.65;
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

  // Compute tilt angle with natural subtle bound so card swings freely inside its box
  const computeTiltZ = (dx: number, dy: number) =>
    Math.max(-0.16, Math.min(0.16, Math.atan2(dx, -dy) * 0.36));

  // True 4-corner-aware box clamping so the tilted card NEVER leaves its box
  const clampEndInsideBox = (tx: number, ty: number, overrideTiltZ?: number) => {
    const viewW = viewport.width;
    const viewH = viewport.height;
    const maxLen = REST_LENGTH * MAX_STRETCH_RATIO;

    // First enforce radial elastic stretch limit from top anchor
    let dx = tx - ANCHOR_X;
    let dy = ty - ANCHOR_Y;
    const dist = Math.hypot(dx, dy);
    if (dist > maxLen && dist > 1e-4) {
      const s = maxLen / dist;
      dx *= s;
      dy *= s;
    }
    let cx = ANCHOR_X + dx;
    let cy = ANCHOR_Y + dy;

    // Project tilted card corners onto X & Y axes
    const estTilt = overrideTiltZ ?? computeTiltZ(dx, dy);
    const absCos = Math.abs(Math.cos(estTilt));
    const absSin = Math.abs(Math.sin(estTilt));
    const halfProjX = (CARD_W / 2) * absCos + (CARD_H / 2) * absSin;
    const halfProjY = (CARD_W / 2) * absSin + (CARD_H / 2) * absCos;
    const centerOffX = Math.sin(estTilt) * CARD_CENTER_OFFSET;
    const centerOffY = -Math.cos(estTilt) * CARD_CENTER_OFFSET;

    const padX = 0.2;
    const padY = 0.22;
    const minCardCx = -viewW / 2 + halfProjX + padX;
    const maxCardCx = viewW / 2 - halfProjX - padX;
    const minCardCy = camera.position.y - viewH / 2 + halfProjY + padY;
    const maxCardCy = camera.position.y + viewH / 2 - halfProjY - padY;

    // Clamp hinge so all 4 card corners remain strictly inside the box
    const minCx = minCardCx - centerOffX;
    const maxCx = maxCardCx - centerOffX;
    if (minCx <= maxCx) {
      cx = Math.max(minCx, Math.min(maxCx, cx));
    } else {
      cx = 0;
    }

    const minCy = Math.max(minCardCy - centerOffY, ANCHOR_Y - maxLen);
    const maxCy = Math.min(maxCardCy - centerOffY, ANCHOR_Y - REST_LENGTH * 0.65);
    if (minCy <= maxCy) {
      cy = Math.max(minCy, Math.min(maxCy, cy));
    } else {
      cy = ANCHOR_Y - REST_LENGTH;
    }

    return { x: cx, y: cy };
  };

  // Convert pointer event clientX/Y to world coords on z = 0 plane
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

  // Window pointer handlers + conditional touch scroll blocking ONLY while dragging card
  useEffect(() => {
    const dom = gl.domElement;

    const onMove = (e: PointerEvent) => {
      const s = simRef.current;
      if (!s.dragging) return;
      if (Math.hypot(e.clientX - s.sx, e.clientY - s.sy) > 6) s.moved = true;

      const world = clientToWorld(e.clientX, e.clientY);
      const nextRawX = world.x + scratch.grabOffset.x;
      const nextRawY = world.y + scratch.grabOffset.y;
      const clamped = clampEndInsideBox(nextRawX, nextRawY);

      s.relVelX = (clamped.x - s.dragTargetX) * 28;
      s.relVelY = (clamped.y - s.dragTargetY) * 28;
      s.dragTargetX = clamped.x;
      s.dragTargetY = clamped.y;

      // Subtle twist torque from horizontal drag speed
      s.twistVel = Math.max(-6, Math.min(6, s.twistVel + (clamped.x - s.prevEndX) * 1.9));
      s.prevEndX = clamped.x;
      s.prevEndY = clamped.y;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (simRef.current.dragging) {
        e.preventDefault();
      }
    };

    const onUp = (e: PointerEvent) => {
      const s = simRef.current;
      if (!s.dragging) return;
      s.dragging = false;
      dom.style.touchAction = 'pan-y';
      dom.style.cursor = 'grab';
      if (dom.hasPointerCapture(e.pointerId)) {
        dom.releasePointerCapture(e.pointerId);
      }

      if (!s.moved) {
        onToggleFlip();
        return;
      }

      // Inject smooth release velocity into end node so card springs back & bounces
      const end = s.nodes[NODE_COUNT - 1];
      const clampedVx = Math.max(-12, Math.min(12, s.relVelX));
      const clampedVy = Math.max(-10, Math.min(10, s.relVelY));
      end.px = end.x - clampedVx * 0.01;
      end.py = end.y - clampedVy * 0.01;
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
  }, [gl, camera, viewport, onToggleFlip]);

  useFrame((_, rawDt) => {
    const s = simRef.current;
    const dt = Math.min(rawDt, 0.033);
    s.time += dt;

    if (reducedMotion) {
      // Reduced motion: card completely still, crisp straight strap
      for (let i = 0; i < NODE_COUNT; i++) {
        s.nodes[i].x = ANCHOR_X;
        s.nodes[i].y = ANCHOR_Y - i * SEG_REST;
        s.nodes[i].z = 0;
        s.nodes[i].px = s.nodes[i].x;
        s.nodes[i].py = s.nodes[i].y;
        s.nodes[i].pz = 0;
      }
      s.flipAngle = flipped ? Math.PI : 0;
      s.twistAngle = 0;

      updateRibbon(0);
      const end = s.nodes[NODE_COUNT - 1];
      if (clipGroupRef.current) {
        clipGroupRef.current.position.set(end.x, end.y, end.z);
        clipGroupRef.current.rotation.set(0, 0, 0);
      }
      if (cardGroupRef.current) {
        cardGroupRef.current.rotation.set(0, s.flipAngle, 0);
      }
      return;
    }

    const subDt = dt / SUBSTEPS;
    const damping = s.dragging ? 0.96 : 0.992; // lively bounce that settles naturally in ~2-3s
    const idleWindX =
      Math.sin(s.time * 0.92) * 0.22 + Math.sin(s.time * 1.67 + 1.1) * 0.09;
    const idleWindZ = Math.cos(s.time * 0.71) * 0.05;

    for (let step = 0; step < SUBSTEPS; step++) {
      // 1. Verlet integration
      for (let i = 1; i < NODE_COUNT; i++) {
        const n = s.nodes[i];
        const vx = (n.x - n.px) * damping;
        const vy = (n.y - n.py) * damping;
        const vz = (n.z - n.pz) * damping;
        n.px = n.x;
        n.py = n.y;
        n.pz = n.z;

        // Extra gentle weight on bottom node carrying the card mass
        const massForceY = i === NODE_COUNT - 1 ? GRAVITY * 1.38 : GRAVITY;
        const wind = i === NODE_COUNT - 1 ? idleWindX : idleWindX * 0.45;
        n.x += vx + wind * subDt * subDt;
        n.y += vy + massForceY * subDt * subDt;
        n.z += vz + idleWindZ * subDt * subDt;
      }

      // 2. Elastic spring constraints (soft compliance when stretched, smooth curve)
      for (let iter = 0; iter < SOLVER_ITERS; iter++) {
        // Pin top anchor
        s.nodes[0].x = ANCHOR_X;
        s.nodes[0].y = ANCHOR_Y;
        s.nodes[0].z = 0;

        // Pin end node to dragged target while actively dragging
        if (s.dragging) {
          const end = s.nodes[NODE_COUNT - 1];
          end.x += (s.dragTargetX - end.x) * 0.55;
          end.y += (s.dragTargetY - end.y) * 0.55;
          end.z *= 0.85;
        }

        for (let i = 0; i < NODE_COUNT - 1; i++) {
          const a = s.nodes[i];
          const b = s.nodes[i + 1];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dz = b.z - a.z;
          const dist = Math.hypot(dx, dy, dz) || 1e-5;
          const diff = dist - SEG_REST;

          // Elastic compliance: softer when pulled past rest length so band stretches smoothly!
          const stiffness = diff > 0 ? 0.62 : 0.45;
          const corr = (diff / dist) * stiffness;

          const wA = i === 0 ? 0 : 0.5;
          const wB = s.dragging && i + 1 === NODE_COUNT - 1 ? 0 : i === 0 ? 1 : 0.5;
          const wSum = wA + wB || 1;
          const fA = wA / wSum;
          const fB = wB / wSum;

          a.x += dx * corr * fA;
          a.y += dy * corr * fA;
          a.z += dz * corr * fA;
          b.x -= dx * corr * fB;
          b.y -= dy * corr * fB;
          b.z -= dz * corr * fB;
        }
      }

      // Soft safety bound so bouncing card never exits box
      const end = s.nodes[NODE_COUNT - 1];
      const boxClamped = clampEndInsideBox(end.x, end.y);
      if (boxClamped.x !== end.x) {
        end.x = boxClamped.x;
        end.px = end.x;
      }
      if (boxClamped.y !== end.y) {
        end.y = boxClamped.y;
        end.py = end.y;
      }
    }

    // 3. Spring-damped Flip & Twist around Y axis (settles naturally in ~2-3s)
    const targetFlip = flipped ? Math.PI : 0;
    const flipK = 22;
    const flipC = 4.6;
    s.flipVel += (-flipK * (s.flipAngle - targetFlip) - flipC * s.flipVel) * dt;
    s.flipAngle += s.flipVel * dt;

    // Gentle idle twist coupled with lateral velocity
    const endNode = s.nodes[NODE_COUNT - 1];
    const prevNode = s.nodes[NODE_COUNT - 2];
    const endVelX = (endNode.x - endNode.px) / Math.max(subDt, 0.004);
    const twistTarget = Math.sin(s.time * 0.72) * 0.045 + endVelX * 0.03;
    const twistK = 14;
    const twistC = 2.6;
    s.twistVel += (-twistK * (s.twistAngle - twistTarget) - twistC * s.twistVel) * dt;
    s.twistAngle += s.twistVel * dt;

    // Update curved elastic strap mesh
    const totalTwist = s.twistAngle + (s.flipAngle - targetFlip) * 0.12;
    updateRibbon(totalTwist);

    // Orient clip and card cleanly along final strap segment tangent
    const tx = endNode.x - prevNode.x;
    const ty = endNode.y - prevNode.y;
    const tz = endNode.z - prevNode.z;
    const tiltZ = computeTiltZ(tx, ty);
    const tiltX = Math.max(-0.2, Math.min(0.2, Math.atan2(tz, Math.hypot(tx, ty)) * 0.75));

    if (clipGroupRef.current) {
      clipGroupRef.current.position.set(endNode.x, endNode.y, endNode.z);
      clipGroupRef.current.rotation.set(tiltX, 0, tiltZ);
    }
    if (cardGroupRef.current) {
      cardGroupRef.current.rotation.set(0, s.flipAngle + s.twistAngle, 0);
    }
  });

  return (
    <group>
      {/* Top anchor cap */}
      <mesh position={[ANCHOR_X, ANCHOR_Y, 0]}>
        <cylinderGeometry args={[0.16, 0.16, 0.22, 24]} />
        <meshStandardMaterial color="#ff5c39" roughness={0.35} metalness={0.45} />
      </mesh>

      {/* Smooth curved stretchable Verlet strap ribbon */}
      <mesh ref={ribbonMeshRef} geometry={ribbonGeo} frustumCulled={false}>
        <meshStandardMaterial
          map={strapTex}
          roughness={0.62}
          metalness={0.05}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Metal clip + hanging card locked to final Verlet node */}
      <group ref={clipGroupRef} position={[ANCHOR_X, ANCHOR_Y - REST_LENGTH, 0]}>
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[0.68, CLIP_H, 0.16]} />
          <meshStandardMaterial color="#e8e8e8" metalness={0.82} roughness={0.22} />
        </mesh>

        {/* ~40% larger ID card mesh (3.86 × 5.79) with un-tonemapped exact sRGB faces */}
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
              // Synthetic pointer events may not have an active pointerId
            }

            const end = s.nodes[NODE_COUNT - 1];
            const world = clientToWorld(e.clientX, e.clientY);
            scratch.grabOffset.set(end.x - world.x, end.y - world.y, 0);
            s.dragTargetX = end.x;
            s.dragTargetY = end.y;
            s.prevEndX = end.x;
            s.prevEndY = end.y;
            s.relVelX = 0;
            s.relVelY = 0;
          }}
          onPointerOver={() => {
            gl.domElement.style.cursor = 'grab';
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
          {/* Front face: exact sRGB, ZERO tone mapping, zero glare */}
          <mesh position={[0, 0, CARD_THICK / 2 + 0.004]}>
            <planeGeometry args={[CARD_W, CARD_H]} />
            <meshBasicMaterial map={frontTex} toneMapped={false} />
          </mesh>
          {/* Back face: exact sRGB, ZERO tone mapping, zero glare */}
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
      camera={{ position: [0, 0.35, 10.6], fov: 48 }}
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
