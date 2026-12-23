<script setup lang="ts">
import type { SelectOption, SelectOptionValue } from '@panova/ui/components/ui-ext/select'
import type { ExternalAddressDraft, ReceiverRuleDraft, ReceiverRuleLookups } from '../shared/receiver-rule'
import { Plus, Trash, TriangleExclamationPoint } from '@lucide/vue'
import { LabeledCheckbox } from '@panova/framework/components/form'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, MESSAGE_CHANNEL, RECEIVER_RANGE, RECEIVER_RULE_MODE, RECEIVER_RULE_TYPE } from '@panova/framework/enums'
import { isMessageAddress, normalizeMessageAddress } from '@panova/framework/lib/message-address'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { ClearTrigger } from '@panova/ui/components/ui-ext/clearable'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { Button } from '@panova/ui/components/ui/button'
import { isEnumValue, isPresent, toNullableNumber, toOptionalText } from '@panova/utils/value'
import { computed, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { BASE_FIELD_RULE_TYPES, baseSourceOf, CHILD_RULE_TYPES, ID_RULE_TYPES, LEVEL_RULE_TYPES, RULE_ADDRESS_MAX, RULE_BASE_LABEL_KEYS, RULE_LEVEL_MAX, withMissingOptions } from '../shared/receiver-rule'

// 一条接收人规则：包含或排除、规则类型和该类型需要的参数
defineOptions({ name: 'ReceiverRuleRow' })

const props = withDefaults(defineProps<Props>(), { rangeAllowed: true, readonly: false })

const emit = defineEmits<{
  /** 要覆盖的字段 */
  change: [patch: Partial<ReceiverRuleDraft>]
  /** 删除这条规则 */
  remove: []
}>()

interface Props {
  /** 规则 */
  rule: ReceiverRuleDraft
  /** 规则序号，从 1 开始，与后端提示中的序号一致 */
  position: number
  /** 下拉候选 */
  lookups: ReceiverRuleLookups
  /** 规则类型的显示名称 */
  typeLabel: string
  /** 已失效引用的提示文案 */
  invalidHint: string
  /** 是否允许角色和岗位限定范围 */
  rangeAllowed?: boolean
  /** 只读：控件禁用，不显示删除和添加地址 */
  readonly?: boolean
}

const { t } = useI18n()

/** 接收规则类型字典 */
const ruleTypeDict = useDict(DICT_TYPE.RECEIVER_RULE_TYPE)

/** 接收规则方式字典 */
const modeDict = useDict(DICT_TYPE.RECEIVER_RULE_MODE)

/** 接收范围字典 */
const rangeDict = useDict(DICT_TYPE.RECEIVER_RANGE)

/** 类型名称的元素 ID，供目标下拉关联可访问名称 */
const labelId = useId()

/** 新增外部地址的输入 */
const newAddress = ref('')

/** 新增地址未通过校验时的提示，修改输入后清除 */
const addressError = ref('')

/** 外部地址规则使用的渠道，未指定时默认使用邮件 */
const addressChannel = computed(() => props.rule.channel ?? MESSAGE_CHANNEL.EMAIL)

/** 已添加地址后锁定渠道：同一条规则的地址必须属于同一渠道，已保存的地址也按原渠道校验 */
const channelLocked = computed(() => (props.rule.addresses ?? []).length > 0)

/** 按 ID 选择时的对象名称，不按 ID 选择的类型退回规则类型名称 */
const targetLabel = computed(() => ID_RULE_TYPES.includes(props.rule.type)
  ? t(`page.receiverRule.target.${props.rule.type}`)
  : ruleTypeDict.label(props.rule.type))

/** 包含或排除下拉项，顺序跟随字典排序 */
const modeOptions = modeDict.options

/** 范围限定下拉项，顺序跟随字典排序；空值表示不限 */
const rangeOptions = rangeDict.options

/** 当前类型的 ID 候选，已失效的引用追加在后 */
const idOptions = computed<SelectOption<string>[]>(() => {
  const source: Partial<Record<RECEIVER_RULE_TYPE, SelectOption<string>[]>> = {
    [RECEIVER_RULE_TYPE.USER]: props.lookups.users,
    [RECEIVER_RULE_TYPE.ROLE]: props.lookups.roles,
    [RECEIVER_RULE_TYPE.POSITION]: props.lookups.positions,
    [RECEIVER_RULE_TYPE.DEPT]: props.lookups.deptOptions,
    [RECEIVER_RULE_TYPE.ORG]: props.lookups.orgOptions,
  }

  return withMissingOptions(source[props.rule.type] ?? [], props.rule.ids, id => t('page.receiverRule.invalidOption', { id }))
})

/** 基准编码的候选来源：人员基准、联系人或扩展接收人 */
const baseSource = computed(() => baseSourceOf(props.rule.type))

/** 基准编码的候选 */
const baseOptions = computed<SelectOption<string>[]>(() => props.lookups[baseSource.value])

/** 基准编码的字段名 */
const baseLabel = computed(() => t(`page.receiverRule.${RULE_BASE_LABEL_KEYS[baseSource.value]}`))

/** 是否选择对象 ID */
const needsIds = computed(() => ID_RULE_TYPES.includes(props.rule.type))

/** 是否选择基准编码；人员基准只有一个时已自动带上，不再显示下拉 */
const hasBaseField = computed(() => BASE_FIELD_RULE_TYPES.includes(props.rule.type)
  && !(baseSource.value === 'bases' && props.lookups.bases.length === 1))

/** 角色和岗位可以限定范围 */
const showRange = computed(() => props.rangeAllowed && (props.rule.type === RECEIVER_RULE_TYPE.ROLE || props.rule.type === RECEIVER_RULE_TYPE.POSITION))

/** 部门和组织可以包含下级 */
const showIncludeChild = computed(() => CHILD_RULE_TYPES.includes(props.rule.type))

/** 负责人和直属上级可以向上找多级 */
const levelable = computed(() => LEVEL_RULE_TYPES.includes(props.rule.type))

/**
 * 修改包含或排除，字典中有枚举之外的值时忽略
 *
 * @param mode 选中的字典值
 */
function handleMode(mode: Nullable<SelectOptionValue>) {
  if (isEnumValue(RECEIVER_RULE_MODE, mode)) {
    emit('change', { mode })
  }
}

/**
 * 修改范围限定，清空范围时同时清空参照
 *
 * @param range 范围限定
 */
function handleRange(range: Nullable<SelectOptionValue>) {
  emit('change', isEnumValue(RECEIVER_RANGE, range)
    ? {
        range,
        rangeBase: isPresent(props.rule.rangeBase)
          ? props.rule.rangeBase
          : props.lookups.rangeBases[0]?.value,
      }
    : { range: undefined, rangeBase: undefined })
}

/** 添加一个外部地址：空值忽略，格式、重复和数量不符时提示并保留输入 */
function handleAddAddress() {
  // 1. 规范化输入地址并校验格式、重复项及数量上限
  const addresses = props.rule.addresses ?? []

  const address = normalizeMessageAddress(addressChannel.value, newAddress.value)

  if (address.length === 0)
    return
  if (!isMessageAddress(addressChannel.value, address)) {
    addressError.value = addressChannel.value === MESSAGE_CHANNEL.SMS
      ? t('page.receiverRule.phoneInvalid')
      : t('page.receiverRule.emailInvalid')
    return
  }
  if (addresses.some(item => item.address === address)) {
    addressError.value = t('page.receiverRule.addressDuplicate')
    return
  }
  if (addresses.length >= RULE_ADDRESS_MAX) {
    addressError.value = t('page.receiverRule.addressLimit', { max: RULE_ADDRESS_MAX })
    return
  }

  // 2. 追加通过校验的地址并清空输入框
  emit('change', {
    addresses: [
      ...addresses,
      { address },
    ],
  })
  newAddress.value = ''
}

/**
 * 修改新增地址的输入，同时清除上一次的提示
 *
 * @param value 输入值
 */
function handleAddressInput(value: string | number) {
  newAddress.value = String(value)
  addressError.value = ''
}

/**
 * 删除一个外部地址
 *
 * @param index 地址下标
 */
function handleRemoveAddress(index: number) {
  emit('change', {
    addresses: (props.rule.addresses ?? []).filter((_, i) => i !== index),
  })
}

/**
 * 地址的展示文本，已保存的显示脱敏值
 *
 * @param item 地址
 * @returns 展示文本
 */
function addressText(item: ExternalAddressDraft): string {
  return item.mask ?? item.address ?? ''
}
</script>

<template>
  <div class="border-b py-tight last:border-b-0">
    <div class="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-tight">
      <div class="grid min-w-0 items-start gap-tight sm:grid-cols-[8rem_minmax(0,1fr)]">
        <div class="row h-control gap-tight text-title-compact">
          <span class="text-caption-muted font-normal">{{ props.position }}</span>
          <span :id="labelId">{{ props.typeLabel }}</span>
        </div>

        <div class="col min-w-0 gap-tight">
          <div class="row min-w-0 flex-wrap gap-tight">
            <span v-if="props.rule.type === RECEIVER_RULE_TYPE.ALL" class="row h-control text-description-muted">
              {{ ruleTypeDict.description(RECEIVER_RULE_TYPE.ALL) }}
            </span>
            <OptionSelect
              v-else
              class="w-24"
              :model-value="props.rule.mode"
              :options="modeOptions"
              search-mode="none"
              :disabled="props.readonly"
              :aria-label="t('page.receiverRule.modeLabel')"
              @update:model-value="handleMode"
            />

            <OptionSelect
              v-if="needsIds"
              class="w-72 max-w-full"
              multiple
              :model-value="props.rule.ids ?? []"
              :options="idOptions"
              clearable
              :disabled="props.readonly"
              :aria-labelledby="labelId"
              :placeholder="t('fields.selectPlaceholder', { label: targetLabel })"
              @update:model-value="(v) => emit('change', { ids: v.map(String) })"
            />

            <OptionSelect
              v-if="hasBaseField"
              class="w-44 max-w-full"
              :model-value="props.rule.base ?? ''"
              :options="baseOptions"
              :disabled="props.readonly"
              :aria-label="baseLabel"
              :placeholder="t('fields.selectPlaceholder', { label: baseLabel })"
              @update:model-value="(v) => emit('change', { base: toOptionalText(v) })"
            />

            <template v-if="showRange">
              <OptionSelect
                class="w-40"
                :model-value="props.rule.range ?? ''"
                :options="rangeOptions"
                search-mode="none"
                clearable
                :disabled="props.readonly"
                :aria-label="t('page.receiverRule.rangeLabel')"
                :placeholder="t('page.receiverRule.rangeNone')"
                @update:model-value="handleRange"
              />
              <div v-if="props.rule.range" class="row-inline gap-tight text-description-muted">
                {{ t('page.receiverRule.rangeBase') }}
                <OptionSelect
                  class="w-48"
                  :model-value="props.rule.rangeBase ?? ''"
                  :options="props.lookups.rangeBases"
                  :disabled="props.readonly"
                  :aria-label="t('page.receiverRule.rangeBase')"
                  @update:model-value="(v) => emit('change', { rangeBase: toOptionalText(v) })"
                />
              </div>
            </template>

            <LabeledCheckbox
              v-if="showIncludeChild"
              :label="t('page.receiverRule.includeChild')"
              :disabled="props.readonly"
              :model-value="props.rule.includeChild === true"
              @update:model-value="(v) => emit('change', { includeChild: v })"
            />

            <div v-if="levelable" class="row-inline gap-tight text-description-muted">
              {{ t('page.receiverRule.levelPrefix') }}
              <TextInput
                class="w-16"
                type="number"
                :clearable="false"
                :disabled="props.readonly"
                :min="1"
                :max="RULE_LEVEL_MAX"
                :aria-label="t('page.receiverRule.level')"
                :model-value="props.rule.level ?? ''"
                @update:model-value="(v) => emit('change', { level: toNullableNumber(v) ?? undefined })"
              />
              {{ t('page.receiverRule.levelSuffix', { max: RULE_LEVEL_MAX }) }}
            </div>

            <OptionSelect
              v-if="props.rule.type === RECEIVER_RULE_TYPE.CONTACT"
              class="w-48"
              multiple
              :model-value="props.rule.channels ?? []"
              :options="props.lookups.externalChannels"
              search-mode="none"
              clearable
              :disabled="props.readonly"
              :aria-label="t('page.receiverRule.channels')"
              :placeholder="t('fields.selectPlaceholder', { label: t('page.receiverRule.channels') })"
              @update:model-value="(v) => emit('change', { channels: v })"
            />

            <template v-if="props.rule.type === RECEIVER_RULE_TYPE.EXTERNAL">
              <OptionSelect
                class="w-28"
                :model-value="addressChannel"
                :options="props.lookups.externalChannels"
                search-mode="none"
                :disabled="channelLocked || props.readonly"
                :aria-label="t('page.receiverRule.channel')"
                @update:model-value="(v) => v && emit('change', { channel: v })"
              />
              <TextInput
                v-if="!props.readonly"
                :model-value="newAddress"
                class="w-64 max-w-full"
                :aria-invalid="addressError.length > 0"
                :placeholder="addressChannel === MESSAGE_CHANNEL.SMS ? t('page.receiverRule.phonePlaceholder') : t('page.receiverRule.emailPlaceholder')"
                :aria-label="t('page.receiverRule.address')"
                @update:model-value="handleAddressInput"
                @keydown.enter.prevent="handleAddAddress"
              />
              <Button v-if="!props.readonly" type="button" variant="outline" size="sm" @click="handleAddAddress">
                <Plus class="size-4" aria-hidden="true" />
                {{ t('page.receiverRule.addAddress') }}
              </Button>
            </template>
          </div>

          <p v-if="addressError" role="alert" class="text-xs text-destructive">
            {{ addressError }}
          </p>

          <div v-if="(props.rule.addresses ?? []).length > 0" class="row flex-wrap gap-tight">
            <span
              v-for="(item, index) in props.rule.addresses"
              :key="item.id ?? `new-${index}`"
              class="row-inline gap-1 rounded-md border px-tight py-0.5 font-mono text-xs"
            >
              {{ addressText(item) }}
              <ClearTrigger v-if="!props.readonly" inline class="size-4" @clear="handleRemoveAddress(index)" />
            </span>
          </div>

          <p v-if="(props.rule.invalidIds ?? []).length > 0" role="alert" class="flex items-start gap-1 text-xs text-destructive">
            <TriangleExclamationPoint class="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <span>{{ props.invalidHint }}</span>
          </p>
        </div>
      </div>

      <ActionIconButton
        v-if="!props.readonly"
        :label="t('common.delete')"
        :tight="false"
        variant="destructive"
        @click="emit('remove')"
      >
        <Trash class="size-4" aria-hidden="true" />
      </ActionIconButton>
    </div>
  </div>
</template>
