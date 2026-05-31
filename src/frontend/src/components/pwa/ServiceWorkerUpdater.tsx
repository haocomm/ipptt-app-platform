"use client";

import { useEffect, useState } from "react";

export function ServiceWorkerUpdater() {
  const [updateAvailable, setUpdateAvailable] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    // Reload when the new SW takes control
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      window.location.reload();
    });

    // Check for waiting SW on mount
    navigator.serviceWorker.getRegistration().then((reg) => {
      if (reg?.waiting) {
        setUpdateAvailable(true);
      }

      // Listen for new SW installing
      reg?.addEventListener("updatefound", () => {
        const newWorker = reg.installing;
        if (!newWorker) return;

        newWorker.addEventListener("statechange", () => {
          if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
            // New SW is installed and waiting
            setUpdateAvailable(true);
          }
        });
      });
    });

    // Periodically check for updates (every 60s)
    const interval = setInterval(() => {
      navigator.serviceWorker.getRegistration().then((reg) => {
        reg?.update();
      });
    }, 60_000);

    return () => clearInterval(interval);
  }, []);

  const handleUpdate = () => {
    navigator.serviceWorker.getRegistration().then((reg) => {
      if (reg?.waiting) {
        // Send SKIP_WAITING message to the waiting SW
        reg.waiting.postMessage({ type: "SKIP_WAITING" });
      }
    });
  };

  if (!updateAvailable) return null;

  return (
    <div
      role="alert"
      aria-live="polite"
      style={{
        position: "fixed",
        bottom: 16,
        right: 16,
        padding: "12px 24px",
        backgroundColor: "#5C6BC0", // Indigo accent
        color: "#fff",
        borderRadius: 8,
        cursor: "pointer",
        zIndex: 9999,
        fontFamily: "'Roboto', 'Helvetica', 'Arial', sans-serif",
        fontSize: "0.875rem",
        fontWeight: 500,
        boxShadow: "0 4px 12px rgba(0, 0, 0, 0.3)",
      }}
      onClick={handleUpdate}
    >
      A new version is available. Click to update.
    </div>
  );
}
