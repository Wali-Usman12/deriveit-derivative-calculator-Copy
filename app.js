(function () {
  "use strict";

  const { parseExpression } = window.DeriveParser;
  const { differentiate } = window.DeriveDifferentiator;
  const DerivativeGraph = window.DerivativeGraph;

  const DIFFERENTIATION_RULES = [
    {
      name: "Power Rule",
      formula: "d/dx [x^n] = n * x^(n - 1)",
      explanation: "Bring the exponent down as a coefficient and reduce the exponent by 1.",
      example: "d/dx [x^3] = 3x^2"
    },
    {
      name: "Constant Rule",
      formula: "d/dx [c] = 0",
      explanation: "A constant does not change as x changes, so its rate of change is always zero.",
      example: "d/dx [7] = 0"
    },
    {
      name: "Constant Multiple Rule",
      formula: "d/dx [c * f(x)] = c * f'(x)",
      explanation: "A constant factor can be pulled outside the derivative before differentiating.",
      example: "d/dx [5x^4] = 5 * 4x^3 = 20x^3"
    },
    {
      name: "Sum and Difference Rule",
      formula: "d/dx [f(x) ± g(x)] = f'(x) ± g'(x)",
      explanation: "Differentiate each added or subtracted term separately and combine the results.",
      example: "d/dx [x^2 + 3x] = 2x + 3"
    },
    {
      name: "Product Rule",
      formula: "d/dx [u * v] = u' * v + u * v'",
      explanation: "For two multiplied functions, add the derivative of the first times the second to the first times the derivative of the second.",
      example: "d/dx [x * sin(x)] = sin(x) + x * cos(x)"
    },
    {
      name: "Quotient Rule",
      formula: "d/dx [u / v] = (u' * v - u * v') / v^2",
      explanation: "Subtract u * v' from u' * v, then divide the result by the square of the denominator.",
      example: "d/dx [x / (x + 1)] = 1 / (x + 1)^2"
    },
    {
      name: "Chain Rule",
      formula: "d/dx [f(g(x))] = f'(g(x)) * g'(x)",
      explanation: "Differentiate the outer function evaluated at the inner function, then multiply by the derivative of the inner function.",
      example: "d/dx [(3x + 2)^4] = 4(3x + 2)^3 * 3 = 12(3x + 2)^3"
    },
    {
      name: "Exponential Rules",
      formula: "d/dx [e^x] = e^x  |  d/dx [a^x] = a^x * ln(a)",
      explanation: "The natural exponential e^x is its own derivative; general bases a^x multiply by ln(a).",
      example: "d/dx [e^(2x)] = 2e^(2x)"
    },
    {
      name: "Logarithmic Rules",
      formula: "d/dx [ln(x)] = 1 / x  (x > 0)",
      explanation: "The derivative of the natural logarithm ln(x) is the reciprocal 1/x (multiplied by u' when using Chain Rule).",
      example: "d/dx [ln(3x)] = 3 / (3x)"
    },
    {
      name: "Trigonometric Rules",
      formula: "d/dx[sin(x)] = cos(x), d/dx[cos(x)] = -sin(x), d/dx[tan(x)] = sec^2(x)",
      explanation: "Standard derivatives for trigonometric functions, paired with the Chain Rule when the angle is a function of x.",
      example: "d/dx [sin(x)] = cos(x)"
    }
  ];

  // DOM Elements
  const form = document.getElementById("calc-form");
  const exprInput = document.getElementById("expr-input");
  const clearBtn = document.getElementById("clear-btn");
  const errorBox = document.getElementById("error-box");
  const originalOutput = document.getElementById("original-output");
  const derivativeOutput = document.getElementById("derivative-output");
  const stepsContainer = document.getElementById("steps-container");
  const rulesUsedCount = document.getElementById("rules-used-count");
  const rulesGrid = document.getElementById("rules-grid");
  const canvas = document.getElementById("derivative-graph");
  const coordsEl = document.getElementById("graph-coords");

  const graph = new DerivativeGraph(canvas, coordsEl);

  function renderRulesSection() {
    rulesGrid.innerHTML = DIFFERENTIATION_RULES.map(
      (rule, idx) => `
      <article class="rule-card">
        <div class="rule-card-header">
          <h3>${rule.name}</h3>
          <span class="rule-index">Rule ${String(idx + 1).padStart(2, "0")}</span>
        </div>
        <div class="rule-formula">${escapeHTML(rule.formula)}</div>
        <p class="rule-desc">${escapeHTML(rule.explanation)}</p>
        <p class="rule-example"><strong>Example:</strong> <code>${escapeHTML(rule.example)}</code></p>
      </article>
    `
    ).join("");
  }

  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showError(message) {
    errorBox.textContent = message;
    errorBox.hidden = false;
    originalOutput.textContent = "—";
    derivativeOutput.textContent = "—";
    rulesUsedCount.textContent = "";
    stepsContainer.innerHTML = `<div class="steps-empty">Enter a valid expression above to view the step-by-step rules.</div>`;
    graph.clear();
  }

  function hideError() {
    errorBox.hidden = true;
    errorBox.textContent = "";
  }

  function renderSolution(result) {
    hideError();
    originalOutput.textContent = `f(x) = ${result.originalText}`;
    derivativeOutput.textContent = `f'(x) = ${result.derivativeText}`;

    const ruleCount = result.rulesUsed.length;
    rulesUsedCount.textContent = `${ruleCount} ${ruleCount === 1 ? "rule" : "rules"} applied`;

    const stepCards = result.steps
      .map(
        (step, idx) => `
      <div class="step-card">
        <div class="step-top">
          <span class="step-number">Step ${idx + 1}</span>
          <span class="step-rule-badge">${escapeHTML(step.rule)}</span>
        </div>
        <p class="step-explanation">${escapeHTML(step.explanation)}</p>
        <div class="step-math">${escapeHTML(step.expression)}</div>
      </div>
    `
      )
      .join("");

    const finalCard = `
      <div class="step-card step-final">
        <div class="step-top">
          <span class="step-number">Final Answer</span>
          <span class="step-rule-badge">Simplified Derivative</span>
        </div>
        <p class="step-explanation">Combining and simplifying all differentiated terms gives the final derivative:</p>
        <div class="step-math">f'(x) = ${escapeHTML(result.derivativeText)}</div>
      </div>
    `;

    stepsContainer.innerHTML = stepCards + finalCard;
    graph.setFunctions(result.originalAST, result.derivativeAST);
  }

  function runCalculation(rawInput) {
    try {
      const ast = parseExpression(rawInput);
      const result = differentiate(ast);
      renderSolution(result);
    } catch (err) {
      showError(err.message || "Could not parse the expression. Please check your syntax.");
    }
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    runCalculation(exprInput.value);
  });

  clearBtn.addEventListener("click", () => {
    exprInput.value = "";
    exprInput.focus();
    hideError();
    originalOutput.textContent = "—";
    derivativeOutput.textContent = "—";
    rulesUsedCount.textContent = "";
    stepsContainer.innerHTML = `<div class="steps-empty">Calculator cleared. Enter an expression or choose an example below.</div>`;
    graph.clear();
  });

  // Quick symbol insert buttons
  document.querySelectorAll("[data-insert]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const snippet = btn.getAttribute("data-insert");
      const start = exprInput.selectionStart ?? exprInput.value.length;
      const end = exprInput.selectionEnd ?? exprInput.value.length;
      const val = exprInput.value;
      exprInput.value = val.slice(0, start) + snippet + val.slice(end);
      const cursor = start + snippet.length;
      exprInput.focus();
      exprInput.setSelectionRange(cursor, cursor);
    });
  });

  // Quick sample chips inside calculator
  document.querySelectorAll("[data-expr]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const expr = btn.getAttribute("data-expr");
      exprInput.value = expr;
      runCalculation(expr);
    });
  });

  // Worked Examples section buttons
  document.querySelectorAll("[data-example]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const expr = btn.getAttribute("data-example");
      exprInput.value = expr;
      runCalculation(expr);
      document.getElementById("calculator").scrollIntoView({ behavior: "smooth" });
    });
  });

  // Graph controls
  document.getElementById("zoom-in-btn").addEventListener("click", () => graph.zoom(0.75));
  document.getElementById("zoom-out-btn").addEventListener("click", () => graph.zoom(1.33));
  document.getElementById("zoom-reset-btn").addEventListener("click", () => graph.resetView());

  // Initialize
  renderRulesSection();
  runCalculation(exprInput.value);
})();
