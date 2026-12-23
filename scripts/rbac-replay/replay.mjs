import { isNotNil } from 'es-toolkit'
import { createClient, extractId, loadFileTemplateAsset, loadJson, sha256Hex } from './client.mjs'
import {
  findMissingGenericCrudPermissions,
  findMissingTenantScenarioPermissions,
  TENANT_SCENARIO_PERMISSION_REQUIREMENTS,
} from './permissions.mjs'

const MENU_TYPE = { DIR: 0, MENU: 1, BUTTON: 2 }
const MENU_DOMAIN = { PLATFORM: 1, TENANT: 2 }

/**
 * 判断菜单的可用域是否含租户工作区（用于租户菜单开通）
 *
 * @param {MenuNode} node 菜单树节点
 */
function isTenantAssignable(node) {
  return Array.isArray(node.domains) && node.domains.includes(MENU_DOMAIN.TENANT)
}

/**
 * 判断菜单是否可授予平台角色，菜单可用范围必须包含平台后台
 *
 * @param {MenuNode} node 菜单树节点
 */
function isPlatformAssignable(node) {
  return Array.isArray(node.domains) && node.domains.includes(MENU_DOMAIN.PLATFORM)
}

/**
 * 租户操作者登录后先验证全部导入权限，避免中途因 403 中断，留下未完成的数据
 *
 * @param {ReturnType<typeof createClient>} client 当前工作区已登录的接口客户端
 * @param {string} tenantKey 目标租户引用键，用于定位缺少权限的场景
 */
async function assertTenantScenarioPermissions(client, tenantKey) {
  if (client.dryRun) {
    return
  }
  const context = await client.request('get', '/sys/user/me/context')
  const missing = findMissingTenantScenarioPermissions(context?.permissions)
  if (missing.length > 0) {
    const details = missing
      .map(item => `${item.method} ${item.path} → ${item.permission}`)
      .join('\n  - ')
    throw new Error(
      `租户 ${tenantKey} 回灌权限预检失败，缺少 ${missing.length} 项权限：\n  - ${details}\n`
      + '请先重新执行平台菜单开通或重启后端清理旧权限缓存，再重新回灌。',
    )
  }
  console.log(`✓ 租户 ${tenantKey}：回灌权限预检通过（${context.permissions.length} 项已授权）`)
}

/** @typedef {{ _key: string, parentKey?: string | null, orgKey?: string, roleKeys?: string[], menuRefs?: string[] | string, [key: string]: unknown }} BaselineRow */

/** @typedef {{ id: string | number, type: number, routeName?: string, permission?: string, domains?: number[], children?: MenuNode[] }} MenuNode */

/**
 * 按基线引用键取得服务端 ID，引用尚未登记时中止
 *
 * @param {Record<string, string>} idMap 基线引用键到服务端 ID 的映射
 * @param {string | null | undefined} key 基线引用键，为空时返回 undefined
 */
export function requireMappedId(idMap, key) {
  if (!key) {
    return undefined
  }
  const id = idMap[key]
  if (!id) {
    throw new Error(`缺少已解析的主键映射: ${key}`)
  }
  return id
}

/**
 * 从组织基线生成创建参数，并带上已解析的父组织 ID
 *
 * @param {BaselineRow} item 当前基线记录
 * @param {string | undefined} parentId 已解析的父节点 ID，顶级节点不传
 */
function buildOrgCreateBody(item, parentId) {
  return {
    orgType: item.orgType,
    name: item.name,
    code: item.code,
    abbr: item.abbr,
    sort: item.sort ?? 0,
    status: item.status ?? 1,
    ...(parentId ? { parentId } : {}),
  }
}

/**
 * 从部门基线生成创建参数，顶级部门的父 ID 使用 0
 *
 * @param {BaselineRow} item 当前基线记录
 * @param {string} orgId 所属组织 ID
 * @param {string | undefined} parentId 已解析的父节点 ID，顶级节点不传
 */
function buildDeptCreateBody(item, orgId, parentId) {
  return {
    orgId,
    name: item.name,
    code: item.code,
    sort: item.sort ?? 0,
    status: item.status ?? 1,
    parentId: parentId ?? '0',
  }
}

/**
 * 从岗位基线生成创建参数，并将组织引用键替换为 ID
 *
 * @param {BaselineRow} item 当前基线记录
 * @param {Record<string, string>} idMap 基线引用键到服务端 ID 的映射
 */
function buildPositionCreateBody(item, idMap) {
  const body = {
    name: item.name,
    code: item.code,
    sort: item.sort ?? 0,
    status: item.status ?? 1,
  }
  if (item.orgKey) {
    body.orgId = requireMappedId(idMap, String(item.orgKey))
  }
  if (item.abbr) {
    body.abbr = item.abbr
  }
  if (item.description) {
    body.description = item.description
  }
  return body
}

/**
 * 将基线中的内置角色标记限制为 0 或 1
 *
 * @param {BaselineRow} item 当前基线记录
 */
function toBuiltinFlag(item) {
  return item.builtin === 1 ? 1 : 0
}

/**
 * 从角色基线生成创建参数，补齐排序、启停和内置标记
 *
 * @param {BaselineRow} item 当前基线记录
 */
function buildRoleCreateBody(item) {
  return {
    name: item.name,
    code: item.code,
    description: item.description,
    sort: item.sort ?? 0,
    status: item.status ?? 1,
    builtin: toBuiltinFlag(item),
  }
}

/**
 * 角色菜单授权只提交菜单 ID，资源规则由独立接口处理
 *
 * @param {BaselineRow} item 基线角色
 * @param {Record<string, string>} idMap 基线键到服务端 ID 的映射
 */
function buildRoleMenuAssignBody(item, idMap) {
  const roleId = requireMappedId(idMap, item._key)
  const menuIds = /** @type {string[]} */ (item.menuRefs ?? []).map(ref => requireMappedId(idMap, ref))
  return { roleId, menuIds }
}

/**
 * 按角色声明的资源和范围写入读写规则
 *
 * @param {BaselineRow} item 当前基线记录
 * @param {Record<string, string>} idMap 基线引用键到服务端 ID 的映射
 */
function buildRoleDataRuleBody(item, idMap) {
  const scopeIds = buildDataScopeIds(item, idMap)
  return {
    roleId: requireMappedId(idMap, item._key),
    rules: ['READ', 'WRITE'].map(action => ({
      resourceCode: item.resourceCode,
      action,
      scopeType: item.dataScopeType,
      ...(scopeIds ? { scopeIds } : {}),
      ...(item.dataScopeFilter ? { scopeFilter: item.dataScopeFilter } : {}),
    })),
  }
}

/**
 * CUSTOM_USER 用账号 _key，保存时仍是字符串雪花 ID
 *
 * @param {BaselineRow} item 当前基线记录
 * @param {Record<string, string>} idMap 基线引用键到服务端 ID 的映射
 */
function buildDataScopeIds(item, idMap) {
  if (Array.isArray(item.dataScopeUserKeys) && item.dataScopeUserKeys.length > 0) {
    return item.dataScopeUserKeys.map(key => requireMappedId(idMap, String(key)))
  }
  return undefined
}

