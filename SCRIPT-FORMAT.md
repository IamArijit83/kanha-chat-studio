# SCRIPT-FORMAT.md — The complete ChatScript format

**What this file is:** the exact, complete description of the text format that Kanha Chat Studio performs on screen.

**How to use it:** give this whole file to any AI, tell it your story idea and your character names, and it can write a script the app will play correctly.

**Scope:** this file describes the **format only** — the syntax, the rules, and the timing. It says nothing about story, comedy, or how a character should sound. That is up to whoever is writing.

---

# PART 0 — THE LEGEND (everything, at a glance)

| Line you write | What happens on screen |
|---|---|
| `@chat Kanha` | Play inside the one-to-one chat named "Kanha" *(required — or `@group`)* |
| `@group Sharma Parivaar` | Play inside the group named "Sharma Parivaar" |
| `@self Montu` | "Montu" is the phone's owner — his messages are the ones typed and sent |
| `@time 21:04` | Status-bar clock starts at 9:04 PM |
| `@battery 39` | Status-bar battery starts at 39% |
| `@speed 1.0` | Speed for this script (2 = twice as fast, 0.5 = half speed) |
| `@open list` | Open on a chats-list screen that taps itself into this chat |
| `MONTU: text` | Self types it on the keyboard and sends it → outgoing bubble + ticks |
| `KANHA: text` | The other person is shown typing, then an incoming bubble arrives |
| `[pause 2.5]` | Dead air for exactly 2.5 seconds |
| `[typing Kanha 3]` | The next message from Kanha shows "typing…" for exactly 3 seconds |
| `[notype]` | The next incoming message slams in instantly, no typing indicator |
| `[seen]` | Read-ticks now, with no reply — the "left on read" beat |
| `[delivered]` | Force double ticks now |
| `[status Kanha online]` | Header presence line changes |
| `[status Kanha lastseen 21:03]` | Header shows last-seen at that time |
| `[status Kanha offline]` | Header presence line clears |
| `[date Yesterday]` | Centred date chip |
| `[system You added Kanha]` | Centred grey system chip |
| `[voicenote Kanha vn1.mp3]` | Voice-note bubble that really plays that audio file |
| `[image Montu meme.jpg "caption"]` | Image bubble, caption optional |
| `[deleted Montu]` | "This message was deleted" bubble |
| `# anything` | Comment — ignored by the app |
| *(blank line)* | Ignored — use freely for readability |

---

# PART 1 — THE SHAPE OF A SCRIPT

A script is **plain text**, UTF-8, one statement per line, performed strictly top to bottom.

```
# ---------- the header block: settings, at the top ----------
@chat Kanha
@self Montu
@time 21:04
@battery 39

# ---------- the body: messages and actions, in performance order ----------
MONTU: hello
[pause 1.5]
KANHA: hello.
```

Note how the labels above are written as `#` comment lines. That is the only way to annotate a script — notes can never sit at the end of a real line.

Four kinds of line exist, and nothing else:

| Kind | Starts with | Example |
|---|---|---|
| Header setting | `@` | `@time 21:04` |
| Message | a name, then `:` | `MONTU: kya hua` |
| Action | `[` | `[pause 2]` |
| Comment / blank | `#` or nothing | `# BEAT 3` |

**Line-shape rules (these are syntax, not style):**

1. **One statement per line.** Never put two things on one line.
2. **An action line must be alone on its line** — nothing before the `[`, nothing after the `]`. `[pause 2] # breathe` is broken; put the comment on its own line.
3. **A comment must start the line.** A `#` in the middle of a message is just a normal character in that message.
4. Leading and trailing spaces on a line are ignored.
5. Blank lines are ignored — they cost nothing and make a script far easier to read. Use them between beats.
6. Directive names are case-insensitive (`@Chat`, `[PAUSE 2]` both work), but lowercase is the convention.

**When you output a script, output the script alone** — no markdown code fences, no explanation before or after, no `**bold**` or `*italic*` markers, no line numbering. Everything written becomes part of the performance.

---

# PART 2 — HEADER SETTINGS (the `@` lines)

Put them all at the top, one per line, before any dialogue. If the same setting appears twice, the last one wins.

### `@chat <ChatName>` — required, unless `@group` is used

Binds the script to a one-to-one chat that already exists in the app. The chat is normally named after the other person.

```
@chat Kanha
```

The name may contain spaces (`@chat Papa Ji`). A script may use `@chat` **or** `@group`, never both.

### `@group <GroupName>` — required, unless `@chat` is used

Binds the script to a group chat. In a group, incoming bubbles show the sender's name in their own colour plus a small avatar.

```
@group Sharma Parivaar
```

### `@self <Name>` — strongly recommended

