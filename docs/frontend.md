# Frontend Notes

## 客户端技术栈

React、TypeScript 与 React Router 负责页面和路由，Vite 构建，Tailwind CSS 与 Radix UI 提供样式和交互组件。Web 与 Capacitor Android 共享代码，分别使用浏览器 fetch 和 CapacitorHttp 请求业务 API。具体版本见[架构表](../TECHNICAL.md)，安装依赖以[锁文件](../frontend/package-lock.json)为准。

## 网页布局与 Android

[AppShell](../frontend/src/app/components/Root.tsx) 仅对非原生浏览器启用 [响应式样式](../frontend/src/styles/workspace.css)。以下列数适用于衣柜、商城和收藏。收藏按行排列，图片框统一使用 0.88 宽高比，等比裁切并对齐同排价格，穿搭选择区在桌面显示 3–4 列。

|视口宽度（CSS 像素）|列数|主导航|
|---|---|---|
|小于 768|2|底部|
|768–1023|3|底部|
|1024–1279|4|左侧|
|1280–1535|5|左侧|
|1536 及以上|6|左侧|

- 桌面从衣柜打开[添加抽屉](../frontend/src/app/components/screens/AddItemDrawer.tsx)时使用路由历史状态。Esc、关闭按钮或浏览器后退可返回原筛选和滚动位置。直接访问 `/add-item` 仍显示独立页面。
- 桌面衣物和商品详情采用图文双栏，个人中心分栏，聊天入口打开 AI Stylist。登录和注册保留居中表单。
- 手机浏览器与原生端通过衣柜右上角星光按钮进入 `/chat`，桌面沿用侧栏。快捷问题填入草稿，点击发送才会调用。每次独立提问，不发送历史消息。失败保留当前草稿。推荐卡片可通过现有穿搭接口保存，模型不能直接修改衣柜。
- Capacitor 原生端始终使用移动布局。手机和原生端通过独立页面添加衣物，详情和添加页不显示底部导航。
- 回归检查见 [Playwright](../frontend/e2e/session.spec.ts) 和 [原生布局分支测试](../frontend/src/app/components/Root.test.tsx)。设备模拟和构建不能替代 Android 真机验证。

## 衣柜与语言

[衣柜页面](../frontend/src/app/components/screens/ClosetScreen.tsx) 使用整个衣柜的衣物计算总额和件数。筛选只影响列表，穿搭组合不额外计数。季节字段使用斜杠分隔，秋季兼容 Autumn 和 Fall。

- 界面支持日语、英语、简体中文，旧泰语偏好回退到英文。默认展示币种分别为 JPY、USD、CNY。切换汇总币种不改变衣物的原价和币种。
- [换算函数](../frontend/src/app/currency.ts) 使用静态美元基准汇率。逐件换算后求和，显示时四舍五入到整数。人民币内部代码为 RMB，选择器展示 CNY。汇总是估算值，没有实时汇率请求。
- 四季统计与筛选共用规则。Spring/Autumn 各给春秋加一，总件数只加一。未指定季节的单品只计入总数。点季节切换筛选，点总数恢复全部。使用已有列表，无新增请求。版本记录见[工作记录](TASK.md)。

## 请求、图片与客户端配置

[共享状态](../frontend/src/app/app-data.tsx) 先取摘要，首次需要衣柜或市场模块时每页最多取 100 条，连续请求到末页。会话变化时丢弃过期响应。旧版全量 bootstrap 保留兼容用途。

[图片处理](../frontend/src/app/components/items/item-image.ts) 默认将长边限制为 1280 像素，Canvas 输出 JPEG。上传可包含 Base64 数据 URL，客户端在满足大小条件时附加 320 像素缩略图。[受保护图片组件](../frontend/src/app/components/items/ProtectedImage.tsx) 负责认证读取。衣柜列表使用懒加载，不把受保护响应交给共享缓存。

- 测试站网页使用同源 API。Vite 开发代理默认为旧版的 8000 端口。连接本地 Worker 时从 frontend 运行 `VITE_DEPLOY_BASE=/ VITE_API_PROXY_TARGET=http://127.0.0.1:8787 npm run dev`。
- Android 按[环境变量示例](../frontend/.env.cloudflare.example) 将 `VITE_NATIVE_API_BASE_URL` 设为测试站 HTTPS 根地址，再运行 `npm run android:build` 同步 Capacitor。已安装客户端需要重新打包安装。所有 VITE 变量对客户端可见。

## Browser checks

Use Node 24 and installed Google Chrome, as in the Ubuntu CI runner. From `frontend/` run

```sh
npm ci
npm run build:browser
npm run test:e2e
npm run test:lhci
```

Rebuild after frontend changes. The browser build replaces local `dist/` using
the Cloudflare root path and same-origin API. Use the normal target build before deployment.
Playwright starts Vite preview on loopback port 4173 and tests desktop and
emulated Pixel 7 sessions with intercepted API requests. It does not verify backend authentication.
Open `playwright-report/index.html` for results.

Lighthouse CI serves the build locally and checks login and registration three
times each. Median performance below 80 fails CI. Accessibility below 90,
LCP above 2.5 seconds and CLS above 0.1 trigger warnings. Local reports are
in `.lighthouseci/lhr-*.html`. Push and pull request runs retain both HTML
reports in the GitHub Actions artifact `browser-reports` for seven days.

## Location
- `frontend/`

## Main Source Tree
- `frontend/src/app/`
- `frontend/src/styles/`

## Frontend Entry Files
- `frontend/index.html`
- `frontend/src/main.tsx`
- `frontend/src/app/App.tsx`
- `frontend/vite.config.ts`
- `frontend/postcss.config.mjs`
- `frontend/tailwind.config.js`

## Frontend Responsibilities
- render app UI
- manage client routing
- call backend REST API
- keep app-level client state in context
- handle i18n

## Important Integration Files
- `frontend/src/app/api.ts`
- `frontend/src/app/app-data.tsx`
- `frontend/src/app/i18n.tsx`
- `frontend/src/app/routes.tsx`

## Main Screen Files
- `frontend/src/app/components/screens/ClosetScreen.tsx`
- `frontend/src/app/components/screens/ItemDetailScreen.tsx`
- `frontend/src/app/components/screens/AddItemScreen.tsx`
- `frontend/src/app/components/screens/OutfitScreen.tsx`
- `frontend/src/app/components/screens/MarketplaceScreen.tsx`
- `frontend/src/app/components/screens/FavoritesScreen.tsx`
- `frontend/src/app/components/screens/ChatScreen.tsx`
- `frontend/src/app/components/screens/ProfileScreen.tsx`
- `frontend/src/app/components/screens/SettingsScreen.tsx`
- `frontend/src/app/components/screens/LoginScreen.tsx`
- `frontend/src/app/components/screens/RegisterScreen.tsx`

## Run
```bash
cd frontend
npm ci
npm run dev
```
