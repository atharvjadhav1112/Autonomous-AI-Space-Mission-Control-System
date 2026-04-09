// src/hooks/useKeyboardShortcuts.js
// ─────────────────────────────────────────────────────────
// Global keyboard shortcuts for mission control navigation.
// Mount once in App.jsx.
// ─────────────────────────────────────────────────────────

import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useMissionStore } from "../store/missionStore";
import { voiceService } from "../services/voiceService";

export function useKeyboardShortcuts() {
  const navigate = useNavigate();

  useEffect(() => {
    const handler = (e) => {
      // Skip if user is typing in an input
      if (["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return;

      const key = e.key.toLowerCase();
      const store = useMissionStore.getState();

      switch (key) {
        case "d": navigate("/dashboard");  break;
        case "o": navigate("/orbit");      break;
        case "t": navigate("/telemetry");  break;
        case "a": navigate("/alerts");     break;
        case "i": navigate("/ai");         break;
        case "c": navigate("/compare");    break;
        case "s": navigate("/settings");   break;
        case "l": navigate("/log");        break;
        case "v": voiceService.toggle();   break;
        case "b": store.toggleSidebar();   break;
        case "escape":
          store.setSelectedSat(null);
          break;
        default: break;
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [navigate]);
}
