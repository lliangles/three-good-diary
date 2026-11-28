// 每日提醒的前後端共用設定。不放在 api/ 底下，是因為本機開發時 /api 路徑會被 Vite 代理到後端

// 可選時段（台北時間整點）。vercel.json 的 daily-prompt 排程與資料庫 CHECK 約束須涵蓋同一範圍
export const REMINDER_HOUR_MIN = 6;
export const REMINDER_HOUR_MAX = 23;
export const REMINDER_HOUR_DEFAULT = 20;

export function isValidReminderHour(hour) {
  return Number.isInteger(hour) && hour >= REMINDER_HOUR_MIN && hour <= REMINDER_HOUR_MAX;
}

// Vercel 免費方案只保證在指定的那個小時內觸發，所以對使用者一律以區間呈現
export function formatReminderWindow(hour = REMINDER_HOUR_DEFAULT) {
  const hh = String(hour).padStart(2, '0');
  return `${hh}:00–${hh}:59`;
}
