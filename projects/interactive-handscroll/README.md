# 观澜·《岳阳楼记》互动长卷

将《岳阳楼记》预编译为一幅可横向拖动的程序动画长卷。六个文化触点的原文、白话、文化知识和出处都在发布前固化，用户点击时不会临时请求 AI。

## 运行

```bash
npm install
npm run dev
```

打开 <http://127.0.0.1:8801/>。开发服务会将 `/api` 转发到 `http://127.0.0.1:8787`。

## 编卷接口

- 文字预编译：`POST /api/script-audit`（`gpt-5.6-luna`）
- 母卷草图：`POST /api/costume-generate`（`gpt-5.6-luna · Codex image_generation`）

两个接口都放在“原文与编卷”的制作记录里，与面向观众的稳定互动分开。
