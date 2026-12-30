# PROGRESS.md — Kanha Chat Studio

> **Sibling app (2026-09-20): `Desktop\kanha-scene-studio`.** The owner asked for a second,
> separate app for *illustrated conversation reels* — a picture with people on each side and
> their words appearing one by one — built as its own folder, data store and hosting link.
> Nothing in this project depends on it and nothing there depends on this one. Open Claude
> Code in that folder for scene-app work; it has its own CLAUDE.md, SPEC.md and PROGRESS.md.


## Done (Phase 1 build complete, awaiting phone testing)
- **Data layer** (`js/storage.js`): saves Cast/Chats/Scripts/Settings automatically, recovers gracefully from corrupted saved data, seeds a default "Montu" Self contact on first run, Export/Import round-trip.
- **Original icon set** (`js/icons.js`) and app icon (`icons/icon.svg`) — all inline SVG, nothing copied.
- **ChatScript parser + validator** (`js/parser.js`): `@chat`, `@self`, `@time`, `@battery`, `@speed` header lines; `NAME: text`, `[pause]`, `[typing]`, `[notype]`, `[seen]`, `[delivered]`, `[status]`, `[date]` body lines. Line-numbered, plain-language errors for typos, unknown speakers/chats, and not-yet-built Phase 2 directives.
- **Timeline compiler** (`js/timeline.js`): validated script → exact timed event list, seeded jitter for identical retakes, auto-read rule, tick lifecycle.
- **Automated test suite**: `node tests.js` → **13/13 passing** (verified for real on 2026-07-31 after installing Node.js; 2 more added same day for the tick-timing bugfix below). `tests.html` gives the same results with zero setup in any browser.
- **Cast tab** (`js/cast.js`): add/edit/delete, avatar = morpankh icon / emoji / uploaded photo (auto-resized).
- **Chats tab** (`js/chats.js`): Self picker, one-to-one chat creation, wallpaper choice (pattern/plain/solid colors).
- **Scripts tab** (`js/scripts.js`): list, editor, Validate (line-numbered results), Preview (contained, 0.5×–2× speed), Perform trigger.
- **Stage playback engine** (`js/stage.js`) + **synthesized sounds** (`js/sound.js`, pure Web Audio, nothing sampled): keyboard typing with key-pulses, send ripple, bubble-in animation, tick lifecycle (single→double→read), typing indicator, both themes (Morpankh default, Classic Green).
- **Performance Mode** (`js/performance.js`): fullscreen + wake lock, 3-2-1 countdown, touch/scroll/zoom/context-menu blocked during playback, Fill/Frame 9:16 fit modes, take-complete bar, triple-tap exit.
- **Settings tab** (`js/settings.js`): app name, theme, speed, volume + per-sound toggles, fake clock/battery/network, fit mode, tick accent color, stage text size, Export/Import, double-confirmed Reset.
- **PWA** (`manifest.json`, `sw.js`): installable, caches all app files for offline use.
- **Docs**: `README.md` (hosting, installing, recording workflow, full ChatScript reference, backup/restore), `ASSUMPTIONS.md` (every default logged).

## First phone-test round (2026-07-31) — 3 issues found and fixed

The owner tested Preview and full Perform ▶ mode on their Android phone. Three things came back:

1. **Fixed — layout bug:** In Performance Mode, the composer (input bar) floated mid-screen with an empty theme-colored gap below it, and in Frame 9:16 mode the letterbox bars weren't reliably near-black. Root cause: the on-screen keyboard was hidden with `transform: translateY(100%)`, which moves an element visually but does **not** remove its reserved space from the page layout — so the hidden keyboard was still pushing everything above it up, leaving a colored gap where it used to be. Fixed by switching the keyboard's show/hide to a `max-height` collapse (`js`/CSS: `styles.css`), so it truly takes zero space when hidden. Also removed a redundant nested "stage" wrapper in `js/performance.js` that could make the fullscreen frame's letterboxing fragile — there's now exactly one element responsible for the stage frame and its black background.
2. **Fixed — state bug:** After a take finished, the header could stay stuck on "typing…" instead of reverting to online/last-seen. `js/stage.js` didn't do anything when a typing indicator ended. Now the Stage remembers the last real presence state (defaulting to "online", updated by any `[status]` line) and restores it the moment typing ends.
3. **Verified, not a bug — design lock confirmed:** Gold double-tick-for-read in Morpankh and blue in Classic Green were already correct and untouched. Added two new automated tests (`tests-core.js`) that pin down the exact tick-lifecycle timing math (single ~0.2s after send, double ~0.9s after send, both scaling correctly with the speed multiplier) so this can't silently regress later. Full suite: **13/13 passing**.

## Second phone-test round (2026-07-31) — T14/T17 passed, one more bug found and fixed

Ran the stress tests (T14, T15) and the network-purity check (T17):

