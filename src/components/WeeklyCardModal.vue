<template>
  <div class="modal-backdrop" @click.self="emit('close')">
    <div class="modal-sheet">
      <div class="sheet-head">
        <h3>✨ 每週善念摘要圖卡</h3>
        <button type="button" class="close-btn" aria-label="關閉" @click="emit('close')">✕</button>
      </div>

      <!-- 供 html2canvas 擷取匯出的專屬圖卡 -->
      <div ref="cardRef" class="export-card">
        <div class="export-badge">三好感恩共好日記・週回顧</div>
        <div class="export-dates">{{ weeklySummary.startDate }} ～ {{ weeklySummary.endDate }}</div>

        <div class="export-hero">
          <div class="export-metric">
            <span class="num">{{ weeklySummary.count }}</span>
            <span class="unit">本週打卡天數</span>
          </div>
          <div class="divider"></div>
          <div class="export-metric">
            <span class="num">{{ streakDays }}</span>
            <span class="unit">連續善念天數</span>
          </div>
        </div>

        <div class="export-pills">
          <span class="epill do">☀️ 做好事 {{ weekGoodCounts['做好事'] }}</span>
          <span class="epill speak">🌸 說好話 {{ weekGoodCounts['說好話'] }}</span>
          <span class="epill think">💖 存好心 {{ weekGoodCounts['存好心'] }}</span>
        </div>

        <div class="export-quote">
          <p class="qt">「{{ featuredQuote.text }}」</p>
          <p class="qs">—— 摘自 {{ featuredQuote.source }}</p>
        </div>

        <div class="export-footer">
          <span>🪷 蓮花階段：{{ lotusName }}</span>
          <span>做好事・說好話・存好心</span>
        </div>
      </div>

      <div class="actions">
        <button type="button" class="btn btn-primary" :disabled="exporting" @click="downloadPng">
          <PhDownloadSimple :size="18" weight="bold" />
          <span>{{ exporting ? '正在產生圖卡…' : '下載高畫質 PNG 圖卡' }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import html2canvas from 'html2canvas';
import { PhDownloadSimple } from '@phosphor-icons/vue';

const props = defineProps({
  weeklySummary: { type: Object, required: true },
  streakDays: { type: Number, default: 0 },
  lotusName: { type: String, default: '善念種子' }
});

const emit = defineEmits(['close', 'notify']);

const cardRef = ref(null);
const exporting = ref(false);

const weekGoodCounts = computed(() => {
  const counts = { 做好事: 0, 說好話: 0, 存好心: 0 };
  for (const e of props.weeklySummary.entries || []) {
    if (counts[e.good_type] !== undefined) counts[e.good_type] += 1;
  }
  return counts;
});

const featuredQuote = computed(() => {
  const first = (props.weeklySummary.entries || [])[0];
  if (first?.matched_quote) return first.matched_quote;
  return {
    text: '給人信心，給人歡喜；給人希望，給人方便。',
    source: '星雲大師《佛光菜根譚》'
  };
});

async function downloadPng() {
  if (!cardRef.value) return;
  exporting.value = true;
  try {
    const canvas = await html2canvas(cardRef.value, {
      scale: 2,
      backgroundColor: null,
      useCORS: true
    });
    const link = document.createElement('a');
    link.download = `三好善念週回顧_${props.weeklySummary.endDate}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    emit('notify', '已下載每週善念摘要圖卡 ✨');
  } catch (err) {
    console.error('html2canvas error:', err);
    emit('notify', '圖卡產生失敗，可直接截圖保存 💛');
  } finally {
    exporting.value = false;
  }
}
</script>

<style scoped>
.sheet-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

.sheet-head h3 {
  margin: 0;
  font-size: 16px;
  color: var(--gold-900);
}

.close-btn {
  width: 32px;
  height: 32px;
  border-radius: 999px;
  border: none;
  background: #f3f4f6;
  color: var(--text-sub);
  font-weight: 700;
  cursor: pointer;
}

.export-card {
  border-radius: 22px;
  padding: 22px 18px;
  background: linear-gradient(155deg, #f59e0b 0%, #d97706 48%, #059669 100%);
  color: #ffffff;
  box-shadow: 0 16px 32px -12px rgba(180, 83, 9, 0.45);
}

.export-badge {
  display: inline-block;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.22);
  font-size: 11px;
  font-weight: 700;
}

.export-dates {
  margin-top: 8px;
  font-size: 12px;
  opacity: 0.92;
}

.export-hero {
  display: flex;
  align-items: center;
  justify-content: space-around;
  margin: 18px 0 14px;
  padding: 14px 10px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.16);
}

.export-metric {
  text-align: center;
}

.export-metric .num {
  display: block;
  font-size: 30px;
  font-weight: 900;
  line-height: 1.1;
}

.export-metric .unit {
  font-size: 11px;
  opacity: 0.92;
}

.divider {
  width: 1px;
  height: 38px;
  background: rgba(255, 255, 255, 0.35);
}

.export-pills {
  display: flex;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 14px;
}

.epill {
  flex: 1;
  text-align: center;
  padding: 6px 4px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.92);
  font-size: 11px;
  font-weight: 800;
}

.epill.do {
  color: #059669;
}

.epill.speak {
  color: #b45309;
}

.epill.think {
  color: #be185d;
}

.export-quote {
  padding: 14px;
  border-radius: 14px;
  background: rgba(255, 251, 235, 0.96);
  color: #78350f;
}

.export-quote .qt {
  margin: 0 0 6px;
  font-size: 13px;
  font-weight: 700;
  line-height: 1.55;
}

.export-quote .qs {
  margin: 0;
  font-size: 11px;
  text-align: right;
  color: #b45309;
}

.export-footer {
  display: flex;
  justify-content: space-between;
  margin-top: 14px;
  font-size: 11px;
  opacity: 0.9;
}

.actions {
  margin-top: 14px;
}

.actions .btn {
  width: 100%;
}
</style>
