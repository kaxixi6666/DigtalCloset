# 系统架构介绍

## 架构总览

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


## 前端架构

### 技术栈

- React + TypeScript
- Vite
- React Router
- Tailwind CSS
- Capacitor Android
- Vitest + Testing Library

### 关键模块

- `frontend/src/app/routes.tsx`: 页面路由和登录保护
- `frontend/src/app/App.tsx`: 应用入口组件
- `frontend/src/app/app-data.tsx`: 全局业务数据 Provider
- `frontend/src/app/api.ts`: API 请求封装，兼容 Web 和 Capacitor Native
- `frontend/src/app/auth.ts`: 登录态读写和用户标识
- `frontend/src/app/i18n.tsx`: 多语言状态和文案读取
- `frontend/src/app/components/screens/`: 主要页面组件
- `frontend/src/app/components/ui/`: 复用 UI 组件

### 前端数据流

1. 登录成功后，本地保存用户会话
2. 受保护页面通过 `RequireAuth` 判断登录态
3. `AppDataProvider` 调用 `/api/bootstrap` 拉取当前用户的衣橱、市场、搭配、聊天、个人资料、设置和会员信息
4. 用户操作通过 `api.ts` 调用后端接口
5. 接口成功后前端更新本地状态，保持界面即时响应

### API 基础地址

- Web 环境默认使用相对路径 `/api/*`
- 浏览器部署可通过 `VITE_API_BASE_URL` 指定后端地址
- Capacitor Native 环境使用 `VITE_NATIVE_API_BASE_URL`，否则回退到 `VITE_API_BASE_URL`


## 后端架构

### 技术栈

- FastAPI
- Python
- psycopg
- PostgreSQL
- Uvicorn

### 关键模块

- `backend/main.py`: FastAPI 应用创建、CORS、router 注册、健康检查和 bootstrap API
- `backend/app/db.py`: PostgreSQL 连接、事务、查询和执行工具
- `backend/app/init_db.py`: 数据表创建、兼容性字段迁移和种子数据
- `backend/app/routers/`: API 路由层
- `backend/app/services/`: 业务逻辑层

### Router 分层

- `auth.py`: 登录、注册、验证码发送、验证码登录和验证码注册
- `items.py`: 衣物查询、新增、编辑、删除、穿着记录、评分和发布出售
- `marketplace.py`: 市场商品详情、收藏和商品留言
- `outfits.py`: 搭配创建和删除
- `chat.py`: 聊天消息创建
- `profile.py`: 个人资料和头像更新
- `settings.py`: 语言设置更新
- `membership.py`: 会员信息、开发环境升级和重置接口

### 后端请求模式

受保护接口通过请求头 `X-Closet-User-Email` 定位当前用户。前端在登录后从本地会话读取邮箱，并由 `api.ts` 自动追加该请求头。


## 数据库架构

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


## API 结构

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


## 部署架构

### Docker Compose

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

设置真实域名时，可配置 `APP_DOMAIN`，Caddy 会作为统一入口处理 Web 和 API 流量。


## 云部署

仓库包含 Render 与 Netlify 相关配置：

- `render.yaml`: Render 后端 Blueprint
- `netlify.toml`: Netlify 前端配置

Render 后端要点：

- Root directory: `backend`
- Start command: `uvicorn main:app --host 0.0.0.0 --port $PORT`
- Health check path: `/healthz`
- 设置 `DATABASE_URL`
- 设置 `CORS_ALLOW_ORIGINS` 为前端部署域名

Netlify 前端要点：

- 设置 `VITE_API_BASE_URL` 为 Render 后端地址


## CI/CD

GitHub Actions 工作流位于 `.github/workflows/`：

- `ci.yml`: 安装依赖、构建前端、检查后端入口模块、验证 Docker Compose 配置
- `deploy.yml`: CI 成功后通过 Tailscale 和 SSH 同步代码并执行 Docker Compose 部署
- `pages.yml`: GitHub Pages 相关构建发布流程


## 本地开发命令

前端：

```bash
cd frontend
npm install
npm run dev
```

前端检查：

```bash
cd frontend
npm run lint
npm run test
```

后端：

```bash
docker compose up db -d
pip install -r backend/requirements.txt
export DATABASE_URL=postgresql://closetplus:closetplus@127.0.0.1:5432/closetplus
uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```

Android 打包同步：

```bash
cd frontend
npm run android:sync
npm run android:open
```
