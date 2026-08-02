window.KC = window.KC || {};

KC.Chats = (function () {
  const WALLPAPERS = [
    { id: 'default', label: 'Pattern' },
    { id: 'none', label: 'Plain' },
    { id: '#d9e8e4', label: 'Soft teal' },
    { id: '#f0e4c8', label: 'Warm cream' },
    { id: '#e3d9ec', label: 'Soft lilac' }
  ];
  const GROUP_EMOJI = ['👥', '🎉', '🏠', '🎓', '💬', '⭐'];

  function contactById(id) { return KC.state.contacts.find(c => c.id === id); }

  function avatarPreviewHtml(entity) { return KC.Cast.avatarPreviewHtml(entity); }

  function renderSelfPicker() {
    const contacts = KC.state.contacts;
    if (contacts.length === 0) return '';
    return (
      '<div class="section-title">Who is "you"?</div>' +
      '<div class="chip-row" id="self-picker">' +
      contacts.map(c => '<span class="chip ' + (KC.state.settings.selfContactId === c.id ? 'selected' : '') + '" data-id="' + c.id + '">' + escapeHtml(c.name) + '</span>').join('') +
      '</div>' +
      '<p class="hint">This is the character whose phone the Stage performs — their outgoing messages get the keyboard/send/ticks sequence.</p>'
    );
  }

  function openForm(existing) {
    const contacts = KC.state.contacts;
    if (contacts.length < 2) {
      KC.toast('Add at least 2 cast members first (yourself and who you\'re chatting with).', 'error');
      return;
    }
    const isEdit = !!existing;
    const selfId = KC.state.settings.selfContactId;
    const others = contacts.filter(c => c.id !== selfId);
    const c = existing
      ? Object.assign({}, existing)
      : { id: null, type: 'dm', name: '', memberIds: [], avatarType: 'emoji', avatarValue: GROUP_EMOJI[0], wallpaper: 'default' };

    let chatType = c.type === 'group' ? 'group' : 'dm';
    let selectedOther = chatType === 'dm' ? (existing ? existing.memberIds.find(id => id !== selfId) : (others[0] && others[0].id)) : null;
    let selectedMembers = chatType === 'group' ? (existing ? existing.memberIds.filter(id => id !== selfId) : []) : [];
    let selectedWallpaper = c.wallpaper || 'default';
    let groupAvatarType = c.avatarType || 'emoji';
    let groupAvatarValue = c.avatarValue || GROUP_EMOJI[0];

    const html =
      '<div class="sheet-header"><h2>' + (isEdit ? 'Edit chat' : 'New chat') + '</h2><button data-act="close">' + KC.Icons.close + '</button></div>' +
      '<div class="field"><label>Chat type</label><div class="chip-row" id="type-picker">' +
      '<span class="chip" data-id="dm">One-to-one</span><span class="chip" data-id="group">Group</span>' +
      '</div></div>' +
      '<div id="members-area"></div>' +
      '<div class="field"><label>Chat display name' + (chatType === 'dm' ? ' (optional)' : '') + '</label><input type="text" id="chat-name" placeholder="e.g. Sharma Parivaar" maxlength="40"></div>' +
      '<div id="group-avatar-area"></div>' +
      '<div class="field"><label>Wallpaper</label><div class="chip-row" id="wallpaper-picker">' +
      WALLPAPERS.map(w => '<span class="chip" data-id="' + w.id + '">' + w.label + '</span>').join('') +
      '</div></div>' +
      '<div class="sheet-actions">' +
      (isEdit ? '<button class="btn danger" data-act="delete">Delete</button>' : '<span></span>') +
      '<button class="btn" data-act="save">Save</button>' +
      '</div>';

    KC.UI.openSheet(html, {
      onMount(sheet) {
        sheet.querySelector('[data-act="close"]').onclick = () => KC.UI.closeSheet();
        sheet.querySelector('#chat-name').value = existing ? existing.name : '';

        function paintType() {
          sheet.querySelectorAll('#type-picker .chip').forEach(ch => ch.classList.toggle('selected', ch.getAttribute('data-id') === chatType));
        }
        sheet.querySelectorAll('#type-picker .chip').forEach(ch => {
          ch.onclick = () => { chatType = ch.getAttribute('data-id'); paintType(); renderMembersArea(); renderGroupAvatarArea(); };
        });
        paintType();

        function renderMembersArea() {
          const area = sheet.querySelector('#members-area');
          if (chatType === 'dm') {
            area.innerHTML =
              '<div class="field"><label>Chatting with</label><div class="chip-row" id="other-picker">' +
              others.map(o => '<span class="chip" data-id="' + o.id + '">' + escapeHtml(o.name) + '</span>').join('') +
              '</div></div>';
            const paintOther = () => area.querySelectorAll('#other-picker .chip').forEach(ch => ch.classList.toggle('selected', ch.getAttribute('data-id') === selectedOther));
            area.querySelectorAll('#other-picker .chip').forEach(ch => { ch.onclick = () => { selectedOther = ch.getAttribute('data-id'); paintOther(); }; });
            if (!selectedOther) selectedOther = others[0] && others[0].id;
            paintOther();
          } else {
            area.innerHTML =
              '<div class="field"><label>Members (pick 2 or more)</label><div class="chip-row" id="member-picker">' +
              others.map(o => '<span class="chip" data-id="' + o.id + '">' + escapeHtml(o.name) + '</span>').join('') +
              '</div></div>';
            const paintMembers = () => area.querySelectorAll('#member-picker .chip').forEach(ch => ch.classList.toggle('selected', selectedMembers.includes(ch.getAttribute('data-id'))));
            area.querySelectorAll('#member-picker .chip').forEach(ch => {
              ch.onclick = () => {
                const id = ch.getAttribute('data-id');
                selectedMembers = selectedMembers.includes(id) ? selectedMembers.filter(x => x !== id) : selectedMembers.concat(id);
                paintMembers();
              };
            });
            paintMembers();
          }
        }

        function renderGroupAvatarArea() {
          const area = sheet.querySelector('#group-avatar-area');
          if (chatType !== 'group') { area.innerHTML = ''; return; }
          area.innerHTML =
            '<div class="field"><label>Group avatar</label>' +
            '<div class="chip-row" id="gavatar-type-row">' +
            '<span class="chip" data-type="morpankh">Morpankh icon</span>' +
            '<span class="chip" data-type="emoji">Emoji</span>' +
            '<span class="chip" data-type="image">Photo</span>' +
            '</div>' +
            '<div id="gavatar-detail" style="margin-top:10px;"></div>' +
            '</div>';

          function renderDetail() {
            const detail = area.querySelector('#gavatar-detail');
            area.querySelectorAll('#gavatar-type-row .chip').forEach(ch => ch.classList.toggle('selected', ch.getAttribute('data-type') === groupAvatarType));
            if (groupAvatarType === 'morpankh') {
              detail.innerHTML = '<div class="list-item"><div class="avatar">' + KC.Icons.morpankh + '</div><div class="meta"><div class="title">Built-in peacock feather</div></div></div>';
            } else if (groupAvatarType === 'emoji') {
              detail.innerHTML = '<div class="chip-row">' + GROUP_EMOJI.map(e => '<span class="chip gavatar-emoji-opt" data-emoji="' + e + '" style="font-size:1.2rem;">' + e + '</span>').join('') + '</div>';
              detail.querySelectorAll('.gavatar-emoji-opt').forEach(el => {
                el.classList.toggle('selected', el.getAttribute('data-emoji') === groupAvatarValue);
                el.onclick = () => { groupAvatarValue = el.getAttribute('data-emoji'); renderDetail(); };
              });
            } else if (groupAvatarType === 'image') {
              detail.innerHTML =
                '<div class="list-item"><div class="avatar">' + (groupAvatarValue && groupAvatarType === 'image' ? '<img src="' + groupAvatarValue + '">' : '🖼️') + '</div>' +
                '<div class="meta"><div class="title">' + (groupAvatarValue && groupAvatarType === 'image' ? 'Photo selected' : 'No photo yet') + '</div></div></div>' +
                '<input type="file" accept="image/*" id="g-photo" style="margin-top:8px;color:var(--kc-studio-fg-dim);">';
              detail.querySelector('#g-photo').onchange = (e) => {
                const file = e.target.files[0];
                if (!file) return;
                KC.Cast.resizeImage(file, (dataUrl) => { groupAvatarValue = dataUrl; renderDetail(); });
              };
            }
          }
          area.querySelectorAll('#gavatar-type-row .chip').forEach(ch => {
            ch.onclick = () => {
              groupAvatarType = ch.getAttribute('data-type');
              if (groupAvatarType === 'emoji' && !GROUP_EMOJI.includes(groupAvatarValue)) groupAvatarValue = GROUP_EMOJI[0];
              if (groupAvatarType === 'morpankh') groupAvatarValue = '';
              renderDetail();
            };
          });
          renderDetail();
        }

        renderMembersArea();
        renderGroupAvatarArea();

        function paintWallpaper() {
          sheet.querySelectorAll('#wallpaper-picker .chip').forEach(ch => ch.classList.toggle('selected', ch.getAttribute('data-id') === selectedWallpaper));
        }
        sheet.querySelectorAll('#wallpaper-picker .chip').forEach(ch => {
          ch.onclick = () => { selectedWallpaper = ch.getAttribute('data-id'); paintWallpaper(); };
        });
        paintWallpaper();

        if (isEdit) {
          sheet.querySelector('[data-act="delete"]').onclick = async () => {
            const usedInScripts = KC.state.scripts.some(s => s.chatId === c.id);
            const msg = usedInScripts
              ? 'One or more scripts are linked to this chat. Deleting it will break those scripts. Delete anyway?'
              : 'Delete this chat? This can\'t be undone.';
            const ok = await KC.UI.confirmSheet('Delete chat', msg, { danger: true, okLabel: 'Delete' });
            if (!ok) return;
            KC.state.chats = KC.state.chats.filter(x => x.id !== c.id);
            KC.persist();
            KC.UI.closeSheet();
            render();
          };
        }

        sheet.querySelector('[data-act="save"]').onclick = () => {
          const typedName = sheet.querySelector('#chat-name').value.trim();
          c.type = chatType;
          c.wallpaper = selectedWallpaper;

          if (chatType === 'dm') {
            if (!selectedOther) { KC.toast('Pick who you\'re chatting with.', 'error'); return; }
            const other = contactById(selectedOther);
            c.name = typedName || other.name;
            c.memberIds = [selfId, selectedOther];
            c.avatarType = ''; c.avatarValue = '';
          } else {
            if (selectedMembers.length < 2) { KC.toast('Pick at least 2 other cast members for a group.', 'error'); return; }
            if (!typedName) { KC.toast('Give the group a name.', 'error'); return; }
            c.name = typedName;
            c.memberIds = [selfId].concat(selectedMembers);
            c.avatarType = groupAvatarType;
            c.avatarValue = groupAvatarValue;
          }

          if (isEdit) {
            const i = KC.state.chats.findIndex(x => x.id === c.id);
            KC.state.chats[i] = c;
          } else {
            c.id = KC.Storage.uid('chat');
            KC.state.chats.push(c);
          }
          KC.persist();
          KC.UI.closeSheet();
          render();
        };
      }
    });
  }

  function render() {
    const panel = document.getElementById('panel-chats');
    const chats = KC.state.chats;
    panel.innerHTML =
      renderSelfPicker() +
      '<div class="section-title">Chats (' + chats.length + ')</div>' +
      (chats.length === 0
        ? '<div class="empty-state">No chats yet.<br>Create a one-to-one chat or a group.</div>'
        : '<ul id="chats-list"></ul>') +
      '<button class="btn block" id="add-chat" style="margin-top:10px;"><span class="icon">' + KC.Icons.plus + '</span> New chat</button>';

    const selfPicker = panel.querySelector('#self-picker');
    if (selfPicker) {
      selfPicker.querySelectorAll('.chip').forEach(ch => {
        ch.onclick = () => {
          KC.state.settings.selfContactId = ch.getAttribute('data-id');
          KC.persist();
          render();
        };
      });
    }

    if (chats.length) {
      const list = panel.querySelector('#chats-list');
      chats.forEach(chat => {
        const li = document.createElement('li');
        li.className = 'list-item';
        let avatarHtml, subLine;
        if (chat.type === 'group') {
          avatarHtml = avatarPreviewHtml(chat);
          subLine = 'Group · ' + chat.memberIds.length + ' members';
        } else {
          const otherId = chat.memberIds.find(id => id !== KC.state.settings.selfContactId);
          const other = contactById(otherId);
          avatarHtml = other ? avatarPreviewHtml(other) : '?';
          subLine = '1:1 chat' + (other ? ' with ' + escapeHtml(other.name) : '');
        }
        li.innerHTML =
          '<div class="avatar">' + avatarHtml + '</div>' +
          '<div class="meta"><div class="title">' + escapeHtml(chat.name) + '</div><div class="sub">' + subLine + '</div></div>' +
          '<div class="actions"><button data-edit><span class="icon">' + KC.Icons.edit + '</span></button></div>';
        li.querySelector('[data-edit]').onclick = () => openForm(chat);
        li.addEventListener('click', (e) => { if (!e.target.closest('[data-edit]')) openForm(chat); });
        list.appendChild(li);
      });
    }
    panel.querySelector('#add-chat').onclick = () => openForm(null);
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  return { render, contactById };
})();
