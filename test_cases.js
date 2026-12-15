/**
 * DeriveIt — 28 Mathematical Test Cases
 * Covers all 10 differentiation rule categories plus combined rules.
 */
window.DERIVEIT_TEST_CASES = [
  { id: 1, input: "x^2", expected: "2*x", rule: "Power Rule" },
  { id: 2, input: "x^3", expected: "3*x^2", rule: "Power Rule" },
  { id: 3, input: "5x^4", expected: "20*x^3", rule: "Constant Multiple Rule" },
  { id: 4, input: "x^3 + 2x^2", expected: "3*x^2 + 4*x", rule: "Sum and Difference Rule" },
  { id: 5, input: "8", expected: "0", rule: "Constant Rule" },
  { id: 6, input: "(x^2 + 1)(x + 3)", expected: "3*x^2 + 6*x + 1", rule: "Product Rule" },
  { id: 7, input: "(x^2 + 1)/(x + 1)", expected: "(x^2 + 2*x - 1)/(x + 1)^2", rule: "Quotient Rule" },
  { id: 8, input: "(3x + 2)^4", expected: "12*(3*x + 2)^3", rule: "Chain Rule" },
  { id: 9, input: "sin(x)", expected: "cos(x)", rule: "Trigonometric Rules" },
  { id: 10, input: "cos(x)", expected: "-sin(x)", rule: "Trigonometric Rules" },
  { id: 11, input: "tan(x)", expected: "sec(x)^2", rule: "Trigonometric Rules" },
  { id: 12, input: "e^x", expected: "e^x", rule: "Exponential Rule" },
  { id: 13, input: "e^(2x)", expected: "2*e^(2*x)", rule: "Chain Rule" },
  { id: 14, input: "ln(x)", expected: "1/x", rule: "Logarithmic Rules (Natural Log)" },
  { id: 15, input: "ln(x^2 + 1)", expected: "(2*x)/(x^2 + 1)", rule: "Chain Rule" },
  { id: 16, input: "x^3 + 2x^2 - 5x + 4", expected: "3*x^2 + 4*x - 5", rule: "Sum and Difference Rule" },
  { id: 17, input: "2(x + 1)", expected: "2", rule: "Constant Multiple Rule" },
  { id: 18, input: "x(x + 2)", expected: "2*x + 2", rule: "Product Rule" },
  { id: 19, input: "cot(x)", expected: "-csc(x)^2", rule: "Trigonometric Rules" },
  { id: 20, input: "sec(x)", expected: "sec(x)*tan(x)", rule: "Trigonometric Rules" },
  { id: 21, input: "csc(x)", expected: "-csc(x)*cot(x)", rule: "Trigonometric Rules" },
  { id: 22, input: "2^x", expected: "2^x * log(2)", rule: "Exponential Rule" },
  { id: 23, input: "log(x)", expected: "1/(x * log(10))", rule: "Logarithmic Rules (Common Log)" },
  { id: 24, input: "sin(x^2)", expected: "2*x*cos(x^2)", rule: "Chain Rule" },
  { id: 25, input: "e^(3x)", expected: "3*e^(3*x)", rule: "Chain Rule" },
  { id: 26, input: "x * sin(x)", expected: "sin(x) + x*cos(x)", rule: "Product Rule" },
  { id: 27, input: "sqrt(x)", expected: "1/(2*sqrt(x))", rule: "Power Rule" },
  { id: 28, input: "(2x + 1)^5", expected: "10*(2*x + 1)^4", rule: "Chain Rule" }
];
