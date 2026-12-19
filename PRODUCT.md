# Closet+ Product Overview

Languages: [中文](#中文) | [日本語](#日本語) | [English](#english)

## 中文

### 产品名称

Closet+

### 产品定位

Closet+ 是一个移动端优先的数字衣橱与二手服饰交易应用。它把个人衣橱管理、穿搭组合、衣物价值记录、二手发布和买卖沟通放在同一个轻量级应用体验中。

产品适合希望整理衣物、减少重复购买、提高衣物利用率，并愿意转售闲置服饰的用户。


### 客户端与服务

网页和 Android 共用 React、TypeScript 和 Tailwind CSS 界面。Vite 构建网页，Capacitor 打包 Android 应用。Cloudflare 测试站使用 Workers Static Assets、Python Workers、FastAPI、D1 和私有 R2。[系统架构](TECHNICAL.md#中文)说明运行方式和发布条件。

### 核心目标

- 帮助用户结构化管理衣橱资产
- 让衣物新增、查看、编辑和删除流程简单直接
- 记录穿着次数和评分，辅助用户理解衣物使用价值
- 支持将已有衣物快速发布到二手市场
- 通过收藏和商品留言支持交易，提供可选的 AI 穿搭建议
- 支持多语言用户使用，包括 English、简体中文、日本語
- 支持免费会员和高级会员的容量差异展示


### 主要功能

#### 账号与用户

- 邮箱密码登录，测试站注册使用模拟验证码
- 邮箱或手机号验证码登录
- 邮箱或手机号验证码注册
- 登录后保护主要应用页面
- 客户端保存会话，服务端验证 Bearer 令牌，再按账号限制个人数据访问

#### 衣橱管理

- 手机使用两列卡片，宽屏网页使用多列布局和侧边导航
- 查看总件数、四季件数和估算总额。日元、美元、人民币按固定汇率换算，多季单品在总数中只计一次
- 新增衣物时填写名称、分类、颜色、季节、购买日期、价格和币种
- 支持图片上传或相机拍摄后保存
- 查看衣物详情，包括图片、分类、颜色、季节、购买日期、价格、穿着次数和评分
- 编辑衣物信息
- 删除衣物，并同步移除相关市场发布和搭配引用
- 记录一次穿着
- 给衣物评分

#### 搭配管理

- 从衣橱选择多个衣物创建搭配
- 保存搭配名称和包含的衣物
- 查看已保存搭配
- 删除不再需要的搭配

#### 二手市场

- 浏览二手服饰列表
- 查看商品详情和卖家信息
- 从自己的衣物一键发布到市场
- 收藏或取消收藏市场商品
- 查看收藏列表
- 在商品详情中发送和查看留言

#### AI 穿搭助手

- 手机从衣柜右上角进入，桌面从侧栏进入。商品留言仍在商品详情页。
- 启用 Workers AI 后，可根据衣物的类别、颜色、季节和穿着次数获取建议。每次只提交当前问题和选取的衣物属性，照片留在应用内。
- 用户可预览推荐单品并主动保存穿搭。部署时无法确认免费套餐或达到限额时，助手停止回答。[启用条件](docs/cloudflare-migration.md#ai-stylist)

#### 个人资料

- 展示用户名、邮箱、头像和统计数据
- 编辑用户名、性别、生日和地址
- 更新头像
- 查看衣物数量、发布数量和收藏数量
- 从个人页进入衣橱、发布、收藏、设置和会员页面

#### 会员

- 查看当前会员方案、状态、开始时间和到期时间
- 免费方案显示 50 件衣物、每件 1 张照片
- 高级方案显示 300 件衣物、每件 5 张照片。当前单品表单只保存一张主图
- 支持季度和年度会员状态展示

#### 多语言

- 支持 English、简体中文、日本語
- 初始语言可根据系统语言判断
- 用户可在设置页手动切换语言
- 语言偏好保存到后端，并同步到本地体验


### 用户体验原则

- 移动端优先，页面结构适合手机使用
- 主流程低摩擦，新增、编辑、出售、收藏等动作路径短
- 使用卡片、底部导航和详情页承载核心信息
- 视觉风格保持轻量、干净、生活方式化
- 产品能力围绕真实衣橱使用场景组织，而不是单纯的数据录入


## 日本語

### プロダクト名

Closet+

### プロダクトの位置づけ

Closet+ は、モバイルファーストのデジタルクローゼット兼セカンドハンド衣類マーケットプレイスです。個人の衣類管理、コーディネート作成、衣類価値の記録、中古出品、購入前後のコミュニケーションを、1 つの軽量なアプリ体験にまとめます。

このプロダクトは、衣類を整理したい人、重複購入を減らしたい人、衣類の利用率を高めたい人、不要になった服を再販売したい人に向いています。


### クライアントとサービス

Web と Android は React、TypeScript、Tailwind CSS の画面を共有します。Vite でビルドし、Capacitor で Android アプリを作成します。Cloudflare 検証環境では Workers Static Assets、Python Workers、FastAPI、D1、非公開の R2 を使用します。[システム構成](TECHNICAL.md#日本語)に実行環境と公開条件を記載しています。

### コア目標

- ユーザーがクローゼット資産を構造化して管理できるようにする
- 衣類の追加、閲覧、編集、削除を簡単にする
- 着用回数と評価を記録し、衣類の利用価値を把握しやすくする
- 既存の衣類をすばやくセカンドハンド市場へ出品できるようにする
- お気に入りと商品コメントで取引を支援し、任意で AI コーデを提案する
- English、簡体中文、日本語の多言語利用に対応する
- 無料会員とプレミアム会員の容量差を分かりやすく表示する


### 主な機能

#### アカウントとユーザー

- メールアドレスとパスワードでログイン。検証環境の登録には模擬認証コードを使用
- メールまたは電話番号による認証コードログイン
- メールまたは電話番号による認証コード登録
- ログイン後の主要ページ保護
- クライアントにセッションを保存し、サーバーで Bearer トークンとデータの所有権を確認

#### クローゼット管理

- スマートフォンは 2 列表示、広いブラウザーでは複数列とサイドナビを使用
- 総点数、季節別の点数、固定レートによる円・米ドル・人民元の概算額を表示。複数シーズンの服も総点数では 1 点
- 衣類追加時に名前、カテゴリ、色、季節、購入日、価格、通貨を入力
- 画像アップロードまたはカメラ撮影による保存
- 衣類詳細で画像、カテゴリ、色、季節、購入日、価格、着用回数、評価を確認
- 衣類情報の編集
- 衣類削除時に関連するマーケット出品とコーディネート参照も整理
- 着用回数を 1 回追加
- 衣類を評価

#### コーディネート管理

- クローゼットから複数の衣類を選んでコーディネートを作成
- コーディネート名と含まれる衣類を保存
- 保存済みコーディネートを表示
- 不要なコーディネートを削除

#### セカンドハンド市場

- セカンドハンド衣類リストを閲覧
- 商品詳細と出品者情報を表示
- 自分の衣類をワンタップで市場に出品
- 市場の商品をお気に入り登録または解除
- お気に入り一覧を表示
- 商品詳細でメッセージを送受信

#### AI スタイリスト

- スマートフォンではクローゼット右上、デスクトップではサイドバーから開きます。商品のコメントは商品詳細で扱います。
- Workers AI が有効な場合、今回の質問と選んだ服の種類、色、季節、着用回数をもとに提案します。写真はモデルに送りません。
- 提案された服を確認してコーデを保存できます。デプロイ時に無料プランを確認できない場合や上限到達時は回答を停止します。[利用条件](docs/cloudflare-migration.md#ai-stylist)

#### プロフィール

- ユーザー名、メールアドレス、アバター、統計情報を表示
- ユーザー名、性別、誕生日、住所を編集
- アバターを更新
- 衣類数、出品数、お気に入り数を確認
- プロフィール画面からクローゼット、出品、 お気に入り、設定、会員ページへ移動

#### 会員

- 現在の会員プラン、状態、開始日、期限を表示
- 無料プランの表示は 50 点、各 1 枚
- プレミアムの表示は 300 点、各 5 枚。現在の登録画面で保存できるメイン画像は 1 枚
- 四半期プランと年間プランの状態表示に対応

#### 多言語

- English、簡体中文、日本語に対応
- 初期言語はシステム言語から判定可能
- 設定画面で手動切り替え可能
- 言語設定はバックエンドに保存し、ローカル体験にも反映


### 体験方針

- モバイルファーストで、スマートフォンに適した画面構成
- 追加、編集、出品、お気に入りなどの主要操作を短い導線で実行
- カード、下部ナビゲーション、詳細ページで主要情報を整理
- 軽量で清潔感のあるライフスタイル寄りのビジュアル
- 単なるデータ入力ではなく、実際のクローゼット利用シーンを中心に機能を構成


## English

### Product Name

Closet+

### Product Positioning

Closet+ is a mobile-first digital wardrobe and second-hand clothing marketplace. It combines personal closet management, outfit building, clothing value tracking, resale listing, and buyer-seller communication in one lightweight app experience.

The product is designed for users who want to organize their wardrobes, reduce duplicate purchases, increase clothing utilization, and resell unused clothing.


### Clients and services

Web and Android share a React, TypeScript and Tailwind CSS interface built with Vite. Capacitor packages the Android app. Cloudflare staging uses Workers Static Assets, Python Workers, FastAPI, D1 and private R2. See [system architecture](TECHNICAL.md#english) for deployment conditions.

### Core Goals

- Help users manage wardrobe assets in a structured way
- Make item creation, viewing, editing, and deletion straightforward
- Track wear counts and ratings to help users understand item value
- Let users quickly list existing clothing in the second-hand marketplace
- Support favorites, listing messages and optional AI outfit advice
- Support multilingual usage across English, Simplified Chinese, and Japanese
- Present free and premium membership capacity differences clearly


### Main Features

#### Account and User

- Email and password sign-in. Staging registration uses simulated verification codes
- Email or phone verification-code login
- Email or phone verification-code registration
- Protected app pages after login
- The client stores the session. The server verifies the Bearer token and resource ownership.

#### Closet Management

- Browse a two-column mobile grid or a wider desktop grid with sidebar navigation
- View total and seasonal counts and estimated value in JPY, USD or CNY at fixed rates. Multi-season items count once in the total.
- Add items with name, category, color, season, purchase date, price, and currency
- Save images from file upload or camera capture
- View item details including image, category, color, season, purchase date, price, wear count, and rating
- Edit item information
- Delete items and remove related marketplace listings and outfit references
- Mark an item as worn
- Rate an item

#### Outfit Management

- Select multiple closet items to create an outfit
- Save an outfit name and included items
- View saved outfits
- Delete outfits that are no longer needed

#### Second-Hand Marketplace

- Browse second-hand clothing listings
- View listing details and seller information
- List an owned closet item in the marketplace
- Favorite or unfavorite marketplace listings
- View the favorites list
- Send and view messages from a listing detail page

#### AI Stylist

- Open the stylist from the closet header on mobile or the sidebar on desktop. Listing messages stay on the listing page.
- When Workers AI is enabled, each request uses the current question and a sample of clothing categories, colors, seasons and wear counts. The model receives no photos.
- Preview the suggested pieces and choose whether to save the outfit. Replies stop at the daily limit or when deployment cannot verify Workers Free. See [activation conditions](docs/cloudflare-migration.md#ai-stylist).

#### Profile

- Show username, email, avatar, and account statistics
- Edit username, gender, birthday, and address
- Update avatar
- View item count, listing count, and favorite count
- Navigate from profile to closet, listings, favorites, settings, and membership pages

#### Membership

- View the current plan, status, start date, and expiration date
- The free plan displays 50 items and one photo per item
- The premium plan displays 300 items and five photos per item. The current form saves one primary image.
- Quarterly and yearly plan states are supported

#### Multilingual Support

- Supports English, Simplified Chinese, and Japanese
- Initial language can be inferred from the system locale
- Users can switch language manually in settings
- Language preference is saved in the backend and reflected locally


### Experience Principles

- Mobile-first layout optimized for phone usage
- Low-friction core flows for adding, editing, selling, and favoriting
- Cards, bottom navigation, and detail pages organize key information
- Lightweight, clean, lifestyle-oriented visual style
- Features are organized around real wardrobe use cases rather than simple data entry
