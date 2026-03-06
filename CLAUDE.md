# CLAUDE.md - Nightscout (cgm-remote-monitor)

This file provides guidance for AI assistants working with the Nightscout codebase.

## Project Overview

**Nightscout** is an open-source, web-based Continuous Glucose Monitoring (CGM) remote monitoring system for diabetes management. It collects glucose sensor data, displays real-time BG (blood glucose) readings, manages treatment records (insulin, carbs), and provides alerting and analytics.

- **Version:** 0.12.3
- **License:** AGPL-3.0
- **Runtime:** Node.js 10.16.0 (minimum 8.15.1)

---

## Repository Structure

```
cgm-remote-monitor/
├── app.js                     # Express app factory
├── server.js                  # HTTP server entry point
├── env.js                     # Environment variable parser with defaults
├── webpack.config.js          # Frontend bundler configuration
├── .eslintrc.js               # ESLint rules (babel-eslint parser)
├── Makefile                   # Build and test targets
├── swagger.json               # API documentation
├── database_configuration.json # Override MongoDB URL/collections
├── my.env.template            # Template for local env setup
│
├── lib/                       # Core backend application logic
│   ├── api/                   # REST API v1 and v2 route handlers
│   ├── server/                # Server utilities (boot, websocket, storage handlers)
│   ├── data/                  # Data processing and aggregation
│   ├── plugins/               # 30+ CGM feature plugins (IOB, COB, AR2, alarms, etc.)
│   ├── report_plugins/        # Reporting and statistics plugins
│   ├── storage/               # MongoDB storage adapters
│   ├── middleware/            # Express middleware
│   ├── authorization/         # Auth/JWT/role management
│   ├── admin_plugins/         # Admin-only features
│   ├── settings.js            # App settings/configuration
│   ├── language.js            # i18n support (20+ languages, 530KB)
│   ├── notifications.js       # Alarm/notification management
│   ├── hashauth.js            # Hash-based authentication
│   ├── sandbox.js             # Plugin sandbox execution environment
│   ├── profilefunctions.js    # Basal/ISF/CR profile calculations
│   ├── bus.js                 # Event bus
│   ├── utils.js               # Shared utility functions
│   ├── times.js               # Time utilities
│   ├── units.js               # BG unit conversion (mg/dl ↔ mmol/L)
│   ├── levels.js              # Alert level constants
│   └── constants.json         # App-wide constants
│
├── static/                    # Client-side assets
│   ├── js/                    # Client JavaScript
│   ├── css/                   # Stylesheets
│   ├── images/                # Icons and images
│   ├── audio/                 # Alert sounds
│   ├── admin/                 # Admin UI
│   ├── profile/               # Profile management UI
│   ├── food/                  # Food database UI
│   └── report/                # Report UI
│
├── bundle/                    # Webpack entry points (app, clock, report)
├── views/                     # EJS server-side templates
├── tests/                     # Test suite (62 test files)
├── docs/                      # Documentation
└── bin/                       # Utility scripts
```

---

## Development Commands

### Running Locally

```bash
# Install dependencies (also builds webpack bundles)
npm install

# Start development server (nodemon + webpack hot reload)
npm run dev          # requires ./my.env file

# Start production server
npm start            # requires MONGO_CONNECTION env var

# Rebuild frontend bundles only
npm run bundle       # production mode
npm run bundle-dev   # development mode
```

Copy `my.env.template` to `my.env` and set at minimum `MONGO_CONNECTION`.

### Testing

```bash
# Run all tests
npm test

# Run tests with coverage
npm run coverage

# Run via Makefile (more options)
make test            # all tests (requires local MongoDB)
make coverage        # coverage report
make test_onebyone   # run each test file individually
```

Tests require MongoDB running at `mongodb://localhost:27017/test_db`. The `test.env` file sets the test environment variables.

### Linting

```bash
./node_modules/.bin/eslint lib/ tests/ static/js/
```

---

## Key Environment Variables

