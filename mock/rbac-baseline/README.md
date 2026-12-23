# RBAC 演示基线数据

在完成迁移的专用开发数据库中，按依赖顺序通过后端 HTTP API 导入。逻辑主键用 `_key` 关联，导入脚本维护 `_key → 后端 id` 映射。

这里维护各插件共用的用户、组织、租户等演示数据。业务数据放在各自的 `plugins/<插件名>/mock/`，校验和回灌按已安装的插件合并。菜单、普通用户的基础菜单授权、内置套餐、内置角色、字典与编号规则（含租户编号规则 `system.tenant`）都是系统数据，由后端 Flyway 种子写入，所有环境一致；导入脚本只读取它们，不通过接口重复创建。

演示数据引用菜单时不写菜单 ID：目录和页面写 `routeName`，按钮写“所属页面的 `routeName#权限码`”，例如 `SystemUser#sys:user:page`。导入时脚本读取 `/sys/menu/tree`，把引用换成菜单 ID，找不到时中止并列出缺少的引用。

企业与人员均为虚构的演示数据，不指代真实企业或人员。平台组织沿用 Panova 名称，租户企业名称与租户编码对应，账号、角色编码及下文的场景表用于定位权限验证对象。

## 组织命名

- 平台组织：**Panova 科技集团 → 信息技术公司 → 华南分公司**，依次为集团、子公司和分公司
- 商贸租户：**演示商贸有限公司 → 演示供应链有限公司**，依次为母公司和子公司，用于演示订单与数据权限
- 部门树含两级：技术研发部下设**后端开发组** / **前端开发组**，用于验证部门层级展示
- 部门按职能命名，岗位按工作职责命名；“租户管理员”等系统权限身份由角色表达

| 租户显示名称 | 企业全称 | 业务场景 |
|---|---|---|
| 演示商贸 | 演示商贸有限公司 | 销售订单与分级数据权限 |
| 云岚科技 | 云岚科技有限公司 | 研发管理与云平台运维 |
| 数睿数据 | 数睿数据有限公司 | 数据分析与只读权限 |
| 联脉物联 | 联脉物联有限公司 | 硬件研发与设备运维 |
| 御盾安全 | 御盾安全有限公司 | 安全服务与基础查询 |

租户简称用于工作区切换，企业全称用于组织展示；`_key`、编码与账号保持稳定，供脚本关联与场景验证使用。

## 角色

系统内置角色只有以下三种编码。平台和每个租户拥有各自的角色记录，权限按所在范围生效。

| code | 名称 | 初始化方式 |
|------|------|------------|
| `PLATFORM_ADMIN` | 平台管理员 | Flyway 创建并绑定 `admin`，管理平台资源 |
| `TENANT_ADMIN` | 租户管理员 | 创建租户时自动创建并绑定所有者，管理本租户已开通功能 |
| `COMMON_USER` | 普通用户 | 平台由 Flyway 创建，租户内随租户创建；提供数据概览与个人中心等基础功能 |

`roles.json` 复用平台的 `COMMON_USER`（其基础菜单授权由 Flyway 写入，这里不再分配），另外创建三个自定义平台角色。`admin` 保留迁移预置的 `PLATFORM_ADMIN`，mock 不再为它创建或绑定另一套管理员角色。基线校验会阻止业务角色被误标为内置。

导入以 `admin` 的平台会话执行，角色的 `tenant_id` 为 `NULL`，只能授权可用域包含平台的菜单。

| `_key` | code | 名称 | 说明 |
|--------|------|------|------|
| `role-common-user` | `COMMON_USER` | 普通用户 | 数据概览、个人中心和已装配模块的相应按钮；角色与授权均由迁移预置，新用户创建时自动绑定 |
| `role-iam-admin` | `IAM_ADMIN` | 权限管理员 | `iam_admin` 绑定；维护用户、角色与授权，保留原任务调度目录关系；子页和按钮仍需单独授权 |
| `role-tenant-ops` | `TENANT_OPS` | 租户运营 | `tenant_ops` 绑定；租户开通、成员维护与代入操作 |
| `role-auditor` | `AUDITOR` | 审计员 | `auditor` 绑定；用户 / 角色 / 登录会话只读，日志五类 page/detail（登录仅 page），不含正文/堆栈 |

