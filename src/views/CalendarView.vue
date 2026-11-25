<template>
  <div class="stack">
    <!-- Hero：問候 + 連續打卡 + 蓮花階段（一卡搞定） -->
    <header class="hero-card glass-card">
      <div class="hero-head">
        <div>
          <p class="hero-sub">做好事・說好話・存好心</p>
          <h1 class="hero-title">{{ greeting }}，{{ data?.user?.display_name || '共好夥伴' }}</h1>
        </div>
        <button
          type="button"
          class="weekly-chip"
          @click="showWeeklyModal = true"
          aria-label="週回顧圖卡"
        >
          <PhSparkle :size="14" weight="fill" />
          <span>週回顧</span>
        </button>
      </div>

      <div v-if="data" class="hero-streak">
        <div class="streak-num">{{ data.user.streak_days ?? 0 }}</div>
        <div class="streak-meta">
          <span class="streak-lbl">連續善念天數</span>
          <span v-if="data.user.checked_in_today" class="pill pill-do">
            <PhCheckCircle :size="14" weight="fill" /> 今日已點亮
          </span>
          <span v-else class="pill pill-speak">
            <PhPlant :size="14" weight="duotone" /> 今日尚未打卡
          </span>
        </div>
      </div>
    </header>

    <div v-if="loading && !data" class="glass-card center-msg">正在載入你的三好紀錄…</div>
    <div v-else-if="errorMsg" class="glass-card center-msg error-text">{{ errorMsg }}</div>

    <template v-else-if="data">
      <LotusGrowth
        :streak-days="data.user.streak_days"
        :lotus="data.user.lotus"
      />

      <GoodCalendar
        :month="data.month"
        :today="data.today"
        :diaries="data.diaries"
        @change-month="loadMonth"
        @select="selectedDiary = $event"
      />

      <RadarChart
        :total="data.stats.total"
        :good-counts="data.stats.goodCounts"
      />
    </template>

    <DiaryModal
      v-if="selectedDiary"
      :diary="selectedDiary"
      @close="selectedDiary = null"
    />

    <WeeklyCardModal
      v-if="showWeeklyModal && data"
      :weekly-summary="data.weeklySummary"
      :streak-days="data.user.streak_days"
      :lotus-name="data.user.lotus.name"
      @close="showWeeklyModal = false"
      @notify="emit('notify', $event)"
    />
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { PhCheckCircle, PhPlant, PhSparkle } from '@phosphor-icons/vue';
import DiaryModal from '../components/DiaryModal.vue';
import GoodCalendar from '../components/GoodCalendar.vue';
import LotusGrowth from '../components/LotusGrowth.vue';
import RadarChart from '../components/RadarChart.vue';
import WeeklyCardModal from '../components/WeeklyCardModal.vue';
import { useApi } from '../composables/useApi.js';

const emit = defineEmits(['notify']);

const { fetchMe } = useApi();
const data = ref(null);
const loading = ref(true);
const errorMsg = ref('');
const selectedDiary = ref(null);
const showWeeklyModal = ref(false);

const greeting = computed(() => {
  const h = new Date().getHours();
  if (h < 11) return '早安';
  if (h < 17) return '午安';
  return '晚安';
});

async function loadMonth(monthStr = '') {
  loading.value = true;
  errorMsg.value = '';
  try {
    data.value = await fetchMe(monthStr);
  } catch (err) {
    errorMsg.value = err.message || '載入失敗';
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  loadMonth();
});
</script>

<style scoped>
.stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.hero-card {
  background: linear-gradient(145deg, rgba(250, 245, 236, 0.96) 0%, rgba(255, 255, 255, 0.88) 100%);
  padding: 16px 18px;
}

.hero-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.hero-sub {
  margin: 0 0 2px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--gold-600);
}

.hero-title {
  margin: 0;
  font-size: 19px;
  font-weight: 800;
  color: var(--gold-900);
  line-height: 1.3;
}

.weekly-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 6px 11px;
  border-radius: 999px;
  background: rgba(212, 184, 150, 0.22);
  color: var(--gold-800);
  border: 1px solid rgba(188, 143, 90, 0.3);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
}

.weekly-chip:active {
  transform: scale(0.96);
}

.hero-streak {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px dashed rgba(188, 143, 90, 0.22);
}

.streak-num {
  font-size: 38px;
  font-weight: 900;
  color: var(--gold-700, #9B6B3F);
  line-height: 1;
  min-width: 50px;
  text-align: center;
}

.streak-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.streak-lbl {
  font-size: 12px;
  color: var(--text-sub);
  font-weight: 600;
}

.center-msg {
  text-align: center;
  padding: 28px 16px;
  color: var(--text-sub);
  font-size: 14px;
}

.error-text {
  color: #9C4040;
}
</style>
