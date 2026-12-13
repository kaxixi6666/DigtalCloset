# DigitalCloset 工作记录

[GitHub Issues](https://github.com/kaxixi6666/DigtalCloset/issues) 管理缺陷状态和优先级。本页记录版本边界、验证依据和待办，不替代 Issue 台账。

## 2026-12-13 · migration/cloudflare

|范围|进展及依据|
|---|---|
|语言|合并提交 `db1b8d4` 保留日语、英语和简体中文，旧泰语偏好回退为英文|
|衣柜|提交 `b5bd940` 显示总件数，支持切换 JPY、USD、CNY。使用固定汇率|
|传输安全|提交 `53d2cae` 覆盖静态资源及 API。[测试站工作流](https://github.com/kaxixi6666/DigtalCloset/actions/runs/49101863415) 通过，复验记录见 [#6](https://github.com/kaxixi6666/DigtalCloset/issues/6)|
|域名|账户免费子域名已更换。[衣柜](https://digitalcloset-staging.kaxixi.workers.dev/closet/) 与健康检查返回 200，未登录的私人摘要接口返回 401。Android 本地调试包已构建，尚未验证真机完整流程|
|文档|[#7](https://github.com/kaxixi6666/DigtalCloset/issues/7) 同步常用文档、迁移现状和变更检查规则|

## 本地待发布

四季统计与点击筛选尚未包含在上述版本。本地模拟数据验证了跨季计数、筛选与总数复位。三种语言在 320、375、430、1280 像素视口下卡片宽高与改动前一致。发布前应同时提交页面和 Playwright 用例，检查部署结果后更新此处。

## 正式切换前

- 按[迁移说明](cloudflare-migration.md) 验证真实身份验证方案、账户用量和 Android，补充同条件的性能对比。
- 保留旧服务和数据库。正式切换、导入历史数据或变更费用需单独确认。