Says whose phone the audience is looking at. That character's lines are the only ones that get the full outgoing treatment (keyboard typing, send tap, ticks). Everyone else's lines arrive as incoming messages.

```
@self Montu
```

The name must be a character who is in this chat. If `@self` is left out, the app falls back to the "Self" character chosen in its settings — so it is safer to always write it.

### `@time HH:MM` — optional

The fake status-bar clock at the start, in 24-hour time. Minutes must always be two digits.

| Written | Result |
|---|---|
| `@time 21:04` | 9:04 PM |
| `@time 09:05` | 9:05 AM |
| `@time 9:05` | the same as `09:05` |
| `@time 21:4` | not accepted — minutes need two digits |
| `@time 9:05 PM` | not accepted — 24-hour only |

### `@battery <0-100>` — optional

The fake battery percentage at the start. A whole number.

```
@battery 39
@battery 9
```

A low number is a storytelling tool — the audience reads "9%" as late-night desperation on its own.

### `@speed <number>` — optional

Multiplies the pace of this one script and overrides the app's own speed setting. `1.0` is normal, `2` is twice as fast, `0.5` is half speed. It scales **everything** — typing, ticks, and `[pause]` too.

```
@speed 1.0
```

Prefer to leave this at `1.0` and control pace with `[pause]`, so the timing written is the timing that plays.

### `@open list` — optional

Starts the performance on a fake chats-list screen showing all the chats set up in the app, with this script's chat highlighted with an unread badge. After a beat the row taps itself and the screen fades into the conversation. `list` is the only value it accepts.

```
@open list
```

---

# PART 3 — MESSAGE LINES

```
NAME: message text
```

The name is everything before the **first colon**; the message is everything after it (one space after the colon is standard and is not part of the message).

```
MONTU: bhai result aa gaya 😭
Kanha: Saans lo, Montu. 😌
```

**Rules:**

- The name must match a character in this chat. Matching ignores capitals — `MONTU:`, `Montu:` and `montu:` are the same person. Pick one style and keep it for the whole script.
- If the name equals `@self`, the line is performed as **outgoing**: the on-screen keyboard rises, the text types itself letter by letter, the send button taps itself, the bubble flies in, then ticks appear.
- Any other name is performed as **incoming**: a typing indicator appears in the header, then the bubble pops in with a sound.
- A message name here may contain spaces (`Mummy Ji: khana kha liya?`) — but the action lines in Part 4 need a **single-word** name, so single-word character names are much easier to work with.
- The message text may contain anything: Hinglish, Devanagari (`नंबर तेरो है`), emoji, punctuation, and even a colon (`MONTU: sun: ye hua`) — only the *first* colon splits the line.
- **Never leave the text empty.** `MONTU:` produces a blank bubble.
- Do not start a message line with `@` or `[` — those characters at the start of a line mean something else.

**Many short lines beat one long line.** Real chat panic is five bubbles in a row; each line is its own bubble, its own arrival, its own sound.

```
MONTU: wahi Guddu jo BCA me
MONTU: 2 baar back laya tha
MONTU: LinkedIn pe humbled likha hai
```

---

# PART 4 — ACTION LINES (the `[ ]` lines)

Each one sits alone on its own line.

### `[pause <seconds>]`

Dead air. Nothing moves, nothing sounds, for exactly that long. Decimals allowed; must be greater than 0.

```
[pause 2.5]
[pause 0.6]
```

This is the most important line in the format. Silence is where the timing lives — before a punchline, after a confession, in the gap where a reply should have come.

### `[typing <Name> <seconds>]`

Makes the **next message from that same person** show the "typing…" indicator for exactly that many seconds, instead of the automatic length the app would pick.

```
[typing Kanha 3]
KANHA: Manali achhi jagah hai. 😌
```

Rules:

- The name must be **one word**, no spaces.
- It only applies to a character who is *not* `@self` — the self character always types on the visible keyboard instead.
- It applies to the **very next message that person sends.** If somebody else speaks first, the instruction is used up and does nothing:

```
[typing Kanha 3]
# the message below cancels the typing instruction
MONTU: ?
# so this one gets the automatic length, not 3 seconds
KANHA: hm.
```

- A long typing time before a short reply is a joke in itself: four seconds of typing that produces `hm.`

### `[notype]`

The next incoming message appears **instantly** — no typing indicator at all. The comedic slam.

```
[notype]
PAPA: ?
```

Like `[typing]`, it applies to the next message only and is cancelled by any message that comes first.

### `[seen]`

Every outgoing message still waiting flips to read-ticks **right now** — and nothing replies. This is the "left on read" beat.

```
MONTU: MAIN JEALOUS NAHI HU
[seen]
[pause 2.2]
```

