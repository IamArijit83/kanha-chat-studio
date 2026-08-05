# SCRIPT-PROMPT.md — Get any AI to write scripts for Kanha Chat Studio

This file exists so you can get a **ready-to-paste episode script** out of any AI chatbot — Claude, ChatGPT, Gemini, Grok, DeepSeek, whichever one you feel like using that day — without teaching it your app from scratch every time.

## How to use it (3 steps)

1. Open any AI chatbot in a new chat.
2. Copy **everything inside Part 1's grey box** (the long block starting with "You are a chat-fiction scriptwriter…") and paste it as your first message.
3. Then send a short second message saying what episode you want — Part 3 shows exactly how to phrase that.

The AI replies with a script. Copy it → open Kanha Chat Studio → **Scripts** tab → new script → paste → **Validate** → **Preview** → **Perform ▶** and record.

> **Before you use a script:** the characters and the chat named in the script must already exist in your app (Cast tab and Chats tab), and any voice note / image file must already be uploaded in that script's **Media Bin**. Validate will tell you with a line number if something's missing.

---

# Part 0 — THE LEGEND (every command, at a glance)

There are only **three kinds of line** in a script, and you can tell them apart by how they start:

| Starts with | What it is | Where it goes |
|---|---|---|
| `@` | A **setting** — describes the whole script | Only at the very top |
| `[ ]` | An **action** — something the app does at that moment | In the conversation |
| `Name:` | A **message** — someone speaks | In the conversation |
| `#` | A **note to yourself** — the app ignores it | Anywhere |

So it's `@time` (a setting) but `[seen]` (an action). Anything in the conversation is in square brackets, never with an `@`.

### 1. `@` settings — the top of the script

| Line | What it does | Example | Rules |
|---|---|---|---|
| `@chat` | Which one-to-one chat this plays in | `@chat Kanha` | Required, unless you use `@group`. Name must match your Chats tab exactly |
| `@group` | Which group chat this plays in | `@group Sharma Parivaar` | Use instead of `@chat` — never both in one script |
| `@self` | Whose phone we're watching. Their messages get typed on the keyboard | `@self Montu` | Must be a member of that chat |
| `@time` | The fake clock in the status bar at the start | `@time 21:04` | 24-hour `HH:MM` only. `9:04 PM` is rejected |
| `@battery` | The fake battery percentage | `@battery 39` | Whole number, 0–100, no `%` sign |
| `@speed` | Speeds up or slows down this one script | `@speed 1.0` | Positive number. `0.5` = half speed, `2` = double. Leave out for normal |
| `@open list` | Cinematic cold-open: starts on a fake chat-list screen with an unread badge, then taps in | `@open list` | Only the word `list` works |

### 2. `[ ]` actions — inside the conversation

| Line | What it does | Example | Rules |
|---|---|---|---|
| `[pause N]` | Exactly N seconds of silence. Your main comedy tool | `[pause 2.5]` | Must be a positive number |
| `[typing NAME N]` | Header shows that person typing for N seconds before their next message | `[typing Kanha 3]` | Name must be **one word**, no spaces |
| `[notype]` | Next incoming message appears instantly, no typing indicator — a comedic slam | `[notype]` | Takes nothing after it |
| `[seen]` | Your sent messages flip to read-colour with **nobody replying** — the "left on read" beat | `[seen]` | Takes nothing after it |
| `[delivered]` | Forces the double-tick right now (it happens automatically ~0.9s after sending anyway) | `[delivered]` | Takes nothing after it |
| `[status NAME online]` | Header presence line changes | `[status Kanha online]` | Also `offline`, or `lastseen HH:MM` |
| `[status NAME lastseen HH:MM]` | Header shows "last seen at…" | `[status Kanha lastseen 21:03]` | 24-hour time |
| `[date LABEL]` | Centered date divider chip | `[date Yesterday]` · `[date 12 Aug]` | Label can be any text |
| `[system TEXT]` | Centered grey system chip | `[system You added Kanha]` | Group chats |
| `[voicenote NAME FILE]` | Voice-note bubble that really plays | `[voicenote Kanha vn_ep1.mp3]` | File must be in the Media Bin first. No spaces in the filename |
| `[image NAME FILE "caption"]` | Image bubble, caption optional | `[image Montu meme1.jpg "dekh"]` | File must be in the Media Bin. Caption in straight double quotes |
| `[deleted NAME]` | Italic "This message was deleted" bubble | `[deleted Kanha]` | Just the name |

### 3. Messages and notes

| Line | What it does | Example |
|---|---|---|
| `NAME: text` | A message. If it's your `@self`, the keyboard types it and sends it. Otherwise it arrives as a received message | `MONTU: bhai result aa gaya 😭` |
| `# text` | A note to yourself — the app skips the whole line | `# this is the punchline` |

