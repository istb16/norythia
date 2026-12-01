import { EDUCATION_VALUES } from "../norms/reduce-metadata.ts";

/**
 * Upstream layout and column rules of the MaRs-IB validation study (ds-007).
 * Source: ndawlab/mars-irt, `04_Validation/data/{shortform,longform}/` at
 * `UPSTREAM_COMMIT`. See ds-007/NOTICE.md for what each column means.
 *
 * Every committed column has a value rule here. A value outside a rule stops
 * the reduction; the pinned sets are not widened without a decision.
 */
export const UPSTREAM_COMMIT = "04eecdaf77d0ee657c65351eab5ed9e744b1ce14";

export const SAMPLES = ["shortform", "longform"] as const;
export type Sample = (typeof SAMPLES)[number];

/** The four upstream file kinds read per sample. */
export const KINDS = ["mars", "reject", "metadata", "rpm"] as const;
export type Kind = (typeof KINDS)[number];

export const UPSTREAM_FILE: Readonly<Record<Kind, string>> = {
  mars: "mars.csv",
  reject: "reject.csv",
  metadata: "metadata.csv",
  rpm: "rpm.csv",
};

export const COMMITTED_FILE: Readonly<Record<Kind, string>> = {
  mars: "mars.csv",
  reject: "reject.csv",
  metadata: "metadata-reduced.tsv",
  rpm: "rpm-reduced.csv",
};

/** SHA-256 of each upstream input at `UPSTREAM_COMMIT`, keyed `<sample>/<file>`. */
export const UPSTREAM_SHA256: Readonly<Record<string, string>> = {
  "shortform/mars.csv": "eb22235965b5e331e7376f113edbb0bd09be6ddc3bc03f75460e691684cbf6d5",
  "shortform/metadata.csv": "4080c52947e9155515df3fed48d25fff489494a1e94261acdbf629dacc12b30f",
  "shortform/reject.csv": "41970bc59168068733bbbee1afe69c05db22f36b30564398f5cabc3e57f4a27b",
  "shortform/rpm.csv": "0f71f42a8f4d07ace64026a4e4177c009c1d35aa91b6ea9797d86cff3baf5a3f",
  "longform/mars.csv": "f684692507e095418d1bb135d3711a05d45da8e8ba88c9e44c2bb5e9c1ca5869",
  "longform/metadata.csv": "b4d8fbdf23292896e20aaa73549bfaaa3ad9addcc25db02c223576409029d4ae",
  "longform/reject.csv": "5477475c7c3198cb3f9516ba0346b79a6b8b89eaf01bea8f5ba05bfa6133dda7",
  "longform/rpm.csv": "294252cfdcfdf757da74d82751160c415a963afe6e965b214c7cf48f58d5f8e2",
};

export const upstreamKey = (sample: Sample, kind: Kind): string => `${sample}/${UPSTREAM_FILE[kind]}`;

/** The study's codes: 24 lowercase letters and digits. */
export const SUBJECT_PATTERN = /^[0-9a-z]{24}$/;
/** The shape of a Prolific participant ID (24 hexadecimal characters). Never admitted. */
export const PROLIFIC_PATTERN = /^[0-9a-f]{24}$/;

/** The form column of `mars.csv` is named after the sample. */
export const FORM_COLUMN: Readonly<Record<Sample, "short_form" | "long_form">> = {
  shortform: "short_form",
  longform: "long_form",
};

export function marsColumns(sample: Sample): readonly string[] {
  return [
    "subject",
    "trial",
    "item_set",
    FORM_COLUMN[sample],
    "item_id",
    "item",
    "distractor",
    "shape_set",
    "choice",
    "accuracy",
    "rt",
    "all_loaded",
    "minimum_resolution",
    "browser_interactions",
  ];
}

/** The eight exclusion rules of `reject.csv`, in file order. */
export const RULE_COLUMNS = [
  "incomplete",
  "infreq",
  "mars_load",
  "rpm_load",
  "mars_missing",
  "rpm_missing",
  "mars_rapid",
  "rpm_rapid",
] as const;
export type RuleColumn = (typeof RULE_COLUMNS)[number];

export const REJECT_COLUMNS = ["subject", ...RULE_COLUMNS, "reject"] as const;

export const METADATA_SOURCE_COLUMNS = [
  "subject",
  "age",
  "gender",
  "gender-free-response",
  "ethnicity",
  "race",
  "education",
] as const;
export const METADATA_COLUMNS = ["subject", "age", "education"] as const;

export const RPM_SOURCE_COLUMNS = [
  "subject",
  "trial",
  "test_form",
  "stimulus",
  "correct",
  "choice",
  "accuracy",
  "rt",
  "all_loaded",
  "minimum_resolution",
] as const;
export const RPM_COLUMNS = ["subject", "trial", "test_form", "stimulus", "accuracy"] as const;

/** Upstream header per kind. */
export function sourceColumns(sample: Sample, kind: Kind): readonly string[] {
  switch (kind) {
    case "mars":
      return marsColumns(sample);
    case "reject":
      return REJECT_COLUMNS;
    case "metadata":
      return METADATA_SOURCE_COLUMNS;
    case "rpm":
      return RPM_SOURCE_COLUMNS;
  }
}

/** Committed header per kind (`mars.csv` and `reject.csv` are committed unchanged). */
export function committedColumns(sample: Sample, kind: Kind): readonly string[] {
  switch (kind) {
    case "mars":
      return marsColumns(sample);
    case "reject":
      return REJECT_COLUMNS;
    case "metadata":
      return METADATA_COLUMNS;
    case "rpm":
      return RPM_COLUMNS;
  }
}

export const SEPARATOR: Readonly<Record<Kind, string>> = { mars: ",", reject: ",", metadata: "\t", rpm: "," };

