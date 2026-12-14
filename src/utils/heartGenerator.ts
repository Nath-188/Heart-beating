export interface HeartCell {
  id: number;
  col: number;
  row: number;
  x: number;
  y: number;
  char: string;
  isLoveWord: boolean;
  isEdge: boolean;
  isCenterpiece: boolean;
  /** Normalized progress threshold (0..1) when this character types in */
  revealAt: number;
  /** Random phase for subtle shimmer/twinkle */
  phase: number;
  /** Base crimson shade variant */
  shade: number;
}

export interface HeartLayout {
  cells: HeartCell[];
  centerX: number;
  centerY: number;
  fontSize: number;
  heartRadiusPx: number;
}

const CODE_SNIPPETS = [
  'i LOVE you · const amor = true; · ',
  'while(latido){ i LOVE you; } · ',
  'return "i LOVE you"; · 0101 · ',
  'if(tu){ i LOVE you } · ♥ · ',
  'let corazon = "i LOVE you"; · ',
  'for(t=0;t<∞;t++) i LOVE you; · ',
];

/**
 * Evaluates the classic implicit heart curve:
 * (x^2 + y^2 - 1)^3 - x^2 * y^3 <= 0
 * Note: mathematical y points UP (+1.23 top lobes, -1.0 bottom tip).
 */
export function evaluateImplicitHeart(nx: number, ny: number): number {
  const a = nx * nx + ny * ny - 1;
  return a * a * a - nx * nx * ny * ny * ny;
}

/**
 * Generates a crisp grid of code characters and "i LOVE you" tokens
 * that strictly fill the red heart silhouette for the given viewport size.
 */
