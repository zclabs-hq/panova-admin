import { extractId, loadJson } from '../../../scripts/rbac-replay/client.mjs'
import { fillTenantOrgIds, loginIntoTenant, requireMappedId } from '../../../scripts/rbac-replay/replay.mjs'

/** @typedef {import('../../../scripts/rbac-replay/replay.mjs').BaselineRow} BaselineRow */

export const only = 'sales-orders'
export const onlyHelp = '只补销售订单，需先导入租户场景'
export const orderRows = loadJson('sales-orders.json', import.meta.url)
export const fileTemplates = loadJson('file-templates.json', import.meta.url)
const SALES_BILL_TYPES = new Set(['STANDARD', 'SAMPLE', 'AFTER_SALE'])
const SALES_ORDER_CREATE_BUTTON = 'SalesOrder#sls:order:create'

/** 核对订单所属租户、组织和创建人权限 */
export function validate({ checkFile, keys, tenantScenarioRows }) {
  if (!Array.isArray(fileTemplates) || !fileTemplates.length || fileTemplates.some(row => row.businessModule !== 'sales'))
    throw new Error('file-templates.json 必须提供销售模块的模板')
  const scenarios = new Map(tenantScenarioRows.map(scenario => [scenario.tenantKey, scenario]))
  checkFile('sales-orders.json', orderRows, (row) => {
    const label = `sales-orders.json/${row._key}`
    for (const ref of ['tenantKey', 'creatorKey', 'orgKey', 'deptKey']) {
      if (!keys.has(row[ref]))
        throw new Error(`${label} ${ref} 未定义: ${row[ref]}`)
    }
    if (!SALES_BILL_TYPES.has(row.billType))
      throw new Error(`${label} billType 只允许 STANDARD/SAMPLE/AFTER_SALE`)
    if (row.amount == null)
      throw new Error(`${label} 缺少 amount`)

    const tenant = scenarios.get(row.tenantKey)
    if (!tenant?.depts.some(dept => dept._key === row.deptKey && dept.orgKey === row.orgKey))
      throw new Error(`${label} 组织和部门必须属于订单所在租户`)
    if (tenant.operatorKey === row.creatorKey)
      return
    const member = tenant.members.find(item => item.userKey === row.creatorKey)
    if (!member)
      throw new Error(`${label} 创建人必须是该租户场景成员`)
    if (!tenant.roles?.some(role => member.roleKeys?.includes(role._key) && role.menuRefs.includes(SALES_ORDER_CREATE_BUTTON)))
      throw new Error(`${label} 创建人缺少销售订单新增权限`)
  })
  console.log(`  销售订单 ${orderRows.length} 张`)
}

/**
 * 用创建人登录再建单，保证 created_by 是本人；禁止 SQL 插行
 *
 * @param {{
 *   client: ReturnType<typeof import('../../../scripts/rbac-replay/client.mjs').createClient>,
 *   sharedIdMap: Record<string, string>,
 *   userRows: BaselineRow[],
 * }} options
 */
export async function afterTenants({ client: platformClient, sharedIdMap, userRows }) {
  // 1. 读取订单和创建人资料，按创建人的登录身份写入订单
  const usersByKey = new Map(userRows.map(row => [row._key, row]))

  for (const item of orderRows) {
    const creator = usersByKey.get(String(item.creatorKey))
    if (!creator) {
      throw new Error(`销售订单 ${item._key} 缺少创建人: ${item.creatorKey}`)
    }
    const tenantId = requireMappedId(sharedIdMap, String(item.tenantKey))
    const client = platformClient.fork()

    // 2. 进入订单所属租户；单号由后端编码规则生成，按备注中的订单 _key 查重，已存在时保留原记录
    await loginIntoTenant(client, creator, tenantId)
    const order = {
      orgId: requireMappedId(sharedIdMap, String(item.orgKey)),
      deptId: requireMappedId(sharedIdMap, String(item.deptKey)),
      billType: item.billType,
      amount: item.amount,
      remark: salesOrderRemark(String(item._key)),
    }
    await client.run(`销售订单 ${item._key}（${creator.account}）`, async () => {
      const existingId = (await findDemoOrder(client, item._key, order))?.id
      if (existingId) {
        console.log(`  跳过创建，已存在 id=${existingId}`)
        sharedIdMap[item._key] = existingId
        return
      }

      // 3. 使用已建立的组织和部门 ID 创建订单，并登记返回的订单 ID
      const res = await client.request('post', '/sls/order', order)
      const id = extractId(res)
      if (!id) {
        throw new Error(`创建销售订单 ${item._key} 未返回 id`)
      }
      sharedIdMap[item._key] = id
      console.log(`  id=${id}`)
    })
    if (client.dryRun) {
      sharedIdMap[item._key] = `dry-${item._key}`
    }
  }

  console.log(`  ✓ 销售订单 ${orderRows.length} 张`)
}

/**
 * 租户场景已在库里时，只补销售订单；用租户负责人查出组织和部门 id，不再重建菜单
 *
 * @param {{ client: ReturnType<typeof import('../../../scripts/rbac-replay/client.mjs').createClient> }} ctx 用于读取基线引用数据的接口客户端
 */
export async function replayOnly({ client }) {
  // 1. 读取订单涉及的租户和人员
  const userRows = /** @type {BaselineRow[]} */ (loadJson('users.json'))
  /** @type {Record<string, string>} */
  const idMap = {}

  // 2. 用各租户负责人查询已有组织和部门，缺少基础数据时停止导入
  if (client.dryRun) {
    for (const { tenantKey, orgKey, deptKey } of orderRows) {
      for (const key of [tenantKey, orgKey, deptKey])
        idMap[key] = `dry-${key}`
    }
  }
  else {
    await fillTenantOrgIds({
      client,
      tenantKeys: [...new Set(orderRows.map(row => row.tenantKey))],
      idMap,
      usersByKey: new Map(userRows.map(row => [row._key, row])),
      purpose: '订单',
    })
  }

  // 3. 基础 ID 齐全后，复用按创建人身份导入订单的流程
  await afterTenants({
    client,
    sharedIdMap: idMap,
    userRows,
  })
}

/**
 * 生成演示订单备注，写入订单 _key 作为重复导入时的查重依据
 *
 * @param {string} key 订单 _key
 */
function salesOrderRemark(key) {
  return `演示订单 ${key}`
}

/** 创建人按演示订单备注查重，工作流补录也使用这个入口 */
export async function findDemoOrder(client, orderKey, { orgId, deptId, billType } = {}) {
  if (client.dryRun)
    return { id: `dry-${orderKey}`, status: 'DRAFT' }

  const remark = salesOrderRemark(orderKey)
  const page = await client.request('post', '/sls/order/page', { pageNo: 1, pageSize: 100, orgId, deptId, billType })
  return (page?.data ?? []).find(row => row.remark === remark)
}
