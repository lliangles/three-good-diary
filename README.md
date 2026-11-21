# 三好感恩共好日記（Three-Good Diary）

> **2026 佛光大學「三好 AI 創新應用競賽」｜大專組・B 類（AI 數位應用實作類）**  
> 一款運行於 LINE 官方帳號與 LIFF 的零門檻、隱私友善 AI 善念微日記，結合 Gemini 2.5 Flash 結構化語意分析、《佛光菜根譚》法語配對、視覺化三好成就月曆與雙軌社群共好機制。

---

## 目錄結構

```text
Three-Good Diary/
├── 執行架構與報名文件/       # 官方簡章、說明書/切結書原檔、架構書與繳交檢核清單
├── database/schema.sql       # Supabase PostgreSQL 5 張資料表與 RLS 建表腳本
├── data/quotes.json          # 40 句星雲大師《佛光菜根譚》精選法語與情境標籤庫
├── api/                      # Vercel Serverless Functions 後端
│   ├── webhook.js            # LINE Messaging Webhook（私訊/語音打卡、/demo、群組進度卡）
│   ├── liff/me.js            # 個人三好月曆、雷達圖、蓮花階段與週回顧資料
│   ├── liff/friends.js       # 共好夥伴邀請碼綁定與隱私燈號查詢（API 層隔離日記原文）
│   ├── liff/cheer.js         # 一鍵「給人歡喜」與晚間「輕輕拍拍」（每日節流控管）
│   └── cron/                 # 每日 20:00 提問與 21:00 活躍群組彙整推播
└── src/                      # Vue 3 + Vite + LINE LIFF SDK v2 前端網頁
```

---

## 快速啟動與部署步驟

### 步驟 1：本機預覽（免申請金鑰即可先看介面）

```bash
npm install
npm run dev
```

開啟 `http://localhost:5173/?demo=1`（或在 `.env` 設 `VITE_DEMO_MODE=true`），即可在一般瀏覽器體驗完整匿名預覽資料（三好月曆、4 階蓮花、雷達圖、每週圖卡下載、共好夥伴送暖）。

### 步驟 2：建立 Supabase 資料庫

1. 前往 [Supabase](https://supabase.com/) 建立免費專案。
2. 開啟 **SQL Editor → New query**，完整貼上並執行 `database/schema.sql`。
3. 至 **Project Settings → API** 記下 `Project URL`（`SUPABASE_URL`）與 `service_role` 金鑰（`SUPABASE_SERVICE_ROLE_KEY`）。

### 步驟 3：申請 Google Gemini API Key

1. 前往 [Google AI Studio](https://aistudio.google.com/apikey) 建立免費 API Key（`GEMINI_API_KEY`）。
2. 預設使用 `gemini-2.5-flash`（支援 Structured JSON Output 與語音打卡多模態分析）。

### 步驟 4：建立 LINE 官方帳號與 LIFF App

1. 至 [LINE Developers Console](https://developers.line.biz/console/) 建立同一個 Provider 下的兩個 Channel：
   * **Messaging API Channel**：取得 `Channel Secret`（`LINE_CHANNEL_SECRET`）、`Channel Access Token`（`LINE_CHANNEL_ACCESS_TOKEN`）與官方帳號基本 ID（`LINE_OA_BASIC_ID`，例：`@123abcde`）。
   * **LINE Login Channel**：記下 `Channel ID`（`LINE_LOGIN_CHANNEL_ID`），於 **LIFF** 分頁新增 1 個 LIFF App（Size 選 `Full`，Scopes 勾選 `profile`、`openid`），取得 `LIFF_ID`。
2. 在 Messaging API 設定頁中：
   * 開啟 **Use webhook**，Webhook URL 填入 `https://<你的Vercel網域>/api/webhook`。
   * 開啟 **Allow bot to join group chats**（啟用群組共好模式）。
   * 關閉系統預設的 **Auto-reply messages**。
3. 建議建立 3 格 Rich Menu：
   * 左格（Message）：`我想寫今天的感恩日記`
   * 中格（URI）：`https://liff.line.me/<你的LIFF_ID>`
   * 右格（URI）：`https://liff.line.me/<你的LIFF_ID>/friends`

### 步驟 5：一鍵部署至 Vercel

1. 將本專案 Push 到 GitHub，並於 [Vercel](https://vercel.com/) 匯入該 repo（Framework Preset：`Vite`）。
2. 至 Vercel 專案的 **Settings → Environment Variables**，參考 `.env.example` 填入所有前端（`VITE_*`）與後端環境變數（記得將 `VITE_DEMO_MODE` 設為 `false`）。
3. 部署完成後，將正式網址 `https://<你的Vercel網域>` 填回 LINE Login 的 **LIFF Endpoint URL**，並將 `https://<你的Vercel網域>/api/webhook` 填回 Messaging API 的 **Webhook URL** 按 Verify 驗證。

---

## 評審與測試指令一覽

* **私訊輸入 `/demo`**：自動載入過去 6 天模擬三好紀錄（連續 6 天），接著輸入任一句感恩文字或點 Quick Reply，即可立刻驗證「第 7 天里程碑法語卡解鎖」。
* **私訊輸入 `寫今日感恩`**：立即觸發暖心提問與 3 組 Quick Reply 快捷按鈕。
* **私訊傳送語音訊息**：由 Gemini 2.5 Flash 直接進行語音轉錄、三好分類與《佛光菜根譚》法語配對。
* **群組輸入 `加入共好`**：將已加好友的群組成員納入共好圈。
* **群組輸入 `今日進度`**：透過免費 Reply API 即時回覆動態進度條 Flex Message 卡片。
