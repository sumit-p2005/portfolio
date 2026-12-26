import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PROFILE } from '../data/portfolio';

export interface LanyardCanvasProps {
  flipped: boolean;
  onToggleFlip: () => void;
  resetSignal: number;
}

/** High-res 960x1440 front card texture for razor-sharp text */
function makeFrontTextureCanvas(img: HTMLImageElement | null) {
  const w = 960;
  const h = 1440;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#fafaf7';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#050505';
  ctx.fillRect(0, 0, w, 195);
  ctx.fillStyle = '#ff5c39';
  ctx.fillRect(0, 182, w, 16);

  ctx.fillStyle = '#fafaf7';
  ctx.fillRect(w / 2 - 86, 50, 172, 28);

  ctx.fillStyle = '#fafaf7';
  ctx.font = '800 42px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('LPU · B.TECH CSE', w / 2, 148);

  // Violet portrait block
  ctx.fillStyle = '#5b3df5';
  ctx.fillRect(132, 268, 696, 666);

  if (img) {
    const scale = Math.min(676 / img.naturalWidth, 650 / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, (w - dw) / 2, 284 + (650 - dh), dw, dh);
  }

  ctx.fillStyle = '#0d0d0d';
  ctx.textAlign = 'center';
  ctx.font = '800 76px "JetBrains Mono", monospace';
  ctx.fillText('SUMIT PATEL', w / 2, 1060);

  ctx.fillStyle = '#5b3df5';
  ctx.font = '800 34px "JetBrains Mono", monospace';
  ctx.fillText('CODE -> UI DEVELOPER', w / 2, 1128);

  ctx.fillStyle = '#0d0d0d';
  ctx.fillRect(132, 1188, 696, 5);

  ctx.font = '400 34px "JetBrains Mono", monospace';
  ctx.fillText(`CGPA ${PROFILE.cgpa} · 2025-2029`, w / 2, 1256);

  ctx.fillStyle = '#050505';
  ctx.fillRect(220, 1300, 520, 78);
  ctx.fillStyle = '#5ee7ff';
  ctx.font = '800 34px "JetBrains Mono", monospace';
  ctx.fillText(`@${PROFILE.githubUsername}`, w / 2, 1351);

  return c;
}

