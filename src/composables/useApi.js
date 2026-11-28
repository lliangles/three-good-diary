import { formatReminderWindow } from '../../shared/reminder.js';
import { useLiff } from './useLiff.js';

function getTaipeiDateStr(daysDelta = 0) {
  const shifted = new Date(Date.now() + 8 * 60 * 60 * 1000);
  shifted.setUTCDate(shifted.getUTCDate() + daysDelta);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

let demoReminderCache = { reminder_enabled: true, reminder_hour: 20 };

function buildDemoMePayload(monthParam) {
  const today = getTaipeiDateStr(0);
  const month = monthParam || today.slice(0, 7);

  const sampleDiaries = [
    {
      id: 'demo-1',
      entry_date: getTaipeiDateStr(-6),
      content: '主動幫組員把期末簡報的圖表排版整理好，看到大家鬆一口氣覺得很有成就感。',
      ai_reply: '願意多走一步為團隊分擔壓力，這份貼心的行動讓身邊的夥伴都感到安心！',
      good_type: '做好事',
      four_gives: '給人方便',
      mood_score: 5,
      matched_quote: {
        id: 'Q02',
        text: '做好事，舉手之勞功德妙，服務奉獻，就像滿月高空照。',
        source: '星雲大師《佛光菜根譚》'
      }
    },
    {
      id: 'demo-2',
      entry_date: getTaipeiDateStr(-5),
      content: '看見朋友準備面試很緊張，傳了一段鼓勵的話給他，他回覆說心情穩定多了。',
      ai_reply: '一句真誠的肯定就像冬日裡的暖陽，你用善語給了朋友最需要的信心！',
      good_type: '說好話',
      four_gives: '給人信心',
      mood_score: 5,
      matched_quote: {
        id: 'Q14',
        text: '說好話，慈悲愛語如冬陽，鼓勵讚美，就像百花處處香。',
        source: '星雲大師《佛光菜根譚》'
      }
    },
    {
      id: 'demo-3',
      entry_date: getTaipeiDateStr(-4),
      content: '今天趕作業很累，但還是謝謝室友順手幫我帶了一碗熱湯回來。',
      ai_reply: '在忙碌疲憊時仍能感受並珍惜他人的心意，這份感恩會成為心靈最溫柔的力量。',
      good_type: '存好心',
      four_gives: '給人歡喜',
      mood_score: 4,
      matched_quote: {
        id: 'Q18',
        text: '吃飯時心懷感恩，心情歡喜愉快；人家給我們幫忙，我們回饋道謝，彼此心意交流，人際關係一定和諧美好。',
        source: '星雲大師《佛光菜根譚》'
      }
    },
    {
      id: 'demo-4',
      entry_date: getTaipeiDateStr(-3),
      content: '買飲料時全程自備環保杯，並對辛苦的店員微笑說聲謝謝。',
      ai_reply: '愛護地球同時傳遞微笑，小小的日常舉動就圓滿了惜物與結善緣！',
      good_type: '做好事',
      four_gives: '給人方便',
      mood_score: 5,
      matched_quote: {
        id: 'Q11',
        text: '愛護同體共生的萬物，就要「惜物」；愛護得來不易的福報，就要「惜福」。',
        source: '星雲大師《佛光菜根譚》'
      }
    },
    {
      id: 'demo-5',
      entry_date: getTaipeiDateStr(-2),
      content: '遇到難解的程式錯誤沒有焦躁放棄，靜下心一步步除錯終於跑通了！',
      ai_reply: '能把浮躁轉為清明與耐心，這份自我安定的力量會帶你跨越更多挑戰。',
      good_type: '存好心',
      four_gives: '給人希望',
      mood_score: 4,
      matched_quote: {
        id: 'Q37',
        text: '修定，能使浮躁的情緒，化為平靜清明的理智。',
        source: '星雲大師《佛光菜根譚》'
      }
    },
    {
      id: 'demo-6',
      entry_date: getTaipeiDateStr(-1),
      content: '開會意見不同時先耐心聽完對方想法，稱讚對方的切入點，討論變得很順利。',
      ai_reply: '先理解與尊重，再溫柔表達，你的包容讓團隊自然凝聚出好氣氛！',
      good_type: '說好話',
      four_gives: '給人歡喜',
      mood_score: 5,
      matched_quote: {
        id: 'Q25',
        text: '包容是和平的基礎，也是快樂的源泉。',
        source: '星雲大師《佛光菜根譚》'
      }
    },
    {
      id: 'demo-7',
      entry_date: today,
      content: '今天順利完成階段任務，感謝一路上願意互相幫忙的夥伴們！',
      ai_reply: '連續 7 天用善念澆灌生活，你的感恩蓮花已含苞待放，願這份溫暖持續陪伴你！',
      good_type: '存好心',
      four_gives: '給人希望',
      mood_score: 5,
      matched_quote: {
        id: 'Q28',
        text: '人生最大的擁有是感恩，感恩是人格的提升。',
        source: '星雲大師《佛光菜根譚》'
      }
    }
  ];

  const monthDiaries = sampleDiaries.filter((d) => d.entry_date.startsWith(month));

  return {
    today,
    month,
    user: {
      line_user_id: 'DEMO_USER',
      display_name: '共好旅人',
      picture_url: '',
      invite_code: 'SAN7G8',
      streak_days: 7,
      last_checkin_date: today,
      checked_in_today: true,
      ...demoReminderCache,
      lotus: {
        stage: 3,
        name: '含苞待放',
        subtitle: '善念扎根，靜待綻放光芒',
        nextTarget: 14,
        progress: 50
      }
    },
    stats: {
      total: 7,
      goodCounts: { 做好事: 2, 說好話: 2, 存好心: 3 },
      fourGivesCounts: { 給人信心: 1, 給人歡喜: 2, 給人希望: 2, 給人方便: 2 },
      avgMood: 4.7
    },
    diaries: monthDiaries,
    weeklySummary: {
      startDate: getTaipeiDateStr(-6),
      endDate: today,
      count: 7,
      entries: [...sampleDiaries].reverse()
    }
  };
}

let demoFriendsCache = [
  {
    friend_id: 'demo-f1',
    display_name: '晨光夥伴',
    picture_url: '',
    streak_days: 9,
    checked_in_today: true,
    today_good_type: '做好事',
    today_four_gives: '給人方便',
    cheered_today: false,
    nudged_today: false
  },
  {
    friend_id: 'demo-f2',
    display_name: '暖陽夥伴',
    picture_url: '',
    streak_days: 5,
    checked_in_today: true,
    today_good_type: '說好話',
    today_four_gives: '給人歡喜',
    cheered_today: true,
    nudged_today: false
  },
  {
    friend_id: 'demo-f3',
    display_name: '靜心夥伴',
    picture_url: '',
    streak_days: 3,
    checked_in_today: false,
    today_good_type: null,
    today_four_gives: null,
    cheered_today: false,
    nudged_today: false
  }
];

export function useApi() {
  const { state: liffState } = useLiff();

  async function request(path, options = {}) {
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    };
    if (liffState.idToken) {
      headers.Authorization = `Bearer ${liffState.idToken}`;
    }

    const res = await fetch(path, {
      ...options,
      headers
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const error = new Error(data.error || `請求失敗 (${res.status})`);
      error.status = res.status;
      error.data = data;
      throw error;
    }
    return data;
  }

  async function fetchMe(month) {
    if (liffState.demoMode) {
      return buildDemoMePayload(month);
    }
    const query = month ? `?month=${encodeURIComponent(month)}` : '';
    return request(`/api/liff/me${query}`);
  }

  async function updateReminder(settings) {
    if (liffState.demoMode) {
      demoReminderCache = { ...demoReminderCache, ...settings };
      return {
        ok: true,
        ...demoReminderCache,
        message: demoReminderCache.reminder_enabled
          ? `設定好了，提醒時段是每天 ${formatReminderWindow(demoReminderCache.reminder_hour)}`
          : '已關閉每日提醒'
      };
    }
    return request('/api/liff/settings', {
      method: 'PATCH',
      body: JSON.stringify(settings)
    });
  }

  async function fetchFriends() {
    if (liffState.demoMode) {
      return {
        today: getTaipeiDateStr(0),
        invite_code: 'SAN7G8',
        can_nudge_now: true,
        friends: demoFriendsCache.map((f) => ({ ...f }))
      };
    }
    return request('/api/liff/friends');
  }

  async function bindFriend(inviteCode) {
    if (liffState.demoMode) {
      const clean = inviteCode.trim().toUpperCase();
      if (!/^[A-Z0-9]{6}$/.test(clean)) {
        throw new Error('請輸入正確的 6 碼英數邀請碼');
      }
      const newFriend = {
        friend_id: `demo-${Date.now()}`,
        display_name: `新共好夥伴 (${clean})`,
        picture_url: '',
        streak_days: 1,
        checked_in_today: true,
        today_good_type: '存好心',
        today_four_gives: '給人希望',
        cheered_today: false,
        nudged_today: false
      };
      demoFriendsCache = [newFriend, ...demoFriendsCache];
      return { ok: true, message: `已成功與【${newFriend.display_name}】成為共好夥伴！` };
    }
    return request('/api/liff/friends', {
      method: 'POST',
      body: JSON.stringify({ invite_code: inviteCode })
    });
  }

  async function unbindFriend(friendId) {
    if (liffState.demoMode) {
      demoFriendsCache = demoFriendsCache.filter((f) => f.friend_id !== friendId);
      return { ok: true, message: '已解除共好夥伴綁定' };
    }
    return request(`/api/liff/friends?friend_id=${encodeURIComponent(friendId)}`, {
      method: 'DELETE'
    });
  }

  async function sendCheerOrNudge(receiverId, actionType) {
    if (liffState.demoMode) {
      demoFriendsCache = demoFriendsCache.map((f) => {
        if (f.friend_id !== receiverId) return f;
        return {
          ...f,
          cheered_today: actionType === 'cheer' ? true : f.cheered_today,
          nudged_today: actionType === 'nudge' ? true : f.nudged_today
        };
      });
      return {
        ok: true,
        message: actionType === 'cheer' ? '已送出「給人歡喜」暖心通知' : '已輕輕拍拍提醒夥伴'
      };
    }
    return request('/api/liff/cheer', {
      method: 'POST',
      body: JSON.stringify({ receiver_id: receiverId, action_type: actionType })
    });
  }

  return {
    fetchMe,
    updateReminder,
    fetchFriends,
    bindFriend,
    unbindFriend,
    sendCheerOrNudge
  };
}
