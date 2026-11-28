<template>
  <div class="stack">
    <!-- 隱私邊界承諾卡 -->
    <section class="glass-card privacy-card">
      <div class="privacy-head">
        <PhShieldCheck :size="22" weight="fill" color="#4F6B47" />
        <h2>安心陪伴，不看日記內容</h2>
      </div>
      <p>
        好友之間<strong>只看得到今天有沒有寫日記和拿到哪個三好徽章</strong>，你寫的日記內容只有自己看得到喔。
      </p>
    </section>

    <!-- 個人專屬邀請碼與一鍵邀請 -->
    <section class="glass-card">
      <div class="section-title">
        <span><PhKey :size="18" weight="duotone" /> 我的共好邀請碼</span>
        <span class="pill pill-gold">1 對 1 綁定</span>
      </div>

      <div class="code-box">
        <span class="code-value">{{ inviteCode || '------' }}</span>
        <div class="code-actions">
          <button type="button" class="btn btn-ghost sm-btn" @click="copyCode">
            <PhCopy :size="16" weight="bold" />
            <span>複製</span>
          </button>
          <button type="button" class="btn btn-primary sm-btn" @click="handleShare">
            <PhPaperPlaneTilt :size="16" weight="fill" />
            <span>LINE 邀請</span>
          </button>
        </div>
      </div>

      <form class="bind-form" @submit.prevent="handleBind">
        <input
          v-model="inputCode"
          type="text"
          maxlength="6"
          placeholder="輸入好友的 6 碼邀請碼"
          class="code-input"
          autocomplete="off"
        />
        <button type="submit" class="btn btn-emerald" :disabled="binding || inputCode.trim().length !== 6">
          {{ binding ? '綁定中…' : '新增夥伴' }}
        </button>
      </form>
    </section>

    <!-- 共好夥伴今日動態 -->
    <section class="glass-card">
      <div class="section-title">
        <span><PhHeartStraight :size="18" weight="duotone" /> 今日共好動態（{{ friends.length }} 位夥伴）</span>
        <span class="pill pill-do">{{ checkedCount }} 位已點亮</span>
      </div>

      <div v-if="loading && friends.length === 0" class="empty-box">正在讀取好友燈號…</div>
      <div v-else-if="friends.length === 0" class="empty-box">
        尚未綁定共好夥伴，把上方邀請碼分享給摯友一起累積善念吧！
      </div>

      <div v-else class="friend-list">
        <article v-for="friend in friends" :key="friend.friend_id" class="friend-item">
          <div class="friend-left">
            <div class="avatar" :class="{ lit: friend.checked_in_today }">
              <img v-if="friend.picture_url" :src="friend.picture_url" :alt="friend.display_name" />
              <span v-else>{{ (friend.display_name || '夥').slice(0, 1) }}</span>
            </div>
            <div class="friend-meta">
              <div class="name-row">
                <strong>{{ friend.display_name }}</strong>
                <span class="streak-mini"><PhFlame :size="12" weight="duotone" /> {{ friend.streak_days }}天</span>
              </div>
              <div class="status-row">
                <span
                  v-if="friend.checked_in_today"
                  class="pill"
                  :class="badgeClass(friend.today_good_type)"
                >
                  <component :is="badgeIcon(friend.today_good_type)" :size="13" weight="duotone" /> {{ friend.today_good_type }}
                </span>
                <span v-else class="status-wait"><PhHourglass :size="12" weight="duotone" /> 今日集氣中</span>
              </div>
            </div>
          </div>

          <div class="friend-actions">
            <!-- 已打卡：一鍵給人歡喜 -->
            <button
              v-if="friend.checked_in_today"
              type="button"
              class="btn sm-btn"
              :class="friend.cheered_today ? 'btn-soft' : 'btn-primary'"
              :disabled="friend.cheered_today || busyId === friend.friend_id"
              @click="handleAction(friend, 'cheer')"
            >
              <PhHeart :size="15" :weight="friend.cheered_today ? 'fill' : 'bold'" />
              <span>{{ friend.cheered_today ? '已送歡喜' : '給人歡喜' }}</span>
            </button>

            <!-- 未打卡：20:00 後輕輕拍拍（虛擬體驗夥伴全天開放測試） -->
            <button
              v-else
              type="button"
              class="btn sm-btn"
              :class="friend.nudged_today ? 'btn-soft' : 'btn-ghost'"
              :disabled="friend.nudged_today || !canNudgeFriend(friend) || busyId === friend.friend_id"
              :title="canNudgeFriend(friend) ? '輕輕提醒夥伴打卡' : '每日晚間 20:00 後開放輕輕拍拍'"
              @click="handleAction(friend, 'nudge')"
            >
              <PhBellRinging :size="15" weight="bold" />
              <span>{{ friend.nudged_today ? '已拍拍' : canNudgeFriend(friend) ? '輕輕拍拍' : '20:00開放' }}</span>
            </button>

            <button
              type="button"
              class="unbind-btn"
              :aria-label="`解除 ${friend.display_name} 綁定`"
              @click="confirmUnbind = friend"
            >
              <PhX :size="14" weight="bold" />
            </button>
          </div>
        </article>
      </div>
    </section>

    <!-- 二次確認解除綁定 Modal -->
    <div v-if="confirmUnbind" class="modal-backdrop" @click.self="confirmUnbind = null">
      <div class="modal-sheet">
        <h3 class="confirm-title">確定要解除與「{{ confirmUnbind.display_name }}」的綁定嗎？</h3>
        <p class="confirm-desc">解除後將不再於雙方列表顯示彼此的打卡燈號，隨時可再透過邀請碼重新綁定。</p>
        <div class="confirm-btns">
          <button type="button" class="btn btn-ghost" @click="confirmUnbind = null">取消</button>
          <button type="button" class="btn btn-danger" @click="executeUnbind">確定解除</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import {
  PhBellRinging,
  PhCopy,
  PhFlame,
  PhFlower,
  PhHeart,
  PhHeartStraight,
  PhHourglass,
  PhKey,
  PhLeaf,
  PhPaperPlaneTilt,
  PhShieldCheck,
  PhSun,
  PhX
} from '@phosphor-icons/vue';
import { useApi } from '../composables/useApi.js';
import { useLiff } from '../composables/useLiff.js';

