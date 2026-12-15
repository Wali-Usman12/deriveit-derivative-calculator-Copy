(function (global) {
  "use strict";

  const { isConstantNode, formatAST } = global.DeriveParser;

  const num = (value) => ({ type: "num", value });
  const bin = (op, left, right) => ({ type: "binop", op, left, right });
  const fn = (name, arg) => ({ type: "func", name, arg });
  const neg = (arg) => ({ type: "neg", arg });

  function isZero(node) {
    return node && node.type === "num" && node.value === 0;
  }

  function isOne(node) {
    return node && node.type === "num" && node.value === 1;
  }

  function isX(node) {
    return node && node.type === "var" && node.name === "x";
  }

  function simplifyAST(node) {
    if (!node) return node;

    switch (node.type) {
      case "num":
      case "const":
      case "var":
        return node;

      case "neg": {
        const arg = simplifyAST(node.arg);
        if (arg.type === "num") {
          return num(arg.value === 0 ? 0 : -arg.value);
        }
        if (arg.type === "neg") {
          return arg.arg;
        }
        return neg(arg);
      }

      case "func": {
        return fn(node.name, simplifyAST(node.arg));
      }

      case "binop": {
        let left = simplifyAST(node.left);
        let right = simplifyAST(node.right);
        const op = node.op;

        if (op === "+") {
          if (isZero(left)) return right;
          if (isZero(right)) return left;
          if (left.type === "num" && right.type === "num") {
            return num(left.value + right.value);
          }
          if (right.type === "neg") {
            return simplifyAST(bin("-", left, right.arg));
          }
          if (right.type === "num" && right.value < 0) {
            return simplifyAST(bin("-", left, num(-right.value)));
          }
          return bin("+", left, right);
        }

        if (op === "-") {
          if (isZero(right)) return left;
          if (isZero(left)) return simplifyAST(neg(right));
          if (left.type === "num" && right.type === "num") {
            return num(left.value - right.value);
          }
          if (right.type === "neg") {
            return simplifyAST(bin("+", left, right.arg));
          }
          if (right.type === "num" && right.value < 0) {
            return simplifyAST(bin("+", left, num(-right.value)));
          }
          return bin("-", left, right);
        }

        if (op === "*") {
          if (isZero(left) || isZero(right)) return num(0);
          if (isOne(left)) return right;
          if (isOne(right)) return left;
          if (left.type === "num" && left.value === -1) return simplifyAST(neg(right));
          if (right.type === "num" && right.value === -1) return simplifyAST(neg(left));
          if (left.type === "num" && right.type === "num") {
            return num(left.value * right.value);
          }
          // Pull negative signs to the front
          if (left.type === "neg" && right.type === "neg") {
            return simplifyAST(bin("*", left.arg, right.arg));
          }
          if (left.type === "neg") {
            return simplifyAST(neg(bin("*", left.arg, right)));
          }
          if (right.type === "neg") {
            return simplifyAST(neg(bin("*", left, right.arg)));
          }
          // Normalize numeric factor to the left: u * c -> c * u
          if (right.type === "num" && left.type !== "num") {
            return simplifyAST(bin("*", right, left));
          }
          // Combine nested numeric factors: c1 * (c2 * u) -> (c1 * c2) * u
          if (left.type === "num" && right.type === "binop" && right.op === "*" && right.left.type === "num") {
            return simplifyAST(bin("*", num(left.value * right.left.value), right.right));
          }
          // Combine (c1 * u) * c2 -> (c1 * c2) * u (already handled by u * c -> c * u above, but keep safe)
          if (right.type === "num" && left.type === "binop" && left.op === "*" && left.left.type === "num") {
            return simplifyAST(bin("*", num(left.left.value * right.value), left.right));
          }
          // Combine (u / v) * w or c * (u / v) cleanly if needed, leave as product otherwise
          return bin("*", left, right);
        }

        if (op === "/") {
          if (isZero(left)) return num(0);
          if (isOne(right)) return left;
          if (left.type === "num" && right.type === "num") {
            if (left.value % right.value === 0) {
              return num(left.value / right.value);
            }
          }
          return bin("/", left, right);
        }

        if (op === "^") {
          if (isZero(right)) return num(1);
          if (isOne(right)) return left;
          if (isZero(left)) return num(0);
          if (isOne(left)) return num(1);
          if (left.type === "num" && right.type === "num") {
            const val = Math.pow(left.value, right.value);
            if (Number.isInteger(val)) return num(val);
          }
          return bin("^", left, right);
        }

        return bin(op, left, right);
      }

      default:
        return node;
    }
  }

  function differentiate(ast) {
    const steps = [];
    const rulesUsed = new Set();

    function addStep(rule, explanation, expressionText) {
      rulesUsed.add(rule);
      steps.push({ rule, explanation, expression: expressionText });
    }

    function derive(node) {
      // 1. Constant Rule
      if (isConstantNode(node)) {
        const exprStr = formatAST(node);
        addStep(
          "Constant Rule",
          `The derivative of any constant (${exprStr}) with respect to x is 0.`,
          `d/dx[${exprStr}] = 0`
        );
        return num(0);
      }

      // 2. Variable x -> Power Rule (n = 1)
      if (isX(node)) {
        addStep(
          "Power Rule",
          "Apply the Power Rule d/dx[x^n] = n * x^(n - 1) with n = 1.",
          "d/dx[x] = 1 * x^0 = 1"
        );
        return num(1);
      }

      // 3. Negation -> Constant Multiple Rule (-1 * u)
      if (node.type === "neg") {
        const uStr = formatAST(node.arg);
        addStep(
          "Constant Multiple Rule",
          `Factor out -1 using the Constant Multiple Rule: d/dx[-u] = -1 * d/dx[u].`,
          `d/dx[-${uStr}] = -(d/dx[${uStr}])`
        );
        const du = derive(node.arg);
        return simplifyAST(neg(du));
      }

      // 4. Binary operations
      if (node.type === "binop") {
        const { op, left, right } = node;
        const lStr = formatAST(left);
        const rStr = formatAST(right);

        // Sum and Difference Rule
        if (op === "+" || op === "-") {
          const opName = op === "+" ? "sum" : "difference";
          addStep(
            "Sum and Difference Rule",
            `Differentiate each term of the ${opName} separately.`,
            `d/dx[${lStr} ${op} ${rStr}] = d/dx[${lStr}] ${op} d/dx[${rStr}]`
          );
          const dl = derive(left);
          const dr = derive(right);
          return simplifyAST(bin(op, dl, dr));
        }

        // Multiplication: Constant Multiple Rule or Product Rule
        if (op === "*") {
          if (isConstantNode(left)) {
            addStep(
              "Constant Multiple Rule",
              `Factor out the constant ${lStr} and differentiate ${rStr}.`,
              `d/dx[${formatAST(node)}] = ${lStr} * d/dx[${rStr}]`
            );
            const dr = derive(right);
            return simplifyAST(bin("*", left, dr));
          }
          if (isConstantNode(right)) {
            addStep(
              "Constant Multiple Rule",
              `Factor out the constant ${rStr} and differentiate ${lStr}.`,
              `d/dx[${formatAST(node)}] = ${rStr} * d/dx[${lStr}]`
            );
            const dl = derive(left);
            return simplifyAST(bin("*", right, dl));
          }

          // Product Rule
          addStep(
            "Product Rule",
            `Apply the Product Rule d/dx[u * v] = u' * v + u * v' with u = ${lStr} and v = ${rStr}.`,
            `d/dx[(${lStr})(${rStr})] = (d/dx[${lStr}])(${rStr}) + (${lStr})(d/dx[${rStr}])`
          );
          const dl = derive(left);
          const dr = derive(right);
          const term1 = simplifyAST(bin("*", dl, right));
          const term2 = simplifyAST(bin("*", left, dr));
          const combined = simplifyAST(bin("+", term1, term2));
          addStep(
            "Product Rule",
            "Combine the Product Rule terms u' * v + u * v'.",
            `(${formatAST(dl)})(${rStr}) + (${lStr})(${formatAST(dr)}) = ${formatAST(combined)}`
          );
          return combined;
        }

        // Division: Constant Multiple Rule (if denominator is constant) or Quotient Rule
        if (op === "/") {
          if (isConstantNode(right)) {
            addStep(
              "Constant Multiple Rule",
              `Since the denominator ${rStr} is constant, factor out 1/${rStr}.`,
              `d/dx[(${lStr}) / ${rStr}] = (1 / ${rStr}) * d/dx[${lStr}]`
            );
            const dl = derive(left);
            return simplifyAST(bin("/", dl, right));
          }

          addStep(
            "Quotient Rule",
            `Apply the Quotient Rule d/dx[u / v] = (u' * v - u * v') / v^2 with u = ${lStr} and v = ${rStr}.`,
            `d/dx[(${lStr}) / (${rStr})] = ((d/dx[${lStr}])(${rStr}) - (${lStr})(d/dx[${rStr}])) / (${rStr})^2`
          );
          const dl = derive(left);
          const dr = derive(right);
          const numTerm1 = simplifyAST(bin("*", dl, right));
          const numTerm2 = simplifyAST(bin("*", left, dr));
          const numerator = simplifyAST(bin("-", numTerm1, numTerm2));
          const denominator = simplifyAST(bin("^", right, num(2)));
          const combined = simplifyAST(bin("/", numerator, denominator));
          addStep(
            "Quotient Rule",
            "Assemble the numerator and squared denominator.",
            `(${formatAST(numerator)}) / (${formatAST(denominator)})`
          );
          return combined;
        }

        // Exponentiation
        if (op === "^") {
          const baseConst = isConstantNode(left);
          const expConst = isConstantNode(right);

          // Case A: Power Rule (and Chain Rule if base != x): u(x)^n
          if (expConst) {
            if (isX(left)) {
              const newExp = simplifyAST(bin("-", right, num(1)));
              const res = simplifyAST(bin("*", right, bin("^", left, newExp)));
              addStep(
                "Power Rule",
                `Apply the Power Rule d/dx[x^n] = n * x^(n - 1) with n = ${rStr}.`,
                `d/dx[x^${rStr}] = ${rStr} * x^(${rStr} - 1) = ${formatAST(res)}`
              );
              return res;
            }

            // Chain Rule + Power Rule: [u(x)]^n
            const newExp = simplifyAST(bin("-", right, num(1)));
            const outerDeriv = simplifyAST(bin("*", right, bin("^", left, newExp)));
            addStep(
              "Chain Rule",
              `Identify the outer function u^${rStr} and inner function u = ${lStr}. Differentiate using the Chain Rule: d/dx[u^n] = n * u^(n - 1) * u'.`,
              `d/dx[(${lStr})^${rStr}] = ${rStr}(${lStr})^(${formatAST(newExp)}) * d/dx[${lStr}]`
            );
            addStep(
              "Power Rule",
              `Apply the Power Rule to the outer function u^${rStr} to get ${formatAST(outerDeriv)}.`,
              `d/du[u^${rStr}] = ${rStr}u^(${formatAST(newExp)})`
            );
            const du = derive(left);
            const res = simplifyAST(bin("*", outerDeriv, du));
            addStep(
              "Chain Rule",
              `Multiply the outer derivative by u' = ${formatAST(du)}.`,
              `${formatAST(outerDeriv)} * (${formatAST(du)}) = ${formatAST(res)}`
            );
            return res;
          }

          // Case B: Exponential Rule: e^u or a^u
          if (baseConst) {
            const isBaseE = left.type === "const" && left.name === "e";
            if (isBaseE) {
              if (isX(right)) {
                addStep(
                  "Exponential Rules",
                  "Apply the natural exponential rule d/dx[e^x] = e^x.",
                  "d/dx[e^x] = e^x"
                );
                return node;
              }
              addStep(
                "Exponential Rules",
                `Apply the Exponential Rule d/dx[e^u] = e^u * u' with u = ${rStr}.`,
                `d/dx[e^(${rStr})] = e^(${rStr}) * d/dx[${rStr}]`
              );
              addStep(
                "Chain Rule",
                `Differentiate the inner exponent u = ${rStr}.`,
                `u' = d/dx[${rStr}]`
              );
              const du = derive(right);
              return simplifyAST(bin("*", node, du));
            } else {
              // a^u -> a^u * ln(a) * u'
              const lnBase = fn("ln", left);
              if (isX(right)) {
                const res = simplifyAST(bin("*", node, lnBase));
                addStep(
                  "Exponential Rules",
                  `Apply the general exponential rule d/dx[a^x] = a^x * ln(a) with a = ${lStr}.`,
                  `d/dx[${lStr}^x] = ${lStr}^x * ln(${lStr})`
                );
                return res;
              }
              addStep(
                "Exponential Rules",
                `Apply the general exponential rule d/dx[a^u] = a^u * ln(a) * u' with a = ${lStr} and u = ${rStr}.`,
                `d/dx[${lStr}^(${rStr})] = ${lStr}^(${rStr}) * ln(${lStr}) * d/dx[${rStr}]`
              );
              addStep(
                "Chain Rule",
                `Differentiate the inner exponent u = ${rStr}.`,
                `u' = d/dx[${rStr}]`
              );
              const du = derive(right);
              return simplifyAST(bin("*", bin("*", node, lnBase), du));
            }
          }

          throw new Error(
            "Expressions where both the base and exponent depend on x (such as x^x) require logarithmic differentiation, which is not supported."
          );
        }
      }

      // 5. Named Functions
      if (node.type === "func") {
        const name = node.name;
        const arg = node.arg;
        const argStr = formatAST(arg);
        const argIsX = isX(arg);

        if (name === "ln") {
          if (argIsX) {
            addStep(
              "Logarithmic Rules",
              "Apply the natural logarithm rule d/dx[ln(x)] = 1 / x.",
              "d/dx[ln(x)] = 1 / x"
            );
            return bin("/", num(1), arg);
          }
          addStep(
            "Logarithmic Rules",
            `Apply the Logarithmic Rule d/dx[ln(u)] = (1 / u) * u' with u = ${argStr}.`,
            `d/dx[ln(${argStr})] = (1 / (${argStr})) * d/dx[${argStr}]`
          );
          addStep(
            "Chain Rule",
            `Differentiate the inner function u = ${argStr}.`,
            `u' = d/dx[${argStr}]`
          );
          const du = derive(arg);
          return simplifyAST(bin("/", du, arg));
        }

        if (name === "sqrt") {
          const denom = simplifyAST(bin("*", num(2), fn("sqrt", arg)));
          if (argIsX) {
            addStep(
              "Power Rule",
              "Rewrite sqrt(x) as x^(1/2) and apply the Power Rule.",
              "d/dx[x^(1/2)] = (1/2)x^(-1/2) = 1 / (2 * sqrt(x))"
            );
            return bin("/", num(1), denom);
          }
          addStep(
            "Chain Rule",
            `Rewrite sqrt(${argStr}) as (${argStr})^(1/2) and apply the Chain Rule with Power Rule.`,
            `d/dx[sqrt(${argStr})] = (1 / (2 * sqrt(${argStr}))) * d/dx[${argStr}]`
          );
          addStep("Power Rule", "Outer derivative of u^(1/2) is 1 / (2 * sqrt(u)).", `1 / (2 * sqrt(${argStr}))`);
          const du = derive(arg);
          return simplifyAST(bin("/", du, denom));
        }

        // Trigonometric functions
        let outerDeriv;
        let trigFormula;
        switch (name) {
          case "sin":
            outerDeriv = fn("cos", arg);
            trigFormula = "d/dx[sin(u)] = cos(u)";
            break;
          case "cos":
            outerDeriv = neg(fn("sin", arg));
            trigFormula = "d/dx[cos(u)] = -sin(u)";
            break;
          case "tan":
            outerDeriv = bin("^", fn("sec", arg), num(2));
            trigFormula = "d/dx[tan(u)] = sec^2(u)";
            break;
          case "sec":
            outerDeriv = bin("*", fn("sec", arg), fn("tan", arg));
            trigFormula = "d/dx[sec(u)] = sec(u) * tan(u)";
            break;
          case "csc":
            outerDeriv = neg(bin("*", fn("csc", arg), fn("cot", arg)));
            trigFormula = "d/dx[csc(u)] = -csc(u) * cot(u)";
            break;
          case "cot":
            outerDeriv = neg(bin("^", fn("csc", arg), num(2)));
            trigFormula = "d/dx[cot(u)] = -csc^2(u)";
            break;
          default:
            throw new Error(`Unsupported function "${name}".`);
        }

        if (argIsX) {
          addStep(
            "Trigonometric Rules",
            `Apply the standard trigonometric derivative: ${trigFormula.replace(/u/g, "x")}.`,
            `d/dx[${name}(x)] = ${formatAST(outerDeriv)}`
          );
          return simplifyAST(outerDeriv);
        }

        addStep(
          "Trigonometric Rules",
          `Apply ${trigFormula} with inner function u = ${argStr}, then multiply by u'.`,
          `d/dx[${name}(${argStr})] = ${formatAST(outerDeriv)} * d/dx[${argStr}]`
        );
        addStep(
          "Chain Rule",
          `Differentiate the inner function u = ${argStr}.`,
          `u' = d/dx[${argStr}]`
        );
        const du = derive(arg);
        return simplifyAST(bin("*", outerDeriv, du));
      }

      throw new Error("Unable to differentiate this expression structure.");
    }

    const derivativeAST = simplifyAST(derive(ast));

    return {
      originalAST: ast,
      derivativeAST,
      originalText: formatAST(ast),
      derivativeText: formatAST(derivativeAST),
      steps,
      rulesUsed: Array.from(rulesUsed)
    };
  }

  global.DeriveDifferentiator = {
    differentiate,
    simplifyAST
  };
})(window);
