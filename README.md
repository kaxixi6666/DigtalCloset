# Closet+

[Cloudflare staging](https://digitalcloset-staging.kaxixi.workers.dev/) runs on `migration/cloudflare`. Use synthetic accounts only. [Local Worker setup and tests](docs/backend.md) cover all D1 migrations. AI Stylist requires a [verified Workers Free deployment](docs/cloudflare-migration.md#ai-stylist). See [deployment gates](docs/cloudflare-migration.md) and [release status](docs/TASK.md). Production cutover is pending. Preserve Render, PostgreSQL and GitHub Pages for rollback.

Languages: [中文](#中文) | [日本語](#日本語) | [English](#english)

## 中文

Closet+ 是一个移动端优先的数字衣橱与二手服饰交易应用。用户可以管理自己的衣物、记录穿着次数、搭配造型、发布二手商品、收藏商品、聊天沟通，并在英文、简体中文、日文界面之间切换。

本仓库将说明文档拆成两个独立主题：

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
- Web 运行、Docker 部署、Capacitor Android 打包

### 技术栈

- Frontend: React, Vite, TypeScript, React Router, Tailwind CSS, Capacitor
- Cloudflare staging — Python Workers, FastAPI, D1, private R2, Workers Static Assets, GitHub Actions
- Legacy — FastAPI, psycopg, PostgreSQL, Docker Compose, Caddy, Render, GitHub Pages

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

### 本地运行（旧版 PostgreSQL）

```bash
cd frontend
npm install
npm run dev
```

```bash
docker compose up db -d
pip install -r backend/requirements.txt
: "${DATABASE_URL:?Set DATABASE_URL for local PostgreSQL first}"
export DATABASE_URL
uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```

完整 Docker 环境：

```bash
docker compose up --build
```

### 常用文档

- [docs/api.md](docs/api.md): API 文档
- [docs/database.md](docs/database.md): 数据库说明
- [docs/frontend.md](docs/frontend.md): 前端说明
- [docs/backend.md](docs/backend.md): 后端说明
- [docs/CODE_MAP.md](docs/CODE_MAP.md): 代码地图
- [docs/TASK.md](docs/TASK.md): 任务记录

### 测试

```bash
cd frontend
npm run lint
npm run test
```

```bash
cd backend
python ../.github/scripts/run_tests.py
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
- Web 実行、Docker デプロイ、Capacitor Android パッケージング

### 技術スタック

- Frontend: React, Vite, TypeScript, React Router, Tailwind CSS, Capacitor
- Cloudflare staging — Python Workers, FastAPI, D1, private R2, Workers Static Assets, GitHub Actions
- Legacy — FastAPI, psycopg, PostgreSQL, Docker Compose, Caddy, Render, GitHub Pages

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

### ローカル実行（旧 PostgreSQL 環境）

```bash
cd frontend
npm install
npm run dev
```

```bash
docker compose up db -d
pip install -r backend/requirements.txt
: "${DATABASE_URL:?Set DATABASE_URL for local PostgreSQL first}"
export DATABASE_URL
uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```

Docker 全体を起動：

```bash
docker compose up --build
```

### 関連ドキュメント

- [docs/api.md](docs/api.md): API ドキュメント
- [docs/database.md](docs/database.md): データベース説明
- [docs/frontend.md](docs/frontend.md): フロントエンド説明
- [docs/backend.md](docs/backend.md): バックエンド説明
- [docs/CODE_MAP.md](docs/CODE_MAP.md): コードマップ
- [docs/TASK.md](docs/TASK.md): タスク記録

### テスト

```bash
cd frontend
npm run lint
npm run test
```

```bash
cd backend
python ../.github/scripts/run_tests.py
```

## English

Closet+ is a mobile-first digital wardrobe and second-hand clothing marketplace. Users can manage clothing items, track wear counts, build outfits, list second-hand items, favorite marketplace listings, chat, and switch between English, Simplified Chinese, and Japanese.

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
- Web runtime, Docker deployment, and Capacitor Android packaging

### Tech Stack

- Frontend: React, Vite, TypeScript, React Router, Tailwind CSS, Capacitor
- Cloudflare staging — Python Workers, FastAPI, D1, private R2, Workers Static Assets, GitHub Actions
- Legacy — FastAPI, psycopg, PostgreSQL, Docker Compose, Caddy, Render, GitHub Pages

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

### Local Development (legacy PostgreSQL)

```bash
cd frontend
npm install
npm run dev
```

```bash
docker compose up db -d
pip install -r backend/requirements.txt
: "${DATABASE_URL:?Set DATABASE_URL for local PostgreSQL first}"
export DATABASE_URL
uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```

Run the full Docker stack:

```bash
docker compose up --build
```

### Common Docs

- [docs/api.md](docs/api.md): API documentation
- [docs/database.md](docs/database.md): database notes
- [docs/frontend.md](docs/frontend.md): frontend notes
- [docs/backend.md](docs/backend.md): backend notes
- [docs/CODE_MAP.md](docs/CODE_MAP.md): code map
- [docs/TASK.md](docs/TASK.md): task log

### Tests

```bash
cd frontend
npm run lint
npm run test
```

```bash
cd backend
python ../.github/scripts/run_tests.py
```
