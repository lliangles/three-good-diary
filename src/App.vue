<template>
  <div class="app-shell">
    <div v-if="toastMessage" class="toast">{{ toastMessage }}</div>

    <div v-if="liffState.demoMode" class="demo-banner">
      <PhFlask :size="16" weight="duotone" />
      <span>匿名預覽模式（部署 LINE LIFF 後自動切換為正式帳號資料）</span>
    </div>

    <div v-if="!liffState.ready" class="loading-box glass-card">
      <div class="spinner"></div>
      <p>正在開啟你的三好善念空間…</p>
    </div>

    <router-view v-else @notify="showToast" />

    <!-- 拇指區底部導覽列（寫日記已在 LINE 聊天室與 Rich Menu，不重複置於 LIFF） -->
    <nav class="thumb-nav" aria-label="主導覽">
      <router-link to="/" class="nav-item" :class="{ active: route.path === '/' }">
        <PhCalendar :size="22" weight="duotone" />
        <span>三好日曆</span>
      </router-link>
      <router-link to="/friends" class="nav-item" :class="{ active: route.path === '/friends' }">
        <PhUsersThree :size="22" weight="duotone" />
        <span>共好夥伴</span>
      </router-link>
    </nav>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { PhCalendar, PhFlask, PhUsersThree } from '@phosphor-icons/vue';
import { useLiff } from './composables/useLiff.js';

const route = useRoute();
const router = useRouter();
const { state: liffState, init } = useLiff();
const toastMessage = ref('');
let toastTimer = null;

function showToast(msg) {
  toastMessage.value = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastMessage.value = '';
  }, 2800);
}

onMounted(async () => {
  // 若網址帶有 ?invite=XXXXXX（或經過 liff.state 傳入），自動導向 /friends 進行一鍵綁定
  const params = new URLSearchParams(window.location.search);
  const directInvite = (params.get('invite') || '').trim().toUpperCase();
  if (/^[A-Z0-9]{6}$/.test(directInvite)) {
    sessionStorage.setItem('pending_invite_code', directInvite);
  }
  await init();
  const pendingCode = sessionStorage.getItem('pending_invite_code');
  if (pendingCode && route.path !== '/friends') {
    router.replace({ path: '/friends', query: { invite: pendingCode } });
  }
});
</script>

<style scoped>
.demo-banner {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  margin-bottom: 12px;
  padding: 8px 12px;
  border-radius: 12px;
  background: rgba(243, 233, 215, 0.9);
  border: 1px solid #E8D4B0;
  color: #6B5A4A;
  font-size: 12px;
  font-weight: 600;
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
