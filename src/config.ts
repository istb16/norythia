/**
 * Public site URL used in share text and OGP: the custom domain of Firebase
 * Hosting project `norythia-2453c`. The deploy job refuses to run unless it
 * equals the `production` environment variable `SITE_URL`. Keep it in sync
 * with `og:url` in `index.html`.
 */
export const SITE_URL = "https://norythia.tk3.biz";

export const SERVICE_NAME = "NORYTHIA";

export const HASHTAG = "#NORYTHIA";

/** Prefix shared by every localStorage key the app owns. */
export const STORAGE_PREFIX = "norythia.";

/** An unfinished session expires this long after its `updatedAt`. */
export const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

/** A finished session (the result) expires this long after its `updatedAt`. */
export const RESULT_TTL_MS = 60 * 60 * 1000;
