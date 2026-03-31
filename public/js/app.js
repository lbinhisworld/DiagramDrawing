(function () {
  /** 导出 JSON 的格式版本，演进时递增 */
  const FORMAT_VERSION = "1.2.0";

  const DEMO_TEXT =
    "客户提出需求并沟通目标；销售进行商机评估并推进立项；产品整理需求并输出方案；研发完成开发实现；测试执行验证并反馈问题；运维发布上线；运营跟踪数据并持续优化。";

  const GRID = {
    axisWidth: 140,
    laneWidth: 180,
    laneHeight: 130,
    headerHeight: 56,
    cardInsetX: 14,
    cardInsetY: 18,
    cardMarginX: 28,
    cardMarginY: 36
  };

  /**
   * 将解析结果渲染为 SVG 泳道图，并返回与画布一致的 layout（含边、箭头动画元数据）
   * @param {object} model - 服务端解析结果 `{ steps, departments, stages }`
   * @returns {{
   *   canvas: { width: number, height: number },
   *   grid: object,
   *   placements: Array<{ stepId: number, row: number, col: number, rect: object, center: object }>,
   *   edges: object[]
   * }}
   */
  function renderDiagram(model) {
    const svg = document.getElementById("diagram");
    const { axisWidth, laneWidth, laneHeight, headerHeight, cardInsetX, cardInsetY, cardMarginX, cardMarginY } =
      GRID;
    const width = axisWidth + model.departments.length * laneWidth;
    const height = headerHeight + model.stages.length * laneHeight;
    const NS = "http://www.w3.org/2000/svg";

    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("width", width);
    svg.setAttribute("height", height);
    svg.innerHTML = "";

    const defs = document.createElementNS(NS, "defs");
    const shadowFilter = document.createElementNS(NS, "filter");
    shadowFilter.setAttribute("id", "nodeShadow");
    shadowFilter.setAttribute("x", "-20%");
    shadowFilter.setAttribute("y", "-20%");
    shadowFilter.setAttribute("width", "140%");
    shadowFilter.setAttribute("height", "160%");
    const dropShadow = document.createElementNS(NS, "feDropShadow");
    dropShadow.setAttribute("dx", "0");
    dropShadow.setAttribute("dy", "2");
    dropShadow.setAttribute("stdDeviation", "2.2");
    dropShadow.setAttribute("flood-color", "#1e293b");
    dropShadow.setAttribute("flood-opacity", "0.2");
    shadowFilter.appendChild(dropShadow);
    defs.appendChild(shadowFilter);
    svg.appendChild(defs);

    function addRect(x, y, w, h, fill, stroke = "#dbe2ef", options = {}) {
      const r = document.createElementNS(NS, "rect");
      r.setAttribute("x", x);
      r.setAttribute("y", y);
      r.setAttribute("width", w);
      r.setAttribute("height", h);
      r.setAttribute("fill", fill);
      r.setAttribute("stroke", stroke);
      if (options.rx != null) r.setAttribute("rx", String(options.rx));
      if (options.ry != null) r.setAttribute("ry", String(options.ry));
      if (options.filter) r.setAttribute("filter", options.filter);
      svg.appendChild(r);
    }

    function addText(x, y, text, size = 13, bold = false, anchor = "middle", fill = "#1f2a37") {
      const t = document.createElementNS(NS, "text");
      t.setAttribute("x", x);
      t.setAttribute("y", y);
      t.setAttribute("font-size", String(size));
      t.setAttribute("fill", fill);
      t.setAttribute("text-anchor", anchor);
      t.setAttribute("font-weight", bold ? "700" : "400");
      t.setAttribute("dominant-baseline", "middle");
      t.textContent = text;
      svg.appendChild(t);
    }

    addRect(0, 0, width, height, "#ffffff");
    addRect(0, 0, axisWidth, headerHeight, "#eef4ff");
    addText(axisWidth / 2, headerHeight / 2, "阶段/部门", 13, true);

    model.departments.forEach((dept, i) => {
      const x = axisWidth + i * laneWidth;
      addRect(x, 0, laneWidth, headerHeight, "#f9fafb");
      addText(x + laneWidth / 2, headerHeight / 2, dept, 14, true);
    });

    model.stages.forEach((stage, row) => {
      const y = headerHeight + row * laneHeight;
      addRect(0, y, axisWidth, laneHeight, "#eef4ff");
      addText(axisWidth / 2, y + laneHeight / 2, stage, 14, true);
      for (let col = 0; col < model.departments.length; col += 1) {
        addRect(axisWidth + col * laneWidth, y, laneWidth, laneHeight, "#ffffff");
      }
    });

    /** @type {{ stepId: number, row: number, col: number, rect: object, center: object }[]} */
    const placements = [];

    model.steps.forEach((step) => {
      const col = model.departments.indexOf(step.dept);
      const row = model.stages.indexOf(step.stage);
      if (col < 0 || row < 0) return;

      const cellX = axisWidth + col * laneWidth;
      const cellY = headerHeight + row * laneHeight;
      const cardX = cellX + cardInsetX;
      const cardY = cellY + cardInsetY;
      const cardW = laneWidth - cardMarginX;
      const cardH = laneHeight - cardMarginY;
      addRect(cardX, cardY, cardW, cardH, "#eff6ff", "#9ec2ff", {
        rx: 10,
        ry: 10,
        filter: "url(#nodeShadow)"
      });
      addText(cardX + 12, cardY + 16, `#${step.id}`, 12, true, "start", "#1d4ed8");

      const text =
        step.sentence.length > 22 ? `${step.sentence.slice(0, 22)}...` : step.sentence;
      addText(cardX + 12, cardY + 40, text, 12, false, "start");

      placements.push({
        stepId: step.id,
        row,
        col,
        rect: { x: cardX, y: cardY, width: cardW, height: cardH },
        center: { x: cardX + cardW / 2, y: cardY + cardH / 2 }
      });
    });

    function rightMid(rect) {
      return { x: rect.x + rect.width, y: rect.y + rect.height / 2 };
    }

    function leftMid(rect) {
      return { x: rect.x, y: rect.y + rect.height / 2 };
    }

    function topMid(rect) {
      return { x: rect.x + rect.width / 2, y: rect.y };
    }

    function bottomMid(rect) {
      return { x: rect.x + rect.width / 2, y: rect.y + rect.height };
    }

    /**
     * 根据两节点在网格中的相对位置，决定连线起点/终点锚点（左右或上下边中点）
     * @param {{ col: number, row: number, rect: object }} fromPlacement
     * @param {{ col: number, row: number, rect: object }} toPlacement
     * @returns {{ from: { x: number, y: number }, to: { x: number, y: number } }}
     */
    function edgeAnchors(fromPlacement, toPlacement) {
      const colDiff = toPlacement.col - fromPlacement.col;
      const rowDiff = toPlacement.row - fromPlacement.row;

      if (Math.abs(colDiff) >= Math.abs(rowDiff) && colDiff !== 0) {
        if (colDiff > 0) {
          // 右方向：左节点右边中点 -> 右节点左边中点
          return { from: rightMid(fromPlacement.rect), to: leftMid(toPlacement.rect) };
        }
        // 左方向：右节点左边中点 -> 左节点右边中点（即当前 from 左边中点 -> to 右边中点）
        return { from: leftMid(fromPlacement.rect), to: rightMid(toPlacement.rect) };
      }

      if (rowDiff > 0) {
        // 下方向：上节点底边中点 -> 下节点顶边中点
        return { from: bottomMid(fromPlacement.rect), to: topMid(toPlacement.rect) };
      }
      // 上方向：下节点顶边中点 -> 上节点底边中点（即当前 from 顶边中点 -> to 底边中点）
      return { from: topMid(fromPlacement.rect), to: bottomMid(toPlacement.rect) };
    }

    const SEGMENT_EPS = 1e-6;
    const BEZIER_ALPHA = 0.45;

    /**
     * 判断锚点连线是否为斜向（非纯水平、非纯垂直）
     * @param {{ x: number, y: number }} from
     * @param {{ x: number, y: number }} to
     * @returns {boolean}
     */
    function isSlantedSegment(from, to) {
      return (
        Math.abs(from.x - to.x) > SEGMENT_EPS && Math.abs(from.y - to.y) > SEGMENT_EPS
      );
    }

    /**
     * 斜向连接时计算三次贝塞尔控制点（横向主导或纵向主导）
     * @param {{ x: number, y: number }} from
     * @param {{ x: number, y: number }} to
     * @param {number} colDiff
     * @param {number} rowDiff
     * @returns {{ cp1: { x: number, y: number }, cp2: { x: number, y: number } }}
     */
    function cubicControlPoints(from, to, colDiff, rowDiff) {
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const horizontalDominant = Math.abs(colDiff) >= Math.abs(rowDiff) && colDiff !== 0;
      if (horizontalDominant) {
        return {
          cp1: { x: from.x + BEZIER_ALPHA * dx, y: from.y },
          cp2: { x: to.x - BEZIER_ALPHA * dx, y: to.y }
        };
      }
      return {
        cp1: { x: from.x, y: from.y + BEZIER_ALPHA * dy },
        cp2: { x: to.x, y: to.y - BEZIER_ALPHA * dy }
      };
    }

    const ARROW_LEN = 8;
    const ARROW_HALF_W = 4;
    const ARROW_MOTION_DUR_SEC = 2.6;

    /**
     * 在 SVG 根节点下追加沿路径循环运动的箭头（与可见连线 path 几何一致）
     * 尖端置于局部原点，+x 为前进方向，配合 `animateMotion` 的 `rotate="auto"`
     * @param {SVGSVGElement} svg
     * @param {string} motionPathD - 与连线相同的 `d`（`M…L…` 或 `M…C…`）
     * @returns {{ motionPathD: string, durationSec: number, rotate: string }}
     */
    function addAnimatedArrowAlongPath(svg, motionPathD) {
      const g = document.createElementNS(NS, "g");
      const poly = document.createElementNS(NS, "polygon");
      poly.setAttribute("points", `0,0 ${-ARROW_LEN},${-ARROW_HALF_W} ${-ARROW_LEN},${ARROW_HALF_W}`);
      poly.setAttribute("fill", "#2563eb");
      g.appendChild(poly);
      const anim = document.createElementNS(NS, "animateMotion");
      anim.setAttribute("dur", `${ARROW_MOTION_DUR_SEC}s`);
      anim.setAttribute("repeatCount", "indefinite");
      anim.setAttribute("rotate", "auto");
      anim.setAttribute("calcMode", "linear");
      anim.setAttribute("path", motionPathD);
      g.appendChild(anim);
      svg.appendChild(g);
      return {
        motionPathD,
        durationSec: ARROW_MOTION_DUR_SEC,
        rotate: "auto"
      };
    }

    /** @type {{ fromStepId: number, toStepId: number, from: object, to: object, kind?: string, c1?: object, c2?: object, pathD?: string, arrowMotion?: object }[]} */
    const edges = [];
    for (let i = 0; i < placements.length - 1; i += 1) {
      const fromPlacement = placements[i];
      const toPlacement = placements[i + 1];
      const colDiff = toPlacement.col - fromPlacement.col;
      const rowDiff = toPlacement.row - fromPlacement.row;
      const anchors = edgeAnchors(fromPlacement, toPlacement);
      const from = anchors.from;
      const to = anchors.to;

      if (isSlantedSegment(from, to)) {
        const { cp1, cp2 } = cubicControlPoints(from, to, colDiff, rowDiff);
        const d = `M ${from.x} ${from.y} C ${cp1.x} ${cp1.y} ${cp2.x} ${cp2.y} ${to.x} ${to.y}`;
        const pathEl = document.createElementNS(NS, "path");
        pathEl.setAttribute("d", d);
        pathEl.setAttribute("fill", "none");
        pathEl.setAttribute("stroke", "#2563eb");
        pathEl.setAttribute("stroke-width", "2");
        svg.appendChild(pathEl);

        const arrowMotion = addAnimatedArrowAlongPath(svg, d);

        edges.push({
          fromStepId: fromPlacement.stepId,
          toStepId: toPlacement.stepId,
          from: { ...from },
          to: { ...to },
          kind: "cubic",
          c1: { ...cp1 },
          c2: { ...cp2 },
          pathD: d,
          arrowMotion
        });
      } else {
        const d = `M ${from.x} ${from.y} L ${to.x} ${to.y}`;
        const pathEl = document.createElementNS(NS, "path");
        pathEl.setAttribute("d", d);
        pathEl.setAttribute("fill", "none");
        pathEl.setAttribute("stroke", "#2563eb");
        pathEl.setAttribute("stroke-width", "2");
        svg.appendChild(pathEl);

        const arrowMotion = addAnimatedArrowAlongPath(svg, d);

        edges.push({
          fromStepId: fromPlacement.stepId,
          toStepId: toPlacement.stepId,
          from: { ...from },
          to: { ...to },
          kind: "line",
          pathD: d,
          arrowMotion
        });
      }
    }

    return {
      canvas: { width, height },
      grid: { ...GRID },
      placements,
      edges
    };
  }

  /**
   * 合并语义模型与 layout，生成带 `version` 的导出文档（JSON Tab 内容）
   * @param {object} model - `{ steps, departments, stages }`
   * @param {object | null} layout - `renderDiagram` 返回值；为 `null` 时仅输出语义字段
   * @returns {object}
   */
  function buildExportDocument(model, layout) {
    const steps = model.steps.map((s, i) => ({
      id: s.id,
      text: s.sentence,
      stage: s.stage,
      dept: s.dept,
      order: i + 1,
      next: i < model.steps.length - 1 ? model.steps[i + 1].id : null
    }));

    const doc = {
      version: FORMAT_VERSION,
      stages: model.stages.slice(),
      departments: model.departments.slice(),
      steps
    };

    if (layout) {
      doc.layout = layout;
    }

    return doc;
  }

  /**
   * JSON Tab 显示占位文案（加载中、错误提示等）
   * @param {string} message
   */
  function setExportJsonPlaceholder(message) {
    const el = document.getElementById("exportJson");
    el.textContent = message;
    el.classList.add("is-empty");
  }

  /**
   * JSON Tab 显示格式化后的导出对象
   * @param {object} doc
   */
  function setExportJsonDocument(doc) {
    const el = document.getElementById("exportJson");
    el.textContent = JSON.stringify(doc, null, 2);
    el.classList.remove("is-empty");
  }

  /**
   * 切换 View / JSON Tab 的样式与无障碍属性
   * @param {'view'|'json'} which
   */
  function switchTab(which) {
    const viewBtn = document.getElementById("tabViewBtn");
    const jsonBtn = document.getElementById("tabJsonBtn");
    const viewPanel = document.getElementById("tabViewPanel");
    const jsonPanel = document.getElementById("tabJsonPanel");

    const isView = which === "view";
    viewBtn.classList.toggle("is-active", isView);
    jsonBtn.classList.toggle("is-active", !isView);
    viewBtn.setAttribute("aria-selected", String(isView));
    jsonBtn.setAttribute("aria-selected", String(!isView));
    viewPanel.classList.toggle("is-active", isView);
    jsonPanel.classList.toggle("is-active", !isView);
    viewPanel.setAttribute("aria-hidden", String(!isView));
    jsonPanel.setAttribute("aria-hidden", String(isView));
  }

  document.getElementById("tabViewBtn").addEventListener("click", () => switchTab("view"));
  document.getElementById("tabJsonBtn").addEventListener("click", () => switchTab("json"));

  /**
   * 调用 `POST /api/parse` 获取泳道数据模型
   * @param {string} text
   * @returns {Promise<object>}
   * @throws {Error} HTTP 非 2xx 或响应结构不完整
   */
  async function fetchModel(text) {
    const res = await fetch("/api/parse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `请求失败 (${res.status})`);
    }
    if (!data.steps || !data.departments || !data.stages) {
      throw new Error("服务端返回数据格式异常");
    }
    return data;
  }

  /**
   * 读取输入 → 请求解析 → 重绘 SVG → 更新 JSON Tab
   * @returns {Promise<void>}
   */
  async function draw() {
    const input = document.getElementById("flowInput");
    const btn = document.getElementById("drawBtn");
    const text = input.value.trim();
    if (!text) {
      alert("请先输入企业流程描述内容。");
      return;
    }
    btn.disabled = true;
    setExportJsonPlaceholder("正在解析并生成 JSON…");
    try {
      const model = await fetchModel(text);
      const layout = renderDiagram(model);
      setExportJsonDocument(buildExportDocument(model, layout));
    } catch (e) {
      setExportJsonPlaceholder(e.message || "绘制失败，无法生成 JSON。");
      alert(e.message || "绘制失败");
    } finally {
      btn.disabled = false;
    }
  }

  document.getElementById("drawBtn").addEventListener("click", draw);

  const input = document.getElementById("flowInput");
  input.value = DEMO_TEXT;
  setExportJsonPlaceholder("正在解析并生成 JSON…");
  draw();
})();
