# 企业流程泳道图 — 设计说明

## 1. 概述

本应用提供「自然语言描述 → 分段泳道图」的 Web 界面：用户在顶部输入流程文本，由**服务端**解析为结构化模型，**浏览器**用 SVG 绘制泳道、圆角节点与沿路径运动的箭头；绘图区支持 **View**（画布）与 **JSON**（与画布一致的导出文档）两个 Tab。

默认通过 `npm start` 启动（默认端口 `3001`，可用环境变量 `PORT` 覆盖）。

## 2. 技术栈与目录结构

| 路径 | 说明 |
|------|------|
| `server.js` | Express：JSON 解析 API、静态资源、`/api/health`、其余 GET 回退到 `public/index.html` |
| `server/flowModel.js` | 从文本构建 `steps` / `departments` / `stages` |
| `public/index.html` | 页面结构、样式、View/JSON Tab |
| `public/js/app.js` | 请求解析、SVG 渲染、导出 JSON、Tab 切换 |

## 3. 数据流

1. 用户输入文本 → `POST /api/parse`，body `{ text }`。
2. `buildFlowModel(text)` 返回 `{ steps, departments, stages }`。
3. 前端 `renderDiagram(model)` 绘制 SVG，并生成 `layout`（画布尺寸、网格常量、节点 placements、边 edges）。
4. `buildExportDocument(model, layout)` 合并为带 `version` 的完整 JSON，在 JSON Tab 展示。

## 4. 泳道与连线（行为摘要）

- **纵轴**：`stages` 顺序；**横轴**：`departments` 顺序。
- **节点**：落在对应 `(stage, dept)` 单元格内，圆角矩形 + 阴影；步骤顺序与 `steps` 数组顺序一致。
- **锚点**：按 `colDiff`/`rowDiff` 主导方向选择左右边或上下边中点（见 `edgeAnchors`）。
- **斜向**（`from` 与 `to` 的 x、y 均不同）：用三次贝塞尔 `C`；否则用直线 `L`（统一用 `<path>` 绘制以便动画）。
- **箭头**：沿与可见边相同的 `path` 做 SMIL `animateMotion`，`rotate="auto"`，循环播放。

## 5. 导出 JSON 要点（`version` 当前为 `1.2.0`）

- `version`：格式版本，演进时递增。
- `stages` / `departments`：轴顺序。
- `steps[]`：`id`、`text`、`stage`、`dept`、`order`、`next`。
- `layout`：`canvas`、`grid`、`placements`、`edges`；边含 `pathD`、`kind`（`line` | `cubic`）、`arrowMotion`（`motionPathD`、`durationSec`、`rotate`）等。

---

## 6. 主要方法 JSDoc

### 6.1 服务端 `server/flowModel.js`

```js
/**
 * 从自然语言描述解析泳道图数据模型（供 /api/parse 使用）
 * @param {string} text - 用户输入的流程描述
 * @returns {{
 *   steps: Array<{ id: number, sentence: string, dept: string, stage: string }>,
 *   departments: string[],
 *   stages: string[]
 * }}
 */
function buildFlowModel(text) {}

/**
 * 按句号、分号、换行等切分句子
 * @param {string} text
 * @returns {string[]}
 */
function splitSentences(text) {}

/**
 * 根据关键词命中推断部门；未命中时默认「产品」
 * @param {string} sentence
 * @returns {string}
 */
function inferDept(sentence) {}

/**
 * 根据关键词命中推断阶段；未命中时默认「需求/立项」
 * @param {string} sentence
 * @returns {string}
 */
function inferStage(sentence) {}

/**
 * 保序去重；若结果为空则返回默认列表
 * @param {string[]} list
 * @param {string[]} defaults
 * @returns {string[]}
 */
function collectOrderedUnique(list, defaults) {}
```

### 6.2 前端 `public/js/app.js`

```js
/**
 * 将解析结果渲染为 SVG 泳道图，并返回与画布一致的 layout（含边、动画元数据）
 * @param {object} model - 服务端返回 { steps, departments, stages }
 * @returns {{
 *   canvas: { width: number, height: number },
 *   grid: object,
 *   placements: Array<{ stepId: number, row: number, col: number, rect: object, center: object }>,
 *   edges: object[]
 * }}
 */
function renderDiagram(model) {}

/**
 * 在指定 SVG 根节点下追加沿路径循环运动的箭头（与连线几何 path 一致）
 * @param {SVGSVGElement} svg
 * @param {string} motionPathD - SVG path d，与可见连线相同
 * @returns {{ motionPathD: string, durationSec: number, rotate: string }}
 */
function addAnimatedArrowAlongPath(svg, motionPathD) {}

/**
 * 合并语义模型与 layout，生成带 version 的导出文档（JSON Tab 内容）
 * @param {object} model
 * @param {object | null} layout - renderDiagram 返回值；无则仅语义字段
 * @returns {object}
 */
function buildExportDocument(model, layout) {}

/**
 * POST /api/parse，解析失败则抛错
 * @param {string} text
 * @returns {Promise<object>}
 */
async function fetchModel(text) {}

/**
 * 读取输入 → 请求解析 → 重绘 SVG → 更新 JSON Tab
 * @returns {Promise<void>}
 */
async function draw() {}

/**
 * 切换 View / JSON Tab 的 aria 与样式
 * @param {'view'|'json'} which
 */
function switchTab(which) {}

/**
 * JSON Tab 显示占位文案
 * @param {string} message
 */
function setExportJsonPlaceholder(message) {}

/**
 * JSON Tab 显示格式化后的导出对象
 * @param {object} doc
 */
function setExportJsonDocument(doc) {}
```

`renderDiagram` 内部辅助函数（不导出）：

```js
/**
 * 根据两节点在网格中的相对位置，决定连线起点/终点锚点（左右或上下边中点）
 * @param {{ col: number, row: number, rect: object }} fromPlacement
 * @param {{ col: number, row: number, rect: object }} toPlacement
 * @returns {{ from: {x:number,y:number}, to: {x:number,y:number} }}
 */
function edgeAnchors(fromPlacement, toPlacement) {}

/**
 * 判断锚点连线是否为斜向（非纯水平/纯垂直）
 */
function isSlantedSegment(from, to) {}

/**
 * 斜向时三次贝塞尔控制点（横向主导或纵向主导）
 */
function cubicControlPoints(from, to, colDiff, rowDiff) {}
```

---

## 7. HTTP 接口

| 方法 | 路径 | 说明 |
|------|------|------|
| `POST` | `/api/parse` | Body: `{ "text": string }` → 成功返回 `buildFlowModel` 结果 |
| `GET` | `/api/health` | `{ "ok": true }` |
| `GET` | `/*` | SPA 回退：`public/index.html` |

---

## 8. 演进说明

- 若修改导出结构或语义，请**递增** `FORMAT_VERSION`（`public/js/app.js`）
- 端口、静态资源路径变更时同步更新本文档「概述」与「目录结构」
