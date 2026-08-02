window.KC = window.KC || {};

KC.Stage = (function () {
  const KEYBOARD_ROWS = [
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
    ['z', 'x', 'c', 'v', 'b', 'n', 'm']
  ];

  const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  const SENDER_COLOR_PALETTE = ['#c0554e', '#3d7ea6', '#5a8f4f', '#a8763e', '#7a5ca6', '#4f9e94', '#b0538a', '#5c6bc0'];
  function senderColor(name) {
    let h = 0;
    for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) | 0;
    return SENDER_COLOR_PALETTE[Math.abs(h) % SENDER_COLOR_PALETTE.length];
  }

  function create(root) {
    let tickState = {};
    let events = [];
    let idx = 0;
    let rafId = null;
    let startPerf = 0;
    let elapsedAtPause = 0;
    let running = false;
    let rate = 1;
    let compiledSpeed = 1;
    let onEventCb = null;
    let onCompleteCb = null;
    let contactsById = {};
    let selfId = null;
    let isGroup = false;
    let keyboardVisible = false;
    let inputBuffer = '';
    let lastStatusLabel = 'online';
    let presenceFadeTimer = null;
    let pendingUiTimers = [];
    let voicenoteStoppers = [];

    root.innerHTML =
      '<div class="stage-viewport">' +
      '  <div class="stage-statusbar">' +
      '    <span class="clock">9:04</span>' +
      '    <span class="right"><span class="icon signal">' + KC.Icons.signal + '</span><span class="icon wifi">' + KC.Icons.wifi + '</span><span class="batt-pct">39%</span><span class="icon battery">' + KC.Icons.battery + '</span></span>' +
      '  </div>' +
      '  <div class="stage-header">' +
      '    <span class="back icon">' + KC.Icons.back + '</span>' +
      '    <div class="avatar"></div>' +
      '    <div class="who"><div class="name"></div><div class="presence"></div></div>' +
      '    <div class="actions"><span class="icon">' + KC.Icons.call + '</span><span class="icon">' + KC.Icons.menuDots + '</span></div>' +
      '  </div>' +
      '  <div class="stage-body"></div>' +
      '  <div class="stage-inputbar">' +
      '    <div class="stage-inputfield"><span class="txt"></span><span class="caret"></span></div>' +
      '    <div class="stage-send"><span class="icon">' + KC.Icons.send + '</span></div>' +
      '  </div>' +
      '  <div class="stage-keyboard"></div>' +
      '</div>';

    const viewport = root.querySelector('.stage-viewport');
    const body = root.querySelector('.stage-body');
    const statusClock = root.querySelector('.stage-statusbar .clock');
    const battPct = root.querySelector('.batt-pct');
    const headerAvatar = root.querySelector('.stage-header .avatar');
    const headerName = root.querySelector('.stage-header .name');
    const headerPresence = root.querySelector('.stage-header .presence');
    const inputField = root.querySelector('.stage-inputfield .txt');
    const sendBtn = root.querySelector('.stage-send');
    const keyboardEl = root.querySelector('.stage-keyboard');

    const keyMap = {};
    KEYBOARD_ROWS.forEach(row => {
      const rowEl = document.createElement('div');
      rowEl.className = 'kb-row';
      row.forEach(k => {
        const key = document.createElement('div');
        key.className = 'kb-key';
        key.textContent = k;
        keyMap[k] = key;
        rowEl.appendChild(key);
      });
      keyboardEl.appendChild(rowEl);
    });
    const bottomRow = document.createElement('div');
    bottomRow.className = 'kb-row';
    const emojiKey = document.createElement('div');
    emojiKey.className = 'kb-key wide'; emojiKey.textContent = '😊';
    const spaceKey = document.createElement('div');
    spaceKey.className = 'kb-key wide'; spaceKey.textContent = 'space';
    keyMap[' '] = spaceKey;
    bottomRow.appendChild(emojiKey);
    bottomRow.appendChild(spaceKey);
    keyboardEl.appendChild(bottomRow);

    function scrollToBottom() {
      body.scrollTop = body.scrollHeight;
    }

    function avatarHtml(contact) {
      if (!contact) return '';
      if (contact.avatarType === 'morpankh') return KC.Icons.morpankh;
      if (contact.avatarType === 'emoji') return contact.avatarValue || '🙂';
      if (contact.avatarType === 'image' && contact.avatarValue) return '<img src="' + contact.avatarValue + '" alt="">';
      return contact.name ? contact.name[0].toUpperCase() : '?';
    }

    function setPresence(text) {
      if (presenceFadeTimer) clearTimeout(presenceFadeTimer);
      headerPresence.style.opacity = 0;
      presenceFadeTimer = setTimeout(() => {
        headerPresence.textContent = text;
        headerPresence.style.opacity = 1;
        presenceFadeTimer = null;
      }, 150);
    }

    function clearPendingUiTimers() {
      if (presenceFadeTimer) { clearTimeout(presenceFadeTimer); presenceFadeTimer = null; }
      pendingUiTimers.forEach(id => clearTimeout(id));
      pendingUiTimers = [];
      voicenoteStoppers.forEach(stop => stop());
      voicenoteStoppers = [];
    }

    function setupChat(meta) {
      contactsById = meta.contactsById || {};
      selfId = meta.selfId;
      isGroup = !!meta.isGroup;
      const other = meta.otherContact;
      headerName.textContent = meta.chatName || (other ? other.name : '');
      if (isGroup) {
        headerAvatar.innerHTML = avatarHtml({ avatarType: meta.avatarType, avatarValue: meta.avatarValue });
      } else {
        headerAvatar.innerHTML = other ? avatarHtml(other) : '';
      }
      lastStatusLabel = 'online';
      setPresence(lastStatusLabel);
      statusClock.textContent = meta.clock || '9:04';
      battPct.textContent = (meta.battery != null ? meta.battery : 39) + '%';
      body.innerHTML = '';
      root.className = 'stage-root ' + (meta.fitMode === 'frame916' ? 'frame916' : '') + ' stage-textsize-' + (meta.textSize || 'large');
      if (meta.wallpaper && meta.wallpaper.startsWith('#')) {
        body.style.backgroundImage = 'none';
        body.style.backgroundColor = meta.wallpaper;
      } else if (meta.wallpaper === 'none') {
        body.style.backgroundImage = 'none';
        body.style.backgroundColor = 'var(--kc-surface-bg)';
      } else {
        body.style.backgroundImage = '';
        body.style.backgroundColor = '';
      }
    }

    function showOpeningList(opts, onDone) {
      const overlay = document.createElement('div');
      overlay.className = 'opening-list';

      function rowFor(chat) {
        const name = escapeHtml(chat.name);
        let rowAvatar;
        if (chat.type === 'group') {
          rowAvatar = avatarHtml({ avatarType: chat.avatarType, avatarValue: chat.avatarValue });
        } else {
          const otherId = chat.memberIds.find(id => id !== opts.selfId);
          const other = opts.contactsById[otherId];
          rowAvatar = other ? avatarHtml(other) : '?';
        }
        const isTarget = chat.id === opts.targetChatId;
        return (
          '<div class="opening-row' + (isTarget ? ' unread' : '') + '" data-chatid="' + chat.id + '">' +
          '<div class="avatar">' + rowAvatar + '</div>' +
          '<div class="meta"><div class="name">' + name + '</div><div class="preview">' + (isTarget ? 'New message' : 'Tap to open') + '</div></div>' +
          '<div class="side"><span class="time">' + (isTarget ? 'now' : '') + '</span>' + (isTarget ? '<span class="badge">1</span>' : '') + '</div>' +
          '</div>'
        );
      }

      overlay.innerHTML =
        '<div class="opening-header">' + escapeHtml(opts.appName || 'Kanha Chat') + '</div>' +
        '<div class="opening-rows">' + opts.chats.map(rowFor).join('') + '</div>';
      viewport.appendChild(overlay);

      setTimeout(() => {
        const targetRow = overlay.querySelector('[data-chatid="' + opts.targetChatId + '"]');
        if (targetRow) targetRow.classList.add('tapping');
        setTimeout(() => {
          overlay.classList.add('leaving');
          setTimeout(() => {
            overlay.remove();
            onDone();
          }, 300);
        }, 220);
      }, 1600);
    }

    function pulseKey(ch) {
      const lower = ch.toLowerCase();
      let key = keyMap[lower];
      if (!key && EMOJI_RE.test(ch)) key = emojiKey;
      if (key) {
        key.classList.add('pulse');
        pendingUiTimers.push(setTimeout(() => key.classList.remove('pulse'), 110));
      } else {
        keyboardEl.classList.add('shimmer-flash');
        pendingUiTimers.push(setTimeout(() => keyboardEl.classList.remove('shimmer-flash'), 110));
      }
    }

    function showKeyboard() {
      keyboardEl.classList.add('up');
      keyboardVisible = true;
    }
    function hideKeyboard() {
      keyboardEl.classList.remove('up');
      keyboardVisible = false;
    }

    function tickIcon(state) {
      return state === 'double' || state === 'read' ? KC.Icons.tickDouble : KC.Icons.tickSingle;
    }

    function formatDuration(seconds) {
      const s = Math.max(0, Math.round(seconds));
      return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    }

    function buildVoicenoteContent(ev) {
      const wrap = document.createElement('span');
      wrap.className = 'voicenote';
      const playBtn = document.createElement('span');
      playBtn.className = 'vn-play';
      playBtn.innerHTML = '<span class="icon">' + KC.Icons.play + '</span>';
      const wave = document.createElement('span');
      wave.className = 'vn-wave';
      const bars = [];
      for (let i = 0; i < 18; i++) {
        const bar = document.createElement('span');
        bar.className = 'bar';
        bar.style.height = (6 + Math.round(Math.abs(Math.sin(i * 1.7)) * 14)) + 'px';
        wave.appendChild(bar);
        bars.push(bar);
      }
      const dur = document.createElement('span');
      dur.className = 'vn-duration';
      dur.textContent = '…';
      wrap.appendChild(playBtn);
      wrap.appendChild(wave);
      wrap.appendChild(dur);

      let audioBuffer = null;
      let progressRaf = null;
      let currentSource = null;
      let isPlaying = false;
      let resumeFromSec = 0;
      let playStartedAt = 0;
      let playRate = 1;

      function setIcon() {
        playBtn.innerHTML = '<span class="icon">' + (isPlaying ? KC.Icons.pause : KC.Icons.play) + '</span>';
      }

      function resetVisual() {
        if (progressRaf) cancelAnimationFrame(progressRaf);
        progressRaf = null;
        isPlaying = false;
        resumeFromSec = 0;
        setIcon();
        bars.forEach(b => b.classList.remove('played'));
      }
      voicenoteStoppers.push(resetVisual);

      function startPlayback() {
        if (!audioBuffer) return;
        playRate = compiledSpeed * rate;
        const segmentStartSec = resumeFromSec;
        const totalPlaybackMs = (audioBuffer.duration / playRate) * 1000;
        const alreadyPlayedMs = (segmentStartSec / playRate) * 1000;
        playStartedAt = performance.now();
        isPlaying = true;
        setIcon();
        currentSource = KC.Sound.playBuffer(audioBuffer, {
          rate: playRate,
          offset: segmentStartSec,
          onEnded: () => { if (isPlaying) resetVisual(); }
        });

        function tick(now) {
          if (!isPlaying) return;
          const progress = Math.min(1, (alreadyPlayedMs + (now - playStartedAt)) / totalPlaybackMs);
          const playedCount = Math.floor(progress * bars.length);
          bars.forEach((b, i) => b.classList.toggle('played', i < playedCount));
          progressRaf = progress < 1 ? requestAnimationFrame(tick) : null;
        }
        progressRaf = requestAnimationFrame(tick);
      }

      function pausePlayback() {
        if (!isPlaying) return;
        const elapsedRealSec = (performance.now() - playStartedAt) / 1000;
        resumeFromSec = Math.min(audioBuffer.duration, resumeFromSec + elapsedRealSec * playRate);
        isPlaying = false;
        if (progressRaf) cancelAnimationFrame(progressRaf);
        progressRaf = null;
        setIcon();
        if (currentSource) { try { currentSource.stop(); } catch (e) { /* already stopped */ } }
      }

      playBtn.onclick = () => {
        playBtn.classList.add('tap');
        pendingUiTimers.push(setTimeout(() => playBtn.classList.remove('tap'), 130));
        if (isPlaying) pausePlayback(); else startPlayback();
      };

      KC.Storage.media.get(ev.filename).then(rec => {
        if (!rec) { dur.textContent = '⚠️'; return; }
        return KC.Sound.decodeBlob(rec.blob).then(buf => {
          audioBuffer = buf;
          dur.textContent = formatDuration(buf.duration / (compiledSpeed * rate));
          startPlayback();
        });
      }).catch(() => { dur.textContent = '⚠️'; });

      return wrap;
    }

    function buildImageContent(ev) {
      const wrap = document.createElement('span');
      wrap.className = 'image-bubble';
      const img = document.createElement('img');
      img.alt = ev.caption || 'image';
      wrap.appendChild(img);
      if (ev.caption) {
        const cap = document.createElement('span');
        cap.className = 'image-caption text';
        cap.textContent = ev.caption;
        wrap.appendChild(cap);
      }
      KC.Storage.media.get(ev.filename).then(rec => {
        if (!rec) return;
        img.src = URL.createObjectURL(rec.blob);
      }).catch(() => {});
      return wrap;
    }

    function appendBubble(ev) {
      const row = document.createElement('div');
      row.className = 'bubble-row ' + ev.dir + (isGroup ? ' group' : '');
      const sender = isGroup && ev.dir === 'in' ? contactsById[ev.who] : null;
      if (isGroup && ev.dir === 'in') {
        const mini = document.createElement('div');
        mini.className = 'mini-avatar';
        mini.innerHTML = sender ? avatarHtml(sender) : '?';
        row.appendChild(mini);
      }
      const bubble = document.createElement('div');
      bubble.className = 'bubble ' + ev.dir;
      bubble.setAttribute('data-msgid', ev.msgId);
      if (sender) {
        const senderEl = document.createElement('span');
        senderEl.className = 'sender';
        senderEl.textContent = sender.name;
        senderEl.style.color = senderColor(sender.name);
        bubble.appendChild(senderEl);
      }
      const kind = ev.kind || 'message';
      if (kind === 'deleted') {
        const textEl = document.createElement('span');
        textEl.className = 'text deleted-text';
        textEl.textContent = 'This message was deleted';
        bubble.appendChild(textEl);
      } else if (kind === 'voicenote') {
        bubble.appendChild(buildVoicenoteContent(ev));
      } else if (kind === 'image') {
        bubble.appendChild(buildImageContent(ev));
      } else {
        const textEl = document.createElement('span');
        textEl.className = 'text';
        textEl.textContent = ev.text;
        bubble.appendChild(textEl);
      }
      const meta = document.createElement('span');
      meta.className = 'meta';
      const timeSpan = document.createElement('span');
      timeSpan.className = 'time';
      timeSpan.textContent = ev.clock || '';
      meta.appendChild(timeSpan);
      if (ev.dir === 'out') {
        const ticks = document.createElement('span');
        ticks.className = 'ticks';
        ticks.innerHTML = KC.Icons.tickSingle;
        meta.appendChild(ticks);
        tickState[ev.msgId] = 0;
      }
      bubble.appendChild(meta);
      row.appendChild(bubble);
      body.appendChild(row);
      requestAnimationFrame(() => bubble.classList.add('show'));
      scrollToBottom();
    }

    function applyTick(msgId, state) {
      const rank = KC.Timeline.TICK_RANK[state] || 0;
      if ((tickState[msgId] || 0) >= rank) return;
      tickState[msgId] = rank;
      const bubble = body.querySelector('.bubble[data-msgid="' + msgId + '"]');
      if (!bubble) return;
      const ticks = bubble.querySelector('.ticks');
      if (!ticks) return;
      ticks.innerHTML = tickIcon(state);
      ticks.classList.toggle('read', state === 'read');
    }

    function appendDateChip(text) {
      const div = document.createElement('div');
      div.className = 'date-chip';
      const span = document.createElement('span');
      span.textContent = text;
      div.appendChild(span);
      body.appendChild(div);
      scrollToBottom();
    }

    function appendSystemChip(text) {
      const div = document.createElement('div');
      div.className = 'system-chip';
      const span = document.createElement('span');
      span.textContent = text;
      div.appendChild(span);
      body.appendChild(div);
      scrollToBottom();
    }

    function presenceLabel(who, state, detail) {
      if (state === 'online') return 'online';
      if (state === 'offline') return 'offline';
      if (state === 'lastseen') return 'last seen today at ' + detail;
      return '';
    }

    function handleEvent(ev) {
      switch (ev.type) {
        case 'init':
          statusClock.textContent = ev.clock;
          battPct.textContent = ev.battery + '%';
          break;
        case 'date':
          appendDateChip(ev.text);
          break;
        case 'system':
          appendSystemChip(ev.text);
          break;
        case 'status':
          lastStatusLabel = presenceLabel(ev.who, ev.state, ev.detail);
          setPresence(lastStatusLabel);
          break;
        case 'keyboard-show':
          showKeyboard();
          inputBuffer = '';
          inputField.textContent = '';
          break;
        case 'type-char':
          inputBuffer += ev.char;
          inputField.textContent = inputBuffer;
          pulseKey(ev.char);
          KC.Sound.play('keytick');
          break;
        case 'send-tap':
          sendBtn.classList.add('tap');
          pendingUiTimers.push(setTimeout(() => sendBtn.classList.remove('tap'), 130));
          KC.Sound.play('send');
          inputBuffer = '';
          inputField.textContent = '';
          break;
        case 'bubble-in':
          if (ev.dir === 'in') { hideKeyboard(); KC.Sound.play('receive'); }
          appendBubble(ev);
          break;
        case 'tick':
          applyTick(ev.msgId, ev.state);
          break;
        case 'typing-on': {
          hideKeyboard();
          const typer = contactsById[ev.who];
          setPresence(isGroup && typer ? typer.name + ' is typing…' : 'typing…');
          break;
        }
        case 'typing-off':
          setPresence(lastStatusLabel);
          break;
        case 'end':
          hideKeyboard();
          break;
      }
      if (onEventCb) onEventCb(ev);
    }

    function loop(now) {
      const elapsed = (now - startPerf) * rate;
      while (idx < events.length && events[idx].t <= elapsed) {
        handleEvent(events[idx]);
        idx++;
      }
      if (idx < events.length) {
        rafId = requestAnimationFrame(loop);
      } else {
        running = false;
        if (onCompleteCb) onCompleteCb();
      }
    }

    function play(timelineResult, opts) {
      opts = opts || {};
      stop();
      clearPendingUiTimers();
      KC.Sound.stopAllMedia();
      body.innerHTML = '';
      body.scrollTop = 0;
      tickState = {};
      lastStatusLabel = 'online';
      headerPresence.textContent = 'online';
      headerPresence.style.opacity = 1;
      hideKeyboard();
      inputBuffer = '';
      inputField.textContent = '';
      sendBtn.classList.remove('tap');

      events = timelineResult.events;
      idx = 0;
      const initEvent = events.find(e => e.type === 'init');
      if (initEvent) {
        statusClock.textContent = initEvent.clock;
        battPct.textContent = initEvent.battery + '%';
      }

      rate = opts.rate || 1;
      compiledSpeed = timelineResult.speed || 1;
      onEventCb = opts.onEvent || null;
      onCompleteCb = opts.onComplete || null;
      running = true;
      startPerf = performance.now();
      rafId = requestAnimationFrame(loop);
    }

    function pause() {
      if (!running) return;
      cancelAnimationFrame(rafId);
      elapsedAtPause = (performance.now() - startPerf) * rate;
      running = false;
    }

    function resume() {
      if (running) return;
      startPerf = performance.now() - elapsedAtPause / rate;
      running = true;
      rafId = requestAnimationFrame(loop);
    }

    function stop() {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = null;
      running = false;
      idx = 0;
      elapsedAtPause = 0;
    }

    function destroy() {
      stop();
      clearPendingUiTimers();
      KC.Sound.stopAllMedia();
      root.innerHTML = '';
    }

    return { setupChat, showOpeningList, play, pause, resume, stop, destroy };
  }

  return { create };
})();
