import { createLock, type Lock } from './lock';
import type { SessionPlatform } from './sessions';

const LOCK_NAME = 'cinezone-session';
const lockInThisTab = createLock();

/** Every tab has the same cookie, and using it twice at once would sign its owner out. */
const lockInEveryTab: Lock = async (task) => {
  const result = await navigator.locks.request(LOCK_NAME, task);
  return result;
};

/** Browsers keep the refresh token in a cookie that scripts can't read, so there is no store. */
export const sessionPlatform: SessionPlatform = {
  lock: 'locks' in navigator ? lockInEveryTab : lockInThisTab,
};
