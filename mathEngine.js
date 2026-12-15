/**
 * DeriveIt — Symbolic Math Engine
 * Wraps Math.js for symbolic differentiation, simplification, LaTeX formatting,
 * and numerical evaluation for graph plotting and verification.
 */
(function (global) {
  "use strict";

  /**
   * Check whether an AST node depends on the differentiation variable.
   * @param {object} node
   * @param {string} variable
   * @returns {boolean}
   */
  function dependsOn(node, variable) {
    if (!node) return false;
    let found = false;
    node.traverse(function (n) {
      if (n.isSymbolNode && n.name === variable) {
        found = true;
      }
    });
    return found;
  }

  /**
   * Unwrap outer ParenthesisNode layers.
   * @param {object} node
   * @returns {object}
   */
  function unwrapParens(node) {
    let cur = node;
    while (cur && cur.isParenthesisNode) {
      cur = cur.content;
    }
    return cur;
  }

  /**
   * Convert a Math.js AST node (or user AST node) to clean LaTeX.
   * Distinguishes ln (natural log) from log/log10 (common log base 10).
   * @param {object} node
   * @returns {string}
   */
  function toLatex(node) {
    if (!node) return "";
    // Convert log -> ln and log10 -> log_10 in LaTeX output when coming from mathjs AST,
    // while preserving user-facing `ln` and `log`.
    let tex = node.toTex({ parenthesis: "keep", implicit: "hide" });
    // Math.js outputs \ln for log() and \log_{10} for log10(), and \mathrm{ln} for unknown fn ln.
    tex = tex.replace(/\\mathrm\{ln\}/g, "\\ln");
    tex = tex.replace(/\\mathrm\{log\}/g, "\\log");
    tex = tex.replace(/\\cdot\s*/g, "");
    return tex;
  }

  /**
   * Convert a Math.js AST node to clean plain-text math.
   * @param {object} node
   * @returns {string}
   */
  function toPlainString(node) {
    if (!node) return "";
    return node.toString({ parenthesis: "auto", implicit: "show" });
  }

  /**
   * Compute symbolic derivative using Math.js and simplify.
   * Note: mathJsAst uses log() for natural log and log10() for common log.
   * @param {object} mathJsAst
   * @param {string} variable
   * @returns {{ rawDeriv: object, simplifiedDeriv: object }}
   */
  function symbolicDerivative(mathJsAst, variable) {
    const rawDeriv = math.derivative(mathJsAst, variable);
    const simplifiedDeriv = math.simplify(rawDeriv);
    return { rawDeriv, simplifiedDeriv };
  }

  /**
   * Compile an AST node into a safe evaluation function f(val).
   * Returns null if evaluation fails or produces non-finite numbers.
   * @param {object} mathJsAst
   * @param {string} variable
   * @returns {(x: number) => number}
   */
  function compileEvaluator(mathJsAst, variable) {
    const compiled = mathJsAst.compile();
    return function (val) {
      try {
        const scope = {};
        scope[variable] = val;
        const result = compiled.evaluate(scope);
        if (typeof result === "number" && Number.isFinite(result)) {
          return result;
        }
        return NaN;
      } catch (_err) {
        return NaN;
      }
    };
  }

  /**
   * Verify that two Math.js ASTs are numerically equivalent across sample points.
   * Used to guarantee our step-by-step engine matches the symbolic derivative.
   * @param {object} astA
   * @param {object} astB
   * @param {string} variable
   * @returns {boolean}
   */
  function areEquivalent(astA, astB, variable) {
    const fnA = compileEvaluator(astA, variable);
    const fnB = compileEvaluator(astB, variable);
    const testPoints = [-3.2, -1.7, -0.5, 0.35, 0.8, 1.4, 2.3, 4.1];
    let validCount = 0;

    for (const pt of testPoints) {
      const a = fnA(pt);
      const b = fnB(pt);
      if (Number.isFinite(a) && Number.isFinite(b)) {
        validCount++;
        const tol = 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));
        if (Math.abs(a - b) > tol) {
          return false;
        }
      } else if (Number.isFinite(a) !== Number.isFinite(b)) {
        return false;
      }
    }
    return validCount > 0;
  }

  global.DeriveMathEngine = {
    dependsOn,
    unwrapParens,
    toLatex,
    toPlainString,
    symbolicDerivative,
    compileEvaluator,
    areEquivalent
  };
})(typeof window !== "undefined" ? window : globalThis);
