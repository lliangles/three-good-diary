import crypto from 'node:crypto';

const LINE_API_BASE = 'https://api.line.me/v2/bot';
const LINE_DATA_BASE = 'https://api-data.line.me/v2/bot';

export const DAILY_PROMPTS = [
  '今天發生了哪件讓你覺得被溫暖幫助的小事？',
  '今天有沒有對誰說過一句感謝或鼓勵的話，或是聽見一句讓你安心的話？',
  '忙碌了一天，今天有哪個微小瞬間讓你覺得「幸好有這樣」？',
  '今天你為自己或身邊的人做了一件什麼貼心的小事呢？',
  '如果為今天挑一個值得珍惜的小確幸，會是什麼呢？'
];

export const GOOD_TYPE_META = {
  做好事: { emoji: '☀️', color: '#4F6B47', bg: '#EDF2E7' },
  說好話: { emoji: '🌸', color: '#9B6B3F', bg: '#FAF5EC' },
  存好心: { emoji: '💖', color: '#9C6B6B', bg: '#F6EDE7' },
  日常紀錄: { emoji: '🍃', color: '#6B5A4A', bg: '#F3E9D7' }
};

export function verifyLineSignature(rawBodyBuffer, signatureHeader) {
  const secret = process.env.LINE_CHANNEL_SECRET;
  if (!secret || !signatureHeader) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(rawBodyBuffer)
    .digest('base64');

  const expectedBuf = Buffer.from(expected);
  const actualBuf = Buffer.from(signatureHeader);
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export async function verifyLiffIdToken(idToken) {
  const clientId = process.env.LINE_LOGIN_CHANNEL_ID;
  if (!idToken || !clientId) {
    return null;
  }

  const params = new URLSearchParams();
  params.set('id_token', idToken);
  params.set('client_id', clientId);

  const res = await fetch('https://api.line.me/oauth2/v2.1/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString()
  });

  if (!res.ok) {
    return null;
  }

  const data = await res.json();
  if (!data?.sub) return null;
  return {
    userId: data.sub,
    displayName: data.name || '共好夥伴',
    pictureUrl: data.picture || ''
  };
}

function getAuthHeaders(extra = {}) {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  if (!token) throw new Error('Missing LINE_CHANNEL_ACCESS_TOKEN');
  return {
    Authorization: `Bearer ${token}`,
    ...extra
  };
}

export async function replyMessage(replyToken, messages) {
  const res = await fetch(`${LINE_API_BASE}/message/reply`, {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      replyToken,
      messages: Array.isArray(messages) ? messages.slice(0, 5) : [messages]
    })
  });
  if (!res.ok) {
    console.error('LINE replyMessage error:', res.status, await res.text());
  }
}

export async function pushMessage(to, messages) {
  const res = await fetch(`${LINE_API_BASE}/message/push`, {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      to,
      messages: Array.isArray(messages) ? messages.slice(0, 5) : [messages]
    })
  });
  if (!res.ok) {
    const errText = await res.text();
    console.error('LINE pushMessage error:', res.status, errText);
    return { ok: false, status: res.status, error: errText };
  }
  return { ok: true };
}

export async function getUserProfile(userId) {
  const res = await fetch(`${LINE_API_BASE}/profile/${encodeURIComponent(userId)}`, {
    headers: getAuthHeaders()
  });
  if (!res.ok) return null;
  return res.json();
}

export async function getGroupMemberProfile(groupId, userId) {
  const res = await fetch(
    `${LINE_API_BASE}/group/${encodeURIComponent(groupId)}/member/${encodeURIComponent(userId)}`,
    { headers: getAuthHeaders() }
  );
  if (!res.ok) return null;
  return res.json();
}

export async function getMessageAudioBase64(messageId) {
  const res = await fetch(`${LINE_DATA_BASE}/message/${encodeURIComponent(messageId)}/content`, {
    headers: getAuthHeaders()
  });
  if (!res.ok) return null;
  const arrayBuffer = await res.arrayBuffer();
  return Buffer.from(arrayBuffer).toString('base64');
}