后三个为自定义平台角色（`builtin = 0`），仅授权**可用域含平台（`domains` 含 `1`）**的菜单；
组织 / 部门 / 岗位菜单是租户域（`domains = [2]`），不能授权给平台角色，其平台侧维护由 `PLATFORM_ADMIN` 的通配权限承担。

创建租户时后端会自动创建两个租户独有内置角色：`TENANT_ADMIN` 绑定所有者，`COMMON_USER` 作为普通成员加入后的默认角色（授予平台 `COMMON_USER` 中适用于租户的基础菜单，使成员登录后即可使用工作区）；
平台开通租户菜单时，后端会将开通范围自动追加到 `TENANT_ADMIN` 的授权中。此外，
`tenant-scenarios.json` 会由各租户所有者登录后创建租户内普通角色，用于验证同一用户在不同租户拥有不同权限。

## 套餐

套餐由 Flyway 预置，`tenants.json` 用 `planCode` 选择套餐，导入时按编码查出套餐 ID。导入不创建、不修改套餐；租户创建后，脚本仍会开通全部租户域目录与页面，便于验证功能。

| 套餐 | 成员 | 文件空间 | 每月短信 | 每月邮件 | 默认有效期 / 宽限期 | 演示租户 |
|---|---:|---:|---:|---:|---|---|
| Standard | 20 | 10 GiB | 1,000 | 10,000 | 365 天 / 7 天 | 数睿数据、御盾安全 |
| Pro | 100 | 100 GiB | 10,000 | 100,000 | 365 天 / 7 天 | 云岚科技、联脉物联 |
| Enterprise | 不限 | 不限 | 不限 | 不限 | 长期 / 无宽限期 | 演示商贸 |

Standard 的菜单模板只含核心工作区菜单，Pro 与 Enterprise 的扩展菜单随已装配模块的迁移追加。导入租户的到期日以 `tenants.json` 的 `expiredDate` 为准。

租户运营角色包含套餐维护和跨租户发送记录的只读查询权限；跨租户查询不包含发送、重试或核对结果权限。租户在“系统设置 → 套餐与用量”只读查看本租户套餐与用量，查看权限按钮挂在系统设置下；原用量菜单隐藏，旧地址跳转到设置页。已有租户的菜单可见性保存在开通关系中，需同时将该旧入口的租户可见性改为隐藏，仅同步平台菜单不足以隐藏已有入口。平台侧调整配额仍在“租户中心 → 租户管理 → 资源分配”。

## 用户与租户

平台管理账号（所属平台角色的 `tenant_id = NULL`）：

| account | 平台角色 | 组织 / 部门 / 岗位 |
|---------|---------|------|
| `admin` | PLATFORM_ADMIN（迁移预置） | 信息技术公司 / 综合管理部 / 系统管理员 |
| `iam_admin` | IAM_ADMIN | 信息技术公司 / 技术研发部 / 技术总监 |
| `tenant_ops` | TENANT_OPS | 华南分公司 / 客户服务部 / 综合专员 |
| `auditor` | AUDITOR | 信息技术公司 / 财务部 / 综合专员 |

租户所有者与多租户用户（不分配平台业务角色）：

| account | 所属租户 | 说明 |
|---------|---------|------|
| `tester` | 演示商贸（DEMO） | 所有者，自动绑定 TENANT_ADMIN；登录直接进入演示商贸工作区 |
| `yunlan_admin` | 云岚科技（YUNLAN_CLOUD） | 所有者，自动绑定 TENANT_ADMIN |
| `shurui_admin` | 数睿数据（SHURUI_DATA） | 所有者，自动绑定 TENANT_ADMIN |
| `lianmai_admin` | 联脉物联（LIANMAI_IOT） | 所有者，自动绑定 TENANT_ADMIN |
| `yudun_admin` | 御盾安全（YUDUN_SEC） | 所有者，自动绑定 TENANT_ADMIN |
| `multi_member` | 云岚科技 + 数睿数据 | 2 租户成员；分别绑定研发主管、数据分析师 |
| `multi_ops` | 云岚科技 + 联脉物联 + 御盾安全 | 3 租户成员；分别绑定云平台运维员、设备管理员、安全运营专员 |

创建租户时，`SysTenantCreationService` 为所有者绑定该租户的 TENANT_ADMIN 角色，此处不限制平台角色与租户角色同时存在；
每个租户在 `tenant-scenarios.json` 里由所有者登录后建立租户内组织、部门、岗位、角色与成员归属。

