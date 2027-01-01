import { useEffect, useState } from 'react';

const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;

/** As on a clock: 0:09 or 1:00. */
export function formatSeconds(seconds: number): string {
  const minutes = Math.floor(seconds / SECONDS_PER_MINUTE);
  const rest = (seconds % SECONDS_PER_MINUTE).toString().padStart(2, '0');
  const formatted = `${minutes}:${rest}`;
  return formatted;
}

/**
 * Counts down from this many seconds, and from the start again on restart. It looks at the clock
 * instead of counting ticks, because phones pause apps while someone reads their email.
 */
export function useCountdown(seconds: number) {
  const [now, setNow] = useState(() => Date.now());
  const [endsAt, setEndsAt] = useState(now + seconds * MS_PER_SECOND);
  const secondsLeft = Math.max(0, Math.ceil((endsAt - now) / MS_PER_SECOND));
  const isRunning = secondsLeft > 0;

  useEffect(() => {
    if (!isRunning) return undefined;
    const timer = setInterval(() => setNow(Date.now()), MS_PER_SECOND);
    const stop = () => clearInterval(timer);
    return stop;
  }, [isRunning, endsAt]);

  const restart = () => {
    const startedAt = Date.now();
    setNow(startedAt);
    setEndsAt(startedAt + seconds * MS_PER_SECOND);
  };

  return { secondsLeft, restart };
}
