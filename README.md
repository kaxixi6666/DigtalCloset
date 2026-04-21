# Closet+

Closet+ 是一个移动端优先的数字衣橱与二手服饰交易应用。用户可以管理自己的衣物、记录穿着次数、搭配造型、发布二手商品、收藏商品、聊天沟通，并在英文、简体中文、日文界面之间切换。

本仓库已将项目说明拆成两个独立文档：

- [PRODUCT.md](PRODUCT.md): 产品介绍、目标用户、核心功能与体验原则
- [TECHNICAL.md](TECHNICAL.md): 系统架构、前后端模块、数据库、部署与开发运行方式

## 功能范围

- 账号登录、注册、验证码登录和验证码注册
- 衣橱列表、衣物新增、编辑、删除、评分、穿着次数记录
- 单件衣物详情查看，并可将衣物加入搭配或发布到市场
- 搭配创建、保存和删除
- 二手市场列表、详情、收藏和商品留言
- 个人资料、头像、性别、生日、地址编辑
- 会员信息展示，免费与高级会员容量限制
- 多语言设置，支持 English、简体中文、日本语
- Web 运行、Docker 部署、Capacitor Android 打包

## 技术栈

- Frontend: React, Vite, TypeScript, React Router, Tailwind CSS, Capacitor
- Backend: FastAPI, Python, psycopg
- Database: PostgreSQL
- Deployment: Docker Compose, Caddy, Render, Netlify, GitHub Actions

## 仓库结构

```text
digitalcloset/
├── frontend/              # React + Vite 客户端与 Android Capacitor 工程
├── backend/               # FastAPI API、routers、services、数据库初始化
├── docs/                  # 细分设计、接口、数据库和任务文档
├── docker-compose.yml     # 本地或服务器 Docker 编排
├── Dockerfile.web         # Web 静态资源与 Caddy 入口
├── render.yaml            # Render 后端部署配置
├── PRODUCT.md             # 产品介绍
├── TECHNICAL.md           # 系统架构介绍
└── README.md              # 项目入口
```

## 本地运行

前端开发服务：

```bash
cd frontend
npm install
npm run dev
```

后端开发服务：

```bash
docker compose up db -d
pip install -r backend/requirements.txt
export DATABASE_URL=postgresql://closetplus:closetplus@127.0.0.1:5432/closetplus
uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```

完整 Docker 环境：

```bash
docker compose up --build
```

## 常用文档

- [docs/api.md](docs/api.md): API 文档
- [docs/database.md](docs/database.md): 数据库说明
- [docs/frontend.md](docs/frontend.md): 前端说明
- [docs/backend.md](docs/backend.md): 后端说明
- [docs/CODE_MAP.md](docs/CODE_MAP.md): 代码地图
- [docs/TASK.md](docs/TASK.md): 任务记录

## 测试

前端代码变更后需要运行：

```bash
cd frontend
npm run lint
npm run test
```

后端已有 smoke test：

```bash
cd backend
pytest
```
