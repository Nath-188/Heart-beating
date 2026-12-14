export interface CodePoint {
  x: number;
  y: number;
  char: string;
  part: 'hair' | 'body' | 'face' | 'arm' | 'accent';
  shade: number;
  phase: number;
}

export interface OutlineHeartPoint {
  x: number;
  y: number;
  char: string;
  isLoveWord: boolean;
  revealAt: number;
  phase: number;
}

/**
 * Generates an outline-only heart ("solo el contorno") made of code and "i LOVE you".
 * Interior remains completely open so the embracing girls sit clearly inside.
 */
export function generateOutlineHeart(
  centerX: number,
  centerY: number,
  scalePx: number,
  customMessage = 'i LOVE you'
): OutlineHeartPoint[] {
  const cleanMsg = customMessage.trim() || 'i LOVE you';
  const phrase = `${cleanMsg} · ♥ · const love = 1; · `;

  // Sample parametric heart at dense steps and resample by arc length for uniform spacing
  const rawSamples: { x: number; y: number }[] = [];
  const steps = 720;
  for (let i = 0; i < steps; i++) {
    // Start at top cleft (t = 0) and go clockwise
    const t = (i / steps) * Math.PI * 2;
    const hx = 16 * Math.pow(Math.sin(t), 3);
    const hy = -(
      13 * Math.cos(t) -
      5 * Math.cos(2 * t) -
      2 * Math.cos(3 * t) -
      Math.cos(4 * t)
    );
    // Normalize scale (~16 units radius -> scalePx)
    rawSamples.push({
      x: centerX + (hx / 15.5) * scalePx,
      y: centerY + ((hy + 1.8) / 15.5) * scalePx,
    });
  }

  // Compute cumulative arc length
  const cumLen: number[] = [0];
  for (let i = 1; i < rawSamples.length; i++) {
    const dx = rawSamples[i].x - rawSamples[i - 1].x;
    const dy = rawSamples[i].y - rawSamples[i - 1].y;
    cumLen.push(cumLen[i - 1] + Math.hypot(dx, dy));
  }
  const totalLen = cumLen[cumLen.length - 1];

  const charSpacing = Math.max(8.5, Math.min(scalePx / 25, 11.5));
  const numChars = Math.max(80, Math.floor(totalLen / charSpacing));

  const points: OutlineHeartPoint[] = [];
  let sampleIdx = 0;

  for (let i = 0; i < numChars; i++) {
    const targetDist = (i / numChars) * totalLen;
    while (sampleIdx < cumLen.length - 2 && cumLen[sampleIdx + 1] < targetDist) {
      sampleIdx++;
    }

    const p0 = rawSamples[sampleIdx];
    const p1 = rawSamples[sampleIdx + 1];
    const segLen = Math.max(0.0001, cumLen[sampleIdx + 1] - cumLen[sampleIdx]);
    const frac = (targetDist - cumLen[sampleIdx]) / segLen;

    const x = p0.x + (p1.x - p0.x) * frac;
    const y = p0.y + (p1.y - p0.y) * frac;

    const streamPos = i % phrase.length;
    let char = phrase[streamPos];
    const msgIdx = phrase.indexOf(cleanMsg);
    const isLoveWord =
      msgIdx !== -1 &&
      streamPos >= msgIdx &&
      streamPos < msgIdx + cleanMsg.length &&
      char !== ' ';

    if (char === ' ') char = '·';

    points.push({
      x,
      y,
      char,
      isLoveWord,
      revealAt: i / numChars,
      phase: (i * 0.29) % (Math.PI * 2),
    });
  }

  return points;
}

function distToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const c1 = wx * vx + wy * vy;
  if (c1 <= 0) return Math.hypot(px - ax, py - ay);
  const c2 = vx * vx + vy * vy;
  if (c2 <= c1) return Math.hypot(px - bx, py - by);
  const b = c1 / c2;
  return Math.hypot(px - (ax + b * vx), py - (ay + b * vy));
}

function inEllipse(
  px: number,
  py: number,
  cx: number,
  cy: number,
  rx: number,
  ry: number
): boolean {
  const dx = (px - cx) / rx;
  const dy = (py - cy) / ry;
  return dx * dx + dy * dy <= 1;
}

