// ==========================================
// Dense linear solver used by nodal analysis.
// Gaussian elimination with partial pivoting and
// explicit singularity detection (an unsolvable
// circuit must be reported, never silently zeroed).
// ==========================================

export type LinearSolution =
  | { ok: true; x: number[] }
  | { ok: false; reason: "singular" | "numeric"; pivotRow?: number };

const EPS = 1e-12;

export function solveLinear(A: number[][], b: number[]): LinearSolution {
  const n = b.length;
  if (n === 0) return { ok: true, x: [] };
  if (A.length !== n) return { ok: false, reason: "numeric" };

  // Work on copies so callers keep their matrices.
  const m: number[][] = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    let pivot = col;
    let best = Math.abs(m[col][col]);
    for (let row = col + 1; row < n; row++) {
      const v = Math.abs(m[row][col]);
      if (v > best) {
        best = v;
        pivot = row;
      }
    }
    if (best < EPS) return { ok: false, reason: "singular", pivotRow: col };

    if (pivot !== col) {
      const tmp = m[col];
      m[col] = m[pivot];
      m[pivot] = tmp;
    }

    const diag = m[col][col];
    for (let row = col + 1; row < n; row++) {
      const factor = m[row][col] / diag;
      if (factor === 0) continue;
      for (let k = col; k <= n; k++) m[row][k] -= factor * m[col][k];
    }
  }

  const x = new Array<number>(n).fill(0);
  for (let row = n - 1; row >= 0; row--) {
    let sum = m[row][n];
    for (let col = row + 1; col < n; col++) sum -= m[row][col] * x[col];
    const diag = m[row][row];
    if (Math.abs(diag) < EPS) return { ok: false, reason: "singular", pivotRow: row };
    x[row] = sum / diag;
  }

  for (const v of x) {
    if (!Number.isFinite(v)) return { ok: false, reason: "numeric" };
  }
  return { ok: true, x };
}

/** Matrix helper used by the stamping code. */
export function zeros(n: number, m: number): number[][] {
  return Array.from({ length: n }, () => new Array<number>(m).fill(0));
}

/** Residual of A·x - b, used to verify a solve in tests and diagnostics. */
export function residual(A: number[][], x: number[], b: number[]): number {
  let worst = 0;
  for (let i = 0; i < A.length; i++) {
    let sum = 0;
    for (let j = 0; j < x.length; j++) sum += A[i][j] * x[j];
    worst = Math.max(worst, Math.abs(sum - b[i]));
  }
  return worst;
}
