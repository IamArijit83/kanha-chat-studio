(function (root) {
  const SAMPLE_A = [
    '@chat Kanha',
    '@self Montu',
    '@time 21:04',
    '@battery 39',
    '',
    'MONTU: Kanha bhaiiii result aa gaya 😭😭',
    '[pause 1.2]',
    '[seen]',
    '[pause 2.5]',
    'MONTU: Reply kar de yaar, mummy ne TV band kar diya',
    '[typing Kanha 3]',
    'KANHA: Saans lo, Montu. 😌',
    '[pause 1]',
    'KANHA: नंबर तेरो है, कीमत तेरी नाहीं। 🦚'
  ].join('\n');

  const SAMPLE_B = [
    '@group Sharma Parivaar',
    '@self Montu',
    '[system You added Kanha]',
    'MUMMY: Beta result aaya?',
    '[notype]',
    'PAPA: ?',
    '[pause 2]',
    'MONTU: Network issue aa raha hai 🙂',
    '[typing Kanha 2]',
    'KANHA: 😌'
  ].join('\n');

  function fixture() {
    const contacts = [
      { id: 'c1', name: 'Montu', about: '', avatarType: 'morpankh', avatarValue: '' },
      { id: 'c2', name: 'Kanha', about: 'Main hoon na 🦚', avatarType: 'emoji', avatarValue: '🐦' },
      { id: 'c3', name: 'Mummy', about: '', avatarType: 'emoji', avatarValue: '👩' },
      { id: 'c4', name: 'Papa', about: '', avatarType: 'emoji', avatarValue: '👨' }
    ];
    const chats = [
      { id: 'chat1', type: 'dm', name: 'Kanha', memberIds: ['c1', 'c2'], avatar: '', wallpaper: 'default' },
      { id: 'chat2', type: 'group', name: 'Sharma Parivaar', memberIds: ['c1', 'c2', 'c3', 'c4'], avatarType: 'emoji', avatarValue: '👥', wallpaper: 'default' }
    ];
    const settings = Object.assign({}, { selfContactId: 'c1', speed: 1 });
    return { contacts, chats, settings };
  }

  function runTests(Parser, Timeline, Storage) {
    const results = [];
    function test(name, fn) {
      try {
        fn();
        results.push({ name, pass: true });
      } catch (e) {
        results.push({ name, pass: false, error: e.message });
      }
    }
    function assert(cond, msg) {
      if (!cond) throw new Error(msg || 'assertion failed');
    }

    test('T1: typo directive [pasue 2] fails validation with correct line + plain message', () => {
      const { contacts, chats, settings } = fixture();
      const text = '@chat Kanha\n@self Montu\nMONTU: hi\n[pasue 2]\nKANHA: hey';
      const v = Parser.validate(text, { contacts, chats, settings });
      assert(v.valid === false, 'expected invalid');
      const e = v.errors.find(e => e.line === 4);
      assert(!!e, 'expected an error on line 4, got: ' + JSON.stringify(v.errors));
      assert(/unknown instruction/i.test(e.message), 'expected human readable unknown-instruction message, got: ' + e.message);
    });

    test('T2: unknown speaker name fails validation with correct line', () => {
      const { contacts, chats, settings } = fixture();
      const text = '@chat Kanha\n@self Montu\nMONTU: hi\nRAHUL: who dis\nKANHA: hey';
      const v = Parser.validate(text, { contacts, chats, settings });
      assert(v.valid === false, 'expected invalid');
      const e = v.errors.find(e => e.line === 4);
      assert(!!e, 'expected an error on line 4, got: ' + JSON.stringify(v.errors));
      assert(/unknown speaker/i.test(e.message), 'expected unknown speaker message, got: ' + e.message);
    });

    test('Sample A validates with zero errors', () => {
      const { contacts, chats, settings } = fixture();
      const v = Parser.validate(SAMPLE_A, { contacts, chats, settings });
      assert(v.valid === true, 'expected valid, got errors: ' + JSON.stringify(v.errors));
    });

    test('Sample B (group script) validates with zero errors', () => {
      const { contacts, chats, settings } = fixture();
      const v = Parser.validate(SAMPLE_B, { contacts, chats, settings });
      assert(v.valid === true, 'expected valid, got errors: ' + JSON.stringify(v.errors));
      assert(v.resolvedChat && v.resolvedChat.type === 'group', 'expected resolvedChat to be the group chat');
      assert(v.members.length === 4, 'expected 4 members resolved, got ' + v.members.length);
    });

    test('@group with an unknown group name fails validation', () => {
      const { contacts, chats, settings } = fixture();
      const text = '@group Does Not Exist\n@self Montu\nMONTU: hi';
      const v = Parser.validate(text, { contacts, chats, settings });
      assert(v.valid === false, 'expected invalid');
      assert(v.errors.some(e => /no group named/i.test(e.message)), 'expected no-group-named message');
    });

    test('@chat pointing at a name that is actually a group suggests @group', () => {
      const { contacts, chats, settings } = fixture();
      const text = '@chat Sharma Parivaar\n@self Montu\nMONTU: hi';
      const v = Parser.validate(text, { contacts, chats, settings });
      assert(v.valid === false, 'expected invalid');
      const e = v.errors.find(e => e.line === 1);
      assert(!!e, 'expected an error on line 1, got: ' + JSON.stringify(v.errors));
      assert(/is a group.*use @group instead of @chat/i.test(e.message), 'expected a wrong-type suggestion, got: ' + e.message);
    });

    test('@group pointing at a name that is actually a 1:1 chat suggests @chat', () => {
      const { contacts, chats, settings } = fixture();
      const text = '@group Kanha\n@self Montu\nMONTU: hi';
      const v = Parser.validate(text, { contacts, chats, settings });
      assert(v.valid === false, 'expected invalid');
      const e = v.errors.find(e => e.line === 1);
      assert(!!e, 'expected an error on line 1, got: ' + JSON.stringify(v.errors));
      assert(/is a one-to-one chat.*use @chat instead of @group/i.test(e.message), 'expected a wrong-type suggestion, got: ' + e.message);
    });

    test('unknown @chat/@group name lists the available chat/group names', () => {
      const { contacts, chats, settings } = fixture();
      const text = '@chat Totally Unknown\n@self Montu\nMONTU: hi';
      const v = Parser.validate(text, { contacts, chats, settings });
      assert(v.valid === false, 'expected invalid');
      const e = v.errors.find(e => e.line === 1);
      assert(!!e, 'expected an error on line 1, got: ' + JSON.stringify(v.errors));
      assert(/available/i.test(e.message) && /Kanha/.test(e.message) && /Sharma Parivaar/.test(e.message), 'expected available names listed, got: ' + e.message);
    });

    test('a script can\'t use both @chat and @group', () => {
      const { contacts, chats, settings } = fixture();
      const text = '@chat Kanha\n@group Sharma Parivaar\n@self Montu\nMONTU: hi';
      const v = Parser.validate(text, { contacts, chats, settings });
      assert(v.valid === false, 'expected invalid');
      assert(v.errors.some(e => /can.t use both @chat and @group/i.test(e.message)), 'expected both-directives error');
    });

    test('[system] message compiles to a system timeline event', () => {
      const { contacts, chats, settings } = fixture();
      const v = Parser.validate(SAMPLE_B, { contacts, chats, settings });
      assert(v.valid, 'fixture group script should be valid: ' + JSON.stringify(v.errors));
      const tl = Timeline.compile(v, { speed: settings.speed });
      const sys = tl.events.find(e => e.type === 'system');
      assert(!!sys && sys.text === 'You added Kanha', 'expected a system event with the right text, got: ' + JSON.stringify(sys));
    });

    test('unknown chat name fails validation', () => {
      const { contacts, chats, settings } = fixture();
      const text = '@chat DoesNotExist\n@self Montu\nMONTU: hi';
      const v = Parser.validate(text, { contacts, chats, settings });
      assert(v.valid === false, 'expected invalid');
      assert(v.errors.some(e => /no chat named/i.test(e.message)), 'expected no-chat-named message');
    });

    test('T4: [pause 2.5] measures 2.5s +/- 0.1s between surrounding events', () => {
      const { contacts, chats, settings } = fixture();
      const v = Parser.validate(SAMPLE_A, { contacts, chats, settings });
      assert(v.valid, 'fixture script should be valid: ' + JSON.stringify(v.errors));
      const tl = Timeline.compile(v, { speed: settings.speed });
      const seenTick = tl.events.find(e => e.type === 'tick' && e.state === 'read');
      const secondKeyboard = tl.events.filter(e => e.type === 'keyboard-show')[1];
      assert(seenTick, 'expected a read tick from [seen]');
      assert(secondKeyboard, 'expected a second keyboard-show event for the second MONTU message');
      const gap = secondKeyboard.t - seenTick.t;
      assert(Math.abs(gap - 2500) <= 100, 'expected ~2500ms gap for [pause 2.5], got ' + gap + 'ms');
    });

    test('T6: [seen] flips pending outgoing ticks to read with no reply following', () => {
      const { contacts, chats, settings } = fixture();
      const v = Parser.validate(SAMPLE_A, { contacts, chats, settings });
      const tl = Timeline.compile(v, { speed: settings.speed });
      const firstBubble = tl.events.find(e => e.type === 'bubble-in' && e.dir === 'out');
      const readTick = tl.events.find(e => e.type === 'tick' && e.msgId === firstBubble.msgId && e.state === 'read');
      assert(!!readTick, 'expected first outgoing message to reach read state via [seen]');
    });

    test('T7: pending outgoing tick flips to read the moment the other party starts typing', () => {
      const { contacts, chats, settings } = fixture();
      const v = Parser.validate(SAMPLE_A, { contacts, chats, settings });
      const tl = Timeline.compile(v, { speed: settings.speed });
      const typingOn = tl.events.find(e => e.type === 'typing-on');
      const outgoingBubbles = tl.events.filter(e => e.type === 'bubble-in' && e.dir === 'out');
      const secondOutgoing = outgoingBubbles[1];
      const readTick = tl.events.find(e => e.type === 'tick' && e.msgId === secondOutgoing.msgId && e.state === 'read');
      assert(!!typingOn, 'expected a typing-on event');
      assert(!!readTick, 'expected the second outgoing message to flip to read');
      assert(readTick.t <= typingOn.t, 'expected read tick at/before typing-on, got read=' + readTick.t + ' typingOn=' + typingOn.t);
    });

    test('seeded jitter: compiling the same script twice yields identical timelines', () => {
      const { contacts, chats, settings } = fixture();
      const v = Parser.validate(SAMPLE_A, { contacts, chats, settings });
      const tl1 = Timeline.compile(v, { speed: settings.speed });
      const tl2 = Timeline.compile(v, { speed: settings.speed });
      assert(JSON.stringify(tl1.events) === JSON.stringify(tl2.events), 'expected identical retakes for identical script');
    });

    test('tick timing: single fires ~0.2s and double ~0.9s after send when nothing forces an early read', () => {
      const { contacts, chats, settings } = fixture();
      const v = Parser.validate(SAMPLE_A, { contacts, chats, settings });
      const tl = Timeline.compile(v, { speed: settings.speed });
      const firstBubble = tl.events.find(e => e.type === 'bubble-in' && e.dir === 'out');
      const singleTick = tl.events.find(e => e.type === 'tick' && e.msgId === firstBubble.msgId && e.state === 'single');
      const doubleTick = tl.events.find(e => e.type === 'tick' && e.msgId === firstBubble.msgId && e.state === 'double');
      const readTick = tl.events.find(e => e.type === 'tick' && e.msgId === firstBubble.msgId && e.state === 'read');
      assert(singleTick && doubleTick && readTick, 'expected single, double, and read tick events for the first outgoing message');
      assert(Math.abs((singleTick.t - firstBubble.t) - 200) <= 20, 'expected single tick ~200ms after send, got ' + (singleTick.t - firstBubble.t) + 'ms');
      assert(Math.abs((doubleTick.t - firstBubble.t) - 900) <= 20, 'expected double tick ~900ms after send, got ' + (doubleTick.t - firstBubble.t) + 'ms');
      assert(singleTick.t < doubleTick.t && doubleTick.t < readTick.t, 'expected strict order single < double < read, got ' + JSON.stringify({ single: singleTick.t, double: doubleTick.t, read: readTick.t }));
    });

    test('tick timing scales with speed: at 2x, single/double gaps halve', () => {
      const { contacts, chats, settings } = fixture();
      const v = Parser.validate(SAMPLE_A, { contacts, chats, settings });
      const tl = Timeline.compile(v, { speed: 2 });
      const firstBubble = tl.events.find(e => e.type === 'bubble-in' && e.dir === 'out');
      const singleTick = tl.events.find(e => e.type === 'tick' && e.msgId === firstBubble.msgId && e.state === 'single');
      const doubleTick = tl.events.find(e => e.type === 'tick' && e.msgId === firstBubble.msgId && e.state === 'double');
      assert(Math.abs((singleTick.t - firstBubble.t) - 100) <= 15, 'expected single tick ~100ms after send at 2x speed, got ' + (singleTick.t - firstBubble.t) + 'ms');
      assert(Math.abs((doubleTick.t - firstBubble.t) - 450) <= 15, 'expected double tick ~450ms after send at 2x speed, got ' + (doubleTick.t - firstBubble.t) + 'ms');
    });

    test('two consecutive runs of the same script are fully independent (no leftover state)', () => {
      const { contacts, chats, settings } = fixture();
      const v = Parser.validate(SAMPLE_A, { contacts, chats, settings });
      assert(v.valid, 'fixture script should be valid: ' + JSON.stringify(v.errors));

      const run1 = Timeline.compile(v, { speed: settings.speed });
      const run2 = Timeline.compile(v, { speed: settings.speed });

      const bubbleCountRun1 = run1.events.filter(e => e.type === 'bubble-in').length;
      const bubbleCountRun2 = run2.events.filter(e => e.type === 'bubble-in').length;
      assert(bubbleCountRun1 === 4, 'expected 4 messages in run 1, got ' + bubbleCountRun1);
      assert(bubbleCountRun2 === 4, 'expected run 2 to have exactly one run\'s worth of messages (4), got ' + bubbleCountRun2 + ' — a leak would show 8');

      const run2Init = run2.events.find(e => e.type === 'init');
      assert(run2Init && run2Init.clock === '9:04 PM', 'expected run 2\'s clock to reset to @time (9:04 PM), got ' + (run2Init && run2Init.clock));
      assert(run2Init.t === 0, 'expected run 2\'s init event at t=0, got ' + run2Init.t);

      const run2Ticks = run2.events.filter(e => e.type === 'tick');
      assert(run2Ticks.length > 0, 'expected tick events to fire in run 2, got none');

      const run1MsgIds = run1.events.filter(e => e.type === 'bubble-in').map(e => e.msgId);
      const run2MsgIds = run2.events.filter(e => e.type === 'bubble-in').map(e => e.msgId);
      assert(JSON.stringify(run1MsgIds) === JSON.stringify(run2MsgIds), 'expected run 2 to reuse the same deterministic message ids as run 1 (m1, m2, ...), not accumulate new ones');
    });

    test('[voicenote]/[image] with a missing Media Bin file fails validation', () => {
      const { contacts, chats, settings } = fixture();
      const text = '@chat Kanha\n@self Montu\n[voicenote Kanha vn_missing.mp3]\n[image Montu meme_missing.jpg]';
      const v = Parser.validate(text, { contacts, chats, settings, mediaFilenames: ['vn_ep1.mp3'] });
      assert(v.valid === false, 'expected invalid');
      assert(v.errors.some(e => e.line === 3 && /media bin/i.test(e.message)), 'expected a Media Bin error on line 3, got: ' + JSON.stringify(v.errors));
      assert(v.errors.some(e => e.line === 4 && /media bin/i.test(e.message)), 'expected a Media Bin error on line 4, got: ' + JSON.stringify(v.errors));
    });

    test('[voicenote]/[image]/[deleted] validate and compile correctly when media exists', () => {
      const { contacts, chats, settings } = fixture();
      const text = '@chat Kanha\n@self Montu\n[voicenote Kanha vn_ep1.mp3]\n[image Montu meme1.jpg "lol"]\n[deleted Kanha]';
      const v = Parser.validate(text, { contacts, chats, settings, mediaFilenames: ['vn_ep1.mp3', 'meme1.jpg'] });
      assert(v.valid === true, 'expected valid, got errors: ' + JSON.stringify(v.errors));
      const tl = Timeline.compile(v, { speed: settings.speed });
      const bubbles = tl.events.filter(e => e.type === 'bubble-in');
      assert(bubbles[0].kind === 'voicenote' && bubbles[0].filename === 'vn_ep1.mp3', 'expected voicenote bubble with filename, got: ' + JSON.stringify(bubbles[0]));
      assert(bubbles[1].kind === 'image' && bubbles[1].filename === 'meme1.jpg' && bubbles[1].caption === 'lol', 'expected image bubble with filename+caption, got: ' + JSON.stringify(bubbles[1]));
      assert(bubbles[2].kind === 'deleted', 'expected deleted bubble, got: ' + JSON.stringify(bubbles[2]));
    });

    test('the next beat waits for a voicenote\'s real duration + 1s before continuing', () => {
      const { contacts, chats, settings } = fixture();
      const text = '@chat Kanha\n@self Montu\n[voicenote Montu vn_ep1.mp3]\nKANHA: hey';
      const v = Parser.validate(text, { contacts, chats, settings, mediaFilenames: ['vn_ep1.mp3'] });
      assert(v.valid, 'expected valid: ' + JSON.stringify(v.errors));

      const withoutDuration = Timeline.compile(v, { speed: 1 });
      const withDuration = Timeline.compile(v, { speed: 1, mediaDurations: { 'vn_ep1.mp3': 12 } });

      const vnBubbleNoDur = withoutDuration.events.find(e => e.type === 'bubble-in' && e.kind === 'voicenote');
      const nextTypingNoDur = withoutDuration.events.find(e => e.type === 'typing-on');
      const vnBubbleWithDur = withDuration.events.find(e => e.type === 'bubble-in' && e.kind === 'voicenote');
      const nextTypingWithDur = withDuration.events.find(e => e.type === 'typing-on');

      const gapWithoutDuration = nextTypingNoDur.t - vnBubbleNoDur.t;
      const gapWithDuration = nextTypingWithDur.t - vnBubbleWithDur.t;

      assert(gapWithDuration >= 13000, 'expected at least a 13s (12s clip + 1s buffer) gap before the next beat, got ' + gapWithDuration + 'ms');
      assert(gapWithDuration > gapWithoutDuration, 'expected the known-duration take to wait noticeably longer than the fallback default, got ' + gapWithDuration + 'ms vs ' + gapWithoutDuration + 'ms');
    });

    test('@open list is accepted and unknown @open values are rejected', () => {
      const { contacts, chats, settings } = fixture();
      const good = Parser.validate('@chat Kanha\n@self Montu\n@open list\nMONTU: hi', { contacts, chats, settings });
      assert(good.valid, 'expected @open list to validate: ' + JSON.stringify(good.errors));
      assert(good.header.open === 'list', 'expected header.open to be "list", got: ' + good.header.open);

      const bad = Parser.validate('@chat Kanha\n@self Montu\n@open grid\nMONTU: hi', { contacts, chats, settings });
      assert(bad.valid === false, 'expected invalid');
      assert(bad.errors.some(e => e.line === 3 && /@open only supports "list"/i.test(e.message)), 'expected an @open error on line 3, got: ' + JSON.stringify(bad.errors));
    });

    test('[delivered] forces a double-tick immediately', () => {
      const { contacts, chats, settings } = fixture();
      const text = '@chat Kanha\n@self Montu\nMONTU: hi\n[delivered]\nKANHA: hey';
      const v = Parser.validate(text, { contacts, chats, settings });
      assert(v.valid, 'expected valid: ' + JSON.stringify(v.errors));
      const tl = Timeline.compile(v, { speed: 1 });
      const bubble = tl.events.find(e => e.type === 'bubble-in' && e.dir === 'out');
      const doubleTick = tl.events.find(e => e.type === 'tick' && e.msgId === bubble.msgId && e.state === 'double');
      assert(!!doubleTick, 'expected a forced double tick');
      assert(doubleTick.t === bubble.t, 'expected [delivered] tick to fire immediately at bubble time, got ' + doubleTick.t + ' vs ' + bubble.t);
    });

    test('register lint: clean disciplined-voice lines produce zero warnings', () => {
      const { contacts, chats, settings } = fixture();
      const text = '@chat Kanha\n@self Montu\nKANHA: Saans lo, Montu. 😌';
      const v = Parser.validate(text, { contacts, chats, settings, registerLintContactId: 'c2' });
      assert(v.valid, 'expected valid: ' + JSON.stringify(v.errors));
      assert(v.warnings.length === 0, 'expected no lint warnings for a clean line, got: ' + JSON.stringify(v.warnings));
    });

    test('register lint: ALL-CAPS words on the disciplined voice warn but don\'t block Validate', () => {
      const { contacts, chats, settings } = fixture();
      const text = '@chat Kanha\n@self Montu\nKANHA: STOP right now';
      const v = Parser.validate(text, { contacts, chats, settings, registerLintContactId: 'c2' });
      assert(v.valid, 'lint warnings must never block Validate, got errors: ' + JSON.stringify(v.errors));
      assert(v.warnings.some(w => w.line === 3 && /ALL-CAPS/i.test(w.message)), 'expected an ALL-CAPS warning on line 3, got: ' + JSON.stringify(v.warnings));
    });

    test('register lint: more than one emoji warns', () => {
      const { contacts, chats, settings } = fixture();
      const text = '@chat Kanha\n@self Montu\nKANHA: Saans lo 😌🦚';
      const v = Parser.validate(text, { contacts, chats, settings, registerLintContactId: 'c2' });
      assert(v.valid, 'expected valid: ' + JSON.stringify(v.errors));
      assert(v.warnings.some(w => /more than one emoji/i.test(w.message)), 'expected a more-than-one-emoji warning, got: ' + JSON.stringify(v.warnings));
    });

    test('register lint: a disallowed emoji warns even if it\'s the only one', () => {
      const { contacts, chats, settings } = fixture();
      const text = '@chat Kanha\n@self Montu\nKANHA: Saans lo 😭';
      const v = Parser.validate(text, { contacts, chats, settings, registerLintContactId: 'c2' });
      assert(v.valid, 'expected valid: ' + JSON.stringify(v.errors));
      assert(v.warnings.some(w => /other than 😌 or 🦚/i.test(w.message)), 'expected a disallowed-emoji warning, got: ' + JSON.stringify(v.warnings));
    });

    test('register lint: more than 2 sentences or 120+ characters warns', () => {
      const { contacts, chats, settings } = fixture();
      const text = '@chat Kanha\n@self Montu\nKANHA: Ek. Do. Teen. Chaar.';
      const v = Parser.validate(text, { contacts, chats, settings, registerLintContactId: 'c2' });
      assert(v.valid, 'expected valid: ' + JSON.stringify(v.errors));
      assert(v.warnings.some(w => /more than 2 sentences/i.test(w.message)), 'expected a too-long warning, got: ' + JSON.stringify(v.warnings));
    });

    test('register lint: repeated punctuation warns', () => {
      const { contacts, chats, settings } = fixture();
      const text = '@chat Kanha\n@self Montu\nKANHA: Kya baat hai!!';
      const v = Parser.validate(text, { contacts, chats, settings, registerLintContactId: 'c2' });
      assert(v.valid, 'expected valid: ' + JSON.stringify(v.errors));
      assert(v.warnings.some(w => /repeated punctuation/i.test(w.message)), 'expected a repeated-punctuation warning, got: ' + JSON.stringify(v.warnings));
    });

    test('register lint: only applies to the designated disciplined voice, not other speakers', () => {
      const { contacts, chats, settings } = fixture();
      const text = '@chat Kanha\n@self Montu\nMONTU: STOP SCREAMING!! 😭😭😭';
      const v = Parser.validate(text, { contacts, chats, settings, registerLintContactId: 'c2' });
      assert(v.valid, 'expected valid: ' + JSON.stringify(v.errors));
      assert(v.warnings.length === 0, 'expected no warnings since Montu (not Kanha) sent the chaotic line, got: ' + JSON.stringify(v.warnings));
    });

    test('register lint: disabled entirely when no disciplined voice is configured', () => {
      const { contacts, chats, settings } = fixture();
      const text = '@chat Kanha\n@self Montu\nKANHA: STOP right now!!! 😭😭😭';
      const v = Parser.validate(text, { contacts, chats, settings });
      assert(v.valid, 'expected valid: ' + JSON.stringify(v.errors));
      assert(v.warnings.length === 0, 'expected no warnings when registerLintContactId is unset, got: ' + JSON.stringify(v.warnings));
    });

    test('mixed-script chat: Roman and Devanagari bubbles in the same chat compile with text preserved exactly', () => {
      const { contacts, chats, settings } = fixture();
      const romanLine = 'Saans lo, Montu. 😌';
      const devanagariLine = 'नंबर तेरो है, कीमत तेरी नाहीं। 🦚';
      const text = '@chat Kanha\n@self Montu\nKANHA: ' + romanLine + '\nMONTU: hi\nKANHA: ' + devanagariLine;
      const v = Parser.validate(text, { contacts, chats, settings });
      assert(v.valid, 'expected valid: ' + JSON.stringify(v.errors));
      const tl = Timeline.compile(v, { speed: 1 });
      const bubbles = tl.events.filter(e => e.type === 'bubble-in');
      assert(bubbles[0].text === romanLine, 'expected the Roman line to survive unchanged, got: ' + bubbles[0].text);
      assert(bubbles[2].text === devanagariLine, 'expected the Devanagari line to survive unchanged, got: ' + bubbles[2].text);
    });

    test('a 200-character Roman message validates and compiles without truncation', () => {
      const { contacts, chats, settings } = fixture();
      const longLine = 'ye ek bahut lamba message hai jo shayad screen ke bahar chala jaayega agar wrapping sahi se kaam nahi kar rahi to hume pata chal jaayega kyunki ye line kaafi lambi hai aur repeat ho rahi hai taaki 200 characters se zyada ho jaaye';
      assert(longLine.length >= 200, 'test setup: expected the fixture line to be at least 200 characters, got ' + longLine.length);
      const text = '@chat Kanha\n@self Montu\nMONTU: ' + longLine;
      const v = Parser.validate(text, { contacts, chats, settings });
      assert(v.valid, 'expected valid: ' + JSON.stringify(v.errors));
      const tl = Timeline.compile(v, { speed: 1 });
      const bubble = tl.events.find(e => e.type === 'bubble-in');
      assert(bubble.text === longLine && bubble.text.length === longLine.length, 'expected the full 200+ character line to survive uncut, got length ' + bubble.text.length);
      const typeChars = tl.events.filter(e => e.type === 'type-char');
      assert(typeChars.length === Array.from(longLine).length, 'expected one type-char event per character, got ' + typeChars.length + ' for ' + Array.from(longLine).length + ' characters');
    });

    test('runtime prediction: predicted total duration matches a hand-computed script exactly', () => {
      const { contacts, chats, settings } = fixture();
      const text = '@chat Kanha\n@self Montu\n[typing Kanha 2]\nKANHA: hi\n[pause 3]\n[typing Kanha 1.5]\nKANHA: bye';
      const v = Parser.validate(text, { contacts, chats, settings });
      assert(v.valid, 'expected valid: ' + JSON.stringify(v.errors));
      const tl = Timeline.compile(v, { speed: 1 });
      // Both messages are incoming with explicit [typing] overrides, so there's no
      // per-character jitter — the total is exactly computable: 2s typing + 0.2s gap +
      // 0.2s pop + 3s pause + 1.5s typing + 0.2s gap + 0.2s pop = 7.3s.
      assert(Math.abs(tl.durationMs - 7300) <= 5, 'expected durationMs to be ~7300ms, got ' + tl.durationMs);
    });

    test('runtime prediction: scales correctly with the speed multiplier', () => {
      const { contacts, chats, settings } = fixture();
      const text = '@chat Kanha\n@self Montu\n[typing Kanha 2]\nKANHA: hi\n[pause 3]\n[typing Kanha 1.5]\nKANHA: bye';
      const v = Parser.validate(text, { contacts, chats, settings });
      const at1x = Timeline.compile(v, { speed: 1 }).durationMs;
      const at2x = Timeline.compile(v, { speed: 2 }).durationMs;
      assert(Math.abs(at2x - at1x / 2) <= 5, 'expected 2x speed to roughly halve the runtime, got ' + at1x + 'ms -> ' + at2x + 'ms');
    });

    test('backup/restore: export payload round-trips through import unchanged', () => {
      const { contacts, chats, settings } = fixture();
      const scripts = [{ id: 's1', title: 'Episode 1', chatId: 'chat1', text: SAMPLE_A, updatedAt: '2026-08-01T00:00:00.000Z' }];
      const state = { contacts, chats, scripts, settings: Object.assign({}, Storage.DEFAULT_SETTINGS, settings) };
      const mediaEntries = [
        { filename: 'vn_ep1.mp3', mimeType: 'audio/mpeg', data: 'data:audio/mpeg;base64,ZmFrZWF1ZGlv', size: 12345 },
        { filename: 'meme1.jpg', mimeType: 'image/jpeg', data: 'data:image/jpeg;base64,ZmFrZWltYWdl', size: 6789 }
      ];

      const payload = Storage.buildExportPayload(state, mediaEntries, '2026-08-02T12:00:00.000Z');
      assert(payload._app === 'kanha-chat-studio' && payload._version === 2, 'expected app/version stamp on export');
      assert(payload.mediaBytes === 12345 + 6789, 'expected mediaBytes to sum entry sizes, got ' + payload.mediaBytes);

      const roundTripped = JSON.parse(JSON.stringify(payload));
      const { state: restoredState, media: restoredMedia } = Storage.parseImportPayload(roundTripped);

      assert(JSON.stringify(restoredState.contacts) === JSON.stringify(state.contacts), 'expected contacts to round-trip unchanged');
      assert(JSON.stringify(restoredState.chats) === JSON.stringify(state.chats), 'expected chats to round-trip unchanged');
      assert(JSON.stringify(restoredState.scripts) === JSON.stringify(state.scripts), 'expected scripts to round-trip unchanged');
      assert(restoredState.settings.selfContactId === state.settings.selfContactId, 'expected settings to round-trip unchanged');
      assert(restoredMedia.length === 2 && restoredMedia[0].filename === 'vn_ep1.mp3' && restoredMedia[1].filename === 'meme1.jpg', 'expected both media entries to round-trip, got: ' + JSON.stringify(restoredMedia));
    });

    test('backup/restore: import fills in missing settings with defaults', () => {
      const minimalBackup = { contacts: [], chats: [], scripts: [], settings: { appName: 'Custom Name' } };
      const { state } = Storage.parseImportPayload(minimalBackup);
      assert(state.settings.appName === 'Custom Name', 'expected explicit settings to be preserved');
      assert(state.settings.theme === Storage.DEFAULT_SETTINGS.theme, 'expected missing settings fields to fall back to defaults');
    });

    test('backup/restore: a backup with no media array imports with zero media (old Phase-1 backups)', () => {
      const oldBackup = { contacts: [{ id: 'c1', name: 'Montu' }], chats: [], scripts: [], settings: {} };
      const { media } = Storage.parseImportPayload(oldBackup);
      assert(Array.isArray(media) && media.length === 0, 'expected an empty media array for a backup with no media field');
    });

    test('backup/restore: malformed backups are rejected with a plain-language error', () => {
      let threw = false;
      try { Storage.parseImportPayload({ contacts: 'not-an-array' }); } catch (e) { threw = true; assert(/missing data/i.test(e.message), 'expected a plain-language error, got: ' + e.message); }
      assert(threw, 'expected malformed backup to throw');

      threw = false;
      try { Storage.parseImportPayload(null); } catch (e) { threw = true; assert(/not a valid Kanha Chat backup/i.test(e.message), 'expected a plain-language error, got: ' + e.message); }
      assert(threw, 'expected null input to throw');
    });

    return results;
  }

  const TestsCore = { runTests, SAMPLE_A, fixture };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TestsCore;
  } else {
    root.KC = root.KC || {};
    root.KC.TestsCore = TestsCore;
  }
})(typeof window !== 'undefined' ? window : globalThis);
