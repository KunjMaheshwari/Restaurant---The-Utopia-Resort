# Dependency Audit

Audit date: 2026-05-09

This report covers dependencies in:

- `backend/package.json`
- `frontend/package.json`
- `admin/package.json`

Commands used:

```bash
npm outdated --json
npm outdated --include=dev --json
npm audit --omit=dev --json
rg "<package imports>" backend frontend/src admin/src
du -sh frontend/src/assets admin/src/assets backend/uploads
```

No packages were updated.

## Executive Summary

The project has three independent Node package manifests. Dependency usage is small and understandable, but the dependency posture is not production-ready.

Key findings:

- Backend has **13 production dependency vulnerabilities** from `npm audit`, including 10 high severity.
- Frontend has **6 production dependency vulnerabilities**, including 1 critical and 4 high severity.
- Admin has **6 production dependency vulnerabilities**, including 1 critical and 4 high severity.
- `body-parser` is installed in backend but unused.
- `nodemon` is installed as a backend production dependency but should be a dev dependency.
- `@stripe/stripe-js` is installed in frontend but not imported anywhere in the current source.
- Frontend and admin duplicate most dependencies because they are separate apps.
- Frontend asset imports are heavier than library dependencies for this app; `frontend/src/assets` is about `7.8M`.
- Several major-version upgrades need migration planning rather than blind updates.

## 1. Outdated Packages

The tables below show the installed/current semver range, the highest compatible `wanted` version, and the latest version reported by npm.

## Backend

| Package | Current Range | Wanted | Latest | Notes |
| --- | --- | ---: | ---: | --- |
| `bcrypt` | `^5.1.1` | `5.1.1` | `6.0.0` | Major upgrade available. Also fixes audit chain via `@mapbox/node-pre-gyp`/`tar`. |
| `body-parser` | `^1.20.2` | `1.20.5` | `2.2.2` | Installed but unused; Express already provides JSON parsing. |
| `cors` | `^2.8.5` | `2.8.6` | `2.8.6` | Patch update available. |
| `dotenv` | `^16.4.1` | `16.6.1` | `17.4.2` | Major upgrade available. |
| `express` | `^4.18.2` | `4.22.1` | `5.2.1` | Patch/minor upgrade available within v4; v5 requires migration testing. |
| `jsonwebtoken` | `^9.0.2` | `9.0.3` | `9.0.3` | Patch update available. |
| `mongoose` | `^8.1.1` | `8.23.1` | `9.6.2` | Patch/minor within v8; v9 requires migration testing. |
| `multer` | `^1.4.5-lts.1` | `1.4.5-lts.2` | `2.1.1` | v1 LTS patch available; v2 requires upload middleware review. |
| `nodemon` | `^3.1.10` | `3.1.14` | `3.1.14` | Should be dev-only. |
| `stripe` | `^14.17.0` | `14.25.0` | `22.1.1` | Large major upgrade gap; migration required. |
| `validator` | `^13.11.0` | `13.15.35` | `13.15.35` | Patch/minor update available; audit fixes available. |

## Frontend

| Package | Current Range | Wanted | Latest | Notes |
| --- | --- | ---: | ---: | --- |
| `@stripe/stripe-js` | `^3.0.3` | `3.5.0` | `9.4.0` | Installed but unused in current source. |
| `axios` | `^1.6.7` | `1.16.0` | `1.16.0` | Update available and needed for audit fixes. |
| `react` | `^18.2.0` | `18.3.1` | `19.2.6` | React 18 patch available; React 19 is major migration. |
| `react-dom` | `^18.2.0` | `18.3.1` | `19.2.6` | Same as React. |
| `react-router-dom` | `^6.22.0` | `6.30.3` | `7.15.0` | v6 update fixes advisories; v7 migration is larger. |
| `react-toastify` | `^10.0.4` | `10.0.6` | `11.1.0` | Major upgrade available. |

## Admin

| Package | Current Range | Wanted | Latest | Notes |
| --- | --- | ---: | ---: | --- |
| `axios` | `^1.6.7` | `1.16.0` | `1.16.0` | Update available and needed for audit fixes. |
| `react` | `^18.2.0` | `18.3.1` | `19.2.6` | React 18 patch available; React 19 is major migration. |
| `react-dom` | `^18.2.0` | `18.3.1` | `19.2.6` | Same as React. |
| `react-router-dom` | `^6.22.0` | `6.30.3` | `7.15.0` | v6 update fixes advisories; v7 migration is larger. |
| `react-toastify` | `^10.0.4` | `10.0.6` | `11.1.0` | Major upgrade available. |

