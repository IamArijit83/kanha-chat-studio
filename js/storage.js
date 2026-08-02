window.KC = window.KC || {};

KC.Storage = (function () {
  const KEYS = {
    contacts: 'kc_contacts',
    chats: 'kc_chats',
    scripts: 'kc_scripts',
    settings: 'kc_settings'
  };

  const DEFAULT_SETTINGS = {
    appName: 'Kanha Chat',
    theme: 'morpankh',
    speed: 1,
    volume: 0.8,
    soundToggles: { send: true, receive: true, keytick: true, error: true },
    clock: '21:04',
    battery: 39,
    network: 'wifi',
    fitMode: 'fill',
    tickColor: 'default',
    stageTextSize: 'large',
    selfContactId: null
  };

  function uid(prefix) {
    return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  function safeParse(key, fallback) {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    try {
      return JSON.parse(raw);
    } catch (e) {
      try {
        localStorage.setItem(key + '_recovery_' + Date.now(), raw);
      } catch (e2) { /* quota full, nothing more we can do */ }
      console.warn('Kanha Chat: saved data for "' + key + '" was corrupted. A backup was kept and defaults were restored.');
      KC.recoveryNotice = KC.recoveryNotice || [];
      KC.recoveryNotice.push(key);
      return fallback;
    }
  }

  function load() {
    const contacts = safeParse(KEYS.contacts, []);
    const chats = safeParse(KEYS.chats, []);
    const scripts = safeParse(KEYS.scripts, []);
    const settings = Object.assign({}, DEFAULT_SETTINGS, safeParse(KEYS.settings, {}));

    let seeded = false;
    if (contacts.length === 0) {
      const montu = { id: uid('c'), name: 'Montu', about: 'Hey there! I am using Kanha Chat.', avatarType: 'morpankh', avatarValue: '' };
      contacts.push(montu);
      settings.selfContactId = montu.id;
      seeded = true;
    } else if (!settings.selfContactId || !contacts.some(c => c.id === settings.selfContactId)) {
      settings.selfContactId = contacts[0].id;
      seeded = true;
    }

    const state = { contacts, chats, scripts, settings };
    if (seeded) saveAll(state);
    return state;
  }

  function save(part, data) {
    localStorage.setItem(KEYS[part], JSON.stringify(data));
  }

  function saveAll(state) {
    save('contacts', state.contacts);
    save('chats', state.chats);
    save('scripts', state.scripts);
    save('settings', state.settings);
  }

  const MEDIA_DB_NAME = 'kc_media_db';
  const MEDIA_STORE = 'media';
  let mediaDbPromise = null;

  function openMediaDb() {
    if (mediaDbPromise) return mediaDbPromise;
    mediaDbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(MEDIA_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(MEDIA_STORE)) db.createObjectStore(MEDIA_STORE, { keyPath: 'filename' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return mediaDbPromise;
  }

  async function mediaPut(filename, blob, mimeType) {
    let duration = null;
    if ((mimeType || '').startsWith('audio') && KC.Sound) {
      try {
        const buf = await KC.Sound.decodeBlob(blob);
        duration = buf.duration;
      } catch (e) { /* couldn't decode — duration stays null, timeline falls back to a default hold */ }
    }
    const db = await openMediaDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(MEDIA_STORE, 'readwrite');
      tx.objectStore(MEDIA_STORE).put({ filename, blob, mimeType, size: blob.size, duration, addedAt: Date.now() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function mediaGet(filename) {
    const db = await openMediaDb();
    return new Promise((resolve, reject) => {
      const req = db.transaction(MEDIA_STORE, 'readonly').objectStore(MEDIA_STORE).get(filename);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async function mediaDelete(filename) {
    const db = await openMediaDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(MEDIA_STORE, 'readwrite');
      tx.objectStore(MEDIA_STORE).delete(filename);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function mediaList() {
    const db = await openMediaDb();
    return new Promise((resolve, reject) => {
      const req = db.transaction(MEDIA_STORE, 'readonly').objectStore(MEDIA_STORE).getAll();
      req.onsuccess = () => resolve((req.result || []).map(r => ({ filename: r.filename, mimeType: r.mimeType, size: r.size, duration: r.duration, addedAt: r.addedAt })));
      req.onerror = () => reject(req.error);
    });
  }

  async function mediaDurations() {
    const list = await mediaList();
    const map = {};
    list.forEach(m => { if (m.duration != null) map[m.filename] = m.duration; });
    return map;
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }

  async function dataUrlToBlob(dataUrl) {
    const res = await fetch(dataUrl);
    return res.blob();
  }

  async function exportAll(state) {
    const list = await mediaList();
    const media = [];
    let mediaBytes = 0;
    for (const m of list) {
      const rec = await mediaGet(m.filename);
      if (!rec) continue;
      const data = await blobToDataUrl(rec.blob);
      media.push({ filename: rec.filename, mimeType: rec.mimeType, data });
      mediaBytes += rec.size || rec.blob.size;
    }
    return {
      _app: 'kanha-chat-studio',
      _version: 2,
      exportedAt: new Date().toISOString(),
      contacts: state.contacts,
      chats: state.chats,
      scripts: state.scripts,
      settings: state.settings,
      media,
      mediaBytes
    };
  }

  async function importAll(json) {
    if (!json || typeof json !== 'object') throw new Error('That file is not a valid Kanha Chat backup.');
    if (!Array.isArray(json.contacts) || !Array.isArray(json.chats) || !Array.isArray(json.scripts) || typeof json.settings !== 'object') {
      throw new Error('That file is missing data Kanha Chat expects — is it really a Kanha Chat backup file?');
    }
    const state = {
      contacts: json.contacts,
      chats: json.chats,
      scripts: json.scripts,
      settings: Object.assign({}, DEFAULT_SETTINGS, json.settings)
    };
    saveAll(state);
    if (Array.isArray(json.media)) {
      for (const m of json.media) {
        if (!m || !m.filename || !m.data) continue;
        const blob = await dataUrlToBlob(m.data);
        await mediaPut(m.filename, blob, m.mimeType || blob.type);
      }
    }
    return state;
  }

  function resetAll() {
    Object.values(KEYS).forEach(k => localStorage.removeItem(k));
    openMediaDb().then(db => {
      const tx = db.transaction(MEDIA_STORE, 'readwrite');
      tx.objectStore(MEDIA_STORE).clear();
    }).catch(() => {});
  }

  return {
    KEYS, DEFAULT_SETTINGS, uid, load, save, saveAll, exportAll, importAll, resetAll,
    media: { put: mediaPut, get: mediaGet, delete: mediaDelete, list: mediaList, durations: mediaDurations }
  };
})();
