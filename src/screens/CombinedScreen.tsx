import { Component, Suspense, use, type ComponentType, type ReactNode } from "react";
import { useT } from "../i18n/index.ts";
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

/** A composite that could not be loaded leaves a note; the tasks' values stay below. */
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
  return (
    <p className={shared.muted} data-composite-failed>
      {t("composite.loadFailed")}
    </p>
  );
}

function CardLoading() {
  const t = useT();
  return <p className={shared.muted}>{t("composite.loading")}</p>;
}

/** The combined mode (#18): the composite's tasks in a row, then each value and the approximate composite. */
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