`COMMON_USER` 会自动绑定，但它本身不赋予平台工作区访问资格。启用账号须有平台业务角色或有效租户成员关系；`rbac:validate` 会检查基线中的工作区归属。

`multi_member` / `multi_ops` 是**多租户登录、切换与权限验收**账号：

- `multi_member`：云岚科技 = 技术研发部 / 研发经理 / `YUNLAN_RD_MANAGER`；数睿数据 = 数据服务部 / 数据分析师 / `SHURUI_DATA_ANALYST`
- `multi_ops`：云岚科技 = 技术研发部 / 云平台工程师 / `YUNLAN_CLOUD_OPS`（最小权限）；联脉物联 = 设备运维部 / 设备运维工程师 / `LIANMAI_DEVICE_MANAGER`；御盾安全 = 安全服务部 / 安全工程师 / `YUDUN_SEC_OPERATOR`
- 首次登录返回租户选择；进入工作区后经租户切换器切换，组织上下文与菜单权限应随租户变化
- `multi_ops` 在云岚科技与 `multi_member` 同属技术研发部但角色不同（`YUNLAN_CLOUD_OPS` 仅数据概览 + 个人中心），可验证**同租户不同角色 → 不同菜单**

销售插件为演示商贸追加订单角色和数据权限，见[销售订单演示数据](../../plugins/sales/mock/README.md)。

这些角色用于演示授权差异，不代表真实企业应采用同样的岗位分工。保留五个租户，是为了覆盖单租户直接登录、两租户与三租户选择，以及同一用户跨租户拥有不同权限的场景。预置部门和岗位也用于组织树及岗位分配示例，不要求每个岗位都已有人任职。

### 代入租户（impersonation）验收

`admin`（`PLATFORM_ADMIN`）可在租户管理页对任意租户发起代入。五个租户的组织、部门、岗位和成员数据来自 `tenant-scenarios.json`，业务角色随插件合并，
代入后可看到该租户真实数据；相关按钮权限是“租户管理”（`SystemTenant`）下的代入按钮（域 `[1]`，已随 `TENANT_OPS` 角色授权给 `tenant_ops`）。

默认密码见 `users.json`（仅用于本地演示，不用于生产）。创建用户时脚本会先计算 SHA-256 摘要再提交，与前端登录流程一致，
`users.json` 中保存明文仅为本地初始化便利。

## 初始化与增量更新

完整操作步骤见[演示数据](<../../../panova-site/src/content/docs/(getting-started)/guide/initial-data.mdx>)。先校验 JSON 和预览流程，再对专用开发库导入；完整基线包含演示用户、租户和业务数据，不用于生产环境。

全新开发库先启动后端完成 Flyway 迁移，获得可登录的初始管理员以及全部菜单、内置套餐、字典和编号规则。可选模块的菜单与数据写在各自模块的迁移中，只安装了前端插件、后端缺少配套模块时，读取菜单树阶段会列出缺失的菜单引用；若菜单齐全但缺少权限码，权限预检会列出缺失的权限。设置定义由 `SettingDefinitionSynchronizer` 同步，筛选字段由 `TableFilterFieldSynchronizer` 按代码注册表同步，绑定后端枚举的字典由 `ContractEnumDictSynchronizer` 补齐缺少的项；这些数据不由 mock 导入，mock 不包含数据字典。

只清空业务表而保留 Flyway 历史，会导致管理员及角色种子不再执行。需要重建演示环境时，单独创建新的开发库并隔离 Redis 会话与缓存；不要把删除 schema 或清空共用 Redis 作为常规导入步骤。

导入通过多个请求执行，失败会停止，但已完成的写入不会自动回滚。已有库重复执行完整导入时，部分对象按编码跳过，平台组织和部门仍可能重复创建；先核对已有数据，不反复全量导入。

新增或调整菜单时修改后端种子脚本，再新建空库验证，不通过导入脚本补菜单。

租户开通从 `/sys/menu/tree` 的完整菜单中筛选可用域包含租户的目录与页面，与后端开通校验保持一致；平台专用菜单下也可能挂有租户共用按钮，按钮由后端在开通时自动展开。

角色菜单仅提交 `menuIds`；资源规则走 `/sys/role/data-rule`，全量替换前保留其他资源规则。

## 数据文件