export function getLiffUrl(pathSuffix = '') {
  const liffId = process.env.LIFF_ID || process.env.VITE_LIFF_ID || '';
  if (!liffId) return 'https://line.me';
  return `https://liff.line.me/${liffId}${pathSuffix}`;
}

export function getOaMessageUrl(prefillText = '我想寫今天的感恩日記') {
  const oaId = process.env.LINE_OA_BASIC_ID || process.env.VITE_LINE_OA_ID || '';
  if (!oaId) return 'https://line.me';
  const normalizedId = oaId.startsWith('@') ? oaId : `@${oaId}`;
  return `https://line.me/R/oaMessage/${encodeURIComponent(normalizedId)}/?${encodeURIComponent(prefillText)}`;
}

export function getOaAddFriendUrl() {
  const oaId = process.env.LINE_OA_BASIC_ID || process.env.VITE_LINE_OA_ID || '';
  if (!oaId) return 'https://line.me';
  const normalizedId = oaId.startsWith('@') ? oaId : `@${oaId}`;
  return `https://line.me/R/ti/p/${encodeURIComponent(normalizedId)}`;
}

export function buildDailyPromptMessage() {
  const prompt = DAILY_PROMPTS[Math.floor(Math.random() * DAILY_PROMPTS.length)];
  return {
    type: 'text',
    text: `今日三好感恩時光\n\n${prompt}\n\n可以一句一句慢慢打，想到什麼就寫什麼——是誰、什麼事、什麼感覺都行。都寫完了打「完成」，我才會幫你整理成今日日記；心情幾分由你自己決定。\n\n（隨時打「取消」清掉重來）`,
    quickReply: {
      items: [
        { type: 'action', action: { type: 'message', label: '完成', text: '完成' } },
        { type: 'action', action: { type: 'message', label: '取消', text: '取消' } }
      ]
    }
  };
}

// 使用者每新增一段，bot 的輕量回覆（提醒他可以繼續補充或打「完成」）
export function buildDraftAckMessage(segmentCount) {
  const hints = [
    '記下來了。還想補充什麼嗎？或者打「完成」讓我幫你整理。',
    '收到。還有想再加的嗎？沒有的話就打「完成」。',
    '好，繼續說。全部寫完就打「完成」我幫你整理。'
  ];
  const hint = hints[segmentCount % hints.length];
  return {
    type: 'text',
    text: hint,
    quickReply: {
      items: [
        { type: 'action', action: { type: 'message', label: '完成', text: '完成' } },
        { type: 'action', action: { type: 'message', label: '取消', text: '取消' } }
      ]
    }
  };
}

// AI 不確定時請使用者自己挑三好分類（或選擇「都沒有」存為純粹的日常紀錄）
export function buildGoodTypePickerMessage() {
  return {
    type: 'text',
    text: 'AI 一時抓不準今天的內容算哪一好，由你自己選比較準：你覺得今天這件事比較接近哪一好？（若都不屬於，也可以選「都沒有」存為日常紀錄）',
    quickReply: {
      items: [
        { type: 'action', action: { type: 'message', label: '做好事', text: '選：做好事' } },
        { type: 'action', action: { type: 'message', label: '說好話', text: '選：說好話' } },
        { type: 'action', action: { type: 'message', label: '存好心', text: '選：存好心' } },
        { type: 'action', action: { type: 'message', label: '都沒有（日常）', text: '選：都沒有' } },
        { type: 'action', action: { type: 'message', label: '取消', text: '取消' } }
      ]
    }
  };
}

