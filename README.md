# TallyForYou

Browser-based calculators and planners for freelance rates, study schedules, and SaaS break-even decisions.

**[Open the live demo](https://tallyforyou-preview.netlify.app/)**

## Features

- **Freelance Rate:** Works backward from a monthly take-home target, showing each gross-up step for tax, expenses, and platform fees, then an hourly rate and billable day-rate breakdown.
- **Study Roadmap:** Builds a finish-date plan from weekday study hours, a revision buffer, milestones, skipped days, and an optional exam date.
- **SaaS Break-Even:** Estimates revenue, costs, monthly profit, and the customer and visitor counts needed to break even.
- **Mobile-friendly controls:** Range sliders have 48px touch areas on small screens.
- **Interactive charts:** Tap or click SVG donut slices, legends, and line-chart points to inspect values.
- **Light and dark themes**, shareable URL state, and print/PDF output.

## Engineering and privacy

The app is built with vanilla HTML, CSS, and JavaScript ES modules. It has no build step or runtime dependencies; calculations run in the browser without a backend or data-upload requests. Inputs, currency, and theme are saved in browser `localStorage`; share links include the selected inputs in the URL.

Every page uses a strict Content Security Policy with `script-src 'self'` and `style-src 'self'`. There are no inline scripts or `style` attributes. The automated Node.js test suite covers calculations, persistence and URL state, exports, HTML/CSP hygiene, and mobile interactions: **85 tests currently pass**.

## Project structure

```text
.
├── .gitignore
├── README.md
├── about.html
├── assets/
│   └── logo.png
├── contact.html
├── index.html
├── package.json
├── src/
│   ├── core/
│   │   ├── app.js
│   │   ├── persistence.js
│   │   └── store.js
│   ├── main.js
│   ├── modes/
│   │   ├── freelance/ (calc.js, index.js, schema.js, view.js)
│   │   ├── saas/ (calc.js, index.js, schema.js, view.js)
│   │   ├── study/ (calc.js, index.js, schema.js, view.js)
│   │   └── registry.js
│   ├── page.js
│   ├── shared/
│   │   ├── debounce.js
│   │   ├── export.js
│   │   ├── format.js
│   │   ├── math.js
│   │   └── validate.js
│   ├── styles/
│   │   ├── base.css
│   │   ├── components.css
│   │   ├── fonts.css
│   │   ├── layout.css
│   │   ├── print.css
│   │   └── tokens.css
│   └── ui/
│       ├── breakdown-table.js
│       ├── chart-donut.js
│       ├── chart-line.js
│       ├── checklist.js
│       ├── dom.js
│       ├── kpi-card.js
│       ├── privacy-dialog.js
│       ├── slider-field.js
│       ├── tabs.js
│       └── toast.js
├── terms.html
├── tests/
│   ├── dom-fixture.js
│   ├── export.test.js
│   ├── format.test.js
│   ├── freelance.calc.test.js
│   ├── html.test.js
│   ├── math.test.js
│   ├── mobile-interactions.test.js
│   ├── saas.calc.test.js
│   ├── security.test.js
│   └── study.calc.test.js
└── vendor/
    └── fonts/
        ├── ibm-plex-sans-{400,500,600}.woff2
        ├── jetbrains-mono-{400,500,600,700}.woff2
        ├── plus-jakarta-sans-{600,700,800}.woff2
        └── LICENSES.txt
```

## Run locally

Requires Python 3 to serve the ES modules and Node.js 18 or newer to run tests. No package installation is needed.

```sh
npm start
# Open http://localhost:8080
npm test
```

Alternatively, run `python3 -m http.server 8080` from the project directory.

## License and contact

No repository-wide license is declared. The bundled fonts have their own license details in `vendor/fonts/LICENSES.txt`. For questions or feedback, email [lunarmelt977@gmail.com](mailto:lunarmelt977@gmail.com).
