// Pixel Hardware & Sensory Utilities: Web Audio warm chimes, Haptics, Screen Wake Lock

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq: number, duration: number, delay = 0, gainPeak = 0.14) {
  const ctx = getAudioContext();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  // Warm marimba-like sine/triangle blend
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(start);
  osc.stop(start + duration + 0.02);
}

export function triggerCue(
  kind: 'tick' | 'go' | 'rest' | 'complete' | 'tap',
  soundEnabled: boolean,
  hapticsEnabled: boolean
) {
  if (hapticsEnabled && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      switch (kind) {
        case 'tap':
          navigator.vibrate(10);
          break;
        case 'tick':
          navigator.vibrate(18);
          break;
        case 'go':
          navigator.vibrate([35, 45, 55]);
          break;
        case 'rest':
          navigator.vibrate([25, 40, 25]);
          break;
        case 'complete':
          navigator.vibrate([40, 50, 40, 50, 90]);
          break;
      }
    } catch {
      // Ignore if vibration blocked
    }
  }

  if (!soundEnabled) return;
  switch (kind) {
    case 'tap':
      playTone(523.25, 0.06, 0, 0.06);
      break;
    case 'tick':
      playTone(587.33, 0.09, 0, 0.09); // D5 soft tick
      break;
    case 'go':
      playTone(523.25, 0.14, 0, 0.14); // C5 -> G5 warm start
      playTone(783.99, 0.24, 0.09, 0.16);
      break;
    case 'rest':
      playTone(659.25, 0.15, 0, 0.12); // E5 -> C5 exhale cue
      playTone(523.25, 0.24, 0.1, 0.12);
      break;
    case 'complete':
      // Warm major 9th arpeggio
      playTone(523.25, 0.18, 0, 0.14);
      playTone(659.25, 0.18, 0.1, 0.14);
      playTone(783.99, 0.2, 0.2, 0.15);
      playTone(1046.5, 0.42, 0.31, 0.17);
      break;
  }
}

// Wake Lock for Pixel screen during active workout timers
interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

let wakeSentinel: WakeLockSentinelLike | null = null;

export async function requestScreenWakeLock(): Promise<void> {
  if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
  try {
    const nav = navigator as Navigator & {
      wakeLock: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
    };
    wakeSentinel = await nav.wakeLock.request('screen');
  } catch {
    // Fallback silently if battery saver blocks wakeLock
  }
}

export async function releaseScreenWakeLock(): Promise<void> {
  if (!wakeSentinel) return;
  try {
    await wakeSentinel.release();
  } catch {
    // Ignore
  } finally {
    wakeSentinel = null;
  }
}

export function syncThemeMeta(theme: 'warm-light' | 'warm-dusk') {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-theme', theme);
  const meta = document.getElementById('meta-theme-color');
  if (meta) {
    meta.setAttribute('content', theme === 'warm-dusk' ? '#1A1714' : '#FAF7F2');
  }
}
