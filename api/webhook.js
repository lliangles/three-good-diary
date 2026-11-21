import { analyzeDiaryEntry } from './_lib/gemini.js';
import {
  buildDailyPromptMessage,
  buildDiaryReplyFlex,
  buildGroupProgressFlex,
  getGroupMemberProfile,
  getLiffUrl,
  getMessageAudioBase64,
  getOaAddFriendUrl,
  getUserProfile,
  replyMessage,
  verifyLineSignature
} from './_lib/line.js';
import { ensureUser, getSupabase } from './_lib/supabase.js';
import { calculateNextStreak, getTaipeiDateOffset, getTaipeiToday } from './_lib/time.js';

// 關閉自動 JSON 解析，保留原始位元組以供 LINE HMAC-SHA256 簽章驗證
export const config = {
  api: {
    bodyParser: false
  }
};

async function readRawBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks);
}

async function queryGroupProgress(groupId, todayStr) {
  const supabase = getSupabase();
  const { data: memberships, error: memErr } = await supabase
    .from('group_members')
    .select('line_user_id, users ( display_name )')
    .eq('group_id', groupId);

  if (memErr) throw memErr;
  const userIds = (memberships || []).map((m) => m.line_user_id);

  let todayMap = new Map();
  if (userIds.length > 0) {
    // 嚴格隱私過濾：群組進度僅讀取三好分類標籤，絕不查詢日記原文
    const { data: todayDiaries, error: dErr } = await supabase
      .from('diaries')
      .select('line_user_id, good_type, created_at')
      .in('line_user_id', userIds)
      .eq('entry_date', todayStr)
      .order('created_at', { ascending: false });

    if (dErr) throw dErr;
    for (const d of todayDiaries || []) {
      if (!todayMap.has(d.line_user_id)) {
        todayMap.set(d.line_user_id, d.good_type);
      }
    }
  }

  const members = (memberships || []).map((m) => {
    const goodType = todayMap.get(m.line_user_id) || null;
    return {
      line_user_id: m.line_user_id,
      display_name: m.users?.display_name || '共好夥伴',
      checked: Boolean(goodType),
      good_type: goodType
    };
  });

  members.sort((a, b) => Number(b.checked) - Number(a.checked));
  const checkedCount = members.filter((m) => m.checked).length;
  return { members, checkedCount, totalCount: members.length };
}

async function seedJudgeDemoData(lineUserId, profile) {
  const supabase = getSupabase();
  const user = await ensureUser(lineUserId, profile);
  const yesterdayStr = getTaipeiDateOffset(-1);

  const demoEntries = [
    {
      offset: -6,
      content: '今天主動幫同組夥伴整理簡報排版，大家順利準時交件，覺得很踏實。',
      ai_reply: '願意主動多走一步分擔團隊的壓力，這份溫暖的行動力讓身邊的人都安心許多！',
      good_type: '做好事',
      four_gives: '給人方便',
      mood_score: 5,
      matched_quote_id: 'Q02'
    },
    {
      offset: -5,
      content: '跟最近壓力很大的朋友聊了半小時，真心誇獎他這學期進步好多，他笑得好開心。',
      ai_reply: '一句真誠的肯定就像冬天的太陽，你用溫柔的話語給了朋友滿滿的力量！',
      good_type: '說好話',
      four_gives: '給人信心',
      mood_score: 5,
      matched_quote_id: 'Q14'
    },
    {
      offset: -4,
      content: '雖然報告改了三次有點疲累，但還是很感謝組員陪我一起討論到最後。',
      ai_reply: '在疲累的時候依然能看見他人的陪伴與付出，這份感恩的心境非常珍貴。',
      good_type: '存好心',
      four_gives: '給人希望',
      mood_score: 4,
      matched_quote_id: 'Q33'
    },
    {
      offset: -3,
      content: '買午餐時自備環保杯與餐盒，還跟辛苦的阿姨說了一聲謝謝您辛苦了！',
      ai_reply: '小小的環保行動加上親切的道謝，同時守護了地球也點亮了對方的一天。',
      good_type: '做好事',
      four_gives: '給人歡喜',
      mood_score: 5,
      matched_quote_id: 'Q11'
    },
    {
      offset: -2,
      content: '在圖書館撿到別人遺落的學生證，立刻送到服務台，希望失主別太著急。',
      ai_reply: '舉手之勞就能化解別人的焦急，這份替人著想的心意讓世界變得更溫柔！',
      good_type: '做好事',
      four_gives: '給人方便',
      mood_score: 4,
      matched_quote_id: 'Q08'
    },
    {
      offset: -1,
      content: '下課遇到下大雨，陌生同學借我共撐一把傘走到車站，決定以後也要這樣幫助別人。',
      ai_reply: '被善意接住的感動，因為你的珍惜而延續下去，這就是最美的善念循環。',
      good_type: '存好心',
      four_gives: '給人歡喜',
      mood_score: 5,
      matched_quote_id: 'Q28'
    }
  ];

  // 清除過去 6 天既有的重複紀錄，確保評審可反覆重測第 7 天解鎖流程
  const startDate = getTaipeiDateOffset(-6);
  const todayStr = getTaipeiToday();
  await supabase
    .from('diaries')
    .delete()
    .eq('line_user_id', lineUserId)
    .gte('entry_date', startDate)
    .lte('entry_date', todayStr);

  const rows = demoEntries.map((item) => ({
    line_user_id: lineUserId,
    entry_date: getTaipeiDateOffset(item.offset),
    content: item.content,
    ai_reply: item.ai_reply,
    good_type: item.good_type,
    four_gives: item.four_gives,
    mood_score: item.mood_score,
    matched_quote_id: item.matched_quote_id
  }));

  const { error: insertErr } = await supabase.from('diaries').insert(rows);
  if (insertErr) throw insertErr;

  await supabase
    .from('users')
    .update({
      streak_days: 6,
      last_checkin_date: yesterdayStr,
      updated_at: new Date().toISOString()
    })
    .eq('line_user_id', lineUserId);

  return user;
}

