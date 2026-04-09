// src/components/VoiceCommand/VoiceCommandPanel.jsx
// ─────────────────────────────────────────────────────────
// Floating voice command widget.
// Shows waveform animation while listening, transcript feed,
// recent command history, and help overlay.
// ─────────────────────────────────────────────────────────

import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { voiceService, COMMANDS } from "../../services/voiceService";
import styles from "./VoiceCommandPanel.module.css";

// ── Waveform bars animation ───────────────────────────────
function Waveform({ active }) {
  return (
    <div className={`${styles.waveform} ${active ? styles.waveformActive : ""}`}>
      {Array.from({ length: 7 }).map((_, i) => (
        <div key={i} className={styles.bar}
          style={{ animationDelay: `${i * 0.08}s`, animationDuration: `${0.5 + i * 0.07}s` }} />
      ))}
    </div>
  );
}

// ── Main panel ────────────────────────────────────────────
export default function VoiceCommandPanel() {
  const navigate   = useNavigate();
  const [open,     setOpen]     = useState(false);
  const [listening,setListening]= useState(false);
  const [interim,  setInterim]  = useState("");
  const [history,  setHistory]  = useState([]);   // { type, text, ts }
  const [showHelp, setShowHelp] = useState(false);
  const [supported,setSupported]= useState(true);
  const historyRef = useRef(null);

  // Inject navigate into voiceService on mount
  useEffect(() => {
    voiceService.setNavigate(navigate);
    setSupported(voiceService.supported);

    const unsub = voiceService.subscribe((event) => {
      switch (event.type) {
        case "status":
          setListening(event.status === "listening");
          break;
        case "transcript":
          setInterim(event.isFinal ? "" : event.transcript);
          if (event.isFinal) {
            addHistory("transcript", `"${event.transcript}"`);
          }
          break;
        case "command":
          addHistory("command", `✓ ${event.command}`);
          break;
        case "unrecognised":
          addHistory("error", `✗ Not recognised`);
          break;
        case "error":
          addHistory("error", `⚠ ${event.error}`);
          break;
        case "help":
          setShowHelp(true);
          break;
      }
    });
    return unsub;
  }, [navigate]);

  // Scroll history to bottom
  useEffect(() => {
    if (historyRef.current) {
      historyRef.current.scrollTop = historyRef.current.scrollHeight;
    }
  }, [history]);

  const addHistory = useCallback((type, text) => {
    const ts = new Date().toLocaleTimeString("en", { hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" });
    setHistory((prev) => [...prev.slice(-29), { type, text, ts }]);
  }, []);

  const handleToggle = useCallback(() => {
    voiceService.toggle();
  }, []);

  if (!supported) return null;

  return (
    <>
      {/* Floating trigger button */}
      <button
        className={`${styles.trigger} ${listening ? styles.triggerActive : ""}`}
        onClick={() => { setOpen((v) => !v); if (!open && !listening) handleToggle(); }}
        title="Voice Commands"
      >
        <MicIcon listening={listening} />
        {listening && <span className={styles.triggerPulse} />}
      </button>

      {/* Panel */}
      {open && (
        <div className={styles.panel}>
          {/* Header */}
          <div className={styles.header}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <MicIcon listening={listening} size={14} />
              <span className={styles.title}>Voice Command</span>
              <span className={`${styles.statusBadge} ${listening ? styles.statusOn : styles.statusOff}`}>
                {listening ? "LIVE" : "OFF"}
              </span>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <button className={styles.iconBtn} onClick={() => setShowHelp((v) => !v)} title="Help">?</button>
              <button className={styles.iconBtn} onClick={() => setOpen(false)} title="Close">✕</button>
            </div>
          </div>

          {/* Waveform + status */}
          <div className={styles.visualiser}>
            <Waveform active={listening} />
            <div className={styles.statusText}>
              {listening
                ? interim
                  ? <span style={{ color: "var(--accent)" }}>"{interim}"</span>
                  : <span style={{ color: "var(--text-muted)" }}>Listening…</span>
                : <span style={{ color: "var(--text-muted)" }}>Microphone off</span>
              }
            </div>
          </div>

          {/* Toggle button */}
          <button
            className={`${styles.toggleBtn} ${listening ? styles.toggleOff : styles.toggleOn}`}
            onClick={handleToggle}
          >
            {listening ? "⏹ Stop Listening" : "🎙 Start Listening"}
          </button>

          {/* Help overlay */}
          {showHelp && (
            <div className={styles.helpGrid}>
              <div className={styles.helpTitle}>Available Commands</div>
              {COMMANDS.map((cmd, i) => (
                <div key={i} className={styles.helpItem}>
                  <span className={styles.helpIcon}>›</span>
                  <span>"{cmd.patterns[0].source.replace(/[/\\^$.*+?()[\]{}|]/g, "").replace(/i$/, "").trim()}"</span>
                  <span className={styles.helpDesc}>{cmd.description}</span>
                </div>
              ))}
            </div>
          )}

          {/* Command history */}
          {!showHelp && (
            <div className={styles.history} ref={historyRef}>
              {history.length === 0 && (
                <div className={styles.historyEmpty}>
                  Try: "Go to dashboard" · "Fleet status" · "Clear alerts"
                </div>
              )}
              {history.map((h, i) => (
                <div key={i} className={`${styles.historyItem} ${styles[`hist_${h.type}`]}`}>
                  <span className={styles.historyTs}>{h.ts}</span>
                  <span>{h.text}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}

// ── Mic SVG icon ──────────────────────────────────────────
function MicIcon({ listening, size = 18 }) {
  const color = listening ? "var(--danger)" : "var(--text-secondary)";
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M5 10a7 7 0 0 0 14 0" />
      <line x1="12" y1="19" x2="12" y2="22" />
      <line x1="8"  y1="22" x2="16" y2="22" />
    </svg>
  );
}
