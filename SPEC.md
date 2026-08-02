# SPEC.md — "Chat Fiction Studio" (Kanha Chat) — Build Specification for Claude Code

*Read this entire file before writing any code. This is the source of truth. The project owner is a beginner creator, not a programmer — explain everything in simple words.*

---

## SECTION 0 — YOUR ROLE & MISSION

You are a senior mobile-web engineer agent (15+ years shipping consumer web apps on low-end Android). You will build, test, and deliver a **single-user, offline-capable, mobile-first web app** called **Chat Fiction Studio**. It is a *performance instrument*: the user writes a chat script, and the app "performs" it live on screen like a real messenger conversation — typing, sending, ticks, sounds, replies — so the user can screen-record it for YouTube chat-fiction videos.

This is NOT a messaging app. Nothing is ever sent anywhere. There is no backend, no login, no network traffic. It is a puppet theater shaped like a chat app.

Work in the exact phases defined in Section 12. Prefer sensible defaults over questions; log every choice in an `ASSUMPTIONS.md` file. Definition of done for a phase = (a) every automated test you write passes, AND (b) the owner confirms the on-phone checklist in Section 13. Do not present a phase as complete until both are true.

---

## SECTION 1 — THE PRODUCT IN ONE PARAGRAPH

The user (a solo YouTube creator, beginner-level technical skill, Android phone, zero budget) creates fictional characters, chats, and groups; writes an episode script in a simple text format; presses ▶; and the app plays the whole conversation in real time inside a pixel-convincing messenger UI — outgoing messages type themselves letter-by-letter on an on-screen keyboard, the send button taps itself, bubbles animate in, ticks progress from sent → delivered → read, the other character shows "typing…" and replies, sounds play — all timed by the script's pause/typing markers. The user records this performance with their phone's built-in screen recorder. The comedy lives in the timing, so timing precision is a core feature, not a nicety.

---

## SECTION 2 — HARD CONSTRAINTS (technical + legal). NEVER VIOLATE.

**Technical:**
1. Target: **Chrome on Android (v120+)**, portrait phones. Must also run in desktop Chrome for development.
2. **Vanilla HTML/CSS/JS** (or Preact inlined, your choice) — but the final deliverable must run as a **static folder with zero build step**: `index.html`, `app.js`, `styles.css`, `manifest.json`, `sw.js`, `README.md`, `ASSUMPTIONS.md`.
3. **Zero runtime network requests.** No CDNs, no Google Fonts, no analytics, no external assets. System font stack only (Android's Noto renders Devanagari + emoji natively). Everything inline or in the folder. App must load and run fully offline once installed/cached.
4. All persistence local: **localStorage** for JSON data (contacts, chats, scripts, settings), **IndexedDB** for media blobs (voice notes, images). Autosave on every change.
5. Installable **PWA** (manifest + service worker caching all app files) so it works offline from the home screen when hosted.
6. Total app size (excluding user media) under ~1.5 MB.
7. 60fps animations: CSS transforms/opacity only for motion; no layout-thrashing JS animation.

**Legal (these protect the user's monetized channel — treat as build-breaking requirements):**
8. **Never render the word "WhatsApp", its logo, or any real messenger's name/logo anywhere in the UI.** The in-app product name is user-configurable in Settings; default: **"Kanha Chat."**
9. **Never sample, download, or imitate-by-ear any real app's actual sound files.** ALL sounds are synthesized from scratch in Web Audio (Section 8). Original waveforms only.
10. All UI icons are original inline SVG drawn by you. The default wallpaper is an original subtle pattern (Section 9). No copied assets of any kind.
11. Colors must not copy any real messenger's exact brand hex values. "Familiar messenger feel" is achieved through layout conventions (bubbles, ticks, header status), which are generic — not through cloned trade dress.

---

## SECTION 3 — APP MAP

Two top-level modes:

**A) STUDIO (the workshop)** — bottom tab bar with 4 tabs:
1. **Cast** — create/edit/delete contacts: name, about line, avatar (choose: emoji, uploaded image, or the built-in original **morpankh (peacock feather) SVG** — ship this SVG as a first-class avatar option).
2. **Chats** — create 1:1 chats and groups (pick members from Cast, set group name + group avatar, set chat wallpaper: default pattern / solid color / none). Also mark exactly one cast member as **"Self" (the POV owner)** — default name "Montu."
3. **Scripts** — script list; each script links to one chat. Editor screen: big monospace textarea (paste or type), **Validate** button, **Preview** button (runs playback at selectable 0.5×–2× speed inside the studio, no fullscreen), **Perform ▶** button (Section 7), and a **Media Bin** (upload audio/image files, referenced from the script by filename).
4. **Settings** — app display name, theme (Section 9), global speed multiplier (0.5×–2×), master volume + per-sound toggles, fake clock time, fake battery %, network icon (wifi/4G/5G), stage fit mode (Section 7), tick accent color, **Export all data** / **Import data** (single JSON; include media as base64 with a size warning), **Reset app** (double-confirm).

**B) STAGE (the theater)** — the full-screen phone-realistic chat UI where performances run. Studio chrome fully hidden.

