# ASSUMPTIONS.md — every default chosen while building Kanha Chat Studio

This file lists every "I'll just pick something sensible" decision made while building, per CLAUDE.md/SPEC.md Section 11. The owner confirmed on 2026-07-31 that SPEC.md's stated defaults are fine to start with, and that any additional judgment calls below should simply be logged here rather than asked about individually.

## Confirmed SPEC defaults (no change)
- App display name: **"Kanha Chat"**.
- Default "Self" character name: **"Montu"**.
- Theme 1 "Morpankh" is the default theme.
- Sample A (the 1:1 script in SPEC.md §5) is the primary test fixture for the parser/timeline test suite and for the owner's first on-phone test.

## Judgment calls made while building Phase 1

**First-run seeding.** On first launch with no saved contacts, the app auto-creates one contact named "Montu" (avatar: morpankh icon) and marks them as Self. This satisfies "default Self name Montu" without forcing the owner through a setup wizard before they can do anything.

**Media Bin deferred to Phase 2.** SPEC.md §3 mentions a Media Bin (upload audio/image) as part of the Scripts tab, but the only ChatScript directives that use it (`[voicenote]`, `[image]`) are explicitly Phase 2. Per the "no placeholder UI for unbuilt features" rule (§10, §12), Phase 1 does not show a Media Bin — it would have nothing to do yet. It will appear when Phase 2 adds those directives.

**How a script gets bound to a chat.** The data model stores `chatId` directly on each script record (§4), separate from the `@chat` line inside the script text. Phase 1 resolves this as: you pick the chat when you create the script in the Scripts tab (this sets `chatId`), and the script's own `@chat <Name>` line must name that same chat — if they disagree, Validate fails with a plain message telling you to fix one or the other. This keeps one single source of truth while still honoring `@chat` as a required, checked header line.

**`@group` in Phase 1.** Since groups were Phase 2, a script that used `@group` in Phase 1 failed validation with a friendly "not available yet" message rather than being silently ignored. (Superseded in Phase 2 — see below — `@group` now works for real.)

**Comment lines.** Only a line whose *first* character is `#` is treated as a comment (whole-line comments only, matching SPEC's wording "`#` starts a comment line"). There is no inline/trailing `#` comment support.

**Message line splitting.** `NAME: message text` splits on the *first* colon only, so message text itself may freely contain colons (e.g. times, URLs) without breaking parsing.

**Fake clock advance rate.** SPEC says bubble timestamps "follow the fake clock, which advances realistically" but doesn't give a rate. Phase 1 advances the fake clock by 1 minute per 45 seconds of real performance time. This is a pure cosmetic pacing choice and easy to retune later if it looks off on your phone.

**Seeded jitter.** The per-character typing jitter (±10% around 9 chars/sec) is seeded from a hash of the script's own text, so the same script always "takes" identically — required by §10 ("Seeded jitter → identical takes for identical scripts") and tested automatically.

**Tick lifecycle when two triggers overlap.** If a forced event ([delivered]/[seen]/auto-read) and the default +0.9s double-tick both target the same message, both get "scheduled" in the timeline, but the Stage only ever moves a tick forward through single → double → read, never backward. So if a message is read before its default double-tick time arrives, the late default event is silently a no-op. This avoids needing complex cancellation bookkeeping while always ending in the visually correct state.

**Speed multiplier scope.** A script's own `@speed` line overrides the Settings global speed multiplier for that script only; if absent, the global Settings speed is used.

**Node.js.** Not installed on the owner's computer at Phase 1 start; installed mid-session on 2026-07-31 after a step-by-step walkthrough. `node tests.js` now runs for real alongside `tests.html` (zero-setup, runs in any browser) as a second way to see the same results.

## Judgment calls made while building Phase 2

**Group size.** No maximum enforced (owner confirmed 2026-08-01) — a group can have as many members as there are other cast members. A minimum of 2 *other* members is required to create a group (fewer than that, it's really just a 1:1 chat — use "One-to-one" instead).

**Group avatar picker.** Reuses the exact same three options as a Cast member's avatar (morpankh icon / emoji / uploaded photo), just with a different default emoji preset list (👥🎉🏠🎓💬⭐ instead of Cast's expression emoji) since a group's avatar represents the group as a whole, not a person.

**Non-text "typing" duration.** `[voicenote]`, `[image]`, and `[deleted]` beats don't have message text to measure a typing duration from (the normal formula is `chars × 0.055s`). These default to a fixed 1.2 seconds of typing indicator when incoming (still overridable with `[typing]`/`[notype]` like any other beat), and a fixed 0.6-second "compose" pause instead of letter-by-letter keyboard animation when sent by Self (since there's nothing to visibly type for a voice note, photo, or a deleted-message placeholder).

