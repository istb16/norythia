import { categoryLogProbs, type SetSizeItem } from "../../src/core/symmetry-span/gpcm.ts";
import { fitMarginal } from "../norms/latent.ts";
import { HardStop, type Person } from "./dataset.ts";
import { GRID } from "./estimate.ts";
import { OUTPUT } from "./rule.ts";

/**
 * The norm group of the symmetry span task (#13): with the item parameters
 * fixed, N(μ̂, σ̂²) fitted to the selected online sample by `fitMarginal`
 * (tools/norms/latent.ts), and a person bootstrap for the uncertainty of
 * (μ̂, ln σ̂): `meanSe` = SD of μ̂_b, `sdRelSe` = SD of ln σ̂_b, `corr` = their
 * correlation (the shape of `norms.references[].overall` in the matrix scale).
 */

/** Prior-free log-likelihood of each person on the grid, raw scores mapped through `categoryOf`. */
export function logLikRows(items: readonly SetSizeItem[], persons: readonly Person[], grid: readonly number[] = GRID): number[][] {
  const table = items.map((i) => grid.map((t) => categoryLogProbs(i.a, i.b, t)));
  return persons.map((p) =>
    grid.map((_, q) =>
      p.trials.reduce((s, t) => {
        const j = items.findIndex((i) => i.k === t.setSize);
        const item = items[j] as SetSizeItem;
        const row = (table[j] as number[][])[q] as number[];
        return s + (row[item.categoryOf[t.scoreCumulative] as number] as number);
      }, 0),
    ),
  );
}

/** H6: `fitMarginal` returns a finite μ̂ and σ̂ > 0. */
export function fitNormGroup(rows: readonly (readonly number[])[], grid: readonly number[] = GRID): { mean: number; sd: number; iterations: number } {
  let fit: ReturnType<typeof fitMarginal>;
  try {
    fit = fitMarginal(rows, grid);
  } catch (error) {
    throw new HardStop("H6", `fitMarginal failed: ${(error as Error).message}`);
  }
  if (!Number.isFinite(fit.mean) || !Number.isFinite(fit.sd) || !(fit.sd > 0)) {
    throw new HardStop("H6", `fitMarginal returned μ̂ ${fit.mean}, σ̂ ${fit.sd}`);
  }
  return fit;
}

const sampleSd = (xs: readonly number[]) => {
  const m = xs.reduce((s, x) => s + x, 0) / xs.length;
  return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1));
};

/** meanSe, sdRelSe and corr from the bootstrap fits. */
export function bootstrapSummary(fits: readonly { mean: number; sd: number }[]): { meanSe: number; sdRelSe: number; corr: number } {
  const mu = fits.map((f) => f.mean);
  const ls = fits.map((f) => Math.log(f.sd));
  const mm = mu.reduce((s, x) => s + x, 0) / mu.length;
  const ml = ls.reduce((s, x) => s + x, 0) / ls.length;
  const cov = mu.reduce((s, x, i) => s + (x - mm) * ((ls[i] as number) - ml), 0) / (mu.length - 1);
  const meanSe = sampleSd(mu);
  const sdRelSe = sampleSd(ls);
  return { meanSe, sdRelSe, corr: meanSe > 0 && sdRelSe > 0 ? Math.max(-1, Math.min(1, cov / (meanSe * sdRelSe))) : 0 };
}

/** Rounds half away from zero to `OUTPUT.DECIMALS` decimals. */
export function round4(x: number): number {
  const scale = 10 ** OUTPUT.DECIMALS;
  return (Math.sign(x) * Math.round(Math.abs(x) * scale)) / scale;
}