/**
 * 从用户基线生成创建参数，密码按登录接口约定转换为 SHA-256 摘要
 *
 * @param {BaselineRow} item 当前基线记录
 */
function buildUserCreateBody(item) {
  const body = {
    account: item.account,
    // 后端约定收到的密码已是前端 SHA-256 摘要（与登录请求相同）；直接发明文会导致该账号无法从前端登录
    password: sha256Hex(String(item.password)),
    realName: item.realName,
    nickname: item.nickname,
    status: item.status ?? 1,
  }
  if (item.email) {
    body.email = item.email
  }
  if (item.phone) {
    body.phone = item.phone
  }
  if (isNotNil(item.gender)) {
    body.gender = item.gender
  }
  return body
}

/**
 * 从 `users.json` 的 `context` 对象或顶层 `orgKey`、`deptKey`、`positionKey` 字段生成用户归属配置
 *
 * @param {BaselineRow} item 当前基线记录
 * @param {Record<string, string>} idMap 基线引用键到服务端 ID 的映射
 */
function buildUserContextUpdateBody(item, idMap) {
  const context = item.context
  if (context && typeof context === 'object') {
    return {
      orgs: (context.orgs ?? []).map((row) => ({
        orgId: requireMappedId(idMap, String(row.orgKey)),
        primaryFlag: row.primaryFlag ?? 0,
      })),
      depts: (context.depts ?? []).map((row) => ({
        deptId: requireMappedId(idMap, String(row.deptKey)),
        primaryFlag: row.primaryFlag ?? 0,
        principalFlag: row.principalFlag ?? 0,
      })),
      positions: (context.positions ?? []).map((row) => ({
        positionId: requireMappedId(idMap, String(row.positionKey)),
        deptId: requireMappedId(idMap, String(row.deptKey)),
        primaryFlag: row.primaryFlag ?? 0,
      })),
    }
  }

  const orgs = item.orgKey
    ? [{ orgId: requireMappedId(idMap, String(item.orgKey)), primaryFlag: 1 }]
    : []
  const depts = item.deptKey
    ? [{
        deptId: requireMappedId(idMap, String(item.deptKey)),
        primaryFlag: 1,
        principalFlag: item.principalDept ? 1 : 0,
      }]
    : []
  const positions = item.positionKey && item.deptKey
    ? [{
        positionId: requireMappedId(idMap, String(item.positionKey)),
        deptId: requireMappedId(idMap, String(item.deptKey)),
        primaryFlag: 1,
      }]
    : []

  return { orgs, depts, positions }
}

/**
 * 按账号查询平台及租户用户，导入时不限定用户范围，避免重复创建
 *
 * @param {ReturnType<typeof createClient>} client 当前工作区已登录的接口客户端
 * @param {string} account 待精确匹配的账号
 */
export async function findUserIdByAccount(client, account) {
  if (client.dryRun) {
    return `dry-user-${account}`
  }
  const page = await client.request('post', '/sys/platform-user/page', {
    pageNo: 1,
    pageSize: 20,
    account,
  })
  const rows = page?.data ?? []
  const hit = rows.find(row => row.account === account)
  return hit?.id
}

/**
 * 按编码精确查找当前工作区内的角色 ID
 *
 * @param {ReturnType<typeof createClient>} client 当前工作区已登录的接口客户端
 * @param {string} code 待精确匹配的编码
 */
export async function findRoleIdByCode(client, code) {
  if (client.dryRun) {
    return `dry-role-${code}`
  }
  const page = await client.request('post', '/sys/role/page', {
    pageNo: 1,
    pageSize: 50,
    code,
  })
  const rows = page?.data ?? []
  const hit = rows.find(row => row.code === code)
  return hit?.id
}

/**
 * 先读取部门当前版本，再覆盖分配部门岗位
 *
 * @param {ReturnType<typeof createClient>} client 当前工作区客户端
 * @param {string} deptId 部门 ID
 * @param {string[]} positionIds 目标岗位 ID 列表
 */
async function assignDeptPositions(client, deptId, positionIds) {
  const version = (await client.request('get', `/sys/dept/position/${deptId}`))?.version
  await client.request('put', '/sys/dept/position', { deptId, positionIds, version })
}

/**
 * 先读取目标用户上下文的成员 ID 与版本，再保存组织、部门与岗位归属
 *
 * @param {ReturnType<typeof createClient>} client 当前工作区客户端
 * @param {string} userId 目标用户 ID
 * @param {Record<string, unknown>} contextBody 组织、部门与岗位归属配置
 */
async function updateUserContext(client, userId, contextBody) {
  const current = await client.request('get', `/sys/user/${userId}/context`)
  await client.request('put', `/sys/user/${userId}/context`, {
    ...contextBody,
    ...(isNotNil(current?.memberId) ? { memberId: current.memberId } : {}),
    memberVersion: current?.memberVersion,
  })
}

/**
 * 先读取角色当前版本，再覆盖分配角色菜单
 *
 * @param {ReturnType<typeof createClient>} client 当前工作区客户端
 * @param {{ roleId: string, menuIds: string[] }} body 角色与菜单 ID 列表
 */
async function assignRoleMenu(client, body) {
  const version = (await client.request('get', `/sys/role/menu/${body.roleId}/menu-ids`))?.version
  await client.request('put', '/sys/role/menu', { ...body, version })
}

/**
 * 查询指定用户当前工作区内已生效的角色 ID 集合，避免重复绑定
 *
 * @param {ReturnType<typeof createClient>} client 当前工作区已登录的接口客户端
 * @param {string} userId 目标用户 ID
 */
async function findUserRoleIds(client, userId) {
  if (client.dryRun) {
    return new Set()
  }
  const result = await client.request('get', `/sys/user/role/${userId}/roles`)
  return new Set((result?.roles ?? []).map(row => String(row.id)))
}

/**
 * 按编码精确查找租户 ID，模拟执行时不查询
 *
 * @param {ReturnType<typeof createClient>} client 当前工作区已登录的接口客户端
 * @param {string} code 待精确匹配的编码
 */
export async function findTenantIdByCode(client, code) {
  if (client.dryRun) {
    return undefined
  }
  const page = await client.request('post', '/sys/tenant/page', {
    pageNo: 1,
    pageSize: 50,
    code,
  })
  const rows = page?.data ?? []
  const hit = rows.find(row => row.code === code)
  return hit?.id
}

/**
 * 按编码查找套餐 ID，套餐由后端迁移脚本预置，模拟执行时返回占位 ID
 *
 * @param {ReturnType<typeof createClient>} client 平台导入客户端
 * @param {string} code 套餐编码
 */
async function findPlanIdByCode(client, code) {
  if (client.dryRun) {
    return `dry-plan-${code}`
  }
  const page = await client.request('post', '/sys/tenant-plan/page', { pageNo: 1, pageSize: 50, code })
  const hit = (page?.data ?? []).find(row => row.code === code)
  if (!hit?.id) {
    throw new Error(`未找到套餐 ${code}，请确认后端迁移已执行`)
  }
  return String(hit.id)
}

