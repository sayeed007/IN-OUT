import { IS_DEV } from './env';

type LogArgs = unknown[];

const isJestRuntime = typeof jest !== 'undefined';
const shouldLog = IS_DEV && !isJestRuntime;

export const logger = {
  log: (...args: LogArgs): void => {
    if (shouldLog) {
      console.log(...args);
    }
  },
  debug: (...args: LogArgs): void => {
    if (shouldLog) {
      console.log(...args);
    }
  },
  info: (...args: LogArgs): void => {
    if (shouldLog) {
      console.info(...args);
    }
  },
  warn: (...args: LogArgs): void => {
    if (shouldLog) {
      console.warn(...args);
    }
  },
  error: (...args: LogArgs): void => {
    if (shouldLog) {
      console.error(...args);
    }
  },
};
