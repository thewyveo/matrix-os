# MATRIX-OS — Visual Hacker Dashboard (No Backend)

A local, purely-visual “linux / hacker / sci-fi terminal OS” website made of many animated panels: neural/graph vibes, physics plots, A* pathfinding, radar/sonar, spectrograms, analytics tiles, consoles, ASCII glyph art, and other hyper-techy widgets.

There is **no real functionality** (no API, no persistence). Everything is **procedural animation** for aesthetics and motion.

---

## Features

- **Windowed dashboard UI** with terminal-esque styling and badges
- **Randomized layout** on refresh (panels reshuffle)
- **Time scaling** (mouse wheel) to speed up / slow down animations
- Multiple animated panels such as:
  - 3D sphere / grid sphere with HUD overlays
  - Combined wave interference + attention/field map
  - A* map generator + solver (animated search + path reveal)
  - Radar sweep with fading detections
  - Neural mindmap + neural layer flow (edge lighting / “thinking”)
  - Physics field tracers, phase trails, spacetime lensing, etc.
  - SIGINT-style spectrogram(s) and RF/telemetry composites
  - Console logs / kernel trace style text streams
  - Aerospace multi-panels (ATT/NAV/ALT/VSI/etc.)
  - Pinned **ASCII Eye** panel (tracks gaze, breathes pupil over time)

---

## Requirements

- Python **3.10+** (or any Python 3)
- A modern browser (Chrome/Firefox/Safari)

---

## Run Locally

From the project root:

```bash
python3.10 server.py
```
Then open:
http://localhost:8000

---

NOTE: This entire project, including this README file, was vibecoded via GPT-5.2.
