# DeriveIt: A Derivative Calculator That Shows Its Rules

**University:** Green International University  
**Group Members:** Amna, Iman, Haris, Ayesha

DeriveIt is an educational single-variable calculus web application that computes symbolic derivatives, explains every differentiation rule applied step by step, and plots both the original function `f(x)` and its derivative `f'(x)` on an interactive coordinate plane.

## Features

- **Symbolic Derivative Calculator**: Parses and differentiates polynomials, products, quotients, powers, exponentials (`e^x`, `a^x`), logarithms (`ln(x)`), square roots (`sqrt(x)`), and trigonometric functions (`sin`, `cos`, `tan`, `sec`, `csc`, `cot`) without using `eval()`.
- **Step-by-Step Rule Explanations**: Shows genuine, AST-derived mathematical steps for all 10 differentiation rules:
  1. Power Rule
  2. Constant Rule
  3. Constant Multiple Rule
  4. Sum and Difference Rule
  5. Product Rule
  6. Quotient Rule
  7. Chain Rule
  8. Exponential Rules
  9. Logarithmic Rules
  10. Trigonometric Rules
- **Interactive Graph**: Plots `f(x)` and `f'(x)` together with grid lines, coordinate axes, legend, zoom/reset controls, and cursor value inspection.
- **Worked Examples & Reference**: Includes 9 clickable worked examples and a reference guide for all 10 differentiation rules.

## Project Structure

```text
deriveit/
├── index.html
├── styles.css
├── README.md
└── js/
    ├── parser.js          # Tokenizer, recursive-descent parser, safe AST evaluator, formatter
    ├── differentiator.js  # Symbolic AST differentiator, algebraic simplifier, step generator
    ├── graph.js           # High-DPI HTML5 Canvas plotter for f(x) and f'(x)
    └── app.js             # UI wiring, rules reference, examples, error handling
```

## Running Locally

Because DeriveIt uses plain HTML, CSS, and JavaScript with no build step or backend:

1. **Direct open**: Double-click `index.html` to open it in any modern browser.
2. **Local web server** (optional):
   - With VS Code: Install the **Live Server** extension, right-click `index.html`, and choose **Open with Live Server**.
   - With Python: Run `python -m http.server 8000` inside the `deriveit` folder and open `http://localhost:8000`.

## Deploying to GitHub Pages

1. Create a new public repository on GitHub (for example, `deriveit`).
2. Upload all files from the `deriveit` folder (`index.html`, `styles.css`, `README.md`, and the `js/` folder) to the root of the `main` branch.
3. In your GitHub repository, go to **Settings** &rarr; **Pages**.
4. Under **Build and deployment**, set **Source** to **Deploy from a branch**, select **`main`** and **`/ (root)`**, then click **Save**.
5. After a minute, GitHub will publish your live site at `https://<your-username>.github.io/deriveit/`.
