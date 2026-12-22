import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { AlarmSoundId } from '../types/alarm';

class AlarmAudioEngine {
  private ctx: AudioContext | null = null;
  private intervalId: number | null = null;
  private isPlaying = false;
  private volume = 0.25;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private playPattern(soundId: AlarmSoundId, vol: number): void {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;

    const beep = (
      freq: number,
      startOffset: number,
      duration: number,
      type: OscillatorType = 'sine'
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(vol, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        now + startOffset + duration
      );
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    switch (soundId) {
      case 'pulse':
        beep(880, 0, 0.14, 'triangle');
        beep(880, 0.2, 0.14, 'triangle');
        beep(1174, 0.42, 0.22, 'triangle');
        break;
      case 'radar':
        beep(1046, 0, 0.1, 'square');
        beep(1046, 0.16, 0.1, 'square');
        beep(1046, 0.32, 0.1, 'square');
        beep(1046, 0.48, 0.1, 'square');
        break;
      case 'chime':
        beep(523.25, 0, 0.3, 'sine');
        beep(659.25, 0.18, 0.3, 'sine');
        beep(783.99, 0.36, 0.4, 'sine');
        break;
      case 'siren': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(600, now);
        osc.frequency.linearRampToValueAtTime(1250, now + 0.45);
        osc.frequency.linearRampToValueAtTime(600, now + 0.9);
        gain.gain.setValueAtTime(vol * 0.6, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.92);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.95);
        break;
      }
    }
  }

  preview(soundId: AlarmSoundId): void {
    try {
      this.playPattern(soundId, 0.25);
    } catch {
      // Browser autoplay restriction before interaction
    }
  }

  start(soundId: AlarmSoundId, vibrate: boolean): void {
    this.stop();
    this.isPlaying = true;
    this.volume = 0.22;

    const tick = () => {
      if (!this.isPlaying) return;
      try {
        this.playPattern(soundId, this.volume);
        // Gradual wake-up volume ramp
        this.volume = Math.min(0.75, this.volume + 0.04);
      } catch {
        // Ignore audio errors if blocked
      }
      if (vibrate) {
        Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => {
          if (navigator.vibrate) {
            navigator.vibrate([220, 120, 220]);
          }
        });
      }
    };

    tick();
    this.intervalId = window.setInterval(tick, 1250);
  }

  stop(): void {
    this.isPlaying = false;
    if (this.intervalId !== null) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }
    if (navigator.vibrate) {
      navigator.vibrate(0);
    }
  }
}

export const alarmAudio = new AlarmAudioEngine();
