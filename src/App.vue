<template>
  <div class="app-shell">
    <div v-if="toastMessage" class="toast">{{ toastMessage }}</div>

    <div v-if="liffState.demoMode" class="demo-banner">
      <span>🧪 匿名預覽模式（部署 LINE LIFF 後自動切換為正式帳號資料）</span>
    </div>

    <div v-if="!liffState.ready" class="loading-box glass-card">
      <div class="spinner"></div>
      <p>正在開啟你的三好善念空間…</p>
    </div>

    <router-view v-else @notify="showToast" />

    <!-- 拇指區底部導覽列 -->
    <nav class="thumb-nav" aria-label="主導覽">
      <router-link to="/" class="nav-item" :class="{ active: route.path === '/' }">
        <PhCalendar :size="22" weight="duotone" />
        <span>三好日曆</span>
      </router-link>

      <button type="button" class="nav-item cta" @click="handleQuickWrite">
        <PhPenNib :size="22" weight="bold" />
        <span>寫今日感恩</span>
      </button>

      <router-link to="/friends" class="nav-item" :class="{ active: route.path === '/friends' }">
        <PhUsersThree :size="22" weight="duotone" />
        <span>共好夥伴</span>
      </router-link>
    </nav>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { PhCalendar, PhPenNib, PhUsersThree } from '@phosphor-icons/vue';
import { useLiff } from './composables/useLiff.js';

const route = useRoute();
const { state: liffState, init, openWriteDiaryInLine } = useLiff();
const toastMessage = ref('');
let toastTimer = null;

function showToast(msg) {
  toastMessage.value = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastMessage.value = '';
  }, 2800);
}

function handleQuickWrite() {
  const opened = openWriteDiaryInLine();
  if (!opened) {
    showToast('請於 LINE 官方帳號聊天室點擊「寫今日感恩」即可打卡 🌱');
  }
}

onMounted(() => {
  init();
});
</script>

<style scoped>
.demo-banner {
  margin-bottom: 12px;
  padding: 8px 12px;
  border-radius: 12px;
  background: rgba(254, 243, 199, 0.9);
  border: 1px solid #fde68a;
  color: #92400e;
  font-size: 12px;
  font-weight: 600;
  text-align: center;
}

.loading-box {
  margin-top: 40px;
  text-align: center;
  padding: 40px 20px;
  color: var(--gold-800);
}

.spinner {
  width: 34px;
  height: 34px;
  margin: 0 auto 12px;
  border-radius: 50%;
  border: 3px solid var(--gold-200);
  border-top-color: var(--gold-500);
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
