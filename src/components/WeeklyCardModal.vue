<template>
  <div class="modal-backdrop" @click.self="emit('close')">
    <div class="modal-sheet">
      <div class="sheet-head">
        <h3><PhSparkle :size="16" weight="duotone" /> 每週善念摘要圖卡</h3>
        <button type="button" class="close-btn" aria-label="關閉" @click="emit('close')">
          <PhX :size="16" weight="bold" />
        </button>
      </div>

      <!-- 使用者看到的就是實際會儲存的那張圖片 -->
      <template v-if="renderedDataUrl">
        <img :src="renderedDataUrl" :alt="imageAlt" class="rendered-img" />
        <p class="long-press-tip">手機<strong>長按圖片</strong>、電腦按右鍵即可儲存</p>
      </template>
      <div v-else class="img-placeholder" role="status">
        {{ rendering ? '正在產生圖卡…' : '圖卡產生失敗，請按下方按鈕再試一次' }}
      </div>

      <!-- 儲存按鈕只在能分享或下載的裝置顯示；其他情況使用者長按圖片即可 -->
      <div v-if="!rendering && (!renderedDataUrl || saveMethod)" class="actions">
        <button v-if="renderedDataUrl" type="button" class="btn btn-primary" @click="saveImage">
          <PhDownloadSimple :size="18" weight="bold" />
          <span>{{ saveMethod === 'share' ? '儲存／分享圖卡' : '下載圖卡' }}</span>
        </button>
        <button v-else type="button" class="btn btn-primary" @click="renderCard">重新產生圖卡</button>
      </div>
    </div>

    <!-- 供 html2canvas 繪製成圖片的版型，放在畫面外。
         不可改用 display:none / visibility:hidden / opacity:0，否則會畫出空白 -->
    <div class="export-stage" aria-hidden="true">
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
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import html2canvas from 'html2canvas';
import {
  PhDownloadSimple, PhFlower, PhFlowerLotus, PhHeart, PhSparkle, PhSun, PhX
} from '@phosphor-icons/vue';

const props = defineProps({
  weeklySummary: { type: Object, required: true },
  streakDays: { type: Number, default: 0 },
  lotusName: { type: String, default: '善念種子' }
});

const emit = defineEmits(['close', 'notify']);

const cardRef = ref(null);
const rendering = ref(true);
const renderedDataUrl = ref('');
// 'share'：叫出系統分享選單；'download'：電腦直接下載；''：不顯示按鈕
const saveMethod = ref('');
let imageFile = null;
// 手機與 LINE 內建瀏覽器的檔案下載不可靠，只有電腦瀏覽器使用下載
const isMobile = /Line\/|iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '');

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

const imageAlt = computed(() => {
  const { startDate, endDate, count } = props.weeklySummary;
  return `每週善念摘要圖卡：${startDate} 至 ${endDate}，本週打卡 ${count} 天，連續善念 ${props.streakDays} 天。法語：${featuredQuote.value.text}`;
});

// 繪圖前先載入圖卡用到的字型，避免畫成替代字型
async function waitForFonts(node) {
  if (!document.fonts) return;
  const loading = Promise.all(
    [500, 600, 700, 900].map((weight) =>
      document.fonts.load(`${weight} 14px "Noto Serif TC"`, node.textContent)
    )
  );
  // 字型 CDN 過慢或離線時最多等 4 秒，之後照常產生
  const timeout = new Promise((resolve) => setTimeout(resolve, 4000));
  await Promise.race([loading, timeout]).catch(() => {});
}

async function renderCard() {
  rendering.value = true;
  try {
    await waitForFonts(cardRef.value);
    if (!cardRef.value) return; // 視窗已關閉
    const canvas = await html2canvas(cardRef.value, {
      scale: 3,
      backgroundColor: null,
      useCORS: true
    });
    // 檔案需事先備好，點擊按鈕後才能立刻叫出分享選單（iOS 等待過久會拒絕開啟）
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (blob && typeof File !== 'undefined') {
      const fileName = `三好善念週回顧_${props.weeklySummary.endDate}.png`;
      imageFile = new File([blob], fileName, { type: 'image/png' });
    }
    saveMethod.value = detectSaveMethod();
    renderedDataUrl.value = canvas.toDataURL('image/png');
  } catch (err) {
    if (!cardRef.value) return;
    console.error('html2canvas error:', err);
    emit('notify', '圖卡產生失敗，請再試一次');
  } finally {
    rendering.value = false;
  }
}

function detectSaveMethod() {
  if (!imageFile) return '';
  if (navigator.canShare?.({ files: [imageFile] })) return 'share';
  return isMobile ? '' : 'download';
}

async function saveImage() {
  if (saveMethod.value === 'download') {
    downloadImage();
    return;
  }
  try {
    await navigator.share({ files: [imageFile], title: '三好感恩共好日記・每週善念摘要' });
    emit('notify', '已開啟手機儲存／分享選單（點「儲存影像」即可存入相簿）');
  } catch (shareErr) {
    if (shareErr?.name === 'AbortError') return; // 使用者自己關閉選單
    console.warn('share error:', shareErr);
    // 裝置回報支援、實際卻叫不出選單：電腦改用下載，手機收起按鈕
    if (isMobile) {
      saveMethod.value = '';
      emit('notify', '這台裝置無法開啟分享選單，請長按圖片儲存');
    } else {
      saveMethod.value = 'download';
      downloadImage();
    }
  }
}

function downloadImage() {
  const link = document.createElement('a');
  link.download = imageFile.name;
  link.href = renderedDataUrl.value;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  emit('notify', '已下載每週善念摘要圖卡');
}

onMounted(renderCard);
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
  border: 1px solid rgba(188, 143, 90, 0.25);
  background: #F0E9DC;
  color: var(--text-sub);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.export-stage {
  position: fixed;
  top: 0;
  left: -10000px;
  width: 360px; /* 固定寬度，讓各裝置產生的圖卡版面一致 */
  pointer-events: none;
}

.export-card {
  /* html2canvas 不支援全站的 palt 標點壓縮，開啟時標點會重疊消失 */
  font-feature-settings: normal;
  position: relative;
  overflow: hidden;
  border-radius: 24px;
  padding: 24px 20px;
  color: #4A3A2E;
  /* 漸層須淡出到「同色、透明度 0」：寫 transparent 在繪製成圖片時會出現灰色色塊 */
  background:
    radial-gradient(ellipse 60% 40% at 15% 15%, rgba(212, 165, 165, 0.45) 0%, rgba(212, 165, 165, 0) 60%),
    radial-gradient(ellipse 55% 45% at 85% 85%, rgba(155, 181, 147, 0.4) 0%, rgba(155, 181, 147, 0) 60%),
    radial-gradient(ellipse 40% 30% at 50% 50%, rgba(255, 248, 225, 0.6) 0%, rgba(255, 248, 225, 0) 70%),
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

.img-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 360px;
  padding: 16px;
  border-radius: 24px;
  background: var(--gold-100);
  color: #7A5533;
  font-size: 13px;
  text-align: center;
}

.long-press-tip {
  margin: 10px 0 0;
  font-size: 12px;
  text-align: center;
  color: #7A5533;
}

.rendered-img {
  width: 100%;
  height: auto;
  border-radius: 24px;
  display: block;
  box-shadow: 0 16px 32px -12px rgba(155, 107, 63, 0.3);
  -webkit-touch-callout: default;
  user-select: auto;
}
</style>
