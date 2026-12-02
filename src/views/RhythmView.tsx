import React, { useRef, useState } from 'react';
import {
  Calendar,
  Download,
  Gauge,
  Moon,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sun,
  Upload,
  Vibrate,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { UserState } from '../types';
import { computeRhythmMetrics } from '../utils/progression';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface RhythmViewProps {
  userState: UserState;
  installPrompt: BeforeInstallPromptEvent | null;
  onTriggerInstall: () => void;
  onUpdateState: (updater: (prev: UserState) => UserState) => void;
  onOpenBaseline: () => void;
  onResetProgress: () => void;
}

export const RhythmView: React.FC<RhythmViewProps> = ({
  userState,
  installPrompt,
  onTriggerInstall,
  onUpdateState,
  onOpenBaseline,
  onResetProgress,
}) => {
  const rhythm = computeRhythmMetrics(userState);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(userState, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cadence-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('Backup JSON downloaded to your Pixel.');
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as UserState;
        if (parsed && parsed.familyProgress && Array.isArray(parsed.history)) {
          onUpdateState(() => parsed);
          setStatusMsg('Workout history & mastery tiers restored!');
        } else {
          setStatusMsg('Invalid backup file format.');
        }
      } catch {
        setStatusMsg('Could not parse backup file.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="animate-in" style={{ padding: '10px 18px 28px', position: 'relative', zIndex: 1 }}>
      <header style={{ marginBottom: '16px' }}>
        <div
          style={{
            fontSize: '0.73rem',
            fontWeight: 700,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: 'var(--eucalyptus)',
          }}
        >
          HABIT ENGINE & PIXEL SETTINGS
        </div>
        <h1 className="font-display" style={{ fontSize: '1.6rem', lineHeight: 1.15 }}>
          Rhythm & Profile
        </h1>
      </header>

      {/* Stats Grid */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, 1fr)',
          gap: '10px',
          marginBottom: '16px',
        }}
      >
        <div className="card" style={{ padding: '14px' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--ink-muted)' }}>
            FORGIVING STREAK
          </div>
          <div
            className="font-mono"
            style={{ fontSize: '1.55rem', fontWeight: 700, color: 'var(--terracotta-deep)' }}
          >
            {rhythm.forgivingStreakDays} days
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--sage-deep)', fontWeight: 600 }}>
            <ShieldCheck size={12} style={{ verticalAlign: 'middle' }} /> Rest days protected
          </div>
        </div>

        <div className="card" style={{ padding: '14px' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--ink-muted)' }}>
            TOTAL SESSIONS
          </div>
          <div className="font-mono" style={{ fontSize: '1.55rem', fontWeight: 700 }}>
            {rhythm.totalSessions}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--ink-secondary)' }}>
            {rhythm.totalMinutes} active minutes
          </div>
        </div>
      </section>

      {/* 14-Day Consistency Heatmap */}
      <section className="card" style={{ padding: '15px 16px', marginBottom: '16px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '10px',
          }}
        >
          <span style={{ fontWeight: 700, fontSize: '0.9rem', display: 'flex', gap: '6px', alignItems: 'center' }}>
            <Calendar size={16} style={{ color: 'var(--sage)' }} /> 14-Day Consistency
          </span>
          <span style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
            Green = Full · Gold = Rescue
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '7px' }}>
          {rhythm.last14Days.map((d) => (
            <div
              key={d.dateISO}
              style={{
                padding: '6px 0',
                borderRadius: '10px',
                textAlign: 'center',
                background: d.completed
                  ? d.isRescue
                    ? 'var(--ochre-soft)'
                    : 'var(--sage-soft)'
                  : 'var(--bg-linen)',
                border: `1.5px solid ${
                  d.completed
                    ? d.isRescue
                      ? 'var(--ochre)'
                      : 'var(--sage)'
                    : d.isToday
                      ? 'var(--terracotta)'
                      : 'var(--border-subtle)'
                }`,
              }}
            >
              <div style={{ fontSize: '0.66rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
                {d.dayLetter}
              </div>
              <div style={{ fontSize: '0.74rem', fontWeight: 700 }}>
                {d.dateISO.slice(8)}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Google Pixel Home-Screen PWA Card */}
      <section
        className="card"
        style={{
          padding: '15px 16px',
          marginBottom: '16px',
          background: 'linear-gradient(145deg, var(--bg-surface), var(--sage-soft) 180%)',
        }}
      >
        <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: '12px',
              background: 'var(--sage-soft)',
              color: 'var(--sage-deep)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Smartphone size={20} />
          </div>
          <div style={{ flex: 1 }}>
            <h3 style={{ fontSize: '0.94rem', marginBottom: '3px' }}>
              Google Pixel Standalone App
            </h3>
            <p style={{ fontSize: '0.79rem', color: 'var(--ink-secondary)', margin: 0 }}>
              Works 100% offline in your dorm with screen Wake-Lock and tactile haptics.{' '}
              {installPrompt
                ? 'Tap below to install directly to your Pixel home screen:'
                : 'In Chrome on your Pixel, tap ⋮ → "Add to Home screen / Install app" for full-screen standalone mode.'}
            </p>
            {installPrompt && (
              <button
                type="button"
                className="btn-sage"
                onClick={onTriggerInstall}
                style={{ marginTop: '10px', padding: '10px 16px', fontSize: '0.84rem' }}
              >
                Install Cadence on Pixel
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Preferences & Dorm Controls */}
      <section className="card" style={{ padding: '16px', marginBottom: '16px' }}>
        <h3 style={{ fontSize: '0.92rem', marginBottom: '12px' }}>Dorm & Sensory Settings</h3>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {/* Quiet Mode */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <VolumeX size={18} style={{ color: 'var(--eucalyptus)' }} />
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>Quiet Neighbor Mode</div>
                <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                  Swaps jumps/burpees for silent high-HR moves
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onUpdateState((s) => ({ ...s, quietMode: !s.quietMode }))}
              className={userState.quietMode ? 'pill pill-eucalyptus' : 'pill pill-neutral'}
              style={{ padding: '7px 14px' }}
            >
              {userState.quietMode ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Theme */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              {userState.theme === 'warm-dusk' ? (
                <Moon size={18} style={{ color: 'var(--ochre)' }} />
              ) : (
                <Sun size={18} style={{ color: 'var(--terracotta)' }} />
              )}
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>Color Palette</div>
                <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                  Warm Organic Light or Evening Dusk
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateState((s) => ({
                  ...s,
                  theme: s.theme === 'warm-light' ? 'warm-dusk' : 'warm-light',
                }))
              }
              className="pill pill-terracotta"
              style={{ padding: '7px 14px' }}
            >
              {userState.theme === 'warm-light' ? 'Alabaster' : 'Warm Dusk'}
            </button>
          </div>

          {/* Sound Chimes */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <Volume2 size={18} style={{ color: 'var(--sage)' }} />
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>Warm Timer Chimes</div>
                <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                  Soft marimba cues on 3-2-1 & halfway switches
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onUpdateState((s) => ({ ...s, soundEnabled: !s.soundEnabled }))}
              className={userState.soundEnabled ? 'pill pill-sage' : 'pill pill-neutral'}
              style={{ padding: '7px 14px' }}
            >
              {userState.soundEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Pixel Haptics */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <Vibrate size={18} style={{ color: 'var(--ochre-deep)' }} />
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>Pixel Tactile Haptics</div>
                <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                  Vibration pulses when timers transition
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onUpdateState((s) => ({ ...s, hapticsEnabled: !s.hapticsEnabled }))}
              className={userState.hapticsEnabled ? 'pill pill-ochre' : 'pill pill-neutral'}
              style={{ padding: '7px 14px' }}
            >
              {userState.hapticsEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Weekly Target */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>Weekly Habit Target</div>
              <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                Sessions per week (5–6 recommended)
              </div>
            </div>
            <div style={{ display: 'flex', gap: '5px' }}>
              {[4, 5, 6].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => onUpdateState((s) => ({ ...s, weeklyGoalDays: n }))}
                  className={
                    userState.weeklyGoalDays === n ? 'pill pill-terracotta' : 'pill pill-neutral'
                  }
                  style={{ padding: '6px 11px' }}
                >
                  {n}d
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Baseline & Backup Actions */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: '9px', marginBottom: '20px' }}>
        <button type="button" className="btn-secondary" onClick={onOpenBaseline}>
          <Gauge size={16} /> Recalibrate Starting Baseline
        </button>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '9px' }}>
          <button type="button" className="btn-secondary" onClick={handleExport}>
            <Download size={15} /> Backup JSON
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={15} /> Restore JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImport}
            style={{ display: 'none' }}
          />
        </div>

        {statusMsg && (
          <div
            className="pill pill-sage"
            style={{ justifyContent: 'center', padding: '8px 12px' }}
          >
            {statusMsg}
          </div>
        )}
      </section>

      {/* Recent Workout History */}
      <section style={{ marginBottom: '20px' }}>
        <h3 className="font-display" style={{ fontSize: '1.12rem', marginBottom: '10px' }}>
          Recent Sessions
        </h3>
        {userState.history.length === 0 ? (
          <div
            className="card-linen"
            style={{ padding: '16px', fontSize: '0.84rem', color: 'var(--ink-muted)' }}
          >
            Your completed dorm sessions will appear here. Even a 5-Minute Rescue session counts!
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {userState.history.slice(0, 12).map((sess) => (
              <div
                key={sess.id}
                className="card"
                style={{
                  padding: '12px 14px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                    Day {sess.dayNumber}: {sess.dayTitle}
                  </div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                    {sess.dateISO} · {Math.max(1, Math.round(sess.durationSeconds / 60))} min ·{' '}
                    {sess.setsCompleted} sets
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '5px', alignItems: 'center' }}>
                  {sess.isRescueMode && (
                    <span className="pill pill-ochre" style={{ fontSize: '0.68rem' }}>
                      <Zap size={11} /> Rescue
                    </span>
                  )}
                  <span className="pill pill-sage" style={{ fontSize: '0.68rem' }}>
                    {sess.feel}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Reset Option */}
      {!confirmReset ? (
        <button
          type="button"
          onClick={() => setConfirmReset(true)}
          style={{
            fontSize: '0.76rem',
            color: 'var(--ink-muted)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
          }}
        >
          <RotateCcw size={13} /> Reset all app data
        </button>
      ) : (
        <div className="card-linen" style={{ padding: '12px 14px' }}>
          <div style={{ fontSize: '0.82rem', fontWeight: 600, marginBottom: '8px' }}>
            Erase workout history and reset to initial Tier 2 baseline?
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                onResetProgress();
                setConfirmReset(false);
              }}
              style={{ padding: '8px 14px', fontSize: '0.8rem' }}
            >
              Confirm Reset
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setConfirmReset(false)}
              style={{ padding: '8px 14px', fontSize: '0.8rem' }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
