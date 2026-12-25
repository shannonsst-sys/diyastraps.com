# Diya Custom Straps — diyastraps.com

英文批发/OEM 独立站：定制挂绳、活动手腕带、行李绑带、手机挂绳等。
Astro 静态站，23 个产品、5 个分类，v3 梯度价（出厂价 USD，运费按收货地址另报）。

## 本地运行

```bash
npm install
npm run dev      # 开发预览 http://localhost:4321
npm run build    # 构建到 dist/
npm run preview  # 预览构建结果
```

改价格/产品：只改 `src/data/products.js`（名称、分类、图片、100/500/1000 梯度价集中一处）。
改联系方式/表单端点：`src/data/site.js`。

## 部署推荐：Cloudflare Pages（Git 集成）

选 Pages 而不是 Workers：纯静态站 + 一个表单 Function，Pages 的 Git 集成推代码自动构建部署，
自定义域名和 DNS 在同一面板，且 `functions/` 目录会被自动识别为 Pages Functions。
（打码机站用 Workers 是因为有聊天 Durable Objects，本站不需要。）

步骤（等确认后再执行）：
1. GitHub 建仓库（如 `diyastraps.com`），把本仓库 push 上去。
2. Cloudflare 控制台 → Workers & Pages → Create → Pages → Connect to Git，选该仓库。
3. 构建设置：Framework preset 选 Astro；Build command `npm run build`；Output directory `dist`。
4. 部署后在 Pages 项目 → Custom domains → 添加 `diyastraps.com` 和 `www.diyastraps.com`。
   域名已在同一 Cloudflare 账号注册，DNS 记录会自动创建（CNAME 指向 Pages 项目），无需手动改解析；
   建议把 www 设为跳转到主域名（或反之，二选一保持 canonical 一致，站内 canonical 指向无 www）。
5. 之后每次 push 到 main 自动重新部署。

## 询价表单后端（上线前必须接）

表单 POST JSON 到 `/api/inquiry`（`functions/api/inquiry.js`），字段：
product / quantity / process / country / city / postalCode / name / contact / message（另有蜜罐字段 website）。
Function 会校验必填并转发到环境变量 `INQUIRY_WEBHOOK_URL` 指向的地址；
未配置时返回 501，表单会如实提示发送失败，不会假装成功丢询盘。

接入方法（任选一）：
- 邮件中继：用 Resend/Mailgun 等服务的 API 包一个转发 Worker，或用 Formspree 的表单 endpoint 作为 webhook URL。
- 在 Cloudflare Pages 项目 → Settings → Environment variables 设置 `INQUIRY_WEBHOOK_URL`，重新部署。
- 也可以不用 Function：在 Pages 环境变量设 `PUBLIC_INQUIRY_ENDPOINT` 指向第三方表单服务地址，
  前端会直接 POST 到那里（见 `.env.example`）。
- 建议同时给域名配企业邮箱并设置 SPF/DKIM/DMARC，报价邮件才不进垃圾箱。
- 上线后实测一封询价：表单 → 收到邮件 → 回复客户，全链路通了再对外推广。

## 上线前待补

- [ ] 真实联系方式：`src/data/site.js` 里 email / whatsapp 目前是 "To be configured" 占位
- [ ] 表单后端 webhook（见上）
- [ ] 供货商确认：实际拿货价、规格尺寸/材质、打样费与交期（确认后更新 products.js 规格文案）
- [ ] Cloudflare Web Analytics + Google Search Console（提交 sitemap-index.xml）
- [ ] 真实工厂/质检照片（有实拍后加到首页 Craft & Quality 区，不要用 AI 工厂图）

## SEO 已内置

每页 title/meta description、canonical 指向 https://diyastraps.com、OpenGraph、
sitemap（@astrojs/sitemap 自动生成）、robots.txt、产品页 Product + AggregateOffer
结构化数据（lowPrice/highPrice 如实对应梯度价区间）。
