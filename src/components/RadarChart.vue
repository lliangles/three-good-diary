<template>
  <section class="glass-card">
    <div class="section-title">
      <span><PhChartLineUp :size="18" weight="duotone" /> 三好屬性平衡雷達</span>
      <span class="pill pill-gold">累計 {{ total }} 則</span>
    </div>

    <div class="radar-wrap">
      <Radar :data="chartData" :options="chartOptions" />
    </div>

    <div class="counts-row">
      <div class="count-box do">
        <PhSun :size="16" weight="duotone" />
        <span class="label">做好事</span>
        <strong>{{ goodCounts['做好事'] || 0 }}</strong>
      </div>
      <div class="count-box speak">
        <PhFlower :size="16" weight="duotone" />
        <span class="label">說好話</span>
        <strong>{{ goodCounts['說好話'] || 0 }}</strong>
      </div>
      <div class="count-box think">
        <PhHeart :size="16" weight="duotone" />
        <span class="label">存好心</span>
        <strong>{{ goodCounts['存好心'] || 0 }}</strong>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue';
import {
  Chart as ChartJS,
  Filler,
  LineElement,
  PointElement,
  RadialLinearScale,
  Tooltip
} from 'chart.js';
import { Radar } from 'vue-chartjs';
import { PhChartLineUp, PhFlower, PhHeart, PhSun } from '@phosphor-icons/vue';

ChartJS.register(RadialLinearScale, PointElement, LineElement, Filler, Tooltip);

const props = defineProps({
  total: { type: Number, default: 0 },
  goodCounts: {
    type: Object,
    default: () => ({ 做好事: 0, 說好話: 0, 存好心: 0 })
  }
});

const chartData = computed(() => ({
  labels: ['做好事', '說好話', '存好心'],
  datasets: [
    {
      label: '三好累積次數',
      data: [
        props.goodCounts['做好事'] || 0,
        props.goodCounts['說好話'] || 0,
        props.goodCounts['存好心'] || 0
      ],
      backgroundColor: 'rgba(188, 143, 90, 0.24)',
      borderColor: '#9B6B3F',
      borderWidth: 2,
      pointBackgroundColor: ['#4F6B47', '#9B6B3F', '#9C6B6B'],
      pointBorderColor: '#FAF5EC',
      pointRadius: 5
    }
  ]
}));

const chartOptions = computed(() => {
  const maxVal = Math.max(
    3,
    props.goodCounts['做好事'] || 0,
    props.goodCounts['說好話'] || 0,
    props.goodCounts['存好心'] || 0
  );
  return {
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      r: {
        beginAtZero: true,
        suggestedMax: maxVal + 1,
        ticks: { stepSize: 1, display: false },
        grid: { color: 'rgba(155, 107, 63, 0.16)' },
        angleLines: { color: 'rgba(155, 107, 63, 0.16)' },
        pointLabels: {
          font: { size: 13, weight: 'bold', family: "'Noto Serif TC', serif" },
          color: '#4A3A2E'
        }
      }
    },
    plugins: {
      legend: { display: false }
    }
  };
});
</script>

<style scoped>
.radar-wrap {
  height: 200px;
  margin: 4px 0 12px;
}

.counts-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

.count-box {
  border-radius: 14px;
  padding: 10px 8px;
  text-align: center;
}

.count-box.do {
  background: var(--do-good-bg);
  color: var(--do-good);
}

.count-box.speak {
  background: var(--speak-good-bg);
  color: var(--speak-good);
}

.count-box.think {
  background: var(--think-good-bg);
  color: var(--think-good);
}

.count-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}

.count-box .label {
  font-size: 11px;
  font-weight: 700;
}

.count-box strong {
  font-size: 20px;
  font-weight: 800;
}
</style>