| Variable | Purpose | Default |
|----------|---------|---------|
| `MONGO_CONNECTION` | MongoDB connection string | **required** |
| `API_SECRET` | Auth passphrase (min 12 chars) | optional |
| `PORT` | HTTP listen port | `1337` |
| `DISPLAY_UNITS` | BG units: `mg/dl` or `mmol` | `mg/dl` |
| `TIME_FORMAT` | Clock format: `12` or `24` | `12` |
| `LANGUAGE` | UI language code (en, de, fr, …) | `en` |
| `NODE_ENV` | `production` or `development` | `production` |
| `ENABLE` | Space-separated list of plugins to enable | |
| `INSECURE_USE_HTTP` | Disable HTTPS redirect | `false` |
| `SECURE_HSTS_HEADER` | Enable HSTS | `true` |
| `SECURE_CSP` | Enforce Content Security Policy | `false` |
| `SSL_KEY`, `SSL_CERT`, `SSL_CA` | SSL certificate paths | |
| `ALARM_TYPES` | `predict`, `simple`, or both | |
| `BG_HIGH`, `BG_LOW` etc. | BG alarm thresholds | |

See `env.js` and `my.env.template` for the full list with defaults.

---

## Architecture

### Boot Sequence

`server.js` → `app.js` (Express setup) → `lib/server/bootevent.js` (orchestrates startup):
1. Connects to MongoDB
2. Loads settings and language
3. Initializes storage handlers
4. Registers plugins
5. Sets up WebSocket (Socket.io)
6. Starts HTTP(S) server

### Plugin System

Plugins live in `lib/plugins/`. Each plugin module exports a function receiving a `ctx` (context) object:

```javascript
// Example plugin structure
function init(ctx) {
  var plugin = {
    name: 'myplugin',
    label: 'My Plugin',
    pluginType: 'pill-primary',  // or 'pill-secondary', 'bg-status', etc.

    setProperties: function(sbx) { /* update sandbox properties */ },
    checkNotifications: function(sbx) { /* trigger alarms */ },
    updateVisualisations: function(sbx) { /* update UI */ }
  };
  return plugin;
}
module.exports = init;
```

Plugin types: `pill-primary`, `pill-secondary`, `bg-status`, `chart`, `report`.

### Sandbox Pattern

`lib/sandbox.js` creates a scoped execution environment passed to plugins as `sbx`. It contains:
- `sbx.data` – current BG and treatment data
- `sbx.properties` – computed plugin properties
- `sbx.settings` – app settings
- `sbx.units` – unit utilities
- `sbx.notifications` – notification API

### Data Models

**Entries (SGV):** Sensor Glucose Values
```json
{ "type": "sgv", "sgv": 120, "date": 1234567890000, "direction": "Flat", "device": "..." }
```

**Treatments:**
```json
{ "eventType": "Meal Bolus", "insulin": 3.5, "carbs": 45, "date": 1234567890000 }
```

**Device Status:**
```json
{ "device": "...", "uploader": { "battery": 80 }, "pump": { "reservoir": 150 } }
```

**Profiles:**
Contain basal rates, insulin sensitivity factor (ISF), carb ratio (CR), target BG ranges, and timezone.

### API Structure

- `GET/POST/DELETE /api/v1/entries` – SGV data
- `GET/POST/DELETE /api/v1/treatments` – treatment records
- `GET/POST/DELETE /api/v1/devicestatus` – device status
- `GET/POST /api/v1/profile` – user profiles
- `GET /api/v1/status` – server status and settings
- `GET /api/v2/properties` – computed plugin properties (IOB, COB, etc.)
- `GET /api/v2/authorization/request/:subject` – JWT token generation

Authentication: `API_SECRET` header or `token` query param. API v2 uses JWT Bearer tokens.

### Frontend Bundling

Webpack produces three bundles defined in `bundle/`:
- `app` – main CGM display
- `clock` – simplified clock/nightstand view
- `report` – data analysis and reporting

In development, bundles are compiled on-demand by `webpack-dev-middleware`. In production, pre-built bundles are served from `tmp/`.

---

## Code Conventions

### JavaScript Style