// 問心情分數 1-5，Quick Reply
export function buildMoodQuickReply(previewText) {
  return {
    type: 'text',
    text: previewText,
    quickReply: {
      items: [
        { type: 'action', action: { type: 'message', label: '1 低落', text: '1' } },
        { type: 'action', action: { type: 'message', label: '2 疲憊', text: '2' } },
        { type: 'action', action: { type: 'message', label: '3 平靜', text: '3' } },
        { type: 'action', action: { type: 'message', label: '4 開心', text: '4' } },
        { type: 'action', action: { type: 'message', label: '5 溫暖', text: '5' } }
      ]
    }
  };
}

// 顯示預覽卡 + 確認/修改 Quick Reply
export function buildDraftPreviewFlex({ analysis, moodScore, mergedText }) {
  const meta = GOOD_TYPE_META[analysis.good_type] || GOOD_TYPE_META['存好心'];
  return [
    {
      type: 'flex',
      altText: `請確認今天的三好日記預覽｜${analysis.good_type} × ${analysis.four_gives}`,
      contents: {
        type: 'bubble',
        size: 'mega',
        header: {
          type: 'box',
          layout: 'vertical',
          backgroundColor: '#BC8F5A',
          paddingAll: '16px',
          contents: [
            { type: 'text', text: '請確認今天的日記', color: '#FFFFFF', weight: 'bold', size: 'md' },
            {
              type: 'text',
              text: `${analysis.good_type}　${analysis.four_gives}　心情 ${moodScore}/5`,
              color: '#FFF8E1',
              size: 'xs',
              margin: 'xs'
            }
          ]
        },
        body: {
          type: 'box',
          layout: 'vertical',
          paddingAll: '16px',
          spacing: 'md',
          contents: [
            {
              type: 'box',
              layout: 'vertical',
              backgroundColor: '#FAF5EC',
              cornerRadius: '10px',
              paddingAll: '12px',
              borderColor: '#E8D4B0',
              borderWidth: '1px',
              contents: [
                { type: 'text', text: '你寫的原文', size: 'xxs', color: '#7A5533', weight: 'bold' },
                { type: 'text', text: mergedText, size: 'sm', color: '#4A3A2E', wrap: true, margin: 'xs' }
              ]
            },
            {
              type: 'box',
              layout: 'vertical',
              backgroundColor: '#EDF2E7',
              cornerRadius: '10px',
              paddingAll: '12px',
              borderColor: '#C3CFBB',
              borderWidth: '1px',
              contents: [
                { type: 'text', text: 'AI 暖心回應', size: 'xxs', color: '#3F5137', weight: 'bold' },
                { type: 'text', text: analysis.reply, size: 'sm', color: '#3F352C', wrap: true, margin: 'xs' }
              ]
            },
            {
              type: 'box',
              layout: 'vertical',
              backgroundColor: '#FFF8E1',
              cornerRadius: '10px',
              paddingAll: '12px',
              borderColor: '#D4B896',
              borderWidth: '1px',
              contents: [
                { type: 'text', text: '配對法語', size: 'xxs', color: '#7A5533', weight: 'bold' },
                { type: 'text', text: `「${analysis.matched_quote.text}」`, size: 'sm', color: '#4A3A2E', weight: 'bold', wrap: true, margin: 'xs' },
                { type: 'text', text: `── 摘自 ${analysis.matched_quote.source}`, size: 'xxs', color: '#7A5533', align: 'end', margin: 'xs' }
              ]
            }
          ]
        },
        footer: {
          type: 'box',
          layout: 'vertical',
          paddingAll: '0px',
          contents: [
            {
              type: 'text',
              text: '確認後此篇日記將鎖定無法再修改',
              size: 'xxs',
              color: '#7A6B5A',
              align: 'center',
              paddingAll: '8px'
            }
          ]
        }
      }
    },
    {
      type: 'text',
      text: '要儲存嗎？',
      quickReply: {
        items: [
          { type: 'action', action: { type: 'message', label: '✓ 確認儲存', text: '確認儲存' } },
          { type: 'action', action: { type: 'message', label: '✎ 修改重寫', text: '修改重寫' } }
        ]
      }
    }
  ];
}

