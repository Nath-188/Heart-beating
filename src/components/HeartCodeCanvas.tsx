import { useEffect, useRef, useState } from 'react';
import {
  generateGirlCodePoints,
  generateOutlineHeart,
  OutlineHeartPoint,
} from '../utils/coupleGenerator';
import { GardenLayout, generateGardenLayout } from '../utils/gardenGenerator';
import { generateHeartLayout, HeartLayout } from '../utils/heartGenerator';
import { soundEngine } from '../utils/sound';

export type ExperienceScene = 'none' | 'heart' | 'couple' | 'garden';
export type ExperiencePhase = 'idle' | 'igniting' | 'building' | 'beating';

interface HeartCodeCanvasProps {
  scene: ExperienceScene;
  phase: ExperiencePhase;
  message: string;
  dedication: string;
  replayKey: number;
  onIgniteScene: (target: 'heart' | 'couple' | 'garden') => void;
  onPhaseChange: (next: ExperiencePhase) => void;
}

interface FlyingSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  char: string;
  life: number;
  maxLife: number;
  size: number;
  color?: string;
}

interface PulseWave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color?: string;
}

const HEART_INTRO_LINES = (msg: string) => [
  `> "${msg}"`,
  `> const latido = () => true;`,
  `> formando_corazon(0xFF1E42);`,
];

const COUPLE_INTRO_LINES = (msg: string) => [
  `> "${msg}"`,
  `> crear_chicas(pelo_liso, cabello_rizado);`,
  `> abrazo_en_centro();`,
];

