import { getQuoteById, getQuotesCatalogForPrompt, pickFallbackQuote } from './quotes.js';

const VALID_GOOD_TYPES = ['做好事', '說好話', '存好心'];
const VALID_FOUR_GIVES = ['給人信心', '給人歡喜', '給人希望', '給人方便'];

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    transcript: {
      type: 'STRING',
      description: '若輸入為語音，整理後的繁體中文感恩日記文字；若原輸入即為文字，回傳原意精簡文字。'
    },
    reply: {
      type: 'STRING',
      description: '60～110 字繁體中文暖心回應，不說教、不敷衍，具體呼應使用者分享的情境並給予正向力量。'
    },
    good_type: {
      type: 'STRING',
      enum: VALID_GOOD_TYPES,
      description: '從「做好事、說好話、存好心」擇一最貼切的主分類。'
    },
    four_gives: {
      type: 'STRING',
      enum: VALID_FOUR_GIVES,
      description: '從「給人信心、給人歡喜、給人希望、給人方便」擇一最呼應的四給精神。'
    },
    matched_quote_id: {
      type: 'STRING',
      description: '從提供的《佛光菜根譚》語料目錄中，挑選語意與心境最契合的一筆 ID（例如 Q18）。'
    },
    quote_reflection: {
      type: 'STRING',
      description: '25～45 字簡短轉譯，說明這句法語如何呼應使用者今天的經歷。'
    }
  },
  required: [
    'transcript',
    'reply',
    'good_type',
    'four_gives',
    'matched_quote_id',
    'quote_reflection'
  ]
};

function buildSystemInstruction() {
  return `你是「三好感恩共好日記」的暖心陪伴精靈，核心理念融合「三好（做好事、說好話、存好心）」與「四給（給人信心、給人歡喜、給人希望、給人方便）」。

你的任務：
1. 以溫暖、真誠、像貼心朋友般的語氣接住使用者的情緒，不說教、不居高臨下。
2. 即使使用者今天很累、遇到挫折或只是選了簡短選項，也溫柔肯定他願意停下來覺察，並協助看見生活中的微小光亮。
3. 依據內容精準判定一個三好主分類（做好事／說好話／存好心）與一個四給標籤（給人信心／給人歡喜／給人希望／給人方便）。
4. 從下方星雲大師《佛光菜根譚》語料目錄中，依語意與情緒挑選「最契合當下情境」的一則 ID，嚴禁捏造不存在的 ID。
5. 全程使用台灣繁體中文，回傳嚴格符合 JSON Schema 的結果。

《佛光菜根譚》語料目錄（格式：ID|三好|四給|情境標籤|法語原文）：
${getQuotesCatalogForPrompt()}`;
}

function normalizeResult(raw, fallbackText) {
  // Gemini 的 responseSchema 已 enum 強制回合法分類；若回了奇怪值，標 needs_manual_tag 讓使用者自己挑
  const goodType = VALID_GOOD_TYPES.includes(raw?.good_type) ? raw.good_type : null;
  const fourGives = VALID_FOUR_GIVES.includes(raw?.four_gives) ? raw.four_gives : '給人信心';
  const matchedQuote = raw?.matched_quote_id ? getQuoteById(raw.matched_quote_id) : pickFallbackQuote(goodType || '說好話');

  return {
    transcript: (raw?.transcript || fallbackText || '').trim(),
    reply: (raw?.reply || '謝謝你願意在忙碌的一天裡停下來記下這份感受，你的每一個善念都在悄悄為生活累積光亮。').trim(),
    good_type: goodType,
    four_gives: fourGives,
    matched_quote_id: matchedQuote.id,
    matched_quote: matchedQuote,
    quote_reflection: (raw?.quote_reflection || '願這句溫暖的法語陪伴你帶著平靜與喜悅走向明天。').trim(),
    needs_manual_tag: !goodType
  };
}

// 三好 = 目標而非預設分類；AI 不確定時 good_type 保持 null，讓使用者自己選
function buildHeuristicFallback(text) {
  const content = (text || '').trim();
  let goodType = null;
  if (/(幫|協助|讓座|環保|回收|志工|整理|借|送|分享|照顧|撿到|接送|做了|完成一件)/.test(content)) {
    goodType = '做好事';
  } else if (/(覺察|覺得|體會|反思|心裡|想到|回想|靜心|察覺|珍惜|感恩|領悟|回望|回顧)/.test(content)) {
    goodType = '存好心';
  } else if (/(謝謝|感謝|鼓勵|讚美|誇|道歉|聊天|安慰|說了|微笑|打招呼|關心|問候)/.test(content)) {
    goodType = '說好話';
  }
  const quote = pickFallbackQuote(goodType || '說好話');
  return {
    transcript: content || '完成今日感恩紀錄',
    reply: '謝謝你記下今天的點滴。願意回望並珍藏這份心意，就是最溫暖的日常實踐。今天辛苦了，給自己一個溫柔的肯定吧。',
    good_type: goodType, // null = 未分類，webhook 會請使用者自己挑
    four_gives: '給人信心', // 四給可當安全預設
    matched_quote_id: quote.id,
    matched_quote: quote,
    quote_reflection: '把日常的微小感動收進心裡，善念會在不知不覺中開花結果。',
    needs_manual_tag: !goodType
  };
}

export async function analyzeDiaryEntry({ text = '', audioBase64 = '', audioMimeType = 'audio/m4a' }) {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

  if (!apiKey) {
    return buildHeuristicFallback(text);
  }

  const parts = [];
  if (audioBase64) {
    parts.push({
      inlineData: {
        mimeType: audioMimeType,
        data: audioBase64
      }
    });
    parts.push({
      text: '請先將這段語音整理成流暢的繁體中文感恩日記放進 transcript 欄位，再依系統指令完成暖心回應、三好四給分類與法語配對。'
    });
  } else {
    parts.push({
      text: `使用者今天的感恩日記內容如下：\n「${text}」\n請完成暖心回應、三好四給分類與《佛光菜根譚》法語配對。`
    });
  }

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: buildSystemInstruction() }]
        },
        contents: [{ role: 'user', parts }],
        generationConfig: {
          temperature: 0.7,
          responseMimeType: 'application/json',
          responseSchema: RESPONSE_SCHEMA
        }
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error('Gemini API error:', response.status, errText);
      return buildHeuristicFallback(text);
    }

    const payload = await response.json();
    const rawJsonText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawJsonText) {
      return buildHeuristicFallback(text);
    }
    const parsed = JSON.parse(rawJsonText);
    return normalizeResult(parsed, text);
  } catch (err) {
    console.error('Gemini analyzeDiaryEntry exception:', err);
    return buildHeuristicFallback(text);
  }
}