- **Strict mode:** `'use strict';` at top of every file
- **Module format:** CommonJS (`require` / `module.exports`)
- **ES version:** ES5/ES6 — avoid ES2017+ features (async/await not used in core)
- **Async pattern:** Callbacks (not Promises in core library code)
- **Utilities:** Lodash — prefer `_.each`, `_.map`, `_.get`, `_.find`, etc.
- **Linter:** ESLint with babel-eslint; follow existing `.eslintrc.js` rules

### Naming

- Files: `kebab-case.js`
- Variables/functions: `camelCase`
- Constants: `UPPER_SNAKE_CASE` (from `lib/constants.json` or `lib/levels.js`)
- Plugin names: lowercase, no spaces (used in `ENABLE` env var)

### Modules / Exports

Most modules use the factory pattern:
```javascript
'use strict';
function init(env, ctx) {
  // ... setup ...
  return myModule;
}
module.exports = init;
```

### Error Handling

- Use Node-style callbacks: `callback(err, result)`
- Log errors with `console.error` or the app's logger; never silently swallow errors
- HTTP errors use `res.status(code).send(message)` pattern

### Security

- Never log or expose `API_SECRET` in plaintext
- All user-facing input must be validated/sanitized before MongoDB queries
- Do not introduce `eval`, `Function()`, or unsafe `innerHTML` assignments
- Follow Helmet.js and CSP settings — do not weaken security headers

---

## Testing Conventions

- Test files: `tests/*.test.js`
- Framework: Mocha + should.js assertions
- HTTP integration tests: supertest
- DOM tests: jsdom + benv
- Each test file is independent; use `before`/`after` hooks to set up/tear down MongoDB state
- Keep tests focused: one logical behavior per `it()` block
- When adding a new plugin or API endpoint, add corresponding test coverage in `tests/`

Example test structure:
```javascript
'use strict';
var should = require('should');
var describe = require('mocha').describe;

describe('My feature', function() {
  before(function(done) { /* setup */ done(); });
  after(function(done) { /* teardown */ done(); });

  it('should do the thing', function() {
    // assertions
  });
});
```

---

## Database

**MongoDB** is the only supported database. Collections:

| Collection | Contents |
|------------|---------|
| `entries` | SGV/CGM readings |
| `treatments` | Insulin, carbs, notes |
| `profile` | User profiles |
| `devicestatus` | Device/uploader status |
| `food` | Food database |
| `activity` | Activity records |
| `settings` | App configuration |

Collection names can be prefixed or overridden via environment variables (`MONGO_COLLECTION`, etc.) or `database_configuration.json`.

---

## Common Tasks

### Adding a New Plugin

1. Create `lib/plugins/myplugin.js` following the plugin structure above
2. Register it in `lib/plugins/index.js`
3. Add any new env variable defaults to `env.js`
4. Add tests in `tests/myplugin.test.js`
5. Add UI strings to `lib/language.js` translation map if needed

### Adding a New API Endpoint

1. Create route handler in `lib/api/<resource>/index.js`
2. Register the router in `lib/api/index.js`
3. Document in `swagger.json`
4. Add integration tests using supertest

### Modifying Frontend (Client JS)

- Client code lives in `static/js/` and `bundle/`
- After changes, rebuild bundles: `npm run bundle-dev`
- In dev mode (`npm run dev`), webpack-dev-middleware rebuilds automatically

---

## CI/CD

- **CI:** Travis CI (`.travis.yml`) — tests on Node 8, 10, and latest
- **Coverage:** nyc (Istanbul) → Coveralls and Codacy
- Tests must pass before merging to `master`
- The `postinstall` npm hook runs `webpack` and `update-buster` automatically

---

## Deployment Notes

- **Heroku:** Auto-detects `MONGOLAB_URI` or `MONGODB_URI`
- **Azure:** Supports `CUSTOMCONNSTR_` prefixed connection strings
- **Docker:** `Dockerfile` present at root
- Production requires HTTPS; use `INSECURE_USE_HTTP=true` only for local testing
- Static assets have a 7-day cache in production; cache busting via `tmp/cacheBusterToken`