const GARDEN_INTRO_LINES = (msg: string) => [
  `> "${msg}"`,
  `> sembrar(hortensias, gatitos);`,
  `> florecer_en_codigo();`,
];

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function HeartCodeCanvas({
  scene,
  phase,
  message,
  dedication,
  replayKey,
  onIgniteScene,
  onPhaseChange,
}: HeartCodeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneRef = useRef<ExperienceScene>(scene);
  const phaseRef = useRef<ExperiencePhase>(phase);
  const messageRef = useRef(message);
  const dedicationRef = useRef(dedication);

  const layoutRef = useRef<HeartLayout | null>(null);
  const outlineHeartRef = useRef<OutlineHeartPoint[]>([]);
  const gardenRef = useRef<GardenLayout | null>(null);

  const [spots, setSpots] = useState({
    heart: { x: 0, y: 0 },
    couple: { x: 0, y: 0 },
    garden: { x: 0, y: 0 },
  });
  const [showHints, setShowHints] = useState(false);

  const pointerRef = useRef({ x: -9999, y: -9999, active: false });
  const spotsRef = useRef({
    heart: { x: 0, y: 0 },
    couple: { x: 0, y: 0 },
    garden: { x: 0, y: 0 },
  });
  const phaseStartRef = useRef<number>(performance.now());
  const beaconBoostRef = useRef(0);
  const sparksRef = useRef<FlyingSpark[]>([]);
  const wavesRef = useRef<PulseWave[]>([]);
  const lastBeatCountRef = useRef(-1);
  const beatPhaseRef = useRef(0);
  const excitementRef = useRef(0);
  const lastTickRef = useRef(0);
  const trailCooldownRef = useRef(0);
  const happyKittyUntilRef = useRef<number[]>([0, 0, 0]);

  useEffect(() => {
    sceneRef.current = scene;
    phaseRef.current = phase;
    phaseStartRef.current = performance.now();
    lastTickRef.current = 0;
    beatPhaseRef.current = 0;
    lastBeatCountRef.current = -1;
    excitementRef.current = 0;
    if (phase === 'idle') {
      sparksRef.current = [];
      wavesRef.current = [];
    }
  }, [scene, phase, replayKey]);

  useEffect(() => {
    messageRef.current = message;
  }, [message]);

  useEffect(() => {
    dedicationRef.current = dedication;
  }, [dedication]);

  useEffect(() => {
    if (phase !== 'idle') {
      setShowHints(false);
      return;
    }
    const timer = window.setTimeout(() => setShowHints(true), 1600);
    return () => window.clearTimeout(timer);
  }, [phase, replayKey]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const updateLayout = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Spot 1: Right-lower side -> filled "i LOVE you" red code heart
      const hx = width < 640 ? width * 0.75 : width * 0.74;
      const hy = width < 640 ? height * 0.65 : height * 0.63;

      // Spot 2: Left-upper side -> two code girls hugging + outline-only heart
      const cx = width < 640 ? width * 0.24 : width * 0.24;
      const cy = width < 640 ? height * 0.35 : height * 0.35;

      // Spot 3: Right-upper side -> hydrangeas & kitty faces made of code
      const gx = width < 640 ? width * 0.76 : width * 0.76;
      const gy = width < 640 ? height * 0.27 : height * 0.28;

      spotsRef.current = {
        heart: { x: hx, y: hy },
        couple: { x: cx, y: cy },
        garden: { x: gx, y: gy },
      };
      setSpots({
        heart: { x: hx, y: hy },
        couple: { x: cx, y: cy },
        garden: { x: gx, y: gy },
      });

      layoutRef.current = generateHeartLayout(width, height, messageRef.current);

      const minDim = Math.min(width, height);
      const outlineScale = Math.max(125, Math.min(minDim * 0.34, 305));
      outlineHeartRef.current = generateOutlineHeart(
        width * 0.5,
        height * 0.48,
        outlineScale,
        messageRef.current
      );

      gardenRef.current = generateGardenLayout(width, height, messageRef.current);
    };

    updateLayout();
    window.addEventListener('resize', updateLayout);

    let lastTime = performance.now();
    let rafId = 0;

    const spawnBurst = (ox: number, oy: number, count: number, color?: string) => {
      const msg = messageRef.current || 'i LOVE you';
      const tokens = [msg, '♥', '0', '1', '<3', ';', '{}'];
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
        const speed = 45 + Math.random() * 140;
        sparksRef.current.push({
          x: ox,
          y: oy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 20,
          char: tokens[i % tokens.length],
          life: 0,
          maxLife: 1.0 + Math.random() * 0.9,
          size: i % 4 === 0 ? 11 : 10,
          color,
        });
      }
    };

    const drawPinpoint = (
      px: number,
      py: number,
      now: number,
      boost: number,
      tint: 'crimson' | 'rose' | 'lilac',
      subtleMode = false
    ) => {
      const offset = tint === 'rose' ? 1.7 : tint === 'lilac' ? 3.2 : 0;
      const breathe = prefersReducedMotion
        ? 0.7
        : 0.5 + 0.5 * Math.sin(now * 0.0032 + offset);
      const mult = subtleMode ? 0.65 : 1;
      const glowRadius = (24 + breathe * 16 + boost * 34) * mult;

      const rgbCore =
        tint === 'crimson'
          ? '255, 42, 85'
          : tint === 'rose'
            ? '251, 113, 133'
            : '192, 132, 252';
      const rgbRing =
        tint === 'crimson'
          ? '244, 63, 94'
          : tint === 'rose'
            ? '253, 164, 175'
            : '216, 180, 254';

      const spotGlow = ctx.createRadialGradient(px, py, 0, px, py, glowRadius);
      spotGlow.addColorStop(
        0,
        `rgba(${rgbCore}, ${(0.52 + boost * 0.4) * mult})`
      );
      spotGlow.addColorStop(
        0.38,
        `rgba(${rgbRing}, ${(0.18 + boost * 0.25) * mult})`
      );
      spotGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = spotGlow;
      ctx.beginPath();
      ctx.arc(px, py, glowRadius, 0, Math.PI * 2);
      ctx.fill();

      const ringPhase = ((now * 0.00085) + offset * 0.25) % 1;
      const ringR = (6 + ringPhase * 26) * mult;
      ctx.strokeStyle = `rgba(${rgbRing}, ${(1 - ringPhase) * (0.45 + boost * 0.4) * mult})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px, py, ringR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = `rgba(255, 210, 225, ${(0.78 + breathe * 0.22) * mult})`;
      ctx.beginPath();
      ctx.arc(px, py, (2.8 + breathe * 1.1) * mult, 0, Math.PI * 2);
      ctx.fill();
    };

    const render = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const currentScene = sceneRef.current;
      const currentPhase = phaseRef.current;
      const elapsed = (now - phaseStartRef.current) / 1000;
      const layout = layoutRef.current;
      const {
        heart: heartSpot,
        couple: coupleSpot,
        garden: gardenSpot,
      } = spotsRef.current;

      ctx.clearRect(0, 0, width, height);

      if (beaconBoostRef.current > 0) {
        beaconBoostRef.current = Math.max(0, beaconBoostRef.current - dt * 1.4);
      }

      // Compute proximity excitement to OTHER unopened/other gift spots
      let targetExcitement = 0;
      let nearSpotKey: 'heart' | 'couple' | 'garden' | null = null;
      if (currentPhase === 'beating' && pointerRef.current.active) {
        const px = pointerRef.current.x;
        const py = pointerRef.current.y;
        const candidates: Array<{
          key: 'heart' | 'couple' | 'garden';
          pt: { x: number; y: number };
        }> = [];
        if (currentScene !== 'heart') candidates.push({ key: 'heart', pt: heartSpot });
        if (currentScene !== 'couple') candidates.push({ key: 'couple', pt: coupleSpot });
        if (currentScene !== 'garden') candidates.push({ key: 'garden', pt: gardenSpot });

        let minDist = Infinity;
        for (const c of candidates) {
          const d = Math.hypot(px - c.pt.x, py - c.pt.y);
          if (d < minDist) {
            minDist = d;
            nearSpotKey = c.key;
          }
        }
        const maxRange = 210;
        if (minDist < maxRange) {
          targetExcitement = Math.pow(1 - minDist / maxRange, 1.35);
        } else {
          nearSpotKey = null;
        }
      }

      const lerpSpeed = targetExcitement > excitementRef.current ? 5.5 : 2.2;
      excitementRef.current +=
        (targetExcitement - excitementRef.current) *
        Math.min(1, dt * lerpSpeed);

      const excitement = excitementRef.current;
      const cycleSec = 1.15 - excitement * 0.72; // 1.15s normal -> 0.43s accelerated
      let frameBeatIntensity = 0;

      if (currentPhase === 'beating' && !prefersReducedMotion) {
        beatPhaseRef.current += dt / cycleSec;
        const beatIndex = Math.floor(beatPhaseRef.current);
        const t = beatPhaseRef.current - beatIndex;
        if (beatIndex > lastBeatCountRef.current) {
          lastBeatCountRef.current = beatIndex;
          soundEngine.playHeartbeat(excitement);
        }
        const lub = Math.exp(-Math.pow((t - 0.08) / 0.045, 2));
        const dub = 0.62 * Math.exp(-Math.pow((t - 0.24) / 0.045, 2));
        frameBeatIntensity = Math.min(1, lub + dub);
      }

      // ================================================================
      // IDLE: Pure black screen with three mysterious pinpoints
      // ================================================================
      if (currentPhase === 'idle') {
        if (pointerRef.current.active) {
          const px = pointerRef.current.x;
          const py = pointerRef.current.y;
          const d1 = Math.hypot(px - heartSpot.x, py - heartSpot.y);
          const d2 = Math.hypot(px - coupleSpot.x, py - coupleSpot.y);
          const d3 = Math.hypot(px - gardenSpot.x, py - gardenSpot.y);
          const proximity = Math.max(0, 1 - Math.min(d1, d2, d3) / 260);

          const cursorGlow = ctx.createRadialGradient(px, py, 0, px, py, 140);
          cursorGlow.addColorStop(
            0,
            `rgba(190, 18, 60, ${0.03 + proximity * 0.07})`
          );
          cursorGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = cursorGlow;
          ctx.fillRect(px - 140, py - 140, 280, 280);
        }

        drawPinpoint(
          heartSpot.x,
          heartSpot.y,
          now,
          beaconBoostRef.current,
          'crimson'
        );
        drawPinpoint(
          coupleSpot.x,
          coupleSpot.y,
          now,
          beaconBoostRef.current,
          'rose'
        );
        drawPinpoint(
          gardenSpot.x,
          gardenSpot.y,
          now,
          beaconBoostRef.current,
          'lilac'
        );
      }

      // ================================================================
      // IGNITING: Typing opening code lines right from the clicked spot
      // ================================================================
      if (currentPhase === 'igniting') {
        const activeSpot =
          currentScene === 'couple'
            ? coupleSpot
            : currentScene === 'garden'
              ? gardenSpot
              : heartSpot;
        const lines =
          currentScene === 'couple'
            ? COUPLE_INTRO_LINES(messageRef.current || 'i LOVE you')
            : currentScene === 'garden'
              ? GARDEN_INTRO_LINES(messageRef.current || 'i LOVE you')
              : HEART_INTRO_LINES(messageRef.current || 'i LOVE you');

        const totalChars = lines.reduce((sum, l) => sum + l.length, 0);
        const speed = prefersReducedMotion ? 999 : 48;
        const charsShown = Math.floor(elapsed * speed);

        if (charsShown > lastTickRef.current && charsShown <= totalChars) {
          lastTickRef.current = charsShown;
          if (charsShown % 3 === 0) soundEngine.playKeyTick();
        }

        const anchorX = Math.max(
          20,
          Math.min(activeSpot.x - 10, width - 320)
        );
        const anchorY = Math.max(48, activeSpot.y - 54);

        ctx.font = '400 13px "JetBrains Mono", monospace';
        ctx.textBaseline = 'top';

        let remaining = charsShown;
        let cursorX = anchorX;
        let cursorY = anchorY;

        lines.forEach((line, idx) => {
          if (remaining <= 0) return;
          const slice = line.slice(0, remaining);
          remaining -= slice.length;

          const yPos = anchorY + idx * 22;
          if (currentScene === 'garden') {
            ctx.fillStyle =
              idx === 0
                ? 'rgba(216, 180, 254, 0.96)'
                : 'rgba(167, 139, 250, 0.8)';
          } else {
            ctx.fillStyle =
              idx === 0
                ? 'rgba(255, 77, 109, 0.96)'
                : 'rgba(225, 29, 72, 0.78)';
          }
          ctx.fillText(slice, anchorX, yPos);

          cursorX = anchorX + ctx.measureText(slice).width + 3;
          cursorY = yPos;
        });

        if (Math.floor(now * 0.008) % 2 === 0) {
          ctx.fillStyle =
            currentScene === 'garden'
              ? 'rgba(233, 213, 255, 0.95)'
              : 'rgba(255, 120, 145, 0.95)';
          ctx.fillRect(cursorX, cursorY + 2, 7, 14);
        }

        if (elapsed > (prefersReducedMotion ? 0.2 : 1.3)) {
          spawnBurst(
            activeSpot.x,
            activeSpot.y,
            16,
            currentScene === 'garden' ? '196, 181, 253' : undefined
          );
          wavesRef.current.push({
            x: activeSpot.x,
            y: activeSpot.y,
            radius: 4,
            maxRadius: Math.max(width, height) * 0.45,
            alpha: 0.45,
            color: currentScene === 'garden' ? '192, 132, 252' : undefined,
          });
          onPhaseChange('building');
        }
      }

      // ================================================================
      // SCENE 1: FILLED "i LOVE you" RED CODE HEART
      // ================================================================
      if (
        currentScene === 'heart' &&
        (currentPhase === 'building' || currentPhase === 'beating') &&
        layout
      ) {
        const buildDuration = prefersReducedMotion ? 0.3 : 3.6;
        const progress =
          currentPhase === 'beating'
            ? 1
            : Math.min(1, elapsed / buildDuration);

        if (currentPhase === 'building' && progress >= 1) {
          onPhaseChange('beating');
        }

        if (currentPhase === 'building' && elapsed < 1.2) {
          const fadeOut = Math.max(0, 1 - elapsed / 1.2);
          const lines = HEART_INTRO_LINES(messageRef.current || 'i LOVE you');
          const anchorX = Math.max(
            20,
            Math.min(heartSpot.x - 10, width - 320)
          );
          const anchorY = Math.max(48, heartSpot.y - 54);
          ctx.font = '400 13px "JetBrains Mono", monospace';
          ctx.textBaseline = 'top';
          lines.forEach((line, idx) => {
            ctx.fillStyle = `rgba(244, 63, 94, ${fadeOut * 0.65})`;
            ctx.fillText(line, anchorX, anchorY + idx * 22);
          });
        }

        const beatIntensity = frameBeatIntensity;
        const beatScale = 1 + beatIntensity * (0.042 + excitement * 0.018);

        const auraR = layout.heartRadiusPx * (1.45 + beatIntensity * 0.18);
        const auraAlpha =
          (currentPhase === 'beating' ? 0.14 : progress * 0.12) +
          beatIntensity * 0.08;
        const aura = ctx.createRadialGradient(
          layout.centerX,
          layout.centerY,
          10,
          layout.centerX,
          layout.centerY,
          auraR
        );
        aura.addColorStop(0, `rgba(220, 20, 60, ${auraAlpha})`);
        aura.addColorStop(0.55, `rgba(136, 19, 55, ${auraAlpha * 0.45})`);
        aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(layout.centerX, layout.centerY, auraR, 0, Math.PI * 2);
        ctx.fill();

        if (currentPhase === 'building') {
          const typedCount = Math.floor(progress * layout.cells.length);
          if (typedCount - lastTickRef.current > 24) {
            lastTickRef.current = typedCount;
            soundEngine.playKeyTick();
          }
        }

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const px = pointerRef.current.x;
        const py = pointerRef.current.y;
        const hasPointer = pointerRef.current.active;

        for (let i = 0; i < layout.cells.length; i++) {
          const cell = layout.cells[i];
          if (progress < cell.revealAt) continue;

          const ageSinceReveal = (progress - cell.revealAt) * buildDuration;
          const isJustTyped =
            currentPhase === 'building' && ageSinceReveal < 0.18;

          let drawX = layout.centerX + (cell.x - layout.centerX) * beatScale;
          let drawY = layout.centerY + (cell.y - layout.centerY) * beatScale;

          let hoverBoost = 0;
          if (hasPointer) {
            const dx = drawX - px;
            const dy = drawY - py;
            const distSq = dx * dx + dy * dy;
            if (distSq < 6400) {
              const dist = Math.sqrt(distSq);
              hoverBoost = 1 - dist / 80;
              const push = hoverBoost * 5;
              if (dist > 0.1) {
                drawX += (dx / dist) * push;
                drawY += (dy / dist) * push;
              }
            }
          }

          const shimmer = prefersReducedMotion
            ? 0.85
            : 0.78 + 0.22 * Math.sin(now * 0.0026 + cell.phase);

          if (cell.isCenterpiece) {
            ctx.font = `700 ${Math.round(layout.fontSize * 1.12)}px "JetBrains Mono", monospace`;
            if (isJustTyped) {
              ctx.fillStyle = '#ffffff';
            } else {
              const glow = 0.92 + beatIntensity * 0.08;
              ctx.shadowColor = 'rgba(255, 45, 85, 0.85)';
              ctx.shadowBlur = 10 + beatIntensity * 8;
              ctx.fillStyle = `rgba(255, 228, 232, ${glow})`;
            }
            ctx.fillText(cell.char, drawX, drawY);
            ctx.shadowBlur = 0;
            continue;
          }

          ctx.font = `${cell.isLoveWord ? 600 : 400} ${layout.fontSize}px "JetBrains Mono", monospace`;

          if (isJustTyped) {
            ctx.fillStyle = 'rgba(255, 225, 230, 0.98)';
          } else if (cell.isLoveWord) {
            const alpha = Math.min(
              1,
              (0.84 + beatIntensity * 0.16 + hoverBoost * 0.2) * shimmer
            );
            const g = Math.round(52 + hoverBoost * 110 + beatIntensity * 35);
            const b = Math.round(88 + hoverBoost * 100 + beatIntensity * 35);
            ctx.fillStyle = `rgba(255, ${g}, ${b}, ${alpha})`;
          } else if (cell.isEdge) {
            const alpha = Math.min(
              1,
              (0.75 + beatIntensity * 0.2 + hoverBoost * 0.25) * shimmer
            );
            ctx.fillStyle = `rgba(239, 35, 60, ${alpha})`;
          } else {
            const r = Math.round(185 + cell.shade * 45 + hoverBoost * 65);
            const g = Math.round(16 + cell.shade * 22 + hoverBoost * 75);
            const b = Math.round(38 + cell.shade * 26 + hoverBoost * 80);
            const alpha = Math.min(
              0.95,
              (0.56 + cell.shade * 0.25 + beatIntensity * 0.15 + hoverBoost * 0.3) *
                shimmer
            );
            ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
          }

          ctx.fillText(cell.char, drawX, drawY);
        }

        ctx.textAlign = 'left';

        if (currentPhase === 'beating') {
          drawPinpoint(
            coupleSpot.x,
            coupleSpot.y,
            now,
            nearSpotKey === 'couple' ? excitement : 0,
            'rose',
            true
          );
          drawPinpoint(
            gardenSpot.x,
            gardenSpot.y,
            now,
            nearSpotKey === 'garden' ? excitement : 0,
            'lilac',
            true
          );
        }

        if (dedicationRef.current.trim()) {
          const dedAlpha =
            currentPhase === 'beating'
              ? Math.min(0.85, elapsed * 0.9)
              : Math.max(0, (progress - 0.85) * 5);

          if (dedAlpha > 0.01) {
            ctx.textAlign = 'center';
            ctx.font = 'italic 500 22px "Cormorant Garamond", Georgia, serif';
            ctx.fillStyle = `rgba(255, 205, 214, ${dedAlpha})`;
            ctx.fillText(
              dedicationRef.current.trim(),
              layout.centerX,
              layout.centerY + layout.heartRadiusPx * 1.24
            );
            ctx.textAlign = 'left';
          }
        }
      }

      // ================================================================
      // SCENE 2: TWO CODE GIRLS HUGGING + OUTLINE-ONLY CODE HEART
      // ================================================================
      if (
        currentScene === 'couple' &&
        (currentPhase === 'building' || currentPhase === 'beating')
      ) {
        const minDim = Math.min(width, height);
        const centerX = width * 0.5;
        const centerY = height * 0.5;
        const girlHeight = Math.max(175, Math.min(minDim * 0.42, 275));

        const totalBuildSec = prefersReducedMotion ? 0.35 : 5.6;
        const tTotal = currentPhase === 'beating' ? totalBuildSec : elapsed;

        if (currentPhase === 'building' && elapsed >= totalBuildSec) {
          onPhaseChange('beating');
        }

        if (currentPhase === 'building' && elapsed < 1.1) {
          const fadeOut = Math.max(0, 1 - elapsed / 1.1);
          const lines = COUPLE_INTRO_LINES(messageRef.current || 'i LOVE you');
          const anchorX = Math.max(
            20,
            Math.min(coupleSpot.x - 10, width - 320)
          );
          const anchorY = Math.max(48, coupleSpot.y - 54);
          ctx.font = '400 13px "JetBrains Mono", monospace';
          ctx.textBaseline = 'top';
          lines.forEach((line, idx) => {
            ctx.fillStyle = `rgba(251, 113, 133, ${fadeOut * 0.65})`;
            ctx.fillText(line, anchorX, anchorY + idx * 22);
          });
        }

        const walkProgress = prefersReducedMotion
          ? 1
          : Math.min(1, tTotal / 2.9);
        const walkEased = easeInOutCubic(walkProgress);

        const embraceT = prefersReducedMotion
          ? 1
          : Math.max(0, Math.min(1, (tTotal - 2.6) / 1.1));
        const embraceEased = easeInOutCubic(embraceT);

        const outlineProgress =
          currentPhase === 'beating'
            ? 1
            : prefersReducedMotion
              ? 1
              : Math.max(0, Math.min(1, (tTotal - 3.4) / 2.1));

        const beatIntensity = frameBeatIntensity;
        const beatScale = 1 + beatIntensity * (0.036 + excitement * 0.018);

        const startLeftX = Math.max(40, width * 0.08);
        const startRightX = Math.min(width - 40, width * 0.92);
        const hugOffset = girlHeight * (0.14 - embraceEased * 0.055);
        const leftX = startLeftX + (centerX - hugOffset - startLeftX) * walkEased;
        const rightX =
          startRightX + (centerX + hugOffset - startRightX) * walkEased;

        const walkBobL =
          (1 - embraceEased) * Math.abs(Math.sin(tTotal * 4.2)) * -4;
        const walkBobR =
          (1 - embraceEased) * Math.abs(Math.cos(tTotal * 4.2)) * -4;
        const gentleSway =
          currentPhase === 'beating' && !prefersReducedMotion
            ? Math.sin(now * 0.0016) * 2
            : 0;

        const girlsCenterY = centerY + girlHeight * 0.06;

        if (embraceEased > 0.1) {
          const hugAura = ctx.createRadialGradient(
            centerX,
            girlsCenterY - girlHeight * 0.12,
            4,
            centerX,
            girlsCenterY - girlHeight * 0.12,
            girlHeight * 0.65
          );
          hugAura.addColorStop(
            0,
            `rgba(244, 63, 94, ${0.14 * embraceEased + beatIntensity * 0.08})`
          );
          hugAura.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = hugAura;
          ctx.beginPath();
          ctx.arc(
            centerX,
            girlsCenterY - girlHeight * 0.12,
            girlHeight * 0.65,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }

        if (
          currentPhase === 'building' &&
          walkProgress > 0.04 &&
          walkProgress < 0.92 &&
          now - trailCooldownRef.current > 110
        ) {
          trailCooldownRef.current = now;
          sparksRef.current.push({
            x: leftX - 10,
            y: girlsCenterY + girlHeight * 0.44,
            vx: -18 - Math.random() * 14,
            vy: -12 - Math.random() * 16,
            char: Math.random() > 0.5 ? '0' : '1',
            life: 0,
            maxLife: 0.75,
            size: 9,
          });
          sparksRef.current.push({
            x: rightX + 10,
            y: girlsCenterY + girlHeight * 0.44,
            vx: 18 + Math.random() * 14,
            vy: -12 - Math.random() * 16,
            char: Math.random() > 0.5 ? 'i' : '♥',
            life: 0,
            maxLife: 0.75,
            size: 9,
          });
        }

        const girl1 = generateGirlCodePoints({
          originX: leftX + gentleSway,
          originY: girlsCenterY + walkBobL,
          heightPx: girlHeight,
          style: 'short-straight',
          facing: 1,
          walkPhase: tTotal * 4.4,
          embraceT: embraceEased,
          timeSec: now * 0.001,
        });

        const girl2 = generateGirlCodePoints({
          originX: rightX + gentleSway,
          originY: girlsCenterY + walkBobR,
          heightPx: girlHeight,
          style: 'long-curly',
          facing: -1,
          walkPhase: tTotal * 4.4 + Math.PI * 0.65,
          embraceT: embraceEased,
          timeSec: now * 0.001,
        });

        const codeFontPx = Math.max(7.5, Math.min(girlHeight / 27, 9.8));
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const px = pointerRef.current.x;
        const py = pointerRef.current.y;
        const hasPointer = pointerRef.current.active;

        const drawGirlPoints = (pts: ReturnType<typeof generateGirlCodePoints>) => {
          for (let i = 0; i < pts.length; i++) {
            const p = pts[i];
            let drawX = p.x;
            let drawY = p.y;

            let hoverBoost = 0;
            if (hasPointer) {
              const dx = drawX - px;
              const dy = drawY - py;
              const dSq = dx * dx + dy * dy;
              if (dSq < 4900) {
                const dist = Math.sqrt(dSq);
                hoverBoost = 1 - dist / 70;
                if (dist > 0.1) {
                  drawX += (dx / dist) * hoverBoost * 3.5;
                  drawY += (dy / dist) * hoverBoost * 3.5;
                }
              }
            }

            const shimmer = prefersReducedMotion
              ? 0.9
              : 0.8 + 0.2 * Math.sin(now * 0.003 + p.phase);

            if (p.part === 'hair') {
              ctx.font = `600 ${codeFontPx}px "JetBrains Mono", monospace`;
              const alpha = Math.min(1, (0.9 + hoverBoost * 0.15) * shimmer);
              ctx.fillStyle = `rgba(255, 165, 185, ${alpha})`;
            } else if (p.part === 'arm') {
              ctx.font = `600 ${codeFontPx}px "JetBrains Mono", monospace`;
              const alpha = Math.min(
                1,
                (0.75 + embraceEased * 0.22 + hoverBoost * 0.2) * shimmer
              );
              ctx.fillStyle = `rgba(255, 220, 228, ${alpha})`;
            } else if (p.part === 'face') {
              ctx.font = `400 ${codeFontPx}px "JetBrains Mono", monospace`;
              ctx.fillStyle = `rgba(253, 164, 175, ${0.65 * shimmer})`;
            } else {
              ctx.font = `500 ${codeFontPx}px "JetBrains Mono", monospace`;
              const r = Math.round(215 + p.shade * 35 + hoverBoost * 40);
              const g = Math.round(28 + p.shade * 32 + hoverBoost * 70);
              const b = Math.round(62 + p.shade * 38 + hoverBoost * 70);
              ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${Math.min(0.95, (0.72 + p.shade * 0.2) * shimmer)})`;
            }

            ctx.fillText(p.char, drawX, drawY);
          }
        };

        drawGirlPoints(girl1);
        drawGirlPoints(girl2);

        const outlinePts = outlineHeartRef.current;
        if (outlineProgress > 0 && outlinePts.length > 0) {
          const outlineCenterX = centerX;
          const outlineCenterY = height * 0.48;
          const outlineFont = Math.max(10, Math.min(minDim / 54, 13));

          if (currentPhase === 'building') {
            const count = Math.floor(outlineProgress * outlinePts.length);
            if (count - lastTickRef.current > 6) {
              lastTickRef.current = count;
              soundEngine.playKeyTick();
            }
          }

          for (let i = 0; i < outlinePts.length; i++) {
            const pt = outlinePts[i];
            if (outlineProgress < pt.revealAt) break;

            const age = (outlineProgress - pt.revealAt) * 2.1;
            const isHead = currentPhase === 'building' && age < 0.14;

            let dx = outlineCenterX + (pt.x - outlineCenterX) * beatScale;
            let dy = outlineCenterY + (pt.y - outlineCenterY) * beatScale;

            let hoverBoost = 0;
            if (hasPointer) {
              const pdx = dx - px;
              const pdy = dy - py;
              const dSq = pdx * pdx + pdy * pdy;
              if (dSq < 5600) {
                const dist = Math.sqrt(dSq);
                hoverBoost = 1 - dist / 75;
                if (dist > 0.1) {
                  dx += (pdx / dist) * hoverBoost * 4;
                  dy += (pdy / dist) * hoverBoost * 4;
                }
              }
            }

            const shimmer = prefersReducedMotion
              ? 0.9
              : 0.8 + 0.2 * Math.sin(now * 0.0028 + pt.phase);

            ctx.font = `${pt.isLoveWord ? 700 : 500} ${outlineFont}px "JetBrains Mono", monospace`;

            if (isHead) {
              ctx.shadowColor = 'rgba(255, 110, 140, 0.95)';
              ctx.shadowBlur = 12;
              ctx.fillStyle = '#ffffff';
            } else if (pt.isLoveWord) {
              ctx.shadowColor = 'rgba(244, 63, 94, 0.7)';
              ctx.shadowBlur = 8 + beatIntensity * 6;
              ctx.fillStyle = `rgba(255, 224, 230, ${Math.min(1, (0.9 + beatIntensity * 0.1) * shimmer)})`;
            } else {
              ctx.shadowColor = 'rgba(225, 29, 72, 0.55)';
              ctx.shadowBlur = 5 + beatIntensity * 5;
              ctx.fillStyle = `rgba(244, 55, 86, ${Math.min(1, (0.78 + beatIntensity * 0.18 + hoverBoost * 0.2) * shimmer)})`;
            }

            ctx.fillText(pt.char, dx, dy);
            ctx.shadowBlur = 0;
          }
        }

        ctx.textAlign = 'left';

        if (currentPhase === 'beating') {
          drawPinpoint(
            heartSpot.x,
            heartSpot.y,
            now,
            nearSpotKey === 'heart' ? excitement : 0,
            'crimson',
            true
          );
          drawPinpoint(
            gardenSpot.x,
            gardenSpot.y,
            now,
            nearSpotKey === 'garden' ? excitement : 0,
            'lilac',
            true
          );
        }

        if (dedicationRef.current.trim()) {
          const dedAlpha =
            currentPhase === 'beating'
              ? Math.min(0.85, elapsed * 0.9)
              : Math.max(0, (outlineProgress - 0.65) * 2.5);
          if (dedAlpha > 0.01) {
            ctx.textAlign = 'center';
            ctx.font = 'italic 500 22px "Cormorant Garamond", Georgia, serif';
            ctx.fillStyle = `rgba(255, 205, 214, ${dedAlpha})`;
            ctx.fillText(
              dedicationRef.current.trim(),
              centerX,
              centerY + Math.min(minDim * 0.34, 305) * 1.15
            );
            ctx.textAlign = 'left';
          }
        }
      }

      // ================================================================
      // SCENE 3: HYDRANGEAS & KITTY FACES MADE OF CODE
      // ================================================================
      if (
        currentScene === 'garden' &&
        (currentPhase === 'building' || currentPhase === 'beating') &&
        gardenRef.current
      ) {
        const garden = gardenRef.current;
        const buildDuration = prefersReducedMotion ? 0.35 : 4.2;
        const progress =
          currentPhase === 'beating'
            ? 1
            : Math.min(1, elapsed / buildDuration);

        if (currentPhase === 'building' && progress >= 1) {
          onPhaseChange('beating');
        }

        if (currentPhase === 'building' && elapsed < 1.15) {
          const fadeOut = Math.max(0, 1 - elapsed / 1.15);
          const lines = GARDEN_INTRO_LINES(messageRef.current || 'i LOVE you');
          const anchorX = Math.max(
            20,
            Math.min(gardenSpot.x - 10, width - 320)
          );
          const anchorY = Math.max(48, gardenSpot.y - 54);
          ctx.font = '400 13px "JetBrains Mono", monospace';
          ctx.textBaseline = 'top';
          lines.forEach((line, idx) => {
            ctx.fillStyle = `rgba(216, 180, 254, ${fadeOut * 0.65})`;
            ctx.fillText(line, anchorX, anchorY + idx * 22);
          });
        }

        if (currentPhase === 'building') {
          const typedCount = Math.floor(
            progress * (garden.hydrangeas.length + garden.kitties.length)
          );
          if (typedCount - lastTickRef.current > 22) {
            lastTickRef.current = typedCount;
            soundEngine.playKeyTick();
          }
        }

        // Gentle soft lilac & rose garden aura
        const centerX = width * 0.5;
        const centerY = height * 0.5;
        const minDim = Math.min(width, height);
        const gardenAura = ctx.createRadialGradient(
          centerX,
          centerY,
          12,
          centerX,
          centerY,
          Math.min(minDim * 0.45, 360)
        );
        gardenAura.addColorStop(0, `rgba(167, 139, 250, ${0.09 * progress})`);
        gardenAura.addColorStop(0.5, `rgba(244, 114, 182, ${0.05 * progress})`);
        gardenAura.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = gardenAura;
        ctx.beginPath();
        ctx.arc(centerX, centerY, Math.min(minDim * 0.45, 360), 0, Math.PI * 2);
        ctx.fill();

        const px = pointerRef.current.x;
        const py = pointerRef.current.y;
        const hasPointer = pointerRef.current.active;

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // 1. Render Hydrangea blooms, stems, and leaves
        for (let i = 0; i < garden.hydrangeas.length; i++) {
          const h = garden.hydrangeas[i];
          if (progress < h.revealAt) continue;

          const age = (progress - h.revealAt) * buildDuration;
          const isJustTyped = currentPhase === 'building' && age < 0.16;

          const breeze =
            prefersReducedMotion || h.kind === 'stem'
              ? 0
              : Math.sin(now * 0.0018 + h.phase) * 1.6;
          let drawX = h.x + breeze;
          let drawY = h.y;

          let hoverBoost = 0;
          if (hasPointer) {
            const dx = drawX - px;
            const dy = drawY - py;
            const dSq = dx * dx + dy * dy;
            if (dSq < 5600) {
              const dist = Math.sqrt(dSq);
              hoverBoost = 1 - dist / 75;
              if (dist > 0.1) {
                drawX += (dx / dist) * hoverBoost * 4.5;
                drawY += (dy / dist) * hoverBoost * 4.5;
              }
            }
          }

          const shimmer = prefersReducedMotion
            ? 0.88
            : 0.8 + 0.2 * Math.sin(now * 0.0028 + h.phase);

          ctx.font = `${h.kind === 'core' ? 700 : 500} ${garden.fontSize}px "JetBrains Mono", monospace`;

          if (isJustTyped) {
            ctx.fillStyle = '#ffffff';
          } else if (h.colorGroup === 'sage') {
            const alpha = Math.min(0.9, (0.55 + h.shade * 0.3 + hoverBoost * 0.2) * shimmer);
            ctx.fillStyle =
              h.kind === 'stem'
                ? `rgba(52, 211, 153, ${alpha})`
                : `rgba(110, 231, 183, ${alpha * 0.88})`;
          } else if (h.colorGroup === 'lilac') {
            const alpha = Math.min(1, (0.68 + h.shade * 0.28 + hoverBoost * 0.2) * shimmer);
            ctx.fillStyle =
              h.kind === 'core'
                ? `rgba(245, 243, 255, ${alpha})`
                : `rgba(196, 181, 253, ${alpha})`;
          } else if (h.colorGroup === 'blue') {
            const alpha = Math.min(1, (0.68 + h.shade * 0.28 + hoverBoost * 0.2) * shimmer);
            ctx.fillStyle =
              h.kind === 'core'
                ? `rgba(239, 246, 255, ${alpha})`
                : `rgba(147, 197, 253, ${alpha})`;
          } else {
            const alpha = Math.min(1, (0.7 + h.shade * 0.28 + hoverBoost * 0.2) * shimmer);
            ctx.fillStyle =
              h.kind === 'core'
                ? `rgba(255, 241, 242, ${alpha})`
                : `rgba(249, 168, 212, ${alpha})`;
          }

          ctx.fillText(h.char, drawX, drawY);
        }

        // 2. Render adorable code-art Kitty Faces
        const blinkStates = garden.kittyMetas.map((meta) => {
          if (prefersReducedMotion) return false;
          if (now < (happyKittyUntilRef.current[meta.index] || 0)) return true;
          const cycle = (now * 0.001 + meta.blinkOffset) % 3.6;
          return cycle > 3.38;
        });

        for (let i = 0; i < garden.kitties.length; i++) {
          const k = garden.kitties[i];
          if (progress < k.revealAt) continue;

          const age = (progress - k.revealAt) * buildDuration;
          const isJustTyped = currentPhase === 'building' && age < 0.16;

          const meta = garden.kittyMetas[k.kittyIndex];
          const bobY =
            prefersReducedMotion
              ? 0
              : Math.sin(now * 0.0022 + k.kittyIndex * 1.4) * 2.2;
          const whiskerWiggle =
            k.part === 'whisker' && !prefersReducedMotion
              ? Math.sin(now * 0.006 + k.phase) * 1.4
              : 0;

          let drawX = k.x;
          let drawY = k.y + bobY + whiskerWiggle;

          let hoverBoost = 0;
          if (hasPointer) {
            const dx = drawX - px;
            const dy = drawY - py;
            const dSq = dx * dx + dy * dy;
            if (dSq < 4900) {
              const dist = Math.sqrt(dSq);
              hoverBoost = 1 - dist / 70;
              if (dist > 0.1) {
                drawX += (dx / dist) * hoverBoost * 3;
                drawY += (dy / dist) * hoverBoost * 3;
              }
            }
          }

          const isHappyOrHovered =
            blinkStates[k.kittyIndex] ||
            (hasPointer &&
              meta &&
              Math.hypot(px - meta.cx, py - meta.cy) < meta.radius * 0.9);

          let charToDraw = k.char;
          if (k.part === 'eye' && isHappyOrHovered) {
            charToDraw = '^';
          }

          const shimmer = prefersReducedMotion
            ? 0.9
            : 0.84 + 0.16 * Math.sin(now * 0.003 + k.phase);

          if (isJustTyped) {
            ctx.font = `600 ${garden.fontSize}px "JetBrains Mono", monospace`;
            ctx.fillStyle = '#ffffff';
          } else if (k.part === 'eye') {
            ctx.font = `700 ${Math.round(garden.fontSize * 1.25)}px "JetBrains Mono", monospace`;
            ctx.shadowColor = 'rgba(255, 228, 230, 0.8)';
            ctx.shadowBlur = 7;
            ctx.fillStyle = 'rgba(255, 245, 247, 0.98)';
          } else if (k.part === 'noseMouth') {
            ctx.font = `700 ${Math.round(garden.fontSize * 1.1)}px "JetBrains Mono", monospace`;
            ctx.fillStyle = 'rgba(251, 113, 133, 0.98)';
          } else if (k.part === 'innerEar') {
            ctx.font = `600 ${garden.fontSize}px "JetBrains Mono", monospace`;
            ctx.fillStyle = `rgba(244, 114, 182, ${0.88 * shimmer})`;
          } else if (k.part === 'whisker') {
            ctx.font = `500 ${garden.fontSize}px "JetBrains Mono", monospace`;
            ctx.fillStyle = `rgba(253, 230, 238, ${0.85 * shimmer})`;
          } else if (k.part === 'outline') {
            ctx.font = `600 ${garden.fontSize}px "JetBrains Mono", monospace`;
            ctx.fillStyle = `rgba(255, 228, 235, ${Math.min(1, (0.9 + hoverBoost * 0.12) * shimmer)})`;
          } else {
            ctx.font = `400 ${Math.max(7.5, garden.fontSize - 1)}px "JetBrains Mono", monospace`;
            ctx.fillStyle = `rgba(251, 182, 206, ${Math.min(0.85, (0.48 + hoverBoost * 0.3) * shimmer)})`;
          }

          ctx.fillText(charToDraw, drawX, drawY);
          ctx.shadowBlur = 0;
        }

        ctx.textAlign = 'left';

        if (currentPhase === 'beating') {
          drawPinpoint(
            heartSpot.x,
            heartSpot.y,
            now,
            nearSpotKey === 'heart' ? excitement : 0,
            'crimson',
            true
          );
          drawPinpoint(
            coupleSpot.x,
            coupleSpot.y,
            now,
            nearSpotKey === 'couple' ? excitement : 0,
            'rose',
            true
          );
        }

        if (dedicationRef.current.trim()) {
          const dedAlpha =
            currentPhase === 'beating'
              ? Math.min(0.85, elapsed * 0.9)
              : Math.max(0, (progress - 0.82) * 4);
          if (dedAlpha > 0.01) {
            ctx.textAlign = 'center';
            ctx.font = 'italic 500 22px "Cormorant Garamond", Georgia, serif';
            ctx.fillStyle = `rgba(233, 213, 255, ${dedAlpha})`;
            ctx.fillText(
              dedicationRef.current.trim(),
              centerX,
              centerY + Math.min(minDim * 0.34, 290) * 1.15
            );
            ctx.textAlign = 'left';
          }
        }
      }

      // ================================================================
      // EXPANDING SHOCKWAVE RINGS & FLOATING SPARKS
      // ================================================================
      for (let i = wavesRef.current.length - 1; i >= 0; i--) {
        const w = wavesRef.current[i];
        w.radius += 260 * dt;
        w.alpha -= 0.42 * dt;
        if (w.alpha <= 0 || w.radius >= w.maxRadius) {
          wavesRef.current.splice(i, 1);
          continue;
        }
        ctx.strokeStyle = `rgba(${w.color || '244, 63, 94'}, ${w.alpha})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = sparksRef.current.length - 1; i >= 0; i--) {
        const s = sparksRef.current[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          sparksRef.current.splice(i, 1);
          continue;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= 0.97;
        s.vy *= 0.97;

        const alpha = (1 - s.life / s.maxLife) * 0.85;
        ctx.font = `600 ${s.size}px "JetBrains Mono", monospace`;
        ctx.fillStyle = `rgba(${s.color || '255, 92, 122'}, ${alpha})`;
        ctx.fillText(s.char, s.x, s.y);
      }
      ctx.textAlign = 'left';

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', updateLayout);
    };
  }, [message, replayKey, onPhaseChange]);

  const triggerSpot = (target: 'heart' | 'couple' | 'garden') => {
    soundEngine.unlock();
    excitementRef.current = 0;
    beatPhaseRef.current = 0;
    lastBeatCountRef.current = -1;
    const pt = spotsRef.current[target];
    wavesRef.current.push({
      x: pt.x,
      y: pt.y,
      radius: 4,
      maxRadius: 220,
      alpha: 0.7,
      color: target === 'garden' ? '192, 132, 252' : undefined,
    });
    onIgniteScene(target);
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;

    const dHeart = Math.hypot(
      cx - spotsRef.current.heart.x,
      cy - spotsRef.current.heart.y
    );
    const dCouple = Math.hypot(
      cx - spotsRef.current.couple.x,
      cy - spotsRef.current.couple.y
    );
    const dGarden = Math.hypot(
      cx - spotsRef.current.garden.x,
      cy - spotsRef.current.garden.y
    );

    if (phase === 'idle') {
      const candidates: Array<{
        key: 'heart' | 'couple' | 'garden';
        d: number;
      }> = [
        { key: 'heart', d: dHeart },
        { key: 'couple', d: dCouple },
        { key: 'garden', d: dGarden },
      ];
      candidates.sort((a, b) => a.d - b.d);
      if (candidates[0].d <= 115) {
        triggerSpot(candidates[0].key);
      } else {
        beaconBoostRef.current = 1;
      }
      return;
    }

    if (phase === 'beating') {
      if (scene !== 'heart' && dHeart <= 85) {
        triggerSpot('heart');
        return;
      }
      if (scene !== 'couple' && dCouple <= 85) {
        triggerSpot('couple');
        return;
      }
      if (scene !== 'garden' && dGarden <= 85) {
        triggerSpot('garden');
        return;
      }

      if (scene === 'garden' && gardenRef.current) {
        // Make clicked kitty blink happily & burst flower/kitty code sparks
        const now = performance.now();
        gardenRef.current.kittyMetas.forEach((meta) => {
          if (Math.hypot(cx - meta.cx, cy - meta.cy) <= meta.radius * 1.4) {
            happyKittyUntilRef.current[meta.index] = now + 900;
          }
        });
        soundEngine.playKeyTick();
        wavesRef.current.push({
          x: cx,
          y: cy,
          radius: 8,
          maxRadius: 150,
          alpha: 0.45,
          color: '196, 181, 253',
        });
        const msg = messageRef.current || 'i LOVE you';
        const tokens = ['✿', '♥', 'miau', '^ ^', msg, '*'];
        for (let i = 0; i < 12; i++) {
          const angle = (Math.PI * 2 * i) / 12 + Math.random() * 0.3;
          const speed = 45 + Math.random() * 85;
          sparksRef.current.push({
            x: cx,
            y: cy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 20,
            char: tokens[i % tokens.length],
            life: 0,
            maxLife: 1.15,
            size: 11,
            color: i % 2 === 0 ? '216, 180, 254' : '249, 168, 212',
          });
        }
        return;
      }

      const centerX = rect.width * 0.5;
      const centerY = rect.height * 0.49;
      const dist = Math.hypot(cx - centerX, cy - centerY);
      const radiusLimit = Math.min(rect.width, rect.height) * 0.45;

      if (dist <= radiusLimit) {
        soundEngine.playHeartbeat();
        wavesRef.current.push({
          x: centerX,
          y: centerY,
          radius: 12,
          maxRadius: radiusLimit * 1.4,
          alpha: 0.45,
        });
        const msg = messageRef.current || 'i LOVE you';
        const tokens = [msg, '♥', '01', 'const', '<3'];
        for (let i = 0; i < 10; i++) {
          const angle = (Math.PI * 2 * i) / 10 + Math.random() * 0.3;
          const speed = 50 + Math.random() * 90;
          sparksRef.current.push({
            x: cx,
            y: cy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 25,
            char: tokens[i % tokens.length],
            life: 0,
            maxLife: 1.1,
            size: 11,
          });
        }
      }
    }
  };

  return (
    <div className="relative w-full h-full z-10">
      <canvas
        ref={canvasRef}
        onClick={handleCanvasClick}
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          pointerRef.current = {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
            active: true,
          };
        }}
        onPointerLeave={() => {
          pointerRef.current.active = false;
        }}
        className={`block w-full h-full ${
          phase === 'beating' ? 'cursor-pointer' : 'cursor-default'
        }`}
      />

      {/* Spot 1: Right-lower side -> "i LOVE you" red code heart */}
      {(phase === 'idle' || (phase === 'beating' && scene !== 'heart')) && (
        <button
          type="button"
          onClick={() => triggerSpot('heart')}
          aria-label="Activar corazón rojo de código"
          style={{
            left: `${spots.heart.x}px`,
            top: `${spots.heart.y}px`,
          }}
          className="group absolute -translate-x-1/2 -translate-y-1/2 w-24 h-24 rounded-full flex items-center justify-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/80"
        >
          <span
            className={`absolute top-full mt-1 whitespace-nowrap font-code text-xs tracking-wide text-rose-400/70 transition-opacity duration-700 select-none ${
              phase === 'idle' && showHints
                ? 'opacity-100'
                : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'
            }`}
          >
            toca aquí
          </span>
        </button>
      )}

      {/* Spot 2: Left-upper side -> Two code girls hugging + outline-only heart */}
      {(phase === 'idle' || (phase === 'beating' && scene !== 'couple')) && (
        <button
          type="button"
          onClick={() => triggerSpot('couple')}
          aria-label="Activar abrazo de dos chicas en código y contorno de corazón"
          style={{
            left: `${spots.couple.x}px`,
            top: `${spots.couple.y}px`,
          }}
          className="group absolute -translate-x-1/2 -translate-y-1/2 w-24 h-24 rounded-full flex items-center justify-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/80"
        >
          <span
            className={`absolute top-full mt-1 whitespace-nowrap font-code text-xs tracking-wide text-rose-300/65 transition-opacity duration-700 select-none ${
              phase === 'idle' && showHints
                ? 'opacity-100'
                : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'
            }`}
          >
            otro lugar
          </span>
        </button>
      )}

      {/* Spot 3: Right-upper side -> Hydrangeas & kitty faces made of code */}
      {(phase === 'idle' || (phase === 'beating' && scene !== 'garden')) && (
        <button
          type="button"
          onClick={() => triggerSpot('garden')}
          aria-label="Activar flores de hortensias y caras de gatitos en código"
          style={{
            left: `${spots.garden.x}px`,
            top: `${spots.garden.y}px`,
          }}
          className="group absolute -translate-x-1/2 -translate-y-1/2 w-24 h-24 rounded-full flex items-center justify-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/80"
        >
          <span
            className={`absolute top-full mt-1 whitespace-nowrap font-code text-xs tracking-wide text-violet-300/65 transition-opacity duration-700 select-none ${
              phase === 'idle' && showHints
                ? 'opacity-100'
                : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'
            }`}
          >
            un último
          </span>
        </button>
      )}
    </div>
  );
}
