// src/pages/OrbitPage.jsx
// ─────────────────────────────────────────────────────────
// Full Three.js 3D orbit visualisation.
// • Rotating Earth with atmosphere + cloud layer
// • Live satellite positions from Zustand telemetry store
// • Orbit path rings (togglable)
// • Debris field (toggleable)
// • Camera: drag-to-orbit, scroll-to-zoom
// • Satellite click → info panel
// ─────────────────────────────────────────────────────────

import { useEffect, useRef, useState, useCallback } from "react";
import * as THREE from "three";
import { useMissionStore } from "../store/missionStore";
import { useAllTelemetry, SATELLITES } from "../hooks/useTelemetry";
import { AlertBadge, LoadingSpinner } from "../components/UI";
import styles from "./OrbitPage.module.css";

// ── Constants ─────────────────────────────────────────────
const EARTH_RADIUS  = 1.5;
const DEBRIS_COUNT  = 80;

// ── Helpers ───────────────────────────────────────────────
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function satPosition(sat, t) {
  const angle = t * sat.orbitSpeed;
  return new THREE.Vector3(
    sat.orbitRadius * Math.cos(angle),
    sat.orbitRadius * Math.sin(angle) * Math.sin(sat.inclination),
    sat.orbitRadius * Math.sin(angle) * Math.cos(sat.inclination),
  );
}

function buildOrbitPoints(sat, segments = 128) {
  const pts = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    pts.push(new THREE.Vector3(
      sat.orbitRadius * Math.cos(a),
      sat.orbitRadius * Math.sin(a) * Math.sin(sat.inclination),
      sat.orbitRadius * Math.sin(a) * Math.cos(sat.inclination),
    ));
  }
  return pts;
}

