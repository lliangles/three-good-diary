# 三好感恩共好日記（Three-Good Diary）

一款運行於 **LINE 官方帳號** 與 **LIFF** 的零門檻、隱私友善 AI 善念微日記。  
結合 **Google Gemini** 結構化語意分析與語音理解、《佛光菜根譚》／〈三好歌〉法語配對、視覺化三好成就月曆，以及不暴露日記原文的雙軌社群共好機制。

> 本專案為個人獨立開發之 2026 佛光大學「三好 AI 創新應用競賽」大專組參賽作品，現整理公開供參考與自架使用。

---

## 功能展示影片

[![三好感恩共好日記功能展示影片](assets/oa-cover.png)](https://youtu.be/NKl4voAdHlY)

> 點擊上方圖片或前往 [YouTube 觀看完整功能展示（2 分 47 秒）](https://youtu.be/NKl4voAdHlY)

---

## 核心特色

- **零門檻文字／語音打卡**：直接在 LINE 私訊傳送文字或語音，支援分段草稿輸入、心情自選與預覽確認，每天只要 30 秒即可完成紀錄。
- **AI 結構化語意分析與法語配對**：透過 Gemini Structured JSON Output 自動辨識「做好事、說好話、存好心」（或日常紀錄），並從 40 句精選法語庫配對情境法語。
- **視覺化成長回饋（LIFF）**：內建三好成就月曆、4 階蓮花成長視覺、三好雷達圖，並支援一鍵匯出每週感恩回顧圖卡。
- **隱私友善的雙軌共好機制**：
  - **個人共好夥伴**：透過邀請碼互加夥伴，API 層嚴格隔離日記原文，僅顯示今日完成燈號，並支援一鍵「給人歡喜」與晚間「輕輕拍拍」。
  - **群組共好圈**：支援 LINE 群組／多人聊天室共好打卡與動態進度條 Flex Message 卡片。
- **個人化每日提醒**：可在 LIFF 介面或私訊中開關每日提醒並自訂提醒時段（6–23 點，預設 20 點）。

---

## 操作流程與系統架構

### 使用者指南

![使用者指南](assets/user-guide-wide.png)

### 使用者旅程

![使用者旅程](assets/user-journey.png)

### 系統架構

```mermaid
flowchart TB
    subgraph Client["使用者端（LINE）"]
        Chat["LINE 官方帳號<br/>私訊文字／語音打卡、群組共好"]
        LIFF["LINE LIFF Web App<br/>Vue 3 + Vite（月曆／蓮花／雷達圖／共好夥伴）"]
    end

    subgraph Vercel["Vercel Serverless & Cron"]
        Webhook["/api/webhook<br/>狀態機、語音分流、Flex 卡片"]
        LiffAPI["/api/liff/*<br/>me / friends / cheer / settings"]
        Cron["/api/cron/*<br/>個人化每日提醒 & 晚間群組彙整"]
        Quotes[("data/quotes.json<br/>40 句精選法語語料")]
    end

    subgraph External["外部與雲端服務"]
        LINE["LINE Messaging API<br/>Reply / Push / Rich Menu"]
        Gemini["Google Gemini API<br/>語意分類、語音轉錄、法語配對"]
        Supabase[("Supabase PostgreSQL<br/>5 張資料表 + RLS")]
    end

    Chat <-->|"Webhook / Flex Message"| LINE
    LINE <-->|"POST /api/webhook"| Webhook
    LIFF <-->|"LINE ID Token 驗證"| LiffAPI

    Webhook -->|"文字／語音分析"| Gemini
    Webhook -->|"法語配對"| Quotes
    Webhook <-->|"讀寫日記與草稿"| Supabase

    LiffAPI <-->|"查詢統計與夥伴燈號"| Supabase
    Cron -->|"查詢排程與活躍群組"| Supabase
    Cron -->|"Push 推播"| LINE
```

---

## 技術棧

| 層級 | 技術 |
| --- | --- |
| **前端（LIFF Web App）** | Vue 3、Vite、Vue Router、Chart.js、html2canvas、LINE LIFF SDK v2 |
| **後端與排程** | Vercel Serverless Functions（Node.js ESM）、Vercel Cron Jobs |
| **資料庫** | Supabase PostgreSQL（含 Row Level Security） |
| **AI 服務** | Google Gemini API（Structured JSON Output + 語音多模態分析） |
| **對話介面** | LINE Messaging API（Webhook、Flex Message、Rich Menu） |

---

## 目錄結構

```text
Three-Good Diary/
├── api/                      # Vercel Serverless Functions 後端
│   ├── _lib/                 # LINE、Gemini、Supabase、Auth 與時間工具模組
│   ├── webhook.js            # LINE Messaging Webhook（私訊／語音打卡、/demo、群組進度卡）
│   ├── health.js             # 部署後環境與服務健康檢查端點
│   ├── liff/                 # LIFF 前端專用 API（me、friends、cheer、settings）
│   └── cron/                 # 個人化每日提醒推播與晚間活躍群組彙整推播
├── assets/                   # 架構圖、操作指南、Rich Menu 與品牌視覺素材（SVG／PNG）
├── data/quotes.json          # 40 句精選法語與情境標籤庫
├── database/                 # Supabase PostgreSQL 建表腳本與 Migration SQL
├── scripts/                  # Rich Menu 產生／部署、本機測試資料與 Webhook 重播腳本
├── shared/                   # 前後端共用設定與工具
└── src/                      # Vue 3 + Vite + LINE LIFF 前端程式碼
```

---

## 快速啟動與部署

### 1. 本機預覽（免申請金鑰即可瀏覽介面）

```bash
npm install
npm run dev
```

開啟 `http://localhost:5173/?demo=1`（或在 `.env` 設 `VITE_DEMO_MODE=true`），即可在瀏覽器體驗完整匿名範例資料（三好月曆、4 階蓮花、雷達圖、每週圖卡下載、共好夥伴送暖）。

> **提示**：LIFF 介面以手機版 LINE WebView 寬度設計，在瀏覽器建議使用行動裝置模擬檢視以獲得最佳排版效果。

若要在本機同步測試後端 Serverless API：另開終端機執行 `npm run dev:api`（需安裝 Vercel CLI 並在 `.env.local` 填好金鑰），Vite 會自動將 `/api/*` 代理至後端；執行 `npm run seed:local` 可寫入 2 位匿名測試使用者與 6 天範例日記。

### 2. 建立 Supabase 資料庫

1. 前往 [Supabase](https://supabase.com/) 建立專案。
2. 於 **SQL Editor → New query** 貼上並執行 [`database/schema.sql`](database/schema.sql)（若為舊版資料庫升級，請依需求執行 `database/migration-*.sql`）。
3. 至 **Project Settings → API** 取得 `Project URL`（`SUPABASE_URL`）與 `service_role` 金鑰（`SUPABASE_SERVICE_ROLE_KEY`）。

### 3. 申請 Google Gemini API Key

1. 前往 [Google AI Studio](https://aistudio.google.com/apikey) 建立 API Key（`GEMINI_API_KEY`）。
2. 專案預設使用輕量多模態模型（支援 Structured JSON Output 與語音分析），失敗時會自動切換備援模型。

### 4. 建立 LINE 官方帳號與 LIFF App

1. 至 [LINE Developers Console](https://developers.line.biz/console/) 於同一個 Provider 下建立兩個 Channel：
   - **Messaging API Channel**：取得 `Channel Secret`（`LINE_CHANNEL_SECRET`）、`Channel Access Token`（`LINE_CHANNEL_ACCESS_TOKEN`）與官方帳號基本 ID（`LINE_OA_BASIC_ID`）。
   - **LINE Login Channel**：取得 `Channel ID`（`LINE_LOGIN_CHANNEL_ID`），並於 **LIFF** 分頁新增 1 個 LIFF App（Size 選 `Full`，Scopes 勾選 `profile`、`openid`），取得 `LIFF_ID`。
2. 在 Messaging API 設定頁中：
   - 開啟 **Use webhook**，Webhook URL 設為 `https://<你的Vercel網域>/api/webhook`。
   - 開啟 **Allow bot to join group chats**（啟用群組共好模式）。
   - 關閉系統預設 **Auto-reply messages**。
3. 使用內建腳本一鍵建立並部署 3 格 Rich Menu（請先於 `.env.local` 填入 `LINE_CHANNEL_ACCESS_TOKEN` 與 `LIFF_ID`）：
   ```bash
   npm run setup:richmenu:image
   npm run setup:richmenu
   ```
   對應格子動作：
   - 左格（Message）：`我想寫今天的感恩日記`
   - 中格（URI）：`https://liff.line.me/<你的LIFF_ID>`
   - 右格（URI）：`https://liff.line.me/<你的LIFF_ID>/friends`

### 5. 部署至 Vercel 並執行健康檢查

1. 將專案匯入 [Vercel](https://vercel.com/)（Framework Preset 選 `Vite`）。
2. 參考 [`.env.example`](.env.example) 於 **Settings → Environment Variables** 填入所有環境變數（正式環境請將 `VITE_DEMO_MODE` 設為 `false`）。
3. 部署完成後，將正式網址填回 LINE Login 的 **LIFF Endpoint URL**，並驗證 Messaging API 的 **Webhook URL**。
4. 開啟 `https://<你的Vercel網域>/api/health`，可一次確認環境變數、Supabase 連線、Gemini API 與法語語料庫狀態（全部正常回傳 HTTP 200）。

---

## 內建指令與體驗模式

- **私訊輸入 `/demo`**：自動建立過去 6 天模擬三好紀錄與虛擬共好夥伴「晨光夥伴」（另可輸入邀請碼 `DEMO88` 綁定第 2 位虛擬夥伴「暖陽夥伴」），接著輸入任一句文字或語音打卡，即可體驗「第 7 天里程碑法語卡解鎖」。
- **私訊輸入 `寫今日感恩`**：觸發暖心提問與分段草稿流程（輸入片段 → 打「完成」→ 自選 1–5 心情 → 預覽卡片 → 確認儲存）。
- **私訊傳送語音訊息**：由 Gemini 進行語音轉文字、三好分類與法語配對，並進入心情選擇與預覽確認流程。
- **每日提醒設定**：於 LIFF「三好日曆」上方按鈕開關或選擇提醒時段（6–23 點），或直接私訊「開啟提醒／關閉提醒」。
- **群組輸入 `加入共好`**：將已加好友的群組成員納入該群組共好圈。
- **群組輸入 `/群組體驗`**：單人測試時一鍵加入 2 位虛擬夥伴並立即產生群組動態進度卡。
- **群組輸入 `今日進度`**：透過 Reply API 即時回覆群組當日共好進度卡片。