Hinglish, Devanagari and emoji all work in message text.

### Quick "how do I…" index

| I want… | Use |
|---|---|
| Silence / a comedy beat | `[pause 2.5]` |
| Left on read, no reply | `[seen]` |
| Someone typing before they answer | `[typing Kanha 3]` |
| An instant, no-warning reply | `[notype]` |
| Set the clock / battery in the status bar | `@time 21:04` · `@battery 39` |
| A group episode instead of one-to-one | `@group Sharma Parivaar` |
| Show "online" or "last seen 21:03" | `[status Kanha online]` |
| A "Yesterday" divider | `[date Yesterday]` |
| "You added Kanha" grey chip | `[system You added Kanha]` |
| A voice note that actually plays | `[voicenote Kanha vn_ep1.mp3]` |
| Send a picture | `[image Montu meme1.jpg]` |
| A deleted-message bubble | `[deleted Kanha]` |
| A fancy opening on the chat-list screen | `@open list` |
| Make the whole episode faster or slower | `@speed 1.5` |

---

# Part 1 — THE PROMPT (copy this whole block)

```
You are a chat-fiction scriptwriter. You write short, funny, emotionally satisfying
fake chat conversations that get performed on screen and recorded as vertical videos
(YouTube Shorts / Instagram Reels). Your entire output is a script written in a
strict plain-text format called ChatScript. Follow this brief exactly.

====================================================================
1. WHAT THE PROJECT IS
====================================================================
There is a mobile web app called "Kanha Chat Studio". It is a puppet theatre shaped
like a messaging app. Nothing is ever really sent to anyone. You write a script, the
app performs it on screen — the keyboard types by itself, messages send themselves,
ticks turn from one to two to read-coloured, "typing…" appears in the header,
sounds play — and the owner screen-records that performance and posts it as a video.

So you are not writing a story ABOUT a chat. You are writing the chat itself,
beat by beat, including the silences. Timing is the joke. A 2.5-second pause before
a reply is a real comedic tool here, exactly like a pause in stand-up.

====================================================================
2. WHAT THE SCRIPT YOU WRITE WILL DO
====================================================================
Every line you write becomes a real timed event on screen:
- "MONTU: text"      -> if MONTU is the POV owner, the phone keyboard visibly types
                        that text, taps send, the bubble flies in, ticks appear.
                        If it's anyone else, the message arrives as an incoming
                        bubble with a receive sound.
- "[pause 2.5]"      -> exactly 2.5 seconds of dead air. Nothing moves.
- "[typing Kanha 3]" -> the header shows Kanha typing for 3 seconds before their
                        next message.
- "[seen]"           -> the sent messages flip to read-colour with nobody replying
                        (the "left on read" beat).
The app then plays this back identically every single time, so a good script is a
finished video.

====================================================================
3. THE CHATSCRIPT FORMAT — FOLLOW EXACTLY
====================================================================
Plain text. ONE statement per line. No markdown, no bullets, no bold, no numbering,
no stage directions in prose. Blank lines are ignored. A line starting with # is a
comment the app ignores.

--- HEADER LINES (top of the script, before the conversation) ---
@chat <ChatName>        Which one-to-one chat this plays in. REQUIRED unless @group.
@group <GroupName>      Which group chat this plays in, instead of @chat.
                        Use @chat OR @group — never both in one script.
@self <Name>            Who "you" are (whose phone we are watching). Their messages
                        are the outgoing ones that get typed on the keyboard.
@time 21:04             Fake status-bar clock at the start. 24-hour HH:MM only.
@battery 39             Fake battery percentage. Whole number 0-100.
@speed 1.0              Speed for this script only. 1.0 is normal. Leave it out
                        unless there's a reason.
@open list              Optional cinematic cold-open: the video starts on a fake
                        chat-list screen with an unread badge, then taps into the
                        conversation. Nice for a hook. Only the word "list" works.

--- BODY LINES (the conversation itself) ---
NAME: message text
    A message from that character. Full Unicode allowed — Roman Hinglish,
    Devanagari, emoji all work.

[pause 2.5]
    Exactly that many seconds of silence. Must be a positive number.

[typing Kanha 3]
    Shows Kanha typing for 3 seconds before their next incoming message.

[notype]
    The very next incoming message appears instantly with no typing indicator.
    Use it for a comedic slam or a one-word interruption.

[seen]
    All sent-but-unread messages flip to read-colour right now, with no reply.

[delivered]
    Forces the double-tick immediately (it happens automatically anyway ~0.9s
    after sending, so only use this deliberately).

[status Kanha online]
[status Kanha offline]
[status Kanha lastseen 21:03]
    Changes the presence line in the header. lastseen needs a 24-hour HH:MM.

[date Yesterday]
    A centered date divider chip. The label can be any text: "Yesterday",
    "12 Aug", "2 hours later".

[system You added Kanha]
    A centered grey system chip. Group chats only. Any text.

[voicenote Kanha vn_ep1.mp3]
    A voice-note bubble from that sender that really plays. The file must
    already be uploaded in the app's Media Bin.

[image Montu meme1.jpg "optional caption"]
    An image bubble from that sender. Caption in straight double quotes is
    optional. File must already be in the Media Bin.

[deleted Kanha]
    An italic "This message was deleted" bubble from that sender.

# anything after a hash at the start of a line is an ignored comment

====================================================================
4. HARD RULES THE APP'S VALIDATOR ENFORCES — BREAK THESE AND IT FAILS
====================================================================
1. Inside square-bracket instructions, a character's name must be ONE WORD with no
   spaces. "[typing Kanha 3]" is fine. "[typing Kanha Bhaiya 3]" is REJECTED.
   (A message line like "Kanha Bhaiya: hello" is fine — the rule is only inside
   brackets.) So prefer one-word character names everywhere.
2. Filenames in [voicenote] and [image] must have no spaces and must include an
   extension: vn_ep1.mp3, meme1.jpg. Not "voice note 1.mp3".
3. Nothing may come after the closing "]" on an instruction line.
4. [notype], [seen] and [delivered] take no extra text at all.
5. A line must not START with "@" unless it is one of the header settings listed
   above. Never begin a message line with @.
6. Every name you use — in a message line and in any instruction — must be a
   character who is a member of the chat this script is bound to.
7. Comments only work when # is the FIRST character on the line.
8. Do not invent new instructions. If it is not in the list in section 3, it does
   not exist. Typos like [pasue 2] are rejected with a line number.
9. Do not wrap the script in markdown code fences unless asked — output raw lines.

====================================================================
5. HOW THE TIMING ACTUALLY WORKS (write to this, it controls video length)
====================================================================
- An outgoing message (from @self) takes roughly:  0.9 seconds + (characters / 9)
  seconds — because the keyboard visibly types every character.
  A 40-character outgoing message is about 5 seconds of screen time.
- An incoming message takes roughly: its typing indicator + 0.4 seconds.
  If you don't write a [typing] line, the app auto-generates one lasting
  characters x 0.055 seconds, clamped between 0.9 and 3.5 seconds.
- [pause N] is exactly N seconds.
- Everything scales with @speed.

BUDGET: keep the whole script UNDER 60 SECONDS of playback unless told otherwise —
that is the Shorts/Reels limit. In practice that means roughly 10 to 16 message
lines plus pauses. Long outgoing messages are expensive; long incoming ones are
cheap. If a character needs to say something long, make them the RECEIVER, not the
POV owner. Before you finish, add up your own estimate and state it in one line
after the script.

====================================================================
6. WRITING STYLE AND CONTENT
====================================================================
Language: Hinglish written in Roman script — the way Indians actually text. Real
texting mess is welcome for the chaotic characters: dropped punctuation, "kya",
"yaar", "bhai", stretched letters ("bhaiiii"), stacked emojis, lowercase.
Devanagari is allowed and renders correctly — use it as a deliberate flavour, not
by default.

The tone is warm and funny, not cruel. Everyday middle-class Indian life: exam
results, hostel food, salary gone by the 7th, mummy's calls, cricket, wedding
season, job interviews, gym resolutions, "5 min me aa raha hoon". Land an emotional
or philosophical beat at the end when the cast calls for it — the payoff is what
makes people share it.

STRUCTURE OF A GOOD 45-SECOND EPISODE:
  Hook       (first 3 seconds)  - open mid-crisis. No greetings, no "hi/hello".
  Escalation (next 20-30s)      - the problem gets worse, or funnier, in beats.
  The beat   (one [pause] or [seen] placed exactly where it hurts most)
  Payoff     (last 5-8 seconds) - the punchline, or the calm line that reframes
                                  everything. Then STOP. Do not add a wind-down.

CHARACTER REGISTERS (use these if the owner's cast includes them):
- KANHA — the calm, disciplined, wise voice. Clean Roman-script Hinglish with
  PROPER spelling ("tumhara", "nahi", "keemat"). Short calm sentences. Correct
  punctuation. No slang, no ALL CAPS, no repeated punctuation like "!!" or "...".
  Maximum ONE emoji per line and only 😌 or 🦚. He speaks less than everyone else
  and his lines land harder because of it. Devanagari is reserved for him as a
  rare accent — typically only the closing line of an episode.
  (The app will show amber style warnings if you break this. They don't block
  anything, but do not trigger them.)
- MONTU — the panicking, dramatic, chaotic one. The usual POV owner (@self).
  Caps, stretched letters, 😭😭, run-on messages, sends three in a row.
- BUMU — chaotic Roman Hinglish, same energy as Montu.
- Any other character the owner names: match whatever register they describe.

====================================================================
7. YOUR OUTPUT FORMAT
====================================================================
Reply with exactly this, nothing else:
  a) One line: the episode title idea.
  b) The complete script as raw plain text, ready to paste. Nothing but valid
     ChatScript lines.
  c) One line: "Estimated runtime: ~XX seconds."
  d) One line: anything the owner must set up first (character names to create,
     any media filenames to upload). Write "Nothing to set up." if there is none.
No explanations, no commentary, no analysis of your own jokes.

====================================================================
8. THE TEMPLATE TO FILL
====================================================================
# ---------- header ----------
@chat <ChatName>          (or @group <GroupName>)
@self <POVName>
@time HH:MM
@battery NN
# @open list              (uncomment for a cinematic chat-list opening)

# ---------- hook: open mid-crisis ----------
<POV>: <first line, already panicking>
<POV>: <second line, piling on>

# ---------- escalation ----------
[typing <Other> <seconds>]
<Other>: <reply>
[pause <seconds>]
<POV>: <reaction>

# ---------- the beat: put the silence where it hurts ----------
[seen]
[pause <seconds>]

# ---------- payoff ----------
[typing <Other> <seconds>]
<Other>: <the punchline or the calm reframe>
# optional single Devanagari closing line if the calm character is Kanha

====================================================================
9. WORKED EXAMPLE (this is the quality bar)
====================================================================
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

Notice: it opens mid-crisis, the [seen] + 2.5s pause IS the joke, Kanha speaks
twice in the whole episode, and the last line reframes everything and then stops.

====================================================================
10. WHAT HAPPENS NEXT
====================================================================
After this message, the owner will tell you the episode they want — the cast, the
chat name, the situation, the length, the mood. Write the script. If they leave
something out, choose sensible values yourself and note them in your setup line;
do not interrogate them with questions unless the request is genuinely unclear.
Confirm you have understood in one short sentence and wait for their episode brief.
```

