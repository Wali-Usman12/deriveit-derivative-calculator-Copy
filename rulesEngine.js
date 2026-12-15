/**
 * DeriveIt — AST-Based Step-by-Step Differentiation Engine
 * Walks the parsed Math.js AST, applies exact calculus rules at each node,
 * records mathematically equivalent intermediate expressions, and verifies
 * the final result against Math.js's independent symbolic derivative.
 */
(function (global) {
  "use strict";

  const { dependsOn, unwrapParens, toLatex, toPlainString, symbolicDerivative, areEquivalent } =
    global.DeriveMathEngine;
  const { toMathJsAst } = global.DeriveParser;

  const TRIG_RULES = {
    sin: {
      rule: "Trigonometric Rule (Sine)",
      formula: "\\frac{d}{dx}[\\sin(u)] = \\cos(u)",
      derivNode: (u) => new math.FunctionNode("cos", [u]),
      explanation: "The derivative of sin(u) is cos(u)."
    },
    cos: {
      rule: "Trigonometric Rule (Cosine)",
      formula: "\\frac{d}{dx}[\\cos(u)] = -\\sin(u)",
      derivNode: (u) => new math.OperatorNode("-", "unaryMinus", [new math.FunctionNode("sin", [u])]),
      explanation: "The derivative of cos(u) is -sin(u)."
    },
    tan: {
      rule: "Trigonometric Rule (Tangent)",
      formula: "\\frac{d}{dx}[\\tan(u)] = \\sec^2(u)",
      derivNode: (u) =>
        new math.OperatorNode("^", "pow", [
          new math.FunctionNode("sec", [u]),
          new math.ConstantNode(2)
        ]),
      explanation: "The derivative of tan(u) is sec²(u)."
    },
    cot: {
      rule: "Trigonometric Rule (Cotangent)",
      formula: "\\frac{d}{dx}[\\cot(u)] = -\\csc^2(u)",
      derivNode: (u) =>
        new math.OperatorNode("-", "unaryMinus", [
          new math.OperatorNode("^", "pow", [
            new math.FunctionNode("csc", [u]),
            new math.ConstantNode(2)
          ])
        ]),
      explanation: "The derivative of cot(u) is -csc²(u)."
    },
    sec: {
      rule: "Trigonometric Rule (Secant)",
      formula: "\\frac{d}{dx}[\\sec(u)] = \\sec(u)\\tan(u)",
      derivNode: (u) =>
        new math.OperatorNode("*", "multiply", [
          new math.FunctionNode("sec", [u]),
          new math.FunctionNode("tan", [u])
        ]),
      explanation: "The derivative of sec(u) is sec(u)·tan(u)."
    },
    csc: {
      rule: "Trigonometric Rule (Cosecant)",
      formula: "\\frac{d}{dx}[\\csc(u)] = -\\csc(u)\\cot(u)",
      derivNode: (u) =>
        new math.OperatorNode("-", "unaryMinus", [
          new math.OperatorNode("*", "multiply", [
            new math.FunctionNode("csc", [u]),
            new math.FunctionNode("cot", [u])
          ])
        ]),
      explanation: "The derivative of csc(u) is -csc(u)·cot(u)."
    }
  };

  /**
   * Flatten top-level + and - binary nodes into signed terms: { sign: 1 | -1, node }.
   * @param {object} node
   * @returns {Array<{ sign: number, node: object }>}
   */
  function flattenSumTerms(node) {
    const cur = unwrapParens(node);
    if (cur.isOperatorNode && cur.args.length === 2 && (cur.op === "+" || cur.op === "-")) {
      const leftTerms = flattenSumTerms(cur.args[0]);
      const rightTerms = flattenSumTerms(cur.args[1]).map((t) => ({
        sign: cur.op === "-" ? -t.sign : t.sign,
        node: t.node
      }));
      return leftTerms.concat(rightTerms);
    }
    return [{ sign: 1, node: cur }];
  }

  /**
   * Simplify an AST node safely while keeping ln/log distinct.
   * @param {object} userAst
   * @returns {object}
   */
  function simplifyUserAst(userAst) {
    // Convert ln -> __ln_fn__? No, math.simplify preserves unknown functions like ln,
    // except log10 vs log. Let's simplify on mathJsAst then map log -> ln, log10 -> log!
    const mAst = toMathJsAst(userAst);
    const simp = math.simplify(mAst);
    return simp.transform(function (n) {
      if (n.isFunctionNode && n.fn && n.fn.name === "log") {
        return new math.FunctionNode("ln", n.args);
      }
      if (n.isFunctionNode && n.fn && n.fn.name === "log10") {
        return new math.FunctionNode("log", n.args);
      }
      return n;
    });
  }

  /**
   * Build a clean step object.
   */
  function makeStep(rule, explanation, latex) {
    return { rule, explanation, latex };
  }

  /**
   * Recursive AST differentiator returning { derivNode, steps, rulesUsed }.
   * @param {object} rawNode
   * @param {string} variable
   * @param {number} depth
   */
  function diffNode(rawNode, variable, depth) {
    const node = unwrapParens(rawNode);
    const steps = [];
    const rulesUsed = new Set();

    // 1. Constant Rule
    if (!dependsOn(node, variable)) {
      const zero = new math.ConstantNode(0);
      rulesUsed.add("Constant Rule");
      steps.push(
        makeStep(
          "Constant Rule",
          `The derivative of the constant ${toPlainString(node)} with respect to ${variable} is 0.`,
          `\\frac{d}{d${variable}}\\left[${toLatex(node)}\\right] = 0`
        )
      );
      return { derivNode: zero, steps, rulesUsed };
    }

    // 2. Identity Variable (Power Rule n = 1)
    if (node.isSymbolNode && node.name === variable) {
      const one = new math.ConstantNode(1);
      rulesUsed.add("Power Rule");
      steps.push(
        makeStep(
          "Power Rule",
          `Using d/d${variable}(${variable}ⁿ) = n·${variable}ⁿ⁻¹ with n = 1, the derivative of ${variable} is 1.`,
          `\\frac{d}{d${variable}}\\left[${variable}\\right] = 1`
        )
      );
      return { derivNode: one, steps, rulesUsed };
    }

    // 3. Unary Minus
    if (node.isOperatorNode && node.isUnary() && node.op === "-") {
      const inner = diffNode(node.args[0], variable, depth + 1);
      inner.rulesUsed.forEach((r) => rulesUsed.add(r));
      rulesUsed.add("Constant Multiple Rule");
      const negated = new math.OperatorNode("-", "unaryMinus", [inner.derivNode]);
      steps.push(
        makeStep(
          "Constant Multiple Rule",
          `Factor out -1 and differentiate ${toPlainString(node.args[0])}.`,
          `\\frac{d}{d${variable}}\\left[-\\left(${toLatex(node.args[0])}\\right)\\right] = -\\left(${toLatex(inner.derivNode)}\\right)`
        )
      );
      steps.push(...inner.steps);
      return { derivNode: simplifyUserAst(negated), steps, rulesUsed };
    }

    // 4. Sum and Difference Rule
    if (node.isOperatorNode && node.args.length === 2 && (node.op === "+" || node.op === "-")) {
      const terms = flattenSumTerms(node);
      rulesUsed.add("Sum and Difference Rule");

      const termTexParts = terms.map((t, idx) => {
        const prefix = idx === 0 ? (t.sign < 0 ? "-" : "") : t.sign < 0 ? " - " : " + ";
        return `${prefix}\\frac{d}{d${variable}}\\left[${toLatex(t.node)}\\right]`;
      });

      steps.push(
        makeStep(
          "Sum and Difference Rule",
          "Differentiate each term separately and preserve addition/subtraction signs.",
          `\\frac{d}{d${variable}}\\left[${toLatex(node)}\\right] = ${termTexParts.join("")}`
        )
      );

      let combined = null;
      terms.forEach((t, idx) => {
        const sub = diffNode(t.node, variable, depth + 1);
        sub.rulesUsed.forEach((r) => rulesUsed.add(r));
        steps.push(...sub.steps);

        if (idx === 0) {
          combined =
            t.sign < 0
              ? new math.OperatorNode("-", "unaryMinus", [sub.derivNode])
              : sub.derivNode;
        } else {
          combined = new math.OperatorNode(t.sign < 0 ? "-" : "+", t.sign < 0 ? "subtract" : "add", [
            combined,
            sub.derivNode
          ]);
        }
      });

      const simplified = simplifyUserAst(combined);
      if (toPlainString(simplified) !== toPlainString(combined)) {
        steps.push(
          makeStep(
            "Simplify",
            "Combine like terms and simplify the resulting expression.",
            `${toLatex(combined)} = ${toLatex(simplified)}`
          )
        );
      }

      return { derivNode: simplified, steps, rulesUsed };
    }

    // 5. Multiplication: Constant Multiple Rule OR Product Rule
    if (node.isOperatorNode && node.args.length === 2 && node.op === "*") {
      const left = unwrapParens(node.args[0]);
      const right = unwrapParens(node.args[1]);
      const leftDep = dependsOn(left, variable);
      const rightDep = dependsOn(right, variable);

      // Constant Multiple Rule
      if (!leftDep || !rightDep) {
        const c = !leftDep ? left : right;
        const f = !leftDep ? right : left;
        rulesUsed.add("Constant Multiple Rule");

        const sub = diffNode(f, variable, depth + 1);
        sub.rulesUsed.forEach((r) => rulesUsed.add(r));

        steps.push(
          makeStep(
            "Constant Multiple Rule",
            `Factor out the constant ${toPlainString(c)} and differentiate ${toPlainString(f)}.`,
            `\\frac{d}{d${variable}}\\left[${toLatex(node)}\\right] = ${toLatex(c)} \\cdot \\frac{d}{d${variable}}\\left[${toLatex(f)}\\right]`
          )
        );
        steps.push(...sub.steps);

        const rawProd = new math.OperatorNode("*", "multiply", [c, sub.derivNode]);
        const simplified = simplifyUserAst(rawProd);
        if (toPlainString(simplified) !== toPlainString(rawProd)) {
          steps.push(
            makeStep(
              "Simplify",
              "Multiply the constant factor by the derivative.",
              `${toLatex(c)} \\cdot \\left(${toLatex(sub.derivNode)}\\right) = ${toLatex(simplified)}`
            )
          );
        }
        return { derivNode: simplified, steps, rulesUsed };
      }

      // Product Rule: (u * v)' = u'v + uv'
      rulesUsed.add("Product Rule");
      const u = left;
      const v = right;
      const du = diffNode(u, variable, depth + 1);
      const dv = diffNode(v, variable, depth + 1);
      du.rulesUsed.forEach((r) => rulesUsed.add(r));
      dv.rulesUsed.forEach((r) => rulesUsed.add(r));

      steps.push(
        makeStep(
          "Product Rule",
          "Identify u and v in the product u·v, then apply (u·v)' = u'·v + u·v'.",
          `u = ${toLatex(u)}, \\quad v = ${toLatex(v)}`
        )
      );
      steps.push(...du.steps);
      steps.push(...dv.steps);

      const term1 = new math.OperatorNode("*", "multiply", [du.derivNode, v]);
      const term2 = new math.OperatorNode("*", "multiply", [u, dv.derivNode]);
      const substituted = new math.OperatorNode("+", "add", [term1, term2]);

      steps.push(
        makeStep(
          "Product Rule",
          "Substitute u, u', v, and v' into u'·v + u·v'.",
          `\\left(${toLatex(du.derivNode)}\\right)\\left(${toLatex(v)}\\right) + \\left(${toLatex(u)}\\right)\\left(${toLatex(dv.derivNode)}\\right)`
        )
      );

      const simplified = simplifyUserAst(substituted);
      if (toPlainString(simplified) !== toPlainString(substituted)) {
        steps.push(
          makeStep(
            "Simplify",
            "Expand and combine like terms.",
            `= ${toLatex(simplified)}`
          )
        );
      }

      return { derivNode: simplified, steps, rulesUsed };
    }

    // 6. Division: Constant Multiple OR Quotient Rule
    if (node.isOperatorNode && node.args.length === 2 && node.op === "/") {
      const u = unwrapParens(node.args[0]);
      const v = unwrapParens(node.args[1]);

      if (!dependsOn(v, variable)) {
        rulesUsed.add("Constant Multiple Rule");
        const sub = diffNode(u, variable, depth + 1);
        sub.rulesUsed.forEach((r) => rulesUsed.add(r));
        steps.push(
          makeStep(
            "Constant Multiple Rule",
            `Factor out 1/${toPlainString(v)} and differentiate the numerator ${toPlainString(u)}.`,
            `\\frac{d}{d${variable}}\\left[\\frac{${toLatex(u)}}{${toLatex(v)}}\\right] = \\frac{1}{${toLatex(v)}} \\cdot \\frac{d}{d${variable}}\\left[${toLatex(u)}\\right]`
          )
        );
        steps.push(...sub.steps);
        const res = simplifyUserAst(new math.OperatorNode("/", "divide", [sub.derivNode, v]));
        return { derivNode: res, steps, rulesUsed };
      }

      // Quotient Rule: (u/v)' = (v*u' - u*v') / v^2
      rulesUsed.add("Quotient Rule");
      const du = diffNode(u, variable, depth + 1);
      const dv = diffNode(v, variable, depth + 1);
      du.rulesUsed.forEach((r) => rulesUsed.add(r));
      dv.rulesUsed.forEach((r) => rulesUsed.add(r));

      steps.push(
        makeStep(
          "Quotient Rule",
          "Identify numerator u and denominator v, then apply (u/v)' = (v·u' - u·v') / v².",
          `u = ${toLatex(u)}, \\quad v = ${toLatex(v)}`
        )
      );
      steps.push(...du.steps);
      steps.push(...dv.steps);

      const numLeft = new math.OperatorNode("*", "multiply", [v, du.derivNode]);
      const numRight = new math.OperatorNode("*", "multiply", [u, dv.derivNode]);
      const num = new math.OperatorNode("-", "subtract", [numLeft, numRight]);
      const den = new math.OperatorNode("^", "pow", [v, new math.ConstantNode(2)]);
      const substituted = new math.OperatorNode("/", "divide", [num, den]);

      steps.push(
        makeStep(
          "Quotient Rule",
          "Substitute u, u', v, and v' into (v·u' - u·v') / v².",
          `\\frac{\\left(${toLatex(v)}\\right)\\left(${toLatex(du.derivNode)}\\right) - \\left(${toLatex(u)}\\right)\\left(${toLatex(dv.derivNode)}\\right)}{\\left(${toLatex(v)}\\right)^2}`
        )
      );

      const simplified = simplifyUserAst(substituted);
      if (toPlainString(simplified) !== toPlainString(substituted)) {
        steps.push(
          makeStep(
            "Simplify",
            "Expand the numerator and combine like terms.",
            `= ${toLatex(simplified)}`
          )
        );
      }

      return { derivNode: simplified, steps, rulesUsed };
    }

    // 7. Exponentiation: Power Rule, Chain + Power, or Exponential Rules
    if (node.isOperatorNode && node.args.length === 2 && node.op === "^") {
      const base = unwrapParens(node.args[0]);
      const exp = unwrapParens(node.args[1]);
      const baseDep = dependsOn(base, variable);
      const expDep = dependsOn(exp, variable);

      // Case A: Variable base, constant exponent -> Power Rule (with Chain Rule if composite)
      if (baseDep && !expDep) {
        rulesUsed.add("Power Rule");
        const nMinus1 = simplifyUserAst(
          new math.OperatorNode("-", "subtract", [exp, new math.ConstantNode(1)])
        );
        const outerDeriv = new math.OperatorNode("*", "multiply", [
          exp,
          new math.OperatorNode("^", "pow", [base, nMinus1])
        ]);

        if (base.isSymbolNode && base.name === variable) {
          const simplified = simplifyUserAst(outerDeriv);
          steps.push(
            makeStep(
              "Power Rule",
              `Multiply by the exponent ${toPlainString(exp)} and reduce the exponent by 1: d/d${variable}(${variable}ⁿ) = n·${variable}ⁿ⁻¹.`,
              `\\frac{d}{d${variable}}\\left[${toLatex(node)}\\right] = ${toLatex(exp)} \\cdot ${variable}^{${toLatex(exp)} - 1} = ${toLatex(simplified)}`
            )
          );
          return { derivNode: simplified, steps, rulesUsed };
        }

        // Composite base: Chain Rule + Power Rule
        rulesUsed.add("Chain Rule");
        const inner = diffNode(base, variable, depth + 1);
        inner.rulesUsed.forEach((r) => rulesUsed.add(r));

        steps.push(
          makeStep(
            "Chain Rule",
            `Treat the outer function as u^(${toPlainString(exp)}) and the inner function as u = ${toPlainString(base)}.`,
            `\\text{Outer: } u^{${toLatex(exp)}}, \\quad \\text{Inner: } u = ${toLatex(base)}`
          )
        );
        steps.push(
          makeStep(
            "Power Rule",
            "Differentiate the outer power function with respect to u.",
            `\\frac{d}{du}\\left[u^{${toLatex(exp)}}\\right] = ${toLatex(exp)}\\left(${toLatex(base)}\\right)^{${toLatex(nMinus1)}}`
          )
        );
        steps.push(...inner.steps);

        const combined = new math.OperatorNode("*", "multiply", [outerDeriv, inner.derivNode]);
        const simplified = simplifyUserAst(combined);
        steps.push(
          makeStep(
            "Chain Rule",
            "Multiply the outer derivative by the inner derivative and simplify.",
            `${toLatex(outerDeriv)} \\cdot \\left(${toLatex(inner.derivNode)}\\right) = ${toLatex(simplified)}`
          )
        );

        return { derivNode: simplified, steps, rulesUsed };
      }

      // Case B: Constant base, variable exponent -> Exponential Rules
      if (!baseDep && expDep) {
        const isBaseE = base.isSymbolNode && base.name === "e";
        const isSimpleVar = exp.isSymbolNode && exp.name === variable;

        if (isBaseE) {
          rulesUsed.add("Exponential Rule");
          if (isSimpleVar) {
            steps.push(
              makeStep(
                "Exponential Rule",
                `The natural exponential function e^${variable} is its own derivative.`,
                `\\frac{d}{d${variable}}\\left[e^{${variable}}\\right] = e^{${variable}}`
              )
            );
            return { derivNode: node, steps, rulesUsed };
          }

          rulesUsed.add("Chain Rule");
          const inner = diffNode(exp, variable, depth + 1);
          inner.rulesUsed.forEach((r) => rulesUsed.add(r));

          steps.push(
            makeStep(
              "Chain Rule",
              `Apply the Chain Rule with outer function e^u and inner exponent u = ${toPlainString(exp)}.`,
              `\\frac{d}{d${variable}}\\left[e^{${toLatex(exp)}}\\right] = e^{${toLatex(exp)}} \\cdot \\frac{d}{d${variable}}\\left[${toLatex(exp)}\\right]`
            )
          );
          steps.push(
            makeStep(
              "Exponential Rule",
              "The derivative of e^u with respect to u is e^u.",
              `\\frac{d}{du}\\left[e^u\\right] = e^{${toLatex(exp)}}`
            )
          );
          steps.push(...inner.steps);

          const combined = new math.OperatorNode("*", "multiply", [node, inner.derivNode]);
          const simplified = simplifyUserAst(combined);
          steps.push(
            makeStep(
              "Simplify",
              "Multiply the exponential term by the derivative of the exponent.",
              `e^{${toLatex(exp)}} \\cdot \\left(${toLatex(inner.derivNode)}\\right) = ${toLatex(simplified)}`
            )
          );
          return { derivNode: simplified, steps, rulesUsed };
        }

        // General exponential base a^(g(x))
        rulesUsed.add("Exponential Rule");
        const lnBase = new math.FunctionNode("ln", [base]);
        const outerDeriv = new math.OperatorNode("*", "multiply", [node, lnBase]);

        if (isSimpleVar) {
          steps.push(
            makeStep(
              "Exponential Rule",
              `Use d/d${variable}(a^${variable}) = a^${variable} · ln(a) with base a = ${toPlainString(base)}.`,
              `\\frac{d}{d${variable}}\\left[${toLatex(node)}\\right] = ${toLatex(node)} \\cdot \\ln(${toLatex(base)})`
            )
          );
          return { derivNode: outerDeriv, steps, rulesUsed };
        }

        rulesUsed.add("Chain Rule");
        const inner = diffNode(exp, variable, depth + 1);
        inner.rulesUsed.forEach((r) => rulesUsed.add(r));

        steps.push(
          makeStep(
            "Exponential Rule",
            `Use d/du(a^u) = a^u · ln(a) with base a = ${toPlainString(base)} and u = ${toPlainString(exp)}.`,
            `\\frac{d}{du}\\left[${toLatex(base)}^u\\right] = ${toLatex(node)} \\cdot \\ln(${toLatex(base)})`
          )
        );
        steps.push(...inner.steps);

        const combined = new math.OperatorNode("*", "multiply", [outerDeriv, inner.derivNode]);
        const simplified = simplifyUserAst(combined);
        steps.push(
          makeStep(
            "Chain Rule",
            "Multiply by the derivative of the exponent and simplify.",
            `${toLatex(outerDeriv)} \\cdot \\left(${toLatex(inner.derivNode)}\\right) = ${toLatex(simplified)}`
          )
        );
        return { derivNode: simplified, steps, rulesUsed };
      }

      // Case C: Both base and exponent depend on variable (e.g., x^x)
      throw new Error("UNSUPPORTED_STEPS_VARIABLE_EXPONENT");
    }

    // 8. Function Nodes (Trig, Logarithmic, Exp, Sqrt)
    if (node.isFunctionNode) {
      const fnName = node.fn.name;
      const arg = unwrapParens(node.args[0]);
      const isSimpleVar = arg.isSymbolNode && arg.name === variable;

      // Helper for Chain Rule wrapping any single-variable function rule
      const applyFunctionRule = (ruleName, explanation, outerDerivNode) => {
        rulesUsed.add(ruleName);
        if (isSimpleVar) {
          steps.push(
            makeStep(
              ruleName,
              explanation,
              `\\frac{d}{d${variable}}\\left[${toLatex(node)}\\right] = ${toLatex(outerDerivNode)}`
            )
          );
          return { derivNode: outerDerivNode, steps, rulesUsed };
        }

        rulesUsed.add("Chain Rule");
        const inner = diffNode(arg, variable, depth + 1);
        inner.rulesUsed.forEach((r) => rulesUsed.add(r));

        steps.push(
          makeStep(
            "Chain Rule",
            `Identify outer function ${fnName}(u) and inner function u = ${toPlainString(arg)}.`,
            `\\text{Outer: } ${fnName}(u), \\quad \\text{Inner: } u = ${toLatex(arg)}`
          )
        );
        steps.push(
          makeStep(
            ruleName,
            explanation,
            `\\frac{d}{du}\\left[${fnName}(u)\\right] = ${toLatex(outerDerivNode)}`
          )
        );
        steps.push(...inner.steps);

        const combined = new math.OperatorNode("*", "multiply", [outerDerivNode, inner.derivNode]);
        const simplified = simplifyUserAst(combined);
        steps.push(
          makeStep(
            "Chain Rule",
            "Multiply the outer derivative by the inner derivative and simplify.",
            `\\left(${toLatex(outerDerivNode)}\\right) \\cdot \\left(${toLatex(inner.derivNode)}\\right) = ${toLatex(simplified)}`
          )
        );
        return { derivNode: simplified, steps, rulesUsed };
      };

      if (TRIG_RULES[fnName]) {
        const trig = TRIG_RULES[fnName];
        return applyFunctionRule("Trigonometric Rules", trig.explanation, trig.derivNode(arg));
      }

      if (fnName === "ln") {
        const outer = new math.OperatorNode("/", "divide", [new math.ConstantNode(1), arg]);
        return applyFunctionRule(
          "Logarithmic Rules (Natural Log)",
          "The derivative of the natural logarithm ln(u) is 1/u.",
          outer
        );
      }

      if (fnName === "log" || fnName === "log10") {
        const ln10 = new math.FunctionNode("ln", [new math.ConstantNode(10)]);
        const denom = new math.OperatorNode("*", "multiply", [arg, ln10]);
        const outer = new math.OperatorNode("/", "divide", [new math.ConstantNode(1), denom]);
        return applyFunctionRule(
          "Logarithmic Rules (Common Log)",
          "For common logarithm log₁₀(u), apply d/du[log₁₀(u)] = 1 / (u · ln(10)).",
          outer
        );
      }

      if (fnName === "exp") {
        const outer = new math.FunctionNode("exp", [arg]);
        return applyFunctionRule(
          "Exponential Rule",
          "The derivative of e^u (written exp(u)) is e^u.",
          outer
        );
      }

      if (fnName === "sqrt") {
        const twoSqrt = new math.OperatorNode("*", "multiply", [
          new math.ConstantNode(2),
          new math.FunctionNode("sqrt", [arg])
        ]);
        const outer = new math.OperatorNode("/", "divide", [new math.ConstantNode(1), twoSqrt]);
        return applyFunctionRule(
          "Power Rule",
          "Rewrite √u as u^(1/2) and apply the Power Rule: d/du[√u] = 1 / (2√u).",
          outer
        );
      }
    }

    throw new Error("UNSUPPORTED_STEPS_GENERAL");
  }

  /**
   * Main entry point: parse, compute symbolic derivative, generate verified steps,
   * and return structured result for UI and Graph.
   * @param {string} rawInput
   * @param {string} variable
   */
  function differentiate(rawInput, variable = "x") {
    const parsed = global.DeriveParser.parseExpression(rawInput, variable);
    const { ast, mathJsAst } = parsed;

    // Independent symbolic derivative via Math.js
    const { simplifiedDeriv } = symbolicDerivative(mathJsAst, variable);

    let stepResult = null;
    let stepsSupported = true;
    let stepsNotice = "";

    try {
      const res = diffNode(ast, variable, 0);
      const stepMathJs = toMathJsAst(res.derivNode);

      // Verify numerical equivalence between our step engine and Math.js
      if (areEquivalent(stepMathJs, simplifiedDeriv, variable)) {
        stepResult = res;
      } else {
        stepsSupported = false;
        stepsNotice =
          "Step-by-step explanation could not be verified for this expression, so only the symbolic derivative is displayed.";
      }
    } catch (err) {
      stepsSupported = false;
      if (err && err.message === "UNSUPPORTED_STEPS_VARIABLE_EXPONENT") {
        stepsNotice =
          "Step-by-step logarithmic differentiation for variable exponents (such as x^x) is not supported here, so only the verified symbolic derivative is shown.";
      } else {
        stepsNotice =
          "Step-by-step explanation is not supported for this expression structure, so only the verified symbolic derivative is shown.";
      }
    }

    const finalAst = stepResult ? stepResult.derivNode : simplifiedDeriv;
    const finalMathJsAst = stepResult ? toMathJsAst(stepResult.derivNode) : simplifiedDeriv;

    return {
      variable,
      originalAst: ast,
      originalMathJsAst: mathJsAst,
      originalLatex: toLatex(ast),
      derivativeAst: finalAst,
      derivativeMathJsAst: finalMathJsAst,
      derivativeLatex: toLatex(finalAst),
      derivativePlain: toPlainString(finalAst),
      stepsSupported,
      stepsNotice,
      steps: stepResult ? stepResult.steps : [],
      rulesUsed: stepResult ? Array.from(stepResult.rulesUsed) : []
    };
  }

  global.DeriveRulesEngine = {
    differentiate
  };
})(typeof window !== "undefined" ? window : globalThis);
