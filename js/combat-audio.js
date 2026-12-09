const tracks = {
  'fire-flame': ['audio/weapons/fire-flame.wav', 0.40],
  'fire-electric': ['audio/weapons/fire-electric.wav', 0.34],
  // Placeholder: the canister hiss reuses the spray sample until a dedicated WAV is recorded.
  'fire-cryo': ['audio/weapons/fire-flame.wav', 0.30],
  'fire-heavy': ['audio/staple/fire-heavy.mp3', 0.42],
  laser: ['audio/staple/laser.mp3', 0.37],
  blast: ['audio/staple/blast.mp3', 0.60],
  'hit-soft': ['audio/staple/hit-soft.mp3', 0.46],
  'hit-hard': ['audio/staple/hit-hard.mp3', 0.49],
  'hit-glass': ['audio/staple/hit-glass.mp3', 0.55],
};

export class CombatAudio {
  constructor(createAudio) {
    this.createAudio = createAudio;
    this.enabled = true;
    this.voices = new Map();
    this.impacts = new Map();
  }

  play(sound, gain = 1) {
    const track = tracks[sound];
    if (!this.enabled || !track) return;
    const [src, volume] = track;
    const now = Date.now();
    let group = this.voices.get(sound);
    if (!group) {
      group = { last: -Infinity, cursor: 0, contexts: [] };
      this.voices.set(sound, group);
    }
    if (now - group.last < 46) return;
    group.last = now;
    try {
      const index = group.cursor;
      let context = group.contexts[index];
      if (!context) {
        context = this.createAudio();
        if (!context) return;
        context.src = src;
        group.contexts[index] = context;
      } else {
        context.stop();
      }
      context.volume = volume * gain;
      group.cursor = (index + 1) % 2;
      context.play();
    } catch {
      // Some test and simulator environments have no audio output.
    }
  }

  impact(category, sound, priority, gain) {
    if (priority > (this.impacts.get(category)?.priority ?? 0)) {
      this.impacts.set(category, { sound, priority, gain });
    }
  }

  flushImpacts() {
    for (const { sound, gain } of this.impacts.values()) this.play(sound, gain);
    this.impacts.clear();
  }

  stop() {
    this.impacts.clear();
    for (const { contexts } of this.voices.values()) {
      for (const context of contexts) context?.stop();
    }
  }
}
