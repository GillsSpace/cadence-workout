import React from 'react';
import { AlertCircle, CheckCircle2, Layers, Sparkles, VolumeX, X } from 'lucide-react';
import { EXERCISES } from '../data/exercises';
import { Exercise } from '../types';
import { ExerciseFigure } from './ExerciseFigure';

interface ExerciseDetailModalProps {
  exercise: Exercise | null;
  onClose: () => void;
}

export const ExerciseDetailModal: React.FC<ExerciseDetailModalProps> = ({
  exercise,
  onClose,
}) => {
  if (!exercise) return null;

  const quietAlt = exercise.quietSwapId ? EXERCISES[exercise.quietSwapId] : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(26, 21, 17, 0.52)',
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
          maxHeight: '88dvh',
          overflowY: 'auto',
          background: 'var(--bg-surface)',
          borderTopLeftRadius: '28px',
          borderTopRightRadius: '28px',
          border: '1px solid var(--border-subtle)',
          padding: '18px 20px calc(24px + var(--safe-bottom))',
          boxShadow: 'var(--shadow-float)',
        }}
      >
        {/* Drag Handle + Header */}
        <div
          style={{
            width: 42,
            height: 4,
            borderRadius: 99,
            background: 'var(--border-strong)',
            margin: '0 auto 14px',
          }}
        />

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: '12px',
            marginBottom: '12px',
          }}
        >
          <div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '6px' }}>
              {exercise.tier && (
                <span className="pill pill-terracotta">Tier {exercise.tier}</span>
              )}
              {exercise.usesWall && <span className="pill pill-sage">Uses Dorm Wall</span>}
              {exercise.unilateral && <span className="pill pill-ochre">Left / Right Split</span>}
              {!exercise.isHighImpact && (
                <span className="pill pill-eucalyptus">Neighbor Quiet</span>
              )}
            </div>
            <h2 className="font-display" style={{ fontSize: '1.35rem', lineHeight: 1.2 }}>
              {exercise.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close form guide"
            style={{
              width: 36,
              height: 36,
              borderRadius: '50%',
              background: 'var(--bg-linen)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Animated Figure with 0.5x Study Control */}
        <ExerciseFigure
          poseId={exercise.poseId}
          breathCue={exercise.breathCue}
          showControls={true}
        />

        {/* Tempo & Muscles */}
        <div
          className="card-linen"
          style={{
            padding: '12px 14px',
            marginTop: '12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
          }}
        >
          <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
            <strong style={{ color: 'var(--ink-primary)' }}>Tempo:</strong> {exercise.tempoCue}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '2px' }}>
            {exercise.primaryMuscles.map((m) => (
              <span key={m} className="pill pill-terracotta" style={{ fontSize: '0.7rem' }}>
                {m}
              </span>
            ))}
            {(exercise.secondaryMuscles || []).map((m) => (
              <span key={m} className="pill pill-neutral" style={{ fontSize: '0.7rem' }}>
                {m}
              </span>
            ))}
          </div>
        </div>

        {/* Setup & Execution Steps */}
        <div style={{ marginTop: '16px' }}>
          <h3
            style={{
              fontSize: '0.82rem',
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              color: 'var(--ink-muted)',
              marginBottom: '8px',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <Layers size={14} /> Setup & Execution
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {[...exercise.setupSteps, ...exercise.formCues].map((step, i) => (
              <div
                key={i}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '10px',
                  fontSize: '0.88rem',
                  color: 'var(--ink-primary)',
                }}
              >
                <CheckCircle2
                  size={17}
                  style={{
                    color: 'var(--sage)',
                    flexShrink: 0,
                    marginTop: '3px',
                  }}
                />
                <span>{step}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Mistake to Avoid */}
        <div
          style={{
            marginTop: '14px',
            padding: '12px 14px',
            borderRadius: '16px',
            background: 'var(--terracotta-soft)',
            border: '1px solid var(--terracotta-border)',
            display: 'flex',
            gap: '10px',
            alignItems: 'flex-start',
          }}
        >
          <AlertCircle
            size={18}
            style={{ color: 'var(--terracotta-deep)', flexShrink: 0, marginTop: '2px' }}
          />
          <div style={{ fontSize: '0.84rem', color: 'var(--ink-primary)' }}>
            <strong style={{ color: 'var(--terracotta-deep)' }}>Avoid this mistake: </strong>
            {exercise.commonMistake}
          </div>
        </div>

        {/* Carpet Comfort Tip */}
        {exercise.carpetTip && (
          <div
            style={{
              marginTop: '10px',
              padding: '11px 14px',
              borderRadius: '16px',
              background: 'var(--ochre-soft)',
              border: '1px solid var(--ochre-border)',
              display: 'flex',
              gap: '10px',
              alignItems: 'flex-start',
              fontSize: '0.83rem',
            }}
          >
            <Sparkles
              size={17}
              style={{ color: 'var(--ochre-deep)', flexShrink: 0, marginTop: '2px' }}
            />
            <div>
              <strong style={{ color: 'var(--ochre-deep)' }}>Dorm Carpet Tip: </strong>
              {exercise.carpetTip}
            </div>
          </div>
        )}

        {/* Quiet Swap Info */}
        {quietAlt && (
          <div
            style={{
              marginTop: '10px',
              padding: '11px 14px',
              borderRadius: '16px',
              background: 'var(--eucalyptus-soft)',
              border: '1px solid var(--eucalyptus-border)',
              display: 'flex',
              gap: '10px',
              alignItems: 'center',
              fontSize: '0.82rem',
            }}
          >
            <VolumeX size={17} style={{ color: 'var(--eucalyptus-deep)', flexShrink: 0 }} />
            <div>
              <strong style={{ color: 'var(--eucalyptus-deep)' }}>Quiet Mode Swap: </strong>
              Automatically switches to <em>{quietAlt.name}</em> when Quiet Mode is enabled.
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
