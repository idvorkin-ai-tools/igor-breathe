import { useState, useRef, useCallback, useEffect } from "react";

export interface BreathingPattern {
  id: string;
  name: string;
  type: "box" | "trapezoid";
  durations: number[];
  boxDuration?: number;
}

export interface BreathingTimerState {
  isRunning: boolean;
  isPaused: boolean;
  currentPhase: number;
  phaseProgress: number;
  cycle: number;
  totalTime: number;
}

interface UseBreathingTimerOptions {
  pattern: BreathingPattern;
  onPhaseChange?: (phase: number) => void;
}

/** The next phase that takes any time, and whether getting there starts a new cycle. */
function nextTimedPhase(durations: number[], phase: number) {
  let next = phase;
  let newCycle = false;
  do {
    next = (next + 1) % durations.length;
    if (next === 0) newCycle = true;
  } while (durations[next] === 0 && next !== phase);
  return { next, newCycle };
}

export function useBreathingTimer({ pattern, onPhaseChange }: UseBreathingTimerOptions) {
  const [state, setState] = useState<BreathingTimerState>({
    isRunning: false,
    isPaused: false,
    currentPhase: 0,
    phaseProgress: 0,
    cycle: 1,
    totalTime: 0,
  });

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const phaseStartRef = useRef<number | null>(null);
  const pausedAtRef = useRef(0);
  const lastPhaseRef = useRef(-1);

  const durations = pattern.durations;

  const clearTimer = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    clearTimer();
    setState({
      isRunning: false,
      isPaused: false,
      currentPhase: 0,
      phaseProgress: 0,
      cycle: 1,
      totalTime: 0,
    });
    lastPhaseRef.current = -1;
  }, [clearTimer]);

  const start = useCallback(() => {
    const now = Date.now();
    startTimeRef.current = now;
    phaseStartRef.current = now;
    lastPhaseRef.current = -1;

    setState({
      isRunning: true,
      isPaused: false,
      currentPhase: 0,
      phaseProgress: 0,
      cycle: 1,
      totalTime: 0,
    });

    onPhaseChange?.(0);
    lastPhaseRef.current = 0;
  }, [onPhaseChange]);

  const togglePause = useCallback(() => {
    const now = Date.now();
    if (state.isPaused) {
      // Resuming - leave the paused time out of the phase and the total
      phaseStartRef.current = now - state.phaseProgress * durations[state.currentPhase] * 1000;
      startTimeRef.current = (startTimeRef.current ?? now) + (now - pausedAtRef.current);
    } else {
      pausedAtRef.current = now;
    }
    setState((prev) => ({ ...prev, isPaused: !state.isPaused }));
  }, [durations, state.isPaused, state.phaseProgress, state.currentPhase]);

  // Main timer loop
  useEffect(() => {
    if (!state.isRunning || state.isPaused) {
      clearTimer();
      return;
    }

    intervalRef.current = setInterval(() => {
      const now = Date.now();
      const elapsed = (now - (phaseStartRef.current ?? now)) / 1000;
      const phaseDuration = durations[state.currentPhase];

      // A phase can only be zero here if the pattern was changed mid-session
      const progress = phaseDuration === 0 ? 1 : Math.min(elapsed / phaseDuration, 1);
      const totalTime = Math.floor((now - (startTimeRef.current ?? now)) / 1000);

      if (progress >= 1) {
        // Phase complete
        phaseStartRef.current = now;
        const { next: nextPhase, newCycle } = nextTimedPhase(durations, state.currentPhase);

        if (lastPhaseRef.current !== nextPhase) {
          onPhaseChange?.(nextPhase);
          lastPhaseRef.current = nextPhase;
        }

        setState((prev) => ({
          ...prev,
          currentPhase: nextPhase,
          cycle: newCycle ? state.cycle + 1 : state.cycle,
          phaseProgress: 0,
          totalTime,
        }));
      } else {
        setState((prev) => ({
          ...prev,
          phaseProgress: progress,
          totalTime,
        }));
      }
    }, 50);

    return clearTimer;
  }, [state.isRunning, state.isPaused, state.currentPhase, state.cycle, durations, onPhaseChange, clearTimer]);

  return {
    ...state,
    durations,
    start,
    stop,
    togglePause,
  };
}