/**
 * 菜单由后端迁移脚本写入，导入前读取菜单树，把基线中的菜单引用换成菜单 ID 并登记到 idMap
 * 目录和页面用 routeName 引用，按钮用“所属页面的 routeName#权限码”引用
 *
 * @param {ReturnType<typeof createClient>} client 平台导入客户端
 * @param {Record<string, string>} idMap 基线引用键到服务端 ID 的映射
 * @param {string[]} refs 基线中出现的菜单引用，模拟执行时为它们生成占位 ID
 * @returns {Promise<{ platformRefs: string[], tenantNavRefs: string[] }>} 可授予平台角色的页面与按钮、可开通给租户的目录与页面
 */
async function loadMenuCatalog(client, idMap, refs) {
  if (!client.allowsLiveRead) {
    console.log('未读库：--dry-run 不读取菜单树，菜单引用使用占位 ID')
    for (const ref of refs) {
      idMap[ref] = `dry-${ref}`
    }
    return { platformRefs: [], tenantNavRefs: [] }
  }

  // 1. 遍历菜单树登记引用，同时收集平台可授权项、租户可开通项和全部权限码
  const tree = await client.request('get', '/sys/menu/tree')
  if (!Array.isArray(tree)) {
    throw new Error('GET /sys/menu/tree 必须返回数组，已中止')
  }
  /** @type {string[]} */
  const platformRefs = []
  /** @type {string[]} */
  const tenantNavRefs = []
  const permissions = new Set()
  const tenantPermissions = new Set()
  let count = 0
  /**
   * @param {MenuNode[]} nodes 当前层级的菜单节点
   * @param {MenuNode} [parent] 上级菜单
   */
  const visit = (nodes, parent) => {
    for (const node of nodes) {
      count += 1
      const type = Number(node.type)
      const ref = type === MENU_TYPE.BUTTON ? `${parent?.routeName}#${node.permission}` : node.routeName
      if (ref) {
        if (idMap[ref] && idMap[ref] !== String(node.id)) {
          throw new Error(`菜单引用重复: ${ref}（${idMap[ref]} / ${node.id}）`)
        }
        idMap[ref] = String(node.id)
        if (type !== MENU_TYPE.DIR && isPlatformAssignable(node)) {
          platformRefs.push(ref)
        }
        if (type !== MENU_TYPE.BUTTON && isTenantAssignable(node)) {
          tenantNavRefs.push(ref)
        }
      }
      for (const token of String(node.permission ?? '').split(',').filter(Boolean)) {
        permissions.add(token)
        if (isTenantAssignable(node)) {
          tenantPermissions.add(token)
        }
      }
      visit(node.children ?? [], node)
    }
  }
  visit(tree)

  // 2. 基线引用的菜单和导入所需的权限码必须都已由迁移脚本写入
  const missingRefs = [...new Set(refs)].filter(ref => !idMap[ref])
  if (missingRefs.length > 0) {
    throw new Error(`库中缺少基线引用的菜单，请确认后端迁移已执行、相关模块已装配：\n  - ${missingRefs.join('\n  - ')}`)
  }
  const missingTenantPermissions = TENANT_SCENARIO_PERMISSION_REQUIREMENTS
    .map(requirement => requirement.permission)
    .filter(permission => !tenantPermissions.has(permission))
  if (missingTenantPermissions.length > 0) {
    throw new Error(`租户场景所需权限未登记为租户可用菜单: ${missingTenantPermissions.join(', ')}`)
  }
  const missingCrudPermissions = findMissingGenericCrudPermissions([...permissions])
  if (missingCrudPermissions.length > 0) {
    throw new Error(`通用 CRUD Controller 权限未登记到菜单: ${missingCrudPermissions.join(', ')}`)
  }
  console.log(`✓ 已读取菜单树 ${count} 项，基线引用 ${new Set(refs).size} 项全部匹配`)
  return { platformRefs, tenantNavRefs }
}

/**
 * 按编码精确查找当前工作区内的岗位 ID
 *
 * @param {ReturnType<typeof createClient>} client 当前工作区已登录的接口客户端
 * @param {string} code 待精确匹配的编码
 */
export async function findPositionIdByCode(client, code) {
  if (client.dryRun) {
    return `dry-position-${code}`
  }
  const page = await client.request('post', '/sys/position/page', {
    pageNo: 1,
    pageSize: 50,
    code,
  })
  const rows = page?.data ?? []
  const hit = rows.find(row => row.code === code)
  return hit?.id
}

/**
 * 在当前工作区的组织树中按编码查找组织 ID
 *
 * @param {ReturnType<typeof createClient>} client 当前工作区已登录的接口客户端
 * @param {string} code 待精确匹配的编码
 */
async function findOrgIdByCode(client, code) {
  if (client.dryRun) {
    return undefined
  }
  const tree = await client.request('post', '/sys/org/tree', {})
  const hit = findTreeNode(tree ?? [], row => row.code === code)
  return hit?.id
}

/**
 * 在当前工作区的部门树中按所属组织和编码查找部门 ID
 *
 * @param {ReturnType<typeof createClient>} client 当前工作区已登录的接口客户端
 * @param {string} orgId 所属组织 ID
 * @param {string} code 待精确匹配的编码
 */
async function findDeptIdByCode(client, orgId, code) {
  if (client.dryRun) {
    return undefined
  }
  const tree = await client.request('get', '/sys/dept/tree')
  const hit = findTreeNode(tree ?? [], row => String(row.orgId) === orgId && row.code === code)
  return hit?.id
}

/**
 * 按深度优先顺序返回第一个符合条件的树节点
 *
 * @param {Record<string, unknown>[]} rows 当前层级的树节点
 * @param {(row: Record<string, unknown>) => boolean} predicate 节点匹配条件
 */
function findTreeNode(rows, predicate) {
  for (const row of rows) {
    if (predicate(row)) {
      return row
    }
    const hit = findTreeNode(Array.isArray(row.children) ? row.children : [], predicate)
    if (hit) {
      return hit
    }
  }
  return undefined
}

/**
 * 在平台会话中查询指定租户的成员关系；成员列表按账号模糊匹配，再按用户 ID 精确比对
 *
 * @param {ReturnType<typeof createClient>} client 平台工作区已登录的接口客户端
 * @param {string} tenantId 目标租户 ID
 * @param {string} userId 目标用户 ID
 * @param {string} account 用于缩小成员查询范围的账号
 */
async function findTenantMembershipId(client, tenantId, userId, account) {
  if (client.dryRun) {
    return undefined
  }
  const page = await client.request('post', '/sys/tenant-user/user-page', {
    pageNo: 1,
    pageSize: 20,
    tenantId,
    account,
  })
  const rows = page?.data ?? []
  const hit = rows.find(row => String(row.tenantId) === tenantId && String(row.userId) === userId)
  return hit?.id
}

/**
 * 在租户所有者会话中初始化租户独立的组织、岗位、角色和成员上下文
 *
 * @param {{
 *   platformClient: ReturnType<typeof createClient>,
 *   scenario: BaselineRow,
 *   parts: object[],
 *   sharedIdMap: Record<string, string>,
 *   userRows: BaselineRow[],
 * }} options
 */
