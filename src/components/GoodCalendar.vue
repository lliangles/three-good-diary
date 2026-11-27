<template>
  <section class="glass-card">
    <div class="cal-header">
      <button type="button" class="icon-btn" aria-label="上個月" @click="shiftMonth(-1)">
        <PhCaretLeft :size="18" weight="bold" />
      </button>
      <h2 class="cal-title">{{ monthLabel }}・三好成就月曆</h2>
      <button type="button" class="icon-btn" aria-label="下個月" @click="shiftMonth(1)">
        <PhCaretRight :size="18" weight="bold" />
      </button>
    </div>

    <div class="legend">
      <span class="pill pill-do"><PhSun :size="13" weight="duotone" /> 做好事</span>
      <span class="pill pill-speak"><PhFlower :size="13" weight="duotone" /> 說好話</span>
      <span class="pill pill-think"><PhHeart :size="13" weight="duotone" /> 存好心</span>
    </div>

    <div class="weekdays">
      <span v-for="w in weekdays" :key="w">{{ w }}</span>
    </div>

    <div class="days-grid">
      <div v-for="blank in leadingBlanks" :key="`b-${blank}`" class="day-cell empty"></div>

      <button
        v-for="cell in dayCells"
        :key="cell.dateStr"
        type="button"
        class="day-cell"
        :class="[
          cell.stampClass,
          { 'is-today': cell.dateStr === today, 'has-entry': Boolean(cell.diary) }
        ]"
        :disabled="!cell.diary"
        @click="cell.diary && emit('select', cell.diary)"
      >
        <span class="day-num">{{ cell.day }}</span>
        <span class="day-icon" v-if="cell.stampKey">
          <PhSun v-if="cell.stampKey === 'do'" :size="14" weight="fill" />
          <PhFlower v-else-if="cell.stampKey === 'speak'" :size="14" weight="fill" />
          <PhHeart v-else-if="cell.stampKey === 'think'" :size="14" weight="fill" />
          <PhLeaf v-else-if="cell.stampKey === 'daily'" :size="14" weight="fill" />
        </span>
        <span v-else class="day-icon empty-slot"></span>
      </button>
    </div>

    <p class="cal-hint">點擊蓋有三好印章的日期，即可回顧私密日記與《佛光菜根譚》法語。</p>
  </section>
</template>

<script setup>
import { computed } from 'vue';
import { PhCaretLeft, PhCaretRight, PhFlower, PhHeart, PhLeaf, PhSun } from '@phosphor-icons/vue';

const props = defineProps({
  month: { type: String, required: true },
  today: { type: String, required: true },
  diaries: { type: Array, default: () => [] }
});

const emit = defineEmits(['change-month', 'select']);

const weekdays = ['日', '一', '二', '三', '四', '五', '六'];

const STAMP_MAP = {
  做好事: { key: 'do', cls: 'stamp-do' },
  說好話: { key: 'speak', cls: 'stamp-speak' },
  存好心: { key: 'think', cls: 'stamp-think' },
  日常紀錄: { key: 'daily', cls: 'stamp-daily' }
};

const monthMeta = computed(() => {
  const [y, m] = props.month.split('-').map(Number);
  return { year: y, month: m };
});

const monthLabel = computed(() => `${monthMeta.value.year} 年 ${monthMeta.value.month} 月`);

const diaryByDate = computed(() => {
  const map = new Map();
  for (const d of props.diaries) {
    if (!map.has(d.entry_date)) {
      map.set(d.entry_date, d);
    }
  }
  return map;
});

const leadingBlanks = computed(() => {
  const { year, month } = monthMeta.value;
  return new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
});

const dayCells = computed(() => {
  const { year, month } = monthMeta.value;
  const totalDays = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells = [];

  for (let d = 1; d <= totalDays; d += 1) {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const diary = diaryByDate.value.get(dateStr) || null;
    const stamp = diary ? STAMP_MAP[diary.good_type] : null;
    cells.push({
      day: d,
      dateStr,
      diary,
      stampKey: stamp ? stamp.key : '',
      stampClass: stamp ? stamp.cls : ''
    });
  }
  return cells;
});

function shiftMonth(delta) {
  const { year, month } = monthMeta.value;
  const next = new Date(Date.UTC(year, month - 1 + delta, 1));
  const nextStr = `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}`;
  emit('change-month', nextStr);
}
</script>

<style scoped>
.cal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.cal-title {
  margin: 0;
  font-size: 15px;
  font-weight: 800;
  color: var(--gold-900);
}

.icon-btn {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  border: 1px solid var(--border-soft);
  background: #ffffff;
  color: var(--gold-800);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.legend {
  display: flex;
  justify-content: center;
  gap: 8px;
  margin-bottom: 12px;
}

.weekdays {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  text-align: center;
  font-size: 11px;
  font-weight: 700;
  color: var(--text-muted);
  margin-bottom: 6px;
}

.days-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 6px;
}

.day-cell {
  aspect-ratio: 1 / 1.08;
  border-radius: 12px;
  border: 1px solid rgba(229, 231, 235, 0.7);
  background: rgba(255, 255, 255, 0.7);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 2px;
  cursor: default;
  transition: transform 0.12s ease;
}

.day-cell.empty {
  border: none;
  background: transparent;
}

.day-cell.has-entry {
  cursor: pointer;
}

.day-cell.has-entry:active {
  transform: scale(0.94);
}

.day-cell.is-today {
  border: 2px solid var(--gold-500);
}

.day-cell.stamp-do {
  background: var(--do-good-bg);
  border-color: rgba(5, 150, 105, 0.35);
}

.day-cell.stamp-speak {
  background: var(--speak-good-bg);
  border-color: rgba(217, 119, 6, 0.38);
}

.day-cell.stamp-think {
  background: var(--think-good-bg);
  border-color: rgba(219, 39, 119, 0.32);
}

.day-cell.stamp-daily {
  background: #F3E9D7;
  border-color: rgba(155, 107, 63, 0.35);
}

.day-num {
  font-size: 11px;
  font-weight: 700;
  color: var(--text-main);
  line-height: 1.1;
}

.day-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 18px;
}

.stamp-do .day-icon { color: var(--do-good); }
.stamp-speak .day-icon { color: var(--speak-good); }
.stamp-think .day-icon { color: var(--think-good); }
.stamp-daily .day-icon { color: #7A5533; }

.cal-hint {
  margin: 12px 0 0;
  font-size: 11px;
  color: var(--text-sub);
  text-align: center;
}
</style>
