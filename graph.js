(function (global) {
  "use strict";

  const { evaluateAST } = global.DeriveParser;

  class DerivativeGraph {
    constructor(canvas, coordsEl) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.coordsEl = coordsEl;

      this.xMin = -6;
      this.xMax = 6;
      this.yMin = -6;
      this.yMax = 6;

      this.originalAST = null;
      this.derivativeAST = null;
      this.hoverX = null;

      this.bindEvents();
    }

    bindEvents() {
      this.canvas.addEventListener("mousemove", (e) => {
        const rect = this.canvas.getBoundingClientRect();
        const px = e.clientX - rect.left;
        if (rect.width <= 0) return;
        const x = this.xMin + (px / rect.width) * (this.xMax - this.xMin);
        this.hoverX = x;
        this.updateCoordsReadout(x);
        this.draw();
      });

      this.canvas.addEventListener("mouseleave", () => {
        this.hoverX = null;
        if (this.coordsEl) {
          this.coordsEl.textContent = "Move cursor over graph to inspect values";
        }
        this.draw();
      });

      window.addEventListener("resize", () => this.draw());
    }

    setFunctions(originalAST, derivativeAST) {
      this.originalAST = originalAST;
      this.derivativeAST = derivativeAST;
      this.resetView();
    }

    clear() {
      this.originalAST = null;
      this.derivativeAST = null;
      this.hoverX = null;
      if (this.coordsEl) {
        this.coordsEl.textContent = "Move cursor over graph to inspect values";
      }
      this.draw();
    }

    resetView() {
      this.xMin = -6;
      this.xMax = 6;
      this.autoScaleY();
      this.draw();
    }

    zoom(factor) {
      const xCenter = (this.xMin + this.xMax) / 2;
      const yCenter = (this.yMin + this.yMax) / 2;
      const halfX = ((this.xMax - this.xMin) / 2) * factor;
      const halfY = ((this.yMax - this.yMin) / 2) * factor;

      if (halfX < 0.5 || halfX > 200) return;
      this.xMin = xCenter - halfX;
      this.xMax = xCenter + halfX;
      this.yMin = yCenter - halfY;
      this.yMax = yCenter + halfY;
      this.draw();
    }

    autoScaleY() {
      if (!this.originalAST || !this.derivativeAST) {
        this.yMin = -6;
        this.yMax = 6;
        return;
      }

      const samples = [];
      const steps = 240;
      for (let i = 0; i <= steps; i++) {
        const x = this.xMin + (i / steps) * (this.xMax - this.xMin);
        const y1 = evaluateAST(this.originalAST, x);
        const y2 = evaluateAST(this.derivativeAST, x);
        if (Number.isFinite(y1) && Math.abs(y1) < 1e4) samples.push(y1);
        if (Number.isFinite(y2) && Math.abs(y2) < 1e4) samples.push(y2);
      }

      if (samples.length === 0) {
        this.yMin = -6;
        this.yMax = 6;
        return;
      }

      samples.sort((a, b) => a - b);
      // Use 5th and 95th percentiles to avoid asymptotes flattening normal curves
      const loIdx = Math.floor(samples.length * 0.05);
      const hiIdx = Math.min(samples.length - 1, Math.ceil(samples.length * 0.95));
      let minVal = samples[loIdx];
      let maxVal = samples[hiIdx];

      if (minVal === maxVal) {
        minVal -= 3;
        maxVal += 3;
      }

      const span = maxVal - minVal;
      const pad = Math.max(span * 0.2, 1);
      this.yMin = Math.max(-50, Math.min(-2, minVal - pad));
      this.yMax = Math.min(50, Math.max(2, maxVal + pad));

      // Keep symmetric-ish if close to zero
      if (this.yMin > -1) this.yMin = -2;
      if (this.yMax < 1) this.yMax = 2;
    }

    updateCoordsReadout(x) {
      if (!this.coordsEl) return;
      if (!this.originalAST || !this.derivativeAST) {
        this.coordsEl.textContent = `x = ${x.toFixed(2)}`;
        return;
      }
      const fx = evaluateAST(this.originalAST, x);
      const dfx = evaluateAST(this.derivativeAST, x);
      const fxText = Number.isFinite(fx) ? fx.toFixed(2) : "undef";
      const dfxText = Number.isFinite(dfx) ? dfx.toFixed(2) : "undef";
      this.coordsEl.textContent = `x = ${x.toFixed(2)} | f(x) = ${fxText} | f'(x) = ${dfxText}`;
    }

    niceStep(range) {
      const rough = range / 8;
      const pow10 = Math.pow(10, Math.floor(Math.log10(rough)));
      const norm = rough / pow10;
      if (norm < 1.5) return 1 * pow10;
      if (norm < 3.5) return 2 * pow10;
      if (norm < 7.5) return 5 * pow10;
      return 10 * pow10;
    }

    toPxX(x, width) {
      return ((x - this.xMin) / (this.xMax - this.xMin)) * width;
    }

    toPxY(y, height) {
      return height - ((y - this.yMin) / (this.yMax - this.yMin)) * height;
    }

    draw() {
      const dpr = window.devicePixelRatio || 1;
      const cssWidth = this.canvas.clientWidth || 640;
      const cssHeight = this.canvas.clientHeight || 440;

      if (this.canvas.width !== Math.round(cssWidth * dpr) || this.canvas.height !== Math.round(cssHeight * dpr)) {
        this.canvas.width = Math.round(cssWidth * dpr);
        this.canvas.height = Math.round(cssHeight * dpr);
      }

      const ctx = this.ctx;
      ctx.save();
      ctx.scale(dpr, dpr);

      const width = cssWidth;
      const height = cssHeight;

      // Background
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, width, height);

      // Grid lines
      const xStep = this.niceStep(this.xMax - this.xMin);
      const yStep = this.niceStep(this.yMax - this.yMin);

      ctx.strokeStyle = "#ECEAE2";
      ctx.lineWidth = 1;

      const xStart = Math.ceil(this.xMin / xStep) * xStep;
      for (let x = xStart; x <= this.xMax; x += xStep) {
        const px = this.toPxX(x, width);
        ctx.beginPath();
        ctx.moveTo(px, 0);
        ctx.lineTo(px, height);
        ctx.stroke();
      }

      const yStart = Math.ceil(this.yMin / yStep) * yStep;
      for (let y = yStart; y <= this.yMax; y += yStep) {
        const py = this.toPxY(y, height);
        ctx.beginPath();
        ctx.moveTo(0, py);
        ctx.lineTo(width, py);
        ctx.stroke();
      }

      // Coordinate axes
      ctx.strokeStyle = "#687386";
      ctx.lineWidth = 1.5;
      const zeroX = this.toPxX(0, width);
      const zeroY = this.toPxY(0, height);

      if (zeroX >= 0 && zeroX <= width) {
        ctx.beginPath();
        ctx.moveTo(zeroX, 0);
        ctx.lineTo(zeroX, height);
        ctx.stroke();
      }

      if (zeroY >= 0 && zeroY <= height) {
        ctx.beginPath();
        ctx.moveTo(0, zeroY);
        ctx.lineTo(width, zeroY);
        ctx.stroke();
      }

      // Tick labels
      ctx.fillStyle = "#687386";
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      const labelY = Math.min(Math.max(zeroY + 5, 6), height - 18);

      for (let x = xStart; x <= this.xMax; x += xStep) {
        if (Math.abs(x) < xStep * 0.01) continue;
        const px = this.toPxX(x, width);
        ctx.fillText(Number(x.toFixed(2)).toString(), px, labelY);
      }

      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      const labelX = Math.min(Math.max(zeroX - 6, 28), width - 6);

      for (let y = yStart; y <= this.yMax; y += yStep) {
        if (Math.abs(y) < yStep * 0.01) continue;
        const py = this.toPxY(y, height);
        ctx.fillText(Number(y.toFixed(2)).toString(), labelX, py);
      }

      // Plot curves
      if (this.originalAST) {
        this.plotCurve(this.originalAST, "#17233B", 2.5, [], width, height);
      }
      if (this.derivativeAST) {
        this.plotCurve(this.derivativeAST, "#D98778", 2.5, [7, 4], width, height);
      }

      // Hover crosshair
      if (this.hoverX !== null && this.originalAST && this.derivativeAST) {
        const px = this.toPxX(this.hoverX, width);
        ctx.strokeStyle = "#B9B5D8";
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(px, 0);
        ctx.lineTo(px, height);
        ctx.stroke();
        ctx.setLineDash([]);

        this.drawPoint(this.hoverX, evaluateAST(this.originalAST, this.hoverX), "#17233B", width, height);
        this.drawPoint(this.hoverX, evaluateAST(this.derivativeAST, this.hoverX), "#D98778", width, height);
      }

      ctx.restore();
    }

    drawPoint(x, y, color, width, height) {
      if (!Number.isFinite(y)) return;
      const px = this.toPxX(x, width);
      const py = this.toPxY(y, height);
      if (py < -10 || py > height + 10) return;

      const ctx = this.ctx;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(px, py, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    plotCurve(ast, color, lineWidth, dash, width, height) {
      const ctx = this.ctx;
      const samples = Math.max(400, Math.round(width * 1.5));
      const yRange = this.yMax - this.yMin;

      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.lineJoin = "round";
      ctx.setLineDash(dash);

      let penDown = false;
      let prevY = null;

      ctx.beginPath();
      for (let i = 0; i <= samples; i++) {
        const x = this.xMin + (i / samples) * (this.xMax - this.xMin);
        const y = evaluateAST(ast, x);

        if (!Number.isFinite(y) || Math.abs(y) > 1e5) {
          penDown = false;
          prevY = null;
          continue;
        }

        // Break path on vertical asymptotes
        if (prevY !== null && Math.abs(y - prevY) > yRange * 0.75 && Math.sign(y) !== Math.sign(prevY)) {
          penDown = false;
        }

        const px = this.toPxX(x, width);
        const py = this.toPxY(y, height);

        if (!penDown) {
          ctx.moveTo(px, py);
          penDown = true;
        } else {
          ctx.lineTo(px, py);
        }
        prevY = y;
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  global.DerivativeGraph = DerivativeGraph;
})(window);
