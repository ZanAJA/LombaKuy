import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles.css";
import "./readability.css";
try {
  const saved = localStorage.getItem("theme");
  const dark = saved === "dark" || (!saved && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#1C1C1C" : "#FFFFFF");
} catch { /* Default light mode if browser storage is unavailable. */ }

ReactDOM.createRoot(document.getElementById("root")!).render(<React.StrictMode><App/></React.StrictMode>);
import "./ux-polish.css";
import "./design-ledger.css";
import "./layout-spacing.css";
import "./sketch-theme.css";
import "./theme-mode.css";
import "./mosa-home.css";
