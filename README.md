# Closet+

Languages: [中文](#中文) | [日本語](#日本語) | [English](#english)

## 中文

Closet+ 是一个移动端优先的数字衣橱与二手服饰交易应用。用户可以管理自己的衣物、记录穿着次数、搭配造型、发布和收藏二手商品、在商品页留言，并在英文、简体中文、日文界面之间切换。

产品和技术说明分别见以下文档。

- [PRODUCT.md](PRODUCT.md): 产品介绍、目标用户、核心功能与体验原则
- [TECHNICAL.md](TECHNICAL.md): 系统架构、前后端模块、数据库、部署与开发运行方式

### 功能范围

- 账号登录、注册、验证码登录和验证码注册
- 衣橱列表、衣物新增、编辑、删除、评分、穿着次数记录
- 单件衣物详情查看，并可将衣物加入搭配或发布到市场
- 搭配创建、保存和删除
- 二手市场列表、详情、收藏和商品留言
- 个人资料、头像、性别、生日、地址编辑
- 会员信息展示，免费与高级会员容量限制
- 多语言设置，支持 English、简体中文、日本語
- 响应式网页、Capacitor Android 和可选的 AI 穿搭建议

### 技术栈

[Cloudflare 测试站](https://digitalcloset-staging.kaxixi.workers.dev/) 使用 `migration/cloudflare` 分支，仅使用合成账号。生产切换尚未完成。

|层次|当前实现|
|---|---|
|网页与 Android|React、TypeScript、Vite、React Router、Tailwind CSS、Capacitor|
|托管与 API|Workers Static Assets 托管网页，Cloudflare Python Workers 通过 ASGI 运行 FastAPI|
|数据与图片|D1（SQLite）保存业务记录和会话摘要，私有 R2 存放上传的图片|
|AI Stylist|可选的 Workers AI（GPT-OSS-20B）。部署时无法确认 Workers Free 就关闭 AI|
|测试与交付|Vitest、Testing Library、Playwright、Lighthouse CI、Python unittest、GitHub Actions、Wrangler|

[旧版回退环境](docs/render.md) 保留 Render、PostgreSQL 和 GitHub Pages。Docker Compose 与 Caddy 用于旧版自托管。

### 仓库结构

```text
digitalcloset/
├── frontend/              # React + Vite 客户端与 Android Capacitor 工程
├── cloudflare/            # Python Worker, D1 migrations, Wrangler
├── backend/               # FastAPI API、routers、services、数据库初始化
├── docs/                  # 细分设计、接口、数据库和任务文档
├── docker-compose.yml     # 本地或服务器 Docker 编排
├── Dockerfile.web         # Web 静态资源与 Caddy 入口
├── render.yaml            # Render 后端部署配置
├── PRODUCT.md             # 产品介绍
├── TECHNICAL.md           # 系统架构介绍
└── README.md              # 项目入口
```

### 本地运行

使用 Node.js 24、Python 3.13 和 uv。按[本地 Worker 指南](docs/backend.md#本地-worker)构建网页、应用三份本地迁移并启动 Wrangler。打开 [应用](http://127.0.0.1:8787/) 或 [Swagger](http://127.0.0.1:8787/docs)。[前端开发](docs/frontend.md)说明热更新代理和 Android 构建。

### 常用文档

- [docs/PROJECT.md](docs/PROJECT.md) · [Cloudflare](docs/cloudflare-migration.md) · [AI Stylist](docs/cloudflare-migration.md#ai-stylist)
- [docs/api.md](docs/api.md): API 文档
- [docs/database.md](docs/database.md): 数据库说明
- [docs/frontend.md](docs/frontend.md): 前端说明
- [docs/backend.md](docs/backend.md): 后端说明
- [docs/CODE_MAP.md](docs/CODE_MAP.md): 代码地图
- [docs/TASK.md](docs/TASK.md): 任务记录

### 测试

浏览器检查需要 Chrome。先在独立的本地环境中启动 Worker，再从仓库根目录执行以下命令。

```sh
cd frontend
npm run lint
npm run typecheck
npm run test
npm run build:browser
npm run test:e2e
npm run test:lhci
cd ../cloudflare
CLOSET_LOCAL_WORKER_URL=http://127.0.0.1:8787 uv run python ../.github/scripts/run_tests.py
```

## 日本語

Closet+ は、モバイルファーストのデジタルクローゼット兼セカンドハンド衣類マーケットプレイスです。ユーザーは衣類の管理、着用回数の記録、コーディネート作成、中古商品の出品、商品のお気に入り登録、メッセージのやり取りを行えます。UI は English、簡体中文、日本語に対応しています。

このリポジトリの説明は、2 つの独立したドキュメントに分かれています。

- [PRODUCT.md](PRODUCT.md): プロダクト概要、対象ユーザー、主要機能、体験方針
- [TECHNICAL.md](TECHNICAL.md): システム構成、フロントエンド、バックエンド、データベース、開発とデプロイ

### 機能範囲

- アカウントのログイン、登録、認証コードログイン、認証コード登録
- クローゼット一覧、衣類の追加、編集、削除、評価、着用回数の記録
- 衣類詳細の表示、コーディネートへの追加、マーケットへの出品
- コーディネートの作成、保存、削除
- セカンドハンド商品の一覧、詳細、お気に入り、商品メッセージ
- プロフィール、アバター、性別、誕生日、住所の編集
- 会員情報の表示、無料会員とプレミアム会員の容量制限
- 多言語設定: English、簡体中文、日本語
- レスポンシブ Web、Capacitor Android、任意の AI コーデ提案

### 技術スタック

[Cloudflare 検証環境](https://digitalcloset-staging.kaxixi.workers.dev/) は `migration/cloudflare` ブランチを使用します。テスト用アカウントのみ使用してください。本番への切り替えは未実施です。

|領域|実装|
|---|---|
|Web と Android|React、TypeScript、Vite、React Router、Tailwind CSS、Capacitor|
|配信と API|Workers Static Assets で Web を配信し、Cloudflare Python Workers 上で ASGI 経由で FastAPI を実行|
|データと画像|D1（SQLite）に業務データとセッショントークンのハッシュを保存。アップロード画像は非公開の R2 に保存|
|AI Stylist|Workers AI（GPT-OSS-20B）は任意。デプロイ時に Workers Free を確認できない場合は無効|
|テストと配信|Vitest、Testing Library、Playwright、Lighthouse CI、Python unittest、GitHub Actions、Wrangler|

[旧環境](docs/render.md) の Render、PostgreSQL、GitHub Pages は切り戻し用に維持します。旧版のセルフホスティングには Docker Compose と Caddy を使用します。

### リポジトリ構成

```text
digitalcloset/
├── frontend/              # React + Vite クライアントと Android Capacitor プロジェクト
├── cloudflare/            # Python Worker, D1 migrations, Wrangler
├── backend/               # FastAPI API、routers、services、DB 初期化
├── docs/                  # 詳細設計、API、DB、タスク関連ドキュメント
├── docker-compose.yml     # ローカルまたはサーバー向け Docker 構成
├── Dockerfile.web         # Web 静的ファイルと Caddy エントリ
├── render.yaml            # Render バックエンド設定
├── PRODUCT.md             # プロダクト紹介
├── TECHNICAL.md           # システム構成
└── README.md              # プロジェクト入口
```

### ローカル実行

Node.js 24、Python 3.13、uv を用意します。[Worker の手順](docs/backend.md#本地-worker)に従って Web をビルドし、ローカルの D1 に 3 件のマイグレーションを適用して Wrangler を起動します。[アプリ](http://127.0.0.1:8787/) と [Swagger](http://127.0.0.1:8787/docs) を確認できます。Vite と Android は[フロントエンド手順](docs/frontend.md)を参照してください。

### 関連ドキュメント

- [docs/PROJECT.md](docs/PROJECT.md) · [Cloudflare](docs/cloudflare-migration.md) · [AI Stylist](docs/cloudflare-migration.md#ai-stylist)
- [docs/api.md](docs/api.md): API ドキュメント
- [docs/database.md](docs/database.md): データベース説明
- [docs/frontend.md](docs/frontend.md): フロントエンド説明
- [docs/backend.md](docs/backend.md): バックエンド説明
- [docs/CODE_MAP.md](docs/CODE_MAP.md): コードマップ
- [docs/TASK.md](docs/TASK.md): タスク記録

### テスト

ブラウザーのテストには Chrome が必要です。隔離したローカル Worker を起動し、リポジトリのルートから実行します。

```sh
cd frontend
npm run lint
npm run typecheck
npm run test
npm run build:browser
npm run test:e2e
npm run test:lhci
cd ../cloudflare
CLOSET_LOCAL_WORKER_URL=http://127.0.0.1:8787 uv run python ../.github/scripts/run_tests.py
```

## English

Closet+ is a mobile-first digital wardrobe and second-hand clothing marketplace. Users can manage clothing items, track wear counts, build outfits, list second-hand items, favorite marketplace listings, exchange listing messages, and switch between English, Simplified Chinese, and Japanese.

This repository separates documentation into two main topics:

- [PRODUCT.md](PRODUCT.md): product overview, target users, core features, and experience principles
- [TECHNICAL.md](TECHNICAL.md): system architecture, frontend and backend modules, database, deployment, and development workflow

### Feature Scope

- Account login, registration, code login, and code registration
- Closet list, item creation, editing, deletion, rating, and wear count tracking
- Item detail view with actions to add items to outfits or list them in the marketplace
- Outfit creation, saving, and deletion
- Second-hand marketplace list, detail view, favorites, and listing messages
- Profile, avatar, gender, birthday, and address editing
- Membership information with free and premium capacity limits
- Language settings for English, Simplified Chinese, and Japanese
- Responsive web and Capacitor Android clients with optional AI outfit suggestions

### Tech Stack

[Cloudflare staging](https://digitalcloset-staging.kaxixi.workers.dev/) tracks `migration/cloudflare`. Use synthetic accounts only. Production cutover is pending.

|Layer|Implementation|
|---|---|
|Web and Android|React, TypeScript, Vite, React Router, Tailwind CSS and Capacitor|
|Hosting and API|Workers Static Assets serves the web build. Cloudflare Python Workers runs FastAPI through ASGI.|
|Data and media|D1 (SQLite) stores records and session token hashes. Private R2 stores uploaded images.|
|AI Stylist|Optional Workers AI (GPT-OSS-20B). Deployment disables AI if it cannot verify Workers Free.|
|Testing and delivery|Vitest, Testing Library, Playwright, Lighthouse CI, Python unittest, GitHub Actions and Wrangler|

Keep [Render](docs/render.md), PostgreSQL and GitHub Pages for rollback. Docker Compose and Caddy support the legacy self-hosted setup.

### Repository Structure

```text
digitalcloset/
├── frontend/              # React + Vite client and Android Capacitor project
├── cloudflare/            # Python Worker, D1 migrations, Wrangler
├── backend/               # FastAPI API, routers, services, and DB initialization
├── docs/                  # Detailed API, database, frontend, backend, and task docs
├── docker-compose.yml     # Local or server Docker orchestration
├── Dockerfile.web         # Web static assets and Caddy entrypoint
├── render.yaml            # Render backend configuration
├── PRODUCT.md             # Product overview
├── TECHNICAL.md           # System architecture
└── README.md              # Project entrypoint
```

### Local development

Use Node.js 24, Python 3.13 and uv. Follow the [local Worker guide](docs/backend.md#本地-worker) to build the web client, apply all three local migrations and start Wrangler. Open the [app](http://127.0.0.1:8787/) or [Swagger](http://127.0.0.1:8787/docs). See [frontend setup](docs/frontend.md) for Vite proxy and Android builds.

### Common Docs

- [docs/PROJECT.md](docs/PROJECT.md) · [Cloudflare](docs/cloudflare-migration.md) · [AI Stylist](docs/cloudflare-migration.md#ai-stylist)
- [docs/api.md](docs/api.md): API documentation
- [docs/database.md](docs/database.md): database notes
- [docs/frontend.md](docs/frontend.md): frontend notes
- [docs/backend.md](docs/backend.md): backend notes
- [docs/CODE_MAP.md](docs/CODE_MAP.md): code map
- [docs/TASK.md](docs/TASK.md): task log

### Tests

Browser checks require Chrome. Start an isolated local Worker first, then run these commands from the repository root.

```sh
cd frontend
npm run lint
npm run typecheck
npm run test
npm run build:browser
npm run test:e2e
npm run test:lhci
cd ../cloudflare
CLOSET_LOCAL_WORKER_URL=http://127.0.0.1:8787 uv run python ../.github/scripts/run_tests.py
```
