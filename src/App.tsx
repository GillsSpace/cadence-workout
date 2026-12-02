import { useEffect, useState } from 'react';
import { Award, CalendarRange, Flame, Home } from 'lucide-react';
import { BaselineModal } from './components/BaselineModal';
import { ExerciseDetailModal } from './components/ExerciseDetailModal';
import { WorkoutPlayer } from './components/WorkoutPlayer';
import { DayPlan, Exercise, MovementFamilyId, SessionFeel, UserState } from './types';
import { syncThemeMeta, triggerCue } from './utils/device';
import {
  applySessionCompletion,
  createInitialUserState,
  loadUserState,
  saveUserState,
} from './utils/progression';
import { MasteryView } from './views/MasteryView';
import { RegimeView } from './views/RegimeView';
import { RhythmView } from './views/RhythmView';
import { TodayView } from './views/TodayView';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type NavTab = 'today' | 'mastery' | 'regime' | 'rhythm';

export function App() {
  const [userState, setUserState] = useState<UserState>(() => loadUserState());
  const [activeTab, setActiveTab] = useState<NavTab>('today');
  const [selectedDayNum, setSelectedDayNum] = useState<number>(() => userState.currentCycleDay);
  const [inspectedExercise, setInspectedExercise] = useState<Exercise | null>(null);
  const [baselineOpen, setBaselineOpen] = useState(false);

  const [activeSession, setActiveSession] = useState<{
    day: DayPlan;
    isRescueMode: boolean;
  } | null>(null);

  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  // Sync persistence & Pixel browser bar theme color
  useEffect(() => {
    saveUserState(userState);
    syncThemeMeta(userState.theme);
  }, [userState]);

  // Capture Android/Pixel Chrome beforeinstallprompt for 1-tap install
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const updateState = (updater: (prev: UserState) => UserState) => {
    setUserState((prev) => updater(prev));
  };

  const handleStartWorkout = (day: DayPlan, isRescueMode: boolean) => {
    triggerCue('go', userState.soundEnabled, userState.hapticsEnabled);
    setActiveSession({ day, isRescueMode });
  };

  const handleFinishSession = (params: {
    durationSeconds: number;
    feel: SessionFeel;
    setsCompleted: number;
  }): string[] => {
    if (!activeSession) return [];
    const { nextState, sessionRecord } = applySessionCompletion(userState, {
      day: activeSession.day,
      isRescueMode: activeSession.isRescueMode,
      ...params,
    });
    setUserState(nextState);
    setSelectedDayNum(nextState.currentCycleDay);
    return sessionRecord.unlockedUpgrades;
  };

  const handleManualTierSelect = (familyId: MovementFamilyId, tier: 1 | 2 | 3 | 4) => {
    triggerCue('tap', userState.soundEnabled, userState.hapticsEnabled);
    updateState((prev) => ({
      ...prev,
      familyProgress: {
        ...prev.familyProgress,
        [familyId]: {
          ...prev.familyProgress[familyId],
          tier,
          bonusOffset: 0,
          xp: 15,
        },
      },
    }));
  };

  const handleTriggerInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  return (
    <div className="app-shell">
      <div className="organic-wash" />

      {activeTab === 'today' && (
        <TodayView
          userState={userState}
          selectedDayNumber={selectedDayNum}
          onSelectDay={(n) => setSelectedDayNum(n)}
          onStartWorkout={handleStartWorkout}
          onInspectExercise={(ex) => setInspectedExercise(ex)}
          onToggleQuietMode={() => {
            triggerCue('tap', userState.soundEnabled, userState.hapticsEnabled);
            updateState((s) => ({ ...s, quietMode: !s.quietMode }));
          }}
          onToggleTheme={() =>
            updateState((s) => ({
              ...s,
              theme: s.theme === 'warm-light' ? 'warm-dusk' : 'warm-light',
            }))
          }
          onOpenBaseline={() => setBaselineOpen(true)}
        />
      )}

      {activeTab === 'mastery' && (
        <MasteryView
          userState={userState}
          onInspectExercise={(ex) => setInspectedExercise(ex)}
          onManualTierSelect={handleManualTierSelect}
          onOpenBaseline={() => setBaselineOpen(true)}
        />
      )}

      {activeTab === 'regime' && (
        <RegimeView
          userState={userState}
          onStartWorkout={handleStartWorkout}
          onPinCycleDay={(dayNum) => {
            updateState((s) => ({ ...s, currentCycleDay: dayNum }));
            setSelectedDayNum(dayNum);
            setActiveTab('today');
          }}
        />
      )}

      {activeTab === 'rhythm' && (
        <RhythmView
          userState={userState}
          installPrompt={installPrompt}
          onTriggerInstall={handleTriggerInstall}
          onUpdateState={updateState}
          onOpenBaseline={() => setBaselineOpen(true)}
          onResetProgress={() => {
            const fresh = createInitialUserState();
            setUserState(fresh);
            setSelectedDayNum(1);
          }}
        />
      )}

      {/* Pixel Bottom Thumb-Zone Navigation */}
      <nav className="bottom-nav" aria-label="Main navigation">
        {[
          { id: 'today' as NavTab, label: 'Today', icon: <Home size={19} /> },
          { id: 'mastery' as NavTab, label: 'Mastery', icon: <Award size={19} /> },
          { id: 'regime' as NavTab, label: 'Regime', icon: <CalendarRange size={19} /> },
          { id: 'rhythm' as NavTab, label: 'Rhythm', icon: <Flame size={19} /> },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
            onClick={() => {
              triggerCue('tap', false, userState.hapticsEnabled);
              setActiveTab(item.id);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            <span className="nav-pill">{item.icon}</span>
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      {/* Active Guided Workout Player */}
      {activeSession && (
        <WorkoutPlayer
          day={activeSession.day}
          isRescueMode={activeSession.isRescueMode}
          userState={userState}
          onToggleQuietMode={() =>
            updateState((s) => ({ ...s, quietMode: !s.quietMode }))
          }
          onToggleSound={() =>
            updateState((s) => ({ ...s, soundEnabled: !s.soundEnabled }))
          }
          onInspectExercise={(ex) => setInspectedExercise(ex)}
          onFinishSession={handleFinishSession}
          onCancel={() => setActiveSession(null)}
        />
      )}

      {/* Animated Form Guide Modal (Accessible anywhere, even mid-workout!) */}
      <ExerciseDetailModal
        exercise={inspectedExercise}
        onClose={() => setInspectedExercise(null)}
      />

      {/* Optional Baseline Calibrator Modal */}
      <BaselineModal
        open={baselineOpen}
        state={userState}
        onClose={() => setBaselineOpen(false)}
        onSave={(nextFamilies) => {
          updateState((s) => ({
            ...s,
            baselineCalibrated: true,
            familyProgress: nextFamilies,
          }));
          setBaselineOpen(false);
        }}
      />
    </div>
  );
}

export default App;
