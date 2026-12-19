# Closet+ System Architecture

[中文](#中文) · [日本語](#日本語) · [English](#english) · [Project index](docs/PROJECT.md)

## Cloudflare staging · migration/cloudflare

```mermaid
flowchart TD
    Web[Browser] -->|HTTPS| W[Cloudflare Python Worker]
    Android[Capacitor Android] -->|HTTPS API| W
    W -->|Web| A[Workers Static Assets]
    W -->|ASGI| API[FastAPI]
    API -->|DB| D1[(D1 / SQLite)]
    API -->|IMAGES| R2[Private R2]
    API -.->|Optional AI binding| AI[Workers AI / GPT-OSS-20B]
```

|模块 / 領域 / Layer|依赖 / 依存関係 / Stack|依据 / 参照 / Source|
|---|---|---|
|Web|React 18.3.1 · React Router 7.18.7 · TypeScript 6.0.2 · Vite 6.4.6 · Tailwind CSS 4.1.12|[package-lock.json](frontend/package-lock.json)|
|UI|Radix UI · Lucide React · Sonner|[package.json](frontend/package.json)|
|Android|Capacitor 8.7.1 · Gradle · min SDK 24 · target SDK 36|[Capacitor](frontend/capacitor.config.json) · [SDK](frontend/android/variables.gradle)|
|Worker|Python ≥ 3.13 · FastAPI 0.163.2 · Starlette 1.10.0 · Pydantic 2.14.4|[pyproject.toml](cloudflare/pyproject.toml) · [uv.lock](cloudflare/uv.lock)|
|Storage|D1 · private R2|[Bindings](cloudflare/wrangler.jsonc) · [SQL](cloudflare/migrations/)|
|AI Stylist|Workers AI · GPT-OSS-20B|[Deployment check](cloudflare/scripts/staging_config.py) · [Usage limits](docs/backend.md#ai-stylist)|
|Tests|Vitest · Testing Library · Playwright · Lighthouse CI · Python unittest|[CI](.github/workflows/ci.yml) · [Worker tests](cloudflare/tests/)|
|CI/CD|GitHub Actions · uv · pywrangler · Gitleaks · npm audit · pip-audit|[Quality gate](.github/workflows/quality-gate.yml) · [Staging](.github/workflows/cloudflare.yml)|

## 中文

### 架构总览

[测试站](https://digitalcloset-staging.kaxixi.workers.dev/)供合成账号使用。生产切换尚未完成。Vite 构建的网页位于 `frontend/dist`。[Worker 入口](cloudflare/src/main.py)先处理 HTTPS，再把 API、健康检查和文档请求交给 FastAPI，其余页面由 Workers Static Assets 提供。

### 前端架构

1. [入口路由](frontend/src/app/components/auth/EntryRedirect.tsx)按本地会话选择 `/login` 或 `/profile`。[账号检查](frontend/src/app/components/auth/AccountDataGate.tsx)在摘要加载时显示骨架屏，防止露出其他账号资料。
2. [共享状态](frontend/src/app/app-data.tsx)先请求 `/api/data/summary`。[模块加载器](frontend/src/app/components/auth/ScopeDataGate.tsx)按页面加载衣柜与穿搭、市场或消息。衣柜和市场每页最多 100 条，首次进入相应模块时连续加载到末页。同一会话复用已加载数据和进行中的请求。
3. [API 客户端](frontend/src/app/api.ts)在测试站使用同源路径。Android 通过 CapacitorHttp 访问构建时指定的 `VITE_NATIVE_API_BASE_URL`。切换服务地址后需重新打包。详情见[前端指南](docs/frontend.md)。

### 后端与数据

[认证模块](cloudflare/src/security.py)使用 Web Crypto PBKDF2-SHA256 及随机盐。后端验证 Bearer 会话，D1 仅保存令牌摘要和过期时间。私人资源按会话中的用户身份校验归属。验证码为测试模拟，生产前须接入真实验证。

D1 通过参数化 SQL 访问，三份[显式迁移](docs/database.md)定义 17 张应用表。客户端可上传 JPEG 数据 URL，Worker 将上传图片写入私有 R2，D1 记录对象键。读取时验证权限，列表按需加载缩略图。私人接口使用 `private, no-store`。

### API 与 AI

[接口索引](docs/api.md)覆盖认证、衣物、市场、穿搭、消息、个人资料、设置和会员。`/api/bootstrap` 供旧客户端使用。AI 提问走 `POST /api/chat/stylist`，商品留言独立存储。部署时无法确认 Workers Free 就不绑定 AI。D1 在调用前预占次数，每个 UTC 日每人最多 10 次、当前测试站最多 60 次。[部署记录](docs/TASK.md)区分代码可用与实际启用状态。

### 部署与本地开发

推送到 `migration/cloudflare` 后，GitHub Actions 检查测试、类型、安全和发布阻断项。满足[部署条件](docs/cloudflare-migration.md)后，工作流构建网页，向已初始化的测试库应用 0002、0003，再部署 Worker。新迁移须显式加入流程。

按[本地指南](docs/backend.md#本地-worker)启动 Wrangler。从仓库根目录运行 `docker compose up --build` 启动的是旧版 Caddy、FastAPI 和 PostgreSQL。保留 Render 和 GitHub Pages 供回退。Cloudflare 运行时无需 Netlify 或 Supabase。

## 日本語

### アーキテクチャ概要

[検証環境](https://digitalcloset-staging.kaxixi.workers.dev/)ではテスト用アカウントのみ使用します。本番への切り替えは未実施です。[Worker](cloudflare/src/main.py) が HTTPS を確認し、API、ヘルスチェック、ドキュメントを ASGI 経由で FastAPI に渡します。Workers Static Assets は Vite の出力先 `frontend/dist` から Web 画面を配信します。

### フロントエンド構成

1. [初期ルート](frontend/src/app/components/auth/EntryRedirect.tsx)は保存済みセッションに応じて `/login` または `/profile` に遷移します。アカウント情報の確認中はスケルトンを表示します。
2. [共有状態](frontend/src/app/app-data.tsx)は最初に `/api/data/summary` を取得します。[画面ごとの読み込み](frontend/src/app/components/auth/ScopeDataGate.tsx)でクローゼットとコーデ、マーケット、メッセージを取得します。クローゼットとマーケットは初回表示時に最大 100 件ずつ最終ページまで読み込み、同じセッションでは取得済みデータと処理中のリクエストを再利用します。
3. [API クライアント](frontend/src/app/api.ts)は Web で同一オリジンを使用します。Android は CapacitorHttp と `VITE_NATIVE_API_BASE_URL` を使用し、接続先の変更後は再ビルドが必要です。[フロントエンド手順](docs/frontend.md)を参照してください。

### バックエンドとデータ

[パスワード処理](cloudflare/src/security.py)は Web Crypto の PBKDF2-SHA256 と個別のランダムソルトを使用します。D1 にトークンのハッシュと期限を保存し、サーバーは Bearer トークンとリソースの所有権を検証します。検証用の模擬認証コードは本番前に置き換える必要があります。

D1 はパラメーター化した SQL と [3 件のマイグレーション](docs/database.md)を使用し、アプリ用のテーブルは 17 個です。JPEG データ URL で受け取った画像は非公開の R2 に保存し、D1 にキーを記録します。権限を確認してサムネイルを遅延読み込みします。個人データの API は `private, no-store` を返します。

### API と AI

[API 一覧](docs/api.md)は認証、衣類、マーケット、コーデ、メッセージ、プロフィール、設定、会員情報を扱います。`/api/bootstrap` は旧クライアント向けです。`POST /api/chat/stylist` は商品コメントと独立しています。デプロイ時に Workers Free を確認できない場合、AI を無効にします。D1 で呼び出し前に回数を確保し、UTC 日ごとに 1 人 10 回、検証環境全体で 60 回までとします。[稼働記録](docs/TASK.md)を参照してください。

### デプロイとローカル開発

`migration/cloudflare` への push でテスト、型、安全性、リリース阻止項目を確認します。[条件](docs/cloudflare-migration.md)を満たすと、GitHub Actions が Web をビルドし、初期化済みの検証用 D1 に 0002 と 0003 を適用して Worker をデプロイします。新しい移行は明示的に追加します。

Wrangler の起動は[ローカル手順](docs/backend.md#本地-worker)を参照してください。`docker compose up --build` は旧版の Caddy、FastAPI、PostgreSQL を起動します。Render と GitHub Pages は切り戻し用です。Cloudflare での実行に Netlify や Supabase は不要です。

## English

### Architecture overview

[Staging](https://digitalcloset-staging.kaxixi.workers.dev/) uses synthetic accounts. Production cutover is pending. The [Worker entry point](cloudflare/src/main.py) checks HTTPS, then passes API, health and documentation routes to FastAPI via ASGI. Workers Static Assets serves the Vite output from `frontend/dist`.

### Frontend architecture

1. The [entry route](frontend/src/app/components/auth/EntryRedirect.tsx) chooses `/login` or `/profile` based on the saved session. The [account gate](frontend/src/app/components/auth/AccountDataGate.tsx) shows a skeleton while checking the account.
2. [Shared state](frontend/src/app/app-data.tsx) loads `/api/data/summary` first. The [route gate](frontend/src/app/components/auth/ScopeDataGate.tsx) loads closet and outfits, marketplace or messages on demand. Closet and marketplace each fetch up to 100 rows per page through the last page on first use. The session reuses loaded data and in-flight requests.
3. The [API client](frontend/src/app/api.ts) uses same-origin URLs on staging. Android uses CapacitorHttp and the build-time `VITE_NATIVE_API_BASE_URL`. Rebuild after changing the origin. See [frontend setup](docs/frontend.md).

### Backend and storage

[Password handling](cloudflare/src/security.py) uses Web Crypto PBKDF2-SHA256 with independent random salts. D1 stores session token hashes and expiry times. The server verifies Bearer tokens and checks ownership of private resources. Replace simulated code delivery before production.

Parameterized SQL accesses 17 application tables defined by [three D1 migrations](docs/database.md). The Worker accepts JPEG data URLs, stores uploads in private R2 and records object keys in D1. Lists lazy-load thumbnails through permission-checked routes. Private API responses use `private, no-store`.

### API and AI

The [API index](docs/api.md) covers authentication, items, marketplace, outfits, messages, profile, settings and membership. Older clients can still call `/api/bootstrap`. The stylist uses `POST /api/chat/stylist` independently of listing messages. Deployment omits the AI binding if it cannot verify Workers Free. D1 reserves each call before inference, with limits of 10 per user and 60 across staging per UTC day. See [deployment history](docs/TASK.md) for activation status.

### Deployment and local development

A push to `migration/cloudflare` triggers tests, type checks, security scans and release blocker checks. When the [deployment conditions](docs/cloudflare-migration.md) are met, GitHub Actions builds the frontend, applies 0002 and 0003 to initialized staging D1 and deploys the Worker. Future migrations require explicit workflow changes.

Follow the [local Worker guide](docs/backend.md#本地-worker) to start Wrangler. Running `docker compose up --build` at the repository root starts the legacy Caddy, FastAPI and PostgreSQL stack. Keep Render and GitHub Pages for rollback. Cloudflare staging runs independently of Netlify and Supabase.