/** High-res 960x1440 back card texture */
function makeBackTextureCanvas() {
  const w = 960;
  const h = 1440;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#050505';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#5b3df5';
  ctx.fillRect(0, 0, w, 195);
  ctx.fillStyle = '#fafaf7';
  ctx.fillRect(w / 2 - 86, 50, 172, 28);
  ctx.font = '800 40px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('CONTACT', w / 2, 148);

  ctx.textAlign = 'left';
  const rows: Array<[string, string, string]> = [
    ['EMAIL', PROFILE.email, '#ffe66d'],
    ['GITHUB', `github.com/${PROFILE.githubUsername}`, '#5ee7ff'],
    ['LINKEDIN', 'sumit-patel-79a28937a', '#ff6ac1'],
    ['CAMPUS', PROFILE.university, '#e8e8e8'],
    ['LOCATION', PROFILE.location, '#e8e8e8'],
  ];

  let y = 360;
  for (const [k, v, col] of rows) {
    ctx.fillStyle = '#a8a8a8';
    ctx.font = '400 28px "JetBrains Mono", monospace';
    ctx.fillText(k, 96, y);
    ctx.fillStyle = col;
    ctx.font = '800 36px "JetBrains Mono", monospace';
    ctx.fillText(v, 96, y + 54);
    ctx.fillStyle = 'rgba(232,232,232,0.18)';
    ctx.fillRect(96, y + 96, w - 192, 3);
    y += 174;
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#a8a8a8';
  ctx.font = '400 30px "JetBrains Mono", monospace';
  ctx.fillText('Drag to swing · Click to flip', w / 2, 1340);

  return c;
}

function Rig({ flipped, onToggleFlip, resetSignal }: LanyardCanvasProps) {
  const pivotRef = useRef<THREE.Group>(null);
  const cardRef = useRef<THREE.Group>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);

  const phys = useRef({
    az: 0.1,
    vz: 0,
    ax: 0,
    vx: 0,
    flip: 0,
    dragging: false,
    moved: false,
    sx: 0,
    sy: 0,
    lx: 0,
    ly: 0,
  });

  useEffect(() => {
    const i = new Image();
    i.crossOrigin = 'anonymous';
    i.src = PROFILE.portrait;
    i.onload = () => setImg(i);
  }, []);

  useEffect(() => {
    phys.current.az = 0;
    phys.current.vz = 0;
    phys.current.ax = 0;
    phys.current.vx = 0;
  }, [resetSignal]);

  const frontTex = useMemo(() => {
    const t = new THREE.CanvasTexture(makeFrontTextureCanvas(img));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.needsUpdate = true;
    return t;
  }, [img]);

  const backTex = useMemo(() => {
    const t = new THREE.CanvasTexture(makeBackTextureCanvas());
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.needsUpdate = true;
    return t;
  }, []);

  useEffect(() => () => {
    frontTex.dispose();
    backTex.dispose();
  }, [frontTex, backTex]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const p = phys.current;
    if (!p.dragging) {
      const k = 16;
      const damp = 2.4;
      p.vz += (-k * p.az - damp * p.vz) * dt;
      p.vx += (-k * p.ax - damp * p.vx) * dt;
      p.az += p.vz * dt;
      p.ax += p.vx * dt;
    }
    const target = flipped ? Math.PI : 0;
    p.flip += (target - p.flip) * Math.min(1, dt * 10);

    if (pivotRef.current) {
      pivotRef.current.rotation.z = p.az;
      pivotRef.current.rotation.x = p.ax;
    }
    if (cardRef.current) {
      cardRef.current.rotation.y = p.flip + p.az * 0.35;
    }
  });

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const p = phys.current;
      if (!p.dragging) return;
      const dx = e.clientX - p.lx;
      const dy = e.clientY - p.ly;
      p.lx = e.clientX;
      p.ly = e.clientY;
      if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 6) p.moved = true;
      p.az = Math.max(-0.5, Math.min(0.5, p.az + dx * 0.0045));
      p.ax = Math.max(-0.28, Math.min(0.28, p.ax + dy * 0.003));
      p.vz = dx * 0.04;
      p.vx = dy * 0.025;
    };
    const onUp = () => {
      const p = phys.current;
      if (!p.dragging) return;
      p.dragging = false;
      if (!p.moved) onToggleFlip();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [onToggleFlip]);

  return (
    <group ref={pivotRef} position={[0, 3.05, 0]}>
      <mesh>
        <cylinderGeometry args={[0.12, 0.12, 0.18, 24]} />
        <meshStandardMaterial color="#ff5c39" roughness={0.35} metalness={0.4} />
      </mesh>
      <mesh position={[0, -0.78, 0]}>
        <boxGeometry args={[0.3, 1.56, 0.05]} />
        <meshStandardMaterial color="#5b3df5" roughness={0.7} />
      </mesh>
      <mesh position={[0, -0.78, 0.03]}>
        <boxGeometry args={[0.06, 1.54, 0.01]} />
        <meshStandardMaterial color="#ff5c39" roughness={0.6} />
      </mesh>
      <mesh position={[0, -1.6, 0]}>
        <boxGeometry args={[0.52, 0.28, 0.12]} />
        <meshStandardMaterial color="#e8e8e8" metalness={0.8} roughness={0.25} />
      </mesh>

      {/* ~60% larger ID card mesh (2.75 × 4.12) */}
      <group
        ref={cardRef}
        position={[0, -3.72, 0]}
        onPointerDown={(e) => {
          e.stopPropagation();
          const p = phys.current;
          p.dragging = true;
          p.moved = false;
          p.sx = e.clientX;
          p.sy = e.clientY;
          p.lx = e.clientX;
          p.ly = e.clientY;
        }}
      >
        <mesh>
          <boxGeometry args={[2.76, 4.12, 0.08]} />
          <meshStandardMaterial color="#0d0d0d" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0, 0.042]}>
          <planeGeometry args={[2.72, 4.08]} />
          <meshStandardMaterial map={frontTex} roughness={0.45} />
        </mesh>
        <mesh position={[0, 0, -0.042]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[2.72, 4.08]} />
          <meshStandardMaterial map={backTex} roughness={0.45} />
        </mesh>
      </group>
    </group>
  );
}

export default function LanyardCanvas(props: LanyardCanvasProps) {
  const [fallback, setFallback] = useState(false);
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

  if (fallback) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <button
          type="button"
          onClick={props.onToggleFlip}
          className="w-72 cursor-pointer border border-[#e8e8e8]/30 bg-[#fafaf7] p-6 text-center text-[#0d0d0d]"
        >
          <img
            src={PROFILE.portrait}
            alt="Sumit Patel"
            className="mx-auto h-44 w-44 bg-[#5b3df5] object-contain object-bottom"
          />
          <p className="mt-4 text-lg font-extrabold">SUMIT PATEL</p>
          <p className="text-xs text-[#5b3df5]">CGPA {PROFILE.cgpa}</p>
        </button>
      </div>
    );
  }

  return (
    <Canvas
      dpr={isMobile ? [1, 1.5] : [1.5, 2]}
      camera={{ position: [0, -0.55, 7.3], fov: 48 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          setFallback(true);
        });
      }}
      style={{ width: '100%', height: '100%', touchAction: 'none' }}
    >
      <ambientLight intensity={1.25} />
      <directionalLight position={[4, 5, 5]} intensity={1.15} />
      <directionalLight position={[-4, -2, 3]} intensity={0.4} color="#ff5c39" />
      <Rig {...props} />
    </Canvas>
  );
}