## Dev Dependency Latest Versions

`npm outdated --include=dev` did not report frontend/admin dev dependency rows, but direct npm registry checks showed newer versions are available:

| Package | Current Frontend/Admin Range | Latest |
| --- | --- | ---: |
| `vite` | `^5.0.8` / `^5.1.0` | `8.0.11` |
| `@vitejs/plugin-react` | `^4.2.1` | `6.0.1` |
| `eslint` | `^8.55.0` / `^8.56.0` | `10.3.0` |
| `eslint-plugin-react` | `^7.33.2` | `7.37.5` |
| `eslint-plugin-react-hooks` | `^4.6.0` | `7.1.1` |
| `eslint-plugin-react-refresh` | `^0.4.5` | `0.5.2` |
| `@types/react` | `^18.2.x` | `19.2.14` |
| `@types/react-dom` | `^18.2.x` | `19.2.3` |

Notes:

- React type packages are unnecessary in a JavaScript-only app unless tooling explicitly uses them.
- ESLint 9/10 uses flat config by default; migration is required from older `.eslintrc`-style setups if added.
- Vite major upgrades should be tested through full build/preview.

## 2. Vulnerable Packages

## Backend Audit Summary

`npm audit --omit=dev --json` reported:

| Severity | Count |
| --- | ---: |
| Critical | 0 |
| High | 10 |
| Moderate | 2 |
| Low | 1 |
| Total | 13 |

Notable vulnerable packages:

| Package | Severity | Notes |
| --- | --- | --- |
| `bcrypt` | High | Affected via `@mapbox/node-pre-gyp`; fix requires `bcrypt@6.0.0` major upgrade. |
| `@mapbox/node-pre-gyp` | High | Transitive through `bcrypt`; affected by `tar`. |
| `tar` | High | Multiple path traversal/arbitrary overwrite advisories through `bcrypt` chain. |
| `express` | High | Affected through `body-parser`, `path-to-regexp`, and `qs`. |
| `path-to-regexp` | High | ReDoS advisory through Express route matching dependency chain. |
| `mongoose` | High | NoSQL injection-related advisory in Mongoose 8 range. |
| `validator` | High | Incomplete filtering and URL validation advisories. |
| `jws` | High | HMAC signature verification advisory. |
| `qs` | Moderate | DoS/memory exhaustion advisories. |
| `body-parser` | Low | Affected through `qs`; also unused as direct dependency. |

## Frontend Audit Summary

`npm audit --omit=dev --json` reported:

| Severity | Count |
| --- | ---: |
| Critical | 1 |
| High | 4 |
| Moderate | 1 |
| Low | 0 |
| Total | 6 |

Notable vulnerable packages:

| Package | Severity | Notes |
| --- | --- | --- |
| `form-data` | Critical | Transitive dependency with unsafe boundary generation advisory. |
| `axios` | High | Multiple advisories including SSRF, DoS, prototype pollution, and header/request tampering. |
| `react-router-dom` | High | Affected through React Router/open redirect/XSS advisories. |
| `react-router` | High | Unexpected external redirect advisory. |
| `@remix-run/router` | High | XSS via open redirects. |
| `follow-redirects` | Moderate | Header leakage across redirects. |

## Admin Audit Summary

`npm audit --omit=dev --json` reported:

| Severity | Count |
| --- | ---: |
| Critical | 1 |
| High | 4 |
| Moderate | 1 |
| Low | 0 |
| Total | 6 |

Notable vulnerable packages are the same family as frontend:

- `axios`
- `form-data`
- `react-router-dom`
- `react-router`
- `@remix-run/router`
- `follow-redirects`

## Security Priority

1. Patch `axios` in frontend and admin.
2. Patch `react-router-dom` within v6 first, then plan v7 migration separately.
3. Patch backend `validator`, `express` v4, `mongoose` v8, `jsonwebtoken`, `cors`, and `multer` LTS.
4. Move `bcrypt` to `6.0.0` after testing native build/runtime compatibility.
5. Remove unused `body-parser`.

## 3. Unused Dependencies

Static import scan found these likely unused or misplaced dependencies.

## Backend

| Package | Status | Evidence | Recommendation |
| --- | --- | --- | --- |
| `body-parser` | Unused direct dependency | No import in backend source. `server.js` uses `express.json()`. | Remove from direct dependencies. |
| `nodemon` | Misclassified | Used only in npm script `server`; not imported at runtime. | Move to `devDependencies`. |

