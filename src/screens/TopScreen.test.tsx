// @vitest-environment jsdom
import { cleanup, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { en } from "../i18n/messages/en.ts";
import { TopScreen } from "./TopScreen.tsx";
import { renderScreen, shippedData } from "./testing.tsx";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("TopScreen norm note", () => {
  it("is shown with a link to /sources when the scale has norms", () => {
    const data = shippedData();
    expect(data.scale.norms).not.toBeNull();
    const { container } = renderScreen(<TopScreen />, { path: "/", data });
    const note = container.querySelector("[data-norm-note]");
    expect(note?.textContent).toContain(en["norm.top.note"]);
    expect(screen.getByRole("link", { name: en["norm.top.link"] }).getAttribute("href")).toBe("/sources");
  });

  it("is absent when the scale has no norms", () => {
    const data = shippedData();
    const bare = { ...data, scale: { ...data.scale, norms: null } };
    const { container } = renderScreen(<TopScreen />, { path: "/", data: bare });
    expect(container.querySelector("[data-norm-note]")).toBeNull();
    expect(screen.queryByText(en["norm.top.link"])).toBeNull();
  });
});