const emit = defineEmits(['notify']);

const { fetchFriends, bindFriend, unbindFriend, sendCheerOrNudge } = useApi();
const { shareInvite } = useLiff();

const inviteCode = ref('');
const friends = ref([]);
const canNudgeNow = ref(false);
const loading = ref(true);
const inputCode = ref('');
const binding = ref(false);
const busyId = ref('');
const confirmUnbind = ref(null);

const checkedCount = computed(() => friends.value.filter((f) => f.checked_in_today).length);

function canNudgeFriend(friend) {
  if (!friend) return false;
  if (String(friend.friend_id || '').startsWith('U_DEMO_') || String(friend.friend_id || '').startsWith('DEMO_')) {
    return true;
  }
  return canNudgeNow.value;
}

function badgeIcon(goodType) {
  if (goodType === '做好事') return PhSun;
  if (goodType === '說好話') return PhFlower;
  if (goodType === '日常紀錄') return PhLeaf;
  return PhHeart;
}

function badgeClass(goodType) {
  if (goodType === '做好事') return 'pill-do';
  if (goodType === '說好話') return 'pill-speak';
  if (goodType === '日常紀錄') return 'pill-gold';
  return 'pill-think';
}

async function loadFriends() {
  loading.value = true;
  try {
    const res = await fetchFriends();
    inviteCode.value = res.invite_code || '';
    canNudgeNow.value = Boolean(res.can_nudge_now);
    friends.value = res.friends || [];
  } catch (err) {
    emit('notify', err.message || '讀取好友列表失敗');
  } finally {
    loading.value = false;
  }
}

async function copyCode() {
  if (!inviteCode.value) return;
  try {
    await navigator.clipboard.writeText(inviteCode.value);
    emit('notify', `已複製邀請碼 ${inviteCode.value}`);
  } catch {
    emit('notify', `你的邀請碼：${inviteCode.value}`);
  }
}

async function handleShare() {
  if (!inviteCode.value) return;
  try {
    const result = await shareInvite(inviteCode.value);
    if (result.method === 'line') {
      emit('notify', '已傳送共好邀請卡給 LINE 好友');
    } else if (result.method === 'line_url' || result.method === 'native_share') {
      emit('notify', '已開啟 LINE 好友轉傳選單（同時複製邀請連結）');
    } else if (result.method === 'clipboard') {
      emit('notify', '已複製邀請連結，可直接貼給 LINE 好友');
    }
  } catch {
    emit('notify', '已取消分享');
  }
}

async function handleBind() {
  const clean = inputCode.value.trim().toUpperCase();
  if (clean.length !== 6) return;
  binding.value = true;
  try {
    const res = await bindFriend(clean);
    inputCode.value = '';
    emit('notify', res.message || '綁定成功！');
    await loadFriends();
  } catch (err) {
    emit('notify', err.message || '綁定失敗');
  } finally {
    binding.value = false;
  }
}