async function replayTenantScenario({ platformClient, scenario, sharedIdMap, userRows, parts }) {
  // 1. 找到租户操作者，登录后先检查本次导入所需权限
  const tenantKey = String(scenario.tenantKey)
  const tenantId = requireMappedId(sharedIdMap, tenantKey)
  const operatorKey = String(scenario.operatorKey)
  const operator = userRows.find(row => row._key === operatorKey)
  if (!operator) {
    throw new Error(`租户场景 ${scenario._key} 缺少操作用户: ${operatorKey}`)
  }

  const client = createClient({
    baseUrl: platformClient.root,
    apiPrefix: '',
    dryRun: platformClient.dryRun,
  })
  await loginIntoTenant(client, operator, tenantId)
  await assertTenantScenarioPermissions(client, tenantKey)

  /** @type {Record<string, string>} */
  const idMap = { ...sharedIdMap }
  const orgRows = /** @type {BaselineRow[]} */ (scenario.orgs ?? [])
  const deptRows = /** @type {BaselineRow[]} */ (scenario.depts ?? [])
  const positionRows = /** @type {BaselineRow[]} */ (scenario.positions ?? [])
  const deptPositionRows = /** @type {BaselineRow[]} */ (scenario.deptPositionAssignments ?? [])
  const roleRows = /** @type {BaselineRow[]} */ (scenario.roles ?? [])
  const memberRows = /** @type {BaselineRow[]} */ (scenario.members ?? [])

  // 2. 按组织、部门、岗位的依赖顺序创建，已有记录按编码复用
  for (const item of orgRows) {
    const parentId = item.parentKey ? requireMappedId(idMap, item.parentKey) : undefined
    await client.run(`租户 ${tenantKey}：处理组织 ${item.name}`, async () => {
      let id = await findOrgIdByCode(client, String(item.code))
      if (id) {
        console.log(`  跳过创建，已存在 id=${id}`)
      }
      else {
        const res = await client.request('post', '/sys/org', buildOrgCreateBody(item, parentId))
        id = extractId(res)
        if (!id) {
          throw new Error(`创建租户组织 ${item._key} 未返回 id`)
        }
        console.log(`  id=${id}`)
      }
      idMap[item._key] = id
    })
    if (client.dryRun) {
      idMap[item._key] = `dry-${item._key}`
    }
  }

  for (const item of deptRows) {
    const orgId = requireMappedId(idMap, String(item.orgKey))
    const parentId = item.parentKey ? requireMappedId(idMap, item.parentKey) : undefined
    await client.run(`租户 ${tenantKey}：处理部门 ${item.name}`, async () => {
      let id = await findDeptIdByCode(client, orgId, String(item.code))
      if (id) {
        console.log(`  跳过创建，已存在 id=${id}`)
      }
      else {
        const res = await client.request('post', '/sys/dept', buildDeptCreateBody(item, orgId, parentId))
        id = extractId(res)
        if (!id) {
          throw new Error(`创建租户部门 ${item._key} 未返回 id`)
        }
        console.log(`  id=${id}`)
      }
      idMap[item._key] = id
    })
    if (client.dryRun) {
      idMap[item._key] = `dry-${item._key}`
    }
  }

  for (const item of positionRows) {
    await client.run(`租户 ${tenantKey}：处理岗位 ${item.name}`, async () => {
      let id = await findPositionIdByCode(client, String(item.code))
      if (id) {
        console.log(`  跳过创建，已存在 id=${id}`)
      }
      else {
        const res = await client.request('post', '/sys/position', buildPositionCreateBody(item, idMap))
        id = extractId(res)
        if (!id) {
          throw new Error(`创建租户岗位 ${item._key} 未返回 id`)
        }
        console.log(`  id=${id}`)
      }
      idMap[item._key] = id
    })
    if (client.dryRun) {
      idMap[item._key] = `dry-${item._key}`
    }
  }

  // 3. 先建立部门岗位关联和角色，成员归属才能引用这些记录
  for (const item of deptPositionRows) {
    const deptId = requireMappedId(idMap, String(item.deptKey))
    const positionIds = /** @type {string[]} */ (item.positionKeys ?? [])
      .map(key => requireMappedId(idMap, key))
    await client.run(`租户 ${tenantKey}：分配部门岗位 ${item.deptKey}`, async () => {
      await assignDeptPositions(client, deptId, positionIds)
      console.log(`  positionIds=${positionIds.length}`)
    })
  }

  for (const item of roleRows) {
    await client.run(`租户 ${tenantKey}：处理角色 ${item.name}`, async () => {
      let id = await findRoleIdByCode(client, String(item.code))
      if (id) {
        console.log(`  跳过创建，已存在 id=${id}`)
      }
      else {
        const res = await client.request('post', '/sys/role', buildRoleCreateBody(item))
        id = extractId(res)
        if (!id) {
          throw new Error(`创建租户角色 ${item._key} 未返回 id`)
        }
        console.log(`  id=${id}`)
      }
      idMap[item._key] = id
    })
    if (client.dryRun) {
      idMap[item._key] = `dry-${item._key}`
    }
  }

  // 4. 在平台工作区加入已有用户为租户成员，再切换到租户工作区配置组织、部门、岗位与角色
  for (const item of memberRows) {
    const userKey = String(item.userKey)
    const userId = requireMappedId(idMap, userKey)
    const member = userRows.find(row => row._key === userKey)
    if (!member) {
      throw new Error(`租户场景 ${scenario._key} 缺少成员用户: ${userKey}`)
    }
    await client.run(`租户 ${tenantKey}：处理成员 ${userKey}`, async () => {
      const membershipId = await findTenantMembershipId(platformClient, tenantId, userId, String(member.account))
      if (membershipId) {
        console.log(`  成员关系已存在 id=${membershipId}`)
      }
      else {
        const res = await platformClient.request('post', '/sys/tenant-user', { tenantId, userId })
        console.log(`  已加入成员 id=${extractId(res) ?? '-'}`)
      }

      const contextBody = buildUserContextUpdateBody(item, idMap)
      await updateUserContext(client, userId, contextBody)
      console.log(
        `  已配置上下文 org=${contextBody.orgs.length} dept=${contextBody.depts.length} position=${contextBody.positions.length}`,
      )

      const roleKeys = /** @type {string[]} */ (item.roleKeys ?? [])
      const existingRoleIds = roleKeys.length > 0 ? await findUserRoleIds(client, userId) : new Set()
      for (const roleKey of roleKeys) {
        const roleId = requireMappedId(idMap, roleKey)
        if (existingRoleIds.has(roleId)) {
          console.log(`  已拥有租户角色 ${roleKey}，跳过绑定`)
          continue
        }
        await client.request('put', `/sys/user/role/${roleId}/users`, {
          roleId,
          userIds: [userId],
          type: 'BIND',
        })
        console.log(`  已绑定租户角色 ${roleKey}`)
      }
    })
  }

  // 5. 为角色配置菜单和数据范围，全部完成后共享本次得到的 ID
  for (const item of roleRows) {
    const body = buildRoleMenuAssignBody(item, idMap)
    await client.run(`租户 ${tenantKey}：分配角色菜单 ${item._key}`, async () => {
      await assignRoleMenu(client, body)
      console.log(`  menuIds=${body.menuIds.length}`)
    })
    if (item.dataScopeType) {
      await client.run(`租户 ${tenantKey}：分配数据规则 ${item._key}`, async () => {
        const ruleBody = buildRoleDataRuleBody(item, idMap)
        const version = (await client.request('get', `/sys/role/data-rule/${ruleBody.roleId}`))?.version
        await client.request('put', '/sys/role/data-rule', { ...ruleBody, version })
        console.log(`  ${item.resourceCode} ${item.dataScopeType} READ/WRITE`)
      })
    }
  }

  for (const part of parts)
    await part.onTenant?.({ client, tenantKey, idMap })

  Object.assign(sharedIdMap, idMap)

  console.log(
    `  ✓ ${tenantKey}：组织 ${orgRows.length} · 部门 ${deptRows.length} · 岗位 ${positionRows.length} · 角色 ${roleRows.length} · 成员 ${memberRows.length}`,
  )
}

