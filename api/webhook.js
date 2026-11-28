import { analyzeDiaryEntry, GUIDE_REPLY, meaningfulLength, triageMessage } from './_lib/gemini.js';
import {
  buildChatReply,
  buildDailyPromptMessage,
  buildDiaryReplyFlex,
  buildDraftAckMessage,
  buildDraftPreviewFlex,
  buildGoodTypePickerMessage,
  buildGroupProgressFlex,
  buildMoodQuickReply,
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

const FINISH_WORDS = new Set(['完成', '/完成', 'done', 'DONE', '整理', '結束']);
const CANCEL_WORDS = new Set(['取消', '/取消', 'cancel', '不要了', '重來']);
const CONFIRM_WORDS = new Set(['確認儲存', '確認', '/確認', '存入', '儲存']);
const REWRITE_WORDS = new Set(['修改重寫', '重寫', '修改', '/重寫']);
const START_DRAFT_WORDS = new Set([
  '寫日記', '寫今日感恩', '我想寫今天的感恩日記', '今日提問', '打卡'
]);
const MOOD_VALUES = new Set(['1', '2', '3', '4', '5']);
const MANUAL_TAG_MAP = {
  '選：做好事': '做好事', '選做好事': '做好事', '做好事': '做好事',
  '選：說好話': '說好話', '選說好話': '說好話', '說好話': '說好話',
  '選：存好心': '存好心', '選存好心': '存好心', '存好心': '存好心',
  '選：都沒有': '日常紀錄', '選都沒有': '日常紀錄', '都沒有': '日常紀錄',
  '日常紀錄': '日常紀錄', '日常': '日常紀錄', '無': '日常紀錄', '純紀錄': '日常紀錄'
};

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

  // 建立 2 位虛擬共好夥伴（1 位今日已打卡可測「給人歡喜」；1 位今日尚未打卡且固定邀請碼 DEMO88 可測「輸入邀請碼綁定」與「輕輕拍拍」）
  const demoFriendLitId = 'U_DEMO_PARTNER_LIT';
  const demoFriendWaitId = 'U_DEMO_PARTNER_WAIT';
  await supabase.from('users').upsert(
    [
      {
        line_user_id: demoFriendLitId,
        display_name: '晨光夥伴（體驗）',
        picture_url: '',
        invite_code: 'DEMO77',
        streak_days: 5,
        last_checkin_date: todayStr,
        reminder_enabled: false
      },
      {
        line_user_id: demoFriendWaitId,
        display_name: '暖陽夥伴（體驗）',
        picture_url: '',
        invite_code: 'DEMO88',
        streak_days: 3,
        last_checkin_date: yesterdayStr,
        reminder_enabled: false
      }
    ],
    { onConflict: 'line_user_id' }
  );

  await supabase.from('diaries').upsert(
    {
      line_user_id: demoFriendLitId,
      entry_date: todayStr,
      content: '今天在圖書館把座位讓給看起來很疲憊的同學。',
      ai_reply: '小小的體貼就能為他人卸下疲憊，謝謝你的溫柔善舉。',
      good_type: '做好事',
      four_gives: '給人方便',
      mood_score: 5,
      matched_quote_id: 'Q08'
    },
    { onConflict: 'line_user_id,entry_date' }
  );

  // 預設先幫使用者綁好「晨光夥伴（DEMO77）」，並留「暖陽夥伴（DEMO88）」讓你或評審也能隨時測試輸入邀請碼 DEMO88 綁定
  await supabase.from('friendships').upsert(
    [
      { user_id: lineUserId, friend_id: demoFriendLitId },
      { user_id: demoFriendLitId, friend_id: lineUserId }
    ],
    { onConflict: 'user_id,friend_id' }
  );

  // 清除今日對虛擬夥伴的送暖紀錄，確保每次 /demo 都能重新測試點擊「給人歡喜」按鈕
  await supabase
    .from('cheer_logs')
    .delete()
    .eq('sender_id', lineUserId)
    .in('receiver_id', [demoFriendLitId, demoFriendWaitId])
    .eq('action_date', todayStr);

  return user;
}

