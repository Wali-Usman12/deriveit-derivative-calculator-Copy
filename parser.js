(function (global) {
  "use strict";

  const SUPPORTED_FUNCS = new Set(["sin", "cos", "tan", "sec", "csc", "cot", "ln", "sqrt"]);
  const CONSTANTS = new Set(["e", "pi"]);

  function tokenize(input) {
    const tokens = [];
    let i = 0;
    const len = input.length;

    while (i < len) {
      const ch = input[i];

      if (/\s/.test(ch)) {
        i++;
        continue;
      }

      if (/[0-9]/.test(ch) || (ch === "." && i + 1 < len && /[0-9]/.test(input[i + 1]))) {
        let numStr = "";
        let dotCount = 0;
        while (i < len && (/[0-9]/.test(input[i]) || input[i] === ".")) {
          if (input[i] === ".") {
            dotCount++;
            if (dotCount > 1) {
              throw new Error("Invalid number format with multiple decimal points.");
            }
          }
          numStr += input[i];
          i++;
        }
        tokens.push({ type: "num", value: parseFloat(numStr) });
        continue;
      }

      if (/[a-zA-Z]/.test(ch)) {
        let ident = "";
        while (i < len && /[a-zA-Z]/.test(input[i])) {
          ident += input[i];
          i++;
        }
        const lower = ident.toLowerCase();
        if (SUPPORTED_FUNCS.has(lower)) {
          tokens.push({ type: "func", value: lower });
        } else if (lower === "x") {
          tokens.push({ type: "var", value: "x" });
        } else if (CONSTANTS.has(lower)) {
          tokens.push({ type: "const", value: lower });
        } else if (lower === "log") {
          throw new Error("Please use ln(x) for natural logarithm. Base-10 log(x) is not supported directly.");
        } else {
          // Check if user wrote something like "xe" or "ax"
          if (ident.length > 1) {
            throw new Error(`Unsupported function or identifier "${ident}". Supported functions: sin, cos, tan, ln, sqrt.`);
          }
          throw new Error(`Unsupported variable "${ident}". Please write expressions in terms of x.`);
        }
        continue;
      }

      if ("+-*/^".includes(ch)) {
        tokens.push({ type: "op", value: ch });
        i++;
        continue;
      }

      if (ch === "(" || ch === ")") {
        tokens.push({ type: "paren", value: ch });
        i++;
        continue;
      }

      throw new Error(`Unexpected character "${ch}" in expression.`);
    }

    // Insert implicit multiplication tokens where appropriate
    const withImplicit = [];
    for (let j = 0; j < tokens.length; j++) {
      const curr = tokens[j];
      if (j > 0) {
        const prev = tokens[j - 1];
        const prevIsValue =
          prev.type === "num" ||
          prev.type === "var" ||
          prev.type === "const" ||
          (prev.type === "paren" && prev.value === ")");
        const currStartsValue =
          curr.type === "var" ||
          curr.type === "const" ||
          curr.type === "func" ||
          (curr.type === "paren" && curr.value === "(");

        if (prevIsValue && currStartsValue) {
          withImplicit.push({ type: "op", value: "*" });
        } else if (prev.type === "paren" && prev.value === ")" && curr.type === "num") {
          withImplicit.push({ type: "op", value: "*" });
        }
      }
      withImplicit.push(curr);
    }

    return withImplicit;
  }

  function parseExpression(input) {
    if (typeof input !== "string" || input.trim() === "") {
      throw new Error("Please enter a mathematical expression in terms of x.");
    }

    const tokens = tokenize(input.trim());
    if (tokens.length === 0) {
      throw new Error("Please enter a mathematical expression in terms of x.");
    }

    let pos = 0;

    function peek() {
      return tokens[pos] || null;
    }

    function consume() {
      return tokens[pos++];
    }

    function parseAddSub() {
      let node = parseMulDiv();
      while (peek() && peek().type === "op" && (peek().value === "+" || peek().value === "-")) {
        const op = consume().value;
        const right = parseMulDiv();
        node = { type: "binop", op, left: node, right };
      }
      return node;
    }

    function parseMulDiv() {
      let node = parseUnary();
      while (peek() && peek().type === "op" && (peek().value === "*" || peek().value === "/")) {
        const op = consume().value;
        const right = parseUnary();
        node = { type: "binop", op, left: node, right };
      }
      return node;
    }

    function parseUnary() {
      if (peek() && peek().type === "op" && (peek().value === "+" || peek().value === "-")) {
        const op = consume().value;
        const arg = parseUnary();
        if (op === "+") return arg;
        return { type: "neg", arg };
      }
      return parsePower();
    }

    function parsePower() {
      const base = parsePrimary();
      if (peek() && peek().type === "op" && peek().value === "^") {
        consume();
        const exponent = parseUnary();
        return { type: "binop", op: "^", left: base, right: exponent };
      }
      return base;
    }

    function parsePrimary() {
      const tok = peek();
      if (!tok) {
        throw new Error("Unexpected end of expression. Check for missing operands or operators.");
      }

      if (tok.type === "num") {
        consume();
        return { type: "num", value: tok.value };
      }

      if (tok.type === "var") {
        consume();
        return { type: "var", name: "x" };
      }

      if (tok.type === "const") {
        consume();
        return { type: "const", name: tok.value };
      }

      if (tok.type === "func") {
        const fnName = consume().value;
        const next = peek();
        if (!next || next.type !== "paren" || next.value !== "(") {
          throw new Error(`Function "${fnName}" must be followed by parentheses, e.g. ${fnName}(x).`);
        }
        consume(); // '('
        const arg = parseAddSub();
        const close = peek();
        if (!close || close.type !== "paren" || close.value !== ")") {
          throw new Error(`Missing closing parenthesis ")" for ${fnName}(...).`);
        }
        consume(); // ')'
        return { type: "func", name: fnName, arg };
      }

      if (tok.type === "paren" && tok.value === "(") {
        consume();
        if (peek() && peek().type === "paren" && peek().value === ")") {
          throw new Error("Empty parentheses \"()\" are not valid.");
        }
        const inner = parseAddSub();
        const close = peek();
        if (!close || close.type !== "paren" || close.value !== ")") {
          throw new Error("Unmatched opening parenthesis \"(\".");
        }
        consume();
        return inner;
      }

      throw new Error(`Unexpected token "${tok.value}" in expression.`);
    }

    const ast = parseAddSub();
    if (pos < tokens.length) {
      throw new Error(`Unexpected "${tokens[pos].value}" in expression.`);
    }
    return ast;
  }

  function evaluateAST(node, x) {
    switch (node.type) {
      case "num":
        return node.value;
      case "const":
        return node.name === "e" ? Math.E : Math.PI;
      case "var":
        return x;
      case "neg":
        return -evaluateAST(node.arg, x);
      case "binop": {
        const l = evaluateAST(node.left, x);
        const r = evaluateAST(node.right, x);
        if (!Number.isFinite(l) || !Number.isFinite(r)) return NaN;
        switch (node.op) {
          case "+":
            return l + r;
          case "-":
            return l - r;
          case "*":
            return l * r;
          case "/":
            return Math.abs(r) < 1e-12 ? NaN : l / r;
          case "^":
            return Math.pow(l, r);
          default:
            return NaN;
        }
      }
      case "func": {
        const arg = evaluateAST(node.arg, x);
        if (!Number.isFinite(arg)) return NaN;
        switch (node.name) {
          case "sin":
            return Math.sin(arg);
          case "cos":
            return Math.cos(arg);
          case "tan": {
            const c = Math.cos(arg);
            return Math.abs(c) < 1e-9 ? NaN : Math.tan(arg);
          }
          case "sec": {
            const c = Math.cos(arg);
            return Math.abs(c) < 1e-9 ? NaN : 1 / c;
          }
          case "csc": {
            const s = Math.sin(arg);
            return Math.abs(s) < 1e-9 ? NaN : 1 / s;
          }
          case "cot": {
            const s = Math.sin(arg);
            return Math.abs(s) < 1e-9 ? NaN : Math.cos(arg) / s;
          }
          case "ln":
            return arg <= 0 ? NaN : Math.log(arg);
          case "sqrt":
            return arg < 0 ? NaN : Math.sqrt(arg);
          default:
            return NaN;
        }
      }
      default:
        return NaN;
    }
  }

  function isConstantNode(node) {
    if (!node) return true;
    switch (node.type) {
      case "num":
      case "const":
        return true;
      case "var":
        return false;
      case "neg":
      case "func":
        return isConstantNode(node.arg);
      case "binop":
        return isConstantNode(node.left) && isConstantNode(node.right);
      default:
        return false;
    }
  }

  function formatNumber(val) {
    if (Number.isInteger(val)) return String(val);
    return String(Number(val.toFixed(6)));
  }

  function precedence(node) {
    if (!node) return 10;
    if (node.type === "binop") {
      if (node.op === "+" || node.op === "-") return 1;
      if (node.op === "*" || node.op === "/") return 2;
      if (node.op === "^") return 4;
    }
    if (node.type === "neg") return 3;
    return 5;
  }

  function formatAST(node) {
    if (!node) return "";
    switch (node.type) {
      case "num":
        return formatNumber(node.value);
      case "const":
        return node.name;
      case "var":
        return node.name;
      case "neg": {
        const inner = formatAST(node.arg);
        if (node.arg.type === "binop" && (node.arg.op === "+" || node.arg.op === "-")) {
          return `-(${inner})`;
        }
        return `-${inner}`;
      }
      case "func": {
        // Special readable case: sec(x)^2 -> sec^2(x)
        return `${node.name}(${formatAST(node.arg)})`;
      }
      case "binop": {
        const { op, left, right } = node;
        if (op === "+") {
          if (right.type === "neg") {
            return `${formatAST(left)} - ${formatAST(right.arg)}`;
          }
          if (right.type === "num" && right.value < 0) {
            return `${formatAST(left)} - ${formatNumber(Math.abs(right.value))}`;
          }
          return `${formatAST(left)} + ${formatAST(right)}`;
        }
        if (op === "-") {
          const rStr =
            right.type === "binop" && (right.op === "+" || right.op === "-")
              ? `(${formatAST(right)})`
              : formatAST(right);
          return `${formatAST(left)} - ${rStr}`;
        }
        if (op === "*") {
          // Omit * for clean mathematical multiplication like 3x, 4(x+1), 2sin(x)
          const lStr =
            precedence(left) < 2 ? `(${formatAST(left)})` : formatAST(left);
          const rStr =
            precedence(right) < 2 ? `(${formatAST(right)})` : formatAST(right);

          const canOmitStar =
            (left.type === "num" || left.type === "const" || (left.type === "binop" && left.op !== "/")) &&
            (right.type === "var" ||
              right.type === "const" ||
              right.type === "func" ||
              (right.type === "binop" && right.op === "^" && right.left.type !== "num") ||
              (right.type === "binop" && (right.op === "+" || right.op === "-")));

          // Also omit * between ) and (
          const bothParens =
            left.type === "binop" &&
            (left.op === "+" || left.op === "-") &&
            right.type === "binop" &&
            (right.op === "+" || right.op === "-");

          if (bothParens) {
            return `${lStr}${rStr}`;
          }
          if (left.type === "num" && (right.type === "var" || right.type === "func" || (right.type === "binop" && right.op === "^" && right.left.type !== "num"))) {
            return `${lStr}${rStr}`;
          }
          if (left.type === "num" && right.type === "binop" && (right.op === "+" || right.op === "-")) {
            return `${lStr}${rStr}`;
          }
          if (canOmitStar && right.type !== "num") {
            return `${lStr} * ${rStr}`;
          }
          return `${lStr} * ${rStr}`;
        }
        if (op === "/") {
          const lStr =
            left.type === "binop" && (left.op === "+" || left.op === "-")
              ? `(${formatAST(left)})`
              : formatAST(left);
          const rStr =
            right.type === "binop" && (right.op === "+" || right.op === "-" || right.op === "*" || right.op === "/")
              ? `(${formatAST(right)})`
              : formatAST(right);
          return `${lStr} / ${rStr}`;
        }
        if (op === "^") {
          // Format (sec(x))^2 as sec^2(x) for readability
          if (left.type === "func" && right.type === "num") {
            return `${left.name}^${formatNumber(right.value)}(${formatAST(left.arg)})`;
          }
          const lNeedParen =
            left.type === "binop" ||
            left.type === "neg" ||
            (left.type === "num" && left.value < 0);
          const lStr = lNeedParen ? `(${formatAST(left)})` : formatAST(left);
          const rNeedParen =
            right.type === "binop" || right.type === "neg";
          const rStr = rNeedParen ? `(${formatAST(right)})` : formatAST(right);
          return `${lStr}^${rStr}`;
        }
        return "";
      }
      default:
        return "";
    }
  }

  global.DeriveParser = {
    parseExpression,
    evaluateAST,
    isConstantNode,
    formatAST,
    formatNumber
  };
})(window);