export function buildDiaryReplyFlex({ analysis, streakDays, isMilestone }) {
  const meta = GOOD_TYPE_META[analysis.good_type] || GOOD_TYPE_META['存好心'];
  const headerTitle = isMilestone
    ? `🎉 連續 ${streakDays} 天里程碑解鎖！`
    : `✨ 今日三好打卡完成（連續 ${streakDays} 天）`;
  const headerBg = isMilestone ? '#9B6B3F' : '#BC8F5A';

  return {
    type: 'flex',
    altText: `${headerTitle}｜${meta.emoji} ${analysis.good_type} × ${analysis.four_gives}`,
    contents: {
      type: 'bubble',
      size: 'mega',
      header: {
        type: 'box',
        layout: 'vertical',
        backgroundColor: headerBg,
        paddingAll: '16px',
        contents: [
          {
            type: 'text',
            text: headerTitle,
            color: '#FFFFFF',
            weight: 'bold',
            size: 'md',
            wrap: true
          },
          {
            type: 'text',
            text: `${meta.emoji} ${analysis.good_type}  ・  🌿 ${analysis.four_gives}`,
            color: '#F3E9D7',
            size: 'xs',
            margin: 'xs'
          }
        ]
      },
      body: {
        type: 'box',
        layout: 'vertical',
        paddingAll: '16px',
        spacing: 'md',
        contents: [
          {
            type: 'text',
            text: analysis.reply,
            size: 'sm',
            color: '#3F352C',
            wrap: true,
            lineSpacing: '6px'
          },
          {
            type: 'box',
            layout: 'vertical',
            backgroundColor: '#FAF5EC',
            cornerRadius: '10px',
            paddingAll: '12px',
            borderColor: '#E8D4B0',
            borderWidth: '1px',
            spacing: 'xs',
            contents: [
              {
                type: 'text',
                text: isMilestone ? '🎁 專屬里程碑法語小卡' : '📜 今日契合法語',
                size: 'xs',
                weight: 'bold',
                color: '#7A5533'
              },
              {
                type: 'text',
                text: `「${analysis.matched_quote.text}」`,
                size: 'sm',
                weight: 'bold',
                color: '#4A3A2E',
                wrap: true
              },
              {
                type: 'text',
                text: analysis.quote_reflection,
                size: 'xs',
                color: '#6B5A4A',
                wrap: true
              },
              {
                type: 'text',
                text: `—— 摘自 ${analysis.matched_quote.source}`,
                size: 'xxs',
                color: '#7A5533',
                align: 'end'
              }
            ]
          }
        ]
      },
      footer: {
        type: 'box',
        layout: 'vertical',
        spacing: 'sm',
        paddingAll: '12px',
        contents: [
          {
            type: 'button',
            style: 'primary',
            color: '#BC8F5A',
            height: 'sm',
            action: {
              type: 'uri',
              label: '📅 開啟三好成就日曆',
              uri: getLiffUrl('')
            }
          },
          {
            type: 'button',
            style: 'secondary',
            height: 'sm',
            action: {
              type: 'uri',
              label: '💞 看看共好夥伴動態',
              uri: getLiffUrl('/friends')
            }
          }
        ]
      }
    }
  };
}

