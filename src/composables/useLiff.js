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
      ? `https://liff.line.me/${import.meta.env.VITE_LIFF_ID}/friends?invite=${encodeURIComponent(inviteCode)}`
      : `${window.location.origin}/friends?invite=${encodeURIComponent(inviteCode)}`;
    const senderName = state.profile?.displayName || '共好夥伴';
    const text = `我正在使用「三好感恩共好日記」每天記錄生活小確幸。\n\n邀請你一起成為我的共好夥伴（彼此只看三好徽章燈號、不公開私密日記）\n我的 6 碼邀請碼：${inviteCode}\n點此連結一鍵自動綁定：${liffUrl}${normalizedOa ? `\n官方帳號：${normalizedOa}` : ''}`;

    if (!state.demoMode && liff.isApiAvailable('shareTargetPicker')) {
      const flexInvite = {
        type: 'flex',
        altText: `${senderName} 邀請你成為「三好感恩共好日記」共好夥伴（邀請碼：${inviteCode}）`,
        contents: {
          type: 'bubble',
          size: 'kilo',
          body: {
            type: 'box',
            layout: 'vertical',
            backgroundColor: '#FAF5EC',
            paddingAll: '20px',
            spacing: 'sm',
            contents: [
              {
                type: 'text',
                text: '三好感恩共好日記・共好邀請',
                color: '#9B6B3F',
                weight: 'bold',
                size: 'xxs'
              },
              {
                type: 'text',
                text: `來自〔${senderName}〕的共好邀請`,
                color: '#4A3A2E',
                weight: 'bold',
                size: 'md',
                margin: 'xs'
              },
              {
                type: 'separator',
                color: '#E8D4B0',
                margin: 'md'
              },
              {
                type: 'text',
                text: '私訊安心寫日記，夥伴間僅看三好徽章燈號。邀請你一起每天記錄一件生活小確幸，互相給人歡喜。',
                size: 'xs',
                color: '#4A4238',
                wrap: true,
                lineSpacing: '4px',
                margin: 'md'
              },
              {
                type: 'box',
                layout: 'vertical',
                backgroundColor: '#FDFBF7',
                cornerRadius: '10px',
                paddingAll: '12px',
                borderColor: '#D4B896',
                borderWidth: '1px',
                margin: 'md',
                contents: [
                  {
                    type: 'text',
                    text: '專屬共好邀請碼',
                    size: 'xxs',
                    color: '#7A5533',
                    align: 'center'
                  },
                  {
                    type: 'text',
                    text: inviteCode,
                    size: 'lg',
                    weight: 'bold',
                    color: '#9B6B3F',
                    align: 'center',
                    margin: 'xs'
                  }
                ]
              }
            ]
          },
          footer: {
            type: 'box',
            layout: 'vertical',
            paddingAll: '14px',
            backgroundColor: '#FAF5EC',
            contents: [
              {
                type: 'button',
                style: 'primary',
                color: '#4F6B47',
                height: 'sm',
                action: {
                  type: 'uri',
                  label: '點此一鍵綁定為共好夥伴',
                  uri: liffUrl
                }
              }
            ]
          }
        }
      };

      try {
        const res = await liff.shareTargetPicker([flexInvite]);
        if (res) {
          return { method: 'line' };
        }
        return { method: 'cancelled' };
      } catch (err) {
        console.warn('shareTargetPicker error, falling back to LINE URL scheme:', err);
      }
    }

    // 保底機制：若 shareTargetPicker 未啟用或在外部瀏覽器，直接透過 LINE URL Scheme 喚起選好友視窗
    const lineShareUrl = `https://line.me/R/msg/text/?${encodeURIComponent(text)}`;
    if (!state.demoMode && liff.isInClient()) {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(text).catch(() => {});
      }
      liff.openWindow({ url: lineShareUrl, external: false });
      return { method: 'line_url' };
    }

    if (navigator.share) {
      try {
        await navigator.share({ title: '三好感恩共好日記・共好邀請', text });
        return { method: 'native_share' };
      } catch {
        // 使用者取消或環境不支援則退回複製＋開啟 LINE 分享網址
      }
    }

    if (navigator.clipboard) {
      await navigator.clipboard.writeText(text).catch(() => {});
    }
    window.open(lineShareUrl, '_blank', 'noopener');
    return { method: 'line_url' };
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
