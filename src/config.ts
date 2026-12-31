/**
 * Public site URL used in share text and OGP: the custom domain of Firebase
 * Hosting project `norythia-2453c`. The deploy job refuses to run unless it
 * equals the `production` environment variable `SITE_URL`. Keep it in sync
 * with `og:url` in `index.html`.
 */
export const SITE_URL = "https://norythia.tk3.biz";

export const SERVICE_NAME = "NORYTHIA";

export const HASHTAG = "#NORYTHIA";

/** The Google Tag Manager container and the Google Analytics 4 stream it holds. Both are public ids, not secrets. */
export const ANALYTICS_CONTAINER_ID = "GTM-P28QR5Z3";
export const ANALYTICS_MEASUREMENT_ID = "G-MRMW9GRJHB";

/** Prefix shared by every localStorage key the app owns. */
export const STORAGE_PREFIX = "norythia.";

/** An unfinished session expires this long after its `updatedAt`. */
export const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * A test finished in this browser within this many days marks a new test as
 * a retake. Also how long the completion date record is kept: it is removed
 * once more than this many UTC days have passed since the completion day. In
 * days, not milliseconds: only the UTC day number is stored.
 */
export const RETAKE_DAYS = 90;

/** Milliseconds in a UTC day; `floor(ms / DAY_MS)` is the UTC day number. */
export const DAY_MS = 86_400_000;

/** A finished session (the result) expires this many days after its `updatedAt` (owner's decision 2026-12-25; one hour before). */
export const RESULT_DAYS = 30;
export const RESULT_TTL_MS = RESULT_DAYS * DAY_MS;

/** About how many points the two modes' estimated IQ differ on average, by simulation (`tools/simple-mode/comparison-record.json`; a test keeps them equal). */
export const SIMPLE_GAP_POINTS = 10;

/**
 * The Firestore database that keeps the answers people chose to contribute
 * (#11, owner's decision 2026-12-26), in the Firebase project that hosts the site.
 * Both values are public ids, not secrets. While it is null, contributing is
 * offered nowhere and nothing is sent; how to set it up and what has to change
 * with it: docs/development/contribution-store.md.
 */
export type ContributionStore = { readonly projectId: string; readonly apiKey: string };
export const CONTRIBUTION_STORE: ContributionStore | null = {
  projectId: "norythia-2453c",
  apiKey: "AIzaSyCfWk0QWLG8muUS0pHiciNQUwbX_FQaIJE",
};

/** Unscored candidate items a contributor gets at the end. */
export const CONTRIBUTION_EXTRA_ITEMS = 8;

/** One person's contributed answers are kept this many years after they were received, then deleted by hand within one month. */
export const CONTRIBUTION_YEARS = 2;