async function handleGroupEvent(event) {
  const { replyToken, source } = event;
  const groupId = source.groupId || source.roomId;
  const userId = source.userId;
  const todayStr = getTaipeiToday();

  if (event.type === 'join') {
    await replyMessage(replyToken, {
      type: 'text',
      text: `大家好，我是「三好感恩共好日記」小幫手。\n\n為了保護隱私，大家只要在〔私訊〕跟我寫日記，群組裡只會顯示「三好徽章」與「達成率」，絕不公開私密原文。\n\n一、先加我為好友\n${getOaAddFriendUrl()}\n二、在群組輸入或點選下方「加入共好」完成登記\n三、隨時輸入「今日進度」查看本群組善念進度卡`,
      quickReply: {
        items: [
          { type: 'action', action: { type: 'message', label: '加入共好', text: '加入共好' } },
          { type: 'action', action: { type: 'message', label: '今日進度', text: '今日進度' } }
        ]
      }
    });
    return;
  }

  if (event.type !== 'message' || event.message?.type !== 'text') return;
  const text = (event.message.text || '').trim();

  if (['三好', '指令', '幫助', '功能', '/help', 'help'].includes(text.toLowerCase())) {
    await replyMessage(replyToken, {
      type: 'text',
      text: `三好共好群組・快捷指令小幫手\n\n・輸入「加入共好」：將自己登記進本群組共好圈（需先加官方帳號好友）\n・輸入「今日進度」：即時查看本群組今日三好徽章與達成率進度卡\n\n也可直接點選下方快捷按鈕：`,
      quickReply: {
        items: [
          { type: 'action', action: { type: 'message', label: '加入共好', text: '加入共好' } },
          { type: 'action', action: { type: 'message', label: '今日進度', text: '今日進度' } }
        ]
      }
    });
    return;
  }

  if (['/群組體驗', '群組體驗', '/group-demo'].includes(text.toLowerCase()) || text === '群組體驗' || text === '/群組體驗') {
    const supabase = getSupabase();
    const yesterdayStr = getTaipeiDateOffset(-1);
    const demoFriendLitId = 'U_DEMO_PARTNER_LIT';
    const demoFriendWaitId = 'U_DEMO_PARTNER_WAIT';

    await supabase.from('users').upsert(
      [
        {
          line_user_id: demoFriendLitId,
          display_name: '晨光夥伴（體驗）',
          picture_url: '',
          invite_code: 'DEMO77',
          streak_days: 5,
          last_checkin_date: todayStr,
          reminder_enabled: false
        },
        {
          line_user_id: demoFriendWaitId,
          display_name: '暖陽夥伴（體驗）',
          picture_url: '',
          invite_code: 'DEMO88',
          streak_days: 3,
          last_checkin_date: yesterdayStr,
          reminder_enabled: false
        }
      ],
      { onConflict: 'line_user_id' }
    );

    await supabase.from('diaries').upsert(
      {
        line_user_id: demoFriendLitId,
        entry_date: todayStr,
        content: '今天在圖書館把座位讓給看起來很疲憊的同學。',
        ai_reply: '小小的體貼就能為他人卸下疲憊，謝謝你的溫柔善舉。',
        good_type: '做好事',
        four_gives: '給人方便',
        mood_score: 5,
        matched_quote_id: 'Q08'
      },
      { onConflict: 'line_user_id,entry_date' }
    );

    const groupRows = [
      { group_id: groupId, line_user_id: demoFriendLitId },
      { group_id: groupId, line_user_id: demoFriendWaitId }
    ];
    if (userId) {
      const memberProfile =
        (source.groupId ? await getGroupMemberProfile(source.groupId, userId) : null) ||
        (await getUserProfile(userId));
      await ensureUser(userId, {
        displayName: memberProfile?.displayName || '共好旅人',
        pictureUrl: memberProfile?.pictureUrl || ''
      });
      groupRows.push({ group_id: groupId, line_user_id: userId });
    }

    await supabase
      .from('group_members')
      .upsert(groupRows, { onConflict: 'group_id,line_user_id' });

    const progress = await queryGroupProgress(groupId, todayStr);
    await replyMessage(replyToken, [
      {
        type: 'text',
        text: '已為本群組載入「晨光夥伴（已點亮做好事）」與「暖陽夥伴（集氣中）」並將您一併加入共好圈。'
      },
      buildGroupProgressFlex(progress)
    ]);
    return;
  }

  if (text === '加入共好' || text === '/加入共好') {
    if (!userId) return;
    const memberProfile =
      (source.groupId ? await getGroupMemberProfile(source.groupId, userId) : null) ||
      (await getUserProfile(userId));
    if (!memberProfile) {
      await replyMessage(replyToken, {
        type: 'text',
        text: `系統目前還讀取不到您的名稱。\n請先點選下方連結將官方帳號加為好友，再回群組輸入一次「加入共好」即可參加：\n${getOaAddFriendUrl()}`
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
        text: `歡迎〔${memberProfile.displayName}〕加入本群組共好圈。私訊完成今日感恩打卡後，這裡的進度條就會一起點亮。`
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
        text: '歡迎來到「三好感恩共好日記」。\n\n這是專屬於你的私密善念空間。你可以隨時用文字（一句一句慢慢打都可以）或語音記錄生活裡的小確幸，等你打「完成」時我才會彙整。心情由你自己決定、確認後才存檔，存了就不會被改。\n\n想體驗完整流程可以輸入「/demo」一鍵載入 6 天模擬資料。'
      },
      buildDailyPromptMessage()
    ]);
    return;
  }

  if (event.type !== 'message') return;
  const msgType = event.message?.type;

  if (msgType === 'audio') {
    const user = await ensureUser(userId, profile);
    const audioBase64 = await getMessageAudioBase64(event.message.id);
    if (!audioBase64) {
      await replyMessage(replyToken, { type: 'text', text: '剛剛語音檔讀取有點不順，請再試一次或改用文字。' });
      return;
    }
    await processVoiceCheckin({ user, replyToken, audioBase64, audioMimeType: 'audio/m4a' });
    return;
  }

  if (msgType !== 'text') return;
  const text = (event.message.text || '').trim();
  if (!text) return;

  let user = await ensureUser(userId, profile);
  // 隔夜殘留草稿自動清理：若草稿不是今天（台北時區）更新的，自動重置為 idle，避免隔天打字接在昨天的舊草稿後面
  if (user.draft_state && user.draft_state !== 'idle' && user.draft_updated_at) {
    const draftDateStr = getTaipeiToday(new Date(user.draft_updated_at));
    const todayStr = getTaipeiToday();
    if (draftDateStr !== todayStr) {
      await resetDraft(userId);
      user = {
        ...user,
        draft_state: 'idle',
        draft_segments: [],
        draft_mood: null,
        draft_analysis: null
      };
    }
  }
  const state = user.draft_state || 'idle';

  // === 全域指令（任何狀態皆可觸發，會重置草稿） ===

  if (['/demo', '體驗模式', '評審體驗'].includes(text.toLowerCase())
      || text === '體驗模式' || text === '評審體驗') {
    await seedJudgeDemoData(userId, profile);
    await resetDraft(userId);
    await replyMessage(replyToken, [
      {
        type: 'text',
        text: '已為您載入過去 6 天的模擬三好打卡資料（目前連續 6 天），並綁定 1 位虛擬共好夥伴「晨光夥伴」（另可輸入邀請碼 DEMO88 測試新增第 2 位夥伴「暖陽夥伴」）。\n\n現在只要直接輸入一句今天的感恩、分段也可以，最後打「完成」就能立刻體驗：\n1. 第 7 天「含苞待放」里程碑法語卡解鎖\n2. 打開 LIFF 檢視完整三好月曆、雷達圖與共好夥伴送暖'
      },
      buildDailyPromptMessage()
    ]);
    return;
  }

  if (['/我的邀請碼', '我的邀請碼', '邀請碼'].includes(text)) {
    await replyMessage(replyToken, {
      type: 'text',
      text: `你的專屬共好邀請碼：${user.invite_code}\n\n把這組 6 碼邀請碼傳給摯友，或直接開啟「共好夥伴」頁面一鍵分享邀請：\n${getLiffUrl('/friends')}`
    });
    return;
  }

  if (text === '/關閉提醒' || text === '關閉提醒') {
    await getSupabase().from('users')
      .update({ reminder_enabled: false, updated_at: new Date().toISOString() })
      .eq('line_user_id', userId);
    await replyMessage(replyToken, { type: 'text', text: '已關閉每日晚間定時提醒。想重新開啟時輸入「開啟提醒」即可。' });
    return;
  }

  if (text === '/開啟提醒' || text === '開啟提醒') {
    await getSupabase().from('users')
      .update({ reminder_enabled: true, updated_at: new Date().toISOString() })
      .eq('line_user_id', userId);
    await replyMessage(replyToken, { type: 'text', text: '已為你開啟每日晚間 20:00 的暖心感恩提問提醒。' });
    return;
  }

  if (CANCEL_WORDS.has(text) && state !== 'idle') {
    await resetDraft(userId);
    await replyMessage(replyToken, { type: 'text', text: '好，今天這次的草稿已取消，隨時可以重新開始。' });
    return;
  }

  // === 狀態機主邏輯 ===

  switch (state) {
    case 'drafting': {
      if (FINISH_WORDS.has(text)) {
        const segments = Array.isArray(user.draft_segments) ? user.draft_segments : [];
        const result = await finishDraft(userId, segments);
        if (result.empty) {
          await replyMessage(replyToken, { type: 'text', text: '你還沒輸入任何內容喔，寫一句今天的小感恩再打「完成」。' });
          return;
        }
        if (result.tooShort) {
          await replyMessage(replyToken, {
            type: 'text',
            text: '這段有點太短，AI 不太抓得到今天的感受。再多寫一兩句看看吧——發生什麼、心裡的感受、或對誰說了什麼都可以。寫完再打「完成」。',
            quickReply: {
              items: [
                { type: 'action', action: { type: 'message', label: '完成', text: '完成' } },
                { type: 'action', action: { type: 'message', label: '取消', text: '取消' } }
              ]
            }
          });
          return;
        }
        if (result.needsManualTag) {
          await replyMessage(replyToken, buildGoodTypePickerMessage());
          return;
        }
        const previewText = `已經幫你整理好了，分類是「${result.analysis.good_type}」。\n\n在存檔之前，今天的心情你覺得幾分？`;
        await replyMessage(replyToken, buildMoodQuickReply(previewText));
        return;
      }
      if (START_DRAFT_WORDS.has(text)) {
        await replyMessage(replyToken, buildDailyPromptMessage());
        return;
      }
      // 草稿還沒有任何內容時，先分辨是不是閒聊／亂打，避免一開始就全部記下
      if (!user.draft_segments?.length) {
        const triage = await triageMessage(text);
        // 使用者已主動開始寫日記，AI 無法判斷時一律記下，不漏掉內容
        if (!triage.isDiary && !triage.aiUnavailable) {
          await replyMessage(replyToken, buildChatReply(triage.reply));
          return;
        }
      }
      // 一般內容：加入草稿片段
      const segments = await appendSegment(user, text);
      await replyMessage(replyToken, buildDraftAckMessage(segments.length));
      return;
    }

    case 'awaiting_mood': {
      const analysis = user.draft_analysis;
      const segments = Array.isArray(user.draft_segments) ? user.draft_segments : [];
      const merged = segments.join('\n').trim();

      // 若 AI 無法分類，先要求使用者手動挑三好（三好是目標，不可由 AI 亂指派）
      if (analysis?.needs_manual_tag) {
        const picked = MANUAL_TAG_MAP[text];
        if (!picked) {
          await replyMessage(replyToken, buildGoodTypePickerMessage());
          return;
        }
        const updatedAnalysis = { ...analysis, good_type: picked, needs_manual_tag: false };
        await updateDraft(userId, { draft_analysis: updatedAnalysis });
        const labelNote = picked === '日常紀錄' ? '「日常紀錄」（不硬套三好標籤）' : `「${picked}」`;
        const previewText = `好的，今天就記作${labelNote}。\n\n在存檔之前，今天的心情你覺得幾分？`;
        await replyMessage(replyToken, buildMoodQuickReply(previewText));
        return;
      }

      if (!MOOD_VALUES.has(text)) {
        await replyMessage(replyToken, buildMoodQuickReply('請選今天心情的分數（1–5）。'));
        return;
      }
      const moodScore = Number.parseInt(text, 10);
      await updateDraft(userId, { draft_mood: moodScore, draft_state: 'awaiting_confirm' });
      if (!analysis) {
        // 容錯：若分析結果遺失就重新跑一次
        const re = await finishDraft(userId, segments);
        if (re.needsManualTag) {
          await replyMessage(replyToken, buildGoodTypePickerMessage());
          return;
        }
        await replyMessage(replyToken, buildDraftPreviewFlex({ analysis: re.analysis, moodScore, mergedText: re.merged }));
        return;
      }
      await replyMessage(replyToken, buildDraftPreviewFlex({ analysis, moodScore, mergedText: merged }));
      return;
    }

    case 'awaiting_confirm': {
      if (CONFIRM_WORDS.has(text)) {
        const { analysis, nextStreak, isMilestone, overwritten } = await saveConfirmedDiary(user);
        const reply = overwritten
          ? [
              { type: 'text', text: '已覆蓋你今天先前的日記，連續天數不變。' },
              buildDiaryReplyFlex({ analysis, streakDays: nextStreak, isMilestone })
            ]
          : buildDiaryReplyFlex({ analysis, streakDays: nextStreak, isMilestone });
        await replyMessage(replyToken, reply);
        return;
      }
      if (REWRITE_WORDS.has(text)) {
        await updateDraft(userId, {
          draft_state: 'drafting',
          draft_segments: [],
          draft_mood: null,
          draft_analysis: null
        });
        await replyMessage(replyToken, { type: 'text', text: '好，我把剛才那次清掉了。重新寫一句今天的感恩開始吧，寫完打「完成」。' });
        return;
      }
      await replyMessage(replyToken, {
        type: 'text',
        text: '請選「確認儲存」或「修改重寫」。',
        quickReply: {
          items: [
            { type: 'action', action: { type: 'message', label: '確認儲存', text: '確認儲存' } },
            { type: 'action', action: { type: 'message', label: '修改重寫', text: '修改重寫' } }
          ]
        }
      });
      return;
    }

    case 'idle':
    default: {
      if (START_DRAFT_WORDS.has(text)) {
        await enterDrafting(userId, '');
        await replyMessage(replyToken, buildDailyPromptMessage());
        return;
      }
      // 沒有草稿時打出的操作指令：直接提示，不當成日記內容
      if (FINISH_WORDS.has(text) || CANCEL_WORDS.has(text) || CONFIRM_WORDS.has(text) || REWRITE_WORDS.has(text)) {
        await replyMessage(replyToken, buildChatReply(GUIDE_REPLY));
        return;
      }
      // 閒聊、提問或亂打只做簡短回應，不建立草稿
      const triage = await triageMessage(text);
      if (!triage.isDiary) {
        await replyMessage(replyToken, buildChatReply(triage.reply));
        return;
      }
      // 使用者直接傳一句感恩，自動進入草稿模式並記下第一段
      await enterDrafting(userId, text);
      await replyMessage(replyToken, {
        type: 'text',
        text: '記下了。還想補充嗎？打「完成」我就幫你整理成今日日記。',
        quickReply: {
          items: [
            { type: 'action', action: { type: 'message', label: '完成', text: '完成' } },
            { type: 'action', action: { type: 'message', label: '取消', text: '取消' } }
          ]
        }
      });
      return;
    }
  }
}

