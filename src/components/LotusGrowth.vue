<template>
  <section class="glass-card lotus-card">
    <div class="section-title">
      <span><PhFlowerLotus :size="18" weight="duotone" /> 善念蓮花養成</span>
      <span class="pill pill-gold">第 {{ lotus.stage }} / 4 階・{{ lotus.name }}</span>
    </div>

    <div class="lotus-body">
      <div class="lotus-visual" :class="`stage-${lotus.stage}`" aria-hidden="true">
        <svg viewBox="0 0 120 120" class="lotus-svg">
          <defs>
            <radialGradient id="haloGrad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#E8D4B0" stop-opacity="0.7" />
              <stop offset="100%" stop-color="#FAF5EC" stop-opacity="0" />
            </radialGradient>
            <linearGradient id="petalGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#C99090" />
              <stop offset="100%" stop-color="#BC8F5A" />
            </linearGradient>
          </defs>

          <circle cx="60" cy="62" r="46" fill="url(#haloGrad)" />
          <!-- 水波與蓮葉底盤 -->
          <ellipse cx="60" cy="94" rx="40" ry="10" fill="#C3CFBB" opacity="0.8" />
          <ellipse cx="60" cy="92" rx="30" ry="7" fill="#7A9471" opacity="0.75" />

          <!-- 第 1 階：善念種子 -->
          <g v-if="lotus.stage === 1">
            <ellipse cx="60" cy="84" rx="12" ry="9" fill="#7A5533" />
            <path d="M60 76 C60 68, 66 64, 70 60" stroke="#7A9471" stroke-width="3" fill="none" stroke-linecap="round" />
            <circle cx="71" cy="59" r="4" fill="#9BB593" />
          </g>

          <!-- 第 2 階：嫩葉發芽 -->
          <g v-else-if="lotus.stage === 2">
            <path d="M60 90 L60 56" stroke="#4F6B47" stroke-width="4" stroke-linecap="round" />
            <path d="M60 74 C42 66, 36 52, 48 48 C56 46, 60 58, 60 74 Z" fill="#7A9471" />
            <path d="M60 68 C78 60, 84 46, 72 42 C64 40, 60 52, 60 68 Z" fill="#9BB593" />
          </g>

          <!-- 第 3 階：含苞待放 -->
          <g v-else-if="lotus.stage === 3">
            <path d="M60 92 L60 58" stroke="#4F6B47" stroke-width="4" stroke-linecap="round" />
            <path d="M60 80 C44 74, 38 64, 48 60 C55 58, 60 68, 60 80 Z" fill="#7A9471" />
            <path d="M60 80 C76 74, 82 64, 72 60 C65 58, 60 68, 60 80 Z" fill="#9BB593" />
            <path d="M60 28 C46 42, 46 62, 60 68 C74 62, 74 42, 60 28 Z" fill="url(#petalGrad)" />
            <path d="M60 36 C53 46, 53 60, 60 66 C67 60, 67 46, 60 36 Z" fill="#E8D4B0" opacity="0.65" />
          </g>

          <!-- 第 4 階：蓮花綻放 -->
          <g v-else>
            <path d="M60 78 C36 74, 24 58, 32 46 C42 48, 52 60, 60 78 Z" fill="#D4A5A5" />
            <path d="M60 78 C84 74, 96 58, 88 46 C78 48, 68 60, 60 78 Z" fill="#D4A5A5" />
            <path d="M60 76 C40 62, 36 40, 48 32 C56 42, 58 58, 60 76 Z" fill="#C99090" />
            <path d="M60 76 C80 62, 84 40, 72 32 C64 42, 62 58, 60 76 Z" fill="#C99090" />
            <path d="M60 24 C48 40, 48 64, 60 76 C72 64, 72 40, 60 24 Z" fill="url(#petalGrad)" />
            <circle cx="60" cy="60" r="8" fill="#FFF3C4" />
            <circle cx="34" cy="30" r="2.5" fill="#BC8F5A" />
            <circle cx="88" cy="28" r="2" fill="#BC8F5A" />
            <circle cx="60" cy="14" r="2.5" fill="#D4B896" />
          </g>
        </svg>
      </div>

      <div class="lotus-info">
        <p class="lotus-sub">{{ lotus.subtitle }}</p>
        <div class="progress-track">
          <div class="progress-fill" :style="{ width: `${Math.max(8, lotus.progress)}%` }"></div>
        </div>
        <div class="progress-meta">
          <span>已連續 <strong>{{ streakDays }}</strong> 天</span>
          <span>下一里程碑：{{ lotus.nextTarget }} 天</span>
        </div>

        <div class="milestone-dots">
          <span
            v-for="m in milestones"
            :key="m.days"
            class="dot"
            :class="{ reached: streakDays >= m.days }"
          >
            {{ m.days }}天 {{ m.label }}
          </span>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { PhFlowerLotus } from '@phosphor-icons/vue';

defineProps({
  streakDays: { type: Number, default: 0 },
  lotus: {
    type: Object,
    required: true
  }
});

const milestones = [
  { days: 1, label: '種子' },
  { days: 3, label: '發芽' },
  { days: 7, label: '含苞' },
  { days: 14, label: '綻放' }
];
</script>

<style scoped>
.lotus-body {
  display: flex;
  align-items: center;
  gap: 14px;
}

.lotus-visual {
  width: 96px;
  height: 96px;
  flex-shrink: 0;
  border-radius: 20px;
  background: linear-gradient(180deg, #FAF5EC 0%, #EDF2E7 100%);
  border: 1px solid var(--gold-200);
  display: flex;
  align-items: center;
  justify-content: center;
}

.lotus-svg {
  width: 88px;
  height: 88px;
}

.lotus-info {
  flex: 1;
  min-width: 0;
}

.lotus-sub {
  margin: 0 0 10px;
  font-size: 13px;
  color: var(--text-sub);
}

.progress-track {
  height: 9px;
  border-radius: 999px;
  background: #EAE0CF;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #BC8F5A 0%, #7A9471 100%);
  transition: width 0.35s ease;
}

.progress-meta {
  display: flex;
  justify-content: space-between;
  margin-top: 6px;
  font-size: 11px;
  color: var(--text-sub);
}

.milestone-dots {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 10px;
}

.dot {
  font-size: 10px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
  background: #EFE7D8;
  color: var(--text-muted);
}

.dot.reached {
  background: var(--gold-100);
  color: var(--gold-800);
  border: 1px solid rgba(188, 143, 90, 0.35);
}
</style>
