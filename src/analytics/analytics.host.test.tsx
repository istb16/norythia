// @vitest-environment jsdom
import { cleanup } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { ANALYTICS_KEY } from "../core/battery/keys.ts";
import { renderScreen } from "../screens/testing.tsx";
import { AnalyticsConsent, AnalyticsSetting } from "./AnalyticsConsent.tsx";
import { startAnalytics } from "./analytics.ts";

afterEach(cleanup);

it("off the public site nothing is asked, offered or loaded, even with a saved answer", () => {
  const { container } = renderScreen(
    <>
      <AnalyticsConsent hidden={false} />
      <AnalyticsSetting />
    </>,
  );
  expect(container.querySelector("[data-analytics-ask], [data-analytics-setting]")).toBeNull();
  localStorage.setItem(ANALYTICS_KEY, '{"choice":"granted"}');
  startAnalytics()();
  expect(document.querySelector('script[src*="googletagmanager"]')).toBeNull();
});
