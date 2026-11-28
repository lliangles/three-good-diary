<template>
  <div class="modal-backdrop" @click.self="emit('close')">
    <div class="modal-sheet">
      <div class="modal-top">
        <div>
          <span class="date-label"><PhCalendar :size="15" weight="duotone" /> {{ diary.entry_date }}</span>
          <div class="badge-row">
            <span class="pill" :class="goodClass">
              <component :is="goodIcon" :size="13" weight="duotone" /> {{ diary.good_type }}
            </span>
            <span class="pill pill-gold"><PhLeaf :size="13" weight="duotone" /> {{ diary.four_gives }}</span>
            <span class="pill mood-pill">
              <component :is="moodIcon" :size="13" weight="duotone" /> 心情 {{ diary.mood_score }}/5
            </span>
          </div>
        </div>
        <button type="button" class="close-btn" aria-label="關閉" @click="emit('close')">
          <PhX :size="16" weight="bold" />
        </button>
      </div>

      <div class="block private-block">
        <h4><PhLock :size="13" weight="duotone" /> 我的私密感恩紀錄（僅自己可見）</h4>
        <p>{{ diary.content }}</p>
      </div>

      <div class="block ai-block">
        <h4><PhSparkle :size="13" weight="duotone" /> AI 暖心回應</h4>
        <p>{{ diary.ai_reply }}</p>
      </div>

      <div v-if="diary.matched_quote" class="block quote-block">
        <h4><PhScroll :size="13" weight="duotone" /> 當日配對法語</h4>
        <p class="quote-text">「{{ diary.matched_quote.text }}」</p>
        <p class="quote-source">—— 摘自 {{ diary.matched_quote.source }}</p>
      </div>

      <button type="button" class="btn btn-primary full-btn" @click="emit('close')">
        收進心裡
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import {
  PhCalendar, PhFlower, PhHeart, PhLeaf, PhLock, PhScroll, PhSparkle, PhSun,
  PhSmiley, PhSmileyMeh, PhSmileyNervous, PhSmileySad, PhSmileyWink, PhX
} from '@phosphor-icons/vue';

const props = defineProps({
  diary: { type: Object, required: true }
});

const emit = defineEmits(['close']);

const MOOD_ICON = { 1: PhSmileySad, 2: PhSmileyNervous, 3: PhSmileyMeh, 4: PhSmiley, 5: PhSmileyWink };
const moodIcon = computed(() => MOOD_ICON[props.diary.mood_score] || PhSmiley);

const goodIcon = computed(() => {
  if (props.diary.good_type === '做好事') return PhSun;
  if (props.diary.good_type === '說好話') return PhFlower;
  if (props.diary.good_type === '日常紀錄') return PhLeaf;
  return PhHeart;
});

const goodClass = computed(() => {
  if (props.diary.good_type === '做好事') return 'pill-do';
  if (props.diary.good_type === '說好話') return 'pill-speak';
  if (props.diary.good_type === '日常紀錄') return 'pill-gold';
  return 'pill-think';
});
</script>

<style scoped>
.modal-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 14px;
}

.date-label {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 16px;
  font-weight: 800;
  color: var(--gold-900);
  margin-bottom: 6px;
}

.badge-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.mood-pill {
  background: #F0E9DC;
  color: var(--text-main);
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

.block {
  border-radius: 16px;
  padding: 14px;
  margin-bottom: 12px;
}

.block h4 {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin: 0 0 6px;
  font-size: 12px;
  font-weight: 800;
}

.block p {
  margin: 0;
  font-size: 14px;
  color: var(--text-main);
}

.private-block {
  background: #FDFBF7;
  border: 1px solid #E8D4B0;
}

.private-block h4 {
  color: var(--text-sub);
}

.ai-block {
  background: #EDF2E7;
  border: 1px solid #C3CFBB;
}

.ai-block h4 {
  color: #4F6B47;
}

.quote-block {
  background: #FAF5EC;
  border: 1px solid #E8D4B0;
}

.quote-block h4 {
  color: #7A5533;
}

.quote-text {
  font-weight: 700;
  color: #4A3A2E !important;
  margin-bottom: 6px !important;
}

.quote-source {
  font-size: 12px !important;
  color: #7A5533 !important;
  text-align: right;
}

.full-btn {
  width: 100%;
  margin-top: 4px;
}
</style>
