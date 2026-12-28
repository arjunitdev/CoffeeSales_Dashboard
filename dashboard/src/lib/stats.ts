// Small, dependency-free versions of the two tests the scientist used, so the
// loyalty comparison can be recomputed live on any filtered slice.
// Both match scipy.stats defaults (verified in scripts/verify.ts).

/** Complementary error function (Numerical Recipes erfcc, fractional error < 1.2e-7). */
function erfc(x: number): number {
  const z = Math.abs(x)
  const t = 1 / (1 + 0.5 * z)
  const r =
    t *
    Math.exp(
      -z * z -
        1.26551223 +
        t *
          (1.00002368 +
            t *
              (0.37409196 +
                t *
                  (0.09678418 +
                    t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))),
    )
  return x >= 0 ? r : 2 - r
}

/** Upper tail of the standard normal. */
export const normSf = (z: number) => 0.5 * erfc(z / Math.SQRT2)

export interface TestResult {
  p: number
  n1: number
  n2: number
}

/**
 * Two-sided Mann-Whitney U test, normal approximation with tie and continuity
 * correction (scipy.stats.mannwhitneyu, method='asymptotic', use_continuity=True).
 */
export function mannWhitneyU(a: number[], b: number[]): TestResult | null {
  const n1 = a.length
  const n2 = b.length
  if (n1 < 2 || n2 < 2) return null
  const all = [...a.map((v) => ({ v, g: 0 })), ...b.map((v) => ({ v, g: 1 }))].sort((x, y) => x.v - y.v)
  const n = all.length
  let r1 = 0
  let tieTerm = 0
  for (let i = 0; i < n; ) {
    let j = i
    while (j + 1 < n && all[j + 1].v === all[i].v) j++
    const rank = (i + j + 2) / 2 // average 1-based rank
    const t = j - i + 1
    if (t > 1) tieTerm += t * t * t - t
    for (let k = i; k <= j; k++) if (all[k].g === 0) r1 += rank
    i = j + 1
  }
  const u1 = r1 - (n1 * (n1 + 1)) / 2
  const u = Math.max(u1, n1 * n2 - u1)
  const mu = (n1 * n2) / 2
  const sigma = Math.sqrt(((n1 * n2) / 12) * (n + 1 - tieTerm / (n * (n - 1))))
  if (sigma === 0) return { p: 1, n1, n2 }
  const z = (u - mu - 0.5) / sigma
  return { p: Math.min(1, 2 * normSf(z)), n1, n2 }
}

const logFactCache: number[] = [0]
function logFact(n: number): number {
  for (let i = logFactCache.length; i <= n; i++) logFactCache[i] = logFactCache[i - 1] + Math.log(i)
  return logFactCache[n]
}

/**
 * Two-sided Fisher exact test on [[a, b], [c, d]] (scipy.stats.fisher_exact):
 * sum of the probabilities of all tables with the same margins that are no more
 * likely than the observed one.
 */
export function fisherExact(a: number, b: number, c: number, d: number): TestResult {
  const r1 = a + b
  const r2 = c + d
  const c1 = a + c
  const n = r1 + r2
  const logP = (x: number) =>
    logFact(r1) + logFact(r2) + logFact(c1) + logFact(n - c1) - logFact(n) -
    logFact(x) - logFact(r1 - x) - logFact(c1 - x) - logFact(r2 - c1 + x)
  const lo = Math.max(0, c1 - r2)
  const hi = Math.min(r1, c1)
  const pObs = logP(a)
  let p = 0
  for (let x = lo; x <= hi; x++) {
    const lp = logP(x)
    if (lp <= pObs + 1e-7) p += Math.exp(lp)
  }
  return { p: Math.min(1, p), n1: r1, n2: r2 }
}

export function mean(xs: number[]) {
  return xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : 0
}