/** Kinds with one row per subject; the others have one row per subject and trial. */
export const ONE_ROW_PER_SUBJECT: Readonly<Record<Kind, boolean>> = {
  mars: false,
  reject: true,
  metadata: true,
  rpm: false,
};

// Pinned values (read from the upstream files at UPSTREAM_COMMIT)

/** MaRs-IB trials per participant, and Raven trials. */
export const MARS_TRIALS: Readonly<Record<Sample, number>> = { shortform: 12, longform: 24 };
export const RPM_TRIALS = 9;

/** The task's time limit, from the paper and the upstream screening code. */
export const TIME_LIMIT_SECONDS = 30;
/**
 * Upper bound admitted for `rt`. One short-form trial is recorded at 30.576 s,
 * past the 30 s limit (browser timing delay); the bound is 31 s so the file can
 * be kept byte-for-byte, and a test pins that exactly one value exceeds 30 s.
 */
export const RT_MAX_SECONDS = 31;

export const ITEM_SET_VALUES = ["3"] as const;
export const FORM_VALUES: Readonly<Record<Sample, readonly string[]>> = {
  shortform: ["1", "2", "3"],
  longform: ["1", "2"],
};
export const TEST_FORM_VALUES = ["0"] as const;
export const CHOICE_VALUES = ["", "0.0", "1.0", "2.0", "3.0"] as const;
export const ACCURACY_VALUES = ["", "0.0", "1.0"] as const;
export const BINARY_VALUES = ["0", "1"] as const;
/** Largest `browser_interactions` per sample; the cells have the form `N.0`. */
export const BROWSER_INTERACTIONS_MAX: Readonly<Record<Sample, number>> = { shortform: 7, longform: 5 };
/** The nine abbreviated Raven stimuli. */
export const STIMULUS_VALUES = ["a11", "a24", "a28", "a36", "a43", "a48", "a49", "a53", "a55"] as const;
const STIMULUS_PATTERN = /^[A-Za-z0-9_.-]{1,32}$/;
/** Value set of each `reject.csv` column per sample. */
export const REJECT_VALUES: Readonly<Record<Sample, Readonly<Record<string, readonly string[]>>>> = {
  shortform: {
    ...Object.fromEntries(RULE_COLUMNS.map((c) => [c, BINARY_VALUES])),
    reject: ["0", "1", "2", "3"],
  },
  longform: {
    ...Object.fromEntries(RULE_COLUMNS.map((c) => [c, BINARY_VALUES])),
    rpm_load: ["0"],
    reject: ["0", "1", "2", "3"],
  },
};

export type CellRule = (value: string) => boolean;

const oneOf =
  (values: readonly string[]): CellRule =>
  (v) =>
    values.includes(v);

const integerIn =
  (min: number, max: number): CellRule =>
  (v) =>
    /^(?:0|[1-9][0-9]*)$/.test(v) && Number(v) >= min && Number(v) <= max;

const subjectRule: CellRule = (v) => SUBJECT_PATTERN.test(v) && !PROLIFIC_PATTERN.test(v);

const rtRule: CellRule = (v) => v === "" || (/^[0-9]+(?:\.[0-9]+)?$/.test(v) && Number(v) <= RT_MAX_SECONDS);

const countRule =
  (max: number): CellRule =>
  (v) =>
    /^(?:0|[1-9][0-9]*)\.0$/.test(v) && Number(v) <= max;

const educationRule = oneOf(EDUCATION_VALUES);
const ageRule: CellRule = (v) => /^(?:[0-9]{1,3})?$/.test(v);
const stimulusRule: CellRule = (v) => STIMULUS_PATTERN.test(v) && (STIMULUS_VALUES as readonly string[]).includes(v);

/**
 * Value rule of every committed column. `item_id`, `item`, `distractor` and
 * `shape_set` must in addition form a row of ds-001 `stats.csv` together
 * (checked per row by the reducer and the dataset tests).
 */
export function columnRules(sample: Sample, kind: Kind): Readonly<Record<string, CellRule>> {
  switch (kind) {
    case "mars":
      return {
        subject: subjectRule,
        trial: integerIn(1, MARS_TRIALS[sample]),
        item_set: oneOf(ITEM_SET_VALUES),
        [FORM_COLUMN[sample]]: oneOf(FORM_VALUES[sample]),
        // Bounds of ds-001 `stats.csv`; the tuple check below is the authority.
        item_id: integerIn(1, 384),
        item: integerIn(1, 80),
        distractor: oneOf(["md", "pd"]),
        shape_set: integerIn(1, 3),
        choice: oneOf(CHOICE_VALUES),
        accuracy: oneOf(ACCURACY_VALUES),
        rt: rtRule,
        all_loaded: oneOf(BINARY_VALUES),
        minimum_resolution: oneOf(BINARY_VALUES),
        browser_interactions: countRule(BROWSER_INTERACTIONS_MAX[sample]),
      };
    case "reject":
      return {
        subject: subjectRule,
        ...Object.fromEntries(Object.entries(REJECT_VALUES[sample]).map(([c, values]) => [c, oneOf(values)])),
      };
    case "metadata":
      return { subject: subjectRule, age: ageRule, education: educationRule };
    case "rpm":
      return {
        subject: subjectRule,
        trial: integerIn(1, RPM_TRIALS),
        test_form: oneOf(TEST_FORM_VALUES),
        stimulus: stimulusRule,
        accuracy: oneOf(ACCURACY_VALUES),
      };
  }
}

/** The ds-001 identity columns of `mars.csv`, joined in this order for the tuple check. */
export const ITEM_TUPLE_COLUMNS = ["item_id", "item", "distractor", "shape_set"] as const;
