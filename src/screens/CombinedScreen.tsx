import { Suspense, use, type ComponentType } from "react";
import { useVisibleTests } from "../battery/context.ts";
import { FallbackBoundary } from "../components/ui/FallbackBoundary.tsx";
import { runTakes } from "../core/battery/run.ts";
import { useT } from "../i18n/index.ts";
import { Link } from "../router/router.tsx";
import { RunScreen } from "./RunScreen.tsx";
import shared from "./screen.module.css";

let cardPromise: Promise<Readonly<Record<"Card", ComponentType>>> | null = null;

/** The composite's part, loaded on demand (it reads the tasks' results); a failed load is tried again next time. */
function cardModule(): Promise<Readonly<Record<"Card", ComponentType>>> {
  cardPromise ??= import("./combined/CompositeCard.tsx").then(
    (module) => ({ Card: module.CompositeCard }),
    (error: unknown) => {
      cardPromise = null;
      throw error;
    },
  );
  return cardPromise;
}

function Card() {
  const loaded = use(cardModule());
  const Composite = loaded.Card;
  return <Composite />;
}

/** Shown for a composite that could not be loaded: a note and the way to each task's result. */
function CardFailed() {
  const t = useT();
  const tests = useVisibleTests().filter((test) => runTakes(test.core.id, "combined"));
  return (
    <section className={shared.section} data-composite-failed>
      <p className={shared.muted}>{t("composite.loadFailed")}</p>
      <ul className={shared.list}>
        {tests.map((test) => (
          <li key={test.core.id} data-composite-failed-task={test.core.id}>
            <Link to={test.roles.resultPath} className={shared.textLink}>
              {test.name(t)}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function CardLoading() {
  const t = useT();
  return <p className={shared.muted}>{t("composite.loading")}</p>;
}

/** The normal mode (#18): every task's short form in a row, then the combined result. */
export function CombinedScreen() {
  return (
    <RunScreen
      plan="combined"
      done={
        <FallbackBoundary fallback={<CardFailed />}>
          <Suspense fallback={<CardLoading />}>
            <Card />
          </Suspense>
        </FallbackBoundary>
      }
    />
  );
}