// ── Three.js scene builder ────────────────────────────────
function buildScene(canvas) {
  const W = canvas.clientWidth  || 800;
  const H = canvas.clientHeight || 600;

  // Renderer
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setSize(W, H);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;

  // Scene + camera
  const scene  = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, W / H, 0.05, 500);
  camera.position.set(0, 3, 9);
  camera.lookAt(0, 0, 0);

  // ── Star field ─────────────────────────────────────────
  const starVerts = [];
  for (let i = 0; i < 4000; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi   = Math.acos(2 * Math.random() - 1);
    const r     = 80 + Math.random() * 40;
    starVerts.push(
      r * Math.sin(phi) * Math.cos(theta),
      r * Math.sin(phi) * Math.sin(theta),
      r * Math.cos(phi),
    );
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starVerts, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({
    color: 0xffffff, size: 0.18, sizeAttenuation: true,
  })));

  // ── Earth ──────────────────────────────────────────────
  const earthGeo = new THREE.SphereGeometry(EARTH_RADIUS, 64, 64);

  // Procedural Earth shader (no texture needed)
  const earthMat = new THREE.MeshPhongMaterial({
    color:     0x1a4f7a,
    emissive:  0x051525,
    specular:  0x224466,
    shininess: 25,
  });
  const earth = new THREE.Mesh(earthGeo, earthMat);
  earth.receiveShadow = true;
  scene.add(earth);

  // Land masses — painted as bumpy overlay
  const landGeo = new THREE.SphereGeometry(EARTH_RADIUS + 0.002, 64, 64);
  const landMat = new THREE.MeshPhongMaterial({
    color: 0x2d6a2d, transparent: true, opacity: 0.55,
    emissive: 0x0a1a0a,
  });
  scene.add(new THREE.Mesh(landGeo, landMat));

  // Cloud layer
  const cloudGeo = new THREE.SphereGeometry(EARTH_RADIUS + 0.03, 48, 48);
  const cloudMat = new THREE.MeshPhongMaterial({
    color: 0xffffff, transparent: true, opacity: 0.12,
  });
  const clouds = new THREE.Mesh(cloudGeo, cloudMat);
  scene.add(clouds);

  // Atmosphere glow (inner + outer)
  const atmInner = new THREE.Mesh(
    new THREE.SphereGeometry(EARTH_RADIUS + 0.06, 32, 32),
    new THREE.MeshPhongMaterial({ color: 0x4ac8ff, transparent: true, opacity: 0.07, side: THREE.FrontSide }),
  );
  const atmOuter = new THREE.Mesh(
    new THREE.SphereGeometry(EARTH_RADIUS + 0.18, 32, 32),
    new THREE.MeshPhongMaterial({ color: 0x2255aa, transparent: true, opacity: 0.04, side: THREE.BackSide }),
  );
  scene.add(atmInner, atmOuter);

  // ── Lighting ───────────────────────────────────────────
  const ambient = new THREE.AmbientLight(0x112244, 1.2);
  const sun     = new THREE.DirectionalLight(0xfff8e8, 2.4);
  sun.position.set(8, 4, 6);
  sun.castShadow = true;
  const fill = new THREE.PointLight(0x334466, 0.6);
  fill.position.set(-6, -3, -4);
  scene.add(ambient, sun, fill);

  // ── Orbit rings ────────────────────────────────────────
  const orbitRings = {};
  SATELLITES.forEach((sat) => {
    const pts  = buildOrbitPoints(sat);
    const geo  = new THREE.BufferGeometry().setFromPoints(pts);
    const mat  = new THREE.LineBasicMaterial({
      color: new THREE.Color(sat.color),
      transparent: true,
      opacity: 0.25,
    });
    const ring = new THREE.Line(geo, mat);
    scene.add(ring);
    orbitRings[sat.id] = ring;
  });

  // ── Satellite meshes ───────────────────────────────────
  const satMeshes = {};
  SATELLITES.forEach((sat) => {
    const group = new THREE.Group();

    // Body
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.06, 0.12),
      new THREE.MeshPhongMaterial({ color: new THREE.Color(sat.color), emissive: new THREE.Color(sat.color), emissiveIntensity: 0.4 }),
    );
    group.add(body);

    // Solar panels (two flat boxes)
    const panelMat = new THREE.MeshPhongMaterial({ color: 0x223344, emissive: 0x001122 });
    [-1, 1].forEach((side) => {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.003, 0.06), panelMat);
      panel.position.set(side * 0.13, 0, 0);
      group.add(panel);
    });

    // Signal cone (wireframe)
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.04, 0.15, 8, 1, true),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(sat.color), wireframe: true, transparent: true, opacity: 0.3 }),
    );
    cone.rotation.x = Math.PI;
    cone.position.y = -0.12;
    group.add(cone);

    // Glow sprite
    const glowGeo = new THREE.SphereGeometry(0.09, 8, 8);
    const glowMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(sat.color), transparent: true, opacity: 0.12,
    });
    group.add(new THREE.Mesh(glowGeo, glowMat));

    scene.add(group);
    satMeshes[sat.id] = group;
  });

  // ── Debris field ───────────────────────────────────────
  const debrisMeshes = [];
  const debrisGroup  = new THREE.Group();
  for (let i = 0; i < DEBRIS_COUNT; i++) {
    const orbitR = 2.0 + Math.random() * 1.8;
    const inclination = (Math.random() - 0.5) * Math.PI;
    const speed  = 0.05 + Math.random() * 0.3;
    const phase  = Math.random() * Math.PI * 2;
    const geo    = new THREE.TetrahedronGeometry(0.008 + Math.random() * 0.015);
    const mat    = new THREE.MeshPhongMaterial({ color: 0x445566, emissive: 0x111122 });
    const mesh   = new THREE.Mesh(geo, mat);
    debrisGroup.add(mesh);
    debrisMeshes.push({ mesh, orbitR, inclination, speed, phase });
  }
  scene.add(debrisGroup);

  // ── Raycaster for click detection ──────────────────────
  const raycaster = new THREE.Raycaster();
  raycaster.params.Points.threshold = 0.1;

  return {
    renderer, scene, camera, earth, clouds,
    satMeshes, orbitRings, debrisMeshes, debrisGroup, raycaster,
  };
}