The pause after it is what makes it land. `[seen]` on its own is instant.

### `[delivered]`

Forces double ticks on pending outgoing messages immediately, instead of waiting for the automatic ~0.9 seconds. Rarely needed.

```
[delivered]
```

### `[status <Name> online]` · `[status <Name> offline]` · `[status <Name> lastseen HH:MM]`

Changes the presence line under the name in the chat header, with a soft fade.

```
[status Kanha online]
[status Kanha lastseen 21:03]
[status Kanha offline]
```

Rules: the name must be **one word**; `lastseen` requires a 24-hour `HH:MM` time; `online` and `offline` take nothing after them. The change is instant and costs no time.

Going `offline` mid-argument, or `online` just before a reply, tells a story without a single word of dialogue.

### `[date <label>]`

A centred date chip across the chat, exactly like a real messenger day divider. The label is free text.

```
[date Yesterday]
[date 12 Aug]
[date Today]
```

Use it with a `[pause]` to jump the story forward in time.

### `[system <text>]`

A centred grey system chip. Meant for group events, but the text is free.

```
[system You added Kanha]
[system Mummy left]
```

### `[voicenote <Name> <filename>]`

A voice-note bubble from that person — play button, moving waveform, duration — and the real audio file actually plays out loud at that beat.

```
[voicenote Kanha vn_ep1.mp3]
```

Rules: the name must be **one word**; the filename must have no spaces and must include its extension; the file must already be uploaded into the app's Media Bin under exactly that name. The performance waits for the clip to finish, plus one second, before the next line happens.

### `[image <Name> <filename>]` · `[image <Name> <filename> "<caption>"]`

An image bubble from that person, with an optional caption in double quotes.

```
[image Montu meme1.jpg]
[image Montu dp2019.jpg "Manali wali"]
```

Rules: one-word name; filename with no spaces and a real extension, already in the Media Bin; the caption goes in straight double quotes and cannot itself contain a `"`.

### `[deleted <Name>]`

The italic "This message was deleted" bubble — someone typed something, sent it, and pulled it back.

```
[deleted Montu]
```

Rules: a one-word name and nothing else. Needs no media and no text. Put a `[pause]` after it and let the audience wonder what it said.

---

# PART 5 — WHAT THE APP DOES AUTOMATICALLY

Never write these — they happen on their own, and writing them out only breaks the script.

- **Typing indicators.** Every incoming message gets one automatically, sized to its length: `characters × 0.055` seconds, never shorter than 0.9s, never longer than 3.5s. Only override it when the exact length is the joke — that is what `[typing]` is for.
- **Ticks.** Every outgoing message gets a single tick 0.2s after it lands and a double tick at 0.9s, by itself.
- **Read ticks.** The moment the other person starts typing, all pending outgoing messages flip to read — because they clearly opened the chat to reply. That is why `[seen]` exists: it is the *only* way to be read **without** a reply.
- **The keyboard.** It rises, types, pulses its keys and taps send on its own for every `@self` line.
- **Timestamps and the clock.** Bubbles are stamped from the fake clock, which starts at `@time` and advances about one minute for every 45 seconds of performance.
- **Sounds.** Key ticks, send, and receive sounds all fire by themselves.
- **Scrolling.** The chat stays pinned to the newest message.

---

# PART 6 — TIMING: HOW LONG A SCRIPT RUNS

Everything is exact and repeatable — the same script always produces the same take. Add these up to know the runtime before ever playing it.

| Line | Seconds it takes |
|---|---|
| Outgoing message (`@self`) | characters ÷ 9, plus 0.3 |
| Incoming message, automatic typing | between 1.3 and 3.9 (typing 0.9–3.5, plus 0.4) |
| Incoming message with `[typing X n]` | n + 0.4 |
| Incoming message after `[notype]` | 0.2 |
| `[pause n]` | exactly n |
| Outgoing `[image]` / `[deleted]` | 0.9 |
| Incoming `[image]` / `[deleted]` | 1.6 (or n + 0.4 with `[typing]`, or 0.2 after `[notype]`) |
| `[voicenote]` | the clip's own length, plus 1, plus the send or receive cost above |
| `[seen]` `[delivered]` `[status]` `[date]` `[system]` | 0 — instant |

`@speed` divides all of it: at `@speed 2` a `[pause 3]` lasts 1.5 seconds.

**Worked example** — adding up five lines of a script:

| Line in the script | Working | Seconds |
|---|---|---|
| `MONTU: bhai sach batau` | 22 characters ÷ 9, + 0.3 | 2.7 |
| `[pause 1.1]` | exactly as written | 1.1 |
| `[typing Kanha 3.5]` + the message it belongs to | 3.5 + 0.4 | 3.9 |
| `[seen]` | instant | 0.0 |
| | **total** | **7.7** |