async function handleGroupEvent(event) {
  const { replyToken, source } = event;
  const groupId = source.groupId;
  const userId = source.userId;
  const todayStr = getTaipeiToday();

  if (event.type === 'join') {
    await replyMessage(replyToken, {
      type: 'text',
      text: `🌱 大家好！我是「三好感恩共好日記」小幫手！\n\n為了保護隱私，大家只要在【私訊】跟我寫日記，群組裡只會顯示「三好徽章」與「達成率」，絕不公開私密原文。\n\n👉 步驟 1：先加我為好友\n${getOaAddFriendUrl()}\n👉 步驟 2：在群組輸入「加入共好」完成登記\n👉 步驟 3：隨時輸入「今日進度」查看本群組善念進度卡！`
    });
    return;
  }

  if (event.type !== 'message' || event.message?.type !== 'text') return;
  const text = (event.message.text || '').trim();

  if (text === '加入共好' || text === '/加入共好') {
    if (!userId) return;
    const memberProfile = await getGroupMemberProfile(groupId, userId);
    if (!memberProfile) {
      await replyMessage(replyToken, {
        type: 'text',
        text: `👋 系統目前還讀取不到您的名稱喔！\n請先點擊下方連結將官方帳號加為好友，再回群組輸入一次「加入共好」即可參加：\n${getOaAddFriendUrl()}`
      });
      return;
    }

    await ensureUser(userId, {
      displayName: memberProfile.displayName,
      pictureUrl: memberProfile.pictureUrl
    });

    const supabase = getSupabase();
    await supabase
      .from('group_members')
      .upsert(
        { group_id: groupId, line_user_id: userId },
        { onConflict: 'group_id,line_user_id' }
      );

    const progress = await queryGroupProgress(groupId, todayStr);
    await replyMessage(replyToken, [
      {
        type: 'text',
        text: `🎉 歡迎【${memberProfile.displayName}】加入本群組共好圈！私訊完成今日感恩打卡後，這裡的進度條就會一起點亮喔！`
      },
      buildGroupProgressFlex(progress)
    ]);
    return;
  }

  if (['今日進度', '共好進度', '共好排行', '/進度'].includes(text)) {
    const progress = await queryGroupProgress(groupId, todayStr);
    await replyMessage(replyToken, buildGroupProgressFlex(progress));
  }
}

