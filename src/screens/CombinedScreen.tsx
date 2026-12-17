import { Component, Suspense, use, type ComponentType, type ReactNode } from "react";
import { useVisibleTests } from "../battery/context.ts";
import { planTakes } from "../core/battery/run.ts";
import { useT } from "../i18n/index.ts";
import { Link } from "../router/router.tsx";
import { RunScreen } from "./BatteryScreen.tsx";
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

/** A composite that could not be loaded leaves a note and the way to each task's result. */
class CardBoundary extends Component<{ readonly children?: ReactNode }, { readonly failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError(): { readonly failed: boolean } {
    return { failed: true };
  }

  override render() {
    return this.state.failed ? <CardFailed /> : this.props.children;
  }
}

function CardFailed() {
  const t = useT();
  const tests = useVisibleTests().filter((test) => planTakes("combined", test.core.id));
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

/** The standard mode, the estimated IQ test (#18): every task's short form in a row, then the combined result. */
export function CombinedScreen() {
  return (
    <RunScreen
      plan="combined"
      done={
        <CardBoundary>
          <Suspense fallback={<CardLoading />}>
            <Card />
          </Suspense>
        </CardBoundary>
      }
    />
  );
}
