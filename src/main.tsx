import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";
import "./animations.css";
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
if (
  import.meta.env.PROD &&
  "serviceWorker" in navigator &&
  location.protocol !== "capacitor:"
)
  navigator.serviceWorker.register("./sw.js").catch(() => {
    /* Local records remain usable; offline reload may be unavailable. */
  });