async function handleUserEvent(event) {
  const { replyToken, source } = event;
  const userId = source.userId;
  if (!userId) return;

  const lineProfile = (await getUserProfile(userId)) || {};
  const profile = {
    displayName: lineProfile.displayName || '共好夥伴',
    pictureUrl: lineProfile.pictureUrl || ''
  };

  if (event.type === 'follow') {
    await ensureUser(userId, profile);
    await replyMessage(replyToken, [
      {
        type: 'text',
        text: '🌸 歡迎來到「三好感恩共好日記」！\n\n這是一個專屬於你的私密善念空間——你可以隨時用文字、快捷按鈕或語音記錄生活裡的小確幸，AI 會為你暖心回應、自動歸類「做好事・說好話・存好心」，並配對契合心境的《佛光菜根譚》法語。\n\n💡 輸入「/demo」可一鍵載入 6 天體驗資料，立刻測試第 7 天里程碑解鎖！'
      },
      buildDailyPromptMessage()
    ]);
    return;
  }

  if (event.type !== 'message') return;
  const msgType = event.message?.type;

  // 處理文字指令或文字日記
  if (msgType === 'text') {
    const text = (event.message.text || '').trim();
    if (!text) return;

    if (['/demo', '體驗模式', '評審體驗'].includes(text.toLowerCase()) || text === '體驗模式' || text === '評審體驗') {
      await seedJudgeDemoData(userId, profile);
      const promptMsg = buildDailyPromptMessage();
      await replyMessage(replyToken, [
        {
          type: 'text',
          text: '🧪 已為您載入過去 6 天的模擬三好打卡資料（目前連續 6 天）！\n\n現在只要點擊下方任一快捷按鈕或直接輸入一句今天的感恩，就能立刻體驗：\n1️⃣ 第 7 天打卡「含苞待放」里程碑法語卡解鎖\n2️⃣ 打開 LIFF 檢視完整三好月曆與屬性雷達圖'
        },
        promptMsg
      ]);
      return;
    }

    if (['我想寫今天的感恩日記', '寫今日感恩', '寫日記', '今日提問', '打卡'].includes(text)) {
      await ensureUser(userId, profile);
      await replyMessage(replyToken, buildDailyPromptMessage());
      return;
    }

    if (['/我的邀請碼', '我的邀請碼', '邀請碼'].includes(text)) {
      const user = await ensureUser(userId, profile);
      await replyMessage(replyToken, {
        type: 'text',
        text: `🔑 你的專屬共好邀請碼：${user.invite_code}\n\n把這組 6 碼邀請碼傳給摯友，或直接開啟「共好夥伴」頁面一鍵分享邀請：\n${getLiffUrl('/friends')}`
      });
      return;
    }

    if (text === '/關閉提醒' || text === '關閉提醒') {
      await ensureUser(userId, profile);
      await getSupabase()
        .from('users')
        .update({ reminder_enabled: false, updated_at: new Date().toISOString() })
        .eq('line_user_id', userId);
      await replyMessage(replyToken, {
        type: 'text',
        text: '🌙 已關閉每日晚間定時提醒。你依然可以隨時點下方選單來寫日記，想重新開啟時輸入「開啟提醒」即可！'
      });
      return;
    }

    if (text === '/開啟提醒' || text === '開啟提醒') {
      await ensureUser(userId, profile);
      await getSupabase()
        .from('users')
        .update({ reminder_enabled: true, updated_at: new Date().toISOString() })
        .eq('line_user_id', userId);
      await replyMessage(replyToken, {
        type: 'text',
        text: '☀️ 已為你開啟每日晚間 20:00 的暖心感恩提問提醒！'
      });
      return;
    }

    await processDiaryCheckin({ userId, profile, replyToken, text });
    return;
  }

  // 處理語音日記（直接送 Gemini 2.5 Flash 原生多模態分析）
  if (msgType === 'audio') {
    const audioBase64 = await getMessageAudioBase64(event.message.id);
    if (!audioBase64) {
      await replyMessage(replyToken, {
        type: 'text',
        text: '🎙️ 剛剛語音檔讀取稍微忙碌，請再試一次或改用文字傳給我喔！'
      });
      return;
    }
    await processDiaryCheckin({
      userId,
      profile,
      replyToken,
      audioBase64,
      audioMimeType: 'audio/m4a'
    });
  }
}

async function processDiaryCheckin({ userId, profile, replyToken, text = '', audioBase64 = '', audioMimeType = 'audio/m4a' }) {
  const supabase = getSupabase();
  const user = await ensureUser(userId, profile);
  const todayStr = getTaipeiToday();

  const analysis = await analyzeDiaryEntry({ text, audioBase64, audioMimeType });
  const isFirstCheckinToday = user.last_checkin_date !== todayStr;
  const nextStreak = calculateNextStreak(user.last_checkin_date, user.streak_days, todayStr);
  const isMilestone = isFirstCheckinToday && [3, 7, 14, 30].includes(nextStreak);

  const { error: insertErr } = await supabase.from('diaries').insert({
    line_user_id: userId,
    entry_date: todayStr,
    content: analysis.transcript || text || '語音感恩日記',
    ai_reply: analysis.reply,
    good_type: analysis.good_type,
    four_gives: analysis.four_gives,
    mood_score: analysis.mood_score,
    matched_quote_id: analysis.matched_quote_id
  });

  if (insertErr) throw insertErr;

  await supabase
    .from('users')
    .update({
      streak_days: nextStreak,
      last_checkin_date: todayStr,
      updated_at: new Date().toISOString()
    })
    .eq('line_user_id', userId);

  const flexCard = buildDiaryReplyFlex({
    analysis,
    streakDays: nextStreak,
    isMilestone
  });

  await replyMessage(replyToken, flexCard);
}

export default async function handler(req, res) {
  if (req.method === 'GET') {
    res.status(200).json({ ok: true, service: 'three-good-diary-webhook' });
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  try {
    const rawBody = await readRawBody(req);
    const signature = req.headers['x-line-signature'];

    if (!verifyLineSignature(rawBody, signature)) {
      res.status(401).json({ error: 'Invalid LINE signature' });
      return;
    }

    const body = JSON.parse(rawBody.toString('utf-8'));
    const events = body.events || [];

    for (const event of events) {
      if (event.source?.type === 'group') {
        await handleGroupEvent(event);
      } else if (event.source?.type === 'user') {
        await handleUserEvent(event);
      }
    }

    res.status(200).json({ ok: true });
  } catch (err) {
    console.error('Webhook handler error:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
}
