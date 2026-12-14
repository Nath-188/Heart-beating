import { useEffect, useRef } from 'react';

interface CodeRainBackgroundProps {
  active: boolean;
  message: string;
}

interface DropColumn {
  x: number;
  y: number;
  speed: number;
  step: number;
  tokens: string[];
  tokenIndex: number;
  isCrimson: boolean;
}

interface FaintCodeLine {
  xRatio: number;
  yRatio: number;
  text: string;
  typed: number;
  speed: number;
  pauseTimer: number;
}

const NUMBER_TOKENS = [
  '0', '1', '01', '10', '42', '0x4C', '0x6F', '0x76', '0x65',
  '108', '255', '128', '001', '110', '3.14', '16', '13', '0xFF',
  '08', '64', '99', '0101', '1010', '73', '24', '0x01',
];

export function CodeRainBackground({ active, message }: CodeRainBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeRef = useRef(active);
  const messageRef = useRef(message);

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  useEffect(() => {
    messageRef.current = message;
  }, [message]);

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

    let columns: DropColumn[] = [];
    let codeLines: FaintCodeLine[] = [];

    const buildScene = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const colSpacing = width < 640 ? 28 : 34;
      const numCols = Math.ceil(width / colSpacing);
      columns = Array.from({ length: numCols }, (_, i) => {
        const len = 10 + (i % 7);
        const tokens = Array.from(
          { length: len },
          (_, k) => NUMBER_TOKENS[(i * 5 + k * 3) % NUMBER_TOKENS.length]
        );
        return {
          x: i * colSpacing + 10,
          y: -Math.random() * height,
          speed: 18 + (i % 5) * 7 + Math.random() * 10,
          step: 18,
          tokens,
          tokenIndex: 0,
          isCrimson: i % 3 === 0,
        };
      });

      const msg = messageRef.current || 'i LOVE you';
      const snippets = [
        `for (let t = 0; t < 6.2831; t += 0.015) {`,
        `  x = 16 * Math.pow(Math.sin(t), 3);`,
        `  y = 13 * Math.cos(t) - 5 * Math.cos(2 * t);`,
        `  emit("${msg}", x, y);`,
        `}`,
        `01101001 00100000 01001100 01001111 01010110 01000101`,
        `const heartbeat = setInterval(pulse, 1150);`,
        `matrix[32][64] = 0x4C6F7665; // ${msg}`,
      ];

      codeLines = snippets.map((text, idx) => ({
        xRatio: idx % 2 === 0 ? 0.04 : 0.66,
        yRatio: 0.1 + idx * 0.11,
        text,
        typed: Math.floor(Math.random() * text.length),
        speed: 8 + (idx % 4) * 3,
        pauseTimer: 0,
      }));
    };

    buildScene();
    window.addEventListener('resize', buildScene);

    let masterAlpha = 0;
    let lastTime = performance.now();
    let rafId = 0;

    const render = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const targetAlpha = activeRef.current ? 1 : 0;
      masterAlpha += (targetAlpha - masterAlpha) * Math.min(1, dt * 1.4);

      ctx.clearRect(0, 0, width, height);

      if (masterAlpha > 0.005) {
        ctx.font = '400 11px "JetBrains Mono", monospace';
        ctx.textBaseline = 'top';

        // 1. Very faint numeric rain ("muy muy bajito muchos números")
        for (const col of columns) {
          if (!prefersReducedMotion) {
            col.y += col.speed * dt;
            if (col.y - col.tokens.length * col.step > height) {
              col.y = -Math.random() * 180;
            }
          }

          for (let j = 0; j < col.tokens.length; j++) {
            const charY = col.y - j * col.step;
            if (charY < -20 || charY > height + 20) continue;

            const fade = Math.max(0, 1 - j / col.tokens.length);
            const alpha = masterAlpha * fade * (j === 0 ? 0.16 : 0.085);

            ctx.fillStyle = col.isCrimson
              ? `rgba(225, 29, 72, ${alpha})`
              : `rgba(180, 180, 195, ${alpha * 0.72})`;

            const token =
              col.tokens[(j + Math.floor(now * 0.002 + col.x)) % col.tokens.length];
            ctx.fillText(token, col.x, charY);
          }
        }

        // 2. Faint live-typing programming fragments along outer edges
        ctx.font = '300 11px "JetBrains Mono", monospace';
        for (const line of codeLines) {
          if (!prefersReducedMotion) {
            if (line.pauseTimer > 0) {
              line.pauseTimer -= dt;
            } else {
              line.typed += line.speed * dt;
              if (line.typed >= line.text.length) {
                line.typed = line.text.length;
                line.pauseTimer = 3.5;
              }
            }
            if (line.pauseTimer <= 0 && line.typed >= line.text.length) {
              line.typed = 0;
            }
          } else {
            line.typed = line.text.length;
          }

          const visibleText = line.text.slice(0, Math.floor(line.typed));
          const lx = Math.max(16, Math.min(width - 240, width * line.xRatio));
          const ly = height * line.yRatio;

          ctx.fillStyle = `rgba(244, 63, 94, ${masterAlpha * 0.085})`;
          ctx.fillText(visibleText, lx, ly);
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', buildScene);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0"
    />
  );
}
