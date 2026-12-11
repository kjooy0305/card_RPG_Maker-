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
      src = a.createBufferSource(); src.buffer = noise(a); src.loop = true;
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

  /* ---------- 칸 찍기(시퀀서) 배경음: 악기 소리 합성 ---------- */
  // seq: { steps: 칸 수, spb: 한 박의 칸 수, layers: [{ id, name, inst, vol, mute, notes: [{ s: 시작 칸, p: 음(MIDI 번호)·드럼 줄, l: 길이(칸) }] }] }
  const INSTS = [['piano', '피아노'], ['square', '8비트'], ['saw', '리드'], ['tri', '피리'], ['bass', '베이스'], ['pad', '패드'], ['drum', '드럼']];
  const DRUMS = ['킥', '스네어', '하이햇', '열린 하이햇', '박수', '낮은 탐', '높은 탐', '심벌'];
  const mtof = (p) => 440 * Math.pow(2, (Number(p) - 69) / 12);
  function noise(a) {
    if (!noiseBuf) {
      noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return noiseBuf;
  }
  // 소리 크기 봉투: 켜짐(atk) → 유지(hold, sus 가 있으면 그 비율까지 줄어듦) → 꺼짐(rel). 끝나는 시각을 gn.end 에 적는다
  function env(a, out, t, v, atk, hold, rel, sus) {
    const gn = a.createGain(); v = Math.max(0.0002, Math.min(1, v)); hold = Math.max(0.01, hold);
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.linearRampToValueAtTime(v, t + atk);
    if (sus != null) gn.gain.exponentialRampToValueAtTime(Math.max(0.0001, v * sus), t + atk + hold);
    else gn.gain.setValueAtTime(v, t + atk + hold);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + atk + hold + rel);
    gn.connect(out); gn.end = t + atk + hold + rel + 0.03;
    return gn;
  }
  function osc(a, dst, t, type, f0, f1, slide, detune) {
    const o = a.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(Math.max(20, f0), t);
    if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + slide);
    if (detune) o.detune.setValueAtTime(detune, t);
    o.connect(dst); o.start(t); o.stop(dst.end || t + 1);
    return o;
  }
  function filt(a, dst, type, f, qv) {
    const fl = a.createBiquadFilter(); fl.type = type; fl.frequency.value = f; if (qv) fl.Q.value = qv;
    fl.connect(dst); fl.end = dst.end;
    return fl;
  }
  function hiss(a, dst, t) { const s = a.createBufferSource(); s.buffer = noise(a); s.loop = true; s.connect(dst); s.start(t, Math.random() * 0.5); s.stop(dst.end || t + 1); }
  function drum(a, out, t, row, v) {
    v *= 1.6;
    switch (Number(row) || 0) {
      case 0: osc(a, env(a, out, t, v, 0.002, 0.04, 0.2), t, 'sine', 150, 42, 0.13); break; // 킥
      case 1: hiss(a, filt(a, env(a, out, t, v * 0.7, 0.001, 0.02, 0.15), 'highpass', 1400), t); osc(a, env(a, out, t, v * 0.45, 0.001, 0.02, 0.09), t, 'triangle', 200, 120, 0.08); break; // 스네어
      case 2: hiss(a, filt(a, env(a, out, t, v * 0.4, 0.001, 0.01, 0.04), 'highpass', 7000), t); break; // 하이햇
      case 3: hiss(a, filt(a, env(a, out, t, v * 0.35, 0.001, 0.05, 0.25), 'highpass', 6000), t); break; // 열린 하이햇
      case 4: [0, 0.012, 0.024].forEach((d, i) => hiss(a, filt(a, env(a, out, t + d, v * 0.6, 0.001, 0.008, i === 2 ? 0.13 : 0.012), 'bandpass', 1500, 1.2), t + d)); break; // 박수
      case 5: osc(a, env(a, out, t, v * 0.9, 0.002, 0.05, 0.22), t, 'sine', 130, 75, 0.2); break; // 낮은 탐
      case 6: osc(a, env(a, out, t, v * 0.9, 0.002, 0.04, 0.18), t, 'sine', 230, 140, 0.16); break; // 높은 탐
      default: hiss(a, filt(a, env(a, out, t, v * 0.35, 0.002, 0.08, 0.7), 'highpass', 4500), t); // 심벌
    }
  }
  // 악기 하나로 음 하나를 낸다 (dur: 초)
  function voice(a, out, t, inst, p, dur, v) {
    if (inst === 'drum') return drum(a, out, t, p, v);
    const f = mtof(p); dur = Math.max(0.05, dur);
    let e;
    switch (inst) {
      case 'piano': { // 세모 + 배음, 치고 나서 점점 줄어든다
        e = env(a, out, t, v * 1.3, 0.004, dur, 0.3, 0.3);
        osc(a, e, t, 'triangle', f);
        const hi = a.createGain(); hi.gain.value = 0.3; hi.connect(e); hi.end = e.end; osc(a, hi, t, 'sine', f * 2);
        break;
      }
      case 'saw': e = filt(a, env(a, out, t, v * 0.5, 0.008, dur * 0.95, 0.08), 'lowpass', 2600); osc(a, e, t, 'sawtooth', f); osc(a, e, t, 'sawtooth', f, 0, 0, 9); break;
      case 'tri': osc(a, env(a, out, t, v, 0.015, dur * 0.95, 0.06), t, 'triangle', f); break;
      case 'bass': e = env(a, out, t, v * 1.2, 0.005, dur * 0.95, 0.1, 0.6); osc(a, e, t, 'triangle', f); osc(a, e, t, 'sine', f); break;
      case 'pad': e = filt(a, env(a, out, t, v * 0.4, Math.min(0.12, dur * 0.4), dur, 0.4), 'lowpass', 1500); osc(a, e, t, 'sawtooth', f, 0, 0, -8); osc(a, e, t, 'sawtooth', f, 0, 0, 8); osc(a, e, t, 'sine', f); break;
      default: osc(a, env(a, out, t, v * 0.5, 0.004, dur * 0.9, 0.04), t, 'square', f); // square: 8비트 가락
    }
  }
  const midi = (tok) => { const m = /^([A-Ga-g])([#b]?)(\d)$/.exec(tok); return m ? NOTE[m[1].toUpperCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12 : -1; };

  const Audio = CE.Audio = {
    muted: false,
    play(def) { // 효과음 하나
      if (!def || Audio.muted) return;
      const a = ctx(); if (!a) return;
      if (def.data) return void buffer(a, def).then(b => { if (!b) return; const s = a.createBufferSource(), gn = a.createGain(); s.buffer = b; gn.gain.value = def.vol == null ? 0.6 : Number(def.vol); s.connect(gn); gn.connect(master); s.start(); }).catch(() => {});
      try { tone(a, a.currentTime + 0.005, def); } catch (e) { /* 소리는 실패해도 게임은 계속 */ }
    },
    sfx(P, id) { if (id) Audio.play(CE.byId(P.sounds, id)); },
    // 배경음: 가져온 파일(data) > 칸 찍기(seq) > 옛 방식 { bpm, wave, tracks: ['C4 E4 G4 - . C5', 'C2 - G2 -'] }  '-' 는 앞 음 이어가기, '.' 는 쉼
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
      if (def.seq) { // 칸 찍기 배경음: 칸마다 def.seq 를 다시 읽으므로 고치면 다음 바퀴에 바로 들린다
        const bus = a.createGain(); bus.connect(master);
        song = { i: 0, t: a.currentTime + 0.08, bus, marks: [] };
        const pumpSeq = () => {
          if (!song) return;
          while (song.t < a.currentTime + 0.3) {
            const q = def.seq || {}, steps = Math.max(1, Math.floor(Number(q.steps)) || 16), i = song.i % steps;
            const step = 60 / Math.max(30, Number(def.bpm) || 120) / Math.max(1, Number(q.spb) || 4), mv = def.vol == null ? 0.25 : Number(def.vol);
            (q.layers || []).forEach(l => {
              if (!l || l.mute || (Audio.solo && Audio.solo !== l.id)) return;
              const lv = mv * (l.vol == null ? 0.8 : Number(l.vol));
              if (!(lv > 0)) return;
              (l.notes || []).forEach(n => { if (n.s === i) { try { voice(a, song.bus, song.t, l.inst, n.p, step * Math.max(1, n.l || 1), lv); } catch (e) { /* 무시 */ } } });
            });
            song.marks.push({ t: song.t, i });
            if (song.marks.length > 64) song.marks.shift();
            song.i = (i + 1) % steps; song.t += step;
          }
        };
        pumpSeq(); songTimer = setInterval(pumpSeq, 100);
        return;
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
    stopMusic() {
      clearInterval(songTimer);
      if (song && song.bus && ac) { const b = song.bus; try { b.gain.setTargetAtTime(0, ac.currentTime, 0.02); } catch (e) { /* 무시 */ } setTimeout(() => { try { b.disconnect(); } catch (e) { /* 무시 */ } }, 400); }
      song = null; songId = '';
      if (fileSrc) { try { fileSrc.stop(); } catch (e) { /* 무시 */ } fileSrc = null; }
    },
    /* ---- 칸 찍기 배경음(에디터와 함께 쓰는 것) ---- */
    INSTS, DRUMS,
    solo: '', // 에디터의 "혼자 듣기": 이 레이어만 낸다 (저장되지 않음)
    playingId() { return songId; },
    // 지금 울리는 칸 번호. 칸 찍기 배경음이 아니거나 멈춰 있으면 -1
    songPos() {
      if (!song || !song.marks || !ac) return -1;
      const m = song.marks, now = ac.currentTime;
      while (m.length > 1 && m[1].t <= now) m.shift();
      return m[0] && m[0].t <= now ? m[0].i : -1;
    },
    // 음 하나 들어보기. inst: 악기, p: MIDI 번호(드럼은 줄 번호), dur: 초
    note(inst, p, dur, v) {
      if (Audio.muted) return;
      const a = ctx(); if (!a) return;
      try { voice(a, master, a.currentTime + 0.005, inst, p, dur || 0.25, v == null ? 0.25 : Number(v)); } catch (e) { /* 무시 */ }
    },
    // 옛 방식(글자로 적은 tracks)을 칸 찍기 자료로 바꾼다. def 는 건드리지 않는다
    seqFromTracks(def) {
      const tracks = ((def && def.tracks) || []).map(parseTrack).filter(t => t.length);
      const steps = tracks.length ? Math.max(...tracks.map(t => t.length)) : 32;
      const first = { square: 'square', sawtooth: 'saw', triangle: 'tri', sine: 'piano' }[def && def.wave] || 'square';
      const insts = [first, 'bass', 'square'], names = ['가락', '베이스', '화음'];
      const layers = tracks.map((tr, ti) => {
        const notes = [];
        for (let i = 0; i < steps; i++) {
          const p = midi(tr[i % tr.length]);
          if (p < 0) continue;
          let l = 1;
          while (i + l < steps && tr[(i + l) % tr.length] === '-') l++;
          notes.push({ s: i, p, l });
        }
        return { id: 'ly' + (ti + 1), name: names[ti] || '레이어 ' + (ti + 1), inst: insts[ti] || 'square', vol: ti ? 0.8 : 1, mute: false, notes };
      });
      if (!layers.length) layers.push({ id: 'ly1', name: '피아노', inst: 'piano', vol: 0.8, mute: false, notes: [] });
      return { steps, spb: tracks.length ? 2 : 4, layers };
    },
    setVolume(v) { vol = Math.max(0, Math.min(1, v)); if (master) master.gain.value = vol; },
    unlock() { ctx(); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