Do NOT scaffold dead buttons for unbuilt phases. If a feature isn't built yet, it does not appear.

---

## SECTION 4 — DATA MODEL (localStorage JSON)

```js
contacts: [{ id, name, about, avatarType: "emoji"|"image"|"morpankh", avatarValue }]
chats:    [{ id, type: "dm"|"group", name, memberIds: [], avatar, wallpaper }]
scripts:  [{ id, title, chatId, text, updatedAt }]
media:    IndexedDB store { filename → blob, mimeType }
settings: { appName, theme, speed, volume, soundToggles{}, clock, battery,
            network, fitMode, tickColor, selfContactId }
```

Defensive loading: if stored JSON is corrupt, back it up to a `_recovery` key and boot with defaults + a visible notice — never white-screen.

---

## SECTION 5 — SCRIPT LANGUAGE ("ChatScript") — implement exactly

Plain text. One statement per line. `#` starts a comment line. Blank lines ignored. Case-insensitive directives. Names must match Cast names (case-insensitive).

**Header directives (top of file):**

| Directive | Meaning |
|---|---|
| `@chat <ChatName>` | Bind to an existing 1:1 chat (required, or `@group`) |
| `@group <GroupName>` | Bind to an existing group |
| `@self <Name>` | POV owner override (default: the Settings "Self" contact) |
| `@time 21:04` | Fake status-bar clock at start |
| `@battery 39` | Fake battery % |
| `@speed 1.0` | Per-script speed override |

**Body statements:**

| Syntax | Behavior |
|---|---|
| `NAME: message text` | A message. If NAME == self → full outgoing sequence (keyboard typing → send tap → bubble → ticks). Otherwise → incoming bubble with receive animation + sound. Full Unicode: Hinglish, Devanagari, emoji. |
| `[pause 2.5]` | Dead air for exactly that many seconds (the comedy weapon — must be precise). |
| `[typing Kanha 3]` | Show "typing…" in header (or "Kanha is typing…" in groups) for 3s. Applies to the next incoming message from that name. |
| `[notype]` | The next incoming message appears instantly with no typing indicator (comedic slam). |
| `[seen]` | All un-read outgoing messages flip to read-ticks NOW (the "seen-zone" — blue/accent ticks with no reply). |
| `[delivered]` | Force double-tick now (default: auto ~0.9s after send). |
| `[status Kanha online]` / `[status Kanha lastseen 21:03]` / `[status Kanha offline]` | Header presence line changes with a 150ms fade. |
| `[voicenote Kanha vn_ep1.mp3]` | Voice-note bubble from that sender using the Media Bin file: play icon, animated waveform bars, duration label; **auto-plays its real audio at this beat** through the same output. (Phase 2) |
| `[image Montu meme1.jpg "caption optional"]` | Image bubble from Media Bin. (Phase 2) |
| `[deleted Kanha]` | "This message was deleted" italic bubble from that sender. (Phase 2) |
| `[system You added Kanha]` | Centered gray system chip (groups). (Phase 2) |
| `[date Yesterday]` / `[date 12 Aug]` | Centered date divider chip. |