// === 草稿狀態機 helpers ===

async function resetDraft(userId) {
  const supabase = getSupabase();
  await supabase.from('users').update({
    draft_state: 'idle',
    draft_segments: [],
    draft_mood: null,
    draft_analysis: null,
    draft_updated_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  }).eq('line_user_id', userId);
}

async function updateDraft(userId, patch) {
  const supabase = getSupabase();
  await supabase.from('users').update({
    ...patch,
    draft_updated_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  }).eq('line_user_id', userId);
}

async function enterDrafting(userId, firstText) {
  await updateDraft(userId, {
    draft_state: 'drafting',
    draft_segments: firstText ? [firstText] : []
  });
}

async function appendSegment(user, text) {
  const segments = Array.isArray(user.draft_segments) ? [...user.draft_segments] : [];
  segments.push(text);
  await updateDraft(user.line_user_id, { draft_segments: segments });
  return segments;
}

async function finishDraft(userId, segments) {
  const merged = segments.join('\n').trim();
  if (!merged) return { empty: true };
  if (meaningfulLength(merged) < 6) return { tooShort: true };

  const analysis = await analyzeDiaryEntry({ text: merged });
  await updateDraft(userId, {
    draft_state: 'awaiting_mood',
    draft_analysis: analysis
  });
  return { empty: false, analysis, merged, needsManualTag: !!analysis.needs_manual_tag };
}

