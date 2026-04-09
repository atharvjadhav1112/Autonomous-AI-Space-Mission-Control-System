// src/App.jsx — Final complete version
import { useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { wsService }           from "./services/wsService";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";
import Layout                  from "./components/Layout/Layout";
import VoiceCommandPanel       from "./components/VoiceCommand/VoiceCommandPanel";
import DashboardPage           from "./pages/DashboardPage";
import OrbitPage               from "./pages/OrbitPage";
import TelemetryPage           from "./pages/TelemetryPage";
import AlertsPage              from "./pages/AlertsPage";
import AIPage                  from "./pages/AIPage";
import ComparePage             from "./pages/ComparePage";
import SettingsPage            from "./pages/SettingsPage";
import MissionLogPage          from "./pages/MissionLogPage";

// Inner component so useNavigate is inside Router context
function AppInner() {
  useKeyboardShortcuts();
  return (
    <>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="orbit"     element={<OrbitPage />} />
          <Route path="telemetry" element={<TelemetryPage />} />
          <Route path="alerts"    element={<AlertsPage />} />
          <Route path="ai"        element={<AIPage />} />
          <Route path="compare"   element={<ComparePage />} />
          <Route path="settings"  element={<SettingsPage />} />
          <Route path="log"       element={<MissionLogPage />} />
        </Route>
      </Routes>
      <VoiceCommandPanel />
    </>
  );
}

export default function App() {
  useEffect(() => {
    wsService.connect();
    return () => wsService.disconnect();
  }, []);

  return <AppInner />;
}