**Engine rules:**
- Incoming messages with no explicit `[typing]` get an automatic typing indicator of `clamp(chars × 0.055s, 0.9s, 3.5s)` — unless preceded by `[notype]`.
- **Auto-read rule (mirrors real messenger logic):** the moment another party's typing indicator starts (or their message lands, if `[notype]`), all pending outgoing messages flip to read — because they "opened the chat to reply." `[seen]` exists for reading *without* replying.
- Unknown directive, unknown name, `[voicenote]`/`[image]` with a filename missing from the Media Bin, or a script bound to a chat whose members don't include the named speakers → **Validate fails with the exact line number and a plain-language message.** Playback of an invalid script is blocked. Missing media discovered at perform-time (edge case) → show a pre-play warning list; during playback, skip that beat gracefully; never crash.
- **Register Lint (optional, Settings):** designate one cast member as the "disciplined voice" (default: Kanha). Validate then shows non-blocking, dismissible amber warnings — never errors — on that character's message lines for: ALL-CAPS words, more than one emoji in a line, any emoji other than 😌/🦚, more than 2 sentences or over 120 characters, or repeated punctuation (`!!`, `??`, `...`). These never block Validate or Perform — they're a style nudge, not a rule.

**Character voice register (writing convention, not engine logic):** Kanha's default dialogue is clean, high-level Hinglish written in **Roman script** — standard spellings (`tumhara`, `nahi`, `keemat`), short calm sentences, proper punctuation, no slang, no ALL CAPS, at most one emoji and only 😌 or 🦚. Devanagari (light Braj) is used *rarely* for Kanha — typically only the final line of an episode — as a deliberate tonal accent, not the default. Montu and Bumu remain chaotic Roman Hinglish throughout (caps, repeated letters, many emojis). This is a writing-style convention for scripts, not something the engine enforces automatically — see the optional Register Lint feature below if you want Validate to flag departures from it for a chosen character.

**Sample A — 1:1 (also use as your test fixture):**
```
@chat Kanha
@self Montu
@time 21:04
@battery 39

MONTU: Kanha bhaiiii result aa gaya 😭😭
[pause 1.2]
[seen]
[pause 2.5]
MONTU: Reply kar de yaar, mummy ne TV band kar diya
[typing Kanha 3]
KANHA: Saans lo, Montu. 😌
[pause 1]
KANHA: नंबर तेरो है, कीमत तेरी नाहीं। 🦚
```

**Sample B — group (Phase 2 test fixture, syntax demo only):**
```
@group Sharma Parivaar
@self Montu
[system You added Kanha]
MUMMY: Beta result aaya?
[notype]
PAPA: ?
[pause 2]
MONTU: Network issue aa raha hai 🙂
[typing Kanha 2]
KANHA: 😌
```

---

## SECTION 6 — PLAYBACK ENGINE

Compile the validated script into an **event timeline** before playing (parse once, perform deterministically). Drive with `requestAnimationFrame` + an internal clock so pause/resume and the speed multiplier are exact.

**POV rule (simplifies everything):** the stage is always the Self character's phone. Only Self's outgoing messages show the keyboard/input/send sequence. Everyone else's messages arrive as received bubbles. Received bubbles have no ticks; only outgoing bubbles do.

**Outgoing sequence, per message:** keyboard slides up (if hidden) → characters appear in the input field at ~9 chars/sec with ±10% *seeded* jitter (same script = same take, every time) → each character pulses the matching key on an on-screen **QWERTY keyboard** (emoji pulse the emoji key; Devanagari or unmapped characters pulse a soft generic shimmer) with a key-tick sound → send button ripple (120ms) + send sound → bubble slides up-and-in (180ms) → single tick at +0.2s → double tick at +0.9s (or `[delivered]`) → read-color ticks on the read event. Timestamps on bubbles follow the fake clock, which advances realistically.

**Incoming sequence:** header shows typing → indicator ends → 0.2s → bubble pops in (200ms scale+fade) + receive sound + auto-scroll (250ms ease). Group incoming bubbles show sender name in a stable per-person color (hash of name) + mini avatar.

**Auto-scroll** behaves like a real chat: pinned to bottom during performance.

---

## SECTION 7 — PERFORMANCE MODE (the recording path)

Recording is done with **the phone's native screen recorder** — the app's job is to give it a perfect, uninterrupted stage:

