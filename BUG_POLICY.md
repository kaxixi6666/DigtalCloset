# DigitalCloset 缺陷管理

GitHub Issues 是唯一日常缺陷台账。初审快照只用于交接。无需另建数据库或 AI 服务。每次完成功能时由 AI 辅助审查当前 diff、调用方、异常分支与回滚影响，维护者核实证据并管理标签。Actions 运行确定性检查，不把仓库内容发送给外部模型。

## 判级与确认

先评估实际受影响的账号和版本、触发频率和前提、权限边界、数据完整性、恢复成本和替代路径。记录依据并在新证据出现时重评。

|优先级|判断示例|处置|
|---|---|---|
|P0|大规模泄漏、不可恢复的数据丢失、核心服务全面不可用|确认即暂停非必要开发，优先止损、恢复和复验，阻断发布|
|P1|认证绕过、越权、严重核心流程或数据错误|确认后优先修复，阻断受影响发布|
|P2|普通功能异常、局部变慢、边界条件错误|进入 backlog，按用户影响排期|
|P3|轻微显示错误、有可观察影响的维护问题|进入 backlog，随相关开发处理|

优先级和确认状态独立。P0 线索也可未确认，需立即私下分诊。确认需要可重复结果、失败测试或能直接证明偏差的代码路径，注明适用环境。扫描命中本身不证明线上可利用。风格偏好、纯猜想和无影响建议不建 Bug。

## 维护流程

1. 搜索相同组件、症状和根因的开放与关闭 Issue。合并新证据到原单，重复单引用原单并关闭。回归时重开原单并补充版本。
2. 使用 [.github/ISSUE_TEMPLATE/bug_report.yml](.github/ISSUE_TEMPLATE/bug_report.yml)。Title 写条件与偏差。必填 Priority、Confirmation status、Category、Affected component、File path and line number、Evidence、Expected behavior、Actual behavior、Steps to reproduce、Impact、Suggested fix、Regression test。未知项写明待查内容。安全问题遵守 [SECURITY.md](SECURITY.md)。
3. 在 Issues → Labels → New label 按下表创建。表单不自动映射标签。维护者为每组选择一个，记录负责人、受影响版本及判断依据。GitHub 的 Open / Closed 管理生命周期。未确认可升级或降级，必须有证据并保留历史。
4. 优先审查会话过期/撤销、伪造身份、双账号隔离、所有权、事务和外键、图片上传/替换/删除及配额、密钥、核心 CRUD。修复 P0/P1 尽量先补失败测试，修后复跑并附结果。无法自动化时提供人工验证记录。
5. 修复 PR 用 Refs 关联。复验前保持原优先级和 confirmed 标签，合并后由维护者验证目标提交、记录修复版本、关闭 Issue，重跑目标提交的完整工作流。未修复的旧提交禁止重发。不要删测试、降级、改标签或关闭未修复问题来放行。

|组|标签|
|---|---|
|priority|priority:P0、priority:P1、priority:P2、priority:P3|
|status|status:unverified、status:confirmed|
|category|category:auth、category:access、category:data、category:images、category:security、category:functionality、category:performance、category:ui、category:tooling|

## 门禁及手动启用

已标记 status:confirmed 的开放 Issue 若缺少有效优先级或优先级冲突，发布前须由维护者核对。此时阻断原因是分诊信息不完整。

- PR 和合并队列只要求 Quality checks。它汇总原 CI、严格 TypeScript、Worker 本地模拟、门禁测试和扫描。npm audit 的 high/critical、pip-audit 的运行时公告、Gitleaks 的当前检出命中以及扫描工具错误均阻断。不会扫描完整 Git 历史。P2/P3 标签本身不阻断，独立失败的检查仍需处理。
- Pages 和 Cloudflare staging 在同一提交调用可复用门禁。Release blockers 用只读权限分页检查所有开放 Issue，排除 PR。开放的 status:confirmed 且 priority:P0 或 priority:P1 即阻断。当前没有可靠的版本映射，保守覆盖两个发布入口。API 失败或无有效响应也阻断。PR 不执行发布检查，允许修复 PR 进入审查。标签变更不会自动重跑。
- 仓库管理员先启用 Issues，创建标签，人工核对初审并补录脱敏阻断单。没有正确标签的记录不会被自动识别。首次 PR 运行后进入 Settings → Rules → Rulesets → New branch ruleset，覆盖 main、vibe-test 和实际迁移分支。启用 Require a pull request、至少一名审核者、Require status checks to pass、要求分支最新，选 GitHub Actions 的 Quality checks。设为 Active，限制绕过权限。不要把 Release blockers 设成合并必需项。
- Settings → Environments → github-pages / cloudflare-staging，分别限制允许的部署分支并在可用时启用 Required reviewers 和禁止自审。审批前重新核对同一提交、开放阻断单和扫描结果，特别是等待审批期间新增的问题。未提供环境保护的套餐保持发布禁用直至具备等效控制，不开通付费服务。
- deploy.yml 只做外部健康检查。Render、Netlify 等独立自动部署不会等待 Actions。由管理员核查服务端分支和自动发布选项，关闭独立自动部署或配置等效的成功检查与人工审批。生产切换需另行授权。