async function saveConfirmedDiary(user) {
  const supabase = getSupabase();
  const todayStr = getTaipeiToday();
  const segments = Array.isArray(user.draft_segments) ? user.draft_segments : [];
  const merged = segments.join('\n').trim();
  const analysis = user.draft_analysis || await analyzeDiaryEntry({ text: merged });
  const moodScore = Math.min(5, Math.max(1, Number.parseInt(user.draft_mood, 10) || 3));

  const alreadyCheckedInToday = user.last_checkin_date === todayStr;
  const nextStreak = calculateNextStreak(user.last_checkin_date, user.streak_days, todayStr);
  // 里程碑只在「今天第一次確認」時放
  const isMilestone = !alreadyCheckedInToday && [3, 7, 14, 30].includes(nextStreak);

  // UPSERT：同一使用者同一天只會有一筆日記。若當日已有舊版，這次確認會覆蓋原文、AI 回應、法語、心情。
  const { error: upsertErr } = await supabase.from('diaries').upsert({
    line_user_id: user.line_user_id,
    entry_date: todayStr,
    // 以使用者在預覽卡確認過的原文為準
    content: merged || analysis.transcript || '感恩日記',
    ai_reply: analysis.reply,
    good_type: analysis.good_type,
    four_gives: analysis.four_gives,
    mood_score: moodScore,
    matched_quote_id: analysis.matched_quote_id
  }, { onConflict: 'line_user_id,entry_date' });
  if (upsertErr) throw upsertErr;

  await supabase.from('users').update({
    streak_days: nextStreak,
    last_checkin_date: todayStr,
    draft_state: 'idle',
    draft_segments: [],
    draft_mood: null,
    draft_analysis: null,
    draft_updated_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  }).eq('line_user_id', user.line_user_id);

  return { analysis, nextStreak, isMilestone, overwritten: alreadyCheckedInToday };
}

