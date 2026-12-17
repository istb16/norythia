import { lazy, Suspense } from "react";
import { Page } from "../components/layout/Page.tsx";
import { useT } from "../i18n/index.ts";
import { Link } from "../router/router.tsx";
import shared from "./screen.module.css";

/**
 * The explanation (#19), loaded on demand: it reaches the task figures
 * (`components/matrix`, the cube and symbol drawings), which stay out of the
 * startup code.
 */
const TopGuide = lazy(() => import("./top/TopGuide.tsx"));

/** What each task measures (#18): the explanation moved off the top page, in its detailed wording. */
export function GuideScreen() {
  const t = useT();
  return (
    <Page title={t("std.guide.title")}>
      <p className={shared.lead}>{t("std.guide.lead")}</p>
      <Suspense fallback={null}>
        <TopGuide />
      </Suspense>
      <div className={shared.actions}>
        <Link to="/tasks" className={shared.textLink}>
          {t("std.guide.toTasks")}
        </Link>
        <Link to="/about" className={shared.textLink}>
          {t("top.about")}
        </Link>
        <Link to="/sources" className={shared.textLink}>
          {t("top.end.sources")}
        </Link>
      </div>
    </Page>
  );
}
