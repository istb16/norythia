import { beforeAll, describe, expect, it } from "vitest";
import { flagFamilyB, flagUnits, type Analysis, type UnitStat } from "./analysis.ts";
import { report, reportText } from "./cli.ts";

describe("report", () => {
  let text: string;
  beforeAll(() => {
    text = report({ bootstrapReps: 200 });
  });

  it("has every table heading", () => {
    for (const heading of [
      "# 検証調査のデータでの確認（#49）",
      "## 標本と事前分布",
      "## 族 A（item_id ごと）",
      "## 族 B（構造 × 誤答の種類ごと）",
      "## 族 B の近似の差（報告だけ）",
      "## 難しさの再推定（報告だけ）",
      "## 能力による当てはまりの違い（報告だけ）",
      "## 信頼性（報告だけ）",
      "## 収束的妥当性（報告だけ）",
    ]) {
      expect(text.split("\n")).toContain(heading);
    }
  });

  it("prints the rule unchanged and the pinned headline numbers", () => {
    expect(text).toContain("MIN_RESPONSES = 30, EFFECT_MIN = 0.10, FDR_Q = 0.10, CI_Z = 1.96");
    expect(text).toContain("| 標本 1（12 問） | 300 | 3600 | 0.153 | 0.785 |");
    expect(text).toContain("| 標本 2（24 問） | 300 | 7200 | 0.307 | 0.986 |");
    expect(text).toContain("単位 60、検定した単位 m = 60、BH の最後の k = 23、判定に当たった単位 16");
    expect(text).toContain("読み方の内訳: ずれが大きい 16、0.10 未満と確かめられた 20、判断できない 24、検定しない 0");
    expect(text).toContain("単位 28、検定した単位 m = 28、BH の最後の k = 11、判定に当たった単位 5");
    expect(text).toContain("読み方の内訳: ずれが大きい 5、0.10 未満と確かめられた 16、判断できない 7、検定しない 0");
    expect(text).toContain("|A_B| ≥ EFFECT_MIN の単位: 3");
    expect(text).toContain("要約（60 問）: b̂ と b の相関 0.699、Δb の RMSD 0.407、Δb の平均 +0.001");
    expect(text).toContain("上 − 下 +0.018");
    expect(text).toMatch(/\| shortform \| 300 \| 0\.474 \[0\.381, 0\.558\] \| 0\.470 \[0\.377, 0\.554\] \| 0\.631 \|/);
    expect(text).toMatch(/\| longform \| 300 \| 0\.598 \[0\.519, 0\.666\] \| 0\.598 \[0\.520, 0\.666\] \| 0\.655 \|/);
    // Numbers that the notes quote and that no table row shows.
    expect(text).toContain("正答の数の合計（標本 1（12 問））: 観測 2401、予測 2414.5");
    expect(text).toContain("正答の数の合計（標本 2（24 問））: 観測 4718、予測 4735.3");
    expect(text).toContain("「判断できない」のうち、標本 1 の 1 つの検査だけにある問題: 10 / 24");
    expect(text).toContain("SE（60 問）: 最小 0.120、最大 0.255、二乗平均の平方根 0.176。");
    expect(text).toContain("= 0.367。|Δb| > CI_Z · SE の問題 28 / 60");
    for (const prefix of [
      "| shortform/1 | 103 | item_id | 12 | 0.608 [",
      "| shortform/2 | 98 | item_id | 12 | 0.690 [",
      "| shortform/3 | 99 | item_id | 12 | 0.703 [",
      "| longform/1 | 153 | item_id | 24 | 0.820 [",
      "| longform/2 | 147 | item_id | 24 | 0.852 [",
    ]) {
      expect(text).toContain(prefix);
    }
  });
});

describe("report rows and settings", () => {
  it("prints the effective bootstrap count and every unit row's columns in order", () => {
    const stats = (id: string, n: number, D: number, p: number): UnitStat => ({ id, n, O: 0.5 + D, E: 0.5, D, z: 0, p, se: 0.05 });
    const familyA = flagUnits([stats("148", 251, 0.125, 1e-6), stats("94", 245, 0.02, 0.9), stats("7", 12, 0.3, 0.001)]);
    const familyB = flagFamilyB([{ ...stats("7-md", 20, 0.3, 0.001), EMean: 0.5, A: 0, DMean: 0.3 }]);
    const a: Analysis = {
      bootstrapReps: 20,
      grid: [],
      persons: { shortform: [], longform: [] },
      priors: { shortform: { mean: 0, sd: 1 }, longform: { mean: 0, sd: 1 } },
      trials: [],
      familyA,
      familyB,
      reestimate: {
        rows: [{ id: "148", n: 251, a: 1, b: 0, bHat: 0.5, delta: 0.5, se: 0.2, atBound: false }],
        used: 1,
        atBound: 0,
        r: NaN,
        rmsd: 0.5,
        meanDelta: 0.5,
      },
      fit: { units: [], pooled: [0, 0, 0], pooledGap: 0, gapAlphaR: NaN },
      reliability: [],
      validity: [],
    };
    const text = reportText(a);
    expect(text).toMatch(/BOOT_REPS = 20$/m);

    const rows = text.split("\n");
    // Flagged: O, E, D, interval, z, p, Holm, k = 1 bound, BH, reading, direction, in that order.
    const flagged = rows.find((r) => r.startsWith("| 148 | 251 |"))!;
    expect(flagged).toMatch(/^\| 148 \| 251 \| 0\.625 \| 0\.500 \| \+0\.125 \| \[0\.027, 0\.223\] \| 0\.00 \| 1\.0e-6 \| .+ \| .+ \| 棄却 \| ずれが大きい \| 予測より易しい \|$/);
    // Tested but not flagged: no direction.
    const quiet = rows.find((r) => r.startsWith("| 94 | 245 |"))!;
    expect(quiet).toBe("| 94 | 245 | 0.520 | 0.500 | +0.020 | [-0.078, 0.118] | 0.00 | 0.900 | 0.900 | 0.098 | — | 判断できない | — |");
    // Untested: no Holm p and no bound.
    const untested = rows.find((r) => r.startsWith("| 7 | 12 |"))!;
    expect(untested).toBe("| 7 | 12 | 0.800 | 0.500 | +0.300 | [0.202, 0.398] | 0.00 | 0.001 | — | — | — | 検定しない | — |");
    expect(text).toContain("単位 3、検定した単位 m = 2、");
  });
});
