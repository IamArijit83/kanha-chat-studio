# CLAUDE.md — Chat Fiction Studio (Kanha Chat)

## What this project is
A single-user, offline, mobile-first web app that "performs" scripted chat conversations on screen — typing animation, send taps, ticks, presence, synthesized sounds — so the owner can screen-record them for YouTube chat-fiction videos. Nothing is ever really sent; it is a puppet theater shaped like a chat app. The full specification is **SPEC.md** — read it before any work. SPEC.md is the source of truth; this file is the standing rules.

## Who you're working with
The owner is a creator, not a programmer. Explain in simple words, avoid jargon walls, and never assume they can debug code themselves. Whenever they must act (testing, hosting, installing something), give exact click-by-click steps.

## Build-breaking rules (never violate)
- Static folder, zero build step, zero runtime network requests. Works fully offline once loaded.
- NEVER render "WhatsApp" or any real messenger's name/logo anywhere. In-app name is configurable; default "Kanha Chat".
- NEVER copy, sample, or imitate any real app's sounds. All sounds are synthesized in Web Audio from scratch.
- No copied assets of any kind: UI icons are original inline SVG; the wallpaper is an original pattern.
- Phases are strictly gated (SPEC.md §12). No placeholder UI for unbuilt features.
- Timing precision is a product feature: `[pause]` and typing beats must be exact — the comedy depends on it.

## Testing protocol
- Maintain the automated test suite (`node tests.js` + `tests.html`) for the parser, validator, and timeline compiler. Run it after every change.
- The owner tests visuals on an Android phone (Chrome), reached via a local server on shared Wi-Fi, using the T1–T17 checklist in SPEC.md §13. They report failures by number, sometimes with screenshots saved into this folder — read those screenshots.
- A phase is done only when automated tests pass AND the owner confirms the phone checklist.

## Working style
- Before building anything big, present a short plan in simple non-technical words and wait for the owner's OK.
- Make small, focused changes. After each change, tell the owner exactly what to re-test.
- Keep `PROGRESS.md` updated after every milestone (done / next / open bugs). Each new session: read CLAUDE.md, SPEC.md, and PROGRESS.md before doing anything.
- If the conversation context gets long, proactively suggest `/compact`.
- If git is initialized, commit after each working milestone with a clear message.
