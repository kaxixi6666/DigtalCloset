# DigitalCloset 工作记录

[GitHub Issues](https://github.com/kaxixi6666/DigtalCloset/issues) 管理缺陷状态和优先级。本页记录版本边界、验证依据和待办，不替代 Issue 台账。

## 技术栈文档同步

[Issue #7](https://github.com/kaxixi6666/DigtalCloset/issues/7) 补充同步 [README](../README.md)、[产品说明](../PRODUCT.md)、[架构与依赖版本](../TECHNICAL.md) 和 [项目索引](PROJECT.md)。Cloudflare 测试站、Android 客户端和旧版回退环境分别说明。文档基于提交 `87471e4`，未执行生产切换。

## 2026-12-14 · 桌面抽屉回归测试

[Issue #10](https://github.com/kaxixi6666/DigtalCloset/issues/10) 记录 CI 的 Escape 关闭超时。Playwright 先检查关闭按钮获得焦点并等待打开动画完成，再发送 Escape。保留原有断言。桌面用例本地重复 8 次和完整 12 项浏览器测试均通过，[GitHub Actions 复验通过](https://github.com/kaxixi6666/DigtalCloset/actions/runs/49280087992)。

## 2026-12-14 · AI Stylist 本地实现

新增[免费套餐检查](cloudflare-migration.md#ai-stylist)、D1 次数预占、双端入口和推荐保存。合成样本已验证模型 API 和解析器。本地 43 项 Worker、89 项 Vitest、12 项 Playwright 测试通过。Android 调试包签名已验证。[测试站部署](https://github.com/kaxixi6666/DigtalCloset/actions/runs/49280087992/job/151621547426)成功，但未能确认 Workers Free，该版本未绑定 AI。仍需排查套餐校验原因并验证 Android 真机交互。

## 2026-12-14 · 收藏卡片对齐

[Issue #9](https://github.com/kaxixi6666/DigtalCloset/issues/9) 移除收藏页每组三张中第二张图片的特殊比例，复用响应式网格。Playwright 检查 2–6 列下的图片高度及同排价格位置。

## 2026-12-14 · 响应式网页布局

[Issue #8](https://github.com/kaxixi6666/DigtalCloset/issues/8) 的本地实现覆盖[网页分栏和桌面抽屉](frontend.md)。在 390、768、1024、1280、1536 像素视口验证衣柜 2–6 列布局。模拟数据验证了桌面关闭抽屉后保留筛选和滚动位置，手机仍使用独立添加页。Android 调试包已构建，尚需真机回归与测试站复验。

## 2026-12-13 · migration/cloudflare

|范围|进展及依据|
|---|---|
|语言|合并提交 `db1b8d4` 保留日语、英语和简体中文，旧泰语偏好回退为英文|
|衣柜|提交 `b5bd940` 显示总件数，支持切换 JPY、USD、CNY。使用固定汇率|
|传输安全|提交 `53d2cae` 覆盖静态资源及 API。[测试站工作流](https://github.com/kaxixi6666/DigtalCloset/actions/runs/49101863415) 通过，复验记录见 [#6](https://github.com/kaxixi6666/DigtalCloset/issues/6)|
|域名|账户免费子域名已更换。[衣柜](https://digitalcloset-staging.kaxixi.workers.dev/closet/) 与健康检查返回 200，未登录的私人摘要接口返回 401。Android 本地调试包已构建，尚未验证真机完整流程|
|文档|[#7](https://github.com/kaxixi6666/DigtalCloset/issues/7) 同步常用文档、迁移现状和变更检查规则|

## 四季统计与测试站地址

在上述版本之后，[衣柜页面](../frontend/src/app/components/screens/ClosetScreen.tsx) 新增四季统计与点击筛选，[Playwright 用例](../frontend/e2e/session.spec.ts) 同步覆盖空衣柜、跨季计数、秋季别名及总数复位。本地使用模拟数据验证。三种语言在 320、375、430、1280 像素视口下卡片宽高与改动前一致。

[部署脚本](../cloudflare/scripts/deploy_staging.sh) 的检查地址已更新为 `digitalcloset-staging.kaxixi.workers.dev`。脚本会写入测试数据，不能当作只读检查使用。实际发布状态见 [Cloudflare staging 工作流](https://github.com/kaxixi6666/DigtalCloset/actions/workflows/cloudflare.yml)。

## 正式切换前

- 按[迁移说明](cloudflare-migration.md) 验证真实身份验证方案、账户用量和 Android，补充同条件的性能对比。
- 保留旧服务和数据库。正式切换、导入历史数据或变更费用需单独确认。