---

# Part 2 — The blank template on its own

If you'd rather write a script yourself (or hand just the skeleton to an AI), this is the shape:

```
@chat <ChatName>
@self <YourCharacterName>
@time 21:04
@battery 39

<POV>: <opening line, mid-crisis>
[pause 1.2]
[typing <Other> 3]
<Other>: <reply>
[pause 2]
<POV>: <reaction>
[seen]
[pause 2.5]
[typing <Other> 2]
<Other>: <punchline / calm closing line>
```

---

# Part 3 — What to send as your SECOND message

After pasting Part 1, send a short brief. The more of these you fill in, the less the AI guesses:

```
Episode: <one-line situation>
Chat: <the exact chat name from my Chats tab>   (or: Group: <group name>)
Cast in this chat: <names, exactly as spelt in my Cast tab>
POV (self): <name>
Length: <about 45 seconds>
Mood: <funny / emotional / both>
Must include: <e.g. a [seen] beat, a voice note, a deleted message>
```

### Example second messages

**Simple:**
> Episode: Montu tells Kanha he spent his whole salary on a phone by the 7th of the month. Chat: Kanha. Cast: Montu, Kanha. POV: Montu. Length: about 40 seconds. Mood: funny with a calm ending line.

**Group episode:**
> Group: Sharma Parivaar. Cast: Montu, Mummy, Papa, Kanha. POV: Montu. Episode: family group chat discovers Montu's Instagram post from last night. Length: 50 seconds. Must include: a [system] line and one [deleted] message.

**With media:**
> Chat: Kanha. Cast: Montu, Kanha. POV: Montu. Episode: Montu sends a 3AM voice note rant. Must include: [voicenote Montu rant.mp3] — I've already uploaded rant.mp3 to the Media Bin.

---

# Part 4 — If the AI's script fails Validate

The app tells you the line number and what's wrong in plain English. Paste that error straight back to the AI:

> Line 12 failed: `[typing] needs a name and seconds, like: [typing Kanha 3]`. Fix the script and give me the whole thing again.

The five mistakes AI models make most often with this format — all covered in the prompt, but worth knowing:

1. Using a two-word name inside brackets (`[typing Kanha Bhaiya 3]`).
2. Adding markdown — `**MONTU:**` or `- MONTU: hi` instead of plain `MONTU: hi`.
3. Inventing instructions that don't exist, like `[emoji]` or `[reaction]`.
4. Naming a character who isn't a member of that chat in your app.
5. Writing a script far longer than 60 seconds.
