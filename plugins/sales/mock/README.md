# 销售订单演示数据

在 `panova-admin` 根目录运行 `pnpm rbac:validate` 校验数据。完整导入使用 `pnpm rbac:replay`，环境和账号见[公共基线](../../../mock/rbac-baseline/README.md)。

- `sales-orders.json` 定义 10 张订单。导入时以创建人身份登录，单号由后端生成。脚本把订单的 `_key` 写入备注，按备注查重。
- `tenant-roles.json` 为演示商贸配置订单角色、成员、菜单及读写范围。组织、部门、岗位和用户来自公共基线。
- `tenant-permissions.json` 声明租户预检需要的授权及订单 CRUD 权限前缀。
- `file-templates.json` 提供订单导入、订单列表导出和装箱单的 6 份模板定义。Excel 和 Word 原件在 `file-templates/`，PDF 使用同组 HTML 模板。
- 已有租户、成员、角色及数据权限时，用 `pnpm rbac:replay --sales-orders-only` 补录缺少的订单。此命令需要平台管理员登录，不补建模板或权限。

## 数据权限场景

以下账号均属于演示商贸。姓名和角色名称用于页面展示，账号与 `dataScopeType` 用于定位验证场景；同一组订单可比较不同账号的可见范围。

| account | 姓名 | 业务角色 | 数据范围 |
|---------|------|----------|----------|
| `demo_sales_mgr` | 陆嘉宁 | 业务主管 | `MANAGED_DEPT_AND_CHILD`：负责部门及下级 |
| `demo_cs` | 何雨晴 | 业务主管 | 同一角色在客服部门生效，用于对比负责人归属 |
| `demo_sales` | 张晨 | 部门业务员 | `DEPT`：所属部门 |
| `demo_south` | 李若涵 | 区域业务主管 | `DEPT_AND_CHILD`：所属部门及下级 |
| `demo_self` | 宋子安 | 业务员 | `SELF`：本人创建 |
| `demo_branch` | 周景川 | 子公司业务专员 | `ORG`：所属组织 |
| `demo_hq` | 唐书言 | 总部业务主管 | `ORG_AND_CHILD`：所属组织及下级 |
| `demo_child_org` | 程思齐 | 子公司业务督导 | `CHILD_ORG`：仅下级组织 |
| `demo_sample` | 叶舒宁 | 样品业务专员 | `CUSTOM_FILTER`：仅样品订单 |
| `demo_named` | 苏锦程 | 业务协作专员 | `CUSTOM_USER`：张晨创建的订单 |
| `demo_none` | 方予安 | 实习业务员 | `NONE`：有页面入口，无订单数据范围 |

基线不包含人工编造的日志记录，也不维护日志表字段。销售订单经新增接口导入时，由业务代码生成“创建销售订单”的操作记录。

单据内的操作记录由各单据菜单下的“操作日志”按钮控制，权限码统一为 `log:operation-history:view`，与附件按钮复用 `sys:business-file:view` 的方式相同，不依赖 `sls:order:detail`。后端先按订单的数据范围判断能否读取，再按租户和订单 ID 查询操作记录。