**Rules of thumb**

- A YouTube Short or Reel must stay under **3 minutes**; the sweet spot is 45–60 seconds.
- Roughly, one minute of finished video is about **20–30 short message lines** plus their pauses.
- Pauses usually make up 15–25% of the total runtime. Much less than that and the script feels rushed and the jokes do not land.

---

# PART 7 — ORDER RULES

The app performs lines in the order they are written, so order *is* the timing.

- `[typing]` and `[notype]` go on the line **immediately before** the message they affect. Any other message in between cancels them.
- `[pause]` goes **between** the two lines it separates. A pause before a reply is suspense; a pause after a confession is weight.
- `[seen]` goes after the outgoing messages it marks as read, and is almost always followed by a `[pause]`.
- `[status]` and `[date]` take effect at the exact point they appear.
- `[system]` chips normally sit at the top of a group script, where the group is being set up.

---

# PART 8 — NAMES

- Every name used anywhere in the script — `@self`, message lines, `[typing]`, `[status]`, `[voicenote]`, `[image]`, `[deleted]` — must be a character who exists in the app and is a member of the chat named in `@chat` / `@group`.
- Matching ignores capitals, but spelling must be exact. `Kanha` and `KANHA` are the same character; `Kanhaa` is a different one that does not exist.
- **Prefer single-word names.** Message lines tolerate spaces in a name, but `[typing]`, `[status]`, `[voicenote]`, `[image]` and `[deleted]` all require a name with no spaces.
- Use exactly the character and chat names given. With none given, the app's defaults are a self character named **Montu** and a one-to-one chat named **Kanha** whose other member is **Kanha**.

---

# PART 9 — COMPLETE EXAMPLE — one-to-one

```
@chat Kanha
@self Montu
@time 01:47
@battery 9
@open list

# EP-S-0001 "Guddu ka Packet"
# Needs: a chat named "Kanha" with Montu and Kanha in it.

# ---------- cold open ----------

MONTU: Guddu ka packet 28 LPA

[pause 0.6]

MONTU: *package

# ---------- the spiral ----------

MONTU: wahi Guddu jo BCA me

MONTU: 2 baar back laya tha

MONTU: LinkedIn pe humbled likha hai

MONTU: meri DP 2019 ki hai

MONTU: Manali wali

# ---------- the dry reply ----------

[typing Kanha 2]

KANHA: Manali achhi jagah hai. 😌

# ---------- the defence ----------

[pause 1]

MONTU: MAIN JEALOUS NAHI HU

[pause 0.8]

MONTU: bilkul bhi nahi

MONTU: maine uske post pe

MONTU: like bhi kiya hai

[pause 1.2]

MONTU: 4 baar dekhne ke baad

# ---------- left on read ----------

[seen]

[pause 2.2]

# ---------- the drop ----------

[deleted Montu]

[pause 1.3]

MONTU: bhai sach batau

[pause 1.1]

MONTU: mummy ne aaj Guddu ka naam liya

[pause 1.6]

MONTU: mera nahi liya

# ---------- the turn ----------

[typing Kanha 3.5]

KANHA: Karna raat bhar Arjun ka naam sunta rehta tha.

[pause 1.2]

[typing Kanha 2]

KANHA: Apna dhanush usne kabhi dhang se dekha hi nahi.

# ---------- landing ----------

[pause 1.5]

[typing Kanha 2.5]

KANHA: अपनो तीर छोटो सही, पराई कमान से भलो। 🦚

# ---------- sting ----------

[pause 1]

[typing Kanha 1.5]

KANHA: Aur ab so jao. 9% battery bachi hai. 😌
```

---

# PART 10 — COMPLETE EXAMPLE — group

```
@group Sharma Parivaar
@self Montu
@time 21:12
@battery 22

[system You added Kanha]

[date Today]

MUMMY: Beta result aaya?

[notype]

PAPA: ?

[pause 2]

MONTU: network issue aa raha hai 🙂

[status Kanha online]

[typing Kanha 2]

KANHA: 😌

[seen]

[pause 2]
```

---

# PART 11 — BLANK TEMPLATE

```
@chat CHAT_NAME
@self SELF_NAME
@time 21:04
@battery 39
@speed 1.0

# TITLE — one line about the idea

# ---------- hook ----------

SELF_NAME: 

[pause 1]

# ---------- escalation ----------

SELF_NAME: 

SELF_NAME: 

# ---------- the silence ----------

[seen]

[pause 2.5]

# ---------- reply ----------

[typing OTHER_NAME 3]

OTHER_NAME: 

# ---------- landing ----------

[pause 1.5]

[typing OTHER_NAME 2]

OTHER_NAME: 
```
