// Tiny WebAudio blips, synthesized on the spot — no audio files, no network.
let audioCtx = null;
let muted = false;

export function toggleSound() {
  muted = !muted;
  return muted;
}

export function playTone(kind) {
  if (muted) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const notes = {
      move: [330, 0.07, 'sine'], hit: [160, 0.14, 'square'], crit: [720, 0.2, 'square'],
      miss: [520, 0.1, 'sine'], ability: [560, 0.16, 'triangle'],
      hurt: [110, 0.18, 'sawtooth'], win: [784, 0.35, 'triangle'], select: [440, 0.05, 'sine'],
    }[kind] || [440, 0.08, 'sine'];
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = notes[2];
    osc.frequency.value = notes[0];
    gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + notes[1]);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + notes[1]);
  } catch {
    // Sound is garnish; a blocked AudioContext never stops the game.
  }
}