- **T14 passed** — a 100-message script played smoothly with no stutter.
- **T17 passed** — DevTools Network tab confirmed zero external requests once loaded.
- **T15 — bug found and fixed:** restarting a take that had already finished left every message's ticks stuck single and colorless for the rest of that chat. Root cause: `Stage.play()` reset its internal tick-tracking but never cleared the old chat bubbles from the page — so a restart appended a *second* set of bubbles with the same message IDs on top of the old ones, and every tick update was landing on the invisible, leftover first copy instead of the one on screen. Fixed in `js/stage.js`: every `play()` call now fully wipes the chat body and resets tick/presence/keyboard state first, so every take (first or repeated) starts from an identical clean slate — matching the "identical retakes" requirement, not just the tick display.

Two polish items also done:
- Added an inline SVG data-URI favicon (the morpankh mark) to `index.html`, so Chrome no longer makes an automatic `/favicon.ico` request.
- Audited for stray debug logging: there are no `console.log` calls anywhere in the app. Only two `console.warn`/`console.error` calls exist (`js/storage.js` for corrupted saved-data recovery, `js/app.js` for the global error handler) — both fire only when something has actually gone wrong, and both are already mirrored by a user-facing toast message, so they're silent during normal use. Left in place since they help diagnose a real bug report (like this session's); can remove on request.

## Third phone-test round (2026-08-01) — the previous T15 fix was incomplete

The owner re-tested restart/replay and found the same family of bug still happening: after a take ended and a new run started, the *previous* run's bubbles (e.g. messages 48–50 at 9:06 PM from a 100-message test) stayed on screen with the new run's messages (1–3 at 9:04 PM) appended below them — timestamps visibly going backwards — and outgoing ticks in the new run froze at grey/single because auto-read never fired.

The first T15 fix (clearing `body.innerHTML` and tick state in `play()`) was correct as far as it went, but incomplete — it didn't reset everything a fresh run needs. Fixed in `js/stage.js`, `play()` now also:
- Resets the visible status-bar clock/battery **immediately** to the script's `@time`/`@battery` (previously this only updated whenever the timeline's `init` event happened to be replayed, one animation frame later — leaving a one-frame window where stale numbers could show, or worse, that frame's paint could be what the owner was actually screenshotting/recording).
- Resets scroll position to the top of the chat body.
- Cancels any pending UI timers left over from the previous run (the presence-text fade timeout, key-pulse/send-ripple cleanup timeouts) so a late-firing timeout from run 1 can never touch run 2's DOM.

Also added a regression guard at the data layer: a new automated test compiles the same script twice in a row (simulating consecutive runs) and asserts the second run has exactly one run's worth of messages (not doubled), the clock resets correctly to `@time`, tick events actually fire, and both runs produce the same deterministic message IDs — so this class of bug can't silently reappear. Suite is now **13/13 passing**.