/**
 * Renders a single girl figure in normalized coordinates:
 * - height ~ 2.0 units (y from -1.0 head top to +1.0 feet)
 * - facingDir: +1 facing right (short straight hair), -1 facing left (medium-long curly hair)
 * - walkCycle: continuous phase for subtle walking motion (legs & arm swing)
 * - embraceT: 0 (walking) -> 1 (warmly hugging in center)
 */
export function generateGirlCodePoints(options: {
  originX: number;
  originY: number;
  heightPx: number;
  style: 'short-straight' | 'long-curly';
  facing: 1 | -1;
  walkPhase: number;
  embraceT: number;
  timeSec: number;
}): CodePoint[] {
  const {
    originX,
    originY,
    heightPx,
    style,
    facing,
    walkPhase,
    embraceT,
    timeSec,
  } = options;

  const scale = heightPx / 2.05; // 2.05 normalized units tall
  const stepX = Math.max(5.8, Math.min(heightPx / 34, 7.6));
  const stepY = stepX * 1.24;

  const colsHalf = Math.ceil((scale * 0.72) / stepX);
  const rowsHalf = Math.ceil((scale * 1.1) / stepY);

  const straightChars = ['|', 'l', 'i', '1', '/', '\\', '!', ';'];
  const curlyChars = ['@', '~', 'S', '8', '3', '&', '(', ')', 'c', '∞'];
  const bodyChars = ['i', 'L', 'O', 'V', 'E', 'y', 'o', 'u', '0', '1', '{', '}', ';'];
  const armChars = ['-', '~', '*', '♥', '=', '+'];

  const walkSwing = (1 - embraceT) * Math.sin(walkPhase) * 0.14;
  const headTiltX = embraceT * facing * 0.05;
  const headTiltY = embraceT * 0.02;

  const points: CodePoint[] = [];
  let idx = 0;

  for (let r = -rowsHalf; r <= rowsHalf; r++) {
    const ny = (r * stepY) / scale;
    for (let c = -colsHalf; c <= colsHalf; c++) {
      const nx = (c * stepX) / scale;

      // Mirror x internally so facing=+1 is forward, then flip for facing=-1
      const fx = nx * facing;
      let part: CodePoint['part'] | null = null;

      // 1. Head (oval centered around y = -0.68)
      const headCx = 0.02 + embraceT * 0.04;
      const headCy = -0.68 + headTiltY;
      const inHead = inEllipse(fx, ny, headCx + headTiltX * facing, headCy, 0.155, 0.175);

      // 2. Hair geometry — sharply distinct between the two girls!
      let inHair = false;

      if (style === 'short-straight') {
        // Girl 1: Sleek short straight bob (chin-length, crisp straight strands)
        const crown = inEllipse(fx, ny, -0.02, -0.74, 0.195, 0.165);
        // Back & side straight bob curtains dropping from -0.76 down to -0.44 (chin/neck)
        const backBob =
          fx >= -0.22 &&
          fx <= 0.06 &&
          ny >= -0.76 &&
          ny <= -0.42 &&
          Math.abs(fx - (-0.08 + (ny + 0.76) * -0.08)) <= 0.135;
        // Neat side-swept front straight fringe
        const frontStrand =
          fx >= 0.04 &&
          fx <= 0.175 &&
          ny >= -0.82 &&
          ny <= -0.52 &&
          Math.abs(fx - 0.115) <= 0.055;

        inHair = crown || backBob || frontStrand;
      } else {
        // Girl 2: Voluminous medium-long curly hair cascading past shoulders to mid-back!
        const crown = inEllipse(fx, ny, -0.03, -0.73, 0.22, 0.185);
        // Flowing curly locks from -0.78 down to -0.06 (mid-back / waist level)
        let curlyCascade = false;
        if (ny >= -0.76 && ny <= -0.04) {
          const t = (ny + 0.76) / 0.72; // 0 at top -> 1 at tips
          const sway = Math.sin(timeSec * 2.2 + ny * 9) * 0.022 * (1 - embraceT * 0.5);
          const wave1 = Math.sin(ny * 24 + 0.5) * 0.048;
          const wave2 = Math.cos(ny * 19) * 0.04;

          // Back curly volume
          const backCenter = -0.14 - t * 0.09 + wave1 + sway;
          const backWidth = 0.13 + Math.sin(t * Math.PI) * 0.055;
          if (Math.abs(fx - backCenter) <= backWidth) {
            curlyCascade = true;
          }

          // Shoulder-length curly lock framing front-side of face/shoulder
          if (ny <= -0.24) {
            const frontCenter = 0.08 + wave2 * 0.7 + sway * 0.5;
            if (Math.abs(fx - frontCenter) <= 0.068 && fx > -0.02) {
              curlyCascade = true;
            }
          }
        }
        inHair = crown || curlyCascade;
      }

      // 3. Neck & Torso & Flared Skirt / Dress
      const inNeck =
        fx >= -0.055 && fx <= 0.065 && ny >= -0.53 && ny <= -0.43;

      // Upper torso (shoulders to waist: ny from -0.44 to -0.04)
      let inTorso = false;
      if (ny >= -0.44 && ny <= -0.04) {
        const t = (ny + 0.44) / 0.4; // 0 shoulders -> 1 waist
        const halfW = 0.14 - t * 0.045;
        const centerX = 0.0 + t * 0.015;
        if (Math.abs(fx - centerX) <= halfW) {
          inTorso = true;
        }
      }

      // Flared skirt / dress (waist -0.05 down to +0.52)
      let inSkirt = false;
      if (ny > -0.05 && ny <= 0.52) {
        const t = (ny + 0.05) / 0.57;
        const halfW = 0.095 + t * 0.155;
        const sway = (1 - embraceT) * Math.sin(walkPhase) * 0.03 * t;
        if (Math.abs(fx - sway) <= halfW) {
          inSkirt = true;
        }
      }

      // 4. Legs (from +0.50 down to +0.96)
      const leg1End = { x: 0.05 + walkSwing, y: 0.96 };
      const leg2End = { x: -0.06 - walkSwing, y: 0.95 };
      const inLeg1 = distToSegment(fx, ny, 0.04, 0.48, leg1End.x, leg1End.y) <= 0.045;
      const inLeg2 = distToSegment(fx, ny, -0.04, 0.48, leg2End.x, leg2End.y) <= 0.045;

      // 5. Arms (swinging subtly when walking -> reaching warmly to wrap around partner when embracing!)
      let inArm = false;
      if (embraceT < 0.2) {
        // Walking arm posture: gentle forward reach & natural back swing
        const reach = 0.22 + (1 - embraceT) * Math.sin(walkPhase + Math.PI) * 0.06;
        inArm =
          distToSegment(fx, ny, 0.06, -0.36, reach, -0.14) <= 0.042 ||
          distToSegment(fx, ny, -0.08, -0.36, -0.14 - walkSwing * 0.5, -0.04) <= 0.04;
      } else {
        // Embracing arms: curving tenderly around partner's shoulder & waist
        const reachX = 0.12 + embraceT * 0.34;
        const upperArm =
          style === 'short-straight'
            ? distToSegment(fx, ny, 0.05, -0.37, reachX, -0.32) <= 0.044
            : distToSegment(fx, ny, 0.05, -0.36, reachX, -0.18) <= 0.044;
        const lowerArm =
          style === 'short-straight'
            ? distToSegment(fx, ny, 0.03, -0.25, reachX * 0.9, -0.12) <= 0.04
            : distToSegment(fx, ny, 0.04, -0.28, reachX * 0.92, -0.35) <= 0.04;
        inArm = upperArm || lowerArm;
      }

      // Priority layering so hair curls & embracing arms stay vivid and clear
      if (inHair) {
        part = 'hair';
      } else if (inArm) {
        part = 'arm';
      } else if (inHead) {
        part = 'face';
      } else if (inNeck || inTorso || inSkirt || inLeg1 || inLeg2) {
        part = 'body';
      }

      if (!part) continue;

      let char = '0';
      if (part === 'hair') {
        const pool = style === 'short-straight' ? straightChars : curlyChars;
        char = pool[Math.abs(r * 3 + c * 5) % pool.length];
      } else if (part === 'arm') {
        char = armChars[Math.abs(r + c) % armChars.length];
      } else if (part === 'face') {
        // Delicate profile highlight
        char = fx > 0.1 ? ')' : '·';
      } else {
        char = bodyChars[Math.abs(r * 7 + c * 2) % bodyChars.length];
      }

      points.push({
        x: originX + nx * scale,
        y: originY + ny * scale,
        char,
        part,
        shade: ((idx * 19) % 100) / 100,
        phase: (idx * 0.31) % (Math.PI * 2),
      });
      idx++;
    }
  }

  return points;
}
