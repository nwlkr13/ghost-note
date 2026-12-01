# Ghost Note — Project Memory

This file is read by future Claude sessions working on this project.
Owner: Neo (nwlkr13@gmail.com).

## Backup locations

When committing meaningful changes, mirror to all three:

1. **Local primary** — `C:\Users\nwlkr\Documents\Ghost Note\` (this folder)
2. **Google Drive** — folder name "Ghost Note" (Drive ID: `1Jm9awo-DnNRGBqPJWydHP5xXLkA_cUON`)
3. **GitHub** — repo `nwlkr13/ghost-note` (public; created Phase 1)

Push order: local → git commit → git push origin main → upload changed files to Drive folder.

## Phase status

### Phase 2 — components and illustrations

In place. The archive still renders the same 15 kits.

- `KitCard`, `FilterBar`, and `KitModal` are implemented in `src/components/`. `GhostNote.jsx` composes the card and the filter bar. The detail panel still opens inside the card, as it did in Phase 1.
- Each kit has an isometric SVG in `src/assets/illustrations/`, referenced by `illustration` in `src/data/kits.js`. The gallery card shows a still of the parametric 3D model. Opening a card mounts one orbit viewer (`src/components/KitViewer.jsx`, lazy-loaded). The SVG is the fallback when WebGL is unavailable or the still is missing. The vinyl record remains the fallback when `illustration` is absent.
- Sample files are not part of this phase.

### Phase 3 — playable kits and play-along

In place, on top of the 3D viewer. Opening a kit exposes a synthesized drum voice for that kit's character bucket, triggered from the 3D pieces, from pads, and from the keyboard. A local audio file can play along inside the browser and is never uploaded. The voices are not recordings of the named kits. Sources, the bucket tuning, and the limits are in `docs/play-along.md`.

### Phase 1 (May 2026)

Scaffold complete. The visual archive rendered 15 kits with a vinyl-record card and one illustration (the Ludwig kit, then mislabeled Classic Maple). Component files existed as stubs; the markup lived in `GhostNote.jsx`. The catalog names and specs are corrected in `src/data/kits.js`, with sources in `docs/illustration-references.md`.

## Roadmap

- **Phase 3** — Done. Playable kits in the open card: Web Audio synthesis tuned by the character buckets below, plus pads and a keyboard legend. Play-along loads a local audio file (MP3, WAV, M4A, OGG) that stays on the device and is never uploaded. No streaming audio.
- **Phase 4** — Achievements and gamification (kits played, eras unlocked, streaks, play-along challenges). Stored in the browser with `localStorage`. No accounts. No tracking.
- **Later / exploratory** — A streaming-service partnership (Spotify or similar). Spotify's developer terms currently prohibit mixing or syncing Spotify audio with other audio, and the Web Playback SDK requires Premium. This is a business-development goal once the app has traction, not something to build against now.

## Sound roadmap (character buckets; voices are synthesized in Phase 3)

- **Scope:** Playable kit per card. Click a card → drum-pad UI triggers each piece.
- **Fidelity claim:** Curated character buckets, labeled honestly. NOT "this is the actual recording of this exact kit."
- **Sourcing:** Whatever offers best results — CC/public domain (Salamander Drumkit, Freesound), free commercial (MT Power Drum Kit Free, Steven Slate Free), original recordings if access allows.
- **Data:** `kits.js` carries a `soundProfile` string per kit referencing one of ~10 character buckets. Phase 2 maps each bucket to a sample set in `/src/assets/samples/<bucket-name>/`.
- **Tech:** Web Audio API directly, or Tone.js for triggering + envelope shaping. Avoid heavy frameworks.

Bucket list (currently in kits.js header):
`vintage-maple-warm`, `vintage-jazz-bronze`, `vintage-brass-snare`, `vintage-german-beech`, `vintage-japanese-rock`, `modern-maple-pro`, `modern-hybrid`, `metal-shell-snare`, `exotic-hardwood`, `cymbals-bell-bronze`.

The bucket list and the fidelity claim are unchanged. Phase 3 did not ship sample files. It tunes a synthesized voice from the bucket, the piece size, the head, and whether the piece is a snare. That choice, and why, is in `docs/play-along.md`.

## Illustration rules

Drawings aim at the likeness of the historical instrument named in `kits.js`: piece count, sizes, lug shape and count, hoop type, badge shape and where it sits, strainer, finish, and the mounts of that model and era. Sources and the places the catalog and the factory record disagree are in `docs/illustration-references.md`.

Do not reproduce brand logos, wordmarks, script names, or badge text or artwork. Badge outlines and shapes only, with no lettering and no logo graphics. Do not trace or copy photographs, and do not copy commercial 3D models. Draw original vectors and original procedural geometry informed by those sources. Generic hardware shapes, finishes, and sizes are fine.

The interactive view is a three.js model generated from `src/data/builds.js` (piece count, diameters, depths, shell, finish, lug type and count, hoop, strainer, heads, mounts). Licenses and the limits of that realism are in `docs/3d-models.md`. The same blank-badge rule applies to the 3D badges.

## Design rules (enforced)

- Background `#0a0a0a`, accent `#c0392b` (blood red)
- `'Courier New', monospace`
- Vinyl-record card aesthetic
- Geometric, restrained, deliberate — explicitly avoid generic AI design tropes (no rounded-everything, no emoji, no glassmorphism for its own sake)

## Anti-patterns to keep out

- Don't introduce Tailwind unless requested.
- Don't switch component style from inline `style={}` objects without discussion (current project uses inline + a single `<style>` block for keyframes/hover).
- Don't add tracking, analytics, or telemetry.
- Don't claim sample-to-kit fidelity beyond "in the ballpark."
