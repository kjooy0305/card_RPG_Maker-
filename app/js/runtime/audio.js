/* 소리: 효과음과 배경음을 파일 없이 합성해서 낸다 */
(function (g) {
  'use strict';
  const CE = g.CE;
  let ac = null, master = null, noiseBuf = null, vol = 0.5;
  let song = null, songTimer = 0, songId = '';

  function ctx() {
    if (!ac) {
      const A = g.AudioContext || g.webkitAudioContext;
      if (!A) return null;
      try { ac = new A(); } catch (e) { return null; }
      master = ac.createGain(); master.gain.value = vol; master.connect(ac.destination);
    }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    return ac;
  }
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function freq(tok) {
    const m = /^([A-Ga-g])([#b]?)(\d)$/.exec(tok);
    if (!m) return 0;
    const n = NOTE[m[1].toUpperCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12;
    return 440 * Math.pow(2, (n - 69) / 12);
  }
  // o: { wave: square|sawtooth|triangle|sine|noise, f0, f1(끝 높이, 0이면 그대로), dur(초), vol }
  function tone(a, t, o) {
    const dur = Math.max(0.02, Number(o.dur) || 0.1), v = Math.max(0.0002, Math.min(1, o.vol == null ? 0.5 : Number(o.vol)));
    const gain = a.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(v, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    gain.connect(master);
    let src;
    if (o.wave === 'noise') {
      if (!noiseBuf) {
        noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      src = a.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      src.playbackRate.setValueAtTime(Math.max(0.05, (Number(o.f0) || 800) / 2000), t);
      if (Number(o.f1) > 0) src.playbackRate.linearRampToValueAtTime(Math.max(0.05, o.f1 / 2000), t + dur);
    } else {
      src = a.createOscillator(); src.type = o.wave || 'square';
      src.frequency.setValueAtTime(Math.max(20, Number(o.f0) || 440), t);
      if (Number(o.f1) > 0) src.frequency.exponentialRampToValueAtTime(Math.max(20, Number(o.f1)), t + dur);
    }
    src.connect(gain); src.start(t); src.stop(t + dur + 0.03);
  }
  // 가져온 소리 파일(data: 주소)을 한 번만 풀어서 기억해 둔다
  const bufs = new WeakMap();
  let fileSrc = null;
  function buffer(a, def) {
    if (bufs.has(def) && bufs.get(def).data === def.data) return bufs.get(def).p;
    const bin = atob(String(def.data).split(',')[1] || ''), u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const p = a.decodeAudioData(u8.buffer).catch(() => null);
    bufs.set(def, { data: def.data, p });
    return p;
  }
  function parseTrack(s) { return String(s || '').trim().split(/\s+/).filter(Boolean); }

  const Audio = CE.Audio = {
    muted: false,
    play(def) { // 효과음 하나
      if (!def || Audio.muted) return;
      const a = ctx(); if (!a) return;
      if (def.data) return void buffer(a, def).then(b => { if (!b) return; const s = a.createBufferSource(), gn = a.createGain(); s.buffer = b; gn.gain.value = def.vol == null ? 0.6 : Number(def.vol); s.connect(gn); gn.connect(master); s.start(); }).catch(() => {});
      try { tone(a, a.currentTime + 0.005, def); } catch (e) { /* 소리는 실패해도 게임은 계속 */ }
    },
    sfx(P, id) { if (id) Audio.play(CE.byId(P.sounds, id)); },
    // 배경음: { bpm, wave, tracks: ['C4 E4 G4 - . C5', 'C2 - G2 -'] }  '-' 는 앞 음 이어가기, '.' 는 쉼
    music(P, id) {
      if (id === songId) return;
      Audio.stopMusic();
      songId = id || '';
      const def = id && CE.byId(P.music, id);
      if (!def || Audio.muted) return;
      const a = ctx(); if (!a) return;
      if (def.data) { // 가져온 소리 파일을 되풀이해서 튼다
        const my = songId;
        return void buffer(a, def).then(b => { if (!b || songId !== my) return; const s = a.createBufferSource(), gn = a.createGain(); s.buffer = b; s.loop = true; gn.gain.value = def.vol == null ? 0.4 : Number(def.vol); s.connect(gn); gn.connect(master); s.start(); fileSrc = s; }).catch(() => {});
      }
      const tracks = (def.tracks || []).map(parseTrack).filter(t => t.length);
      if (!tracks.length) return;
      const len = Math.max(...tracks.map(t => t.length)), step = 60 / Math.max(30, Number(def.bpm) || 120) / 2;
      song = { i: 0, t: a.currentTime + 0.08 };
      const waves = [def.wave || 'square', 'triangle', 'square'];
      const pump = () => {
        if (!song) return;
        while (song.t < a.currentTime + 0.3) {
          tracks.forEach((tr, ti) => {
            const tok = tr[song.i % tr.length], f = freq(tok);
            if (!f) return;
            let hold = 1;
            while (hold < tr.length && tr[(song.i + hold) % tr.length] === '-') hold++;
            try { tone(a, song.t, { wave: waves[ti] || 'square', f0: f, dur: step * hold * 0.92, vol: (def.vol == null ? 0.25 : def.vol) * (ti ? 0.8 : 1) }); } catch (e) { /* 무시 */ }
          });
          song.i = (song.i + 1) % len; song.t += step;
        }
      };
      pump(); songTimer = setInterval(pump, 100);
    },
    stopMusic() { clearInterval(songTimer); song = null; songId = ''; if (fileSrc) { try { fileSrc.stop(); } catch (e) { /* 무시 */ } fileSrc = null; } },
    setVolume(v) { vol = Math.max(0, Math.min(1, v)); if (master) master.gain.value = vol; },
    unlock() { ctx(); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
