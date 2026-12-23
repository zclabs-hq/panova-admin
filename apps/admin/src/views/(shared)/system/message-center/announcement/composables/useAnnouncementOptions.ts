import type { AnnouncementScopeParams } from '@panova/framework/service/api'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, RECEIVER_RULE_TYPE } from '@panova/framework/enums'
import { flattenDeptTreeWithOrg } from '@panova/framework/mechanisms/receiver-rule'
import { fetchAnnouncementOptions } from '@panova/framework/service/api'
import { joinDisplayParts } from '@panova/utils/display'
import { getKeys } from '@panova/utils/object'
import { flattenNamedTreePaths, toNamedPathOptions } from '@panova/utils/tree'
import { isOneOf } from '@panova/utils/value'
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { usableSceneChannels } from '../../scene'

/** 候选读取配置 */
export interface AnnouncementOptionsQuery {
  /** 何时读取，例如抽屉打开时 */
  enabled: () => boolean
  /** 能否投放到租户；两端的候选分开缓存 */
  targetTenants: boolean
}

/**
 * 公告编辑的候选：发布场景的可用渠道、发布范围的对象、发布部门和平台可投放的租户
 *
 * @param options 读取时机和投放能力
 * @returns 各项候选及加载状态
 */
export function useAnnouncementOptions(options: AnnouncementOptionsQuery) {
  const { t } = useI18n()

  /** 接收规则类型字典 */
  const ruleTypeDict = useDict(DICT_TYPE.RECEIVER_RULE_TYPE)

  /** 接收规则方式字典 */
  const ruleModeDict = useDict(DICT_TYPE.RECEIVER_RULE_MODE)

  /** 查询缓存键前缀，切换登录身份后失效 */
  const scope = computed(() => ['announcement-options'])

  /** 是否需要读取 */
  const active = computed(() => options.enabled())

  /** 发布场景、发布范围的对象和可投放的租户一次读取；不能投放时接口返回的租户为空列表 */
  const optionsQuery = useQuery({
    queryKey: computed(() => [...scope.value, options.targetTenants]),
    queryFn: ({ signal }) => fetchAnnouncementOptions({ signal }),
    enabled: active,
    staleTime: 0,
  })

  /** 发布范围可选的对象 */
  const receivers = computed(() => optionsQuery.data.value?.receivers)

  /** 发布场景 */
  const publishScene = computed(() => optionsQuery.data.value?.publishScene ?? null)

  /** 展开后的部门，名称用于保存发布部门 */
  const depts = computed(() => flattenDeptTreeWithOrg(receivers.value?.deptTree, receivers.value?.orgTree))

  /** 发布部门候选，显示组织和部门路径 */
  const deptOptions = computed(() => toNamedPathOptions(depts.value))

  /**
   * 按 ID 查发布部门的名称，保存时随公告提交
   *
   * @param id 部门 ID
   * @returns 名称，找不到时为 undefined
   */
  function deptName(id: string) {
    return depts.value.find(item => item.id === id)?.name
  }

  /** 平台可投放的租户候选 */
  const tenantOptions = computed(() => (optionsQuery.data.value?.tenants ?? []).map(item => ({ label: item.name, value: item.id })))

  /** 发布范围的名称，详情缺少候选时保留 ID */
  const scopeObjects = computed(() => ({
    USER: receivers.value?.leaderCandidates ?? [],
    ROLE: receivers.value?.roles ?? [],
    POSITION: receivers.value?.positions ?? [],
    DEPT: depts.value,
    ORG: flattenNamedTreePaths(receivers.value?.orgTree ?? []),
  }))

  /**
   * 已发布公告的只读范围摘要，保留包含、排除和下级范围
   * @param rule 发布范围规则
   * @returns 规则及对象名称
   */
  function scopeLabel(rule: AnnouncementScopeParams): string {
    if (rule.type === RECEIVER_RULE_TYPE.ALL) {
      return ruleTypeDict.label(RECEIVER_RULE_TYPE.ALL)
    }

    const objects = scopeObjects.value

    const candidates = isOneOf(getKeys(objects), rule.type)
      ? objects[rule.type]
      : []

    const names = (rule.ids ?? []).map(id => candidates.find(item => item.id === id)?.name ?? id)

    const ruleTitle = joinDisplayParts([
      ruleModeDict.label(rule.mode),
      ruleTypeDict.label(rule.type),
    ])

    return t('page.system.messageScene.rule.scopeSummary', {
      rule: ruleTitle,
      names: names.join(t('common.listSeparator')),
      suffix: rule.includeChild
        ? t('page.system.messageScene.rule.includeChildSuffix', {
            text: t('page.system.messageScene.rule.includeChild'),
          })
        : '',
    })
  }

  return {
    publishScene,
    publishChannels: computed(() => usableSceneChannels(publishScene.value)),
    loading: computed(() => optionsQuery.isFetching.value),
    receiverOptions: receivers,
    deptOptions,
    deptName,
    tenantOptions,
    scopeLabel,
  }
}
