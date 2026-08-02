window.KC = window.KC || {};

KC.Cast = (function () {
  const PRESET_EMOJI = ['😀', '😎', '🥲', '😌', '🥹', '😭', '🤓', '😴', '🦋', '🐦', '🌸', '⭐'];

  function avatarPreviewHtml(c) {
    if (c.avatarType === 'morpankh') return KC.Icons.morpankh;
    if (c.avatarType === 'image' && c.avatarValue) return '<img src="' + c.avatarValue + '" alt="">';
    return c.avatarValue || '🙂';
  }

  function resizeImage(file, cb) {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const size = 128;
        const canvas = document.createElement('canvas');
        canvas.width = size; canvas.height = size;
        const ctx = canvas.getContext('2d');
        const scale = Math.max(size / img.width, size / img.height);
        const w = img.width * scale, h = img.height * scale;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        cb(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  function openForm(existing) {
    const isEdit = !!existing;
    const c = existing ? Object.assign({}, existing) : { id: null, name: '', about: '', avatarType: 'morpankh', avatarValue: '' };

    const html =
      '<div class="sheet-header"><h2>' + (isEdit ? 'Edit cast member' : 'Add cast member') + '</h2><button data-act="close">' + KC.Icons.close + '</button></div>' +
      '<div class="field"><label>Avatar</label>' +
      '<div class="chip-row" id="avatar-type-row">' +
      '<span class="chip" data-type="morpankh">Morpankh icon</span>' +
      '<span class="chip" data-type="emoji">Emoji</span>' +
      '<span class="chip" data-type="image">Photo</span>' +
      '</div>' +
      '<div id="avatar-detail" style="margin-top:10px;"></div>' +
      '</div>' +
      '<div class="field"><label>Name</label><input type="text" id="c-name" placeholder="e.g. Kanha" maxlength="30"></div>' +
      '<div class="field"><label>About line (optional)</label><input type="text" id="c-about" placeholder="Hey there! I am using ' + escapeHtml(KC.state.settings.appName || 'Kanha Chat') + '." maxlength="80"></div>' +
      '<div class="sheet-actions">' +
      (isEdit ? '<button class="btn danger" data-act="delete">Delete</button>' : '<span></span>') +
      '<button class="btn" data-act="save">Save</button>' +
      '</div>';

    const sheet = KC.UI.openSheet(html, {
      onMount(sheet) {
        sheet.querySelector('[data-act="close"]').onclick = () => KC.UI.closeSheet();
        sheet.querySelector('#c-name').value = c.name;
        sheet.querySelector('#c-about').value = c.about;

        function renderAvatarDetail() {
          const detail = sheet.querySelector('#avatar-detail');
          sheet.querySelectorAll('#avatar-type-row .chip').forEach(ch => ch.classList.toggle('selected', ch.getAttribute('data-type') === c.avatarType));
          if (c.avatarType === 'morpankh') {
            detail.innerHTML = '<div class="list-item"><div class="avatar">' + KC.Icons.morpankh + '</div><div class="meta"><div class="title">Built-in peacock feather</div></div></div>';
          } else if (c.avatarType === 'emoji') {
            detail.innerHTML = '<div class="chip-row">' + PRESET_EMOJI.map(e => '<span class="chip emoji-opt" data-emoji="' + e + '" style="font-size:1.2rem;">' + e + '</span>').join('') + '</div>';
            detail.querySelectorAll('.emoji-opt').forEach(el => {
              el.classList.toggle('selected', el.getAttribute('data-emoji') === c.avatarValue);
              el.onclick = () => { c.avatarValue = el.getAttribute('data-emoji'); renderAvatarDetail(); };
            });
          } else if (c.avatarType === 'image') {
            detail.innerHTML =
              '<div class="list-item"><div class="avatar">' + (c.avatarValue ? '<img src="' + c.avatarValue + '">' : '🖼️') + '</div>' +
              '<div class="meta"><div class="title">' + (c.avatarValue ? 'Photo selected' : 'No photo yet') + '</div></div></div>' +
              '<input type="file" accept="image/*" id="c-photo" style="margin-top:8px;color:var(--kc-studio-fg-dim);">';
            detail.querySelector('#c-photo').onchange = (e) => {
              const file = e.target.files[0];
              if (!file) return;
              resizeImage(file, (dataUrl) => { c.avatarValue = dataUrl; renderAvatarDetail(); });
            };
          }
        }
        sheet.querySelectorAll('#avatar-type-row .chip').forEach(ch => {
          ch.onclick = () => {
            c.avatarType = ch.getAttribute('data-type');
            if (c.avatarType === 'emoji' && !PRESET_EMOJI.includes(c.avatarValue)) c.avatarValue = PRESET_EMOJI[0];
            if (c.avatarType === 'morpankh') c.avatarValue = '';
            renderAvatarDetail();
          };
        });
        renderAvatarDetail();

        if (isEdit) {
          sheet.querySelector('[data-act="delete"]').onclick = async () => {
            const usedInChats = KC.state.chats.some(ch => ch.memberIds.includes(c.id));
            const isSelf = KC.state.settings.selfContactId === c.id;
            if (isSelf) { KC.toast('You can\'t delete the character marked as Self. Change Self in Chats first.', 'error'); return; }
            const msg = usedInChats
              ? 'This cast member is used in one or more chats. Deleting them may break those chats and scripts. Delete anyway?'
              : 'Delete this cast member? This can\'t be undone.';
            const ok = await KC.UI.confirmSheet('Delete cast member', msg, { danger: true, okLabel: 'Delete' });
            if (!ok) return;
            KC.state.contacts = KC.state.contacts.filter(x => x.id !== c.id);
            KC.persist();
            KC.UI.closeSheet();
            render();
          };
        }

        sheet.querySelector('[data-act="save"]').onclick = () => {
          const name = sheet.querySelector('#c-name').value.trim();
          if (!name) { KC.toast('Give this cast member a name first.', 'error'); return; }
          if (c.avatarType === 'emoji' && !c.avatarValue) c.avatarValue = PRESET_EMOJI[0];
          c.name = name;
          c.about = sheet.querySelector('#c-about').value.trim();
          if (isEdit) {
            const i = KC.state.contacts.findIndex(x => x.id === c.id);
            KC.state.contacts[i] = c;
          } else {
            c.id = KC.Storage.uid('c');
            KC.state.contacts.push(c);
          }
          KC.persist();
          KC.UI.closeSheet();
          render();
        };
      }
    });
  }

  function render() {
    const panel = document.getElementById('panel-cast');
    const contacts = KC.state.contacts;
    panel.innerHTML =
      '<div class="section-title">Cast (' + contacts.length + ')</div>' +
      (contacts.length === 0
        ? '<div class="empty-state">No cast members yet.<br>Add your characters here — they\'ll show up as chat partners.</div>'
        : '<ul id="cast-list"></ul>') +
      '<button class="btn block" id="add-cast" style="margin-top:10px;"><span class="icon">' + KC.Icons.plus + '</span> Add cast member</button>';

    if (contacts.length) {
      const list = panel.querySelector('#cast-list');
      contacts.forEach(c => {
        const li = document.createElement('li');
        li.className = 'list-item';
        const isSelf = KC.state.settings.selfContactId === c.id;
        li.innerHTML =
          '<div class="avatar">' + avatarPreviewHtml(c) + '</div>' +
          '<div class="meta"><div class="title">' + escapeHtml(c.name) + (isSelf ? ' · Self' : '') + '</div><div class="sub">' + escapeHtml(c.about || 'No about line') + '</div></div>' +
          '<div class="actions"><button data-edit><span class="icon">' + KC.Icons.edit + '</span></button></div>';
        li.querySelector('[data-edit]').onclick = () => openForm(c);
        li.addEventListener('click', (e) => { if (!e.target.closest('[data-edit]')) openForm(c); });
        list.appendChild(li);
      });
    }
    panel.querySelector('#add-cast').onclick = () => openForm(null);
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  return { render, avatarPreviewHtml, resizeImage, PRESET_EMOJI };
})();
