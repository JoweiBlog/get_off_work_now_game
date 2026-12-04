const volume = {
  'fire-heavy': 0.42, laser: 0.37, blast: 0.6, 'hit-soft': 0.46,
  'hit-hard': 0.49, 'hit-glass': 0.55,
};

export class CombatAudio {
  constructor() {
    this.enabled = true;
    this.voices = new Map();
    this.impacts = new Map();
  }

  play(sound, gain = 1) {
    if (!this.enabled || !wx.createInnerAudioContext) return;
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
        context = wx.createInnerAudioContext();
        context.src = 'audio/staple/' + sound + '.mp3';
        group.contexts[index] = context;
      } else {
        context.stop();
      }
      context.volume = volume[sound] * gain;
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
