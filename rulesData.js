/**
 * DeriveIt — Differentiation Rules Library & Practice Examples Data
 */
(function (global) {
  "use strict";

  const RULES_LIBRARY = [
    {
      id: "power",
      name: "Power Rule",
      formulaLatex: "\\frac{d}{dx}\\left(x^n\\right) = n x^{n-1}",
      explanation:
        "To differentiate a variable raised to a constant power n, bring the exponent n down as a coefficient and subtract 1 from the exponent.",
      exampleInput: "x^4",
      exampleLatex: "f(x) = x^4",
      derivativeLatex: "f'(x) = 4x^3"
    },
    {
      id: "constant",
      name: "Constant Rule",
      formulaLatex: "\\frac{d}{dx}(c) = 0",
      explanation:
        "A constant function has a horizontal graph with zero slope everywhere, so its rate of change (derivative) is always 0.",
      exampleInput: "8",
      exampleLatex: "f(x) = 8",
      derivativeLatex: "f'(x) = 0"
    },
    {
      id: "constant-multiple",
      name: "Constant Multiple Rule",
      formulaLatex: "\\frac{d}{dx}\\left[c \\cdot f(x)\\right] = c \\cdot f'(x)",
      explanation:
        "When a function is multiplied by a constant c, keep the constant in front and multiply it by the derivative of the function.",
      exampleInput: "5x^3",
      exampleLatex: "f(x) = 5x^3",
      derivativeLatex: "f'(x) = 15x^2"
    },
    {
      id: "sum-diff",
      name: "Sum and Difference Rule",
      formulaLatex: "\\frac{d}{dx}\\left[f(x) \\pm g(x)\\right] = f'(x) \\pm g'(x)",
      explanation:
        "The derivative of a sum or difference of terms equals the sum or difference of their individual derivatives.",
      exampleInput: "x^3 + 2x^2 - 4x",
      exampleLatex: "f(x) = x^3 + 2x^2 - 4x",
      derivativeLatex: "f'(x) = 3x^2 + 4x - 4"
    },
    {
      id: "product",
      name: "Product Rule",
      formulaLatex: "\\frac{d}{dx}\\left[u \\cdot v\\right] = u'v + uv'",
      explanation:
        "When two functions of x are multiplied together, differentiate the first times the second, plus the first times the derivative of the second.",
      exampleInput: "(x^2 + 1)(x + 3)",
      exampleLatex: "f(x) = (x^2 + 1)(x + 3)",
      derivativeLatex: "f'(x) = 3x^2 + 6x + 1"
    },
    {
      id: "quotient",
      name: "Quotient Rule",
      formulaLatex: "\\frac{d}{dx}\\left[\\frac{u}{v}\\right] = \\frac{v u' - u v'}{v^2}",
      explanation:
        "For a ratio u/v where v ≠ 0, multiply the denominator by the derivative of the numerator, subtract the numerator times the derivative of the denominator, and divide by v².",
      exampleInput: "(x^2 + 1)/(x + 1)",
      exampleLatex: "f(x) = \\frac{x^2 + 1}{x + 1}",
      derivativeLatex: "f'(x) = \\frac{x^2 + 2x - 1}{(x + 1)^2}"
    },
    {
      id: "chain",
      name: "Chain Rule",
      formulaLatex: "\\frac{d}{dx}\\left[f(g(x))\\right] = f'(g(x)) \\cdot g'(x)",
      explanation:
        "For composite functions where one function is inside another, differentiate the outer function evaluated at the inner function, then multiply by the derivative of the inner function.",
      exampleInput: "(3x + 2)^4",
      exampleLatex: "f(x) = (3x + 2)^4",
      derivativeLatex: "f'(x) = 12(3x + 2)^3"
    },
    {
      id: "exponential",
      name: "Exponential Rules",
      formulaLatex:
        "\\frac{d}{dx}\\left(e^x\\right) = e^x, \\qquad \\frac{d}{dx}\\left(a^x\\right) = a^x \\ln(a)",
      explanation:
        "The natural exponential e^x is its own derivative. For any other positive constant base a, multiply a^x by ln(a). When the exponent is a function g(x), also multiply by g'(x).",
      exampleInput: "e^(3x)",
      exampleLatex: "f(x) = e^{3x}",
      derivativeLatex: "f'(x) = 3e^{3x}"
    },
    {
      id: "logarithmic",
      name: "Logarithmic Rules",
      formulaLatex:
        "\\frac{d}{dx}\\left(\\ln x\\right) = \\frac{1}{x}, \\qquad \\frac{d}{dx}\\left(\\log_{10} x\\right) = \\frac{1}{x \\ln(10)}",
      explanation:
        "The natural logarithm ln(x) has derivative 1/x (for x > 0). The common logarithm log(x) (base 10) includes a scaling factor of 1/ln(10).",
      exampleInput: "ln(x^2 + 1)",
      exampleLatex: "f(x) = \\ln(x^2 + 1)",
      derivativeLatex: "f'(x) = \\frac{2x}{x^2 + 1}"
    },
    {
      id: "trigonometric",
      name: "Trigonometric Rules",
      formulaLatex:
        "\\begin{aligned} (\\sin x)' &= \\cos x, & (\\cos x)' &= -\\sin x, & (\\tan x)' &= \\sec^2 x \\\\ (\\cot x)' &= -\\csc^2 x, & (\\sec x)' &= \\sec x \\tan x, & (\\csc x)' &= -\\csc x \\cot x \\end{aligned}",
      explanation:
        "Each of the six standard trigonometric functions has a specific derivative. Functions starting with 'c' (cos, cot, csc) carry a negative sign.",
      exampleInput: "sin(x^2)",
      exampleLatex: "f(x) = \\sin(x^2)",
      derivativeLatex: "f'(x) = 2x\\cos(x^2)"
    }
  ];

  const PRACTICE_EXAMPLES = [
    { expr: "x^2 + 3x", rules: "Sum & Difference, Power, Constant Multiple" },
    { expr: "x^4 - 5x^2 + 7", rules: "Sum & Difference, Power, Constant Multiple, Constant" },
    { expr: "(x^2 + 1)(x + 3)", rules: "Product Rule, Power, Sum, Constant" },
    { expr: "(x^2 + 1)/(x + 1)", rules: "Quotient Rule, Power, Sum, Constant" },
    { expr: "(2x + 1)^5", rules: "Chain Rule, Power, Constant Multiple" },
    { expr: "sin(x)", rules: "Trigonometric Rules" },
    { expr: "cos(x)", rules: "Trigonometric Rules" },
    { expr: "e^x", rules: "Exponential Rule" },
    { expr: "ln(x)", rules: "Logarithmic Rules (Natural Log)" },
    { expr: "sin(x^2)", rules: "Chain Rule, Trigonometric Rules, Power" },
    { expr: "e^(3x)", rules: "Chain Rule, Exponential Rule, Constant Multiple" },
    { expr: "log(x)", rules: "Logarithmic Rules (Common Log)" }
  ];

  global.DeriveRulesData = {
    RULES_LIBRARY,
    PRACTICE_EXAMPLES
  };
})(typeof window !== "undefined" ? window : globalThis);
