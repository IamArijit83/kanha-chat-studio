window.KC = window.KC || {};

KC.Performance = (function () {
  let wakeLock = null;

  function requestFullscreenAndWakeLock(el) {
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (req) req.call(el).catch(() => {});
    if ('wakeLock' in navigator) {
      navigator.wakeLock.request('screen').then(wl => { wakeLock = wl; }).catch(() => {});
    }
  }

  function releaseWakeLockAndFullscreen() {
    if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }

  function showCountdown(root, onDone) {
    const cd = document.createElement('div');
    cd.className = 'countdown-screen';
    cd.innerHTML = '<div class="countdown-number">3</div><div class="countdown-hint">Triple-tap anywhere during the performance to exit early.</div>';
    root.appendChild(cd);
    let n = 3;
    const numEl = cd.querySelector('.countdown-number');
    function tick() {
      n--;
      if (n <= 0) { cd.remove(); onDone(); return; }
      numEl.textContent = String(n);
      numEl.style.animation = 'none';
      void numEl.offsetWidth;
      numEl.style.animation = '';
      setTimeout(tick, 1000);
    }
    setTimeout(tick, 1000);
  }

  function showTakeCompleteBar(root, onRestart, onExit) {
    const bar = document.createElement('div');
    bar.className = 'take-complete-bar';
    bar.innerHTML =
      '<span>Take complete</span>' +
      '<button data-act="restart"><span class="icon">' + KC.Icons.restart + '</span>Restart</button>' +
      '<button data-act="exit"><span class="icon">' + KC.Icons.close + '</span>Exit</button>';
    root.appendChild(bar);
    bar.querySelector('[data-act="restart"]').onclick = () => { bar.remove(); onRestart(); };
    bar.querySelector('[data-act="exit"]').onclick = () => { bar.remove(); onExit(); };
  }

  function start(script, validated) {
    const chat = KC.state.chats.find(c => c.id === script.chatId);
    const selfId = KC.state.settings.selfContactId;
    const isGroup = chat.type === 'group';
    const otherId = isGroup ? null : chat.memberIds.find(id => id !== selfId);
    const contactsById = {};
    KC.state.contacts.forEach(c => { contactsById[c.id] = c; });

    const root = document.createElement('div');
    root.id = 'performance-root';
    root.className = 'performance-overlay';
    root.addEventListener('contextmenu', e => e.preventDefault());
    root.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
    document.body.appendChild(root);

    let stage = null;
    let exited = false;

    function onFullscreenChange() {
      if (!document.fullscreenElement && !exited) exit();
    }
    document.addEventListener('fullscreenchange', onFullscreenChange);

    function exit() {
      if (exited) return;
      exited = true;
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      if (stage) stage.destroy();
      releaseWakeLockAndFullscreen();
      root.remove();
    }

    function attachTripleTapExit() {
      let taps = [];
      root.addEventListener('pointerdown', () => {
        const now = performance.now();
        taps = taps.filter(t => now - t < 600);
        taps.push(now);
        if (taps.length >= 3) { taps = []; exit(); }
      }, { passive: true });
    }

    requestFullscreenAndWakeLock(document.documentElement);
    attachTripleTapExit();

    const stageContainer = document.createElement('div');
    stageContainer.style.cssText = 'position:absolute;inset:0;';
    root.appendChild(stageContainer);
    stage = KC.Stage.create(stageContainer);
    stage.setupChat({
      contactsById, selfId,
      isGroup,
      otherContact: isGroup ? null : contactsById[otherId],
      avatarType: chat.avatarType,
      avatarValue: chat.avatarValue,
      chatName: chat.name,
      clock: validated.header.time || KC.state.settings.clock,
      battery: validated.header.battery != null ? validated.header.battery : KC.state.settings.battery,
      fitMode: KC.state.settings.fitMode,
      textSize: KC.state.settings.stageTextSize,
      wallpaper: chat.wallpaper
    });

    let safeZoneEl = null;
    if (KC.state.settings.safeZoneOverlay) {
      const viewport = stageContainer.querySelector('.stage-viewport');
      safeZoneEl = KC.SafeZone.buildOverlay();
      viewport.appendChild(safeZoneEl);
    }

    showCountdown(root, async () => {
      if (safeZoneEl) { safeZoneEl.remove(); safeZoneEl = null; }
      if (exited) return;
      KC.Sound.resume();

      const mediaDurations = await KC.Storage.media.durations();
      if (exited) return;
      const tl = KC.Timeline.compile(validated, {
        speed: KC.state.settings.speed,
        battery: KC.state.settings.battery,
        clock: KC.state.settings.clock,
        network: KC.state.settings.network,
        appName: KC.state.settings.appName,
        mediaDurations
      });

      function runTimeline() {
        stage.play(tl, {
          rate: 1,
          onComplete: () => {
            if (exited) return;
            setTimeout(() => { if (!exited) showTakeCompleteBar(root, playTake, exit); }, 3000);
          }
        });
      }
      function playTake() {
        if (validated.header.open === 'list') {
          stage.showOpeningList({
            chats: KC.state.chats, targetChatId: chat.id, contactsById, selfId,
            appName: KC.state.settings.appName
          }, runTimeline);
        } else {
          runTimeline();
        }
      }
      playTake();
    });
  }

  return { start };
})();
