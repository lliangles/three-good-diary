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
  做好事: { emoji: '☀️', color: '#059669', bg: '#ECFDF5' },
  說好話: { emoji: '🌸', color: '#D97706', bg: '#FFFBEB' },
  存好心: { emoji: '💖', color: '#DB2777', bg: '#FDF2F8' }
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
    text: `🌱 今日三好感恩時光\n\n${prompt}\n\n直接輸入文字、用語音說說看，或點下方快捷按鈕 3 秒完成打卡！`,
    quickReply: {
      items: [
        {
          type: 'action',
          action: {
            type: 'message',
            label: '🤝 被朋友或同學幫忙',
            text: '今天被身邊的朋友溫柔幫忙，心裡覺得很感謝！'
          }
        },
        {
          type: 'action',
          action: {
            type: 'message',
            label: '🍱 吃到療癒的食物',
            text: '今天吃到了很喜歡的美食，感謝準備食物的人，覺得好幸福！'
          }
        },
        {
          type: 'action',
          action: {
            type: 'message',
            label: '✨ 順利克服一件難事',
            text: '今天雖然有點累，但還是努力完成了一件重要任務，謝謝沒有放棄的自己！'
          }
        }
      ]
    }
  };
}

export function buildDiaryReplyFlex({ analysis, streakDays, isMilestone }) {
  const meta = GOOD_TYPE_META[analysis.good_type] || GOOD_TYPE_META['存好心'];
  const headerTitle = isMilestone
    ? `🎉 連續 ${streakDays} 天里程碑解鎖！`
    : `✨ 今日三好打卡完成（連續 ${streakDays} 天）`;
  const headerBg = isMilestone ? '#D97706' : '#F59E0B';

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
            color: '#FEF3C7',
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
            color: '#1F2937',
            wrap: true,
            lineSpacing: '6px'
          },
          {
            type: 'box',
            layout: 'vertical',
            backgroundColor: '#FFFBEB',
            cornerRadius: '10px',
            paddingAll: '12px',
            borderColor: '#FDE68A',
            borderWidth: '1px',
            spacing: 'xs',
            contents: [
              {
                type: 'text',
                text: isMilestone ? '🎁 專屬里程碑法語小卡' : '📜 今日契合法語',
                size: 'xs',
                weight: 'bold',
                color: '#B45309'
              },
              {
                type: 'text',
                text: `「${analysis.matched_quote.text}」`,
                size: 'sm',
                weight: 'bold',
                color: '#78350F',
                wrap: true
              },
              {
                type: 'text',
                text: analysis.quote_reflection,
                size: 'xs',
                color: '#92400E',
                wrap: true
              },
              {
                type: 'text',
                text: `—— 摘自 ${analysis.matched_quote.source}`,
                size: 'xxs',
                color: '#B45309',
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
            color: '#F59E0B',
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
                color: m.checked ? '#1F2937' : '#9CA3AF',
                flex: 2,
                wrap: false
              },
              {
                type: 'text',
                text: m.checked && meta ? `${meta.emoji} ${m.good_type}` : '⏳ 集氣中',
                size: 'sm',
                color: m.checked && meta ? meta.color : '#9CA3AF',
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
            color: '#6B7280',
            wrap: true
          }
        ];

  return {
    type: 'flex',
    altText: `🌱 三好共好圈・今日善念進度 ${checkedCount}/${totalCount} (${percent}%)`,
    contents: {
      type: 'bubble',
      size: 'mega',
      header: {
        type: 'box',
        layout: 'vertical',
        backgroundColor: '#F59E0B',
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
            color: '#FEF3C7',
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
                color: '#6B7280',
                flex: 1
              },
              {
                type: 'text',
                text: `${checkedCount} / ${totalCount} 人 (${percent}%)`,
                size: 'lg',
                weight: 'bold',
                color: '#D97706',
                align: 'end',
                flex: 2
              }
            ]
          },
          {
            type: 'box',
            layout: 'vertical',
            backgroundColor: '#E5E7EB',
            height: '8px',
            cornerRadius: '4px',
            margin: 'md',
            contents: [
              {
                type: 'box',
                layout: 'vertical',
                backgroundColor: percent > 0 ? '#10B981' : '#E5E7EB',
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
            color: '#9CA3AF',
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
            color: '#F59E0B',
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
