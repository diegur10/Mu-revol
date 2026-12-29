// 8-Bit Web Audio API synthesizer for authentic MU Online & chiptune SFX

class SoundEngine8Bit {
  private ctx: AudioContext | null = null;
  public muted = false;
  private bgmTimer: number | null = null;
  private bgmPlaying = false;
  private noteIdx = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'square',
    volume = 0.08,
    slideToFreq?: number,
    delay = 0
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideToFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideToFreq), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playAttack(kind: 'sword' | 'magic' | 'bow' | 'scepter') {
    if (kind === 'sword') {
      this.playTone(320, 0.09, 'sawtooth', 0.07, 110);
    } else if (kind === 'magic') {
      this.playTone(540, 0.14, 'square', 0.06, 220);
      this.playTone(720, 0.12, 'triangle', 0.04, 340, 0.03);
    } else if (kind === 'bow') {
      this.playTone(780, 0.08, 'triangle', 0.07, 260);
    } else {
      this.playTone(220, 0.14, 'sawtooth', 0.08, 90);
    }
  }

  playHit(isCritOrExc: boolean) {
    if (isCritOrExc) {
      this.playTone(620, 0.07, 'square', 0.08, 940);
      this.playTone(940, 0.09, 'square', 0.06, 1280, 0.04);
    } else {
      this.playTone(170, 0.06, 'triangle', 0.06, 85);
    }
  }

  // Dramatic celestial choir-chord swell for Jewel Drops & Item Upgrades
  playJewelDrop() {
    if (this.muted) return;

    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Lush resonant chord ("Ahhh" choir + orchestral brass feel)
    const freqs = [196.0, 293.66, 392.0, 493.88, 587.33, 783.99];
    freqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = i % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime((i - 2.5) * 7, now);

      // Vowel-like formant lowpass sweep for warm choral swell
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520, now);
      filter.frequency.exponentialRampToValueAtTime(2200, now + 0.35);
      filter.frequency.exponentialRampToValueAtTime(900, now + 1.85);
      filter.Q.value = 2.4;

      const peak = i < 2 ? 0.055 : i < 4 ? 0.045 : 0.032;
      gain.gain.setValueAtTime(0.0008, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.14);
      gain.gain.setValueAtTime(peak * 0.9, now + 0.55);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.95);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 2.0);
    });

    // Subtle shimmering top sparkle to keep the jewel drop unmistakable
    this.playTone(1567.98, 0.25, 'sine', 0.08, undefined, 0.02);
    this.playTone(2349.32, 0.55, 'triangle', 0.05, undefined, 0.08);
  }

  // Same dramatic sound when upgrading an item with Bless / Soul / Life / Chaos
  playItemUpgrade() {
    this.playJewelDrop();
  }

  playLootPickup() {
    this.playTone(523.25, 0.06, 'square', 0.06);
    this.playTone(783.99, 0.09, 'square', 0.06, undefined, 0.05);
  }

  private lastGetItemAt = 0;

  // Classic MU Online item move / equip / unequip bag sound
  playGetItem() {
    if (this.muted || typeof window === 'undefined') return;
    const now = performance.now();
    if (now - this.lastGetItemAt < 50) return;
    this.lastGetItemAt = now;
    try {
      const audio = new Audio('/assets/aistudio/pGetItem_7c2f5d08.wav');
      audio.volume = 0.85;
      audio.play().catch(() => {});
    } catch {
      // ignore playback restrictions
    }
  }

  private lastPotionAt = 0;

  // Classic MU Online potion drink sound
  playPotion() {
    if (this.muted || typeof window === 'undefined') return;
    const now = performance.now();
    if (now - this.lastPotionAt < 90) return;
    this.lastPotionAt = now;
    try {
      const audio = new Audio('/assets/aistudio/pDrink_f1309859.wav');
      audio.volume = 0.85;
      audio.play().catch(() => {});
    } catch {
      // ignore playback restrictions
    }
  }

  private lastLevelUpAt = 0;

  // Classic MU Online Level Up sound
  playLevelUp() {
    if (this.muted || typeof window === 'undefined') return;
    const now = performance.now();
    if (now - this.lastLevelUpAt < 120) return;
    this.lastLevelUpAt = now;
    try {
      const audio = new Audio('/assets/aistudio/pLevelUp_3c7596be.wav');
      audio.volume = 0.88;
      audio.play().catch(() => {});
    } catch {
      // ignore playback restrictions
    }
  }

  playSkillMasteryUp() {
    const notes = [587.33, 739.99, 880, 1174.66];
    notes.forEach((n, i) => {
      this.playTone(n, 0.12, 'triangle', 0.08, undefined, i * 0.07);
    });
  }

  playChaosSuccess() {
    const notes = [440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((n, i) => {
      this.playTone(n, 0.18, 'square', 0.09, undefined, i * 0.08);
    });
  }

  playChaosFail() {
    this.playTone(240, 0.22, 'sawtooth', 0.09, 120);
    this.playTone(160, 0.32, 'sawtooth', 0.09, 75, 0.18);
  }

  playPlayerDeath() {
    this.playTone(330, 0.16, 'sawtooth', 0.09, 220);
    this.playTone(247, 0.18, 'sawtooth', 0.09, 165, 0.14);
    this.playTone(175, 0.36, 'triangle', 0.1, 82, 0.3);
  }

  private bloodCastleAudio: HTMLAudioElement | null = null;

  playBloodCastleStart() {
    if (this.muted || typeof window === 'undefined') return;
    this.stopMusic();
    try {
      if (!this.bloodCastleAudio) {
        const audio = new Audio('/assets/aistudio/iBloodCastle_1775e2e0.wav');
        audio.preload = 'auto';
        audio.loop = true;
        audio.volume = 0.85;
        this.bloodCastleAudio = audio;
      }
      this.bloodCastleAudio.loop = true;
      this.bloodCastleAudio.currentTime = 0;
      this.bloodCastleAudio.volume = 0.85;
      this.bloodCastleAudio.play().catch(() => {});
    } catch {
      // ignore playback restrictions
    }
  }

  stopBloodCastleAudio() {
    if (this.bloodCastleAudio) {
      try {
        this.bloodCastleAudio.pause();
        this.bloodCastleAudio.currentTime = 0;
      } catch {
        // ignore
      }
    }
  }

  private crowAudio: HTMLAudioElement | null = null;
  private lastCrowAt = 0;

  playCrow() {
    if (this.muted || typeof window === 'undefined') return;
    const now = performance.now();
    if (now - this.lastCrowAt < 400) return;
    this.lastCrowAt = now;
    try {
      if (!this.crowAudio) {
        const audio = new Audio('/assets/aistudio/eCrow_688fd37a.wav');
        audio.preload = 'auto';
        this.crowAudio = audio;
      }
      this.crowAudio.currentTime = 0;
      this.crowAudio.volume = 0.9;
      this.crowAudio.play().catch(() => {});
    } catch {
      // ignore playback restrictions
    }
  }

  stopCrow() {
    if (this.crowAudio) {
      try {
        this.crowAudio.pause();
        this.crowAudio.currentTime = 0;
      } catch {
        // ignore
      }
    }
  }

  private knightDefenseAudio: HTMLAudioElement | null = null;
  private lastKnightDefenseAt = 0;

  playKnightDefense() {
    if (this.muted || typeof window === 'undefined') return;
    const now = performance.now();
    if (now - this.lastKnightDefenseAt < 150) return;
    this.lastKnightDefenseAt = now;
    try {
      if (!this.knightDefenseAudio) {
        const audio = new Audio('/assets/aistudio/sKnightDefense_bb125c58.wav');
        audio.preload = 'auto';
        this.knightDefenseAudio = audio;
      }
      this.knightDefenseAudio.currentTime = 0;
      this.knightDefenseAudio.volume = 0.85;
      this.knightDefenseAudio.play().catch(() => {});
    } catch {
      // ignore playback restrictions
    }
  }

  private lastIceFreezeAt = 0;

  playElfIceFreeze() {
    if (this.muted || typeof window === 'undefined') return;
    const now = performance.now();
    if (now - this.lastIceFreezeAt < 140) return;
    this.lastIceFreezeAt = now;
    try {
      const audio = new Audio('/assets/aistudio/sIce_6b3de30d.wav');
      audio.volume = 0.8;
      audio.play().catch(() => {});
    } catch {
      // ignore playback restrictions
    }
  }

  private lastTripleShotAt = 0;

  playElfTripleShot() {
    if (this.muted || typeof window === 'undefined') return;
    const now = performance.now();
    if (now - this.lastTripleShotAt < 75) return;
    this.lastTripleShotAt = now;
    try {
      const audio = new Audio('/assets/aistudio/eCrossbow_9110eaf0.wav');
      audio.volume = 0.78;
      audio.play().catch(() => {});
    } catch {
      // ignore playback restrictions
    }
  }

  private lastElfHurtAt = 0;

  // Triggered when the Fairy Elf takes normal (non-lethal) damage
  playElfHurt() {
    if (this.muted || typeof window === 'undefined') return;
    const now = performance.now();
    if (now - this.lastElfHurtAt < 450) return;
    this.lastElfHurtAt = now;
    try {
      const audio = new Audio('/assets/aistudio/pFemaleScream1_469133e1.wav');
      audio.volume = 0.78;
      audio.play().catch(() => {});
    } catch {
      // ignore playback restrictions
    }
  }

  // Triggered exclusively when the Fairy Elf dies
  playElfDeath() {
    if (this.muted || typeof window === 'undefined') return;
    try {
      const audio = new Audio('/assets/aistudio/pFemaleScream2_eae7d56d.wav');
      audio.volume = 0.85;
      audio.play().catch(() => {});
    } catch {
      // ignore playback restrictions
    }
  }

  private lastMaleHurtAt = 0;
  private maleHurtIdx = 0;

  // Triggered when male characters (DK, DW, MG, DL) take normal (non-lethal) damage
  playMaleHurt() {
    if (this.muted || typeof window === 'undefined') return;
    const now = performance.now();
    if (now - this.lastMaleHurtAt < 450) return;
    this.lastMaleHurtAt = now;
    const urls = [
      '/assets/aistudio/pMaleScream1_c1fc1dac.wav',
      '/assets/aistudio/pMaleScream2_db6c1b9f.wav',
      '/assets/aistudio/pMaleScream3_8b3f6af2.wav',
    ];
    const url = urls[this.maleHurtIdx % urls.length];
    this.maleHurtIdx += 1;
    try {
      const audio = new Audio(url);
      audio.volume = 0.78;
      audio.play().catch(() => {});
    } catch {
      // ignore playback restrictions
    }
  }

  // Triggered exclusively when male characters (DK, DW, MG, DL) die
  playMaleDeath() {
    if (this.muted || typeof window === 'undefined') return;
    try {
      const audio = new Audio('/assets/aistudio/pMaleDie_2797b91b.wav');
      audio.volume = 0.85;
      audio.play().catch(() => {});
    } catch {
      // ignore playback restrictions
    }
  }

  private lastIqLaughAt = 0;
  private lastIqAttackAt = 0;
  private iqLaughIdx = 0;
  private iqAttackIdx = 0;

  playIceQueenLaugh() {
    if (this.muted || typeof window === 'undefined') return;
    const now = performance.now();
    if (now - this.lastIqLaughAt < 2500) return;
    this.lastIqLaughAt = now;
    const url =
      this.iqLaughIdx % 2 === 0
        ? '/assets/aistudio/mIceQueen1_d1ebb43e.wav'
        : '/assets/aistudio/mIceQueen2_7d04fce3.wav';
    this.iqLaughIdx += 1;
    try {
      const audio = new Audio(url);
      audio.volume = 0.85;
      audio.play().catch(() => {});
    } catch {
      // ignore playback restrictions
    }
  }

  playIceQueenAttack() {
    if (this.muted || typeof window === 'undefined') return;
    const now = performance.now();
    if (now - this.lastIqAttackAt < 240) return;
    this.lastIqAttackAt = now;
    const url =
      this.iqAttackIdx % 2 === 0
        ? '/assets/aistudio/mIceQueenAttack1_1e718940.wav'
        : '/assets/aistudio/mIceQueenAttack2_9428a131.wav';
    this.iqAttackIdx += 1;
    try {
      const audio = new Audio(url);
      audio.volume = 0.85;
      audio.play().catch(() => {});
    } catch {
      // ignore playback restrictions
    }
  }

  playIceQueenDeath() {
    if (this.muted || typeof window === 'undefined') return;
    try {
      const audio = new Audio('/assets/aistudio/mIceQueenDie_e30c7cc6.wav');
      audio.volume = 0.9;
      audio.play().catch(() => {});
    } catch {
      // ignore playback restrictions
    }
  }

  private btnClickAudio: HTMLAudioElement | null = null;
  private btnCloseAudio: HTMLAudioElement | null = null;
  private lastUiSfxAt = 0;

  playButtonClick() {
    if (this.muted || typeof window === 'undefined') return;
    const now = performance.now();
    if (now - this.lastUiSfxAt < 45) return;
    this.lastUiSfxAt = now;
    try {
      if (!this.btnClickAudio) {
        this.btnClickAudio = new Audio('/assets/aistudio/iButtonClick_1f24ea67.wav');
        this.btnClickAudio.preload = 'auto';
      }
      this.btnClickAudio.currentTime = 0;
      this.btnClickAudio.volume = 0.72;
      this.btnClickAudio.play().catch(() => {});
    } catch {
      // ignore playback restrictions
    }
  }

  playButtonClose() {
    if (this.muted || typeof window === 'undefined') return;
    const now = performance.now();
    if (now - this.lastUiSfxAt < 45) return;
    this.lastUiSfxAt = now;
    try {
      if (!this.btnCloseAudio) {
        this.btnCloseAudio = new Audio('/assets/aistudio/iButtonError_2588e9c3.wav');
        this.btnCloseAudio.preload = 'auto';
      }
      this.btnCloseAudio.currentTime = 0;
      this.btnCloseAudio.volume = 0.72;
      this.btnCloseAudio.play().catch(() => {});
    } catch {
      // ignore playback restrictions
    }
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.muted) {
      this.stopMusic();
      this.stopBloodCastleAudio();
      this.stopCrow();
    }
    return this.muted;
  }

  startMusic() {
    if (this.bgmPlaying || this.muted) return;
    this.bgmPlaying = true;
    // Medieval 8-bit minor fantasy arpeggio inspired by Lorencia/Dungeon mood
    const melody = [
      293.66, 349.23, 440.0, 392.0, 349.23, 329.63, 293.66, 261.63,
      293.66, 349.23, 440.0, 523.25, 493.88, 440.0, 392.0, 329.63,
    ];
    const bass = [146.83, 146.83, 174.61, 174.61, 130.81, 130.81, 146.83, 110.0];
    this.bgmTimer = window.setInterval(() => {
      if (this.muted) return;
      const m = melody[this.noteIdx % melody.length];
      const b = bass[Math.floor(this.noteIdx / 2) % bass.length];
      this.playTone(m, 0.22, 'triangle', 0.024);
      if (this.noteIdx % 2 === 0) {
        this.playTone(b, 0.35, 'square', 0.014);
      }
      this.noteIdx++;
    }, 340);
  }

  stopMusic() {
    this.bgmPlaying = false;
    if (this.bgmTimer !== null) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

export const sfx8Bit = new SoundEngine8Bit();
