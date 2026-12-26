// @vitest-environment jsdom
import { cleanup } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import type { NormedScore } from "../../core/norms/norms.ts";
import { renderScreen } from "../testing.tsx";
import { BigValue } from "./BigValue.tsx";

afterEach(cleanup);

it("draws the interval's band only when it has a width: at the edge of the scale the dot is alone", () => {
  const at = (value: number, bound: NormedScore["value"]["bound"]) => ({ value, bound });
  const range = { min: 55, max: 145 };
  const show = (score: NormedScore) =>
    renderScreen(<BigValue label="IQ" score={score} outside={false} kind="iq" range={range} />).container;

  const edge = show({ value: at(145, "atOrAbove"), lo: at(145, "atOrAbove"), hi: at(145, "atOrAbove") });
  expect(edge.querySelector("[data-composite-dot]")).not.toBeNull();
  expect(edge.querySelector("[data-composite-band]")).toBeNull();
  cleanup();
  const middle = show({ value: at(100, null), lo: at(90, null), hi: at(110, null) });
  expect(middle.querySelector("[data-composite-band]")).not.toBeNull();
});