## Frontend

| Package | Status | Evidence | Recommendation |
| --- | --- | --- | --- |
| `@stripe/stripe-js` | Unused | No import found in `frontend/src`. Stripe checkout redirects through backend `session_url`. | Remove unless future direct Stripe.js usage is planned. |
| `@types/react` | Likely unnecessary | JavaScript-only project, no TypeScript config. | Remove unless tooling needs it. |
| `@types/react-dom` | Likely unnecessary | JavaScript-only project, no TypeScript config. | Remove unless tooling needs it. |

## Admin

| Package | Status | Evidence | Recommendation |
| --- | --- | --- | --- |
| `@types/react` | Likely unnecessary | JavaScript-only project, no TypeScript config. | Remove unless tooling needs it. |
| `@types/react-dom` | Likely unnecessary | JavaScript-only project, no TypeScript config. | Remove unless tooling needs it. |

## Used Dependencies

Confirmed in source:

- Backend: `express`, `cors`, `dotenv/config`, `mongoose`, `multer`, `jsonwebtoken`, `bcrypt`, `stripe`, `validator`.
- Frontend/Admin: `react`, `react-dom`, `react-router-dom`, `axios`, `react-toastify`.

## 4. Duplicate Dependencies

The repository is not configured as a workspace/monorepo package. `frontend`, `admin`, and `backend` each manage their own package manifest and lockfile.

## Intentional Duplicates

Frontend and admin both depend on:

- `axios`
- `react`
- `react-dom`
- `react-router-dom`
- `react-toastify`
- `@vitejs/plugin-react`
- `vite`
- `eslint` packages

This is expected because they are separate Vite apps.

## Version Drift

There is small drift between frontend and admin dev dependency versions:

| Package | Frontend | Admin |
| --- | ---: | ---: |
| `@types/react` | `^18.2.43` | `^18.2.55` |
| `@types/react-dom` | `^18.2.17` | `^18.2.19` |
| `vite` | `^5.0.8` | `^5.1.0` |
| `eslint` | `^8.55.0` | `^8.56.0` |

Recommendation:

- Keep frontend/admin versions aligned.
- Consider npm/pnpm/yarn workspaces to centralize dependency management.
- Use one lockfile at repo root if adopting a workspace.

## 5. Heavy Packages Affecting Bundle Size

## Actual Source Asset Weight

Measured local asset directories:

| Directory | Size |
| --- | ---: |
| `frontend/src/assets` | `7.8M` |
| `admin/src/assets` | `680K` |
| `backend/uploads` | `3.1M` |

For this frontend, static assets are a larger immediate bundle/performance concern than most JS dependencies.

## Frontend Bundle-Relevant Dependencies

| Package | Concern | Notes |
| --- | --- | --- |
| `@stripe/stripe-js` | Heavy and unused | Remove if not used. Stripe Checkout currently uses backend-generated redirect URL. |
| `axios` | Extra client library | Native `fetch` may be sufficient for this simple API surface. |
| `react-toastify` | UI library weight/CSS | Useful but can be replaced with smaller toast libraries if bundle size matters. |
| `react-router-dom` | Necessary for SPA routing | Keep unless switching framework/router. |
| Static `food_list` image imports | High asset weight | `frontend/src/assets` imports 32 food images plus menu/app/social assets. Backend-driven menu makes demo food imports likely unnecessary. |

## Backend Runtime-Heavy Dependencies

| Package | Concern | Notes |
| --- | --- | --- |
| `mongoose` | Heavy but appropriate | Provides ODM features; direct MongoDB driver would be lighter but less ergonomic. |
| `stripe` | Required if using Stripe API | Keep, but upgrade and isolate payment code. |
| `bcrypt` | Native dependency | Appropriate for password hashing; native install/build can complicate deployment. |
| `multer` | Appropriate for current upload flow | Needs secure limits; long-term use object storage pipeline. |

## 6. Better Modern Alternatives

## Backend Alternatives

| Current | Alternative | Why Consider It |
| --- | --- | --- |
| `body-parser` | Remove and use `express.json()` | Already using Express built-in parser. |
| `validator` | `zod`, `joi`, `valibot`, or `express-validator` | Schema-driven request validation across full payloads, not one-off email checks. |
| `bcrypt` | `argon2` / `argon2id`, or keep `bcrypt@6` | Argon2id is modern password hashing; bcrypt is still acceptable if configured and updated. |
| Direct controller DB calls | Service/repository layer | Improves testability and separation. |
| `multer` local disk | Object storage SDK + signed upload or Cloudinary | Better for production scaling/security. |
| `console.log` | `pino` or `winston` | Structured production logging. |

