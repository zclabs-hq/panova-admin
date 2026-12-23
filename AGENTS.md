# panova-admin

管理端使用 Vue 3、TypeScript、pnpm Workspace、Tailwind CSS 4、shadcn-vue、TanStack Table / Query 和 Zod。

改前用 `git status`、`git diff`、`git diff --cached` 核对并保留已有改动。`pnpm lint:fix` 会扫全仓，只修本次引入的问题。不手改 `packages/ui/src/components/ui/`。提交时用简体中文 `type(scope): 描述`。

## 页面与交互

- 宿主参考 `apps/admin/src/views/(workspace)/system/position/`，插件参考 `plugins/sales/`。有第二个语义相同的真实用例再抽公共封装。`(shared)` 从入口接收 `tableKey`、权限和 API 差异，内部不判断工作区。
- 列表按增删改查、只读分页、小表分别选 `useTablePage`、`useServerDataTable`、`useDataTable`。编辑用 `handleOpenEditSheetAfterFetch` 拉最新详情，更新提交对应 `version`。
- 行操作配 `DataTableRowContextMenu`。无权限用 `hidden`，业务状态不允许时用 `disabled` 并说明原因。行删除用 `#action-delete` 和 `DataTableRowActionPopover`，批量用 `DataTableBulkActionPopover`，保留 `ConfirmDialog` 兜底。
- 表单用 `FormSection → FormGrid → FormField`，提交出错调用 `focusFirstInvalidField`。`form/schema.ts` 仅在 `computed` 内用 `.extend()` 追加校验，默认值放 `shared.ts` 或 `shared/`，二者不并存。
- 可重复触发的独立读取用 `useRaceGuard()`，每次 `await` 后检查 `isStale()`，关闭或重置时 `invalidate()`。不用于 DataTable 查询和写操作。
- 间距用 `tight / base / loose / shell`，内层不大于外层。可点击卡片用 `PlainButton`，加载提交用 `LoadingButton`，文件选择用 `useFileDialog`，徽标色调用 `TONE_CLASS`。
- 导览定义在 `packages/framework/src/components/tour/definitions/`，登记到 `registry.ts`。宿主定位点只放 `constants/tour.ts` 的 `TOUR_ANCHOR`，插件自定义定位点并通过 `shell:tour` 登记。用 `useTour().startTour(id)` 启动，需切换分区时由 `useTourHost` 准备。

## 接口与权限

- 每个后端 VO 对应一个 `XxxResult`，用 `Pick / Omit / Partial / Required` 派生参数，表单值用 `z.infer`，业务 ID 用 `string`。状态文案、徽标和选项绑定后端字典，用 `useDict`。中英文同步更新。
- 菜单和权限码由 `panova-boot` 对应模块的 Flyway 种子维护。前端用 `routeName` 和 `routeName#权限码` 引用菜单。共用演示数据放在 `mock/rbac-baseline/`，业务数据、模板、权限与回灌脚本放在 `plugins/<插件名>/mock/`，并更新 `panova-site`。

## 检查

按改动验证实际行为，例如旧请求不覆盖新表单、无权限时隐藏对应操作。默认不开浏览器，界面实测需用户同意。静态检查通过不代表交互已验证。

```bash
pnpm typecheck                       # 单独检查类型
pnpm lint && pnpm build              # 全量检查与构建，build 已含 typecheck
pnpm rbac:validate                   # 演示菜单和权限引用
pnpm --filter @panova/plugin-sales build  # 单插件示例，仅清理本次生成的插件 dist
pnpm dev                             # 宿主开发服务，默认端口 3200
pnpm enums:sync                      # 从本地后端同步 enums/generated/，不手改生成文件
```
