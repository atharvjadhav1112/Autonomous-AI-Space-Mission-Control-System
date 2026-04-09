// src/services/voiceService.js
// ─────────────────────────────────────────────────────────
// Voice Command System using the Web Speech API.
// Recognises natural-language mission control commands
// and maps them to store actions / navigation.
// ─────────────────────────────────────────────────────────

import { useMissionStore } from "../store/missionStore";

// ── Command definitions ───────────────────────────────────
// Each entry: { patterns: [regex], handler: fn, description }
const COMMANDS = [
  // Navigation
  {
    patterns: [/go to dashboard/i, /show dashboard/i, /open dashboard/i],
    action: "navigate",
    target: "/dashboard",
    description: "Go to Dashboard",
  },
  {
    patterns: [/show orbit/i, /open orbit/i, /3d view/i, /go to orbit/i],
    action: "navigate",
    target: "/orbit",
    description: "Open 3D Orbit View",
  },
  {
    patterns: [/show telemetry/i, /open telemetry/i, /go to telemetry/i, /charts/i],
    action: "navigate",
    target: "/telemetry",
    description: "Open Telemetry Charts",
  },
  {
    patterns: [/show alerts/i, /open alerts/i, /alert log/i],
    action: "navigate",
    target: "/alerts",
    description: "Open Alert Log",
  },
  {
    patterns: [/show ai/i, /ai analysis/i, /open ai/i, /artificial intelligence/i],
    action: "navigate",
    target: "/ai",
    description: "Open AI Analysis",
  },

  // Satellite focus
  {
    patterns: [/focus (on )?sat(ellite)?[\s-]?1/i, /focus (on )?helios/i, /select sat[\s-]?1/i],
    action: "focusSat",
    target: "SAT-1",
    description: "Focus SAT-1 (Helios Alpha)",
  },
  {
    patterns: [/focus (on )?sat(ellite)?[\s-]?2/i, /focus (on )?orion/i, /select sat[\s-]?2/i],
    action: "focusSat",
    target: "SAT-2",
    description: "Focus SAT-2 (Orion Beta)",
  },
  {
    patterns: [/focus (on )?sat(ellite)?[\s-]?3/i, /focus (on )?luna/i, /select sat[\s-]?3/i],
    action: "focusSat",
    target: "SAT-3",
    description: "Focus SAT-3 (Luna Gamma)",
  },

  // Alert management
  {
    patterns: [/clear alerts/i, /dismiss alerts/i, /acknowledge alerts/i],
    action: "clearAlerts",
    description: "Clear All Alerts",
  },

  // Sidebar
  {
    patterns: [/toggle sidebar/i, /hide sidebar/i, /show sidebar/i, /collapse sidebar/i],
    action: "toggleSidebar",
    description: "Toggle Sidebar",
  },

  // Status report
  {
    patterns: [/fleet status/i, /mission status/i, /status report/i, /system status/i],
    action: "statusReport",
    description: "Read Fleet Status",
  },

  // Help
  {
    patterns: [/help/i, /what can (you|i) say/i, /show commands/i, /list commands/i],
    action: "showHelp",
    description: "Show Voice Commands",
  },
];

// ── Speech synthesiser helper ─────────────────────────────
function speak(text, rate = 0.95) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utt  = new SpeechSynthesisUtterance(text);
  utt.rate   = rate;
  utt.pitch  = 0.9;
  utt.volume = 0.85;
  // Prefer a female British or US voice if available
  const voices = window.speechSynthesis.getVoices();
  const preferred = voices.find((v) =>
    /google uk english female|samantha|victoria|karen/i.test(v.name)
  ) || voices.find((v) => v.lang === "en-US") || voices[0];
  if (preferred) utt.voice = preferred;
  window.speechSynthesis.speak(utt);
}

// ── VoiceCommandService class ─────────────────────────────
class VoiceCommandService {
  constructor() {
    this.recognition  = null;
    this.active       = false;
    this.navigate     = null;   // injected by React component
    this._listeners   = new Set();
    this._supported   = "webkitSpeechRecognition" in window || "SpeechRecognition" in window;
  }

  get supported() { return this._supported; }