async function handleAction(friend, actionType) {
  busyId.value = friend.friend_id;
  // Optimistic UI 立即回饋，失敗時回滾
  const prevCheer = friend.cheered_today;
  const prevNudge = friend.nudged_today;
  if (actionType === 'cheer') friend.cheered_today = true;
  if (actionType === 'nudge') friend.nudged_today = true;

  try {
    const res = await sendCheerOrNudge(friend.friend_id, actionType);
    emit('notify', res.message || '已傳遞溫暖通知！');
  } catch (err) {
    if (!err?.data?.alreadySent) {
      friend.cheered_today = prevCheer;
      friend.nudged_today = prevNudge;
    }
    emit('notify', err.message || '送出失敗');
  } finally {
    busyId.value = '';
  }
}

async function executeUnbind() {
  if (!confirmUnbind.value) return;
  const target = confirmUnbind.value;
  confirmUnbind.value = null;
  try {
    await unbindFriend(target.friend_id);
    friends.value = friends.value.filter((f) => f.friend_id !== target.friend_id);
    emit('notify', `已解除與【${target.display_name}】的綁定`);
  } catch (err) {
    emit('notify', err.message || '解除綁定失敗');
  }
}

onMounted(async () => {
  await loadFriends();
  // 檢查是否從好友的一鍵邀請連結點進來（?invite=XXXXXX 或 sessionStorage 暫存）
  const params = new URLSearchParams(window.location.search);
  const urlInvite = (params.get('invite') || sessionStorage.getItem('pending_invite_code') || '')
    .trim()
    .toUpperCase();
  sessionStorage.removeItem('pending_invite_code');

  if (/^[A-Z0-9]{6}$/.test(urlInvite)) {
    // 清除網址列上的 invite 參數避免重新整理重複觸發
    const cleanUrl = window.location.pathname;
    window.history.replaceState({}, '', cleanUrl);

    if (urlInvite !== inviteCode.value) {
      inputCode.value = urlInvite;
      await handleBind();
    }
  }
});
</script>

<style scoped>
.stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.privacy-card {
  background: linear-gradient(135deg, rgba(237, 242, 231, 0.94) 0%, rgba(250, 245, 236, 0.9) 100%);
  border-color: rgba(122, 148, 113, 0.35);
}

.privacy-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.privacy-head h2 {
  margin: 0;
  font-size: 16px;
  color: #3F5137;
}

.privacy-card p {
  margin: 0;
  font-size: 13px;
  color: #4F6B47;
}

.code-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 14px;
  background: var(--gold-50);
  border: 1px dashed var(--gold-400);
  margin-bottom: 12px;
}

.code-value {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 20px;
  font-weight: 900;
  letter-spacing: 0.14em;
  color: var(--gold-900);
}

.code-actions {
  display: flex;
  gap: 6px;
}

.sm-btn {
  padding: 8px 11px;
  font-size: 12px;
  border-radius: 12px;
}

.bind-form {
  display: flex;
  gap: 8px;
}

.code-input {
  flex: 1;
  min-width: 0;
  padding: 11px 12px;
  border-radius: 12px;
  border: 1px solid var(--border-soft);
  background: #FDFBF7;
  color: var(--text-main);
  font-size: 14px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.empty-box {
  text-align: center;
  padding: 20px 10px;
  font-size: 13px;
  color: var(--text-sub);
}

.friend-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.friend-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px;
  border-radius: 16px;
  background: rgba(253, 250, 243, 0.88);
  border: 1px solid rgba(188, 143, 90, 0.24);
}

.friend-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.avatar {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  flex-shrink: 0;
  background: #EFE7D8;
  color: var(--text-sub);
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border: 2px solid #DFD3BE;
}

.avatar.lit {
  border-color: #7A9471;
  background: var(--gold-100);
  color: var(--gold-800);
}

.avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.friend-meta {
  min-width: 0;
}

.name-row {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
}

.streak-mini {
  font-size: 11px;
  font-weight: 700;
  color: var(--gold-600);
}

.status-row {
  margin-top: 4px;
}

.status-wait {
  font-size: 12px;
  color: var(--text-muted);
  font-weight: 600;
}

.friend-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.unbind-btn {
  width: 28px;
  height: 28px;
  border-radius: 999px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.confirm-title {
  margin: 0 0 8px;
  font-size: 16px;
  color: var(--text-main);
}

.confirm-desc {
  margin: 0 0 16px;
  font-size: 13px;
  color: var(--text-sub);
}

.confirm-btns {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.btn-danger {
  background: #ef4444;
  color: #ffffff;
}
</style>