**`[deleted]` semantics.** Per SPEC's wording ("italic bubble from that sender"), this creates a *new* bubble that appears as an already-deleted placeholder — it does not retroactively edit an earlier real message. It goes through the exact same send/receive/tick mechanics as a normal message (so an outgoing "deleted" bubble still gets ticks, for consistency), since SPEC doesn't say otherwise.

**Media Bin scope.** One single, app-wide bin (matching the data model in SPEC §4 — a flat `filename → blob` store), not a separate bin per script. Upload it once from any script's editor, reference it by filename from any script. Filenames must be unique; uploading a file with a name that already exists asks to confirm replacing it.

**Media validation is synchronous by design.** Checking a script for a missing `[voicenote]`/`[image]` file needs to know what's in the (async) IndexedDB Media Bin, but the parser itself stays a plain synchronous function (easier to test, matches how it already worked in Phase 1). The Scripts tab fetches the current list of filenames first, then calls the parser with that list — so `Parser.validate()` always needs a `mediaFilenames` list in its context to know what exists; passing none is treated the same as an empty Media Bin.

**Real audio, shared context.** Voice notes decode and play through the exact same Web Audio context as every synthesized sound (send/receive/key-tick), per SPEC §8 — not a separate `<audio>` element — so a phone's "internal audio" screen recording captures them identically to everything else, and the master volume/mute controls apply to them too.

**Export format version bump.** Backups now include media as base64 (`_version: 2` in the exported JSON) since Phase 2 added the Media Bin. Old Phase-1 backups (no `media` field) still import fine — any backup missing a `media` array is treated as having no media to restore.

**Voice note playback speed.** Matched to the take's overall speed (script `@speed` × Preview/Perform speed) using the Web Audio node's native `playbackRate`, per the owner's 2026-08-02 request. This is a simple rate change, not true time-stretching, so pitch shifts slightly at anything other than 1× — the same tradeoff you'd get manually scrubbing a voice note's speed in a real messenger app. True pitch-preserving stretch would need much more processing and is out of scope unless it turns out to matter in practice.

**`@open list` opening screen contents.** Shows every chat the owner has configured (not just a curated subset) so it looks like a real, lived-in chats list rather than an obviously fake one-item screen. Non-target chats show a generic "Tap to open" subtitle (there's no real conversation history to preview for a chat this particular script isn't about); the target chat shows "New message" with an unread badge, matching a real cold-open. Timing (≈1.6s look at the list → ≈0.2s tap highlight → 0.3s fade) is a first-pass pacing choice, easy to retune if it feels rushed or slow on the phone. It replays identically on every restart of the same take, matching the "identical retakes" rule.

**What's excluded from git (`.gitignore`).** Only `.claude/` (Claude Code's own local permission-settings file for this project — not part of the app, and not something to publish) plus generic OS junk files (`.DS_Store`, `Thumbs.db`). Every actual app file, plus `CLAUDE.md`/`SPEC.md`/`PROGRESS.md`/`ASSUMPTIONS.md`/`README.md`, is committed and intended to be public in the GitHub repo — none of it contains the owner's personal chats/scripts/media, since those only ever live in the browser's local storage on whatever device runs the app. The one exception is the episode script in `episodes/`, which the owner agreed on 2026-12-30 can be public.

