# Kanha Chat — Chat Fiction Studio

This app is a **puppet theater shaped like a chat app**. Nothing you do here is ever sent anywhere — there's no internet connection involved at all once the page has loaded. You write a script for a conversation, and the app "performs" it on screen: messages type themselves, ticks change, the other person "types...", sounds play — all so you can screen-record it with your phone for a video.

**On your phone:** open **https://iamarijit83.github.io/kanha-chat-studio/** in Chrome and install it (section 1).

**Everything in one file:** [download the whole project as a ZIP](https://github.com/IamArijit83/kanha-chat-studio/archive/refs/heads/main.zip) (section 2).

---

## 1. Getting it on your phone

1. On your Android phone, open this address in **Chrome**: **https://iamarijit83.github.io/kanha-chat-studio/**
2. Tap the **⋮** menu (top right of Chrome) → **Install app**. On some phones it says **Add to Home screen**: tap that, then **Install**.
3. Open **Kanha Chat** from your home screen once while you still have internet.

The whole app is now stored on your phone. It works in airplane mode, and it doesn't need the laptop at all.

**Already have characters and scripts at an older address?** Every web address keeps its own separate data. In the old one: **Settings → Backup now**, which saves a file. In the new one: **Settings → Import data** → pick that file.

## 2. Where the app lives, updates, and the ZIP

- **The address is free and permanent.** GitHub hosts it from the project at https://github.com/IamArijit83/kanha-chat-studio. It stays up as long as that project exists and stays **Public**.
- **Updates publish themselves.** When a change is pushed to the project, GitHub runs the tests, and if they all pass, the new version is online a minute or two later. To get it on the phone: open the app with internet on, close it, then open it again. Your saved work isn't touched.
- **The ZIP** ([download](https://github.com/IamArijit83/kanha-chat-studio/archive/refs/heads/main.zip)) is a full copy of the project: the app, the guides, the episode scripts and the tests. It's for safekeeping, or for carrying on work on a computer. A phone can't run the app from the ZIP; use the address in section 1 for that.
- **New or reset laptop?** Install Claude Code, sign in to GitHub as **IamArijit83**, and tell Claude: *"Clone https://github.com/IamArijit83/kanha-chat-studio and read PROGRESS.md."* Everything needed to carry on is in there.

## 3. The recording workflow (how to actually make a video)

1. In the app, open **Settings** → turn on your phone's **Do Not Disturb** first (so notifications don't pop up mid-recording).
2. Start your **Android screen recorder** (swipe down from the top twice → the screen-record tile). **Turn on "Media sounds" / "internal audio"** in the recorder's options — this is what captures the app's sounds into the video.
3. Go to **Scripts**, open the script you want to perform, tap **Perform ▶**.
4. Watch the 3-2-1 countdown, then the performance plays start to finish untouched. Don't touch the screen except to triple-tap if you need to stop early.
5. When it finishes, tap **Exit** (or triple-tap anywhere).
6. Stop your phone's screen recorder.
7. Open the recording in any video editor (e.g. CapCut) and trim off the countdown at the start.

**Fit modes** (in Settings): **Fill** makes the app use your whole screen. **Frame 9:16** adds thin black bars so the recording is an exact 9:16 rectangle — good for YouTube Shorts since nothing gets cropped later.

**Safe-zone overlay** (in Settings, under Recording): turns on faint red guide boxes showing where YouTube Shorts/Instagram Reels put their own on-screen buttons (top title, right-side like/comment/share column, bottom caption bar) — visible during **Preview** and during the **3-2-1 countdown** only, so you can check your framing before recording. It never shows up in the actual take or the final recording.

## 4. Writing a script — the ChatScript reference

Scripts are plain text. Open a script in the **Scripts** tab, and type into the big text box. Click **Validate** to check it — any mistake is reported with the exact line number and a plain-English explanation. **Preview** plays it right inside the Studio (not fullscreen, and you can slow it down/speed it up). **Perform** is the real, fullscreen, screen-recording-ready take.

### Top-of-script settings (optional except `@chat`)

| Line | What it does |
|---|---|
| `@chat Kanha` | Which one-to-one chat (from the Chats tab) this script plays in. Must match the chat's name. Use this **or** `@group`, not both. |
| `@group Sharma Parivaar` | Which group chat this script plays in, instead of `@chat`. |
| `@self Montu` | Who "you" are for this script (defaults to whoever's marked Self in the Chats tab). |
| `@time 21:04` | The fake clock shown in the phone's status bar at the start. |
| `@battery 39` | The fake battery percentage shown at the start. |
| `@speed 1.0` | Speeds up/slows down just this script (0.5 = half speed, 2 = double speed). |
| `@open list` | Optional cinematic cold-open: the performance starts on a fake "all chats" list screen (with an unread badge on this script's chat), waits a moment, then taps into the real conversation to begin. |

### The conversation itself

| Line | What it does |
|---|---|
| `NAME: some text` | A message from that character. If it's you (Self), it types itself on the keyboard and sends. Otherwise it arrives as a received message. |
| `[pause 2.5]` | Silence for exactly that many seconds. This is your comedic timing tool — use it freely. |
| `[typing Kanha 3]` | Shows "Kanha is typing…" for 3 seconds before their next message. |
| `[notype]` | The very next incoming message appears instantly, no typing indicator — good for a comedic "slam". |
| `[seen]` | Flips all your sent-but-unread messages to the read (blue/gold) ticks right now, with nobody replying — the classic "left on read" beat. |
| `[delivered]` | Forces the double-tick immediately (it would otherwise happen automatically about 0.9s after sending). |
| `[status Kanha online]` | Changes the header's presence line. Also `lastseen 21:03` or `offline`. |
| `[date Yesterday]` | A centered date divider, like real chat apps show. |
| `[system You added Kanha]` | A centered gray system message (group chats) — "You added Kanha", "Kanha left", etc. |
| `[voicenote Kanha vn_ep1.mp3]` | A voice-note bubble from that sender — upload `vn_ep1.mp3` in the script editor's **Media Bin** first. It really plays when its beat comes up. |
| `[image Montu meme1.jpg "optional caption"]` | An image bubble from that sender, using a file uploaded to the **Media Bin**. The caption in quotes is optional. |
| `[deleted Kanha]` | A "This message was deleted" italic bubble from that sender. |
| `# a note` | A comment — the app ignores the whole line. Use it to leave yourself notes in the script. |

Anything else — a typo like `[pasue 2]`, an unknown character's name, or a `[voicenote]`/`[image]` pointing at a file you haven't uploaded yet — will be caught by **Validate** with the line number and a plain explanation, before you can perform it.

### Groups

Create a group in the **Chats** tab (pick "Group" instead of "One-to-one", choose 2 or more other cast members, give it a name and an avatar). In a group script, everyone's name shows in their own consistent color with a small avatar next to their messages, and `[typing Kanha 3]` shows "Kanha is typing…" (naming who, unlike a one-to-one chat).

### The Media Bin

Open any script's editor and tap **Media Bin** to upload audio or image files. They're stored once on your device and can be reused by filename across any script — you don't need to re-upload the same file for every episode.

### After you Validate

Once a script passes Validate, you'll also see: the **predicted runtime** and **message count** for the current speed (with a warning if it's over 60 seconds — the YouTube Shorts/Instagram Reels limit), and a **Copy cue sheet** button that copies a timestamped list of every beat (e.g. `0:12.4  [seen]`, `0:19.0  KANHA msg 1`) to your clipboard — handy to paste into your video editor while cutting the footage.

### Register Lint (optional style checker)

In **Settings**, you can name one cast member as the "disciplined voice" (defaults to Kanha). After that, Validate will show gentle amber warnings — never errors, and you can dismiss them — if that character's lines contain ALL-CAPS words, more than one emoji, an emoji other than 😌/🦚, more than 2 sentences or 120+ characters, or doubled-up punctuation like `!!`/`??`/`...`. This is just a nudge to keep that character's voice consistent — it never blocks Validate or Perform.

### Full example (this is pre-loaded logic you can copy into a new script bound to a "Kanha" chat)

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

**A note on Kanha's voice:** Kanha normally speaks in clean, calm Roman-script Hinglish (proper spelling, short sentences, at most one emoji — only 😌 or 🦚, no ALL CAPS). Devanagari is a rare, deliberate accent for Kanha — usually just the closing line of an episode, like above. Montu and Bumu stay chaotic (caps, repeated letters, lots of emoji) throughout.

## 5. Backing up and restoring your work

Everything (your cast, chats, scripts, and any Media Bin files) lives only on this one device/browser, in its local storage — there is no cloud copy.

- **To back up:** Settings → **Backup now**. This downloads one `.json` file (including your Media Bin files) — keep it somewhere safe (email it to yourself, save it to Google Drive, etc.). If you've uploaded a lot of audio/photos this file can get large — you'll see a warning if so.
- **To restore** (e.g. on a new phone, or after clearing browser data): Settings → **Import data** → choose that `.json` file. It replaces everything currently in the app with the backup's contents.
- **Reset app** (Settings, bottom) wipes everything on this device. It asks you to confirm twice because it can't be undone — export a backup first if there's any doubt.

## 6. What's built so far

Cast, Chats (one-to-one **and groups**), Scripts with the full ChatScript language above (including `[voicenote]`, `[image]`, `[deleted]`, `[system]`, and the optional `@open list` cinematic opening), a Media Bin, both visual themes, the full Stage performance (keyboard typing, sends, ticks, typing indicators, synthesized sounds, real voice-note/image playback), Performance Mode (fullscreen recording), Settings, backup/restore, and offline installability.

Not yet built: in-app video export (an optional, later addition).

## Troubleshooting

- **"Validate" shows red errors:** read the line number and message — it tells you exactly what to fix.
- **Sounds don't play:** Chrome blocks sound until you interact with the page — the 3-2-1 countdown tap in Perform mode (or opening Preview) is what turns sound on. Also check Settings → Master volume isn't at 0, and the per-sound toggles are on.
- **Something looks broken / a red error toast appears:** your data is safe (it's autosaved continuously) — just try the action again. If it keeps happening, tell whoever is helping you build this exactly what you tapped and take a screenshot.