1. Tap **Perform ▶** → app requests **fullscreen immersive** (hides browser UI and Android system bars) and acquires a **Wake Lock** (screen never sleeps mid-take).
2. A 3-2-1 countdown plays (this tap is also the user gesture that unlocks/resumes the AudioContext — no sound may attempt to play before it).
3. The performance runs with ALL controls hidden. Ignore all touches during playback (accidental taps must not scroll, select text, zoom, or trigger context menus — disable them on the stage).
4. On finish: freeze on the final frame for 3s, then show a tiny translucent "Take complete — ↻ Restart | ✕ Exit" bar. **Exit anytime: triple-tap** anywhere (documented on the countdown screen).
5. **Fit modes (Settings):** `Fill` (stage fills the whole device screen — natural look) and `Frame 9:16` (exact 9:16 letterboxed with near-black bars — recommended for Shorts, zero cropping in the editor). Render the stage at a fixed logical resolution (1080×1920 design grid) scaled to fit, so text size is consistent across devices.
6. The stage renders its **own fake status bar** (clock, battery, network, signal) from Settings/script directives, so recordings look clean and consistent take-to-take.

The `README.md` you write must include the user's exact recording workflow: enable Do Not Disturb → start Android screen recorder with **"Media sounds" (internal audio)** → tap Perform → record → stop → trim off the countdown in any editor.

---

## SECTION 8 — SOUND ENGINE (Web Audio, 100% synthesized)

