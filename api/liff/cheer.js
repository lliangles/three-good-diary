import { authenticateLiffRequest } from '../_lib/auth.js';
import { getLiffUrl, getOaMessageUrl, pushMessage } from '../_lib/line.js';
import { getSupabase } from '../_lib/supabase.js';
import { getTaipeiHour, getTaipeiToday } from '../_lib/time.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  try {
    const auth = await authenticateLiffRequest(req, res);
    if (!auth) return;

    const { user } = auth;
    const receiverId = String(req.body?.receiver_id || '').trim();
    const actionType = req.body?.action_type === 'nudge' ? 'nudge' : 'cheer';

    if (!receiverId) {
      res.status(400).json({ error: '缺少接收者 ID' });
      return;
    }

    const isDemoPartner = receiverId.startsWith('U_DEMO_');
    if (actionType === 'nudge' && !isDemoPartner && getTaipeiHour() < 20) {
      res.status(400).json({
        error: '「輕輕拍拍」於每日晚間 20:00 後開放，白天先讓夥伴自在生活喔！（虛擬體驗夥伴則全天開放測試）'
      });
      return;
    }

    const supabase = getSupabase();
    const todayStr = getTaipeiToday();

    // 確認雙方確為已綁定好友
    const { data: link } = await supabase
      .from('friendships')
      .select('id')
      .eq('user_id', user.line_user_id)
      .eq('friend_id', receiverId)
      .maybeSingle();

    if (!link) {
      res.status(403).json({ error: '尚未綁定為共好夥伴，無法送出通知' });
      return;
    }

    // 寫入節流紀錄表（唯一約束保證同一天同一動作只推播 1 次，節省 LINE Push 配額）
    const { error: logErr } = await supabase.from('cheer_logs').insert({
      sender_id: user.line_user_id,
      receiver_id: receiverId,
      action_type: actionType,
      action_date: todayStr
    });

    if (logErr) {
      if (logErr.code === '23505') {
        res.status(409).json({
          alreadySent: true,
          error: actionType === 'cheer' ? '今天已經送過給人歡喜囉！' : '今天已經輕輕拍過這位夥伴囉！'
        });
        return;
      }
      throw logErr;
    }

    const senderName = user.display_name || '你的共好夥伴';
    const messagePayload =
      actionType === 'cheer'
        ? {
            type: 'flex',
            altText: `${senderName} 送給你一份「給人歡喜」的溫暖祝福`,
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
                    text: '三好共好・給人歡喜',
                    size: 'xxs',
                    color: '#9B6B3F',
                    weight: 'bold'
                  },
                  {
                    type: 'text',
                    text: '收到一份溫暖掌聲',
                    weight: 'bold',
                    size: 'md',
                    color: '#4A3A2E',
                    margin: 'xs'
                  },
                  {
                    type: 'separator',
                    color: '#E8D4B0',
                    margin: 'md'
                  },
                  {
                    type: 'text',
                    text: `你的共好夥伴〔${senderName}〕看見你今天點亮了三好徽章，特地送上一份溫暖掌聲與祝福。`,
                    size: 'sm',
                    color: '#4A4238',
                    wrap: true,
                    margin: 'md'
                  }
                ]
              },
              footer: {
                type: 'box',
                layout: 'vertical',
                backgroundColor: '#FAF5EC',
                paddingAll: '12px',
                contents: [
                  {
                    type: 'button',
                    style: 'primary',
                    color: '#9B6B3F',
                    height: 'sm',
                    action: {
                      type: 'uri',
                      label: '查看共好夥伴動態',
                      uri: getLiffUrl('/friends')
                    }
                  }
                ]
              }
            }
          }
        : {
            type: 'flex',
            altText: `${senderName} 輕輕拍了拍你，邀請你一起點亮今天的善念`,
            contents: {
              type: 'bubble',
              size: 'kilo',
              body: {
                type: 'box',
                layout: 'vertical',
                backgroundColor: '#EDF2E7',
                paddingAll: '20px',
                spacing: 'sm',
                contents: [
                  {
                    type: 'text',
                    text: '晚間共好・溫柔提醒',
                    size: 'xxs',
                    color: '#4F6B47',
                    weight: 'bold'
                  },
                  {
                    type: 'text',
                    text: '夥伴輕輕拍了拍你',
                    weight: 'bold',
                    size: 'md',
                    color: '#3F5137',
                    margin: 'xs'
                  },
                  {
                    type: 'separator',
                    color: '#C3CFBB',
                    margin: 'md'
                  },
                  {
                    type: 'text',
                    text: `〔${senderName}〕正在等你一起點亮今天的善念。花一點時間記下一件今天的小確幸吧。`,
                    size: 'sm',
                    color: '#4A4238',
                    wrap: true,
                    margin: 'md'
                  }
                ]
              },
              footer: {
                type: 'box',
                layout: 'vertical',
                backgroundColor: '#EDF2E7',
                paddingAll: '12px',
                contents: [
                  {
                    type: 'button',
                    style: 'primary',
                    color: '#4F6B47',
                    height: 'sm',
                    action: {
                      type: 'uri',
                      label: '立即寫今日感恩',
                      uri: getOaMessageUrl('我想寫今天的感恩日記')
                    }
                  }
                ]
              }
            }
          };

    // 若對象是虛擬體驗夥伴（U_DEMO_ 開頭），直接回傳成功，不呼叫真實 LINE Push API
    if (receiverId.startsWith('U_DEMO_')) {
      res.status(200).json({
        ok: true,
        pushDelivered: true,
        message: actionType === 'cheer' ? '已送出「給人歡喜」暖心通知' : '已輕輕拍拍提醒夥伴'
      });
      return;
    }

    const pushResult = await pushMessage(receiverId, messagePayload);
    if (!pushResult.ok) {
      res.status(200).json({
        ok: true,
        pushDelivered: false,
        message: '已記錄你的心意（目前 LINE 推播通道暫時受限）'
      });
      return;
    }

    res.status(200).json({
      ok: true,
      pushDelivered: true,
      message: actionType === 'cheer' ? '已送出「給人歡喜」暖心通知' : '已輕輕拍拍提醒夥伴'
    });
  } catch (err) {
    console.error('/api/liff/cheer error:', err);
    res.status(500).json({ error: '送出互動通知失敗，請稍後再試' });
  }
}
