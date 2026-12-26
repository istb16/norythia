// @vitest-environment jsdom
// @vitest-environment-options { "url": "https://norythia.tk3.biz/" }
import { cleanup, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { CONTRIBUTION_STORE } from "../config.ts";
import { en } from "../i18n/messages/en.ts";
import { PrivacyScreen } from "../screens/PrivacyScreen.tsx";
import { SimpleScreen } from "../screens/SimpleScreen.tsx";
import { renderScreen } from "../screens/testing.tsx";

afterEach(cleanup);

it.skipIf(CONTRIBUTION_STORE !== null)("without a store, contributing is offered nowhere and the statements stay as they are", () => {
  renderScreen(<SimpleScreen />, { path: "/simple" });
  expect(screen.getAllByRole("checkbox")).toHaveLength(2);
  cleanup();
  renderScreen(<PrivacyScreen />, { path: "/privacy" });
  expect(document.querySelector("[data-contribution-privacy]")).toBeNull();
  expect(screen.getByText(en["privacy.local.body"])).toBeTruthy();
});