/**
 * 按编码查出已在库里的租户，以及租户场景中的组织和部门 ID，写入 idMap；用租户负责人登录查询
 *
 * @param {{
 *   client: ReturnType<typeof createClient>,
 *   tenantKeys: string[],
 *   idMap: Record<string, string>,
 *   usersByKey: Map<unknown, BaselineRow>,
 *   purpose: string,
 * }} options purpose 用于报错，说明本次只补哪类数据
 */
export async function fillTenantOrgIds({ client, tenantKeys, idMap, usersByKey, purpose }) {
  const tenantRows = /** @type {BaselineRow[]} */ (loadJson('tenants.json'))
  const scenarioRows = /** @type {BaselineRow[]} */ (loadJson('tenant-scenarios.json'))

  for (const tenantKey of tenantKeys) {
    // 1. 查出已有租户，并确认场景与负责人齐全，缺少基础数据时停止
    const tenant = tenantRows.find(row => row._key === tenantKey)
    if (!tenant) {
      throw new Error(`${purpose}引用了不存在的租户: ${tenantKey}`)
    }
    const tenantId = await findTenantIdByCode(client, String(tenant.code))
    if (!tenantId) {
      throw new Error(`库里没有租户 ${tenant.code}，不能只补${purpose}`)
    }
    idMap[tenantKey] = tenantId
    const scenario = scenarioRows.find(row => row.tenantKey === tenantKey)
    const owner = usersByKey.get(String(tenant.ownerKey))
    if (!scenario || !owner) {
      throw new Error(`租户 ${tenantKey} 缺少场景或负责人`)
    }

    // 2. 使用租户负责人登录，组织和部门查询必须在该租户内执行
    const ownerClient = createClient({
      baseUrl: client.root,
      apiPrefix: '',
      dryRun: client.dryRun,
    })
    await loginIntoTenant(ownerClient, owner, tenantId)

    // 3. 先登记组织 ID，再按所属组织查询部门，补齐后续导入要引用的 ID
    for (const org of scenario.orgs ?? []) {
      const orgId = await findOrgIdByCode(ownerClient, String(org.code))
      if (!orgId) {
        throw new Error(`租户 ${tenant.code} 里没有组织 ${org.code}`)
      }
      idMap[org._key] = orgId
    }

    for (const dept of scenario.depts ?? []) {
      const deptId = await findDeptIdByCode(ownerClient, idMap[String(dept.orgKey)], String(dept.code))
      if (!deptId) {
        throw new Error(`租户 ${tenant.code} 里没有部门 ${dept.code}`)
      }
      idMap[dept._key] = deptId
    }
  }
}

/**
 * 基线已导入、只差公告和手动消息时使用：按账号和编码查回规则引用的用户、组织和部门，再按标题查重导入
 *
 * @param {{ client: ReturnType<typeof createClient> }} ctx 已用平台管理员登录的客户端
 */
export async function replayAnnouncementsAndMessagesOnly({ client }) {
  // 1. 读取公告、消息和它们引用的基线数据
  const userRows = /** @type {BaselineRow[]} */ (loadJson('users.json'))
  const tenantRows = /** @type {BaselineRow[]} */ (loadJson('tenants.json'))
  const orgRows = /** @type {BaselineRow[]} */ (loadJson('orgs.json'))
  const deptRows = /** @type {BaselineRow[]} */ (loadJson('depts.json'))
  const rows = [
    ...(/** @type {BaselineRow[]} */ (loadJson('announcements.json'))),
    ...(/** @type {BaselineRow[]} */ (loadJson('messages.json'))),
  ]
  const usersByKey = new Map(userRows.map(row => [row._key, row]))
  /** @type {Record<string, string>} */
  const idMap = {}

  // 2. 规则引用的用户按账号查 ID；用户 ID 不分工作区，平台会话即可查到租户成员
  const userKeys = new Set(rows.flatMap(row => [...(row.receiverScope ?? []), ...(row.receiverRules ?? [])])
    .filter(rule => rule.type === 'USER')
    .flatMap(rule => rule.keys ?? []))
  for (const key of userKeys) {
    const user = usersByKey.get(key)
    const id = user ? await findUserIdByAccount(client, String(user.account)) : undefined
    if (!id) {
      throw new Error(`库里没有用户 ${user?.account ?? key}，不能只补公告和消息`)
    }
    idMap[key] = id
  }

  // 3. 平台组织和部门按编码查 ID
  for (const org of orgRows) {
    const orgId = await findOrgIdByCode(client, String(org.code))
    if (!orgId) {
      throw new Error(`库里没有平台组织 ${org.code}，不能只补公告和消息`)
    }
    idMap[org._key] = orgId
  }
  for (const dept of deptRows) {
    const deptId = await findDeptIdByCode(client, idMap[String(dept.orgKey)], String(dept.code))
    if (!deptId) {
      throw new Error(`库里没有平台部门 ${dept.code}，不能只补公告和消息`)
    }
    idMap[dept._key] = deptId
  }

  // 4. 租户的组织和部门由租户负责人查询，再复用完整基线的导入流程
  await fillTenantOrgIds({
    client,
    tenantKeys: [...new Set(rows.filter(row => row.tenantKey).map(row => String(row.tenantKey)))],
    idMap,
    usersByKey,
    purpose: '公告和消息',
  })
  await replayAnnouncementsAndMessages({
    platformClient: client,
    sharedIdMap: idMap,
    userRows,
    tenantRows,
  })
}

/**
 * 单租户直接进工作区；多租户成员用预登录令牌选指定租户
 *
 * @param {ReturnType<typeof createClient>} client 当前工作区已登录的接口客户端
 * @param {BaselineRow} user 用于登录的基线用户
 * @param {string} tenantId 目标租户 ID
 */
export async function loginIntoTenant(client, user, tenantId) {
  const data = await client.login(String(user.account), String(user.password))
  if (client.dryRun) {
    return
  }
  if (data?.preAuthToken) {
    await client.selectTenant(data.preAuthToken, tenantId)
  }
}

/** 一天的毫秒数，用于把基线里的相对天数换算成发布时间 */
const DAY_MS = 24 * 60 * 60 * 1000

