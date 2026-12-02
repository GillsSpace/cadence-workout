import React, { useState } from 'react';
import { Award, Check, ChevronDown, ChevronUp, Gauge, Info, Lock, Sparkles } from 'lucide-react';
import { ExerciseFigure } from '../components/ExerciseFigure';
import { EXERCISES, MOVEMENT_FAMILIES } from '../data/exercises';
import { Exercise, MovementFamilyId, UserState } from '../types';
import { computeTargetForExercise, resolveFamilyExercise } from '../utils/progression';

interface MasteryViewProps {
  userState: UserState;
  onInspectExercise: (ex: Exercise) => void;
  onManualTierSelect: (familyId: MovementFamilyId, tier: 1 | 2 | 3 | 4) => void;
  onOpenBaseline: () => void;
}

export const MasteryView: React.FC<MasteryViewProps> = ({
  userState,
  onInspectExercise,
  onManualTierSelect,
  onOpenBaseline,
}) => {
  const [tab, setTab] = useState<'trees' | 'library'>('trees');
  const [expandedFamily, setExpandedFamily] = useState<MovementFamilyId | null>('horizontal-push');

  const familyIds = Object.keys(MOVEMENT_FAMILIES) as MovementFamilyId[];

  const conditioningAndMobility = Object.values(EXERCISES).filter(
    (ex) => !ex.familyId
  );

  return (
    <div className="animate-in" style={{ padding: '10px 18px 28px', position: 'relative', zIndex: 1 }}>
      <header style={{ marginBottom: '16px' }}>
        <div
          style={{
            fontSize: '0.73rem',
            fontWeight: 700,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: 'var(--sage)',
          }}
        >
          PROGRESSION & FORM LIBRARY
        </div>
        <h1 className="font-display" style={{ fontSize: '1.6rem', lineHeight: 1.15 }}>
          Calisthenics Mastery
        </h1>
        <p style={{ fontSize: '0.85rem', color: 'var(--ink-secondary)', margin: '4px 0 12px' }}>
          Progress automatically as sessions feel strong, or tap any movement to study its animated
          form cues.
        </p>

        <button
          type="button"
          onClick={onOpenBaseline}
          className="btn-secondary"
          style={{
            width: '100%',
            marginBottom: '12px',
            padding: '10px 14px',
            fontSize: '0.82rem',
            background: 'var(--ochre-soft)',
            borderColor: 'var(--ochre-border)',
            color: 'var(--ochre-deep)',
          }}
        >
          <Gauge size={15} /> Take 4-Minute Guided Baseline Test
        </button>

        {/* Sub-tab Switcher */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '6px',
            background: 'var(--bg-linen)',
            padding: '4px',
            borderRadius: '14px',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <button
            type="button"
            onClick={() => setTab('trees')}
            style={{
              padding: '9px',
              borderRadius: '10px',
              fontSize: '0.82rem',
              fontWeight: 700,
              background: tab === 'trees' ? 'var(--bg-surface)' : 'transparent',
              color: tab === 'trees' ? 'var(--ink-primary)' : 'var(--ink-muted)',
              boxShadow: tab === 'trees' ? 'var(--shadow-card)' : 'none',
            }}
          >
            6 Skill Trees
          </button>
          <button
            type="button"
            onClick={() => setTab('library')}
            style={{
              padding: '9px',
              borderRadius: '10px',
              fontSize: '0.82rem',
              fontWeight: 700,
              background: tab === 'library' ? 'var(--bg-surface)' : 'transparent',
              color: tab === 'library' ? 'var(--ink-primary)' : 'var(--ink-muted)',
              boxShadow: tab === 'library' ? 'var(--shadow-card)' : 'none',
            }}
          >
            Cardio, Wall & Mobility
          </button>
        </div>
      </header>

      {tab === 'trees' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {familyIds.map((famId) => {
            const meta = MOVEMENT_FAMILIES[famId];
            const prog = userState.familyProgress[famId];
            const activeEx = resolveFamilyExercise(famId, prog);
            const activeTarget = computeTargetForExercise(activeEx, prog);
            const isOpen = expandedFamily === famId;

            return (
              <div key={famId} className="card" style={{ overflow: 'hidden' }}>
                <button
                  type="button"
                  onClick={() => setExpandedFamily(isOpen ? null : famId)}
                  style={{
                    width: '100%',
                    padding: '15px 16px',
                    textAlign: 'left',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: '8px',
                    }}
                  >
                    <div>
                      <span className={`pill pill-${meta.tone}`} style={{ marginBottom: '6px' }}>
                        Tier {prog.tier} / 4 · {meta.shortName}
                      </span>
                      <h2 className="font-display" style={{ fontSize: '1.2rem' }}>
                        {meta.name}
                      </h2>
                    </div>
                    <div
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: '10px',
                        background: 'var(--bg-linen)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'var(--ink-secondary)',
                      }}
                    >
                      {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                    </div>
                  </div>

                  {/* Active Exercise Summary + XP Bar */}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontSize: '0.83rem',
                    }}
                  >
                    <span style={{ fontWeight: 600, color: 'var(--ink-secondary)' }}>
                      Current: <strong style={{ color: 'var(--ink-primary)' }}>{activeEx.shortName || activeEx.name}</strong>
                    </span>
                    <span className="font-mono" style={{ fontWeight: 700, color: 'var(--terracotta-deep)' }}>
                      {activeEx.mode === 'seconds' ? `${activeTarget}s` : `${activeTarget} reps`}
                    </span>
                  </div>

                  <div>
                    <div
                      style={{
                        height: 7,
                        borderRadius: 99,
                        background: 'var(--bg-sand)',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          height: '100%',
                          width: `${prog.tier === 4 ? 100 : prog.xp}%`,
                          background: `var(--${meta.tone})`,
                          borderRadius: 99,
                        }}
                      />
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '0.7rem',
                        color: 'var(--ink-muted)',
                        marginTop: '4px',
                      }}
                    >
                      <span>{prog.sessionsCompleted} sessions logged</span>
                      <span>
                        {prog.tier === 4 ? 'Max Tier Mastered ★' : `${prog.xp}% to Tier ${prog.tier + 1}`}
                      </span>
                    </div>
                  </div>
                </button>

                {/* Expanded 4-Tier Ladder */}
                {isOpen && (
                  <div
                    style={{
                      borderTop: '1px solid var(--border-subtle)',
                      background: 'var(--bg-linen)',
                      padding: '14px 16px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                    }}
                  >
                    <p style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', margin: 0 }}>
                      {meta.description}
                    </p>

                    {meta.tierExerciseIds.map((exId, idx) => {
                      const tierNum = (idx + 1) as 1 | 2 | 3 | 4;
                      const ex = EXERCISES[exId];
                      const isCurrent = prog.tier === tierNum;
                      const isCompleted = prog.tier > tierNum;

                      return (
                        <div
                          key={exId}
                          style={{
                            background: 'var(--bg-surface)',
                            borderRadius: '16px',
                            padding: '11px 12px',
                            border: `1.5px solid ${
                              isCurrent ? 'var(--terracotta)' : 'var(--border-subtle)'
                            }`,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '10px',
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => onInspectExercise(ex)}
                            style={{ width: 82, flexShrink: 0 }}
                          >
                            <ExerciseFigure poseId={ex.poseId} compact />
                          </button>

                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                                marginBottom: '2px',
                              }}
                            >
                              <span
                                style={{
                                  fontSize: '0.68rem',
                                  fontWeight: 700,
                                  color: isCurrent
                                    ? 'var(--terracotta-deep)'
                                    : isCompleted
                                      ? 'var(--sage-deep)'
                                      : 'var(--ink-muted)',
                                }}
                              >
                                TIER {tierNum}
                              </span>
                              {isCurrent && (
                                <span
                                  className="pill pill-terracotta"
                                  style={{ padding: '1px 7px', fontSize: '0.65rem' }}
                                >
                                  Active
                                </span>
                              )}
                              {isCompleted && <Check size={13} style={{ color: 'var(--sage)' }} />}
                              {!isCurrent && !isCompleted && (
                                <Lock size={12} style={{ color: 'var(--ink-muted)' }} />
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => onInspectExercise(ex)}
                              style={{
                                fontWeight: 700,
                                fontSize: '0.88rem',
                                textAlign: 'left',
                                display: 'block',
                              }}
                            >
                              {ex.name}
                            </button>

                            <div
                              style={{
                                display: 'flex',
                                gap: '8px',
                                marginTop: '6px',
                                alignItems: 'center',
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => onInspectExercise(ex)}
                                className="pill pill-neutral"
                                style={{ fontSize: '0.68rem', padding: '3px 8px' }}
                              >
                                <Info size={11} /> Form Cues
                              </button>
                              {!isCurrent && (
                                <button
                                  type="button"
                                  onClick={() => onManualTierSelect(famId, tierNum)}
                                  style={{
                                    fontSize: '0.7rem',
                                    fontWeight: 700,
                                    color: 'var(--sage-deep)',
                                  }}
                                >
                                  Switch to T{tierNum}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* Cardio, Wall & Mobility Full Visual Library */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div
            className="card-linen"
            style={{
              padding: '12px 14px',
              fontSize: '0.8rem',
              color: 'var(--ink-secondary)',
              display: 'flex',
              gap: '8px',
              alignItems: 'center',
            }}
          >
            <Sparkles size={16} style={{ color: 'var(--eucalyptus)', flexShrink: 0 }} />
            <span>
              Includes both standard athletic conditioning moves and their silent{' '}
              <strong>Quiet Neighbor Mode</strong> counterparts.
            </span>
          </div>

          {conditioningAndMobility.map((ex) => (
            <button
              key={ex.id}
              type="button"
              onClick={() => onInspectExercise(ex)}
              className="card"
              style={{
                padding: '12px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                textAlign: 'left',
              }}
            >
              <div style={{ width: 92, flexShrink: 0 }}>
                <ExerciseFigure poseId={ex.poseId} compact />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '4px' }}>
                  <span className="pill pill-neutral" style={{ fontSize: '0.66rem', padding: '2px 7px' }}>
                    {ex.category}
                  </span>
                  {ex.usesWall && (
                    <span className="pill pill-sage" style={{ fontSize: '0.66rem', padding: '2px 7px' }}>
                      Wall
                    </span>
                  )}
                  {!ex.isHighImpact && ex.category === 'conditioning' && (
                    <span
                      className="pill pill-eucalyptus"
                      style={{ fontSize: '0.66rem', padding: '2px 7px' }}
                    >
                      Silent
                    </span>
                  )}
                </div>
                <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{ex.name}</div>
                <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', marginTop: '2px' }}>
                  {ex.primaryMuscles.join(' · ')}
                </div>
              </div>
              <Award size={16} style={{ color: 'var(--ochre)', flexShrink: 0 }} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
