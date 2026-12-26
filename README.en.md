<div align="center">

<img src="apps/admin/public/logo.svg" alt="Panova Admin Logo" width="68" height="68" />

<h1>Panova Admin</h1>

Modular Vue 3 enterprise admin frontend built on a pnpm Workspace Monorepo, separating the `/platform` operations console from `/workspace` business spaces for both single-company systems and multi-tenant SaaS

[简体中文](README.md) | English

![Version](https://img.shields.io/badge/Version-1.0.0--alpha.2-2563EB?style=flat)
![Vue](https://img.shields.io/badge/Vue-3.5-4FC08D?style=flat&logo=vuedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?style=flat&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat&logo=tailwindcss&logoColor=white)
![pnpm](https://img.shields.io/badge/pnpm-12.3.4%2B-F69220?style=flat&logo=pnpm&logoColor=white)
[![License](https://img.shields.io/badge/License-PSL--1.0-0F172A?style=flat)](LICENSE)

[Website](https://panova.zclabs.dev/en) · [Docs](https://panova.zclabs.dev/docs) · [Plugins](https://panova.zclabs.dev/en/plugins) · [Pricing](https://panova.zclabs.dev/en/pricing) · [Quick Start](https://panova.zclabs.dev/docs/guide/frontend-setup)

</div>

**Panova Admin** is the frontend repository of Panova. Organized as a pnpm Workspace Monorepo with Vue 3, TypeScript, and Vite, it delivers a host application, layered shared packages, and pluggable business modules paired with the Panova Boot backend ([Backend Setup](https://panova.zclabs.dev/docs/guide/backend-setup)).

## Why Panova?

**Panova** combines **Pan** (honoring the earlier open-source project `Panis`, from the Latin *pānis*, meaning "daily bread") with **Nova** (a fresh new evolution).

Built on **Spring Boot 4.2, Java 25, and Vue 3.5**, Panova preserves dependable enterprise admin foundations while adding multi-tenant isolation and modular plugins that expand on demand.

> *Panova — Solid as daily bread, built anew for modern enterprise.*

## Screenshots

### Dashboard Overview

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dashboard-dark.webp" />
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dashboard-light.webp" />
  <img alt="Panova Admin Dashboard Overview" src="docs/assets/dashboard-light.webp" />
</picture>

### Tenant Console & Resource Quotas

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/tenant-console-dark.webp" />
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/tenant-console-light.webp" />
  <img alt="Tenant Console and Resource Quotas" src="docs/assets/tenant-console-light.webp" />
</picture>

### Visual Workflow Designer (Commercial Plugin)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/approval-designer-dark.webp" />
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/approval-designer-light.webp" />
  <img alt="Visual Approval Workflow Designer" src="docs/assets/approval-designer-light.webp" />
</picture>

## Features

- **Operations Console & Business Workspaces**: Separates `/platform` (with passwordless audited impersonation) from `/workspace` by identity and workspace context for both single-company systems and multi-tenant SaaS, supporting per-workspace menu customization and independent role authorization ([Platform & Tenants](https://panova.zclabs.dev/docs/features/tenants)).
- **Basic & Advanced Table Filtering**: Supports quick field search alongside `AND/OR` rule groups, range queries, and null-value checks ([Table Filtering](https://panova.zclabs.dev/docs/features/table-filter)).
- **Saved Personal Views**: Persists custom filters and column sorting, supports default views, and flags invalid fields ([Views & Layout](https://panova.zclabs.dev/docs/features/views-and-layout)).
- **Unified Tables & Forms**: Built around TanStack Table / Form and Zod with consistent pagination, column sizing, row actions, `FormSheet` drawers, and `ConfirmDialog` prompts.
- **Row-Level Data Scope**: Coordinates with the backend to restrict record access by owner, department, organization tree, or custom conditions ([Data Scope](https://panova.zclabs.dev/docs/features/data-scope)).
- **Appearance, Settings & i18n**: Includes settings, dictionary, and audit log screens, 13 theme palettes, light / dark / system modes, zh-CN / English localization, and theme-adaptive logos ([Interface](https://panova.zclabs.dev/docs/features/interface)).

## Quick Start

Install **Node.js 24 LTS** and **pnpm `12.3.4+`** (engine constraints in [package.json](package.json)). Start the `panova-boot` backend first (default `http://localhost:8080`, see [Backend Setup](https://panova.zclabs.dev/docs/guide/backend-setup)), then run:

```bash
pnpm install --frozen-lockfile
pnpm dev
```

The dev server listens on `http://localhost:3200` by default (use `pnpm dev:https` for self-signed HTTPS debugging on a LAN device). For first-time proxy setup and menu initialization, follow [Frontend Setup](https://panova.zclabs.dev/docs/guide/frontend-setup) and [Initial Data](https://panova.zclabs.dev/docs/guide/initial-data).

## Project Structure

The repository is structured as a pnpm Workspace Monorepo covering the host app, layered shared packages, and business plugins:

```text
panova-admin/
├── apps/admin/         # Host application (@panova/admin): entry, plugin assembly, layouts, core views
├── packages/           # Layered shared packages (@panova/{utils,kit,ui,file-viewer,rich-text,framework})
├── plugins/            # Business plugins (base includes job, playground, and sales)
├── mock/               # Local development baseline and RBAC demo fixtures
├── scripts/            # Engineering checks and enum sync scripts (naming/spacing/style/i18n/bundle/deps)
├── licenses/           # Third-party library and asset license notices
└── docs/assets/        # README preview screenshots
```

See [Project Structure](https://panova.zclabs.dev/docs/develop/structure) for package boundaries and [Frontend Development](https://panova.zclabs.dev/docs/develop/frontend) for business modules.

## Tech Stack

Vue 3.5, TypeScript 6.0, Vite 8, Pinia 4, Vue Router 5, TanStack Query / Table / Form, Zod 4, Tailwind CSS 4, shadcn-vue, Reka UI, Unovis, and Tiptap. Exact dependency versions are pinned via `catalog:` in [pnpm-workspace.yaml](pnpm-workspace.yaml), with [package.json](package.json) and [pnpm-lock.yaml](pnpm-lock.yaml) as the source of truth. Environment requirements are listed in [System Requirements](https://panova.zclabs.dev/docs/guide/requirements).

## Development & Deployment

- [Frontend Development](https://panova.zclabs.dev/docs/develop/frontend): Page anatomy, adding routes, menu registration, and file previews.
- [Frontend Configuration](https://panova.zclabs.dev/docs/config/frontend): Environment variables and build-time proxy setup.
- [Build & Packaging](https://panova.zclabs.dev/docs/deploy/build) & [Upgrade & Rollback](https://panova.zclabs.dev/docs/deploy/upgrade): Static bundle output, rollout, and rollback; reverse proxy examples in [Nginx Setup](https://panova.zclabs.dev/docs/deploy/nginx).
- [FAQ](https://panova.zclabs.dev/docs/faq): Setup, filtering, permissions, and deployment troubleshooting.

Choose the checks that cover your changes. See [AGENTS.md](AGENTS.md#检查) for plugin builds and verification guidance.

```bash
pnpm typecheck          # Workspace-wide vue-tsc type check
pnpm lint               # Naming, Oxlint, ESLint, spacing, style, and i18n checks
pnpm build              # Type check, production bundle build, and bundle-size gate
pnpm rbac:validate      # Validate shared and installed plugin fixtures offline
```

## Logo Usage

Inside the app, [Logo.vue](packages/framework/src/components/logo/components/Logo.vue) renders the brand mark in three theme-aware variants:

| Variant | Prop | Usage |
| --- | --- | --- |
| Tinted Badge | `variant="badge"` | Browser favicon and standalone badge cards |
| Monochrome | `variant="plain"` | Single-color icon placements |
| Duotone | `variant="duotone"` (default) | Sidebar header and sign-in form |

```vue
<script setup lang="ts">
import { Logo } from '@panova/framework/components/logo'
</script>

<template>
  <Logo variant="duotone" class="size-6" />
</template>
```

Borderless variants derive `--logo-primary` by mixing the theme primary color with the foreground color for clear contrast on light surfaces. [SidebarLogo.vue](packages/framework/src/components/shell/components/layout/SidebarLogo.vue) manages expanded and collapsed sidebar rendering at `size-6`, while the login view defines its own dimensions and motion.

Before the app loads, the [favicon](apps/admin/public/favicon.svg) uses the website’s rounded duotone mark with a blue background that follows the system color scheme. Once loaded, the background uses the selected admin theme’s primary color. Both parts of the mark follow the active palette and light or dark mode. The [README logo](apps/admin/public/logo.svg) also adapts to the system color scheme.

## Contributing

Read the conventions in [AGENTS.md](AGENTS.md) before modifying code and verify impacted areas per [AGENTS.md](AGENTS.md#检查). Include reproduction steps, environment versions, and redacted error logs when reporting bugs, and update the corresponding Panova documentation when UI behavior or configuration changes.

## License & Acknowledgments

This repository is governed by the [Panova Source License 1.0](LICENSE):

- **Free for personal non-commercial study and internal non-production evaluation**: Individuals may run the source locally for study or research, and organizations may evaluate it in internal non-production environments provided original copyright and license notices remain intact.
- **Commercial authorization required**: Commercial production use, hosted services, client delivery, and commercial plugins require prior licensing (`license@zclabs.cn`; see [Pricing](https://panova.zclabs.dev/en/pricing)).
- **Related components**: The standalone job scheduler `panova-job-server` is licensed under GPL-3.0; third-party dependencies and assets remain subject to their respective licenses in [licenses/](licenses/).

Full license text is available in [LICENSE](LICENSE), [License Guide](https://panova.zclabs.dev/docs/license), and [Acknowledgments](https://panova.zclabs.dev/docs/thanks).

UI design direction and selected components draw inspiration from [satnaing/shadcn-admin](https://github.com/satnaing/shadcn-admin).