## Judgment calls made in the storage-durability / production-tools / register round (2026-08-02)

**Auto-backup-to-folder writes one fixed filename.** Every auto-backup overwrites `kanha-chat-autobackup.json` in the chosen folder rather than accumulating dated files forever — the point is a safety net for the *current* state, not a version history. A manual "Backup now" still produces a fresh dated file each time, so intentional dated snapshots are still available.

**Auto-backup debounce (4 seconds).** `KC.persist()` schedules the folder write 4 seconds after the *last* change rather than on every single save, since persist() fires very often (e.g. every settings tweak) and writing to disk that often would be wasteful. First-pass number, easy to retune.

**Backup-folder permission re-prompting.** The File System Access API only remembers folder permission for a while, not forever — re-requesting it (`requestPermission`) requires a fresh user click, so it can't happen silently in the background. Settings shows a "Re-allow folder access" button when this happens rather than failing silently.

**Disciplined-voice default seeding.** If a contact named "Kanha" (case-insensitive) exists and no disciplined voice has ever been explicitly chosen, it's auto-selected once — mirroring how "Self" defaults to "Montu." Explicitly choosing "None" afterward sticks (stored as `''`, distinct from the never-configured `null` default), so it won't keep re-selecting Kanha against the owner's wishes.

**Register Lint thresholds.** ALL-CAPS = any run of 2+ uppercase Latin letters (so single letters/initials don't false-positive). "More than one emoji" and "disallowed emoji" are checked independently — a single disallowed emoji still warns even though "more than one" wouldn't trigger. Sentence/length limits (2 sentences, 120 characters) and repeated-punctuation detection (`!!`, `??`, `...`) are first-pass numbers matching the owner's exact spec — easy to retune if they prove too strict/loose in practice. These are advisory only and can never fail Validate.

**Cue sheet simplification.** `[delivered]` isn't shown as its own distinct cue-sheet line, because a forced early double-tick and a natural one are visually and structurally identical in the compiled timeline (both are just a `tick` event reaching `double` state) — there's nothing left to distinguish them by the time the timeline is compiled. `[seen]` and auto-read both surface as a single `[seen]` cue line (deduplicated so simultaneous reads across multiple messages produce one line, not several), since from an editing standpoint "the ticks turned blue here" is the useful fact, not which rule caused it.

**Safe-zone overlay zone sizes.** Top title ~10% height, bottom caption/action bar ~18% height, right-side button column ~14% width, vertically centered with margin — reasonable approximations of common Shorts/Reels safe areas, not pulled from an official spec (platforms don't publish exact pixel guides, and they shift over time). Meant as a rough framing check, not a pixel-perfect guarantee — worth eyeballing against a real Shorts/Reels video before trusting it fully.

**Countdown screen is no longer fully opaque.** Changed from solid black to `rgba(0,0,0,0.6)` so the real stage (and the safe-zone overlay, when on) is dimly visible behind the 3-2-1 countdown — necessary for the safe-zone-during-countdown request to mean anything; without it, the overlay would render behind an opaque screen and never be seen. This also means the actual chat framing is now visible (dimmed) during every countdown, not just when the overlay is on — a minor, low-risk side effect of the same fix.

## Judgment calls made while moving to GitHub Pages (2026-12-30)

**Published by a GitHub workflow, not straight from the main folder.** Pages could serve the project folder as it is, but then the service worker's cache name would never change and phones would keep the first version they ever loaded. The workflow runs `build.js`, which stamps a new cache name each time.

**A failed test blocks publishing.** The phone keeps the last good version instead of getting a broken one.

**PNG icons are stored in the project, not made during the build.** They were rendered once from `icons/icon.svg` with headless Chrome, which keeps the build free of extra tools. If the mark ever changes, all three need rendering again. The maskable one has the mark at 85% on a full square so Android's circle crop can't clip it.