/**
 * 把相对今天的天数换算成 ISO 时间；未配置时返回 undefined，由后端按空值处理
 *
 * @param {unknown} days 相对天数
 */
function daysLater(days) {
  return isNotNil(days) ? new Date(Date.now() + Number(days) * DAY_MS).toISOString() : undefined
}

/**
 * 把基线规则里的 `keys` 换成后端 ID，其余字段原样提交
 *
 * @param {BaselineRow[] | undefined} rules 基线中的接收范围
 * @param {Record<string, string>} idMap `_key → 后端 id` 映射
 */
function toReceiverRules(rules, idMap) {
  return (rules ?? []).map(({ keys, ...rule }) => (
    Array.isArray(keys) ? { ...rule, ids: keys.map(key => requireMappedId(idMap, String(key))) } : rule
  ))
}

/**
 * 按公告和消息的 `tenantKey` 分组，平台数据用导入账号，租户数据用租户所有者登录后写入
 *
 * @param {{
 *   platformClient: ReturnType<typeof createClient>,
 *   tenantKey: string | undefined,
 *   sharedIdMap: Record<string, string>,
 *   ownersByTenant: Map<string, BaselineRow>,
 *   tenantClients: Map<string, ReturnType<typeof createClient>>,
 * }} options
 */
async function workspaceClient({ platformClient, tenantKey, sharedIdMap, ownersByTenant, tenantClients }) {
  if (!tenantKey) {
    return platformClient
  }
  const cached = tenantClients.get(tenantKey)
  if (cached) {
    return cached
  }
  const owner = ownersByTenant.get(tenantKey)
  if (!owner) {
    throw new Error(`租户 ${tenantKey} 缺少所有者，无法写入公告或消息`)
  }
  const client = createClient({
    baseUrl: platformClient.root,
    apiPrefix: '',
    dryRun: platformClient.dryRun,
  })
  await loginIntoTenant(client, owner, requireMappedId(sharedIdMap, tenantKey))
  tenantClients.set(tenantKey, client)
  return client
}

/**
 * 按标题精确查找当前工作区的公告
 *
 * @param {ReturnType<typeof createClient>} client 已进入公告所属工作区的客户端
 * @param {string} title 公告标题
 */
async function findAnnouncementByTitle(client, title) {
  if (client.dryRun) {
    return undefined
  }
  const page = await client.request('post', '/sys/announcement/page', { pageNo: 1, pageSize: 100, title })
  return (page?.data ?? []).find(row => row.title === title)
}

/**
 * 按标题精确查找当前工作区手动发送的消息
 *
 * @param {ReturnType<typeof createClient>} client 已进入消息所属工作区的客户端
 * @param {string} title 消息标题
 */
async function findManualMessageIdByTitle(client, title) {
  if (client.dryRun) {
    return undefined
  }
  const page = await client.request('post', '/sys/message/page', { pageNo: 1, pageSize: 100, title, sourceType: 'MANUAL' })
  return (page?.data ?? []).find(row => row.title === title)?.id
}

/**
 * 导入演示公告和手动消息：公告先建草稿再按基线发布，消息走手动发送接口，均按标题查重
 *
 * @param {{
 *   platformClient: ReturnType<typeof createClient>,
 *   sharedIdMap: Record<string, string>,
 *   userRows: BaselineRow[],
 *   tenantRows: BaselineRow[],
 * }} options
 */
async function replayAnnouncementsAndMessages({ platformClient, sharedIdMap, userRows, tenantRows }) {
  // 1. 准备各租户所有者，租户内的公告和消息由所有者登录后写入
  const announcementRows = /** @type {BaselineRow[]} */ (loadJson('announcements.json'))
  const messageRows = /** @type {BaselineRow[]} */ (loadJson('messages.json'))
  const usersByKey = new Map(userRows.map(row => [row._key, row]))
  /** @type {Map<string, BaselineRow>} */
  const ownersByTenant = new Map()
  for (const tenant of tenantRows) {
    const owner = usersByKey.get(String(tenant.ownerKey))
    if (owner) {
      ownersByTenant.set(String(tenant._key), owner)
    }
  }
  /** @type {Map<string, ReturnType<typeof createClient>>} */
  const tenantClients = new Map()
  const scope = { platformClient, sharedIdMap, ownersByTenant, tenantClients }

  // 2. 公告：标题已存在时跳过创建；基线要求发布且仍是草稿时补发布，时间按导入当天换算
  for (const item of announcementRows) {
    const tenantKey = item.tenantKey ? String(item.tenantKey) : undefined
    const client = await workspaceClient({ ...scope, tenantKey })
    const title = String(item.title)
    await client.run(`公告 ${item._key}（${tenantKey ?? '平台'}）`, async () => {
      const existing = await findAnnouncementByTitle(client, title)
      let id = existing?.id
      let version = existing?.version
      if (existing) {
        console.log(`  跳过创建，已存在 id=${id} 状态=${existing.status}`)
      }
      else {
        const res = await client.request('post', '/sys/announcement', {
          title,
          summary: item.summary,
          sectionCode: item.sectionCode,
          urgency: item.urgency,
          publishDeptId: item.publishDeptKey ? requireMappedId(sharedIdMap, String(item.publishDeptKey)) : undefined,
          content: item.content,
          receiverScope: toReceiverRules(item.receiverScope, sharedIdMap),
          lockReceiverFlag: Boolean(item.lockReceiverFlag),
          targetTenantMode: item.targetTenantMode,
          targetMemberType: item.targetMemberType,
          readRequirement: item.readRequirement,
          receiptDeadline: daysLater(item.receiptDays),
          displayModes: item.displayModes,
          topFlag: isNotNil(item.topDays),
          topUntil: daysLater(item.topDays),
          expireAt: daysLater(item.expireDays),
        })
        id = extractId(res)
        if (!id) {
          throw new Error(`创建公告 ${item._key} 未返回 id`)
        }
        version = res?.version
        console.log(`  id=${id}`)
      }
      if (item.publish && (!existing || existing.status === 'DRAFT')) {
        await client.request('post', `/sys/announcement/${id}/publish`, { version })
        console.log('  已发布')
      }
    })
  }

  // 3. 手动消息：同一工作区已有同标题的手动消息时跳过；配置了 sendAfterDays 的按预约时间发送
  for (const item of messageRows) {
    const tenantKey = item.tenantKey ? String(item.tenantKey) : undefined
    const client = await workspaceClient({ ...scope, tenantKey })
    const title = String(item.title)
    await client.run(`消息 ${item._key}（${tenantKey ?? '平台'}）`, async () => {
      const existingId = await findManualMessageIdByTitle(client, title)
      if (existingId) {
        console.log(`  跳过发送，已存在 id=${existingId}`)
        return
      }
      const res = await client.request('post', '/sys/message/manual', {
        title,
        content: item.content,
        channels: item.channels,
        receiverRules: toReceiverRules(item.receiverRules, sharedIdMap),
        sendAt: daysLater(item.sendAfterDays),
      })
      console.log(`  id=${extractId(res) ?? '-'}`)
    })
  }

  console.log(`  ✓ 公告 ${announcementRows.length} 条 · 手动消息 ${messageRows.length} 条`)
}

