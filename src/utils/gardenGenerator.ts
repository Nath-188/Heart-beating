export interface HydrangeaPoint {
  x: number;
  y: number;
  char: string;
  kind: 'petal' | 'core' | 'stem' | 'leaf';
  colorGroup: 'blue' | 'lilac' | 'pink' | 'sage';
  revealAt: number;
  phase: number;
  shade: number;
}

export interface KittyPoint {
  x: number;
  y: number;
  char: string;
  part: 'outline' | 'fill' | 'innerEar' | 'eye' | 'noseMouth' | 'whisker';
  kittyIndex: number;
  revealAt: number;
  phase: number;
}

export interface KittyMeta {
  index: number;
  cx: number;
  cy: number;
  radius: number;
  blinkOffset: number;
}

export interface GardenLayout {
  hydrangeas: HydrangeaPoint[];
  kitties: KittyPoint[];
  kittyMetas: KittyMeta[];
  fontSize: number;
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

function pointInTriangle(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number
): boolean {
  const v0x = cx - ax;
  const v0y = cy - ay;
  const v1x = bx - ax;
  const v1y = by - ay;
  const v2x = px - ax;
  const v2y = py - ay;

  const dot00 = v0x * v0x + v0y * v0y;
  const dot01 = v0x * v1x + v0y * v1y;
  const dot02 = v0x * v2x + v0y * v2y;
  const dot11 = v1x * v1x + v1y * v1y;
  const dot12 = v1x * v2x + v1y * v2y;

  const invDenom = 1 / (dot00 * dot11 - dot01 * dot01 || 1);
  const u = (dot11 * dot02 - dot01 * dot12) * invDenom;
  const v = (dot00 * dot12 - dot01 * dot02) * invDenom;
  return u >= 0 && v >= 0 && u + v <= 1;
}

/**
 * Generates lush code-art hydrangea blooms (4-petal floret clusters + stems & leaves)
 * and adorable code-art kitty faces ("flores de hortensias y caras de gatitos").
 */
export function generateGardenLayout(
  width: number,
  height: number,
  customMessage = 'i LOVE you'
): GardenLayout {
  const cleanMsg = customMessage.trim() || 'i LOVE you';
  const minDim = Math.min(width, height);
  const scale = Math.max(130, Math.min(minDim * 0.34, 290));
  const fontSize = Math.max(8, Math.min(scale / 25, 11));

  const cx = width * 0.5;
  const cy = height * 0.51;

  const hydrangeas: HydrangeaPoint[] = [];
  const kitties: KittyPoint[] = [];
  const kittyMetas: KittyMeta[] = [];

  // =========================================================================
  // 1. HYDRANGEA BLOOMS (3 lush rounded umbels of 4-petal code florets)
  // =========================================================================
  const blooms: Array<{
    bx: number;
    by: number;
    br: number;
    colorGroup: 'blue' | 'lilac' | 'pink';
    baseReveal: number;
  }> = [
    {
      bx: cx - scale * 0.62,
      by: cy - scale * 0.12,
      br: scale * 0.42,
      colorGroup: 'lilac',
      baseReveal: 0.08,
    },
    {
      bx: cx + scale * 0.62,
      by: cy - scale * 0.1,
      br: scale * 0.42,
      colorGroup: 'blue',
      baseReveal: 0.14,
    },
    {
      bx: cx,
      by: cy - scale * 0.58,
      br: scale * 0.44,
      colorGroup: 'pink',
      baseReveal: 0.2,
    },
  ];

  const stemChars = ['|', '!', 'i', '1', ';', '/'];
  const leafChars = ['~', '(', ')', 'v', '0', '1', '{', '}'];
  const petalChars = [
    ...cleanMsg.replace(/\s+/g, '').split(''),
    '*',
    '+',
    '✿',
    'o',
    '♥',
  ];

  const stemBaseY = cy + scale * 0.86;

  // Generate stems and broad hydrangea leaves first
  blooms.forEach((b, bIdx) => {
    const stemTopY = b.by + b.br * 0.45;
    const stemSteps = 26;
    for (let s = 0; s <= stemSteps; s++) {
      const t = s / stemSteps; // 0 bottom -> 1 top
      const sy = stemBaseY + (stemTopY - stemBaseY) * t;
      const curveX =
        cx +
        (b.bx - cx) * Math.pow(t, 0.72) +
        Math.sin(t * Math.PI) * (bIdx === 0 ? -12 : bIdx === 1 ? 12 : 0);

      hydrangeas.push({
        x: curveX,
        y: sy,
        char: stemChars[s % stemChars.length],
        kind: 'stem',
        colorGroup: 'sage',
        revealAt: t * 0.22,
        phase: s * 0.3,
        shade: 0.6 + t * 0.3,
      });

      // Second parallel thickness strand for sturdy stem
      if (s % 2 === 0) {
        hydrangeas.push({
          x: curveX + 4,
          y: sy,
          char: stemChars[(s + 2) % stemChars.length],
          kind: 'stem',
          colorGroup: 'sage',
          revealAt: t * 0.22,
          phase: s * 0.3 + 0.5,
          shade: 0.45 + t * 0.3,
        });
      }
    }

    // Two broad serrated hydrangea leaves per outer bloom
    if (bIdx < 2) {
      const leafSide = bIdx === 0 ? -1 : 1;
      const leafOriginX = b.bx + leafSide * b.br * 0.22;
      const leafOriginY = b.by + b.br * 0.92;
      const leafStep = Math.max(7.5, fontSize * 0.9);
      for (let ly = -38; ly <= 38; ly += leafStep) {
        for (let lx = -58; lx <= 58; lx += leafStep) {
          const rx = (lx * leafSide * 0.85 + ly * 0.5) / 52;
          const ry = (-lx * leafSide * 0.45 + ly * 0.85) / 28;
          if (rx * rx + ry * ry <= 1 && rx > -0.85) {
            hydrangeas.push({
              x: leafOriginX + lx,
              y: leafOriginY + ly,
              char: leafChars[Math.abs(Math.round(lx + ly)) % leafChars.length],
              kind: 'leaf',
              colorGroup: 'sage',
              revealAt: 0.16 + ((rx + 1) / 2) * 0.14,
              phase: (lx * 0.1 + ly * 0.1) % (Math.PI * 2),
              shade: 0.5 + 0.5 * (1 - Math.abs(ry)),
            });
          }
        }
      }
    }
  });

  // Pack 4-petal hydrangea florets into each spherical cluster using golden-angle spiral
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  blooms.forEach((b, bIdx) => {
    const numFlorets = 26;
    const petalRadius = Math.max(9.5, b.br * 0.21);

    for (let f = 0; f < numFlorets; f++) {
      const frac = (f + 0.4) / numFlorets;
      const dist = Math.sqrt(frac) * (b.br * 0.86);
      const angle = f * goldenAngle + bIdx * 1.1;

      const fx = b.bx + Math.cos(angle) * dist;
      const fy = b.by + Math.sin(angle) * dist * 0.88; // Slight dome flattening
      const rot = angle * 0.6 + f * 0.4;

      const subGroup: 'blue' | 'lilac' | 'pink' =
        f % 7 === 0
          ? b.colorGroup === 'pink'
            ? 'lilac'
            : 'pink'
          : b.colorGroup;

      const reveal = b.baseReveal + frac * 0.34;

      // Tiny luminous floret center
      hydrangeas.push({
        x: fx,
        y: fy,
        char: '·',
        kind: 'core',
        colorGroup: subGroup,
        revealAt: reveal,
        phase: (f * 0.5) % (Math.PI * 2),
        shade: 1,
      });

      // 4 crisp hydrangea petals around each center!
      for (let p = 0; p < 4; p++) {
        const pAngle = rot + (p * Math.PI) / 2;
        const px = fx + Math.cos(pAngle) * petalRadius * 0.68;
        const py = fy + Math.sin(pAngle) * petalRadius * 0.68;
        const char =
          petalChars[(f * 4 + p + bIdx * 3) % petalChars.length];

        hydrangeas.push({
          x: px,
          y: py,
          char,
          kind: 'petal',
          colorGroup: subGroup,
          revealAt: reveal + 0.02 * p,
          phase: (f * 0.4 + p) % (Math.PI * 2),
          shade: 0.72 + (1 - frac) * 0.28,
        });

        // Outer petal tip for lush overlapping volume
        const ox = fx + Math.cos(pAngle) * petalRadius * 1.05;
        const oy = fy + Math.sin(pAngle) * petalRadius * 1.05;
        hydrangeas.push({
          x: ox,
          y: oy,
          char: p % 2 === 0 ? '*' : '+',
          kind: 'petal',
          colorGroup: subGroup,
          revealAt: reveal + 0.03,
          phase: (f * 0.4 + p + 1) % (Math.PI * 2),
          shade: 0.55 + (1 - frac) * 0.25,
        });
      }
    }
  });

  // =========================================================================
  // 2. KITTY FACES ("caras de gatitos" hechas de código)
  // =========================================================================
  const kittySpecs = [
    {
      // Cozy center-left kitty face tilted slightly right
      kx: cx - scale * 0.24,
      ky: cy + scale * 0.28,
      kr: scale * 0.27,
      tilt: 0.08,
      baseReveal: 0.42,
      blinkOffset: 0.4,
    },
    {
      // Cozy center-right kitty face tilted slightly left
      kx: cx + scale * 0.24,
      ky: cy + scale * 0.26,
      kr: scale * 0.27,
      tilt: -0.08,
      baseReveal: 0.54,
      blinkOffset: 2.1,
    },
    {
      // Playful tiny kitty peeking near the top center hydrangea!
      kx: cx,
      ky: cy - scale * 0.08,
      kr: scale * 0.21,
      tilt: 0.0,
      baseReveal: 0.66,
      blinkOffset: 3.7,
    },
  ];

  const kittyFillChars = ['0', '1', 'i', 'L', 'O', 'V', 'E', ';', '·'];

  kittySpecs.forEach((spec, kIdx) => {
    kittyMetas.push({
      index: kIdx,
      cx: spec.kx,
      cy: spec.ky,
      radius: spec.kr,
      blinkOffset: spec.blinkOffset,
    });

    const stepX = Math.max(6.2, spec.kr / 8.5);
    const stepY = stepX * 1.18;
    const colsHalf = Math.ceil((spec.kr * 1.48) / stepX);
    const rowsHalf = Math.ceil((spec.kr * 1.38) / stepY);

    const cosT = Math.cos(spec.tilt);
    const sinT = Math.sin(spec.tilt);

    for (let r = -rowsHalf; r <= rowsHalf; r++) {
      const ly = (r * stepY) / spec.kr;
      for (let c = -colsHalf; c <= colsHalf; c++) {
        const lx = (c * stepX) / spec.kr;

        // Rotate in local kitty space
        const rx = lx * cosT - ly * sinT;
        const ry = lx * sinT + ly * cosT;

        let part: KittyPoint['part'] | null = null;
        let char = '·';

        // Whiskers: 3 delicate whiskers on left and right cheeks
        const isWhiskerBand =
          (Math.abs(ry - 0.14) < 0.07 ||
            Math.abs(ry - 0.28) < 0.07 ||
            Math.abs(ry - 0.42) < 0.07) &&
          Math.abs(rx) >= 0.88 &&
          Math.abs(rx) <= 1.38;

        // Head oval (slightly wider cute cheeks)
        const headVal = (rx / 1.0) ** 2 + ((ry - 0.12) / 0.82) ** 2;
        const inHead = headVal <= 1;
        const isHeadOutline = inHead && headVal >= 0.78;

        // Left & right pointed cat ears
        const inLeftEar = pointInTriangle(
          rx,
          ry,
          -0.88,
          -0.28,
          -0.82,
          -1.15,
          -0.25,
          -0.62
        );
        const inLeftInnerEar = pointInTriangle(
          rx,
          ry,
          -0.78,
          -0.44,
          -0.75,
          -0.96,
          -0.42,
          -0.64
        );

        const inRightEar = pointInTriangle(
          rx,
          ry,
          0.88,
          -0.28,
          0.82,
          -1.15,
          0.25,
          -0.62
        );
        const inRightInnerEar = pointInTriangle(
          rx,
          ry,
          0.78,
          -0.44,
          0.75,
          -0.96,
          0.42,
          -0.64
        );

        // Skip center feature slots in grid fill so dedicated crisp eyes/nose/mouth shine cleanly
        const inEyeZone =
          Math.hypot(rx + 0.36, ry + 0.02) <= 0.14 ||
          Math.hypot(rx - 0.36, ry + 0.02) <= 0.14;
        const inNoseMouthZone =
          Math.hypot(rx, ry - 0.2) <= 0.16 ||
          (Math.abs(rx) <= 0.24 && ry >= 0.22 && ry <= 0.44);

        if (isWhiskerBand && !inHead) {
          part = 'whisker';
          char = '~';
        } else if (inEyeZone || inNoseMouthZone) {
          part = 'fill';
          char = '·';
        } else if (inLeftInnerEar || inRightInnerEar) {
          part = 'innerEar';
          char = Math.abs(r + c) % 2 === 0 ? '♥' : 'i';
        } else if (inLeftEar || inRightEar) {
          part = 'outline';
          char = rx < 0 ? '/' : '\\';
        } else if (isHeadOutline) {
          part = 'outline';
          char = kittyFillChars[Math.abs(r * 3 + c * 5) % kittyFillChars.length];
        } else if (inHead) {
          part = 'fill';
          char = kittyFillChars[Math.abs(r * 7 + c * 2) % kittyFillChars.length];
        }

        if (!part) continue;

        const normY = (ry + 1.15) / 2.1;
        kitties.push({
          x: spec.kx + c * stepX,
          y: spec.ky + r * stepY,
          char,
          part,
          kittyIndex: kIdx,
          revealAt: spec.baseReveal + Math.max(0, Math.min(1, normY)) * 0.2,
          phase: (kIdx * 1.3 + r * 0.4 + c * 0.3) % (Math.PI * 2),
        });
      }
    }

    // Add exact crisp eyes, nose, and mouth transformed by the kitty's tilt
    const placeFeature = (
      lx: number,
      ly: number,
      char: string,
      part: KittyPoint['part'],
      revealOffset: number
    ) => {
      const wx = lx * cosT - ly * sinT;
      const wy = lx * sinT + ly * cosT;
      kitties.push({
        x: spec.kx + wx * spec.kr,
        y: spec.ky + wy * spec.kr,
        char,
        part,
        kittyIndex: kIdx,
        revealAt: spec.baseReveal + revealOffset,
        phase: kIdx * 1.1,
      });
    };

    placeFeature(-0.36, -0.02, '◉', 'eye', 0.14);
    placeFeature(0.36, -0.02, '◉', 'eye', 0.14);
    placeFeature(0, 0.17, '♥', 'noseMouth', 0.17);
    placeFeature(-0.1, 0.32, 'w', 'noseMouth', 0.19);
    placeFeature(0.1, 0.32, 'w', 'noseMouth', 0.19);
  });

  return {
    hydrangeas,
    kitties,
    kittyMetas,
    fontSize,
  };
}
