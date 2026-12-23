<script setup lang="ts">
import type { SettingAddressRow } from '../shared'
import { Trash } from '@lucide/vue'
import { FormField } from '@panova/framework/components/form'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { createInstanceKeyMap } from '@panova/utils/object'
import { toNullableText } from '@panova/utils/value'
import { useI18n } from 'vue-i18n'

export type { SettingAddressRow }

// 地址加备注的名单逐行编辑，IP 黑名单和流程 HTTP 白名单共用；新增按钮和条数上限由面板负责
defineOptions({ name: 'SettingAddressRows' })

const props = defineProps<{
  /** 当前名单 */
  rows: SettingAddressRow[]
  /** 不能修改 */
  disabled: boolean
  /** 地址输入框的占位文案，同时作为读屏名称 */
  addressPlaceholder: string
  /** 备注输入框的占位文案，同时作为读屏名称 */
  remarkPlaceholder: string
  /** 名单为空时的提示 */
  emptyText: string
  /** 地址最大长度，与后端一致 */
  addressMaxlength: number
  /** 备注最大长度，与后端一致 */
  remarkMaxlength: number
  /** 输入时整理地址，如去掉空白或转为小写 */
  normalizeAddress: (value: string) => string
  /** 保存被后端校验拦下时某一行地址的错误 */
  addressErrors: (index: number) => Nullish<string>
}>()

const emit = defineEmits<{
  /** 修改后的整份名单 */
  'update:rows': [rows: SettingAddressRow[]]
}>()

const { t } = useI18n()

/** 为名单行保留稳定渲染键 */
const { keyOf: rowKey, carryKey: carryRowKey } = createInstanceKeyMap<SettingAddressRow>()

/**
 * 修改一行的部分字段，其余行保持不变
 * @param index 行位置
 * @param patch 要修改的字段
 */
function patchRow(index: number, patch: Partial<SettingAddressRow>) {
  emit('update:rows', props.rows.map((row, i) => (i === index
    ? carryRowKey(row, {
        ...row,
        ...patch,
      })
    : row)))
}

/**
 * 删除一行
 * @param index 行位置
 */
function removeRow(index: number) {
  emit('update:rows', props.rows.filter((_, i) => i !== index))
}
</script>

<template>
  <!-- 窄屏一行放不下地址和备注，地址独占一行，备注和删除排在下一行；各条之间加大间距以便区分 -->
  <div class="@container col gap-base py-tight sm:gap-tight">
    <span v-if="props.rows.length === 0" class="text-caption-muted">
      {{ props.emptyText }}
    </span>
    <div v-for="(row, index) in props.rows" :key="rowKey(row)" class="grid min-w-0 grid-cols-12 items-center gap-tight">
      <!-- 保存被校验拦下时，未填或格式不对的地址在输入框内提示 -->
      <FormField
        v-slot="{ control }"
        class="col-span-12 min-w-0 @lg:col-span-5"
        :errors="props.addressErrors(index)"
      >
        <TextInput
          v-bind="control"
          :model-value="row.address"
          :maxlength="props.addressMaxlength"
          :clearable="false"
          :disabled="props.disabled"
          :placeholder="props.addressPlaceholder"
          :aria-label="props.addressPlaceholder"
          @update:model-value="value => patchRow(index, { address: props.normalizeAddress(String(value)) })"
        />
      </FormField>
      <!-- 备注输入时保留空格，首尾空白由后端保存时去掉；清空时按没有备注保存 -->
      <TextInput
        :model-value="row.remark ?? ''"
        class="col-span-10 min-w-0 @lg:col-span-6"
        :maxlength="props.remarkMaxlength"
        :clearable="false"
        :disabled="props.disabled"
        :placeholder="props.remarkPlaceholder"
        :aria-label="props.remarkPlaceholder"
        @update:model-value="value => patchRow(index, { remark: toNullableText(value, { trim: false }) })"
      />
      <ActionIconButton
        class="col-span-2 justify-self-end @lg:col-span-1"
        :label="t('common.delete')"
        variant="destructive"
        :tight="false"
        :disabled="props.disabled"
        @click="removeRow(index)"
      >
        <Trash class="size-4" />
      </ActionIconButton>
    </div>
  </div>
</template>
