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
    'KANHA: पहले साँस लो मोंटू 😌',
    '[pause 1]',
    'KANHA: नंबर तुम्हारा है, कीमत तुम्हारी नहीं। 🦚'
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
      { id: 'c2', name: 'Kanha', about: '', avatarType: 'emoji', avatarValue: '🐦' },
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

  function runTests(Parser, Timeline) {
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
