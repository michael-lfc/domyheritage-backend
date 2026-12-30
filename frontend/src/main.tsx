import React from "react";
import ReactDOM from "react-dom/client";

import App from "./App";

import "./index.css";

// Apply saved appearance before React renders to prevent a light-mode flash.
try {
  const savedDarkMode = localStorage.getItem("dark_mode") === "true";
  document.documentElement.classList.toggle("dark", savedDarkMode);
} catch {
  document.documentElement.classList.remove("dark");
}


ReactDOM.createRoot(
  document.getElementById("root") as HTMLElement
).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
