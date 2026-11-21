import liff from '@line/liff';
import { reactive } from 'vue';

const state = reactive({
  ready: false,
  demoMode: false,
  inClient: false,
  idToken: '',
  profile: {
    userId: 'DEMO_USER',
    displayName: '共好旅人',
    pictureUrl: ''
  },
  error: ''
});

let initPromise = null;

function shouldUseDemoMode() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('demo') === '1') return true;
  if (import.meta.env.VITE_DEMO_MODE === 'true') return true;
  const liffId = import.meta.env.VITE_LIFF_ID;
  if (!liffId || liffId === 'your_liff_id_here') return true;
  return false;
}

export function useLiff() {
  async function init() {
    if (initPromise) return initPromise;

    initPromise = (async () => {
      if (shouldUseDemoMode()) {
        state.demoMode = true;
        state.ready = true;
        return state;
      }

      try {
        await liff.init({ liffId: import.meta.env.VITE_LIFF_ID });
        state.inClient = liff.isInClient();

        if (!liff.isLoggedIn()) {
          liff.login();
          return state;
        }

        state.idToken = liff.getIDToken() || '';
        const profile = await liff.getProfile();
        state.profile = {
          userId: profile.userId,
          displayName: profile.displayName || '共好夥伴',
          pictureUrl: profile.pictureUrl || ''
        };
        state.ready = true;
      } catch (err) {
        console.error('LIFF init failed:', err);
        state.error = 'LIFF 初始化失敗，已切換為預覽體驗模式';
        state.demoMode = true;
        state.ready = true;
      }
      return state;
    })();

    return initPromise;
  }

  async function shareInvite(inviteCode) {
    const oaId = import.meta.env.VITE_LINE_OA_ID || '';
    const normalizedOa = oaId && !oaId.startsWith('@') ? `@${oaId}` : oaId;
    const liffUrl = import.meta.env.VITE_LIFF_ID
      ? `https://liff.line.me/${import.meta.env.VITE_LIFF_ID}/friends`
      : window.location.href;
    const text = `🌱 我正在使用「三好感恩共好日記」每天記錄生活小確幸！\n\n一起成為我的共好夥伴吧（彼此只看三好徽章燈號、不公開私密日記）💛\n🔑 我的 6 碼邀請碼：${inviteCode}\n👉 點這裡開啟並輸入邀請碼：${liffUrl}${normalizedOa ? `\n官方帳號：${normalizedOa}` : ''}`;

    if (!state.demoMode && liff.isApiAvailable('shareTargetPicker')) {
      await liff.shareTargetPicker([{ type: 'text', text }]);
      return { method: 'line' };
    }

    if (navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      return { method: 'clipboard' };
    }
    return { method: 'manual', text };
  }

  function openWriteDiaryInLine() {
    const oaId = import.meta.env.VITE_LINE_OA_ID || '';
    if (!oaId || oaId === '@your_oa_basic_id') {
      return false;
    }
    const normalizedOa = oaId.startsWith('@') ? oaId : `@${oaId}`;
    const url = `https://line.me/R/oaMessage/${encodeURIComponent(normalizedOa)}/?${encodeURIComponent('我想寫今天的感恩日記')}`;
    if (!state.demoMode && liff.isInClient()) {
      liff.openWindow({ url, external: false });
    } else {
      window.open(url, '_blank', 'noopener');
    }
    return true;
  }

  return {
    state,
    init,
    shareInvite,
    openWriteDiaryInLine
  };
}
