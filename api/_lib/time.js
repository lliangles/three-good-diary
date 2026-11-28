// 統一以台北時區（Asia/Taipei, UTC+8）處理打卡日期與連續天數，避免跨日錯位

const TAIPEI_OFFSET_MS = 8 * 60 * 60 * 1000;

export function getTaipeiNow(baseDate = new Date()) {
  return new Date(baseDate.getTime() + TAIPEI_OFFSET_MS);
}

export function formatDateYYYYMMDD(taipeiShiftedDate) {
  const y = taipeiShiftedDate.getUTCFullYear();
  const m = String(taipeiShiftedDate.getUTCMonth() + 1).padStart(2, '0');
  const d = String(taipeiShiftedDate.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTaipeiToday(baseDate = new Date()) {
  return formatDateYYYYMMDD(getTaipeiNow(baseDate));
}

export function getTaipeiDateOffset(daysDelta, baseDate = new Date()) {
  const shifted = getTaipeiNow(baseDate);
  shifted.setUTCDate(shifted.getUTCDate() + daysDelta);
  return formatDateYYYYMMDD(shifted);
}

export function getTaipeiHour(baseDate = new Date()) {
  return getTaipeiNow(baseDate).getUTCHours();
}

// Vercel Cron 會帶 x-vercel-cron-schedule（UTC cron 字串）。用它推算這次是哪個時段，
// 避免接近整點才觸發、冷啟動跨過整點時算成下一個小時；手動呼叫則以現在時間為準
export function getReminderRunHour(cronSchedule, baseDate = new Date()) {
  const utcHour = /^\d+ (\d+) /.exec(cronSchedule || '')?.[1];
  if (utcHour === undefined) return getTaipeiHour(baseDate);
  return (Number(utcHour) + 8) % 24;
}

export function calculateNextStreak(lastCheckinDate, currentStreak, todayStr) {
  if (!lastCheckinDate) return 1;
  if (lastCheckinDate === todayStr) return Math.max(1, currentStreak || 1);

  const todayMs = Date.parse(`${todayStr}T00:00:00Z`);
  const lastMs = Date.parse(`${lastCheckinDate}T00:00:00Z`);
  const diffDays = Math.round((todayMs - lastMs) / (24 * 60 * 60 * 1000));

  if (diffDays === 1) {
    return (currentStreak || 0) + 1;
  }
  return 1;
}

export function getLotusStage(streakDays) {
  const days = Number(streakDays || 0);
  if (days >= 14) {
    return {
      stage: 4,
      name: '蓮花綻放',
      subtitle: '善念圓滿，如花綻放溫暖周遭',
      nextTarget: 30,
      progress: Math.min(100, Math.round((days / 30) * 100))
    };
  }
  if (days >= 7) {
    return {
      stage: 3,
      name: '含苞待放',
      subtitle: '善念扎根，靜待綻放光芒',
      nextTarget: 14,
      progress: Math.round(((days - 7) / 7) * 100)
    };
  }
  if (days >= 3) {
    return {
      stage: 2,
      name: '嫩葉發芽',
      subtitle: '連續善念正在穩健萌芽',
      nextTarget: 7,
      progress: Math.round(((days - 3) / 4) * 100)
    };
  }
  return {
    stage: 1,
    name: '善念種子',
    subtitle: '種下一顆感恩的種子，每天澆水陪伴',
    nextTarget: 3,
    progress: Math.min(100, Math.round((days / 3) * 100))
  };
}
