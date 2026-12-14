# 数据库与图片存储

Cloudflare 测试站使用 [Wrangler 配置](../cloudflare/wrangler.jsonc) 中的 D1 绑定 `DB` 和私有 R2 绑定 `IMAGES`。测试环境从空库开始，不复制原有用户、业务记录或图片。旧版 Docker 与 Render 后端仍使用 PostgreSQL，初始化逻辑见 [backend/app/init_db.py](../backend/app/init_db.py)。不要在 Worker 中运行旧初始化脚本。

## D1 迁移

按文件名顺序应用 [0001 初始表](../cloudflare/migrations/0001_initial.sql)、[0002 图片待处理记录](../cloudflare/migrations/0002_pending_images.sql) 和 [0003 穿搭助手](../cloudflare/migrations/0003_stylist.sql)。三次迁移共定义 17 张表。开发时使用[本地命令](backend.md)，Worker 启动不会自动建表或填充演示数据。修改结构时新增迁移并检查已有环境的升级路径。

|表|关键关系和用途|
|---|---|
|`users`、`settings`|邮箱、手机号各有唯一约束。设置主键关联用户 ID|
|`auth_sessions`、`auth_login_limits`、`verification_codes`|会话摘要及过期时间、登录失败限制、验证流程|
|`closet_items`|按用户隔离。用户、创建时间及单品 ID 的组合索引支持分页。保留原始价格、币种和季节标签|
|`marketplace_listings`、`marketplace_favorites`、`marketplace_messages`|非空衣物 ID 唯一。收藏按用户和商品去重，商品消息按商品查询|
|`outfits`、`outfit_items`|穿搭通过关联表引用衣物，删除穿搭或衣物时级联删除对应关联|
|`chat_messages`|按用户和消息 ID 查询|
|`stylist_usage`|按 UTC 日期和序号原子预占调用次数。删除账号时用户 ID 置空，全站已用次数保留|
|`stylist_picks`|关联消息和推荐衣物，删除任一端时级联清理关联。读取时复核归属|
|`image_upload_events`、`pending_images`、`storage_global`|上传频率、在途或待删除对象、历史全局计数表|

## 存储一致性

- D1 保留上传对象键、大小等元数据，也保留外部 URL 字段。上传的图片二进制内容存放在 R2。商品可以引用衣物图片。
- D1 批处理和 R2 操作不能组成一个跨服务事务。上传、替换和删除依赖待处理记录协调。清理前检查是否仍有引用。下次上传或查询用量时处理超过 10 分钟的待清理记录。
- 用量按衣物、头像及待处理记录计算，不依赖历史全局计数。当前上限为每用户 100 MiB、全局 8 GiB、每用户滚动 24 小时 20 次上传。这些应用限制不包含账户其他资源或所有操作费用。
- 查看 [Schema 测试](../cloudflare/tests/test_schema.py) 和 [并发与清理测试](../cloudflare/tests/test_storage_accounting.py)。仅使用临时本地数据库和合成数据。
