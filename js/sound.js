window.KC = window.KC || {};

KC.Sound = (function () {
  let ctx = null;
  let masterGain = null;
  let toggles = { send: true, receive: true, keytick: true, error: true };
  let volume = 0.8;
  let keyTickAlt = false;
  let activeMediaSources = [];

  function ensureContext() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    masterGain = ctx.createGain();
    masterGain.gain.value = volume;
    masterGain.connect(ctx.destination);
    return ctx;
  }

  function resume() {
    const c = ensureContext();
    if (c.state === 'suspended') c.resume();
    return c;
  }

  function setVolume(v) {
    volume = v;
    if (masterGain) masterGain.gain.value = v;
  }

  function setToggles(t) { toggles = Object.assign({}, toggles, t); }

  function envGain(node, t0, attack, hold, decay, peak) {
    node.gain.setValueAtTime(0.0001, t0);
    node.gain.linearRampToValueAtTime(peak, t0 + attack);
    node.gain.setValueAtTime(peak, t0 + attack + hold);
    node.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + hold + decay);
  }

  function tone(freqStart, freqEnd, t0, dur, type, peak) {
    const c = ensureContext();
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freqStart, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + dur);
    envGain(gain, t0, dur * 0.15, dur * 0.1, dur * 0.75, peak);
    osc.connect(gain).connect(masterGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noiseBurst(t0, dur, centerFreq, peak) {
    const c = ensureContext();
    const bufferSize = Math.max(1, Math.floor(c.sampleRate * dur));
    const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buffer;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = centerFreq;
    bp.Q.value = 6;
    const gain = c.createGain();
    envGain(gain, t0, 0.002, dur * 0.15, dur * 0.7, peak);
    src.connect(bp).connect(gain).connect(masterGain);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  function play(name) {
    if (!toggles[name]) return;
    const c = ensureContext();
    if (c.state !== 'running') return;
    const t0 = c.currentTime;
    switch (name) {
      case 'send':
        tone(880, 440, t0, 0.09, 'sine', 0.5);
        noiseBurst(t0, 0.03, 3200, 0.08);
        break;
      case 'receive':
        tone(660, 660, t0, 0.06, 'triangle', 0.45);
        tone(880, 880, t0 + 0.06, 0.06, 'triangle', 0.4);
        break;
      case 'keytick': {
        const freq = keyTickAlt ? 2600 : 2200;
        keyTickAlt = !keyTickAlt;
        noiseBurst(t0, 0.008, freq, 0.22);
        break;
      }
      case 'error':
        tone(180, 140, t0, 0.15, 'sawtooth', 0.25);
        break;
    }
  }

  async function decodeBlob(blob) {
    const c = ensureContext();
    const buf = await blob.arrayBuffer();
    return c.decodeAudioData(buf);
  }

  function playBuffer(audioBuffer, opts) {
    opts = opts || {};
    const c = ensureContext();
    const src = c.createBufferSource();
    src.buffer = audioBuffer;
    src.playbackRate.value = opts.rate || 1;
    src.connect(masterGain);
    activeMediaSources.push(src);
    src.onended = () => {
      activeMediaSources = activeMediaSources.filter(s => s !== src);
      if (opts.onEnded) opts.onEnded();
    };
    src.start(0, opts.offset || 0);
    return src;
  }

  function stopAllMedia() {
    activeMediaSources.forEach(s => { try { s.stop(); } catch (e) { /* already stopped */ } });
    activeMediaSources = [];
  }

  return { ensureContext, resume, setVolume, setToggles, play, decodeBlob, playBuffer, stopAllMedia };
})();
