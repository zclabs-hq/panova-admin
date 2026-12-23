import type { FieldPermissionLevel, ROLE_CODE } from '@panova/framework/enums'
import type {
  FieldResourceFieldResult,
  FieldResourceResult,
  RoleFieldRuleEntryParams,
  SysRoleResult,
} from '@panova/framework/service/api'
import type { Ref } from 'vue'
import { FIELD_PERMISSION_LEVEL } from '@panova/framework/enums'
import { fetchFieldResources, fetchRoleFieldRules, fetchRoleFieldRuleSave } from '@panova/framework/service/api'
import { computed, ref, shallowRef } from 'vue'
import { useRoleRuleSync } from './useRoleRuleSync'

/** 两端入口传入的差异 */
export interface UseRoleFieldRulesOptions {
  /** 当前后台内置管理员的角色编码，选中该角色时字段权限只读展示 */
  builtinRoleCode: ROLE_CODE
}

/**
 * 组装字段规则草稿键
 * @param resourceCode 资源编码
 * @param fieldKey 受控字段键
 * @returns 唯一规则键
 */
function toFieldRuleKey(resourceCode: string, fieldKey: string) {
  return `${resourceCode}:${fieldKey}`
}

/**
 * 返回受控字段在未配置规则时的默认权限级别
 * @param field 受控字段元数据
 * @returns 默认权限级别
 */
function defaultLevelOf(field: FieldResourceFieldResult): FieldPermissionLevel {
  return field.editable
    ? FIELD_PERMISSION_LEVEL.EDITABLE
    : FIELD_PERMISSION_LEVEL.READ_ONLY
}

/**
 * 管理角色字段级权限的资源加载、草稿切换与整体覆盖保存
 * @param role 当前选中角色
 * @param options 入口传入的内置管理员角色编码
 */
export function useRoleFieldRules(
  role: Ref<SysRoleResult | null | undefined>,
  options: UseRoleFieldRulesOptions,
) {
  /** 选中当前后台的内置管理员时只读展示，不影响编辑其他角色 */
  const isBuiltinScope = computed(() => role.value?.code === options.builtinRoleCode)

  /** 后端注册的全部受控资源及字段清单 */
  const resources = shallowRef<FieldResourceResult[]>([])

  /** 当前角色的字段权限搜索词 */
  const keyword = ref('')

  /** 命中资源时展示整组，命中字段时只展示对应行，保存时仍使用完整清单 */
  const visibleResources = computed(() => {
    const search = keyword.value.trim().toLowerCase()

    if (!search)
      return resources.value

    return resources.value.map((resource) => {
      if (resource.label.toLowerCase().includes(search) || resource.resourceCode.toLowerCase().includes(search))
        return resource

      const fields = resource.fields.filter(field =>
        field.label.toLowerCase().includes(search) || field.fieldKey.toLowerCase().includes(search),
      )

      return { ...resource, fields }
    }).filter(resource => resource.fields.length > 0)
  })

  /** 当前角色全部字段的编辑草稿，仅记录已加载或修改后的权限级别 */
  const drafts = ref<Record<string, FieldPermissionLevel>>({})

  /** 最近一次已确认持久化的权限级别快照 */
  const savedDrafts = shallowRef<Record<string, FieldPermissionLevel>>({})

  /**
   * 读取指定字段当前草稿中的权限级别
   * @param resourceCode 资源编码
   * @param field 受控字段元数据
   * @returns 当前权限级别
   */
  function getFieldLevel(resourceCode: string, field: FieldResourceFieldResult): FieldPermissionLevel {
    return drafts.value[toFieldRuleKey(resourceCode, field.fieldKey)] ?? defaultLevelOf(field)
  }

  /**
   * 判断字段相对最近一次已保存快照是否有未保存改动
   * @param resourceCode 资源编码
   * @param field 受控字段元数据
   * @returns 存在未保存改动时返回 true
   */
  function isFieldDirty(resourceCode: string, field: FieldResourceFieldResult): boolean {
    if (isBuiltinScope.value)
      return false

    const key = toFieldRuleKey(resourceCode, field.fieldKey)

    const saved = savedDrafts.value[key] ?? defaultLevelOf(field)

    return getFieldLevel(resourceCode, field) !== saved
  }

  /** 受控资源清单与已配置规则的加载、保存流程，须在 reset 用到的草稿状态之后创建 */
  const { loading, saving, loadError, canEdit, load, save } = useRoleRuleSync(role, {
    fetch: roleId => Promise.all([
      fetchFieldResources(),
      fetchRoleFieldRules(roleId),
    ]),
    getVersion: ([, fieldRules]) => fieldRules.version,
    // 草稿与已保存内容分开存放，后续编辑不影响未保存改动的判断
    apply: ([fetchedResources, fieldRules]) => {
      const nextDrafts: Record<string, FieldPermissionLevel> = {}

      for (const rule of fieldRules.rules) {
        nextDrafts[toFieldRuleKey(rule.resourceCode, rule.fieldKey)] = rule.permissionLevel
      }

      resources.value = fetchedResources
      drafts.value = nextDrafts
      savedDrafts.value = { ...nextDrafts }
    },
    reset: () => {
      keyword.value = ''
      resources.value = []
      drafts.value = {}
      savedDrafts.value = {}
    },
    getDraft: () => drafts.value,
  })

  /**
   * 切换单个受控字段的权限级别
   * @param resourceCode 资源编码
   * @param fieldKey 受控字段键
   * @param level 目标权限级别
   */
  function handleLevelChange(resourceCode: string, fieldKey: string, level: FieldPermissionLevel) {
    if (!canEdit.value || isBuiltinScope.value)
      return

    drafts.value = {
      ...drafts.value,
      [toFieldRuleKey(resourceCode, fieldKey)]: level,
    }
  }

  /** 整体覆盖保存角色字段权限规则，仅提交非缺省级别的条目，并携带完整的动态受控字段版本快照 */
  async function handleSave() {
    // 1. 内置角色或加载与保存尚未就绪时禁止提交
    if (!canEdit.value || isBuiltinScope.value)
      return

    // 2. 从完整目录提取动态受控字段版本快照，避免被搜索关键词缩小
    const rules: RoleFieldRuleEntryParams[] = []

    const definitionVersions: Record<string, number> = {}

    for (const resource of resources.value) {
      for (const field of resource.fields) {
        if (field.custom && field.definitionId != null && field.definitionVersion != null) {
          definitionVersions[field.definitionId] = field.definitionVersion
        }

        const level = getFieldLevel(resource.resourceCode, field)

        if (level !== defaultLevelOf(field)) {
          rules.push({
            resourceCode: resource.resourceCode,
            fieldKey: field.fieldKey,
            permissionLevel: level,
          })
        }
      }
    }

    // 3. 固定本次提交草稿并在保存成功后刷新已保存快照和业务表格初始化缓存
    const submittedDrafts = drafts.value

    await save((roleId, version) => fetchRoleFieldRuleSave(roleId, { rules, version, definitionVersions }), () => {
      savedDrafts.value = { ...submittedDrafts }
    })
  }

  return {
    isBuiltinScope,
    resources,
    keyword,
    visibleResources,
    loading,
    saving,
    loadError,
    getFieldLevel,
    isFieldDirty,
    load,
    handleLevelChange,
    handleSave,
  }
}

export type UseRoleFieldRulesReturn = ReturnType<typeof useRoleFieldRules>
