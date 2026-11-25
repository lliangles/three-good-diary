<template>
  <div class="modal-backdrop" @click.self="emit('close')">
    <div class="modal-sheet">
      <div class="sheet-head">
        <h3><PhSparkle :size="16" weight="duotone" /> 每週善念摘要圖卡</h3>
        <button type="button" class="close-btn" aria-label="關閉" @click="emit('close')">✕</button>
      </div>

      <!-- 供 html2canvas 擷取匯出的專屬圖卡 -->
      <div ref="cardRef" class="export-card">
        <!-- 四角水彩葉枝裝飾 -->
        <svg class="deco deco-tl" viewBox="0 0 120 120" aria-hidden="true">
          <path d="M8 24 Q40 50 70 95 Q90 110 110 115" stroke="#9B6B3F" stroke-width="1.8" fill="none" opacity="0.4" stroke-linecap="round"/>
          <ellipse cx="22" cy="40" rx="14" ry="6" fill="#D4B896" opacity="0.5" transform="rotate(30 22 40)"/>
          <ellipse cx="42" cy="60" rx="16" ry="7" fill="#D4B896" opacity="0.5" transform="rotate(50 42 60)"/>
          <ellipse cx="60" cy="80" rx="13" ry="6" fill="#D4A5A5" opacity="0.5" transform="rotate(60 60 80)"/>
          <ellipse cx="80" cy="98" rx="15" ry="7" fill="#9BB593" opacity="0.5" transform="rotate(75 80 98)"/>
        </svg>
        <svg class="deco deco-br" viewBox="0 0 120 120" aria-hidden="true">
          <path d="M112 24 Q80 50 50 95 Q30 110 10 115" stroke="#9B6B3F" stroke-width="1.8" fill="none" opacity="0.4" stroke-linecap="round"/>
          <ellipse cx="98" cy="40" rx="14" ry="6" fill="#D4B896" opacity="0.5" transform="rotate(-30 98 40)"/>
          <ellipse cx="78" cy="60" rx="16" ry="7" fill="#D4B896" opacity="0.5" transform="rotate(-50 78 60)"/>
          <ellipse cx="60" cy="80" rx="13" ry="6" fill="#D4A5A5" opacity="0.5" transform="rotate(-60 60 80)"/>
          <ellipse cx="40" cy="98" rx="15" ry="7" fill="#9BB593" opacity="0.5" transform="rotate(-75 40 98)"/>
        </svg>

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
          <span class="epill do"><PhSun :size="13" weight="duotone" /> 做好事 {{ weekGoodCounts['做好事'] }}</span>
          <span class="epill speak"><PhFlower :size="13" weight="duotone" /> 說好話 {{ weekGoodCounts['說好話'] }}</span>
          <span class="epill think"><PhHeart :size="13" weight="duotone" /> 存好心 {{ weekGoodCounts['存好心'] }}</span>
        </div>

        <div class="export-quote">
          <p class="qt">「{{ featuredQuote.text }}」</p>
          <p class="qs">—— 摘自 {{ featuredQuote.source }}</p>
        </div>

        <div class="export-footer">
          <span><PhFlowerLotus :size="12" weight="duotone" /> 蓮花階段：{{ lotusName }}</span>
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
import {
  PhDownloadSimple, PhFlower, PhFlowerLotus, PhHeart, PhSparkle, PhSun
} from '@phosphor-icons/vue';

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
    emit('notify', '已下載每週善念摘要圖卡');
  } catch (err) {
    console.error('html2canvas error:', err);
    emit('notify', '圖卡產生失敗，可直接截圖保存');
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
  position: relative;
  overflow: hidden;
  border-radius: 24px;
  padding: 24px 20px;
  color: #4A3A2E;
  background:
    radial-gradient(ellipse 60% 40% at 15% 15%, rgba(212, 165, 165, 0.45) 0%, transparent 60%),
    radial-gradient(ellipse 55% 45% at 85% 85%, rgba(155, 181, 147, 0.4) 0%, transparent 60%),
    radial-gradient(ellipse 40% 30% at 50% 50%, rgba(255, 248, 225, 0.6) 0%, transparent 70%),
    linear-gradient(165deg, #FAF5EC 0%, #F3E9D7 55%, #E8D4B0 100%);
  box-shadow: 0 16px 32px -12px rgba(155, 107, 63, 0.3);
}

.deco {
  position: absolute;
  width: 110px;
  height: 110px;
  pointer-events: none;
}

.deco-tl { top: -6px; left: -6px; }
.deco-br { bottom: -6px; right: -6px; }

.export-badge {
  position: relative;
  display: inline-block;
  padding: 5px 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.75);
  color: #7A5533;
  font-size: 11px;
  font-weight: 800;
  border: 1px solid rgba(188, 143, 90, 0.3);
}

.export-dates {
  position: relative;
  margin-top: 10px;
  font-size: 13px;
  font-weight: 600;
  color: #6B5A4A;
  letter-spacing: 0.04em;
}

.export-hero {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-around;
  margin: 18px 0 14px;
  padding: 16px 10px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.72);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.6);
}

.export-metric {
  text-align: center;
}

.export-metric .num {
  display: block;
  font-size: 34px;
  font-weight: 900;
  line-height: 1.05;
  color: #9B6B3F;
}

.export-metric .unit {
  font-size: 11px;
  color: #7A6B5A;
  font-weight: 600;
}

.divider {
  width: 1px;
  height: 42px;
  background: rgba(155, 107, 63, 0.3);
}

.export-pills {
  position: relative;
  display: flex;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 14px;
}

.epill {
  flex: 1;
  text-align: center;
  padding: 7px 4px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.82);
  font-size: 11px;
  font-weight: 800;
  border: 1px solid rgba(255, 255, 255, 0.6);
}

.epill.do { color: #4F6B47; }
.epill.speak { color: #7A5533; }
.epill.think { color: #9C6B6B; }

.export-quote {
  position: relative;
  padding: 14px 16px;
  border-radius: 14px;
  background: rgba(255, 248, 225, 0.88);
  color: #4A3A2E;
  border: 1px solid rgba(212, 184, 150, 0.4);
}

.export-quote .qt {
  margin: 0 0 6px;
  font-size: 14px;
  font-weight: 700;
  line-height: 1.6;
  font-family: 'Noto Serif TC', 'Source Han Serif TC', PMingLiU, serif;
}

.export-quote .qs {
  margin: 0;
  font-size: 11px;
  text-align: right;
  color: #7A5533;
}

.export-footer {
  position: relative;
  display: flex;
  justify-content: space-between;
  margin-top: 14px;
  font-size: 11px;
  color: #6B5A4A;
  font-weight: 600;
}

.actions {
  margin-top: 14px;
}

.actions .btn {
  width: 100%;
}
</style>
