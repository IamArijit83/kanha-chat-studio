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

  async function doExport() {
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
    if (blob.size > SIZE_WARNING_BYTES) {
      KC.toast('Backup downloaded (' + Math.round(blob.size / 1024 / 1024) + ' MB) — that\'s a large file because of your media. Make sure you have somewhere with enough space to keep it.', 'warn');
    } else {
      KC.toast('Backup file downloaded.');
    }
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

      '<div class="section-title">Fake status bar</div>' +
      '<div class="field-row">' +
      field('Clock', '<input type="time" id="set-clock">') +
      field('Battery %', '<input type="number" id="set-battery" min="0" max="100">') +
      '</div>' +
      field('Network icon', chipRow('network-picker', [{ id: 'wifi', label: 'Wi-Fi' }, { id: '4g', label: '4G' }, { id: '5g', label: '5G' }], s.network)) +

      '<div class="section-title">Recording</div>' +
      field('Stage fit mode', chipRow('fitmode-picker', [{ id: 'fill', label: 'Fill screen' }, { id: 'frame916', label: 'Frame 9:16' }], s.fitMode)) +

      '<div class="section-title">Backup</div>' +
      '<button class="btn secondary block" id="btn-export" style="margin-bottom:10px;">Export all data</button>' +
      '<label class="btn secondary block" style="margin-bottom:10px;display:flex;">Import data<input type="file" id="btn-import" accept="application/json" style="display:none;"></label>' +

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

    panel.querySelector('#btn-export').onclick = doExport;
    panel.querySelector('#btn-import').onchange = (e) => { if (e.target.files[0]) doImport(e.target.files[0]); };
    panel.querySelector('#btn-reset').onclick = doReset;
  }

  return { render };
})();
