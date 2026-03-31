/**
 * Express Web 服务：泳道解析 API、静态资源、`/` 回退到 SPA 入口
 * @see DESIGN.md
 */
const path = require("path");
const express = require("express");
const { buildFlowModel } = require("./server/flowModel");

const app = express();
const PORT = process.env.PORT || 3001;
const publicDir = path.join(__dirname, "public");
const indexHtml = path.join(publicDir, "index.html");

app.use(express.json({ limit: "256kb" }));

/**
 * 将自然语言流程描述解析为 `{ steps, departments, stages }`
 * Body: `{ text: string }`
 */
app.post("/api/parse", (req, res) => {
  const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
  if (!text) {
    return res.status(400).json({ error: "缺少或无效的 text 字段" });
  }
  try {
    const model = buildFlowModel(text);
    return res.json(model);
  } catch (e) {
    return res.status(500).json({ error: "解析失败" });
  }
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.use(express.static(publicDir));

app.get("*", (_req, res) => {
  res.sendFile(indexHtml);
});

app.listen(PORT, () => {
  console.log(`服务已启动: http://127.0.0.1:${PORT}`);
});
