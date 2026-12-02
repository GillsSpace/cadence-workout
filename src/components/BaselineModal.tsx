import React, { useState } from 'react';
import { Gauge, Sparkles, X } from 'lucide-react';
import { FamilyProgress, MovementFamilyId, UserState } from '../types';

interface BaselineModalProps {
  open: boolean;
  state: UserState;
  onSave: (nextFamilies: Record<MovementFamilyId, FamilyProgress>) => void;
  onClose: () => void;
}

export const BaselineModal: React.FC<BaselineModalProps> = ({
  open,
  state,
  onSave,
  onClose,
}) => {
  const [pushReps, setPushReps] = useState(12);
  const [wallSitSec, setWallSitSec] = useState(45);
  const [plankSec, setPlankSec] = useState(40);

  if (!open) return null;

  const computeCalibration = () => {
    const pushTier: 1 | 2 | 3 | 4 =
      pushReps < 6 ? 1 : pushReps <= 16 ? 2 : pushReps <= 26 ? 3 : 4;
    const legTier: 1 | 2 | 3 | 4 =
      wallSitSec < 30 ? 1 : wallSitSec <= 55 ? 2 : wallSitSec <= 80 ? 3 : 4;
    const coreTier: 1 | 2 | 3 | 4 =
      plankSec < 25 ? 1 : plankSec <= 50 ? 2 : plankSec <= 75 ? 3 : 4;

    const pushBonus = pushTier === 2 ? Math.max(-1, Math.min(2, Math.round((pushReps - 12) / 3))) : 0;
    const legBonus = legTier === 2 ? Math.max(-1, Math.min(2, Math.round((wallSitSec - 45) / 10))) : 0;

    const next: Record<MovementFamilyId, FamilyProgress> = {
      'horizontal-push': {
        ...state.familyProgress['horizontal-push'],
        tier: pushTier,
        bonusOffset: pushBonus,
        xp: 20,
      },
      'vertical-push': {
        ...state.familyProgress['vertical-push'],
        tier: Math.max(1, Math.min(4, pushTier)) as 1 | 2 | 3 | 4,
        bonusOffset: 0,
        xp: 15,
      },
      'zero-bar-pull': {
        ...state.familyProgress['zero-bar-pull'],
        tier: pushTier >= 3 ? 3 : 2,
        bonusOffset: 0,
        xp: 20,
      },
      'quad-wall-squat': {
        ...state.familyProgress['quad-wall-squat'],
        tier: legTier,
        bonusOffset: legBonus,
        xp: 20,
      },
      'posterior-hinge': {
        ...state.familyProgress['posterior-hinge'],
        tier: legTier,
        bonusOffset: 0,
        xp: 15,
      },
      'core-control': {
        ...state.familyProgress['core-control'],
        tier: coreTier,
        bonusOffset: 0,
        xp: 20,
      },
    };

    onSave(next);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(26, 21, 17, 0.54)',
        backdropFilter: 'blur(6px)',
        zIndex: 90,
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
      }}
    >
      <div
        className="animate-in"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '460px',
          background: 'var(--bg-surface)',
          borderTopLeftRadius: '28px',
          borderTopRightRadius: '28px',
          padding: '20px 20px calc(26px + var(--safe-bottom))',
          border: '1px solid var(--border-subtle)',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span className="pill pill-ochre">
              <Gauge size={14} /> 60-Sec Baseline Dial-In
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              width: 34,
              height: 34,
              borderRadius: '50%',
              background: 'var(--bg-linen)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <X size={18} />
          </button>
        </div>

        <h2 className="font-display" style={{ fontSize: '1.35rem', marginBottom: '6px' }}>
          Fine-Tune Your Starting Tiers
        </h2>
        <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)', margin: '0 0 18px' }}>
          You’re pre-calibrated to <strong>Tier 2 (Intermediate)</strong>. Slide your current clean
          single-set numbers anytime to dial in exact rep & hold targets.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Push-ups */}
          <div className="card-linen" style={{ padding: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
              <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>Clean Floor Push-ups</span>
              <span className="font-mono" style={{ fontWeight: 700, color: 'var(--terracotta-deep)' }}>
                {pushReps} reps
              </span>
            </div>
            <input
              type="range"
              min={2}
              max={35}
              value={pushReps}
              onChange={(e) => setPushReps(Number(e.target.value))}
              style={{ width: '100%', accentColor: 'var(--terracotta)' }}
            />
          </div>

          {/* Wall Sit */}
          <div className="card-linen" style={{ padding: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
              <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>90° Dorm Wall Sit Hold</span>
              <span className="font-mono" style={{ fontWeight: 700, color: 'var(--sage-deep)' }}>
                {wallSitSec} sec
              </span>
            </div>
            <input
              type="range"
              min={15}
              max={100}
              step={5}
              value={wallSitSec}
              onChange={(e) => setWallSitSec(Number(e.target.value))}
              style={{ width: '100%', accentColor: 'var(--sage)' }}
            />
          </div>

          {/* Forearm Plank */}
          <div className="card-linen" style={{ padding: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
              <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>Strict Forearm Plank</span>
              <span className="font-mono" style={{ fontWeight: 700, color: 'var(--eucalyptus-deep)' }}>
                {plankSec} sec
              </span>
            </div>
            <input
              type="range"
              min={15}
              max={90}
              step={5}
              value={plankSec}
              onChange={(e) => setPlankSec(Number(e.target.value))}
              style={{ width: '100%', accentColor: 'var(--eucalyptus)' }}
            />
          </div>
        </div>

        <button
          type="button"
          className="btn-primary"
          onClick={computeCalibration}
          style={{ width: '100%', marginTop: '18px' }}
        >
          <Sparkles size={18} /> Apply Personalized Targets
        </button>
      </div>
    </div>
  );
};
