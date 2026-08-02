(function (root) {
  const KEY_CHAR_RATE = 9;
  const KEY_JITTER = 0.10;
  const SEND_RIPPLE = 0.12;
  const BUBBLE_IN = 0.18;
  const TICK_SINGLE_DELAY = 0.2;
  const TICK_DOUBLE_DELAY = 0.9;
  const INCOMING_GAP_AFTER_TYPING = 0.2;
  const INCOMING_POP = 0.2;
  const TYPING_CHAR_RATE = 0.055;
  const TYPING_MIN = 0.9;
  const TYPING_MAX = 3.5;
  const NON_TEXT_TYPING_DEFAULT = 1.2;
  const COMPOSE_BEAT = 0.6;
  const VOICENOTE_TAIL_SECONDS = 1;
  const FAKE_CLOCK_SECONDS_PER_MINUTE = 45;
  const TICK_RANK = { single: 1, double: 2, read: 3 };

  function xmur3(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    return function () {
      h = Math.imul(h ^ (h >>> 16), 2246822519);
      h = Math.imul(h ^ (h >>> 13), 3266489917);
      h ^= h >>> 16;
      return h >>> 0;
    };
  }

  function mulberry32(seed) {
    let a = seed;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }

  function parseTimeToMinutes(hhmm) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || '21:04');
    if (!m) return 21 * 60 + 4;
    return Number(m[1]) * 60 + Number(m[2]);
  }

  function minutesToLabel(mins) {
    mins = ((mins % 1440) + 1440) % 1440;
    let h = Math.floor(mins / 60);
    const m = Math.floor(mins % 60);
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12; if (h === 0) h = 12;
    return h + ':' + String(m).padStart(2, '0') + ' ' + ampm;
  }

  function compile(validated, opts) {
    if (!validated || !validated.valid) throw new Error('Cannot compile an invalid script.');
    opts = opts || {};
    const settingsSpeed = opts.speed || 1;
    const speed = validated.header.speed || settingsSpeed;
    const startBattery = validated.header.battery != null ? validated.header.battery : (opts.battery != null ? opts.battery : 39);
    const startClockMin = parseTimeToMinutes(validated.header.time || opts.clock);
    const selfId = validated.selfContact.id;
    const mediaDurations = opts.mediaDurations || {};

    const rng = mulberry32(xmur3(validated.rawText || '')());
    let t = 0;
    const events = [];
    let msgCounter = 0;

    function emit(type, payload) {
      events.push(Object.assign({ t: Math.round(t), type }, payload || {}));
    }
    function emitAt(at, type, payload) {
      events.push(Object.assign({ t: Math.round(Math.max(0, at)), type }, payload || {}));
    }
    function addTime(sec) { t += (sec / speed) * 1000; }
    function clockLabel() { return minutesToLabel(startClockMin + (t / 1000) / FAKE_CLOCK_SECONDS_PER_MINUTE); }

    emit('init', {
      clock: minutesToLabel(startClockMin),
      battery: startBattery,
      network: opts.network || 'wifi',
      appName: opts.appName || 'Kanha Chat',
      chatName: validated.resolvedChat.name,
      selfId
    });

    let pendingOutgoing = [];
    let typingOverride = null;
    let notype = false;

    function flushAutoRead(atTime) {
      pendingOutgoing.forEach(m => emitAt(atTime, 'tick', { msgId: m.id, state: 'read' }));
      pendingOutgoing = [];
    }

    function voicenoteHoldSeconds(kind, extraPayload) {
      if (kind !== 'voicenote') return 0;
      const duration = mediaDurations[extraPayload.filename];
      return duration != null ? duration + VOICENOTE_TAIL_SECONDS : 0;
    }

    function emitTurn(st, kind, extraPayload) {
      const isSelf = st.who.toLowerCase() === validated.selfContact.name.toLowerCase();
      const msgId = 'm' + (++msgCounter);
      const chars = kind === 'message' ? Array.from(st.text) : [];

      if (isSelf) {
        emit('keyboard-show', {});
        if (chars.length) {
          chars.forEach((ch, i) => {
            const jitter = 1 + (rng() * 2 - 1) * KEY_JITTER;
            addTime((1 / KEY_CHAR_RATE) * jitter);
            emit('type-char', { char: ch, index: i, total: chars.length, msgId });
          });
        } else {
          addTime(COMPOSE_BEAT);
        }
        addTime(SEND_RIPPLE);
        emit('send-tap', { msgId });
        addTime(BUBBLE_IN);
        emit('bubble-in', Object.assign({ msgId, who: selfId, dir: 'out', kind, clock: clockLabel() }, extraPayload));

        const bubbleT = t;
        emitAt(bubbleT + (TICK_SINGLE_DELAY / speed) * 1000, 'tick', { msgId, state: 'single' });
        emitAt(bubbleT + (TICK_DOUBLE_DELAY / speed) * 1000, 'tick', { msgId, state: 'double' });
        pendingOutgoing.push({ id: msgId, state: 'single' });
        addTime(voicenoteHoldSeconds(kind, extraPayload));
      } else {
        const member = validated.members.find(m => m.name.toLowerCase() === st.who.toLowerCase());
        const whoId = member ? member.id : st.who;
        let typingSeconds;
        if (notype) {
          typingSeconds = 0;
        } else if (typingOverride && typingOverride.who.toLowerCase() === st.who.toLowerCase()) {
          typingSeconds = typingOverride.seconds;
        } else if (chars.length) {
          typingSeconds = clamp(chars.length * TYPING_CHAR_RATE, TYPING_MIN, TYPING_MAX);
        } else {
          typingSeconds = NON_TEXT_TYPING_DEFAULT;
        }

        if (typingSeconds > 0) {
          emit('typing-on', { who: whoId });
          flushAutoRead(t);
          addTime(typingSeconds);
          emit('typing-off', { who: whoId });
          addTime(INCOMING_GAP_AFTER_TYPING);
        } else {
          flushAutoRead(t);
        }

        emit('bubble-in', Object.assign({ msgId, who: whoId, dir: 'in', kind, clock: clockLabel() }, extraPayload));
        addTime(voicenoteHoldSeconds(kind, extraPayload));
        addTime(INCOMING_POP);
      }

      typingOverride = null;
      notype = false;
    }

    validated.statements.forEach(st => {
      switch (st.type) {
        case 'pause':
          addTime(st.seconds);
          break;
        case 'date':
          emit('date', { text: st.text });
          break;
        case 'system':
          emit('system', { text: st.text });
          break;
        case 'status':
          emit('status', { who: st.who, state: st.state, detail: st.detail });
          break;
        case 'seen':
          flushAutoRead(t);
          break;
        case 'delivered':
          pendingOutgoing.forEach(m => { if (m.state === 'single') { emit('tick', { msgId: m.id, state: 'double' }); m.state = 'double'; } });
          break;
        case 'typing':
          typingOverride = { who: st.who, seconds: st.seconds };
          break;
        case 'notype':
          notype = true;
          break;
        case 'message':
          emitTurn(st, 'message', { text: st.text });
          break;
        case 'voicenote':
          emitTurn(st, 'voicenote', { filename: st.filename });
          break;
        case 'image':
          emitTurn(st, 'image', { filename: st.filename, caption: st.caption });
          break;
        case 'deleted':
          emitTurn(st, 'deleted', {});
          break;
      }
    });

    emit('end', {});
    events.sort((a, b) => a.t - b.t);

    const durationMs = events.reduce((mx, e) => Math.max(mx, e.t), 0);
    return { events, durationMs, speed, tickRank: TICK_RANK };
  }

  const Timeline = { compile, TICK_RANK };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Timeline;
  } else {
    root.KC = root.KC || {};
    root.KC.Timeline = Timeline;
  }
})(typeof window !== 'undefined' ? window : globalThis);
