
import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { registerSW } from "virtual:pwa-register";
import App from "./App";
import { AuthProvider } from "./api/useAuth";
import "./index.css";

if ("serviceWorker" in navigator) {
  registerSW({
    immediate: true,

    onOfflineReady() {
      console.info(
        "[SanaMetric] Application disponible hors connexion."
      );
    },

    onNeedRefresh() {
      console.info(
        "[SanaMetric] Une nouvelle version est disponible."
      );
    },

    onRegisterError(error) {
      console.error(
        "[SanaMetric] Erreur Service Worker :",
        error
      );
    },
  });
}

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
