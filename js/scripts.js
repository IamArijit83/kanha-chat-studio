window.KC = window.KC || {};

KC.Scripts = (function () {
  let openScriptId = null;
  let saveTimer = null;
  let previewStage = null;
  let previewRate = 1;
  let backupBannerDismissed = false;

  function chatById(id) { return KC.state.chats.find(c => c.id === id); }

  async function buildContext(script) {
    const mediaList = await KC.Storage.media.list();
    return {
      contacts: KC.state.contacts,
      chats: KC.state.chats,
      settings: KC.state.settings,
      expectedChatId: script.chatId,
      mediaFilenames: mediaList.map(m => m.filename),
      registerLintContactId: KC.state.settings.disciplinedVoiceId || null
    };
  }

  function openNewForm() {
    if (KC.state.chats.length === 0) {
      KC.toast('Create a chat first — every script is linked to one.', 'error');
      return;
    }
    const html =
      '<div class="sheet-header"><h2>New script</h2><button data-act="close">' + KC.Icons.close + '</button></div>' +
      '<div class="field"><label>Title</label><input type="text" id="s-title" placeholder="e.g. Episode 1 — Result Day" maxlength="60"></div>' +
      '<div class="field"><label>Chat</label><div class="chip-row" id="chat-picker">' +
      KC.state.chats.map(c => '<span class="chip" data-id="' + c.id + '">' + escapeHtml(c.name) + '</span>').join('') +
      '</div></div>' +
      '<div class="sheet-actions"><span></span><button class="btn" data-act="create">Create</button></div>';

    let selectedChat = KC.state.chats[0].id;
    const sheet = KC.UI.openSheet(html, {
      onMount(sheet) {
        sheet.querySelector('[data-act="close"]').onclick = () => KC.UI.closeSheet();
        function paint() { sheet.querySelectorAll('#chat-picker .chip').forEach(ch => ch.classList.toggle('selected', ch.getAttribute('data-id') === selectedChat)); }
        sheet.querySelectorAll('#chat-picker .chip').forEach(ch => { ch.onclick = () => { selectedChat = ch.getAttribute('data-id'); paint(); }; });
        paint();
        sheet.querySelector('[data-act="create"]').onclick = () => {
          const title = sheet.querySelector('#s-title').value.trim() || 'Untitled script';
          const chat = chatById(selectedChat);
          const script = {
            id: KC.Storage.uid('s'),
            title,
            chatId: selectedChat,
            text: '@chat ' + chat.name + '\n\n',
            updatedAt: new Date().toISOString()
          };
          KC.state.scripts.push(script);
          KC.persist();
          KC.UI.closeSheet();
          openEditor(script.id);
        };
      }
    });
  }

  function deleteScript(script) {
    KC.UI.confirmSheet('Delete script', 'Delete "' + escapeHtml(script.title) + '"? This can\'t be undone.', { danger: true, okLabel: 'Delete' }).then(ok => {
      if (!ok) return;
      KC.state.scripts = KC.state.scripts.filter(s => s.id !== script.id);
      KC.persist();
      render();
    });
  }

  function duplicateScript(script) {
    const copy = {
      id: KC.Storage.uid('s'),
      title: script.title + ' (copy)',
      chatId: script.chatId,
      text: script.text,
      updatedAt: new Date().toISOString()
    };
    KC.state.scripts.push(copy);
    KC.persist();
    KC.toast('Duplicated "' + script.title + '".');
    render();
  }

  function scheduleSave(script) {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      script.updatedAt = new Date().toISOString();
      KC.persist();
    }, 500);
  }

  function renderValidation(panel, result, dismissedKeys, onDismissWarning) {
    const box = panel.querySelector('#validate-result');
    if (!result) { box.innerHTML = ''; return; }
    let html = result.valid
      ? '<div class="validation-ok">✓ Looks good — no errors found.</div>'
      : '<ul class="validation-errors">' +
        result.errors.map(e => '<li><span class="ln">Line ' + (e.line || '?') + '</span>' + escapeHtml(e.message) + '</li>').join('') +
        '</ul>';

    const visibleWarnings = (result.warnings || []).filter(w => !dismissedKeys.has(w.line + ':' + w.message));
    if (visibleWarnings.length) {
      html += '<ul class="validation-warnings">' +
        visibleWarnings.map(w =>
          '<li data-key="' + escapeHtml(w.line + ':' + w.message) + '"><span class="ln">Line ' + w.line + '</span><span class="msg">' + escapeHtml(w.message) + '</span>' +
          '<button class="dismiss-warn">' + KC.Icons.close + '</button></li>'
        ).join('') +
        '</ul>';
    }
    box.innerHTML = html;
    box.querySelectorAll('.dismiss-warn').forEach(btn => {
      btn.onclick = () => onDismissWarning(btn.parentElement.getAttribute('data-key'));
    });
  }

  async function runValidate(script) {
    const ctx = await buildContext(script);
    const result = KC.Parser.validate(script.text, ctx);
    return result;
  }

  const SHORTS_LIMIT_MS = 180000;
  const BEAT_TYPES = ['message', 'voicenote', 'image', 'deleted'];

  async function computeStats(validated) {
    const mediaDurations = await KC.Storage.media.durations();
    const tl = KC.Timeline.compile(validated, {
      speed: KC.state.settings.speed,
      battery: KC.state.settings.battery,
      clock: KC.state.settings.clock,
      network: KC.state.settings.network,
      appName: KC.state.settings.appName,
      mediaDurations
    });
    const messageCount = validated.statements.filter(s => BEAT_TYPES.includes(s.type)).length;
    const contactsById = {};
    KC.state.contacts.forEach(c => { contactsById[c.id] = c; });
    return { tl, messageCount, contactsById, selfName: validated.selfContact.name };
  }

  function formatRuntime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = (seconds % 60).toFixed(1);
    return m > 0 ? m + 'm ' + s + 's' : s + 's';
  }

  function formatCueTime(ms) {
    const totalSeconds = ms / 1000;
    const m = Math.floor(totalSeconds / 60);
    const s = (totalSeconds % 60).toFixed(1).padStart(4, '0');
    return m + ':' + s;
  }

  function buildCueSheet(stats) {
    const { tl, contactsById, selfName } = stats;
    const perSenderCount = {};
    const lines = [];
    let lastReadT = null;
    tl.events.forEach(ev => {
      if (ev.type === 'bubble-in') {
        const senderName = ev.dir === 'out' ? selfName : ((contactsById[ev.who] && contactsById[ev.who].name) || ev.who);
        perSenderCount[senderName] = (perSenderCount[senderName] || 0) + 1;
        lines.push({ t: ev.t, text: senderName + ' msg ' + perSenderCount[senderName] });
      } else if (ev.type === 'tick' && ev.state === 'read') {
        if (lastReadT === ev.t) return;
        lastReadT = ev.t;
        lines.push({ t: ev.t, text: '[seen]' });
      } else if (ev.type === 'date') {
        lines.push({ t: ev.t, text: '[date ' + ev.text + ']' });
      } else if (ev.type === 'system') {
        lines.push({ t: ev.t, text: '[system ' + ev.text + ']' });
      } else if (ev.type === 'status') {
        const name = (contactsById[ev.who] && contactsById[ev.who].name) || ev.who;
        lines.push({ t: ev.t, text: '[status ' + name + ' ' + ev.state + (ev.detail ? (' ' + ev.detail) : '') + ']' });
      }
    });
    lines.sort((a, b) => a.t - b.t);
    return lines.map(l => formatCueTime(l.t) + '  ' + l.text).join('\n');
  }

  async function copyCueSheet(stats) {
    const text = buildCueSheet(stats);
    try {
      await navigator.clipboard.writeText(text);
      KC.toast('Cue sheet copied to clipboard.');
    } catch (e) {
      const blob = new Blob([text], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'cue-sheet.txt';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      KC.toast('Couldn\'t access the clipboard — downloaded the cue sheet instead.', 'warn');
    }
  }

  function renderStats(panel, stats) {
    const box = panel.querySelector('#script-stats');
    if (!box) return;
    if (!stats) { box.innerHTML = ''; return; }
    const seconds = stats.tl.durationMs / 1000;
    const overLimit = stats.tl.durationMs > SHORTS_LIMIT_MS;
    box.innerHTML =
      '<div class="stats-row' + (overLimit ? ' warn' : '') + '">' +
      '<span>⏱ ~' + formatRuntime(seconds) + '</span>' +
      '<span>💬 ' + stats.messageCount + ' message' + (stats.messageCount === 1 ? '' : 's') + '</span>' +
      '</div>' +
      (overLimit ? '<div class="stats-warn">Longer than 3 minutes — over the YouTube Shorts/Reels limit.</div>' : '') +
      '<button class="btn secondary block" id="btn-cuesheet" style="margin-top:8px;">Copy cue sheet</button>';
    box.querySelector('#btn-cuesheet').onclick = () => copyCueSheet(stats);
  }

  function formatSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + ' KB';
    return (bytes / 1024 / 1024).toFixed(1) + ' MB';
  }

  function openMediaBin() {
    const html =
      '<div class="sheet-header"><h2>Media Bin</h2><button data-act="close">' + KC.Icons.close + '</button></div>' +
      '<p class="hint">Upload audio (for <code>[voicenote]</code>) or images (for <code>[image]</code>). Scripts reference these by filename.</p>' +
      '<div id="media-list"></div>' +
      '<label class="btn block" style="margin-top:10px;display:flex;">Upload file<input type="file" id="media-upload" accept="audio/*,image/*" style="display:none;"></label>';

    KC.UI.openSheet(html, {
      persistent: true,
      onMount(sheet) {
        sheet.querySelector('[data-act="close"]').onclick = () => KC.UI.closeSheet();

        async function renderList() {
          const list = sheet.querySelector('#media-list');
          const items = await KC.Storage.media.list();
          if (!items.length) {
            list.innerHTML = '<div class="empty-state">No media uploaded yet.</div>';
            return;
          }
          list.innerHTML = '<ul>' + items.map(m =>
            '<li class="list-item"><div class="avatar">' + (m.mimeType && m.mimeType.startsWith('audio') ? KC.Icons.play : '🖼️') + '</div>' +
            '<div class="meta"><div class="title">' + escapeHtml(m.filename) + '</div><div class="sub">' + formatSize(m.size) + '</div></div>' +
            '<div class="actions"><button data-del="' + escapeHtml(m.filename) + '"><span class="icon">' + KC.Icons.trash + '</span></button></div></li>'
          ).join('') + '</ul>';
          list.querySelectorAll('[data-del]').forEach(btn => {
            btn.onclick = async () => {
              const ok = await KC.UI.confirmSheet('Delete media file', 'Delete "' + escapeHtml(btn.getAttribute('data-del')) + '"? Any script referencing it will fail Validate. This can\'t be undone.', { danger: true, okLabel: 'Delete' });
              if (!ok) return;
              await KC.Storage.media.delete(btn.getAttribute('data-del'));
              renderList();
            };
          });
        }

        sheet.querySelector('#media-upload').onchange = async (e) => {
          const file = e.target.files[0];
          e.target.value = '';
          if (!file) return;
          const existing = await KC.Storage.media.get(file.name);
          if (existing) {
            const ok = await KC.UI.confirmSheet('Replace file?', '"' + escapeHtml(file.name) + '" is already in the Media Bin. Replace it?', { okLabel: 'Replace' });
            if (!ok) return;
          }
          await KC.Storage.media.put(file.name, file, file.type);
          KC.toast('Uploaded "' + file.name + '".');
          renderList();
        };

        renderList();
      }
    });
  }

  function closePreview() {
    if (previewStage) { previewStage.destroy(); previewStage = null; }
    KC.UI.closeSheet();
  }

  function openPreview(script, validated) {
    const chat = chatById(script.chatId);
    const selfId = KC.state.settings.selfContactId;
    const isGroup = chat.type === 'group';
    const otherId = isGroup ? null : chat.memberIds.find(id => id !== selfId);
    const contactsById = {};
    KC.state.contacts.forEach(c => { contactsById[c.id] = c; });

    const html =
      '<div class="sheet-header"><h2>Preview</h2><button data-act="close">' + KC.Icons.close + '</button></div>' +
      '<div class="field-row" style="align-items:center;margin-bottom:10px;">' +
      '<div class="field" style="flex:2;"><label>Speed</label><select id="preview-speed">' +
      [0.5, 0.75, 1, 1.25, 1.5, 2].map(r => '<option value="' + r + '"' + (r === 1 ? ' selected' : '') + '>' + r + '×</option>').join('') +
      '</select></div>' +
      '<div class="field" style="flex:1;"><label>&nbsp;</label><button class="btn secondary block" id="preview-restart">Restart</button></div>' +
      '</div>' +
      '<div id="preview-frame" style="position:relative;width:100%;max-width:340px;aspect-ratio:9/19.5;margin:0 auto;border-radius:22px;overflow:hidden;background:#000;"></div>';

    KC.UI.openSheet(html, {
      persistent: true,
      onMount(sheet) {
        sheet.querySelector('[data-act="close"]').onclick = closePreview;
        const frame = sheet.querySelector('#preview-frame');
        previewStage = KC.Stage.create(frame);
        if (KC.state.settings.safeZoneOverlay) frame.appendChild(KC.SafeZone.buildOverlay());

        async function startTake() {
          const mediaDurations = await KC.Storage.media.durations();
          const tl = KC.Timeline.compile(validated, {
            speed: KC.state.settings.speed,
            battery: KC.state.settings.battery,
            clock: KC.state.settings.clock,
            network: KC.state.settings.network,
            appName: KC.state.settings.appName,
            mediaDurations
          });
          previewStage.setupChat({
            contactsById, selfId,
            isGroup,
            otherContact: isGroup ? null : contactsById[otherId],
            avatarType: chat.avatarType,
            avatarValue: chat.avatarValue,
            chatName: chat.name,
            clock: validated.header.time || KC.state.settings.clock,
            battery: validated.header.battery != null ? validated.header.battery : KC.state.settings.battery,
            fitMode: 'fill',
            textSize: KC.state.settings.stageTextSize,
            wallpaper: chat.wallpaper
          });
          KC.Sound.resume();
          if (validated.header.open === 'list') {
            previewStage.showOpeningList({
              chats: KC.state.chats, targetChatId: chat.id, contactsById, selfId,
              appName: KC.state.settings.appName
            }, () => previewStage.play(tl, { rate: previewRate }));
          } else {
            previewStage.play(tl, { rate: previewRate });
          }
        }

        sheet.querySelector('#preview-speed').onchange = (e) => {
          previewRate = Number(e.target.value);
          startTake();
        };
        sheet.querySelector('#preview-restart').onclick = startTake;
        startTake();
      }
    });
  }

  function openEditor(id) {
    openScriptId = id;
    render();
  }

  function renderEditor(panel, script) {
    const chat = chatById(script.chatId);
    panel.innerHTML =
      '<div style="display:flex;align-items:center;gap:10px;margin-bottom:14px;">' +
      '<button id="back-to-list" style="background:none;border:none;color:var(--kc-studio-fg-dim);width:30px;height:30px;"><span class="icon">' + KC.Icons.back + '</span></button>' +
      '<div style="flex:1;min-width:0;"><div style="font-weight:700;">' + escapeHtml(script.title) + '</div><div class="hint">Linked to: ' + escapeHtml(chat ? chat.name : 'unknown chat') + '</div></div>' +
      '<button id="delete-script" style="background:none;border:none;color:var(--kc-danger);width:30px;height:30px;"><span class="icon">' + KC.Icons.trash + '</span></button>' +
      '</div>' +
      '<div class="field"><textarea id="script-text" rows="14" spellcheck="false" placeholder="@chat ' + (chat ? escapeHtml(chat.name) : 'ChatName') + '\n\nMONTU: hello!"></textarea></div>' +
      '<button class="btn secondary block" id="btn-media-bin" style="margin-bottom:10px;">Media Bin</button>' +
      '<div style="display:flex;gap:10px;">' +
      '<button class="btn secondary" id="btn-validate" style="flex:1;">Validate</button>' +
      '<button class="btn secondary" id="btn-preview" style="flex:1;" disabled>Preview</button>' +
      '<button class="btn" id="btn-perform" style="flex:1;" disabled>Perform ▶</button>' +
      '</div>' +
      '<div id="validate-result"></div>' +
      '<div id="script-stats"></div>';

    const textarea = panel.querySelector('#script-text');
    textarea.value = script.text;

    let lastValidated = null;
    let dismissedWarningKeys = new Set();

    function redrawValidation() {
      renderValidation(panel, lastValidated, dismissedWarningKeys, (key) => {
        dismissedWarningKeys.add(key);
        redrawValidation();
      });
    }

    async function reValidate() {
      const result = await runValidate(script);
      lastValidated = result;
      dismissedWarningKeys = new Set();
      redrawValidation();
      panel.querySelector('#btn-preview').disabled = !result.valid;
      panel.querySelector('#btn-perform').disabled = !result.valid;
      if (result.valid) {
        const stats = await computeStats(result);
        renderStats(panel, stats);
      } else {
        renderStats(panel, null);
      }
      return result;
    }

    textarea.oninput = () => {
      script.text = textarea.value;
      scheduleSave(script);
      lastValidated = null;
      panel.querySelector('#btn-preview').disabled = true;
      panel.querySelector('#btn-perform').disabled = true;
      renderStats(panel, null);
      renderValidation(panel, null);
    };

    panel.querySelector('#back-to-list').onclick = () => { openScriptId = null; render(); };
    panel.querySelector('#delete-script').onclick = () => deleteScript(script);
    panel.querySelector('#btn-media-bin').onclick = openMediaBin;
    panel.querySelector('#btn-validate').onclick = reValidate;
    panel.querySelector('#btn-preview').onclick = async () => {
      const result = lastValidated || await reValidate();
      if (result.valid) openPreview(script, result);
    };
    panel.querySelector('#btn-perform').onclick = async () => {
      const result = lastValidated || await reValidate();
      if (!result.valid) return;
      if (KC.Performance) {
        KC.Performance.start(script, result);
      } else {
        KC.toast('Performance Mode isn\'t built yet — use Preview for now.', 'warn');
      }
    };
  }

  function render() {
    const panel = document.getElementById('panel-scripts');
    if (openScriptId) {
      const script = KC.state.scripts.find(s => s.id === openScriptId);
      if (script) { renderEditor(panel, script); return; }
      openScriptId = null;
    }

    const scripts = KC.state.scripts;
    const daysSince = KC.daysSince(KC.state.settings.lastBackupAt);
    const needsBackup = daysSince === null || daysSince > 7;
    const bannerHtml = (needsBackup && !backupBannerDismissed)
      ? '<div class="reminder-banner"><span class="msg">' +
        (daysSince === null ? 'You haven\'t backed up yet.' : 'It\'s been ' + daysSince + ' days since your last backup.') +
        ' Your scripts only live on this device.</span>' +
        '<button class="backup" id="banner-backup">Backup now</button>' +
        '<button class="dismiss" id="banner-dismiss">' + KC.Icons.close + '</button></div>'
      : '';

    panel.innerHTML =
      bannerHtml +
      '<div class="section-title">Scripts (' + scripts.length + ')</div>' +
      (scripts.length === 0
        ? '<div class="empty-state">No scripts yet.<br>Write your first episode here.</div>'
        : '<ul id="scripts-list"></ul>') +
      '<button class="btn block" id="add-script" style="margin-top:10px;"><span class="icon">' + KC.Icons.plus + '</span> New script</button>';

    if (bannerHtml) {
      panel.querySelector('#banner-backup').onclick = () => KC.Settings.backupNow().then(render);
      panel.querySelector('#banner-dismiss').onclick = () => { backupBannerDismissed = true; render(); };
    }

    if (scripts.length) {
      const list = panel.querySelector('#scripts-list');
      scripts.slice().sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')).forEach(s => {
        const chat = chatById(s.chatId);
        const li = document.createElement('li');
        li.className = 'list-item';
        li.innerHTML =
          '<div class="avatar">' + KC.Icons.edit + '</div>' +
          '<div class="meta"><div class="title">' + escapeHtml(s.title) + '</div><div class="sub">' + escapeHtml(chat ? chat.name : 'Chat missing') + '</div></div>' +
          '<div class="actions"><button data-duplicate><span class="icon">' + KC.Icons.duplicate + '</span></button></div>';
        li.querySelector('[data-duplicate]').onclick = (e) => { e.stopPropagation(); duplicateScript(s); };
        li.addEventListener('click', (e) => { if (!e.target.closest('[data-duplicate]')) openEditor(s.id); });
        list.appendChild(li);
      });
    }
    panel.querySelector('#add-script').onclick = openNewForm;
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  return { render };
})();