/**
 * 按引用依赖顺序导入平台和租户的全部演示数据
 *
 * @param {{ client: ReturnType<typeof createClient>, bootstrapAccount: string, parts: object[], fileTemplateRows: BaselineRow[] }} ctx 平台导入客户端、初始管理员账号、插件回灌模块与待导入的单据模板
 */
export async function replayBaseline({ client, bootstrapAccount, parts, fileTemplateRows }) {
  /** @type {Record<string, string>} */
  const idMap = {}

  const orgRows = /** @type {BaselineRow[]} */ (loadJson('orgs.json'))
  const deptRows = /** @type {BaselineRow[]} */ (loadJson('depts.json'))
  const positionRows = /** @type {BaselineRow[]} */ (loadJson('positions.json'))
  const roleRows = /** @type {BaselineRow[]} */ (loadJson('roles.json'))
  const userRows = /** @type {BaselineRow[]} */ (loadJson('users.json'))
  const roleMenuRows = /** @type {BaselineRow[]} */ (loadJson('role-menu-assignments.json'))
  const deptPositionRows = /** @type {BaselineRow[]} */ (loadJson('dept-position-assignments.json'))
  const tenantRows = /** @type {BaselineRow[]} */ (loadJson('tenants.json'))
  const tenantScenarioRows = /** @type {BaselineRow[]} */ (loadJson('tenant-scenarios.json'))

  // 1. 组织
  for (const item of orgRows) {
    const parentId = item.parentKey ? requireMappedId(idMap, item.parentKey) : undefined
    const body = buildOrgCreateBody(item, parentId)
    await client.run(`创建组织 ${item.name} (${item._key})`, async () => {
      let id = await findOrgIdByCode(client, String(item.code))
      if (id) {
        console.log(`  跳过创建，已存在 id=${id}`)
      }
      else {
        const res = await client.request('post', '/sys/org', body)
        id = extractId(res)
        if (!id) {
          throw new Error(`创建组织 ${item._key} 未返回 id，响应: ${JSON.stringify(res)}`)
        }
        console.log(`  id=${id}`)
      }
      idMap[item._key] = id
    })
    if (client.dryRun) {
      idMap[item._key] = `dry-${item._key}`
    }
  }

  // 2. 部门
  for (const item of deptRows) {
    const orgId = requireMappedId(idMap, item.orgKey)
    const parentId = item.parentKey ? requireMappedId(idMap, item.parentKey) : undefined
    const body = buildDeptCreateBody(item, orgId, parentId)
    await client.run(`创建部门 ${item.name} (${item._key})`, async () => {
      let id = await findDeptIdByCode(client, orgId, String(item.code))
      if (id) {
        console.log(`  跳过创建，已存在 id=${id}`)
      }
      else {
        const res = await client.request('post', '/sys/dept', body)
        id = extractId(res)
        if (!id) {
          throw new Error(`创建部门 ${item._key} 未返回 id`)
        }
        console.log(`  id=${id}`)
      }
      idMap[item._key] = id
    })
    if (client.dryRun) {
      idMap[item._key] = `dry-${item._key}`
    }
  }

  // 3. 岗位
  for (const item of positionRows) {
    await client.run(`创建岗位 ${item.name} (${item._key})`, async () => {
      const existingId = await findPositionIdByCode(client, String(item.code))
      if (existingId) {
        idMap[item._key] = existingId
        console.log(`  跳过创建，已存在 id=${existingId}`)
        return
      }
      const res = await client.request('post', '/sys/position', buildPositionCreateBody(item, idMap))
      const id = extractId(res)
      if (!id) {
        throw new Error(`创建岗位 ${item._key} 未返回 id`)
      }
      idMap[item._key] = id
      console.log(`  id=${id}`)
    })
    if (client.dryRun) {
      idMap[item._key] = `dry-${item._key}`
    }
  }

  // 4. 部门岗位关联（要先完成这一步，后端才允许保存用户的部门和岗位归属）
  for (const item of deptPositionRows) {
    const deptId = requireMappedId(idMap, String(item.deptKey))
    const positionKeys = /** @type {string[]} */ (item.positionKeys ?? [])
    const positionIds = positionKeys.map(key => requireMappedId(idMap, key))
    await client.run(`分配部门岗位 ${item.deptKey} (${positionIds.length} 项)`, async () => {
      await assignDeptPositions(client, deptId, positionIds)
      console.log(`  positionIds=${positionIds.length}`)
    })
  }

  // 5. 菜单与套餐由后端迁移脚本写入，这里读取菜单树，把基线中的菜单引用换成菜单 ID
  const baselineMenuRefs = [
    ...roleMenuRows.flatMap(item => (Array.isArray(item.menuRefs) ? item.menuRefs : [])),
    ...tenantScenarioRows.flatMap(scenario => (/** @type {BaselineRow[]} */ (scenario.roles ?? [])).flatMap(role => role.menuRefs ?? [])),
  ]
  const menuCatalog = await loadMenuCatalog(client, idMap, baselineMenuRefs)

  // 6. 角色
  for (const item of roleRows) {
    await client.run(`创建角色 ${item.name} (${item.code})`, async () => {
      const existingId = await findRoleIdByCode(client, String(item.code))
      if (existingId) {
        idMap[item._key] = existingId
        console.log(`  跳过创建，已存在 id=${existingId}`)
        return
      }
      const res = await client.request('post', '/sys/role', buildRoleCreateBody(item))
      const id = extractId(res)
      if (!id) {
        throw new Error(`创建角色 ${item._key} 未返回 id`)
      }
      idMap[item._key] = id
      console.log(`  id=${id}`)
    })
    if (client.dryRun) {
      idMap[item._key] = `dry-${item._key}`
    }
  }

  // 7. 用户（依赖部门岗位关联已建立）
  for (const item of userRows) {
    const account = String(item.account)
    await client.run(`处理用户 ${account}`, async () => {
      // 1. 按账号复用已有用户，没有时创建，并登记供关联文件使用的 ID
      let userId = await findUserIdByAccount(client, account)
      if (!userId) {
        const res = await client.request('post', '/sys/user', buildUserCreateBody(item))
        userId = extractId(res)
        if (!userId) {
          throw new Error(`创建用户 ${account} 未返回 id`)
        }
        console.log(`  已创建 id=${userId}`)
      }
      else {
        console.log(`  已存在 id=${userId}`)
      }
      idMap[item._key] = userId

      // 2. 写入组织、部门和岗位归属，使用此前已建立的部门岗位关联
      const contextBody = buildUserContextUpdateBody(item, idMap)
      if (contextBody.orgs.length > 0 || contextBody.depts.length > 0 || contextBody.positions.length > 0) {
        await updateUserContext(client, userId, contextBody)
        console.log(
          `  已配置上下文 org=${contextBody.orgs.length} dept=${contextBody.depts.length} position=${contextBody.positions.length}`,
        )
      }

      // 3. 归属写入后，再按基线逐项绑定角色
      const roleKeys = /** @type {string[]} */ (item.roleKeys ?? [])
      const existingRoleIds = roleKeys.length > 0 ? await findUserRoleIds(client, userId) : new Set()
      for (const roleKey of roleKeys) {
        const roleId = requireMappedId(idMap, roleKey)
        if (existingRoleIds.has(roleId)) {
          console.log(`  已拥有角色 ${roleKey}，跳过绑定`)
          continue
        }
        await client.request('put', `/sys/user/role/${roleId}/users`, {
          roleId,
          userIds: [userId],
          type: 'BIND',
        })
        console.log(`  已绑定角色 ${roleKey}`)
      }
    })
    if (client.dryRun) {
      idMap[item._key] = `dry-${item._key}`
    }
  }

  // 8. 角色菜单
  for (const item of roleMenuRows) {
    const roleId = requireMappedId(idMap, String(item.roleKey))
    /** @type {string[]} */
    let menuRefs = []
    if (item.menuRefs === 'ALL_MENUS_AND_BUTTONS') {
      menuRefs = menuCatalog.platformRefs
    }
    else if (Array.isArray(item.menuRefs)) {
      menuRefs = item.menuRefs
    }

    const menuIds = menuRefs.map(ref => requireMappedId(idMap, ref))
    await client.run(`分配角色菜单 ${item.roleKey} (${menuIds.length} 项)`, async () => {
      await assignRoleMenu(client, { roleId, menuIds })
      console.log(`  menuIds=${menuIds.length}`)
    })
  }

  for (const { _key, fileName, ...item } of fileTemplateRows) {
    await client.run(`创建单据模板 ${item.name} · ${item.locale ?? 'zh-CN'} · ${item.fileFormat ?? '导入'} (${_key})`, async () => {
      const query = new URLSearchParams({
        businessModule: String(item.businessModule),
        businessType: String(item.businessType),
        templateType: String(item.templateType),
      })
      const templates = await client.request('get', `/sys/file-template?${query}`)
      const targetLocale = item.locale ?? 'zh-CN'
      if (templates.some(template =>
        template.code === item.code
        && (template.locale ?? 'zh-CN') === targetLocale
        && (template.fileFormat ?? null) === (item.fileFormat ?? null))) {
        console.log('  跳过创建，模板格式已存在')
        return
      }

      let fileId
      let inspectedColumns
      if (typeof fileName === 'string') {
        const type = fileName.endsWith('.xlsx')
          ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
          : fileName.endsWith('.csv')
            ? 'text/csv'
            : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        const fileBlob = new Blob([loadFileTemplateAsset(item.businessModule, fileName)], { type })
        const form = new FormData()
        form.append('file', fileBlob, fileName)
        fileId = extractId(await client.request('post', '/sys/file-template/upload', form))
        if (!fileId) {
          throw new Error(`上传模板文件 ${fileName} 未返回 id`)
        }
        if (item.templateType === 'DATASET' && (!Array.isArray(item.columns) || item.columns.length === 0)) {
          const inspectForm = new FormData()
          inspectForm.append('file', fileBlob, fileName)
          inspectForm.append('businessModule', String(item.businessModule))
          inspectForm.append('businessType', String(item.businessType))
          const inspect = await client.request('post', '/sys/file-template/dataset/inspect', inspectForm)
          if (!inspect?.valid || !Array.isArray(inspect.columns) || inspect.columns.length === 0) {
            throw new Error(`识别数据模板 ${fileName} 失败`)
          }
          inspectedColumns = inspect.columns
        }
      }
      const payload = inspectedColumns ? { ...item, fileId, columns: inspectedColumns } : { ...item, fileId }
      await client.request('post', '/sys/file-template', payload)
    })
  }

  // 9. 租户：按 code 查找，已存在时复用，否则按套餐编码创建，再开通全部租户域目录与页面；
  //     开通时后端会自动展开下属按钮并补授给内置的 TENANT_ADMIN，所有者登录即可用
  for (const item of tenantRows) {
    await client.run(`创建租户 ${item.name} (${item.code})`, async () => {
      let tenantId = await findTenantIdByCode(client, String(item.code))
      if (tenantId) {
        console.log(`  跳过创建，已存在 id=${tenantId}`)
      }
      else {
        const body = {
          name: item.name,
          code: item.code,
          ownerUserId: requireMappedId(idMap, String(item.ownerKey)),
          ...(item.fullName ? { fullName: item.fullName } : {}),
          ...(item.description ? { description: item.description } : {}),
          planId: await findPlanIdByCode(client, String(item.planCode)),
          ...(item.expiredDate ? { expiredDate: item.expiredDate } : {}),
        }
        const res = await client.request('post', '/sys/tenant', body)
        tenantId = extractId(res)
        if (!tenantId) {
          throw new Error(`创建租户 ${item._key} 未返回 id`)
        }
        console.log(`  id=${tenantId}`)
      }
      idMap[item._key] = tenantId

      const menuIds = menuCatalog.tenantNavRefs.map(ref => requireMappedId(idMap, ref))
      const tenantVersion = (await client.request('post', '/sys/tenant-menu/page', { pageNo: 1, pageSize: 1, tenantId }))?.tenantVersion
      await client.request('post', '/sys/tenant-menu/activate', { tenantId, menuIds, version: tenantVersion })
      console.log(`  已开通租户域目录与页面 ${menuIds.length} 项（后端自动展开下属按钮并补授 TENANT_ADMIN）`)
    })
    if (client.dryRun) {
      idMap[item._key] = `dry-${item._key}`
    }
  }

  // 10. 租户工作区场景：使用各租户所有者登录，创建租户隔离的组织、岗位、角色，
  //     再把共享账号加入多个租户并配置不同归属与权限
  for (const scenario of tenantScenarioRows) {
    await replayTenantScenario({
      parts,
      platformClient: client,
      scenario,
      sharedIdMap: idMap,
      userRows,
    })
  }

  // 11. 插件先创建业务单据，审批等后续场景会引用单据 ID
  for (const part of parts)
    await part.afterTenants?.({ client, sharedIdMap: idMap, userRows })

  // 12. 公告与手动消息：平台数据用导入账号写入，租户数据由租户所有者登录后写入
  await replayAnnouncementsAndMessages({
    platformClient: client,
    sharedIdMap: idMap,
    userRows,
    tenantRows,
  })

  for (const part of parts)
    await part.afterBaseline?.({ parts, root: client.root, dryRun: client.dryRun, sharedIdMap: idMap, userRows })

  // 设置定义与筛选字段由后端启动同步，字典由迁移脚本写入，这里都不导入

  console.log('\n✓ RBAC 基线回灌完成')
  console.log(`  bootstrap 账号: ${bootstrapAccount}`)
  console.log(`  组织 ${orgRows.length} · 部门 ${deptRows.length} · 岗位 ${positionRows.length}`)
  console.log(`  单据模板格式 ${fileTemplateRows.length}`)
  console.log(`  角色 ${roleRows.length} · 用户 ${userRows.length}`)
  console.log(`  部门岗位 ${deptPositionRows.length} 组 · 租户 ${tenantRows.length} · 租户场景 ${tenantScenarioRows.length}`)
  console.log(`  公告 ${loadJson('announcements.json').length} · 手动消息 ${loadJson('messages.json').length}`)
}
