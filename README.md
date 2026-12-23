<div align="center">

<img src="apps/admin/public/logo.svg" alt="Panova Admin Logo" width="68" height="68" />

<h1>Panova Admin</h1>

基于 Vue 3 与 pnpm Monorepo 的企业级管理前端核心，分离运维控制面与业务工作空间（兼顾单企业自用与多租户 SaaS），支持可插拔业务插件

简体中文 | [English](README.en.md)

![Version](https://img.shields.io/badge/Version-1.0.0--alpha.1-2563EB?style=flat)
![Vue](https://img.shields.io/badge/Vue-3.5-4FC08D?style=flat&logo=vuedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?style=flat&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat&logo=tailwindcss&logoColor=white)
![pnpm](https://img.shields.io/badge/pnpm-12.3.4%2B-F69220?style=flat&logo=pnpm&logoColor=white)
[![License](https://img.shields.io/badge/License-PSL--1.0-0F172A?style=flat)](LICENSE)

[官网](https://panova.zclabs.dev) · [在线文档](https://panova.zclabs.dev/docs) · [插件目录](https://panova.zclabs.dev/plugins) · [授权定价](https://panova.zclabs.dev/pricing) · [快速开始](https://panova.zclabs.dev/docs/guide/frontend-setup)

</div>

**Panova Admin** 是 Panova 的前端核心仓库，基于 pnpm Workspace Monorepo 提供宿主应用、分层公共包与可插拔业务插件（Vue 3、TypeScript 与 Vite）。配套后端为 Panova Boot（接入说明见[启动后端](https://panova.zclabs.dev/docs/guide/backend-setup)）。

## 关于命名（Why Panova?）

**Panova** 由 **Pan**（承接早期开源项目 `Panis` 的初心，源自拉丁语 *pānis*，意为“日常食粮”）与 **Nova**（崭新演进）组合而成。

项目基于 **Spring Boot 4.2、Java 25 与 Vue 3.5** 构建，保留通用的后台基础能力，结合多租户隔离与可插拔业务插件，支持按需扩展企业业务模块。

> *Panova — Solid as daily bread, built anew for modern enterprise.*

## 界面预览

### 数据概览首页

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dashboard-dark.webp" />
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dashboard-light.webp" />
  <img alt="Panova Admin 数据概览首页" src="docs/assets/dashboard-light.webp" />
</picture>

### 租户控制台与资源配额

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/tenant-console-dark.webp" />
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/tenant-console-light.webp" />
  <img alt="租户控制台与资源配额" src="docs/assets/tenant-console-light.webp" />
</picture>

### 可视化审批流程设计器（商业插件示例）

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/approval-designer-dark.webp" />
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/approval-designer-light.webp" />
  <img alt="可视化审批流程设计器" src="docs/assets/approval-designer-light.webp" />
</picture>

## 项目特点

- **运维控制面与业务工作空间**：`/platform` 与 `/workspace` 按身份和工作区上下文加载菜单，适配单企业内部自用（含免密审计代入排障）与多租户 SaaS，支持工作区内调整菜单与独立分配角色，详见[平台与租户](https://panova.zclabs.dev/docs/features/tenants)。
- **基础与高级筛选**：提供常用字段查询，以及 `AND/OR` 组合条件、分组嵌套、区间匹配与空值判断，详见[表格筛选](https://panova.zclabs.dev/docs/features/table-filter)。
- **个人视图**：支持保存常用筛选条件与列排序、设为默认视图，并检测失效字段，详见[视图与布局](https://panova.zclabs.dev/docs/features/views-and-layout)。
- **统一表格与表单**：围绕 TanStack Table / Form 与 Zod 复用分页、列布局、行操作、`FormSheet` 编辑侧栏与 `ConfirmDialog` 确认弹窗。
- **数据权限**：配合后端按本人、部门、指定组织或自定义条件限制记录访问范围，详见[数据权限](https://panova.zclabs.dev/docs/features/data-scope)。
- **外观主题与多语言**：提供设置、字典与审计日志页面，内置 13 套配色、浅色 / 深色 / 跟随系统模式及中英文切换，应用内 Logo 随主题自适应，详见[界面外观](https://panova.zclabs.dev/docs/features/interface)。

## 快速运行

请提前准备 **Node.js 24 LTS** 与 **pnpm `12.3.4+`**（版本约束见 [package.json](package.json)），先启动配套后端 `panova-boot`（默认地址 `http://localhost:8080`，步骤见[启动后端](https://panova.zclabs.dev/docs/guide/backend-setup)），再在本仓库执行：

```bash
pnpm install --frozen-lockfile
pnpm dev
```

默认开发服务运行在 `http://localhost:3200`（支持 `pnpm dev:https` 进行局域网真机 HTTPS 调试）。首次安装需配置开发代理并初始化菜单权限，按[启动前端](https://panova.zclabs.dev/docs/guide/frontend-setup)与[演示数据](https://panova.zclabs.dev/docs/guide/initial-data)依次完成。

## 项目结构

项目采用 pnpm Workspace Monorepo，由宿主应用、分层公共包与业务插件组成：

```text
panova-admin/
├── apps/admin/         # 宿主应用（@panova/admin）：入口、插件装配、布局与核心页面
├── packages/           # 分层公共包（@panova/{utils,kit,ui,file-viewer,rich-text,framework}）
├── plugins/            # 业务插件（基础版带 job、playground 和 sales）
├── mock/               # 开发基线与演示数据（含 rbac-baseline）
├── scripts/            # 工程检查与枚举同步脚本（naming/spacing/style/i18n/bundle/deps）
├── licenses/           # 第三方组件与素材许可说明
└── docs/assets/        # README 展示截图
```

目录和分层见[项目结构](https://panova.zclabs.dev/docs/develop/structure)，业务模块示例见[前端开发](https://panova.zclabs.dev/docs/develop/frontend)。

## 技术栈

Vue 3.5、TypeScript 6.0、Vite 8、Pinia 4、Vue Router 5、TanStack Query / Table / Form、Zod 4、Tailwind CSS 4、shadcn-vue、Reka UI、Unovis 与 Tiptap。外部依赖版本统一锁定在 [pnpm-workspace.yaml](pnpm-workspace.yaml) `catalog:`，并以 [package.json](package.json) 和 [pnpm-lock.yaml](pnpm-lock.yaml) 为准；环境要求见[环境准备](https://panova.zclabs.dev/docs/guide/requirements)。

## 开发与部署

- [前端开发](https://panova.zclabs.dev/docs/develop/frontend)：页面结构、新增页面、配置菜单、按钮控件与附件预览。
- [前端配置](https://panova.zclabs.dev/docs/config/frontend)：环境变量与接口代理配置说明。
- [构建打包](https://panova.zclabs.dev/docs/deploy/build)与[升级回退](https://panova.zclabs.dev/docs/deploy/upgrade)：生成静态构建产物、部署上线与版本回退；网关配置见[反向代理](https://panova.zclabs.dev/docs/deploy/nginx)。
- [常见问题](https://panova.zclabs.dev/docs/faq)：安装、筛选、权限与部署排查。

按改动范围选择检查，插件构建和验收要求见 [AGENTS.md](AGENTS.md#检查)。

```bash
pnpm typecheck          # 工作区全量 vue-tsc 类型检查
pnpm lint               # 命名、Oxlint、ESLint、间距、样式与 i18n 检查
pnpm build              # 类型检查、构建 dist/ 与包体体积检查
pnpm rbac:validate      # 校验公共基线和已装插件的演示数据
```

## Logo 使用

应用内通过 [Logo.vue](packages/framework/src/components/logo/components/Logo.vue) 复用同一图形，三种样式均随主题色与明暗模式适配：

| 样式 | 参数 | 当前用途 |
| --- | --- | --- |
| 主题色底块 | `variant="badge"` | 浏览器标签页图标、需要底块衬托的独立展示场景 |
| 无底单色 | `variant="plain"` | 通用单色展示场景 |
| 无底双色 | `variant="duotone"`（默认） | 侧栏、登录表单上方 |

```vue
<script setup lang="ts">
import { Logo } from '@panova/framework/components/logo'
</script>

<template>
  <Logo variant="duotone" class="size-6" />
</template>
```

无底样式使用 `--logo-primary`，在主题色中混入前景色，以改善亮色图标的辨识度。[SidebarLogo.vue](packages/framework/src/components/shell/components/layout/SidebarLogo.vue) 负责侧栏图文组合与折叠展示，侧栏图形使用 `size-6` 控制尺寸；登录页单独设置大小和动画。

应用加载前，[浏览器标签页图标](apps/admin/public/favicon.svg) 使用官网的圆角双色图标，蓝底跟随系统明暗模式。加载后，底色取管理端当前主题的主色，P 的两笔随配色和明暗模式更新。[README 使用的 Logo](apps/admin/public/logo.svg) 也会随系统明暗模式切换配色。

## 参与贡献

提交修改前请阅读编码规范，并按 [AGENTS.md](AGENTS.md#检查) 验证受影响范围。反馈问题时请附复现步骤、环境版本与错误日志，并移除账号凭据；界面行为或配置项变更时，请同步更新在线文档对应说明。

## 许可证与致谢

本仓库采用源码开放协议 [Panova Source License 1.0](LICENSE)：

- **个人非商业学习与内部非生产评估免费**：个人可在本地用于非商业学习与技术研究，企业或团队可在内部非生产环境中用于技术选型与评估，使用须保留原有版权与许可声明。
- **商业使用与交付须事先授权**：商业使用、生产部署、客户交付、对外提供商业服务，以及商业功能插件均须事先取得授权（联系邮箱：`license@zclabs.cn`，详见[授权定价](https://panova.zclabs.dev/pricing)）。
- **关联组件许可**：独立任务调度服务 `panova-job-server` 采用 GPL-3.0 协议；第三方组件与素材适用其各自许可证（详见 [licenses/](licenses/)）。

完整条款见根目录 [LICENSE](LICENSE)、[使用许可说明](https://panova.zclabs.dev/docs/license)与[开源致谢](https://panova.zclabs.dev/docs/thanks)。

界面灵感与部分实现参考 [satnaing/shadcn-admin](https://github.com/satnaing/shadcn-admin)。