export function generateHeartLayout(
  width: number,
  height: number,
  customMessage = 'i LOVE you'
): HeartLayout {
  const cleanMsg = customMessage.trim() || 'i LOVE you';
  const minDim = Math.min(width, height);

  // Responsive sizing so the heart dominates desktop and mobile cleanly
  const heartScale = Math.max(110, Math.min(minDim * 0.31, 290));
  const cellW = Math.max(8.5, Math.min(heartScale / 22, 13));
  const cellH = cellW * 1.48;
  const fontSize = Math.round(cellW * 1.24);

  const centerX = width * 0.5;
  const centerY = height * 0.49;

  // Determine grid bounds covering [-1.22, 1.22] x [-1.06, 1.28]
  const colsHalf = Math.ceil((heartScale * 1.24) / cellW);
  const rowsTop = Math.ceil((heartScale * 1.28) / cellH);
  const rowsBottom = Math.ceil((heartScale * 1.06) / cellH);

  const customSnippets = CODE_SNIPPETS.map((s) =>
    s.replaceAll('i LOVE you', cleanMsg)
  );

  // Build row-by-row spans inside the heart
  interface RawCell {
    col: number;
    row: number;
    x: number;
    y: number;
    fVal: number;
  }

  const rowMap = new Map<number, RawCell[]>();

  for (let r = -rowsTop; r <= rowsBottom; r++) {
    const screenY = centerY + r * cellH;
    // Mathematical y is inverted relative to screenY, shifted slightly for visual balance
    const ny = -(r * cellH) / heartScale + 0.1;
    const rowCells: RawCell[] = [];

    for (let c = -colsHalf; c <= colsHalf; c++) {
      const screenX = centerX + c * cellW;
      const nx = (c * cellW) / heartScale;
      const fVal = evaluateImplicitHeart(nx, ny);

      if (fVal <= 0) {
        rowCells.push({
          col: c,
          row: r,
          x: screenX,
          y: screenY,
          fVal,
        });
      }
    }

    if (rowCells.length > 0) {
      rowMap.set(r, rowCells);
    }
  }

  // Find the widest interior row near the visual center for the crisp centerpiece phrase
  let bestCenterRow = 0;
  let bestScore = -Infinity;
  for (const [r, list] of rowMap.entries()) {
    // Prefer rows slightly above geometric center (near ny ~ 0.15) that are wide
    const proximityBonus = -Math.abs(r + 1) * 2.5;
    const score = list.length + proximityBonus;
    if (score > bestScore) {
      bestScore = score;
      bestCenterRow = r;
    }
  }

  const cells: HeartCell[] = [];
  let idCounter = 0;

  // Order rows top-to-bottom for a smooth terminal typing feel
  const sortedRows = Array.from(rowMap.keys()).sort((a, b) => a - b);
  const totalCellsApprox = Array.from(rowMap.values()).reduce(
    (acc, arr) => acc + arr.length,
    0
  );

  let runningIndex = 0;

  for (let rowIdx = 0; rowIdx < sortedRows.length; rowIdx++) {
    const r = sortedRows[rowIdx];
    const rowList = rowMap.get(r)!;

    // Split row into contiguous column segments (important for top cleft of heart)
    const segments: RawCell[][] = [];
    let currentSeg: RawCell[] = [rowList[0]];
    for (let i = 1; i < rowList.length; i++) {
      if (rowList[i].col === rowList[i - 1].col + 1) {
        currentSeg.push(rowList[i]);
      } else {
        segments.push(currentSeg);
        currentSeg = [rowList[i]];
      }
    }
    segments.push(currentSeg);

    const snippet = customSnippets[Math.abs(rowIdx) % customSnippets.length];
    const rowOffset = (rowIdx * 7) % snippet.length;

    const isCenterRow = r === bestCenterRow;

    for (const seg of segments) {
      // Check if this segment should hold the centerpiece "i LOVE you"
      const canHostCenterpiece =
        isCenterRow && seg.length >= cleanMsg.length + 4;
      const centerStartIdx = canHostCenterpiece
        ? Math.floor((seg.length - cleanMsg.length) / 2)
        : -1;

      // Track where cleanMsg appears inside the repeating snippet
      for (let i = 0; i < seg.length; i++) {
        const cell = seg[i];
        let char = ' ';
        let isLoveWord = false;
        let isCenterpiece = false;

        if (
          canHostCenterpiece &&
          i >= centerStartIdx - 2 &&
          i < centerStartIdx + cleanMsg.length + 2
        ) {
          // Leave 2 spaces padding around centerpiece for razor-sharp legibility
          if (i >= centerStartIdx && i < centerStartIdx + cleanMsg.length) {
            char = cleanMsg[i - centerStartIdx];
            isLoveWord = char !== ' ';
            isCenterpiece = true;
          } else {
            char = '·';
          }
        } else {
          // Repeat snippet seamlessly, biasing toward showing "i LOVE you" clearly
          const streamPos = (rowOffset + i) % snippet.length;
          char = snippet[streamPos];

          // Detect if this character belongs to the cleanMsg substring in snippet
          const msgIdx = snippet.indexOf(cleanMsg);
          if (
            msgIdx !== -1 &&
            streamPos >= msgIdx &&
            streamPos < msgIdx + cleanMsg.length &&
            char !== ' '
          ) {
            isLoveWord = true;
          }

          // Replace trailing spaces with subtle binary/code dots so the heart silhouette stays solid
          if (char === ' ') {
            const fillChars = ['0', '1', ';', '·', '{', '}'];
            char = fillChars[(i + rowIdx) % fillChars.length];
          }
        }

        const isEdge = cell.fVal > -0.055;
        const baseProgress = runningIndex / Math.max(1, totalCellsApprox);
        // Tiny deterministic jitter so typing looks organic yet structured
        const jitter = ((Math.sin(idCounter * 12.9898) * 43758.5453) % 1) * 0.015;
        const revealAt = Math.max(0, Math.min(1, baseProgress + Math.abs(jitter)));

        cells.push({
          id: idCounter++,
          col: cell.col,
          row: cell.row,
          x: cell.x,
          y: cell.y,
          char,
          isLoveWord,
          isEdge,
          isCenterpiece,
          revealAt,
          phase: (idCounter * 0.37) % (Math.PI * 2),
          shade: ((idCounter * 17) % 100) / 100,
        });

        runningIndex++;
      }
    }
  }

  return {
    cells,
    centerX,
    centerY,
    fontSize,
    heartRadiusPx: heartScale,
  };
}