| 文件 | 说明 |
|------|------|
| `orgs.json` | 三级组织树（Panova 科技集团 → 信息技术公司 → 华南分公司） |
| `depts.json` | 部门（技术研发部含后端 / 前端两级子部门） |
| `positions.json` | 平台组织的岗位（含 orgKey、abbr、description） |
| `roles.json` | 角色（导入产生的均为平台角色，`tenant_id = NULL`） |
| `users.json` | 用户 + 角色；组织/部门/岗位通过 `PUT /sys/user/{id}/context` 写入（支持 `context` 或简写 `orgKey`/`deptKey`/`positionKey`） |
| `dept-position-assignments.json` | 部门可绑定的岗位列表 |
| `role-menu-assignments.json` | 演示平台角色的菜单授权，`menuRefs` 为菜单引用列表，`ALL_MENUS_AND_BUTTONS` 表示全部平台可用页面与按钮 |
| `tenants.json` | 租户（`ownerKey` 指向 users.json，`planCode` 选择 Flyway 预置的套餐；创建租户时自动创建 TENANT_ADMIN，开通菜单时自动追加授权） |
| `tenant-scenarios.json` | 租户工作区场景；每个场景由 `operatorKey` 对应的租户所有者登录，初始化租户内组织、部门、岗位、角色、成员归属与角色授权 |
| `announcements.json` | 平台和演示商贸租户的公告，覆盖已发布、草稿、置顶、弹窗、必读和回执等状态 |
| `messages.json` | 平台和演示商贸租户的手动消息，覆盖全员、部门、指定人员和预约发送 |

设置定义不在基线维护：定义目录来自后端 `SettingDefinitionType`，应用启动时由 `SettingDefinitionSynchronizer` 同步，并为新增字段补齐默认访问策略。展示名称和说明由前端 `page.system.setting.meta.*` 国际化词条提供。

配色默认值由后端 `UserPreferenceSetting` 提供，前端使用同一组 13 个稳定标识，默认 `classic`（Classic Blue，经典蓝）。基线不写入平台、租户或个人配色覆盖值。

演示操作日志由各业务接口生成，基线不写日志表。

## 用户状态筛选

用户列表的状态筛选不由 mock 维护。启动同步器把平台用户的 `status`、租户成员的 `memberStatus` 登记为筛选字段，平台管理员在“筛选设置”中给字段绑定字典 `common_status` 后，筛选栏显示为下拉框。

## 导入顺序

导入前先读取库中菜单树，把基线中的菜单引用换成菜单 ID；租户按 `planCode` 使用预置套餐。插件提供的模板在创建租户前导入。脚本先上传原件（单据模板支持 XLSX、DOCX，数据模板支持 XLSX、CSV，导入样例目前仅支持 XLSX），再创建对应模板。PDF 引用同组同语言且排在前面的源模板（支持 HTML、XLSX 或 DOCX，当前销售示例使用 HTML）。已有的模板按业务、类型、编码、语言和格式匹配并跳过。脚本同时读取已安装插件的 `mock/rbac-replay.mjs`。基础数据按以下顺序导入。

1. `orgs.json`
2. `depts.json`
3. `positions.json`
4. `dept-position-assignments.json`（`PUT /sys/dept/position`）— **必须在用户上下文之前**，后端要求岗位已绑定到部门
5. 读取 `/sys/menu/tree`，核对公共基线与已装插件提供的角色菜单引用（不创建菜单）
6. `roles.json`
7. `users.json`（平台会话用 `POST /sys/platform-user/page` 按账号幂等查找；未命中再 `POST /sys/user` 创建 → `PUT /sys/user/{id}/context` 配置归属 → 绑定角色。不要用租户工作区的 `POST /sys/user/page`）
8. `role-menu-assignments.json`（`PUT /sys/role/menu`）
9. 插件提供的 `file-templates.json`（`POST /sys/file-template/upload` → 数据模板按需 `POST /sys/file-template/dataset/inspect` → `POST /sys/file-template`）
10. `tenants.json`（`POST /sys/tenant` 创建租户 → `POST /sys/tenant-menu/activate` 开通全部租户域菜单，后端同步为该租户的 TENANT_ADMIN 追加授权）
11. `tenant-scenarios.json`（各租户所有者登录 → 初始化租户组织/部门/岗位/角色 → 加入共享成员 → 配置租户内上下文和角色 → 执行插件的 `onTenant`）
12. 执行插件的 `afterTenants`，用租户成员的身份创建业务单据
13. `announcements.json`、`messages.json`（见下文“公告与手动消息”）
14. 执行插件的 `afterBaseline`，处理依赖前面数据的审批等场景

