// Vaqt yordamchilari. Hammasi ms (UTC) da saqlanadi, kun chegarasi mahalliy (UTC+5) bo'yicha.
import { config } from './config.js';

const OFF = () => config.tz * 60000;

export const dayKey = (ts = Date.now()) => new Date(ts + OFF()).toISOString().slice(0, 10);
export const dayStart = (key) => Date.parse(key + 'T00:00:00Z') - OFF();
export const dayEnd = (key) => dayStart(key) + 86400000;
export const localMin = (ts) => Math.floor(((ts + OFF()) % 86400000) / 60000);
export const hm = (ts) => new Date(ts + OFF()).toISOString().slice(11, 16);
export const parseHM = (s) => { const [h, m] = String(s).split(':').map(Number); return h * 60 + (m || 0); };
export const at = (key, hhmm) => dayStart(key) + parseHM(hhmm) * 60000;
export const addDays = (key, n) => dayKey(dayStart(key) + n * 86400000 + 3600000);
export const weekday = (key) => new Date(key + 'T12:00:00Z').getUTCDay(); // 0 = yakshanba

export const dur = (ms) => {
  const m = Math.round(ms / 60000);
  if (m < 60) return m + ' daq';
  return Math.floor(m / 60) + ' soat' + (m % 60 ? ' ' + (m % 60) + ' daq' : '');
};