Build a tiny synth module. No audio files for UI sounds. Recipes (tune by ear for "soft, modern, pleasant" — must not replicate any real app's tone):

- **send:** short sine blip ~880→440Hz over 90ms, gentle attack, soft click layer.
- **receive:** two-note triangle-wave "pop" (~660Hz then ~880Hz, 120ms total, fast decay) — friendly, marimba-ish.
- **key-tick:** 8ms band-passed noise burst (~2–3kHz), alternating between two subtle pitches so typing doesn't sound machine-gun flat.
- **error/invalid:** low soft buzz 150ms (Studio only, never on Stage).

Master volume + per-sound toggles from Settings. All playback routed through one AudioContext created/resumed only after the countdown tap (Chrome autoplay policy). Voice-note audio (Phase 2) routes through the same context so internal-audio screen recording captures everything.

---

## SECTION 9 — THEMES & VISUAL IDENTITY

Two themes, switchable in Settings. Define each as a token set (CSS variables): 4–6 named colors, type scale, bubble radii. Spend the visual boldness in exactly one signature element per theme and keep everything else quiet and disciplined.

**Theme 1 — "Morpankh" (DEFAULT).** The channel's own brand skin. Deep peacock-teal header and outgoing bubbles, warm off-white chat surface, **gold/amber read-ticks** (signature element), subtle original morpankh-motif wallpaper pattern (light, low-contrast, drawn by you as SVG). Elegant, warm, devotional-modern — distinctive enough to be recognizable in a thumbnail.

**Theme 2 — "Classic Green."** A *generic* familiar-messenger look: green-family header/bubbles, cream surface, blue read-ticks — but with hex values that are deliberately your own (not copied from any real app), no real logos or wordmarks anywhere, and the configurable app name in the header.

Both themes: convincing chat header (avatar, name, presence line, original call/menu SVG icons — decorative, non-functional on stage), realistic bubble metrics, tails, timestamps, day chips. UI copy in Studio: plain, sentence case, verbs that say what happens ("Validate script", "Perform"). Font size on the stage must be large enough to read at Shorts scale — expose a stage text-size setting (Normal / Large; default Large).

---

## SECTION 10 — ROBUSTNESS RULES

1. Validation before performance, always. Invalid script = blocked with line-numbered errors.
2. Autosave everything on change; survive reloads.
3. Export/Import full-app JSON must round-trip perfectly (test T13).
4. Any missing/corrupt media → warn and degrade gracefully; never throw to a white screen. Global error handler shows a friendly recovery notice.
5. No memory leaks across repeated takes: restarting a performance 10 times must not degrade FPS (tear down timelines/audio nodes properly).
6. localStorage quota guard: warn when export size grows large; media lives in IndexedDB.
7. Seeded jitter → identical takes for identical scripts (retakes match).

---

## SECTION 11 — WORKING RULES FOR YOU, THE AGENT (Claude Code)

- Prefer defaults over questions; log every choice in `ASSUMPTIONS.md`.
- Robustness and Phase gating beat feature count. If specs conflict, protect the core performance loop and note the conflict.
- **Automate everything testable without a screen.** Write a test suite covering the ChatScript parser, the validator (correct line-numbered errors), and the timeline compiler (event order + timing math). Ship it two ways: `node tests.js` (if Node.js is on this machine — if not, guide the owner through installing Node LTS from nodejs.org, or skip) AND `tests.html`, a zero-setup browser page that runs the same tests and shows green/red results the owner can see. Run tests after every change; they must pass before you present anything.
- **The owner is the device tester.** Visual and device behavior is verified on their Android phone. After each build milestone, offer to start a local static server (`python -m http.server 8000` or `npx serve`) and tell the owner the exact `http://<computer-ip>:8000` address to open in phone Chrome on the same Wi-Fi. When the owner reports "T## failing" (optionally with a screenshot saved into the project folder), read the screenshot, fix that issue surgically, and do not refactor unrelated code.
- Maintain a `PROGRESS.md`: after every working milestone, update what is done, what is next, and any open bugs. Future sessions rely on it.
- No placeholder UI for unbuilt features.
- Keep `README.md` current whenever behavior changes.

---

## SECTION 12 — PHASES (build strictly in this order)

**PHASE 1 — the shippable core (build this fully first, nothing else):**
Studio (Cast, 1:1 Chats, Scripts editor + Validate + Preview, Settings) · ChatScript parser/validator for: messages, `[pause]`, `[typing]`, `[notype]`, `[seen]`, `[delivered]`, `[status]`, `[date]`, header directives · full Stage playback with keyboard/send/ticks/typing/sounds · both themes · Performance Mode (fullscreen, wake lock, countdown, fit modes) · persistence + export/import · PWA offline.

**PHASE 2 — depth:** groups (+ sender colors, `[system]`), `[voicenote]` with real audio playback, `[image]`, `[deleted]`, optional cinematic opening (`@open list`: start on a chats-list screen with an unread badge, auto-tap into the chat).

**PHASE 3 — EXPERIMENTAL, optional, must not destabilize 1–2:** in-app video export — re-render the compiled timeline to an offscreen 1080×1920 canvas at 30fps, mix synthesized sounds + voice notes via `MediaStreamAudioDestinationNode`, record with `canvas.captureStream()` + `MediaRecorder` (webm/vp9+opus), progress bar, download. Label it "Experimental" in the UI. If it proves flaky on mobile, ship it desktop-only and say so.

---

## SECTION 13 — ACCEPTANCE TESTS (definition of done for Phase 1)

T1. Script with a typo directive `[pasue 2]` → Validate fails, correct line number, human-readable message.
T2. Unknown speaker name → Validate fails with line number.
T3. Sample A plays end-to-end: correct order, no console errors.
T4. `[pause 2.5]` at speed 1.0 measures 2.5s ± 0.1s between surrounding events.
T5. Tick lifecycle: single ~0.2s after send, double ~0.9s, read-color on read event — visually verified.
T6. Seen-zone: `[seen]` flips ticks with no reply following.
T7. Auto-read: pending outgoing ticks flip the moment the other party's typing starts.
T8. Devanagari + emoji render correctly in bubbles, input field, and typing animation.
T9. A 300-character message wraps correctly; auto-scroll keeps the newest bubble in view.
T10. Performance Mode: fullscreen hides browser/system UI; wake lock active; stray taps during playback do nothing.
T11. No audio before the countdown tap; all sounds after it; mute toggle works.
T12. Reload mid-editing → all data intact.
T13. Export → wipe app → Import → identical state.
T14. A 100-message script plays with no visible jank (spot-check with performance tooling).
T15. Ten consecutive restarts of the same take → no FPS degradation, no duplicated audio.
T16. With hosting + PWA install: airplane mode, relaunch from home screen → app fully works.
T17. DevTools network tab shows **zero** requests during normal use after load.

---

## SECTION 14 — DELIVERABLES

1. The static app folder (files listed in Section 2.2).
2. `README.md` for a non-technical user, written simply, covering: (a) free hosting in ~5 steps via GitHub Pages and installing the PWA on an Android phone; (b) the full recording workflow from Section 7; (c) the complete ChatScript reference with both samples; (d) backup/restore instructions.
3. `ASSUMPTIONS.md` — every default you chose.
4. `PROGRESS.md` — running log of done / next / open bugs.
5. Your automated test results, plus the T1–T17 checklist formatted as a simple tick-box list the owner can run on their phone.

Begin with Phase 1.