## 公告与手动消息

不带 `tenantKey` 的行由导入账号在平台工作区写入；带 `tenantKey` 的行由该租户所有者（`tenants.json` 的 `ownerKey`）登录后写入。接收规则用 `keys` 引用同一工作区的用户、部门或组织 `_key`，脚本换成后端 ID 后提交。

- 全体成员（`type: ALL`）只能用于公告。手动消息发给全员时，使用根组织的 `ORG` 规则并设置 `includeChild: true`。
- 平台工作区的 `USER` 规则只能引用持有平台业务角色的账号，租户工作区只能引用该租户的成员。
- 基线已导入、只差公告和消息时执行 `pnpm rbac:replay --messages-only`（需要 `RBAC_REPLAY_PASSWORD`）。脚本按账号和编码查回用户、组织和部门 ID，不重复创建其他基线数据；不支持 `--dry-run`。

- 公告先调用 `POST /sys/announcement` 保存草稿，`publish: true` 的再调用 `POST /sys/announcement/{id}/publish`。公告编号由编码规则 `system.announcement` 在发布时生成。
- 手动消息调用 `POST /sys/message/manual`。`sendAfterDays` 表示预约在导入后若干天发送，消息保持待发送状态，可在消息记录页取消。
- `topDays`、`expireDays`、`receiptDays` 是相对导入时间的天数，脚本换算成置顶到期、过期和统一回执截止时间。回执截止只能用于锁定接收人且要求回执的公告。
- 重复导入时公告和手动消息都按标题在当前工作区查重。已存在的公告不再修改；若基线要求发布而库里仍是草稿，脚本只补发布。

消息模板不在演示基线中维护：预置模板由后端 `V1.0.0_2__seed_data.sql` 写入 `sys_message_template`；在场景配置页新建或在消息模板页修改的模板同样保存在该表，场景关联的模板编码写入 `sys_message_scene`。

`users.json` 中的 `deptKey` + `positionKey`（或 `context.positions`）必须与 `dept-position-assignments.json` 一致，否则上下文更新会返回 400「岗位必须属于其所在部门」。
`tenant-scenarios.json` 同样要求先建立 `deptPositionAssignments`，再写入成员 `context`。

## 登录权限与菜单权限

以下接口仅需登录（`@SaCheckLogin`），**不写入菜单按钮**：

- `GET /sys/user/me/context`
- `GET /sys/dict/item/options`
- `POST /sys/auth/logout`

个人中心写接口需对应按钮权限（后端核心菜单种子中“个人中心”下的按钮），平台 `COMMON_USER` 的授权由迁移写入：

| 权限码 | 接口 |
|--------|------|
| `sys:user:me:profile` | `PUT /sys/user/me/profile` |
| `sys:user:me:password` | `PUT /sys/user/me/password` |
| `sys:user:me:org:primary` | `PUT /sys/user/me/org/primary/{orgId}` |
| `sys:user:me:position:primary` | `PUT /sys/user/me/position/primary/{positionId}/{deptId}` |

主岗位按**部门维度**：同一用户在不同部门可各有一个主岗；`context.positions` 每项须带 `deptKey` + `primaryFlag`（每部门恰好一个 `primaryFlag: 1`）。

## users.json 上下文格式

简写（单组织/单部门/单岗位，自动设为主归属）：

```json
{
  "_key": "user-admin",
  "account": "admin",
  "orgKey": "org-hq",
  "deptKey": "dept-hq-exec",
  "positionKey": "pos-sys-admin"
}
```

完整 `context`（多归属、按部门主岗）：

```json
{
  "context": {
    "orgs": [{ "orgKey": "org-hq", "primaryFlag": 1 }],
    "depts": [{ "deptKey": "dept-hq-exec", "primaryFlag": 1, "principalFlag": 0 }],
    "positions": [
      { "positionKey": "pos-sys-admin", "deptKey": "dept-hq-exec", "primaryFlag": 1 },
      { "positionKey": "pos-staff", "deptKey": "dept-hq-exec", "primaryFlag": 0 }
    ]
  }
}
```

## 个人中心路由

个人中心是前端固定注册的页面，不依赖菜单下发。“个人中心”（`Profile`）是隐藏菜单，用来挂 `sys:user:me:*` 按钮权限，供角色授权。
