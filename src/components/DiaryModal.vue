<template>
  <div class="modal-backdrop" @click.self="emit('close')">
    <div class="modal-sheet">
      <div class="modal-top">
        <div>
          <span class="date-label">📅 {{ diary.entry_date }}</span>
          <div class="badge-row">
            <span class="pill" :class="goodClass">{{ goodEmoji }} {{ diary.good_type }}</span>
            <span class="pill pill-gold">🌿 {{ diary.four_gives }}</span>
            <span class="pill mood-pill">{{ moodEmoji }} 心情 {{ diary.mood_score }}/5</span>
          </div>
        </div>
        <button type="button" class="close-btn" aria-label="關閉" @click="emit('close')">✕</button>
      </div>

      <div class="block private-block">
        <h4>🔒 我的私密感恩紀錄（僅自己可見）</h4>
        <p>{{ diary.content }}</p>
      </div>

      <div class="block ai-block">
        <h4>✨ AI 暖心回應</h4>
        <p>{{ diary.ai_reply }}</p>
      </div>

      <div v-if="diary.matched_quote" class="block quote-block">
        <h4>📜 當日配對法語</h4>
        <p class="quote-text">「{{ diary.matched_quote.text }}」</p>
        <p class="quote-source">—— 摘自 {{ diary.matched_quote.source }}</p>
      </div>

      <button type="button" class="btn btn-primary full-btn" @click="emit('close')">
        收進心裡 💛
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  diary: { type: Object, required: true }
});

const emit = defineEmits(['close']);

const MOODS = { 1: '😢', 2: '😔', 3: '😐', 4: '🙂', 5: '😊' };

const moodEmoji = computed(() => MOODS[props.diary.mood_score] || '🙂');

const goodEmoji = computed(() => {
  if (props.diary.good_type === '做好事') return '☀️';
  if (props.diary.good_type === '說好話') return '🌸';
  return '💖';
});

const goodClass = computed(() => {
  if (props.diary.good_type === '做好事') return 'pill-do';
  if (props.diary.good_type === '說好話') return 'pill-speak';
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
  display: block;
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
  background: #f3f4f6;
  color: var(--text-main);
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

.block {
  border-radius: 16px;
  padding: 14px;
  margin-bottom: 12px;
}

.block h4 {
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
  background: #f9fafb;
  border: 1px solid #e5e7eb;
}

.private-block h4 {
  color: var(--text-sub);
}

.ai-block {
  background: #ecfdf5;
  border: 1px solid #a7f3d0;
}

.ai-block h4 {
  color: #047857;
}

.quote-block {
  background: #fffbeb;
  border: 1px solid #fde68a;
}

.quote-block h4 {
  color: #b45309;
}

.quote-text {
  font-weight: 700;
  color: #78350f !important;
  margin-bottom: 6px !important;
}

.quote-source {
  font-size: 12px !important;
  color: #b45309 !important;
  text-align: right;
}

.full-btn {
  width: 100%;
  margin-top: 4px;
}
</style>
