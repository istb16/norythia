import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { TESTS } from "./battery/registry.ts";
import { purgeExpired } from "./core/session/storage.ts";
import "./styles/global.css";

// Expired or malformed saved data is removed before anything renders.
purgeExpired(
  Date.now(),
  TESTS.map((test) => test.core),
);

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Root element #root not found");
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
