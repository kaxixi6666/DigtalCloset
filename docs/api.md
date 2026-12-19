# Cloudflare 测试站 API

[在线 Swagger](https://digitalcloset-staging.kaxixi.workers.dev/docs) · [Worker 路由](../cloudflare/src/main.py) · [客户端](../frontend/src/app/api.ts) · [本地运行](backend.md)

网页使用同源相对路径。Android 的 `VITE_NATIVE_API_BASE_URL` 填 HTTPS 站点根地址，不追加 `/api` 或 `/closet`。本地 Wrangler 默认端口 8787，旧版 Uvicorn 默认端口 8000。以下契约适用于 Worker。

## 身份和访问

公网只使用 HTTPS。明文 API 请求返回 403。登录后使用 `Authorization: Bearer <token>`。服务端验证会话并确定用户，客户端提供的邮箱或用户 ID 不能代替认证。私人接口缺少有效会话时返回 401。API 响应设置 `Cache-Control: private, no-store`。

|方法|路径|用途|
|---|---|---|
|POST|`/api/auth/login`|邮箱和密码登录|
|POST|`/api/auth/register`|直接注册默认关闭，仅本地显式启用的测试账号可用|
|POST|`/api/auth/send-register-code`、`/api/auth/register-with-code`|申请注册验证码、完成注册|
|POST|`/api/auth/send-login-code`、`/api/auth/login-with-code`|申请登录验证码、登录|
|POST|`/api/auth/logout`|撤销当前会话|

测试站验证码使用模拟服务，不能证明邮箱或手机所有权。邮箱限定测试域或许可名单，电话接受日本 070、080、090 手机号及对应的 +81、0081 写法。仅使用合成测试数据。

## 首屏和分页

|方法|路径|响应或用途|
|---|---|---|
|GET|`/api/data/summary`|个人资料、统计、设置和会员信息。业务列表初始为空，不能据此判断用户没有衣物|
|GET|`/api/data/closet`|当前用户衣物|
|GET|`/api/data/marketplace`|市场商品及当前用户的收藏状态|
|GET|`/api/data/outfits`|读取穿搭|
|GET|`/api/bootstrap`|兼容旧客户端，遍历衣柜和市场分页并合并穿搭、聊天等数据|

两个分页接口均返回 `items` 和 `hasMore`。例如 `GET /api/data/closet?offset=0&limit=30`。offset 从 0 开始，limit 默认为 30，范围为 1–100。下一页按已收条数增加 offset。客户端在首次需要模块时连续拉取各页，详见[前端说明](frontend.md)。

## 业务操作

|方法|路径|用途|
|---|---|---|
|POST|`/api/items`|添加衣物|
|GET、PUT、DELETE|`/api/items/{item_id}`|读取、更新、删除自己的衣物|
|POST|`/api/items/{item_id}/wear`、`/api/items/{item_id}/score`、`/api/items/{item_id}/sell`|记录穿着、评分、上架|
|GET|`/api/marketplace/{listing_id}`|商品详情|
|POST|`/api/marketplace/{listing_id}/favorite`|切换收藏|
|GET、POST|`/api/marketplace/{listing_id}/messages`|读取、发送商品消息|
|POST、DELETE|分别为 `/api/outfits`、`/api/outfits/{outfit_id}`|创建、删除穿搭|
|POST|`/api/chat/messages`|保存聊天消息，兼容旧客户端，不调用模型|
|POST|`/api/chat/stylist`|登录后提交 `{"text":"今天穿什么？","language":"zh"}`，支持 zh、ja、en，最多 300 字符。成功返回 `messages` 问答两条，回复可含 `picks`（id、name、image）。400 输入不合规，429 当天次数用完，503 免费模型不可用。失败不自动重试|
|GET|`/api/data/messages`|当前用户的聊天记录及仍拥有的推荐单品|
|PUT|`/api/profile`、`/api/profile/avatar`|更新个人资料、头像|
|PUT|`/api/settings/language`|接受 zh、en、ja，其他值返回 400|
|GET|`/api/membership/me`、`/api/storage/me`|查询会员状态或个人容量及近一天上传次数|

## 图片和诊断

上传支持 JPEG、PNG、WebP 的 Base64 数据 URL。解码后的原图上限为 2 MiB，缩略图上限为 256 KiB。读取时使用业务响应中的版本化地址，保留认证头。衣物及商品图支持 `?thumbnail=true`。不得将私有对象键拼成公开 URL。

- GET `/api/items/{item_id}/image/{version}` 校验衣物归属。
- GET `/api/marketplace/{listing_id}/image/{version}` 供已登录用户查看对应商品图片。
- GET `/api/profile/{user_id}/avatar/{version}` 仅允许本人读取。
- GET `/healthz` 检查服务，GET `/api/_probe/d1` 检查 D1 连通性。GET `/api/_probe/items/{item_id}/image` 是需要认证的诊断入口。
