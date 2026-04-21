# Closet+ System Architecture

Languages: [中文](#中文) | [日本語](#日本語) | [English](#english)

## 中文

### 架构总览

Closet+ 使用前后端分离架构：

- 前端负责移动端优先的应用界面、路由、交互状态和本地体验
- 后端负责认证、业务 API、数据读写和启动时数据库初始化
- PostgreSQL 负责持久化用户、衣物、市场、搭配、聊天和会员数据
- Docker Compose 可在本地或服务器上同时运行 Caddy、FastAPI 和 PostgreSQL

```text
User
  |
  v
React + Vite frontend
  |
  | /api/*
  v
FastAPI backend
  |
  v
PostgreSQL
```


### 前端架构

技术栈：

- React + TypeScript
- Vite
- React Router
- Tailwind CSS
- Capacitor Android
- Vitest + Testing Library

关键模块：

- `frontend/src/app/routes.tsx`: 页面路由和登录保护
- `frontend/src/app/App.tsx`: 应用入口组件
- `frontend/src/app/app-data.tsx`: 全局业务数据 Provider
- `frontend/src/app/api.ts`: API 请求封装，兼容 Web 和 Capacitor Native
- `frontend/src/app/auth.ts`: 登录态读写和用户标识
- `frontend/src/app/i18n.tsx`: 多语言状态和文案读取
- `frontend/src/app/components/screens/`: 主要页面组件
- `frontend/src/app/components/ui/`: 复用 UI 组件

前端数据流：

1. 登录成功后，本地保存用户会话
2. 受保护页面通过 `RequireAuth` 判断登录态
3. `AppDataProvider` 调用 `/api/bootstrap` 拉取当前用户的衣橱、市场、搭配、聊天、个人资料、设置和会员信息
4. 用户操作通过 `api.ts` 调用后端接口
5. 接口成功后前端更新本地状态，保持界面即时响应

API 基础地址：

- Web 环境默认使用相对路径 `/api/*`
- 浏览器部署可通过 `VITE_API_BASE_URL` 指定后端地址
- Capacitor Native 环境使用 `VITE_NATIVE_API_BASE_URL`，否则回退到 `VITE_API_BASE_URL`


### 后端架构

技术栈：

- FastAPI
- Python
- psycopg
- PostgreSQL
- Uvicorn

关键模块：

- `backend/main.py`: FastAPI 应用创建、CORS、router 注册、健康检查和 bootstrap API
- `backend/app/db.py`: PostgreSQL 连接、事务、查询和执行工具
- `backend/app/init_db.py`: 数据表创建、兼容性字段迁移和种子数据
- `backend/app/routers/`: API 路由层
- `backend/app/services/`: 业务逻辑层

Router 分层：

- `auth.py`: 登录、注册、验证码发送、验证码登录和验证码注册
- `items.py`: 衣物查询、新增、编辑、删除、穿着记录、评分和发布出售
- `marketplace.py`: 市场商品详情、收藏和商品留言
- `outfits.py`: 搭配创建和删除
- `chat.py`: 聊天消息创建
- `profile.py`: 个人资料和头像更新
- `settings.py`: 语言设置更新
- `membership.py`: 会员信息、开发环境升级和重置接口

受保护接口通过请求头 `X-Closet-User-Email` 定位当前用户。前端在登录后从本地会话读取邮箱，并由 `api.ts` 自动追加该请求头。


### 数据库架构

数据库使用 PostgreSQL。连接地址由 `DATABASE_URL` 提供，本地默认值为：

```text
postgresql://closetplus:closetplus@127.0.0.1:5432/closetplus
```

主要数据表：

- `users`: 用户账号、资料、头像和会员字段
- `verification_codes`: 邮箱或手机号验证码
- `settings`: 用户语言偏好
- `closet_items`: 衣橱衣物
- `marketplace_listings`: 二手市场商品
- `marketplace_favorites`: 用户收藏的市场商品
- `marketplace_messages`: 市场商品留言
- `outfits`: 搭配记录
- `outfit_items`: 搭配和衣物的关联
- `chat_messages`: 基础聊天消息

`backend/app/init_db.py` 会在应用启动时执行 `CREATE TABLE IF NOT EXISTS` 和必要的 `ALTER TABLE ADD COLUMN IF NOT EXISTS`，用于保持本地开发数据库兼容。


### API 结构

主要接口前缀：

- `/healthz`: 健康检查
- `/api/bootstrap`: 当前用户首屏数据
- `/api/auth/*`: 认证和验证码
- `/api/items/*`: 衣物管理
- `/api/marketplace/*`: 市场商品、收藏和留言
- `/api/outfits/*`: 搭配
- `/api/chat/*`: 聊天
- `/api/profile/*`: 个人资料
- `/api/settings/*`: 设置
- `/api/membership/*`: 会员

更细的接口说明见 [docs/api.md](docs/api.md)。


### 部署架构

`docker-compose.yml` 定义三个主要服务：

- `caddy`: 对外入口，服务构建后的前端静态文件，并代理 API 请求
- `backend`: FastAPI 后端服务
- `db`: PostgreSQL 16

持久化卷：

- `postgres_data`
- `caddy_data`
- `caddy_config`

启动：

```bash
docker compose up --build
```

访问：

- 应用入口: `http://localhost`
- PostgreSQL: `localhost:5432`

仓库还包含 Render 与 Netlify 相关配置：

- `render.yaml`: Render 后端 Blueprint
- `netlify.toml`: Netlify 前端配置


### CI/CD

GitHub Actions 工作流位于 `.github/workflows/`：

- `ci.yml`: 安装依赖、构建前端、检查后端入口模块、验证 Docker Compose 配置
- `deploy.yml`: CI 成功后通过 Tailscale 和 SSH 同步代码并执行 Docker Compose 部署
- `pages.yml`: GitHub Pages 相关构建发布流程


### 本地开发命令

```bash
cd frontend
npm install
npm run dev
```

```bash
cd frontend
npm run lint
npm run test
```

```bash
docker compose up db -d
pip install -r backend/requirements.txt
export DATABASE_URL=postgresql://closetplus:closetplus@127.0.0.1:5432/closetplus
uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```


## 日本語

### アーキテクチャ概要

Closet+ はフロントエンドとバックエンドを分離した構成です。

- フロントエンドはモバイルファーストの UI、ルーティング、インタラクション状態、ローカル体験を担当
- バックエンドは認証、業務 API、データ読み書き、起動時の DB 初期化を担当
- PostgreSQL はユーザー、衣類、マーケット、コーディネート、チャット、会員データを永続化
- Docker Compose により、Caddy、FastAPI、PostgreSQL をローカルまたはサーバー上でまとめて実行可能

```text
User
  |
  v
React + Vite frontend
  |
  | /api/*
  v
FastAPI backend
  |
  v
PostgreSQL
```


### フロントエンド構成

技術スタック：

- React + TypeScript
- Vite
- React Router
- Tailwind CSS
- Capacitor Android
- Vitest + Testing Library

主要モジュール：

- `frontend/src/app/routes.tsx`: ページルーティングとログイン保護
- `frontend/src/app/App.tsx`: アプリのエントリコンポーネント
- `frontend/src/app/app-data.tsx`: グローバル業務データ Provider
- `frontend/src/app/api.ts`: Web と Capacitor Native に対応した API ラッパー
- `frontend/src/app/auth.ts`: ログイン状態とユーザー識別子の管理
- `frontend/src/app/i18n.tsx`: 多言語状態と文言取得
- `frontend/src/app/components/screens/`: 主要画面コンポーネント
- `frontend/src/app/components/ui/`: 再利用 UI コンポーネント

フロントエンドのデータフロー：

1. ログイン成功後、ローカルにユーザーセッションを保存
2. 保護されたページは `RequireAuth` でログイン状態を確認
3. `AppDataProvider` が `/api/bootstrap` を呼び出し、現在ユーザーのクローゼット、マーケット、コーディネート、チャット、プロフィール、設定、会員情報を取得
4. ユーザー操作は `api.ts` 経由でバックエンド API を呼び出す
5. API 成功後、フロントエンドのローカル状態を更新し、画面を即時反映

API ベース URL：

- Web 環境ではデフォルトで相対パス `/api/*` を使用
- ブラウザ向けデプロイでは `VITE_API_BASE_URL` でバックエンド URL を指定可能
- Capacitor Native では `VITE_NATIVE_API_BASE_URL` を使用し、未設定の場合は `VITE_API_BASE_URL` にフォールバック


### バックエンド構成

技術スタック：

- FastAPI
- Python
- psycopg
- PostgreSQL
- Uvicorn

主要モジュール：

- `backend/main.py`: FastAPI アプリ作成、CORS、router 登録、ヘルスチェック、bootstrap API
- `backend/app/db.py`: PostgreSQL 接続、トランザクション、クエリ、実行ユーティリティ
- `backend/app/init_db.py`: テーブル作成、互換性用カラム追加、シードデータ
- `backend/app/routers/`: API ルーティング層
- `backend/app/services/`: 業務ロジック層

Router 構成：

- `auth.py`: ログイン、登録、認証コード送信、認証コードログイン、認証コード登録
- `items.py`: 衣類の取得、追加、編集、削除、着用記録、評価、出品
- `marketplace.py`: 商品詳細、お気に入り、商品メッセージ
- `outfits.py`: コーディネート作成と削除
- `chat.py`: チャットメッセージ作成
- `profile.py`: プロフィールとアバター更新
- `settings.py`: 言語設定更新
- `membership.py`: 会員情報、開発用アップグレード、リセット API

保護された API は `X-Closet-User-Email` リクエストヘッダーで現在ユーザーを特定します。フロントエンドはログイン後、ローカルセッションからメールアドレスを読み取り、`api.ts` が自動的にこのヘッダーを付与します。


### データベース構成

データベースは PostgreSQL です。接続文字列は `DATABASE_URL` から取得し、ローカルのデフォルト値は次の通りです。

```text
postgresql://closetplus:closetplus@127.0.0.1:5432/closetplus
```

主要テーブル：

- `users`: ユーザーアカウント、プロフィール、アバター、会員フィールド
- `verification_codes`: メールまたは電話番号の認証コード
- `settings`: ユーザー言語設定
- `closet_items`: クローゼット内の衣類
- `marketplace_listings`: セカンドハンド市場の商品
- `marketplace_favorites`: ユーザーのお気に入り商品
- `marketplace_messages`: 商品メッセージ
- `outfits`: コーディネート記録
- `outfit_items`: コーディネートと衣類の関連
- `chat_messages`: 基本チャットメッセージ

`backend/app/init_db.py` はアプリ起動時に `CREATE TABLE IF NOT EXISTS` と必要な `ALTER TABLE ADD COLUMN IF NOT EXISTS` を実行し、ローカル開発 DB の互換性を維持します。


### API 構成

主な API プレフィックス：

- `/healthz`: ヘルスチェック
- `/api/bootstrap`: 現在ユーザーの初期表示データ
- `/api/auth/*`: 認証と認証コード
- `/api/items/*`: 衣類管理
- `/api/marketplace/*`: マーケット商品、お気に入り、メッセージ
- `/api/outfits/*`: コーディネート
- `/api/chat/*`: チャット
- `/api/profile/*`: プロフィール
- `/api/settings/*`: 設定
- `/api/membership/*`: 会員

詳細な API 仕様は [docs/api.md](docs/api.md) を参照してください。


### デプロイ構成

`docker-compose.yml` は 3 つの主要サービスを定義します。

- `caddy`: 外部入口。ビルド済みフロントエンド静的ファイルを配信し、API リクエストをプロキシ
- `backend`: FastAPI バックエンドサービス
- `db`: PostgreSQL 16

永続化ボリューム：

- `postgres_data`
- `caddy_data`
- `caddy_config`

起動：

```bash
docker compose up --build
```

アクセス：

- アプリ入口: `http://localhost`
- PostgreSQL: `localhost:5432`

クラウド関連設定：

- `render.yaml`: Render バックエンド Blueprint
- `netlify.toml`: Netlify フロントエンド設定


### CI/CD

GitHub Actions ワークフローは `.github/workflows/` にあります。

- `ci.yml`: 依存関係のインストール、フロントエンドビルド、バックエンド入口モジュール検査、Docker Compose 設定検証
- `deploy.yml`: CI 成功後、Tailscale と SSH でコード同期し Docker Compose デプロイを実行
- `pages.yml`: GitHub Pages 関連のビルドと公開


### ローカル開発コマンド

```bash
cd frontend
npm install
npm run dev
```

```bash
cd frontend
npm run lint
npm run test
```

```bash
docker compose up db -d
pip install -r backend/requirements.txt
export DATABASE_URL=postgresql://closetplus:closetplus@127.0.0.1:5432/closetplus
uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```


## English

### Architecture Overview

Closet+ uses a separated frontend and backend architecture:

- The frontend owns the mobile-first UI, routing, interaction state, and local app experience
- The backend owns authentication, business APIs, data reads and writes, and database initialization on startup
- PostgreSQL persists users, closet items, marketplace data, outfits, chat, and membership data
- Docker Compose can run Caddy, FastAPI, and PostgreSQL together locally or on a server

```text
User
  |
  v
React + Vite frontend
  |
  | /api/*
  v
FastAPI backend
  |
  v
PostgreSQL
```


### Frontend Architecture

Tech stack:

- React + TypeScript
- Vite
- React Router
- Tailwind CSS
- Capacitor Android
- Vitest + Testing Library

Key modules:

- `frontend/src/app/routes.tsx`: page routing and auth protection
- `frontend/src/app/App.tsx`: application entry component
- `frontend/src/app/app-data.tsx`: global business data provider
- `frontend/src/app/api.ts`: API request wrapper for Web and Capacitor Native
- `frontend/src/app/auth.ts`: session and user identity helpers
- `frontend/src/app/i18n.tsx`: language state and translation lookup
- `frontend/src/app/components/screens/`: main screen components
- `frontend/src/app/components/ui/`: reusable UI components

Frontend data flow:

1. After login, the app stores the user session locally
2. Protected pages use `RequireAuth` to check the session
3. `AppDataProvider` calls `/api/bootstrap` to load the current user's closet, marketplace listings, outfits, chat, profile, settings, and membership data
4. User actions call backend APIs through `api.ts`
5. After successful API responses, the frontend updates local state so the UI responds immediately

API base URL:

- Web builds use relative `/api/*` paths by default
- Browser deployments can set `VITE_API_BASE_URL` for the backend origin
- Capacitor Native uses `VITE_NATIVE_API_BASE_URL`, falling back to `VITE_API_BASE_URL` when unset


### Backend Architecture

Tech stack:

- FastAPI
- Python
- psycopg
- PostgreSQL
- Uvicorn

Key modules:

- `backend/main.py`: FastAPI app setup, CORS, router registration, health check, and bootstrap API
- `backend/app/db.py`: PostgreSQL connection, transactions, query helpers, and execution utilities
- `backend/app/init_db.py`: table creation, compatibility column migration, and seed data
- `backend/app/routers/`: API routing layer
- `backend/app/services/`: business logic layer

Router layers:

- `auth.py`: login, registration, code sending, code login, and code registration
- `items.py`: item retrieval, creation, editing, deletion, wear tracking, rating, and resale listing
- `marketplace.py`: listing details, favorites, and listing messages
- `outfits.py`: outfit creation and deletion
- `chat.py`: chat message creation
- `profile.py`: profile and avatar updates
- `settings.py`: language preference updates
- `membership.py`: membership info, development upgrade, and reset endpoints

Protected endpoints identify the current user through the `X-Closet-User-Email` request header. After login, the frontend reads the email from the local session and `api.ts` attaches this header automatically.


### Database Architecture

The database engine is PostgreSQL. The connection string comes from `DATABASE_URL`, with this local default:

```text
postgresql://closetplus:closetplus@127.0.0.1:5432/closetplus
```

Main tables:

- `users`: account, profile, avatar, and membership fields
- `verification_codes`: email or phone verification codes
- `settings`: user language preference
- `closet_items`: wardrobe items
- `marketplace_listings`: second-hand marketplace listings
- `marketplace_favorites`: user marketplace favorites
- `marketplace_messages`: listing messages
- `outfits`: outfit records
- `outfit_items`: outfit-to-item relations
- `chat_messages`: basic chat messages

`backend/app/init_db.py` runs `CREATE TABLE IF NOT EXISTS` and required `ALTER TABLE ADD COLUMN IF NOT EXISTS` statements on startup to keep local development databases compatible.


### API Structure

Main API prefixes:

- `/healthz`: health check
- `/api/bootstrap`: initial current-user data
- `/api/auth/*`: authentication and verification codes
- `/api/items/*`: item management
- `/api/marketplace/*`: marketplace listings, favorites, and messages
- `/api/outfits/*`: outfits
- `/api/chat/*`: chat
- `/api/profile/*`: profile
- `/api/settings/*`: settings
- `/api/membership/*`: membership

See [docs/api.md](docs/api.md) for detailed API documentation.


### Deployment Architecture

`docker-compose.yml` defines three main services:

- `caddy`: public entrypoint that serves built frontend assets and proxies API requests
- `backend`: FastAPI backend service
- `db`: PostgreSQL 16

Persistent volumes:

- `postgres_data`
- `caddy_data`
- `caddy_config`

Start:

```bash
docker compose up --build
```

Access points:

- App entrypoint: `http://localhost`
- PostgreSQL: `localhost:5432`

Cloud deployment files:

- `render.yaml`: Render backend Blueprint
- `netlify.toml`: Netlify frontend configuration


### CI/CD

GitHub Actions workflows live in `.github/workflows/`:

- `ci.yml`: installs dependencies, builds the frontend, checks the backend entry module, and validates Docker Compose configuration
- `deploy.yml`: after CI succeeds, syncs code through Tailscale and SSH, then runs Docker Compose deployment
- `pages.yml`: GitHub Pages build and publish workflow


### Local Development Commands

```bash
cd frontend
npm install
npm run dev
```

```bash
cd frontend
npm run lint
npm run test
```

```bash
docker compose up db -d
pip install -r backend/requirements.txt
export DATABASE_URL=postgresql://closetplus:closetplus@127.0.0.1:5432/closetplus
uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```
