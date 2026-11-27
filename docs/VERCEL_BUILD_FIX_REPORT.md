# SR Learn — Vercel Frontend Build Failure Remediation Report

## 1. Root Cause

The Vercel frontend deployment at commit `9118e4d` failed due to three compounding configuration issues:

1. **Missing `packageManager` field in root `package.json`**:
   - Root `package.json` only declared `"engines": { "pnpm": ">=9.0.0" }`, without `"packageManager": "pnpm@12.16.1"`.
   - As a result, Vercel selected its default `pnpm 10.28.0` instead of activating `pnpm@12.16.1` via Corepack.
2. **Vercel executed `pnpm run build` instead of `vercel-build`**:
   - With Root Directory set to `apps/web` and Framework Preset set to `Vite`, Vercel's default Vite build command (or a Dashboard Build Command override) executes `pnpm run build` (`tsc -b && vite build`) inside `apps/web`.
   - Running `apps/web`'s `build` script directly skips building `@sr-learn/shared`, so `packages/shared/dist/index.js` and `packages/shared/dist/index.d.ts` do not exist when `tsc -b` and `vite build` run, causing `Cannot find module '@sr-learn/shared'`.
3. **Ambiguous `vercel-build` script in `apps/web/package.json`**:
   - `apps/web/package.json` previously defined `"vercel-build": "pnpm --filter @sr-learn/shared build && pnpm build"`. Using explicit `pnpm --filter @sr-learn/web build` ensures `@sr-learn/shared` builds first and `@sr-learn/web` builds second regardless of working directory.

---

## 2. Files Modified

- `package.json` — Added `"packageManager": "pnpm@12.16.1"` at the repository root so Corepack / Vercel selects `pnpm@12.16.1` matching `pnpm-lock.yaml` (`lockfileVersion: '9.0'`).
- `apps/web/package.json` — Updated `"vercel-build"` to `"pnpm --filter @sr-learn/shared build && pnpm --filter @sr-learn/web build"` (no recursive execution or duplicate builds).
- `docs/VERCEL_BUILD_FIX_REPORT.md` — This remediation report.

*(Verified `apps/web/vercel.json`, `apps/api/vercel.json`, `apps/api/package.json`, `packages/shared/tsconfig.json`, and `apps/web/tsconfig.json` required no further changes.)*

---

## 3. pnpm Version Configuration

- **Pinned Version**: `"packageManager": "pnpm@12.16.1"` in root `package.json`.
- **Lockfile Compatibility**: `pnpm-lock.yaml` (`lockfileVersion: '9.0'`) is fully compatible with `pnpm@12.16.1`; `pnpm install --frozen-lockfile` completed cleanly with `Lockfile is up to date, resolution step is skipped`.

---

## 4. Correct Vercel Dashboard Settings (Frontend Project)

> **Important**: In Vercel, Project Dashboard **Build & Development Settings** with the **Override** toggle enabled take precedence over `apps/web/vercel.json`. Verify that the Dashboard settings match the values below (or disable Dashboard overrides so `apps/web/vercel.json` is used).

| Setting | Required Value |
| --- | --- |
| **Root Directory** | `apps/web` |
| **Include files outside the Root Directory** | **Enabled** (required for `packages/shared`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`) |
| **Framework Preset** | `Vite` |
| **Install Command** | `pnpm install --frozen-lockfile` |
| **Build Command** | `pnpm --filter @sr-learn/web vercel-build` |
| **Output Directory** | `dist` |
| **Node.js Version** | `20.x` (or `22.x`) |

---

## 5. Build and Test Results

All checks were executed from the repository root (`D:\SR Learn`):

- `pnpm --version`: **`12.16.1`**
- `pnpm install --frozen-lockfile`: **Passed** (`Lockfile is up to date, resolution step is skipped`, `Done in 358ms using pnpm v12.16.1`)
- `pnpm --filter @sr-learn/web vercel-build` (`pnpm --filter @sr-learn/shared build && pnpm --filter @sr-learn/web build`): **Passed** (`packages/shared/dist/index.d.ts`, `packages/shared/dist/index.js`, `apps/web/dist/index.html`, `dist/assets/index-BMcd07pW.css`, and `dist/assets/index-kZs9riTP.js` generated)
- `pnpm build` (`@sr-learn/shared`, `@sr-learn/api`, `@sr-learn/web`): **Passed** (exit code 0)
- `pnpm typecheck`: **Passed** (`packages/shared`, `apps/api`, `apps/web`)
- `pnpm test`: **Passed** — **14 test files passed, 34 tests passed**
- `pnpm lint`: **Passed** (`eslint .`, exit code 0)

---

## 6. Remaining Manual Vercel Configuration

1. In the Vercel Frontend Project (**Settings → Build & Development Settings**), verify **Build Command** is set to `pnpm --filter @sr-learn/web vercel-build` (or override disabled so `apps/web/vercel.json` applies) and **Install Command** is `pnpm install --frozen-lockfile`.
2. Verify **Include files outside the Root Directory** is enabled under **Settings → General → Root Directory**.
3. Commit and push the updated `package.json` and `apps/web/package.json` when ready to trigger a new Vercel deployment.
