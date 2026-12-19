# 后端运行与验证

## 运行时与工具

Cloudflare 测试站使用 Python Workers 的 ASGI 适配器、FastAPI 和 Pydantic。通过 uv 管理[运行时依赖](../cloudflare/pyproject.toml)及[锁定版本](../cloudflare/uv.lock)，通过 pywrangler 操作本地模拟器。旧版后端的 Uvicorn 和 psycopg 仅在旧环境使用。

## AI Stylist

[测试站部署检查](cloudflare-migration.md#ai-stylist) 通过后使用 Workers AI 的 GPT-OSS-20B。普通本地配置无 AI 绑定，接口返回 503。每个 UTC 日每人最多 10 次，当前 D1 全站最多 60 次。失败也占次数。请求限制为 4 KiB 的消息 JSON 和最多 768 个生成 token。前端只发送本次提问和语言，服务端从当前账号分类抽取最多 18 件衣物，仅向模型提供临时编号、规范化类别、颜色、季节和穿着次数。避免在问题中包含私人信息，输入过滤无法识别所有个人信息。回答最多关联 5 件已选衣物。

## Cloudflare 测试环境

[Python Worker](../cloudflare/src/main.py) 的 `Default.fetch` 先检查传输协议，再将 API 和系统路由交给 FastAPI ASGI，其他请求交给 Workers Static Assets。构建目录为 `frontend/dist`。[Wrangler](../cloudflare/wrangler.jsonc) 设置 `run_worker_first: true`，静态请求也经过 Worker。

- 公网普通 HTTP GET 和 HEAD 页面返回 308，保留路径和查询串。HTTP API、其他方法及带认证头或 Cookie 的明文请求返回 403。客户端始终直接使用 HTTPS。
- HTTPS 响应设置一年 HSTS。回环地址保留 HTTP 供 Wrangler 开发。验证依据见[传输测试](../cloudflare/tests/test_transport.py)。
- [密码处理](../cloudflare/src/security.py) 使用 Web Crypto PBKDF2-SHA256 和独立随机盐。会话有效期 30 天，D1 保存令牌摘要。私人读写使用已验证身份和参数绑定。模拟验证码仅用于隔离测试，禁止用于正式身份验证。
- [接口索引](api.md) 说明认证、分页与图片访问。[存储说明](database.md) 记录 D1、R2 与清理流程。

## 本地 Worker

准备 Node.js 24、Python 3.13 和 uv。在仓库根目录执行。已有本地变量文件将保留。使用全新的本地模拟环境运行会写入合成数据的测试。

```sh
cd frontend
npm ci
npm run build:browser
cd ../cloudflare
uv sync --locked
test -f .dev.vars || cp .dev.vars.example .dev.vars
for file in migrations/*.sql; do
  uv run pywrangler d1 execute digitalcloset-staging --local --file "$file" || exit 1
done
uv run pywrangler dev --local --port 8787
```

另开终端，从仓库根目录运行测试。本地测试需要示例中的模拟注册设置，禁止带入部署环境。

```sh
cd cloudflare
uv run python -m py_compile src/main.py src/security.py
CLOSET_LOCAL_WORKER_URL=http://127.0.0.1:8787 uv run python ../.github/scripts/run_tests.py
```

## 旧版后端与发布

旧版 [FastAPI 入口](../backend/main.py) 使用 [路由](../backend/app/routers/)、[服务](../backend/app/services/) 和 [PostgreSQL 连接](../backend/app/db.py)。本地可在仓库根目录使用 `docker compose up --build`。连接配置通过环境变量提供，不提交凭据。

[部署工作流](../.github/workflows/cloudflare.yml) 在质量检查和发布阻断检查通过后部署测试站。详见[迁移说明](cloudflare-migration.md)。生产切换、付费操作和删除回退资源均需单独授权。