export function buildGroupProgressFlex({ members, checkedCount, totalCount }) {
  const safeTotal = Math.max(1, totalCount);
  const percent = Math.round((checkedCount / safeTotal) * 100);
  const barWidth = `${Math.max(percent, checkedCount > 0 ? 6 : 0)}%`;

  const memberRows =
    members.length > 0
      ? members.slice(0, 12).map((m) => {
          const meta = m.good_type ? GOOD_TYPE_META[m.good_type] : null;
          return {
            type: 'box',
            layout: 'horizontal',
            contents: [
              {
                type: 'text',
                text: m.display_name || '共好夥伴',
                size: 'sm',
                color: m.checked ? '#3F352C' : '#A89B86',
                flex: 2,
                wrap: false
              },
              {
                type: 'text',
                text: m.checked && meta ? `${meta.emoji} ${m.good_type}` : '⏳ 集氣中',
                size: 'sm',
                color: m.checked && meta ? meta.color : '#A89B86',
                weight: m.checked ? 'bold' : 'regular',
                align: 'end',
                flex: 2
              }
            ]
          };
        })
      : [
          {
            type: 'text',
            text: '目前尚無成員登記，請在群組輸入「加入共好」即可參加！',
            size: 'xs',
            color: '#7A6B5A',
            wrap: true
          }
        ];

  return {
    type: 'flex',
    altText: `🌱 三好共好圈・今日善念進度 ${checkedCount}/${totalCount} (${percent}%)`,
    quickReply: {
      items: [
        { type: 'action', action: { type: 'message', label: '🤝 加入共好', text: '加入共好' } },
        { type: 'action', action: { type: 'message', label: '📊 今日進度', text: '今日進度' } },
        { type: 'action', action: { type: 'message', label: '✨ 群組體驗', text: '/群組體驗' } }
      ]
    },
    contents: {
      type: 'bubble',
      size: 'mega',
      header: {
        type: 'box',
        layout: 'vertical',
        backgroundColor: '#BC8F5A',
        paddingAll: '16px',
        contents: [
          {
            type: 'text',
            text: '🌱 三好共好圈・今日善念進度',
            color: '#FFFFFF',
            weight: 'bold',
            size: 'md'
          },
          {
            type: 'text',
            text: '私訊安心寫日記・群組僅顯示三好徽章保護隱私',
            color: '#F3E9D7',
            size: 'xxs',
            margin: 'xs'
          }
        ]
      },
      body: {
        type: 'box',
        layout: 'vertical',
        paddingAll: '18px',
        contents: [
          {
            type: 'box',
            layout: 'baseline',
            contents: [
              {
                type: 'text',
                text: '今日達成率',
                size: 'sm',
                color: '#7A6B5A',
                flex: 1
              },
              {
                type: 'text',
                text: `${checkedCount} / ${totalCount} 人 (${percent}%)`,
                size: 'lg',
                weight: 'bold',
                color: '#9B6B3F',
                align: 'end',
                flex: 2
              }
            ]
          },
          {
            type: 'box',
            layout: 'vertical',
            backgroundColor: '#D8CEBE',
            height: '8px',
            cornerRadius: '4px',
            margin: 'md',
            contents: [
              {
                type: 'box',
                layout: 'vertical',
                backgroundColor: percent > 0 ? '#7A9471' : '#D8CEBE',
                height: '8px',
                width: percent > 0 ? barWidth : '4%',
                cornerRadius: '4px',
                contents: []
              }
            ]
          },
          {
            type: 'separator',
            margin: 'lg'
          },
          {
            type: 'text',
            text: '夥伴今日善念動態',
            size: 'xs',
            color: '#A89B86',
            margin: 'lg',
            weight: 'bold'
          },
          {
            type: 'box',
            layout: 'vertical',
            margin: 'md',
            spacing: 'sm',
            contents: memberRows
          }
        ]
      },
      footer: {
        type: 'box',
        layout: 'vertical',
        spacing: 'sm',
        paddingAll: '12px',
        contents: [
          {
            type: 'button',
            style: 'primary',
            color: '#BC8F5A',
            height: 'sm',
            action: {
              type: 'uri',
              label: '✍️ 前往私訊寫今日感恩',
              uri: getOaMessageUrl('我想寫今天的感恩日記')
            }
          },
          {
            type: 'button',
            style: 'secondary',
            height: 'sm',
            action: {
              type: 'uri',
              label: '📅 開啟三好成就日曆',
              uri: getLiffUrl('')
            }
          }
        ]
      }
    }
  };
}
