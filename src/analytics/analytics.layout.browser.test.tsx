import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import "../styles/tokens.css";
import "../styles/global.css";
import styles from "./analytics.module.css";

afterEach(async () => {
  cleanup();
  await page.viewport(414, 896);
});

// The question itself shows only on the public site, so its styles are used on a plain page.
it("moving to the question's buttons by keyboard does not scroll the page under it", async () => {
  await page.viewport(390, 664);
  const { container } = render(
    <>
      <svg width="100" height="3000" aria-hidden="true" />
      <section className={styles.ask}>
        <button type="button">1</button>
        <button type="button">2</button>
      </section>
    </>,
  );
  for (const button of container.querySelectorAll("button")) {
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(button);
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(window.scrollY).toBe(0);
  }
});