**Extended definition of T15** (per owner's request): 10 consecutive restarts must show **zero** leftover bubbles from any previous run, **zero** backwards/out-of-order timestamps, and the tick lifecycle (single ~0.2s → double ~0.9s → gold/blue on read) must behave identically on run 2, run 3, ... run 10 — not just run 1.

**Important — please clear cache again before re-testing.** The app caches its files for offline use, so your phone may still be running the pre-fix version from the last cache-clear. Same steps as before: Chrome menu → Settings → Privacy and security → Clear browsing data → time range "Last hour" → check only "Cached images and files" → Clear data → reopen the app fresh.

## Phase 2 build (2026-08-02) — groups, voice notes, images, deleted/system messages

Built all six planned stages in order:

1. **Groups in the Chats tab** (`js/chats.js`): chat creation now has a "One-to-one" / "Group" type picker. Groups pick 2+ other cast members (Self is always an implicit member), need a name, and get their own avatar (morpankh icon / emoji / photo — same picker pattern as Cast, reused via `KC.Cast.resizeImage`/`KC.Cast.PRESET_EMOJI`).
2. **`@group` scripting** (`js/parser.js`): `@group <Name>` now actually resolves against group chats instead of always failing. Added a check that a script can't use both `@chat` and `@group`. **Sender colors + mini avatars** (`js/stage.js`): each group member's name gets a stable color (hashed from their name) and a small avatar next to their incoming bubbles. **`[system]`** messages render as centered gray chips, same visual family as `[date]`.
3. **Media Bin** (`js/storage.js` + `js/scripts.js`): a real IndexedDB-backed store for uploaded audio/image files, with an upload/list/delete panel in the Scripts editor. Export/Import now includes media (as base64) so backups stay complete, with a size warning if the backup gets large.
4–6. **`[voicenote]`, `[image]`, `[deleted]`**: parser validates the named speaker and (for voicenote/image) that the filename actually exists in the Media Bin, failing Validate with a line number if not. All three share the same send/receive/typing/tick mechanics as regular messages (refactored into one `emitTurn` function in `js/timeline.js` so this logic isn't duplicated four times). Voice notes show a play button + waveform + duration and genuinely decode and play the uploaded audio through the same shared Web Audio context (so screen recording captures it); images show the uploaded picture with an optional caption; deleted messages show the italic "This message was deleted" bubble.

Also closed a gap the new voice-note feature could have reopened: any playing voice-note audio now gets stopped whenever a take restarts or the Stage is torn down (`KC.Sound.stopAllMedia()`), consistent with the T15 restart-cleanup fix from Phase 1.

Automated suite: **18/18 passing**, including new tests for group scripts (SPEC's Sample B), `[system]`, missing-media validation, and voicenote/image/deleted compiling correctly.

## Phase 2 phone-test round (2026-08-02) — voice note polish + validator UX

Voice notes and images tested fine, but two polish issues came back, plus a validator improvement request:

1. **Fixed — voice note playback speed.** The audio always played at normal speed regardless of the script's own `@speed`, the global Settings speed, or the Preview speed slider — so a voice note could feel out of sync with a sped-up or slowed-down take. `js/sound.js`'s `playBuffer` now accepts a playback rate; `js/stage.js` computes it as the compiled script speed × the current Preview/Perform rate and applies it to the audio, and the displayed duration label reflects the same adjusted length. (Tradeoff worth knowing: this is a simple rate change, so pitch shifts slightly at non-1× speeds too — same tradeoff real voice-note scrubbing has. True pitch-preserving time-stretch is out of scope.)
2. **Fixed — static waveform.** The waveform bars were purely decorative and never moved. They now sweep from unplayed to "played" (dimmer to full opacity) in step with actual playback progress, timed against the same speed-adjusted duration from fix #1, so the animation always finishes exactly when the audio does — on first auto-play and on manual replay taps.
3. **Validator UX improvement:** `@chat`/`@group` naming something that exists but is the wrong type now says so directly instead of just "not found" — e.g. `@chat Sharma Parivaar` (a group) now says `"Sharma Parivaar" is a group — use @group instead of @chat.` And when a name doesn't match anything at all, the error now lists every chat/group name that *does* exist, so there's no need to alt-tab to the Chats tab just to check spelling.

Also cleaned up a small leak risk while fixing the waveform animation: any voice-note's progress animation now stops itself whenever a take restarts or the Stage tears down (same cleanup pass as the tick-timer fixes from Phase 1's T15 work), so a lingering animation loop can never bleed into a new run.

Automated suite: **21/21 passing** — 3 new parser tests for the wrong-type/unknown-name validator messages.

## Phase 2 voice-note polish round 2 (2026-08-02)

Everything above tested fine, but two more voice-note requests came back:

1. **Fixed — the next beat now waits for the voice note to actually finish (+1s).** Previously the timeline advanced to the next line using the same generic "how long would this take to type" logic as a text message, completely decoupled from how long the real uploaded clip actually is — so a reply could start playing before (or right as) the voice note finished. Now: when you upload audio to the Media Bin, its real duration gets decoded and stored once (`js/storage.js`), and `js/timeline.js` holds the timeline at a `[voicenote]` beat for that clip's actual (speed-adjusted) length plus a 1-second buffer before letting anything else happen — for both an outgoing and an incoming voice note. If a duration can't be determined for some reason, it falls back to the old generic pacing rather than blocking forever.
2. **Fixed — the play button now animates and shows real play/pause state.** It previously just sat there as a static play icon with no feedback. It now: gives a quick tap animation on press (same visual language as the message send button), swaps to a pause icon while the clip is playing, and genuinely pauses/resumes from where you left off (not just replay-from-start) — tapping again picks up exactly where it stopped, waveform included. While fixing this, found and fixed a small pre-existing bug: the icon inside the button was never actually sized down as intended (a CSS mismatch meant it rendered oversized, filling the whole button) — it's now the intended smaller centered icon.

Automated suite: **22/22 passing** — added a test confirming a known voice-note duration produces a noticeably longer, correctly-sized gap before the next beat than the generic fallback does.

**Confirmed working on-device 2026-08-02** — voice-note timing (waits for the real clip + 1s) and the play/pause button (animation, icon swap, true pause/resume) all tested "perfectly."

## Phase 2 status: core build confirmed done

All six planned Phase 2 stages (groups, `@group` scripting + sender colors + `[system]`, Media Bin, `[voicenote]`, `[image]`, `[deleted]`) are built, tested with 22/22 automated tests passing, and confirmed working on the owner's phone across three rounds of real-device testing and fixes.

## Cinematic opening — `@open list` (2026-08-02)

The owner said yes to building the last optional Phase 2 item. `@open list` at the top of a script now:

- Parses as a new header setting (`js/parser.js`) — only `list` is a recognized value for now, anything else fails Validate with a clear message.
- Shows a fake "all chats" list screen first (`js/stage.js`'s new `showOpeningList`): every chat the owner has configured, each with its avatar and name, and the *target* chat (the one this script is bound to) shown bold with an unread badge and "New message" preview. After a beat, that row highlights like a tap, the whole screen fades out, and the real performance begins underneath exactly as it would without `@open list`.
- Works identically in **Preview** and **Perform ▶**, and replays on every restart (not just the first run), consistent with "identical retakes."

No new UI needed in the Chats/Scripts tabs for this — it's purely a script header line, matching how `@time`/`@battery`/`@speed` already work.

Automated suite: **23/23 passing** — added a test for `@open list` parsing (valid) and rejecting unrecognized `@open` values.

**Phase 2 is fully complete and confirmed on-device (2026-08-02).** Tested with a real multi-feature script ("Goa Plan 2026"): `@open list` opening screen showed all real configured chats with the correct unread badge and tapped through cleanly; the group performance showed `[system]` chips, the `[date]` chip, sender colors + mini avatars, correct auto-read tick behavior, `[typing]`, `[seen]`, `[status]`, `[delivered]`, and `[deleted]` all working — in both Preview and Perform ▶. Owner confirmed "all worked good."

Every item from SPEC's Phase 2 list is now built, automated-tested (23/23), and on-phone confirmed.

## Phase 3 — deferred by owner's choice (2026-08-02)

Discussed Phase 3 (the only remaining item in SPEC — experimental in-app video export via offscreen canvas + `MediaRecorder`, letting the app produce a downloadable video instead of relying on the phone's screen recorder). Owner's phone screen recorder already works well and is what this whole build has been tested against, so **Phase 3 is intentionally not being built for now**. Nothing is missing for the owner's actual workflow by skipping it — it was always an optional convenience layer, not a required capability.

**The app is content-complete against SPEC.md as of 2026-08-02** (Phases 1 and 2 fully built, tested, and on-phone confirmed; Phase 3 deferred by choice, not blocked). Revisit Phase 3 anytime the owner wants it.

## Hosting on GitHub Pages — in progress, paused (2026-08-02)

> **Done on 2026-12-30, on a different account.** See "Live on GitHub Pages" below; the steps in this section are history.

The owner asked to host the app on GitHub Pages. Current exact state, so this can be picked up in any future session without re-deriving it:

- **Local git repo: done.** `git init` run in the project folder. A `.gitignore` was added (excludes `.claude/` — Claude Code's local permission-settings folder, not part of the app — plus generic `.DS_Store`/`Thumbs.db` OS junk). All 26 project files are committed in one initial commit (`Initial commit: Kanha Chat Studio (Phases 1 and 2 complete)`, commit `78ead33` on branch `main`).
- **Remote configured: done.** `git remote add origin https://github.com/ArijitCodesGit/kanha-chat-studio.git` has been run. The empty GitHub repository itself was already created by the owner (public, as required for free GitHub Pages).
- **Push: blocked, not done.** `git push -u origin main` failed with a 403 — this computer's saved Windows Git Credential Manager login is for a *different* GitHub account (`IamArijit83`), which doesn't have permission to push to `ArijitCodesGit/kanha-chat-studio`. Nothing was force-cleared or overwritten; the owner asked to pause here rather than clear the cached credential immediately.
- **GitHub Pages itself has not been enabled yet** (Settings → Pages step from README.md §1) — that comes after the push succeeds.

**To resume:** either (a) sign into the `ArijitCodesGit` account when the browser credential prompt appears on the next `git push` attempt, or (b) first clear the stale cached credential for `github.com` in Windows Credential Manager (Control Panel → Credential Manager → Windows Credentials, or via `git credential reject`) so the next push prompts fresh, then run `git push -u origin main` again. After a successful push, the remaining step is turning on GitHub Pages in the repo's Settings (README.md §1, step 4) to get the live URL.

## Big feature round: storage durability, production tools, character register (2026-08-02)

The owner asked for three concurrent batches of work (all built and tested in the same session, none of it touches Phase 3):

### 1. Storage durability
Prompted by the owner losing data to a browser-data clear. All changes:
- **Persistent storage.** `js/app.js` calls `navigator.storage.persist()` on load and again on the PWA `appinstalled` event, asking the browser not to auto-evict this site's storage under pressure. Settings shows the live result ("Protected…" / "Not protected yet…" / "Not supported in this browser") via `navigator.storage.persisted()`.
- **Last-backup tracking.** `settings.lastBackupAt` is stamped every time a backup completes. Settings shows "Last backup: N days ago / Never." The **Scripts** tab shows a dismissible amber banner with a one-tap "Backup now" button whenever it's been more than 7 days or never.
- **Backup now + cloud instructions.** The existing dated-filename export (`kanha-chat-backup-YYYY-MM-DD.json`, already included media as base64) now also updates `lastBackupAt`, and Settings shows a one-line reminder to save the file somewhere off-device (email/Drive/Dropbox).
- **Desktop auto-backup-to-folder.** Feature-detects the File System Access API (`showDirectoryPicker`) — desktop Chrome/Edge only, silently absent on Android. Settings lets the owner pick a folder once (the handle persists in IndexedDB across sessions); afterward, every `KC.persist()` call schedules a debounced (4s) write of a fresh backup to `kanha-chat-autobackup.json` in that folder. Settings shows live status (on / needs re-permission / not supported) and a "Stop auto-backup" option.
- **First-run notice.** A one-time "Got it" dialog on first launch explains data lives only on this device + this exact web address, and that moving to a new address needs Export then Import.
- **Testability refactor.** `js/storage.js` was restructured like `parser.js`/`timeline.js` (dual Node/browser export) with the export/import logic split into pure `buildExportPayload`/`parseImportPayload` functions plus thin async wrappers that do the actual IndexedDB/localStorage work — so the data-shape logic is now unit-testable without a real browser. 4 new round-trip tests added.

### 2. Production tools
- **Duplicate script** — a copy icon on each Scripts-list row clones title ("... (copy)"), text, and chat binding as a brand-new independent script.
- **Script stats** — after a successful Validate, the editor shows predicted total runtime at the current speed and a message count, with an amber warning if runtime exceeds 60 seconds (the Shorts/Reels limit). Runtime comes directly from the same `Timeline.compile()` used for real playback, so it's exact, not estimated — 2 new tests confirm it matches a hand-computed script and scales correctly with speed.
- **Cue sheet export** — a "Copy cue sheet" button (next to the stats) copies a timestamped, human-readable line list (`0:12.4  [seen]`, `0:19.0  KANHA msg 1`, etc.) to the clipboard for reference while editing video, falling back to a `.txt` download if clipboard access is denied. Built from the compiled timeline's notable beats (messages per-sender-numbered, `[seen]`/auto-read moments, `[date]`, `[system]`, `[status]`) — deliberately doesn't try to distinguish `[delivered]` from a natural double-tick, since that's not observably different in the timeline; noted in ASSUMPTIONS.md.
- **Safe-zone overlay** — a Settings toggle (under Recording) shows faint red-dashed guide boxes for YouTube Shorts/Instagram Reels UI (top title area, right-side button column, bottom caption bar) during **Preview** and the **Perform ▶ countdown only** — never during the actual take or in the recording. This required making the countdown screen's background semi-transparent instead of solid black (it now shows the actual stage/chat framing dimly behind the 3-2-1 numbers) so the overlay is meaningful — a supporting change beyond the literal ask, without which the overlay would've been invisible.

### 3. Character register change (Kanha)
Kanha's default voice is now clean, calm Roman-script Hinglish (proper spelling, short sentences, max one emoji — only 😌/🦚, no ALL CAPS); Devanagari is now a rare, deliberate accent (typically just an episode's closing line) rather than the default. Montu/Bumu stay chaotic Roman Hinglish. Changes:
- Sample A's Kanha lines updated in `SPEC.md` and `README.md` (and the matching `SAMPLE_A` test fixture) to `KANHA: Saans lo, Montu. 😌` then a closing Devanagari line.
- Test fixture's seeded Kanha contact `about` line updated to "Main hoon na 🦚" (note: there's no auto-seeded Kanha in the live app — only Montu is ever auto-created per SPEC — this only affects `tests-core.js`'s fixture data).
- Devanagari test coverage kept and extended: new tests confirm a Roman+Devanagari mixed chat compiles with each line's text preserved exactly, and a 200+ character Roman message survives uncut with the correct per-character typing event count. `.bubble`'s CSS `line-height` was bumped from 1.32 → 1.45 to give taller Devanagari matras more room (visual confirmation on-device still recommended, per usual — text layout isn't something a Node test can verify).
- **Register Lint** (new optional feature): Settings lets the owner name one cast member as the "disciplined voice" (auto-defaults to a contact named "Kanha" if one exists, once, without overriding an explicit later choice). On Validate, that character's message lines get non-blocking, individually-dismissible amber warnings for ALL-CAPS words, more than one emoji, any emoji other than 😌/🦚, more than 2 sentences or 120+ characters, or repeated punctuation (`!!`, `??`, `...`) — warnings never appear in `errors` and never block Validate/Preview/Perform. 7 new tests cover every rule plus the "only applies to the designated voice" and "off when unconfigured" cases.

Automated suite: **39/39 passing.**

## On-device testing — currently in progress (started 2026-08-03)

Walking through the big feature round on the owner's phone, one step at a time. So far:

1. ✅ **First-run notice** ("Where your data lives" popup) — confirmed appeared and dismissed correctly.
2. ⏳ **In progress:** checking the Settings tab for three new sections — "Storage & Backup" (persisted-storage status line, Last backup line, Backup now button, desktop-only folder chooser), "Register Lint" (Disciplined voice picker), and the new "Safe-zone overlay" toggle under Recording. **Waiting on the owner's report of what these actually look like on their phone** — this is the very next thing to pick up.

**Side incident (resolved 2026-08-03):** the app briefly stopped loading on both the laptop and the phone. Root cause was *not* a bug — the laptop had reconnected to a different Wi-Fi network overnight/between sessions, so its local IP address changed from the old `10.44.134.127` to `192.168.0.6`, and the old bookmarked address no longer pointed anywhere. Fixed by re-checking the current IP and giving the owner the new address. **This will keep happening** any time the laptop switches networks — see "Running the app" below for how to always get the current, correct address. This is also the single biggest argument for finishing the GitHub Pages push (a permanent address that never changes).

Still not yet checked at all: the Scripts-tab backup reminder banner, Duplicate script, Script stats + Cue sheet export after Validate, and the actual Register Lint warnings firing on a real script.

## Script-writing prompt pack for outside AIs (2026-08-05)

The owner asked for something they can paste into any AI chatbot (Claude, ChatGPT, Gemini, Grok, …) to get back a ready-to-paste episode script. Built `SCRIPT-PROMPT.md`:

- **Part 0 — Legend:** a full at-a-glance reference of every command, split by the three line types (`@` settings / `[ ]` actions / `Name:` messages), plus a "how do I…" index. Written after the owner asked for a legend using "`@seen`" — the doc explicitly corrects that split (settings are `@` and top-of-file only; everything inside the conversation is `[bracket]`), since that's the single easiest thing to get wrong.
- **Part 1 — The prompt:** one self-contained copy-paste block explaining what the project is, what the script will do on screen, the complete ChatScript grammar, the validator's hard rules (one-word names inside brackets, no spaces in media filenames, nothing after `]`, no invented directives, no markdown), the real timing math for budgeting under 60s, the Kanha/Montu/Bumu registers, episode structure, and a fixed output format.
- **Parts 2–4:** a blank skeleton, how to phrase the follow-up episode brief (with three worked examples), and how to feed a Validate error back to the AI.

Grammar in the doc was written against `js/parser.js` directly, not from memory, so everything it teaches actually passes Validate. Timing figures come from `js/timeline.js`'s real constants. Docs-only change; suite re-run at **39/39 passing**.

## Phone independence — root cause found, moving to Netlify (2026-08-17)

The owner reported the PWA wasn't running on the phone and asked whether the laptop
is required forever. **It is, with the current setup — and the "PWA" was never really
installed.**

**Root cause:** the app has only ever been served over `http://<laptop-LAN-IP>:8000`.
A plain-HTTP LAN address is **not a secure context**, so Chrome on Android does not
expose `navigator.serviceWorker` at all. `js/app.js:159` guards with
`if ('serviceWorker' in navigator)` and the `.catch(() => {})` swallows the rest, so
this failed **silently** from day one: no offline cache, no real install — only a
home-screen bookmark that needs the laptop's server running. (T16 in the checklist was
marked confirmed; it must have been Chrome's ordinary HTTP disk cache, not the service
worker.) On top of that the laptop's IP has now changed three times
(`10.44.134.127` → `192.168.0.6` → `10.217.195.127`), and **localStorage is keyed to
the origin**, so each IP change also orphaned whatever Cast/Chats/Scripts were saved
under the previous address.

**Decision (owner's choice): Netlify Drop**, not GitHub Pages. The GitHub route stayed
blocked on the account mismatch (this PC's saved credential is `IamArijit83`, the
remote is `ArijitCodesGit/kanha-chat-studio` — a `git push --dry-run` this session
still returned `403 Permission ... denied to IamArijit83`, and no
`IamArijit83/kanha-chat-studio` repo exists either). Netlify Drop needs no account, no
git and no credentials — drag a folder, get a permanent HTTPS address. GitHub Pages
remains available later if wanted; nothing here forecloses it.

**Built to support it:**
- **`build.js`** → produces `dist/`, the exact folder to drag onto
  <https://app.netlify.com/drop>. It copies only the 18 app files (no docs, tests,
  `.git`, or episode scripts), and **fails the build** if `index.html` or `sw.js`
  reference a file that isn't in its `FILES` list — so a forgotten file is caught at
  build time instead of on the phone.
- **Automatic cache-busting.** `build.js` hashes the built files and stamps
  `CACHE_NAME` in `dist/sw.js` (e.g. `kanha-chat-55eec42ed6`). Every deploy therefore
  gets a new cache name and the old one is deleted by the existing `activate` handler.
  **This retires the "please clear your browser cache before re-testing" step** that
  was needed after every previous fix.
- `dist/` is gitignored (generated, never edited by hand).

**Standing rule at the time: after any change to app files, run `node build.js` and
re-drag `dist/` to Netlify.** (Replaced on 2026-12-30: pushing to `main` now publishes by itself.)

**Migration warning for the owner:** data lives per web address. Anything saved under
an old `http://<IP>:8000` address does **not** follow to the Netlify URL. Export a
backup from the old address first, then Import it once on the new one.

## Episode EP-S-0001 "Guddu ka Packet" (2026-08-17)

The owner pasted an outside-AI episode (ChatScript body + an `EPISODE.kcs.json` +
a compliance audit) and asked to make it work. Saved as
`episodes/EP-S-0001-guddu-ka-packet.txt`, **valid, 66.9s at 1×, 23 messages**
(18 Montu / 5 Kanha), verified against the real `js/parser.js` + `js/timeline.js`.

Three fixes were needed against the pasted script body, all resolved in favour of the
JSON + audit (which agreed with each other where the script body disagreed):
1. Beat 0 read `Guddu ka package` → `*package`, correcting a word to itself. Restored
   the JSON's `Guddu ka packet` so the self-correction joke lands.
2. Beat 3 read `MAIN JEALOUS NAHI HU`; the audit counts `JEASLOUS` as one of the two
   required Montu typos, and the thumbnail concept calls for the typo intact. Used
   `JEASLOUS`.
3. `EPISODE.kcs.json` is **not an app format** — it's the outside AI's own schema. The
   app has no importer for it; the `.txt` script is what the Studio actually consumes.

**Known gap: `overlays[0]` (the Bhagavad Gita 3.35 verse card) has no home in the app.**
There is no verse-card / full-screen-overlay feature in SPEC.md or the build. It's
marked as a `#` comment at Beat 6a and must be added in the owner's video editor, or
built as a new feature if the owner asks. Kanha's Devanagari line at Beat 6a still
plays normally as a chat bubble.

Also from this episode:
- **Runtime warning threshold raised 60s → 3 minutes** (`js/scripts.js`
  `SHORTS_LIMIT_MS`). YouTube Shorts and Instagram Reels both allow up to 3 minutes
  now, so the old 60s amber warning was firing incorrectly on a perfectly publishable
  67s episode.
- **`check-script.js`** (new): `node check-script.js <file>` validates a script and
  prints runtime/message counts without opening the app — it infers the cast and chat
  from the script's own header, so a script freshly pasted from an outside AI can be
  checked *before* any Cast/Chats setup. Exits non-zero on invalid.

**Setup the owner still has to do in the app:** Cast → add `Kanha`; Chats → new
one-to-one chat with Kanha (leave the display name blank so it auto-names to "Kanha",
matching `@chat Kanha`); Scripts → new script → paste → Validate.
Expect one harmless amber Register Lint warning on Kanha's closing line
(`Aur ab so jao. 9% battery bachi hai. 😌` reads as 3 sentences) — non-blocking, and
it's his signature sting, so leave it.

## Pure format reference for outside AIs — `SCRIPT-FORMAT.md` (2026-08-27)

The owner asked for a file that contains **only** the script format, in full detail, so it can be
handed to any AI on its own and get a correctly-formatted script back. `SCRIPT-PROMPT.md` already
existed but mixes format with writing direction (character registers, episode structure) and with
what-to-do-when-Validate-fails guidance — the owner explicitly did not want the verification side.

Built `SCRIPT-FORMAT.md`: a legend table of every command, the four line types and their shape
rules, every `@` setting and every `[ ]` action documented one by one with syntax/arguments/rules,
what the app does automatically (so an AI doesn't try to write ticks or typing indicators by hand),
the real per-line timing table for budgeting a runtime, order rules, name rules, two complete
worked example scripts (1:1 and group), and a blank template. No story, voice, or comedy guidance,
and no validate/troubleshoot section — that stays in `SCRIPT-PROMPT.md`.

Written against `js/parser.js` and `js/timeline.js` directly. Every fenced block in the file was
extracted and run through `check-script.js`: the four complete scripts all come back **VALID**
(63.5s, 11.2s, 13.5s, 3.7s) and no single-directive snippet contains a syntax error. That check
caught one real defect on the first draft — the annotated examples used inline `<-` arrows, and the
parser swallowed the arrow text into the chat name, so an AI copying that style would have produced
broken headers. Those annotations are now `#` comment lines, which is the only legal way to annotate
a script. Docs-only change; suite re-run at **39/39 passing**.

## Live on GitHub Pages, and safe from a laptop reset (2026-12-30)

The owner is factory-resetting the laptop and wants the app on the phone without it.

- **App address (permanent): https://iamarijit83.github.io/kanha-chat-studio/**
- **Project:** https://github.com/IamArijit83/kanha-chat-studio (public; `origin` points here). The
  owner chose `IamArijit83`, the account this laptop is signed in to. The empty
  `ArijitCodesGit/kanha-chat-studio` repo from August is no longer used.
- **Whole project as a ZIP:** https://github.com/IamArijit83/kanha-chat-studio/archive/refs/heads/main.zip
- **Publishing is automatic.** `.github/workflows/publish.yml` runs the tests, builds `dist/` and
  publishes it on every push to `main`. Nothing needs dragging to Netlify any more.

Fixed on the way:
1. **The app could not have been installed.** Its only icon was an SVG, and the sibling app had already
   hit "This app cannot be installed" on the owner's phone for that reason. Added PNG icons (192, 512,
   maskable 512) rendered from the existing mark.
2. **Updates could get stuck half old, half new.** GitHub Pages lets browsers reuse a file for 10
   minutes, and `sw.js` was saving those reused files into the new version. It now always fetches fresh
   ones. Reproduced with the old code, gone with the new.
3. **Wrong button name.** The first-run notice and the README said "Export all data"; the button is
   labelled "Backup now".

Checked in desktop Chrome at phone size, against the live address: it is installable, saves all its files
for offline use, imports the owner's real 3 August backup, and after a full browser restart with the
internet cut off it opens with that data and plays a performance. A fresh clone and the ZIP both pass
39/39 tests and build. **Not yet checked on the actual phone: that is T16.**

**The owner's saved data is not on GitHub.** The only backup found is
`kanha-chat-backup-2026-08-03.json` (3 characters, 3 chats, 1 script, 2 media files), in the laptop's
Downloads folder. It has to be saved to the phone or Drive before the reset, then imported once at the
new address. The laptop's own browser held nothing newer.

## Next
1. Owner: move that backup file off the laptop, install the app from the new address, import the backup,
   then re-test T16 (airplane mode, open from the home screen).
2. Set up Cast/Chat and run EP-S-0001 on the phone.
3. Get the owner's report on the Settings tab check above, fix anything that's off.
4. Then walk through: Scripts tab backup banner, Duplicate script button, Script stats/Cue sheet after Validate, Register Lint warnings on a real script, and the safe-zone overlay actually showing in Preview/countdown.
5. Otherwise, available for bug reports, polish requests, or a future Phase 3 request whenever the owner wants it.

## Open bugs
- None known. Mid on-device-testing pass of the big feature round (see above) — pick up exactly there.

## Operational notes — resuming after a restart, and running the app anytime

**To resume this work in a brand new Claude Code session** (e.g. after shutting down and restarting the PC): just open Claude Code in this same project folder (`C:\Users\thear\Desktop\kanha-chat-studio`) and start talking — per this project's own `CLAUDE.md` rules, a new session reads `CLAUDE.md`, `SPEC.md`, and this file (`PROGRESS.md`) before doing anything, so it will already know exactly what's done, what's mid-test, and what's next without you having to re-explain anything. If it ever seems unsure, just say "read PROGRESS.md and continue from where we left off."

**On a new or reset laptop:** install Claude Code and Git, sign in to GitHub as `IamArijit83`, and clone
https://github.com/IamArijit83/kanha-chat-studio. Node.js is only needed to run `node tests.js` and
`node build.js` on the laptop; GitHub runs both by itself on every push.

**To run the app on the phone:** open https://iamarijit83.github.io/kanha-chat-studio/ in Chrome once,
install it to the home screen, and it runs offline from then on, with no laptop. **After a code change, push
to `main`.** On the phone, open the app with internet on, close it, and open it again to get the new version.

**To run the app locally (only needed for quick laptop-side testing now):**
1. `python -m http.server 8000` from inside the project folder — ask "start the server"
   in any session and it'll be done for you.
2. On the laptop, use `http://localhost:8000` — that address never changes.
3. Reaching it from the phone needs the laptop's current LAN IP, which **changes
   whenever it reconnects to Wi-Fi**. Ask "what's the current address for my phone?"
   Note this address gives you **no offline mode and no real PWA install** (plain HTTP
   isn't a secure context), and each new IP is a separate data store. Use the GitHub
   Pages address for anything real.

## T1–T17 phone checklist (tick these off with the owner, one at a time)
1. [x] T1 — A script with `[pasue 2]` (typo) fails Validate with the correct line number and a plain message. — confirmed 2026-07-31
2. [x] T2 — A message from an unknown character name fails Validate with the correct line number. — confirmed 2026-07-31
3. [x] T3 — The sample script (Cast: Montu + Kanha, Chat: "Kanha") plays start to finish in the correct order, no visible glitches, no console errors. — confirmed 2026-07-31
4. [x] T4 — `[pause 2.5]` feels like a real 2.5-second beat (not obviously off). — confirmed 2026-07-31 (during initial Preview pass)
5. [x] T5 — Tick lifecycle looks right: single tick shortly after sending, double tick soon after, color change on read. — confirmed 2026-07-31, after the tick-timing bugfix round
6. [x] T6 — `[seen]` flips ticks to read-colored with nobody replying. — confirmed 2026-07-31
7. [x] T7 — Sent ticks flip to read the instant the other person's "typing…" appears. — confirmed 2026-07-31
8. [x] T8 — Hindi/Devanagari text and emoji display correctly in bubbles, the input field, and while "typing". — confirmed 2026-07-31
9. [x] T9 — A long message (300+ characters) wraps neatly; the chat auto-scrolls to keep the latest message in view. — confirmed 2026-07-31
10. [x] T10 — Perform ▶ hides the browser/system bars fully; the screen doesn't sleep mid-take; random taps during playback do nothing. — confirmed 2026-07-31, after the layout bugfix round
11. [x] T11 — No sound plays before the countdown finishes; all sounds work after; the mute/volume controls in Settings work. — confirmed 2026-07-31
12. [x] T12 — Close the browser tab mid-edit and reopen — your script/cast/chat edits are still there. — confirmed 2026-07-31
13. [x] T13 — Settings → Export, then Reset app, then Import the file back — everything is exactly as it was. — confirmed 2026-07-31
14. [x] T14 — A long script (~100 messages) plays smoothly with no stutter. — confirmed 2026-07-31
15. [x] T15 — Restart the same take 10 times in a row — no slowdown, no doubled-up sounds, no leftover bubbles from a previous run, no backwards timestamps, tick lifecycle correct on every run. — confirmed 2026-08-01, after the second (thorough) fix and a cache clear
16. [ ] T16 — Install the app to the home screen, turn on airplane mode, open it from the home screen — it fully works. — **re-opened 2026-08-17.** Was marked confirmed 2026-07-31, but that test can't have passed for the stated reason: over plain-HTTP LAN the service worker never registered, so there was no offline cache and no real install (see "Phone independence" above). **Re-test from https://iamarijit83.github.io/kanha-chat-studio/ (live since 2026-12-30).**
17. [x] T17 — DevTools Network tab shows zero requests during normal use after the initial load. — confirmed 2026-07-31 (all requests to own local server, zero external domains)

**16 of 17 confirmed. T16 re-opened 2026-08-17 — ready to re-test at the new address.**

## Decisions log
See `ASSUMPTIONS.md` for every default/judgment call made along the way.
