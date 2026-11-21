<template>
  <div class="stack">
    <!-- 頂部問候與連續打卡摘要 -->
    <header class="hero-card glass-card">
      <div class="hero-row">
        <div>
          <p class="hero-sub">做好事・說好話・存好心</p>
          <h1 class="hero-title">{{ greeting }}，{{ data?.user?.display_name || '共好夥伴' }}</h1>
        </div>
        <div class="streak-badge">
          <span class="streak-num">{{ data?.user?.streak_days ?? 0 }}</span>
          <span class="streak-lbl">連續天數</span>
        </div>
      </div>

      <div class="hero-status">
        <span v-if="data?.user?.checked_in_today" class="pill pill-do">
          ✅ 今日已完成三好打卡
        </span>
        <span v-else class="pill pill-speak">
          🌱 今日還沒點亮善念，點下方按鈕 3 秒完成
        </span>
        <button type="button" class="btn btn-soft small-btn" @click="showWeeklyModal = true">
          <PhSparkle :size="15" weight="fill" />
          <span>週回顧圖卡</span>
        </button>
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

      <section class="glass-card next-cta">
        <p class="next-text">想看看摯友今天有沒有點亮三好燈號，送出一份「給人歡喜」嗎？</p>
        <router-link to="/friends" class="btn btn-emerald full-btn">
          <PhHeart :size="18" weight="fill" />
          <span>前往共好夥伴動態</span>
        </router-link>
      </section>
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
import { PhHeart, PhSparkle } from '@phosphor-icons/vue';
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
  gap: 14px;
}

.hero-card {
  background: linear-gradient(145deg, rgba(255, 251, 235, 0.96) 0%, rgba(255, 255, 255, 0.88) 100%);
}

.hero-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.hero-sub {
  margin: 0 0 2px;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.06em;
  color: var(--gold-600);
}

.hero-title {
  margin: 0;
  font-size: 20px;
  font-weight: 800;
  color: var(--gold-900);
}

.streak-badge {
  min-width: 72px;
  padding: 8px 10px;
  border-radius: 16px;
  background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
  color: #ffffff;
  text-align: center;
  box-shadow: 0 6px 14px -4px rgba(217, 119, 6, 0.45);
}

.streak-num {
  display: block;
  font-size: 22px;
  font-weight: 900;
  line-height: 1.05;
}

.streak-lbl {
  font-size: 10px;
  opacity: 0.92;
}

.hero-status {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 14px;
  flex-wrap: wrap;
}

.small-btn {
  padding: 7px 12px;
  font-size: 12px;
  border-radius: 999px;
}

.center-msg {
  text-align: center;
  padding: 28px 16px;
  color: var(--text-sub);
  font-size: 14px;
}

.error-text {
  color: #dc2626;
}

.next-cta {
  text-align: center;
}

.next-text {
  margin: 0 0 12px;
  font-size: 13px;
  color: var(--text-sub);
}

.full-btn {
  width: 100%;
  text-decoration: none;
}
</style>