// ═════════════════════════════════════════════════════════
// OrbitPage component
// ═════════════════════════════════════════════════════════
export default function OrbitPage() {
  const canvasRef    = useRef(null);
  const sceneRef     = useRef(null);
  const clockRef     = useRef(new THREE.Clock());
  const frameRef     = useRef(null);

  // Camera drag state
  const dragRef = useRef({ dragging: false, lastX: 0, lastY: 0, rotY: 0.4, rotX: 0.3, radius: 9 });

  // UI toggles
  const [showOrbits,  setShowOrbits]  = useState(true);
  const [showDebris,  setShowDebris]  = useState(true);
  const [focusSat,    setFocusSat]    = useState(null);   // sat id | null
  const [selectedSat, setSelectedSat] = useState(null);   // for info panel
  const [fps,         setFps]         = useState(0);

  const allTel    = useAllTelemetry();
  const telemetry = useMissionStore((s) => s.telemetry);
  const alerts    = useMissionStore((s) => s.alerts);

  // ── Init scene ─────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const obj = buildScene(canvas);
    sceneRef.current = obj;

    // ── Mouse: drag + click ──────────────────────────────
    const onDown = (e) => {
      dragRef.current.dragging = true;
      dragRef.current.lastX    = e.clientX;
      dragRef.current.lastY    = e.clientY;
    };
    const onUp = (e) => {
      // Only fire click if didn't drag
      if (dragRef.current.dragging) {
        const dx = Math.abs(e.clientX - dragRef.current.lastX);
        const dy = Math.abs(e.clientY - dragRef.current.lastY);
        if (dx < 3 && dy < 3) handleClick(e);
      }
      dragRef.current.dragging = false;
    };
    const onMove = (e) => {
      if (!dragRef.current.dragging) return;
      dragRef.current.rotY += (e.clientX - dragRef.current.lastX) * 0.005;
      dragRef.current.rotX  = clamp(
        dragRef.current.rotX + (e.clientY - dragRef.current.lastY) * 0.005, -1.4, 1.4
      );
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
    };
    const onWheel = (e) => {
      dragRef.current.radius = clamp(dragRef.current.radius + e.deltaY * 0.01, 2.5, 30);
    };

    const handleClick = (e) => {
      const { raycaster, camera, satMeshes } = sceneRef.current;
      const rect = canvas.getBoundingClientRect();
      const ndc  = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width)  * 2 - 1,
        -((e.clientY - rect.top)  / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(ndc, camera);
      const meshList = Object.entries(satMeshes).map(([id, g]) => ({ id, mesh: g }));
      let closest = null, minDist = Infinity;
      meshList.forEach(({ id, mesh }) => {
        const hits = raycaster.intersectObject(mesh, true);
        if (hits.length > 0 && hits[0].distance < minDist) {
          minDist  = hits[0].distance;
          closest  = id;
        }
      });
      setSelectedSat(closest);
    };

    canvas.addEventListener("mousedown", onDown);
    window.addEventListener("mouseup",   onUp);
    window.addEventListener("mousemove", onMove);
    canvas.addEventListener("wheel",     onWheel, { passive: true });

    // ── Resize handler ───────────────────────────────────
    const onResize = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      obj.renderer.setSize(w, h);
      obj.camera.aspect = w / h;
      obj.camera.updateProjectionMatrix();
    };
    window.addEventListener("resize", onResize);

    // ── Animation loop ───────────────────────────────────
    let fpsFrames = 0, fpsTime = 0;
    const animate = () => {
      frameRef.current = requestAnimationFrame(animate);
      const dt = clockRef.current.getDelta();
      const t  = clockRef.current.getElapsedTime();

      fpsFrames++;
      fpsTime += dt;
      if (fpsTime >= 1) { setFps(fpsFrames); fpsFrames = 0; fpsTime = 0; }

      const { earth, clouds, satMeshes, orbitRings, debrisMeshes, debrisGroup, renderer, camera, scene } = sceneRef.current;

      // Earth rotation
      earth.rotation.y  += dt * 0.04;
      clouds.rotation.y += dt * 0.055;
      clouds.rotation.x += dt * 0.003;

      // Camera position from spherical coords
      const { rotY, rotX, radius } = dragRef.current;
      camera.position.set(
        radius * Math.sin(rotY) * Math.cos(rotX),
        radius * Math.sin(rotX),
        radius * Math.cos(rotY) * Math.cos(rotX),
      );
      camera.lookAt(0, 0, 0);

      // Satellite positions
      SATELLITES.forEach((sat) => {
        const group = satMeshes[sat.id];
        if (!group) return;
        const pos = satPosition(sat, t);
        group.position.copy(pos);
        group.rotation.y  = t * 0.8;
        group.rotation.x  = t * 0.4;

        // Scale based on health (larger = worse)
        const tel = telemetry[sat.id];
        if (tel) {
          const h = Math.min(100, Math.max(0, tel.battery));
          group.scale.setScalar(0.85 + (1 - h / 100) * 0.4);
        }

        // Pulse glow if anomaly
        const satAlerts = alerts.filter((a) => a.satellite_id === sat.id && a.severity === "critical");
        const glowMesh  = group.children[group.children.length - 1];
        if (glowMesh?.material) {
          glowMesh.material.opacity = satAlerts.length > 0
            ? 0.25 + Math.sin(t * 8) * 0.15
            : 0.10 + Math.sin(t * 1.5) * 0.04;
        }
      });

      // Orbit ring opacity — pulse selected
      Object.entries(orbitRings).forEach(([id, ring]) => {
        ring.material.opacity = focusSat === id ? 0.7 : 0.22;
      });

      // Debris animation
      debrisMeshes.forEach(({ mesh, orbitR, inclination, speed, phase }) => {
        const a = t * speed + phase;
        mesh.position.set(
          orbitR * Math.cos(a),
          orbitR * Math.sin(a) * Math.sin(inclination),
          orbitR * Math.sin(a) * Math.cos(inclination),
        );
        mesh.rotation.x += dt * 0.5;
        mesh.rotation.y += dt * 0.3;
      });

      // Camera focus on selected satellite
      if (focusSat) {
        const group = satMeshes[focusSat];
        if (group) {
          const sp = new THREE.Spherical();
          sp.setFromVector3(group.position);
          sp.radius = 3.5;
          dragRef.current.rotY = sp.theta;
          dragRef.current.rotX = Math.PI / 2 - sp.phi;
          dragRef.current.radius = 3.5;
        }
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameRef.current);
      canvas.removeEventListener("mousedown", onDown);
      window.removeEventListener("mouseup",   onUp);
      window.removeEventListener("mousemove", onMove);
      canvas.removeEventListener("wheel",     onWheel);
      window.removeEventListener("resize",    onResize);
      obj.renderer.dispose();
    };
  }, []);   // eslint-disable-line

  // ── Toggle orbits ──────────────────────────────────────
  useEffect(() => {
    if (!sceneRef.current) return;
    Object.values(sceneRef.current.orbitRings).forEach((r) => {
      r.visible = showOrbits;
    });
  }, [showOrbits]);

  // ── Toggle debris ──────────────────────────────────────
  useEffect(() => {
    if (!sceneRef.current) return;
    sceneRef.current.debrisGroup.visible = showDebris;
  }, [showDebris]);

  // ── Focus on satellite ─────────────────────────────────
  const handleFocus = useCallback((id) => {
    setFocusSat((prev) => prev === id ? null : id);
    setSelectedSat(id);
  }, []);

  // ── Selected satellite data ────────────────────────────
  const selSatConfig = SATELLITES.find((s) => s.id === selectedSat);
  const selTel       = selectedSat ? telemetry[selectedSat] : null;
  const selAlerts    = selectedSat ? alerts.filter((a) => a.satellite_id === selectedSat).slice(-4) : [];

  return (
    <div className={styles.page}>

      {/* Controls bar */}
      <div className={styles.controls}>
        <div style={{ fontFamily: "var(--font-display)", fontSize: 10, letterSpacing: "0.2em",
          color: "var(--accent)", textTransform: "uppercase" }}>3D Orbit View</div>

        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          {/* Satellite focus buttons */}
          {SATELLITES.map((s) => (
            <button key={s.id}
              className={`btn ${focusSat === s.id ? "btn--accent" : ""}`}
              onClick={() => handleFocus(s.id)}
              style={{ borderColor: s.color, color: focusSat === s.id ? s.color : "var(--text-muted)" }}>
              <div style={{ width: 6, height: 6, borderRadius: "50%", background: s.color }} />
              {s.id}
            </button>
          ))}
          <div style={{ width: 1, height: 18, background: "var(--border)" }} />
          <button className={`btn ${showOrbits ? "btn--accent" : ""}`} onClick={() => setShowOrbits((v) => !v)}>
            ◎ Orbits
          </button>
          <button className={`btn ${showDebris ? "btn--accent" : ""}`} onClick={() => setShowDebris((v) => !v)}>
            ✦ Debris
          </button>
          {focusSat && (
            <button className="btn" onClick={() => { setFocusSat(null); dragRef.current.radius = 9; }}>
              ✕ Free camera
            </button>
          )}
        </div>

        <div style={{ fontFamily: "var(--font-mono)", fontSize: 10, color: "var(--text-muted)" }}>
          {fps} fps · drag to rotate · scroll to zoom
        </div>
      </div>

      {/* Main canvas area */}
      <div className={styles.canvasWrap}>
        <canvas ref={canvasRef} className={styles.canvas} />

        {/* Legend overlay */}
        <div className={styles.legend}>
          {SATELLITES.map((s) => {
            const tel = telemetry[s.id];
            return (
              <div key={s.id} className={styles.legendItem}
                onClick={() => handleFocus(s.id)}
                style={{ borderColor: focusSat === s.id ? s.color : "var(--border)" }}>
                <div style={{ width: 8, height: 8, borderRadius: "50%", background: s.color,
                  animation: "pulse-dot 2s infinite" }} />
                <div>
                  <div style={{ fontSize: 11, color: s.color, fontFamily: "var(--font-display)",
                    letterSpacing: "0.06em" }}>{s.name}</div>
                  {tel && (
                    <div style={{ fontSize: 9, color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>
                      {tel.altitude.toFixed(0)} km · {tel.temperature.toFixed(1)}°C
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {showDebris && (
            <div className={styles.legendItem}>
              <div style={{ width: 6, height: 6, background: "#445566", borderRadius: 1 }} />
              <div style={{ fontSize: 10, color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>
                {DEBRIS_COUNT} debris objects
              </div>
            </div>
          )}
        </div>

        {/* Selected satellite info panel */}
        {selectedSat && selSatConfig && (
          <div className={styles.infoPanel}
            style={{ borderColor: selSatConfig.color }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
              <div style={{ fontFamily: "var(--font-display)", fontSize: 11, color: selSatConfig.color,
                letterSpacing: "0.1em", textTransform: "uppercase" }}>{selSatConfig.name}</div>
              <button className="btn" onClick={() => setSelectedSat(null)} style={{ padding: "2px 6px", fontSize: 10 }}>✕</button>
            </div>

            {selTel ? (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                {[
                  { label: "Temperature", value: `${selTel.temperature.toFixed(1)}°C` },
                  { label: "Battery",     value: `${selTel.battery.toFixed(1)}%` },
                  { label: "Signal",      value: `${selTel.signal.toFixed(1)}%` },
                  { label: "Altitude",    value: `${selTel.altitude.toFixed(0)} km` },
                  { label: "Velocity",    value: `${selTel.velocity.toFixed(3)} km/s` },
                  { label: "Orbit R",     value: `${selSatConfig.orbitRadius.toFixed(1)} u` },
                ].map((m) => (
                  <div key={m.label} style={{ background: "rgba(255,255,255,0.03)",
                    borderRadius: 5, padding: "5px 8px", border: "1px solid var(--border)" }}>
                    <div style={{ fontSize: 8, color: "var(--text-muted)", fontFamily: "var(--font-mono)",
                      textTransform: "uppercase", marginBottom: 2 }}>{m.label}</div>
                    <div style={{ fontSize: 12, fontFamily: "var(--font-mono)", fontWeight: 700,
                      color: "var(--text-primary)" }}>{m.value}</div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ fontSize: 11, color: "var(--text-muted)" }}>No telemetry</div>
            )}

            {selAlerts.length > 0 && (
              <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 4 }}>
                {selAlerts.map((a, i) => (
                  <AlertBadge key={i} severity={a.severity} message={a.message} />
                ))}
              </div>
            )}

            <button className="btn btn--accent" style={{ width: "100%", marginTop: 10, justifyContent: "center" }}
              onClick={() => handleFocus(selectedSat)}>
              {focusSat === selectedSat ? "✕ Unlock Camera" : "⊕ Lock Camera on Satellite"}
            </button>
          </div>
        )}

        {/* Instruction hint */}
        {!selectedSat && (
          <div className={styles.hint}>Click a satellite to inspect · Scroll to zoom</div>
        )}
      </div>

      {/* Bottom telemetry strip */}
      <div className={styles.strip}>
        {SATELLITES.map((sat) => {
          const tel = telemetry[sat.id];
          if (!tel) return null;
          return (
            <div key={sat.id} className={styles.stripItem}
              onClick={() => handleFocus(sat.id)}
              style={{ borderTop: `2px solid ${sat.color}` }}>
              <div style={{ fontSize: 10, color: sat.color, fontFamily: "var(--font-display)",
                letterSpacing: "0.08em", marginBottom: 4 }}>{sat.name}</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 4 }}>
                {[
                  { l: "TEMP",  v: `${tel.temperature.toFixed(1)}°` },
                  { l: "BATT",  v: `${tel.battery.toFixed(0)}%` },
                  { l: "SIG",   v: `${tel.signal.toFixed(0)}%` },
                  { l: "ALT",   v: `${tel.altitude.toFixed(0)}` },
                  { l: "VEL",   v: tel.velocity.toFixed(2) },
                ].map((m) => (
                  <div key={m.l}>
                    <div style={{ fontSize: 8, color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>{m.l}</div>
                    <div style={{ fontSize: 11, fontFamily: "var(--font-mono)", fontWeight: 700 }}>{m.v}</div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
