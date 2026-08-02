window.KC = window.KC || {};

KC.UI = (function () {
  let activeOverlay = null;

  function openSheet(innerHtml, opts) {
    opts = opts || {};
    closeSheet();
    const overlay = document.createElement('div');
    overlay.className = 'overlay' + (opts.centered ? ' centered' : '');
    const sheet = document.createElement('div');
    sheet.className = 'sheet';
    sheet.innerHTML = innerHtml;
    overlay.appendChild(sheet);
    overlay.addEventListener('click', (e) => { if (e.target === overlay && !opts.persistent) closeSheet(); });
    document.body.appendChild(overlay);
    activeOverlay = overlay;
    if (opts.onMount) opts.onMount(sheet);
    return sheet;
  }

  function closeSheet() {
    if (activeOverlay) { activeOverlay.remove(); activeOverlay = null; }
  }

  function confirmSheet(title, message, opts) {
    opts = opts || {};
    return new Promise((resolve) => {
      const sheet = openSheet(
        '<div class="sheet-header"><h2>' + title + '</h2></div>' +
        '<p style="font-size:0.9rem;color:var(--kc-studio-fg-dim);">' + message + '</p>' +
        '<div class="sheet-actions">' +
        '<button class="btn secondary" data-act="cancel">Cancel</button>' +
        '<button class="btn ' + (opts.danger ? 'danger' : '') + '" data-act="ok">' + (opts.okLabel || 'OK') + '</button>' +
        '</div>',
        { centered: true, persistent: true }
      );
      sheet.querySelector('[data-act="cancel"]').onclick = () => { closeSheet(); resolve(false); };
      sheet.querySelector('[data-act="ok"]').onclick = () => { closeSheet(); resolve(true); };
    });
  }

  return { openSheet, closeSheet, confirmSheet };
})();

KC.toast = function (message, level) {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.className = 'toast' + (level ? ' ' + level : '');
  el.hidden = false;
  clearTimeout(KC._toastTimer);
  KC._toastTimer = setTimeout(() => { el.hidden = true; }, 3200);
};

KC.daysSince = function (isoString) {
  if (!isoString) return null;
  const then = new Date(isoString).getTime();
  if (Number.isNaN(then)) return null;
  return Math.max(0, Math.floor((Date.now() - then) / 86400000));
};

let autoBackupTimer = null;
KC.persist = function () {
  KC.Storage.saveAll(KC.state);
  if (KC.Storage.supportsFileSystemAccess()) {
    clearTimeout(autoBackupTimer);
    autoBackupTimer = setTimeout(() => {
      KC.Storage.writeBackupToFolder(KC.state).catch(() => {});
    }, 4000);
  }
};

KC.App = (function () {
  const TABS = ['cast', 'chats', 'scripts', 'settings'];

  function showTab(tab) {
    TABS.forEach(t => {
      document.getElementById('panel-' + t).hidden = (t !== tab);
      const btn = document.querySelector('.tab[data-tab="' + t + '"]');
      if (btn) btn.classList.toggle('active', t === tab);
    });
    KC.currentTab = tab;
    if (tab === 'cast') KC.Cast.render();
    if (tab === 'chats') KC.Chats.render();
    if (tab === 'scripts') KC.Scripts.render();
    if (tab === 'settings') KC.Settings.render();
  }

  function buildTabbar() {
    const nav = document.querySelector('.tabbar');
    const tabs = [
      { id: 'cast', label: 'Cast', icon: KC.Icons.morpankh },
      { id: 'chats', label: 'Chats', icon: KC.Icons.call },
      { id: 'scripts', label: 'Scripts', icon: KC.Icons.edit },
      { id: 'settings', label: 'Settings', icon: KC.Icons.menuDots }
    ];
    nav.innerHTML = tabs.map(t =>
      '<button class="tab" data-tab="' + t.id + '"><span class="icon">' + t.icon + '</span><span>' + t.label + '</span></button>'
    ).join('');
    tabs.forEach(t => {
      nav.querySelector('[data-tab="' + t.id + '"]').addEventListener('click', () => showTab(t.id));
    });
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', KC.state.settings.theme === 'classic' ? 'classic' : 'morpankh');
    document.getElementById('studio-title').textContent = KC.state.settings.appName || 'Kanha Chat';
    document.title = KC.state.settings.appName || 'Kanha Chat';
    const tickColor = KC.state.settings.tickColor;
    if (tickColor && tickColor !== 'default') {
      document.documentElement.style.setProperty('--kc-tick-read', tickColor);
    } else {
      document.documentElement.style.removeProperty('--kc-tick-read');
    }
  }

  function showStorageNoticeIfNeeded() {
    if (KC.state.settings.seenStorageNotice) return;
    KC.UI.openSheet(
      '<div class="sheet-header"><h2>Where your data lives</h2></div>' +
      '<p style="font-size:0.9rem;color:var(--kc-studio-fg-dim);">Everything you create here — Cast, Chats, Scripts, and any Media Bin files — is saved only on <b>this device</b>, inside <b>this browser</b>, tied to the exact web address you opened. It never leaves your device on its own.</p>' +
      '<p style="font-size:0.9rem;color:var(--kc-studio-fg-dim);">If you ever move to a new address (a new hosting link, a different browser, or a new phone), your data won\'t automatically follow. Use <b>Settings → Export all data</b> first, then <b>Import data</b> on the new one.</p>' +
      '<div class="sheet-actions"><span></span><button class="btn" data-act="ok">Got it</button></div>',
      {
        centered: true, persistent: true,
        onMount(sheet) {
          sheet.querySelector('[data-act="ok"]').onclick = () => {
            KC.UI.closeSheet();
            KC.state.settings.seenStorageNotice = true;
            KC.persist();
          };
        }
      }
    );
  }

  function init() {
    KC.state = KC.Storage.load();
    if (KC.recoveryNotice && KC.recoveryNotice.length) {
      KC.toast('Some saved data was damaged and has been reset to defaults. A backup was kept.', 'warn');
    }
    KC.Sound.setVolume(KC.state.settings.volume);
    KC.Sound.setToggles(KC.state.settings.soundToggles);
    applyTheme();
    buildTabbar();
    showTab('cast');
    showStorageNoticeIfNeeded();

    KC.Storage.requestPersistentStorage().catch(() => {});
    window.addEventListener('appinstalled', () => {
      KC.Storage.requestPersistentStorage().catch(() => {});
    });

    window.addEventListener('error', (e) => {
      console.error(e.error || e.message);
      KC.toast('Something went wrong, but your data is safe. Try again.', 'error');
    });

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }

  return { init, showTab, applyTheme };
})();

document.addEventListener('DOMContentLoaded', KC.App.init);