// 語音輸入：轉錄並完成 AI 分析後，放入草稿狀態機讓使用者自選心情（或補選三好）並預覽確認後才存檔
async function processVoiceCheckin({ user, replyToken, audioBase64, audioMimeType }) {
  const analysis = await analyzeDiaryEntry({ text: '', audioBase64, audioMimeType });
  if (analysis.transcriptFailed) {
    await replyMessage(replyToken, {
      type: 'text',
      text: '抱歉，這段語音暫時辨識不了（尚未記錄）。請稍後再錄一次，或直接打字給我。'
    });
    return;
  }
  const transcript = (analysis.transcript || '').trim();

  if (meaningfulLength(transcript) < 6) {
    await replyMessage(replyToken, {
      type: 'text',
      text: `剛剛聽到的內容比較短（「${transcript || '未辨識到清楚語句'}」），再錄一段或打字補充看看吧！`
    });
    return;
  }

  // 若使用者原本就有正在打的草稿片段，將語音轉錄文字一併接在後面
  const existingSegments =
    user.draft_state === 'drafting' && Array.isArray(user.draft_segments)
      ? user.draft_segments
      : [];
  const nextSegments = [...existingSegments, transcript];

  // 若先前已有文字草稿片段，針對合併後的完整內容重新分析一次
  const finalAnalysis =
    existingSegments.length > 0
      ? await analyzeDiaryEntry({ text: nextSegments.join('\n').trim() })
      : analysis;

  await updateDraft(user.line_user_id, {
    draft_state: 'awaiting_mood',
    draft_segments: nextSegments,
    draft_mood: null,
    draft_analysis: finalAnalysis
  });

  if (finalAnalysis.needs_manual_tag) {
    await replyMessage(replyToken, [
      { type: 'text', text: `已將你的語音轉成文字：\n「${transcript}」` },
      buildGoodTypePickerMessage()
    ]);
    return;
  }

  const previewText = `已將你的語音轉成文字：\n「${transcript}」\n\n分類是「${finalAnalysis.good_type}」。在存檔之前，今天的心情你覺得幾分？`;
  await replyMessage(replyToken, buildMoodQuickReply(previewText));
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
      if (event.source?.type === 'group' || event.source?.type === 'room') {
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