## Frontend/Admin Alternatives

| Current | Alternative | Why Consider It |
| --- | --- | --- |
| `axios` | Native `fetch` wrapper | Smaller dependency surface for simple REST calls. |
| Manual API calls in components/context | TanStack Query or SWR | Built-in caching, retries, loading/error states, invalidation. |
| `react-toastify` | `sonner`, Radix Toast, custom lightweight toast | Smaller, more design-system-friendly options. |
| React Context for all app state | Split contexts or Zustand for client state + TanStack Query for server state | Reduces rerender scope and improves data fetching. |
| Plain CSS with repeated tokens | CSS variables/design tokens or Tailwind | More maintainable styling system. |

## Tooling Alternatives

| Current | Alternative | Why Consider It |
| --- | --- | --- |
| Three separate package installs | Workspaces | Deduplicate dependency management. |
| Manual dependency review | Dependabot/Renovate | Continuous dependency update PRs. |
| Local audit only | CI audit gate | Prevent vulnerable dependency drift. |

## 7. Production Optimization Suggestions

## Immediate Dependency Fixes

1. Remove `body-parser` from backend dependencies.
2. Move `nodemon` to backend `devDependencies`.
3. Remove frontend `@stripe/stripe-js` if direct Stripe.js usage is not planned.
4. Remove `@types/react` and `@types/react-dom` from frontend/admin unless TypeScript tooling is introduced.
5. Update vulnerable packages to safe compatible versions:
   - `axios`
   - `react-router-dom`
   - `validator`
   - `express` v4 latest
   - `mongoose` v8 latest or v9 with migration
   - `multer` LTS or v2 with migration
   - `bcrypt` v6 with testing

## Major Upgrade Strategy

Do not upgrade all majors in one step. Suggested order:

1. Patch/minor updates within current major versions.
2. Remove unused dependencies.
3. Upgrade `axios` and `react-router-dom` to non-vulnerable compatible versions.
4. Upgrade backend dependency majors one at a time:
   - `bcrypt@6`
   - `multer@2`
   - `express@5`
   - `mongoose@9`
   - `stripe@22`
5. Upgrade frontend majors with separate testing:
   - React 19
   - React Router 7
   - Vite 8
   - ESLint 10

## Build/CI Recommendations

Add CI jobs for each app:

```bash
npm ci
npm run lint
npm run build
npm audit --omit=dev
```

Backend should also add:

```bash
node --check server.js
```

and eventually test commands.

## Monorepo Dependency Hygiene

Recommended structure:

- Add root `package.json` with workspaces:
  - `frontend`
  - `admin`
  - `backend`
- Use one package manager consistently.
- Consider `pnpm` for disk-efficient workspace installs.
- Use one dependency update bot config.
- Keep frontend/admin shared versions aligned.

## Bundle Optimization

Frontend:

- Remove unused static `food_list` and unused food image imports if backend data is authoritative.
- Lazy-load non-critical images.
- Keep `@stripe/stripe-js` out of the bundle unless direct card/Stripe Elements integration is added.
- Replace `axios` with a small fetch client if bundle size is a priority.
- Add bundle analyzer after dependencies install successfully.

Admin:

- Keep dependencies minimal.
- Do not add heavy UI frameworks unless a design system is planned.

## Backend Production Dependency Optimization

- Keep `nodemon` out of production install.
- Avoid direct unused dependencies.
- Add security-focused runtime dependencies deliberately:
  - `helmet`
  - `express-rate-limit`
  - validation library such as `zod`
  - structured logger such as `pino`
- Avoid adding broad utility libraries unless necessary.

## Dependency Governance

Production process should include:

- Dependabot or Renovate.
- Weekly automated dependency update PRs.
- Security update auto-PRs.
- Lockfile review in PRs.
- CI gate on high/critical vulnerabilities.
- Scheduled major version upgrade planning.
- Software bill of materials if enterprise compliance is required.

## Final Assessment

Dependency readiness score: **3 / 10**

The dependency set is small, which is good, but it currently has vulnerable packages, unused dependencies, misplaced dev tooling, duplicated version management, and no automated dependency governance. The fastest improvement is to remove unused packages, patch vulnerable packages within current major versions, and add CI-based install/build/lint/audit checks.

