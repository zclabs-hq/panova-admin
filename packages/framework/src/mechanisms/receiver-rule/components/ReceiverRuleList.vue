<script setup lang="ts">
import type { UserContextOptionsResult } from '@panova/framework/service/api'
import type { ReceiverRuleCandidates, ReceiverRuleDraft, ReceiverRuleLookups } from '../shared/receiver-rule'
import { Plus } from '@lucide/vue'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, RECEIVER_RULE_TYPE } from '@panova/framework/enums'
import { Button } from '@panova/ui/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@panova/ui/components/ui/dropdown-menu'
import { flattenNamedTreeOptions, toNamedPathOptions } from '@panova/utils/tree'
import { computed, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { baseSourceOf, createReceiverRule, flattenDeptTreeWithOrg, toMemberOption } from '../shared/receiver-rule'
import ReceiverRuleRow from './ReceiverRuleRow.vue'

// 编辑接收人规则，配置包含、排除及各类接收人条件；候选和可用类型由调用方决定
defineOptions({ name: 'ReceiverRuleList' })

const props = withDefaults(defineProps<Props>(), {
  options: undefined,
  excludeTypes: undefined,
  types: undefined,
  rangeAllowed: true,
  errors: () => [],
  emptyText: undefined,
  typeLabels: () => ({}),
  typeDescriptions: () => ({}),
  invalidHint: undefined,
  readonly: false,
})

const emit = defineEmits<{
  /** 修改后的完整规则列表 */
  change: [rules: ReceiverRuleDraft[]]
}>()

interface Props {
  /** 当前规则 */
  rules: ReceiverRuleDraft[]
  /** 人员基准、范围参照、外部联系人、扩展接收人和外部渠道 */
  candidates: ReceiverRuleCandidates
  /** 工作区的角色、组织、部门、岗位和成员 */
  options?: UserContextOptionsResult
  /** 候选加载中 */
  loading: boolean
  /** 不提供的规则类型，例如没有外部地址权限时去掉固定外部地址 */
  excludeTypes?: RECEIVER_RULE_TYPE[]
  /** 只提供这些规则类型；未传时按候选提供可用的类型，不含公告专用的全体成员 */
  types?: RECEIVER_RULE_TYPE[]
  /** 是否允许角色和岗位限定范围，公告的发布范围不支持 */
  rangeAllowed?: boolean
  /** 规则参数的校验错误，文案已带规则序号 */
  errors?: string[]
  /** 没有规则时的提示，各业务说明各自的要求 */
  emptyText?: string
  /** 覆盖规则类型的名称，如审批中把业务相关人称为发起人本人 */
  typeLabels?: Partial<Record<RECEIVER_RULE_TYPE, string>>
  /** 覆盖添加菜单中规则类型的说明 */
  typeDescriptions?: Partial<Record<RECEIVER_RULE_TYPE, string>>
  /** 已失效引用的提示，参数为失效数量；未传时使用通用文案 */
  invalidHint?: (count: number) => string
  /** 只读：不显示添加和删除，控件全部禁用 */
  readonly?: boolean
}

const { t } = useI18n()

/** 接收规则类型字典 */
const ruleTypeDict = useDict(DICT_TYPE.RECEIVER_RULE_TYPE)

/** 规则行的下拉候选 */
const lookups = computed<ReceiverRuleLookups>(() => {
  // 同一岗位关联多个部门时会重复，按 ID 去重
  const positions = new Map((props.options?.positions ?? []).map(item => [item.id, item]))

  return {
    ...props.candidates,
    users: (props.options?.leaderCandidates ?? []).map(toMemberOption),
    roles: (props.options?.roles ?? []).map(item => ({
      label: item.name,
      value: item.id,
      hint: item.code,
      searchText: `${item.name} ${item.code}`,
    })),
    positions: [
      ...positions.values(),
    ].map(item => ({
      label: item.name,
      value: item.id,
      hint: item.code,
      searchText: `${item.name} ${item.code ?? ''}`,
    })),
    deptOptions: toNamedPathOptions(flattenDeptTreeWithOrg(props.options?.deptTree, props.options?.orgTree)),
    orgOptions: flattenNamedTreeOptions(props.options?.orgTree ?? []),
  }
})

/** 可以添加的规则类型，没有联系人、扩展接收人或外部渠道时不提供对应类型 */
const addableTypes = computed(() => Object.values(RECEIVER_RULE_TYPE).filter((type) => {
  if (props.excludeTypes?.includes(type))
    return false
  if (props.types)
    return props.types.includes(type)
  if (type === RECEIVER_RULE_TYPE.ALL)
    return false
  if (type === RECEIVER_RULE_TYPE.CONTACT)
    return props.candidates.contacts.length > 0 && props.candidates.externalChannels.length > 0
  if (type === RECEIVER_RULE_TYPE.EXTERNAL)
    return props.candidates.externalChannels.length > 0
  if (type === RECEIVER_RULE_TYPE.CUSTOM)
    return props.candidates.providers.length > 0
  return true
}))

/**
 * 规则类型的显示名称，调用方覆盖的优先
 *
 * @param type 规则类型
 * @returns 名称
 */
function typeLabel(type: RECEIVER_RULE_TYPE): string {
  return props.typeLabels[type] ?? ruleTypeDict.label(type)
}

/**
 * 添加菜单中规则类型的说明，调用方覆盖的优先
 *
 * @param type 规则类型
 * @returns 说明
 */
function typeDescription(type: RECEIVER_RULE_TYPE): string {
  return props.typeDescriptions[type] ?? ruleTypeDict.description(type)
}

/**
 * 已失效引用的提示
 *
 * @param rule 规则
 * @returns 提示文案
 */
function invalidHintOf(rule: ReceiverRuleDraft): string {
  const count = rule.invalidIds?.length ?? 0

  return props.invalidHint?.(count) ?? t('page.receiverRule.invalidHint', { count })
}

/** 下一个行 key */
let nextRowKey = 0

/** 每行的 key，只在前端渲染用，不写进规则；删除、添加行时随行移动，行内还没提交的地址草稿和错误跟着自己的行 */
const rowKeys = shallowRef<number[]>([])

/** 本组件发起删除、添加后预期的行 key，等调用方回传新规则时生效；调用方没采纳时丢弃 */
let pendingRowKeys: number[] | undefined

/**
 * 生成一批新的行 key
 *
 * @param count 行数
 * @returns 行 key
 */
function createRowKeys(count: number): number[] {
  return Array.from({ length: count }, () => nextRowKey++)
}

// 行数变化时对齐行 key：本组件的删除、添加沿用预期的 key，调用方整体替换规则时全部换新
watch(() => props.rules.length, (length) => {
  rowKeys.value = pendingRowKeys?.length === length
    ? pendingRowKeys
    : createRowKeys(length)
  pendingRowKeys = undefined
}, { immediate: true })

/**
 * 在末尾添加一条规则，基准默认取该类型的第一个候选
 *
 * @param type 规则类型
 */
function handleAdd(type: RECEIVER_RULE_TYPE) {
  pendingRowKeys = [...rowKeys.value, nextRowKey++]
  emit('change', [
    ...props.rules,
    createReceiverRule(type, lookups.value[baseSourceOf(type)][0]?.value),
  ])
}

/**
 * 删除某条规则，后面各行的 key 不变
 *
 * @param index 规则下标
 */
function handleRemove(index: number) {
  pendingRowKeys = rowKeys.value.filter((_, i) => i !== index)
  emit('change', props.rules.filter((_, i) => i !== index))
}

/**
 * 修改某条规则，参数变化后清掉失效提示
 *
 * @param index 规则下标
 * @param patch 要覆盖的字段
 */
function handleChange(index: number, patch: Partial<ReceiverRuleDraft>) {
  emit('change', props.rules.map((rule, i) => i === index
    ? {
        ...rule,
        ...patch,
        invalidIds: 'ids' in patch
          ? undefined
          : rule.invalidIds,
      }
    : rule))
}
</script>

<template>
  <div class="col gap-base">
    <p v-if="props.rules.length === 0" class="text-description-muted">
      {{ props.emptyText ?? t('page.receiverRule.empty') }}
    </p>
    <div v-else class="col rounded-md border px-base">
      <!-- 行内控件由传入的规则控制，用前端行 key 区分各行，删除中间一行时下一行不会接手它的草稿 -->
      <ReceiverRuleRow
        v-for="(rule, index) in props.rules"
        :key="rowKeys[index] ?? `row-${index}`"
        :rule="rule"
        :position="index + 1"
        :lookups="lookups"
        :type-label="typeLabel(rule.type)"
        :invalid-hint="invalidHintOf(rule)"
        :range-allowed="props.rangeAllowed"
        :readonly="props.readonly"
        @change="(patch) => handleChange(index, patch)"
        @remove="handleRemove(index)"
      />
    </div>

    <ul v-if="props.errors.length > 0" role="alert" class="col gap-1 text-xs text-destructive">
      <li v-for="error in props.errors" :key="error">
        {{ error }}
      </li>
    </ul>

    <div v-if="!props.readonly" class="row flex-wrap gap-tight">
      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <Button type="button" variant="ghost" size="sm" :disabled="props.loading">
            <Plus class="size-4" aria-hidden="true" />
            {{ t('page.receiverRule.add') }}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" class="w-72 max-w-viewport-shell">
          <DropdownMenuItem v-for="type in addableTypes" :key="type" class="py-tight" @select="handleAdd(type)">
            <div class="col gap-0.5">
              <span class="font-medium">{{ typeLabel(type) }}</span>
              <span class="text-caption-muted whitespace-normal">{{ typeDescription(type) }}</span>
            </div>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  </div>
</template>