  /** Subscribe to transcript / status events */
  subscribe(fn) {
    this._listeners.add(fn);
    return () => this._listeners.delete(fn);
  }

  _emit(event) {
    this._listeners.forEach((fn) => fn(event));
  }

  /** Inject React Router navigate function */
  setNavigate(navigate) { this.navigate = navigate; }

  init() {
    if (!this._supported) return;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    this.recognition = new SR();
    this.recognition.continuous     = true;
    this.recognition.interimResults = true;
    this.recognition.lang           = "en-US";
    this.recognition.maxAlternatives = 3;

    this.recognition.onresult = (e) => {
      const last = e.results[e.results.length - 1];
      const transcript = last[0].transcript.trim();
      const isFinal    = last.isFinal;

      this._emit({ type: "transcript", transcript, isFinal });

      if (isFinal) {
        this._processCommand(transcript);
      }
    };

    this.recognition.onerror = (e) => {
      console.warn("[Voice] Error:", e.error);
      if (e.error !== "no-speech") {
        this._emit({ type: "error", error: e.error });
      }
    };

    this.recognition.onend = () => {
      if (this.active) {
        // Auto-restart to keep listening
        try { this.recognition.start(); } catch {}
      }
    };
  }

  start() {
    if (!this.recognition) this.init();
    if (!this.recognition) return;
    this.active = true;
    try {
      this.recognition.start();
      this._emit({ type: "status", status: "listening" });
      speak("Mission Control voice system online. Awaiting commands.");
    } catch {}
  }

  stop() {
    this.active = false;
    if (this.recognition) {
      this.recognition.stop();
    }
    this._emit({ type: "status", status: "stopped" });
    speak("Voice command system offline.");
  }

  toggle() {
    this.active ? this.stop() : this.start();
  }

  _processCommand(transcript) {
    console.log(`[Voice] Processing: "${transcript}"`);
    const store = useMissionStore.getState();

    for (const cmd of COMMANDS) {
      const matched = cmd.patterns.some((p) => p.test(transcript));
      if (!matched) continue;

      this._emit({ type: "command", transcript, command: cmd.description });

      switch (cmd.action) {
        case "navigate":
          if (this.navigate) {
            this.navigate(cmd.target);
            speak(`Navigating to ${cmd.description}`);
          }
          break;

        case "focusSat":
          store.setSelectedSat(cmd.target);
          speak(`Focusing on ${cmd.target}`);
          break;

        case "clearAlerts":
          store.clearAlerts();
          speak("All alerts cleared. Systems nominal.");
          break;

        case "toggleSidebar":
          store.toggleSidebar();
          speak("Sidebar toggled.");
          break;

        case "statusReport": {
          const telemetry = store.telemetry;
          const sats = Object.values(telemetry);
          if (sats.length === 0) {
            speak("No telemetry data available.");
            break;
          }
          const parts = sats.map((t) => {
            const h = Math.round(
              (t.temperature < 60 ? 100 : t.temperature < 80 ? 60 : 20) * 0.35 +
              (t.battery > 50 ? 100 : t.battery > 20 ? 60 : 15) * 0.35 +
              (t.signal > 70 ? 100 : t.signal > 40 ? 60 : 20) * 0.30
            );
            const status = h > 70 ? "nominal" : h > 40 ? "warning" : "critical";
            return `${t.satellite_id} health ${h}, status ${status}`;
          });
          const alerts = store.alerts.filter((a) => a.severity === "critical").length;
          speak(
            `Fleet status report. ${parts.join(". ")}. ` +
            `${alerts > 0 ? `${alerts} critical alert${alerts > 1 ? "s" : ""} active.` : "No critical alerts."}`
          );
          break;
        }

        case "showHelp": {
          const helpText = COMMANDS.slice(0, 6).map((c) => c.description).join(", ");
          speak(`Available commands include: ${helpText}, and more.`);
          this._emit({ type: "help" });
          break;
        }
      }
      return;   // matched — stop checking
    }

    // No match
    this._emit({ type: "unrecognised", transcript });
    speak(`Command not recognised: ${transcript}`);
  }
}

// Singleton
export const voiceService = new VoiceCommandService();
export { COMMANDS, speak };
