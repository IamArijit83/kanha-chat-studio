window.KC = window.KC || {};

KC.Settings = (function () {
  const TICK_PRESETS = [
    { id: 'default', label: 'Theme default' },
    { id: '#e8b93f', label: 'Gold' },
    { id: '#2f80c8', label: 'Blue' },
    { id: '#7fbf5f', label: 'Green' },
    { id: '#c76b9a', label: 'Rose' }
  ];

  function field(labelText, innerHtml) {
    return '<div class="field"><label>' + labelText + '</label>' + innerHtml + '</div>';
  }

  function chipRow(id, options, selected) {
    return '<div class="chip-row" id="' + id + '">' +
      options.map(o => '<span class="chip' + (o.id === selected ? ' selected' : '') + '" data-id="' + o.id + '">' + o.label + '</span>').join('') +
      '</div>';
  }

  function save() {
    KC.persist();
    KC.App.applyTheme();
    KC.Sound.setVolume(KC.state.settings.volume);
    KC.Sound.setToggles(KC.state.settings.soundToggles);
  }

  const SIZE_WARNING_BYTES = 20 * 1024 * 1024;

  async function backupNow() {
    KC.toast('Preparing backup…');
    const data = await KC.Storage.exportAll(KC.state);
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = 'kanha-chat-backup-' + stamp + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);

    KC.state.settings.lastBackupAt = new Date().toISOString();
    KC.persist();

    if (blob.size > SIZE_WARNING_BYTES) {
      KC.toast('Backup downloaded (' + Math.round(blob.size / 1024 / 1024) + ' MB) — that\'s a large file because of your media. Make sure you have somewhere with enough space to keep it.', 'warn');
    } else {
      KC.toast('Backup file downloaded.');
    }
    if (KC.currentTab === 'scripts' && KC.Scripts) KC.Scripts.render();
  }

  function doImport(file) {
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const json = JSON.parse(e.target.result);
        KC.toast('Restoring backup…');
        KC.state = await KC.Storage.importAll(json);
        KC.App.applyTheme();
        KC.Sound.setVolume(KC.state.settings.volume);
        KC.Sound.setToggles(KC.state.settings.soundToggles);
        render();
        KC.toast('Backup restored successfully.');
      } catch (err) {
        KC.toast(err.message || 'Could not read that backup file.', 'error');
      }
    };
    reader.readAsText(file);
  }

  async function doReset() {
    const first = await KC.UI.confirmSheet('Reset app?', 'This deletes every cast member, chat, and script on this device. This can\'t be undone.', { danger: true, okLabel: 'Continue' });
    if (!first) return;
    const second = await KC.UI.confirmSheet('Are you absolutely sure?', 'Consider exporting a backup first. This is your last chance to back out.', { danger: true, okLabel: 'Yes, reset everything' });
    if (!second) return;
    KC.Storage.resetAll();
    location.reload();
  }

  function render() {
    const panel = document.getElementById('panel-settings');
    const s = KC.state.settings;

    panel.innerHTML =
      '<div class="section-title">App</div>' +
      field('App display name', '<input type="text" id="set-appname" maxlength="24">') +

      '<div class="section-title">Look</div>' +
      field('Theme', chipRow('theme-picker', [{ id: 'morpankh', label: 'Morpankh' }, { id: 'classic', label: 'Classic Green' }], s.theme)) +
      field('Stage text size', chipRow('textsize-picker', [{ id: 'normal', label: 'Normal' }, { id: 'large', label: 'Large' }], s.stageTextSize)) +
      field('Tick accent color', chipRow('tick-picker', TICK_PRESETS, s.tickColor)) +

      '<div class="section-title">Playback</div>' +
      field('Global speed: <span id="speed-val">' + s.speed + '×</span>', '<input type="range" id="set-speed" min="0.5" max="2" step="0.05" style="width:100%;">') +
      field('Master volume: <span id="vol-val">' + Math.round(s.volume * 100) + '%</span>', '<input type="range" id="set-volume" min="0" max="1" step="0.01" style="width:100%;">') +
      '<div class="field"><label>Sounds</label><div class="chip-row" id="sound-toggles">' +
      ['send', 'receive', 'keytick', 'error'].map(k => '<span class="chip' + (s.soundToggles[k] ? ' selected' : '') + '" data-key="' + k + '">' + k + '</span>').join('') +
      '</div></div>' +

      '<div class="section-title">Register Lint</div>' +
      field('Disciplined voice', chipRow('voice-picker', [{ id: '', label: 'None' }].concat(KC.state.contacts.map(c => ({ id: c.id, label: c.name }))), s.disciplinedVoiceId || '')) +
      '<p class="hint" style="margin-top:-6px;">On Validate, this character\'s lines get gentle warnings (never errors) for ALL-CAPS, extra emoji, long lines, or repeated punctuation — a nudge to keep their voice consistent.</p>' +

      '<div class="section-title">Fake status bar</div>' +
      '<div class="field-row">' +
      field('Clock', '<input type="time" id="set-clock">') +
      field('Battery %', '<input type="number" id="set-battery" min="0" max="100">') +
      '</div>' +
      field('Network icon', chipRow('network-picker', [{ id: 'wifi', label: 'Wi-Fi' }, { id: '4g', label: '4G' }, { id: '5g', label: '5G' }], s.network)) +

      '<div class="section-title">Recording</div>' +
      field('Stage fit mode', chipRow('fitmode-picker', [{ id: 'fill', label: 'Fill screen' }, { id: 'frame916', label: 'Frame 9:16' }], s.fitMode)) +
      field('Safe-zone overlay', chipRow('safezone-picker', [{ id: 'off', label: 'Off' }, { id: 'on', label: 'On' }], s.safeZoneOverlay ? 'on' : 'off')) +
      '<p class="hint" style="margin-top:-6px;">Shows guides for YouTube Shorts/Instagram Reels UI (top title, right-side buttons, bottom caption bar) during Preview and the Perform countdown only — never visible in the actual recording.</p>' +

      '<div class="section-title">Storage &amp; Backup</div>' +
      '<div class="field"><label>Browser storage protection</label><div id="persist-status" class="hint">Checking…</div></div>' +
      '<div class="field"><label>Last backup</label><div id="last-backup" class="hint">' + lastBackupLabel(s.lastBackupAt) + '</div></div>' +
      '<button class="btn secondary block" id="btn-export" style="margin-bottom:6px;">Backup now</button>' +
      '<p class="hint" style="margin:0 0 14px;">Save the downloaded file somewhere off this device — email it to yourself, or upload it to Google Drive/Dropbox — so it survives if this device or browser data is ever lost.</p>' +
      '<label class="btn secondary block" style="margin-bottom:10px;display:flex;">Import data<input type="file" id="btn-import" accept="application/json" style="display:none;"></label>' +
      '<div id="folder-backup-area"></div>' +

      '<div class="section-title">Danger zone</div>' +
      '<button class="btn danger block" id="btn-reset">Reset app</button>';

    panel.querySelector('#set-appname').value = s.appName;
    panel.querySelector('#set-appname').onchange = (e) => { s.appName = e.target.value.trim() || 'Kanha Chat'; save(); };

    panel.querySelector('#theme-picker').querySelectorAll('.chip').forEach(ch => {
      ch.onclick = () => { s.theme = ch.getAttribute('data-id'); save(); render(); };
    });
    panel.querySelector('#textsize-picker').querySelectorAll('.chip').forEach(ch => {
      ch.onclick = () => { s.stageTextSize = ch.getAttribute('data-id'); save(); render(); };
    });
    panel.querySelector('#tick-picker').querySelectorAll('.chip').forEach(ch => {
      ch.onclick = () => { s.tickColor = ch.getAttribute('data-id'); save(); render(); };
    });

    const speedInput = panel.querySelector('#set-speed');
    speedInput.value = s.speed;
    speedInput.oninput = (e) => {
      s.speed = Number(e.target.value);
      panel.querySelector('#speed-val').textContent = s.speed + '×';
    };
    speedInput.onchange = save;

    const volInput = panel.querySelector('#set-volume');
    volInput.value = s.volume;
    volInput.oninput = (e) => {
      s.volume = Number(e.target.value);
      panel.querySelector('#vol-val').textContent = Math.round(s.volume * 100) + '%';
    };
    volInput.onchange = save;

    panel.querySelector('#sound-toggles').querySelectorAll('.chip').forEach(ch => {
      ch.onclick = () => {
        const key = ch.getAttribute('data-key');
        s.soundToggles[key] = !s.soundToggles[key];
        save(); render();
      };
    });

    panel.querySelector('#voice-picker').querySelectorAll('.chip').forEach(ch => {
      ch.onclick = () => { s.disciplinedVoiceId = ch.getAttribute('data-id'); save(); render(); };
    });

    panel.querySelector('#set-clock').value = s.clock;
    panel.querySelector('#set-clock').onchange = (e) => { s.clock = e.target.value || s.clock; save(); };
    panel.querySelector('#set-battery').value = s.battery;
    panel.querySelector('#set-battery').onchange = (e) => { s.battery = Math.max(0, Math.min(100, Number(e.target.value) || 0)); save(); };

    panel.querySelector('#network-picker').querySelectorAll('.chip').forEach(ch => {
      ch.onclick = () => { s.network = ch.getAttribute('data-id'); save(); render(); };
    });
    panel.querySelector('#fitmode-picker').querySelectorAll('.chip').forEach(ch => {
      ch.onclick = () => { s.fitMode = ch.getAttribute('data-id'); save(); render(); };
    });
    panel.querySelector('#safezone-picker').querySelectorAll('.chip').forEach(ch => {
      ch.onclick = () => { s.safeZoneOverlay = ch.getAttribute('data-id') === 'on'; save(); render(); };
    });

    panel.querySelector('#btn-export').onclick = backupNow;
    panel.querySelector('#btn-import').onchange = (e) => { if (e.target.files[0]) doImport(e.target.files[0]); };
    panel.querySelector('#btn-reset').onclick = doReset;

    KC.Storage.isStoragePersisted().then(result => {
      const el = panel.querySelector('#persist-status');
      if (!el) return;
      if (result === true) el.textContent = 'Protected — your browser is less likely to auto-clear this data under storage pressure.';
      else if (result === false) el.textContent = 'Not protected yet — the browser may clear this data if the device runs low on storage. Back up regularly.';
      else el.textContent = 'Not supported in this browser.';
    });

    renderFolderBackupArea(panel);
  }

  function lastBackupLabel(iso) {
    const days = KC.daysSince(iso);
    if (days === null) return 'Never — back up now to protect your work.';
    if (days === 0) return 'Today.';
    if (days === 1) return '1 day ago.';
    return days + ' days ago.';
  }

  async function renderFolderBackupArea(panel) {
    const area = panel.querySelector('#folder-backup-area');
    if (!area || !KC.Storage.supportsFileSystemAccess()) { if (area) area.innerHTML = ''; return; }

    const status = await KC.Storage.getBackupFolderStatus();
    if (!panel.isConnected) return;

    if (!status.handle) {
      area.innerHTML =
        '<div class="section-title">Auto-backup folder (this computer)</div>' +
        '<p class="hint" style="margin-top:0;">Optionally pick a folder once — every time your data changes, a backup file is saved there automatically. No effect on phones.</p>' +
        '<button class="btn secondary block" id="btn-choose-folder">Choose backup folder</button>';
      area.querySelector('#btn-choose-folder').onclick = async () => {
        try {
          await KC.Storage.chooseBackupFolder();
          KC.toast('Auto-backup folder set.');
          renderFolderBackupArea(panel);
        } catch (e) { /* user cancelled the folder picker */ }
      };
    } else if (status.permission === 'granted') {
      area.innerHTML =
        '<div class="section-title">Auto-backup folder (this computer)</div>' +
        '<p class="hint" style="margin-top:0;">Auto-backup is <b>on</b> — saving to "' + escapeHtml(status.name) + '" automatically whenever your data changes.</p>' +
        '<button class="btn secondary block" id="btn-forget-folder">Stop auto-backup</button>';
      area.querySelector('#btn-forget-folder').onclick = async () => {
        await KC.Storage.forgetBackupFolder();
        renderFolderBackupArea(panel);
      };
    } else {
      area.innerHTML =
        '<div class="section-title">Auto-backup folder (this computer)</div>' +
        '<p class="hint" style="margin-top:0;">Auto-backup to "' + escapeHtml(status.name) + '" needs you to re-allow access.</p>' +
        '<button class="btn secondary block" id="btn-reallow-folder">Re-allow folder access</button>';
      area.querySelector('#btn-reallow-folder').onclick = async () => {
        try {
          await status.handle.requestPermission({ mode: 'readwrite' });
          renderFolderBackupArea(panel);
        } catch (e) { /* still denied */ }
      };
    }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  return { render, backupNow };
})();
