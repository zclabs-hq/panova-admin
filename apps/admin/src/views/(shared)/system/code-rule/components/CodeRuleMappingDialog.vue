<script setup lang="ts">
import { Plus, Trash } from '@lucide/vue'
import { FormDialog, FormField, FormGrid } from '@panova/framework/components/form'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { Button } from '@panova/ui/components/ui/button'
import { createInstanceKeyMap } from '@panova/utils/object'
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

// 映射值段的对照表弹窗，弹窗内按行编辑，确认后写回键值对象
defineOptions({ name: 'CodeRuleMappingDialog' })

const props = defineProps<Props>()

const emit = defineEmits<{
  /** 弹窗目标开关状态 */
  'update:open': [value: boolean]
  /** 确认后的对照表，空键的行已去掉 */
  'confirm': [mapping: Record<string, string>]
}>()

interface Props {
  /** 弹窗是否打开 */
  open: boolean
  /** 当前段的对照表 */
  mapping?: Record<string, string>
}

/** 对照表的一行，编辑时允许键重复或为空，确认时再合并 */
interface MappingRow {
  /** 变量取值 */
  key: string
  /** 输出文本 */
  value: string
}

const { t } = useI18n()

/** 弹窗内编辑中的行 */
const rows = ref<MappingRow[]>([])

/** 为对照表行保留稳定渲染键 */
const { keyOf: rowKey } = createInstanceKeyMap<MappingRow>()

// 每次打开时按当前对照表重建行
watch(() => props.open, (open) => {
  if (open) {
    rows.value = Object.entries(props.mapping ?? {}).map(([key, value]) => ({ key, value }))
  }
})

/** 把编辑中的行合并成键值对象并回传 */
function handleConfirm() {
  emit('confirm', Object.fromEntries(rows.value.filter(row => row.key.length > 0).map(row => [row.key, row.value])))
  emit('update:open', false)
}
</script>

<template>
  <FormDialog
    :open="props.open"
    :title="t('page.system.codeRule.mapping.title')"
    :description="t('page.system.codeRule.mapping.description')"
    width="lg"
    @update:open="(v) => emit('update:open', v)"
  >
    <div class="col gap-base">
      <div v-for="(row, index) in rows" :key="rowKey(row)" class="flex items-end gap-tight">
        <FormGrid class="min-w-0 flex-1">
          <FormField v-slot="{ control }" :label="t('page.system.codeRule.mapping.key')">
            <TextInput v-bind="control" :model-value="row.key" @update:model-value="(v) => row.key = String(v)" />
          </FormField>
          <FormField v-slot="{ control }" :label="t('page.system.codeRule.mapping.value')">
            <TextInput v-bind="control" :model-value="row.value" @update:model-value="(v) => row.value = String(v)" />
          </FormField>
        </FormGrid>
        <ActionIconButton
          :label="t('common.delete')"
          :tight="false"
          variant="destructive"
          @click="rows.splice(index, 1)"
        >
          <Trash class="size-4" aria-hidden="true" />
        </ActionIconButton>
      </div>
      <div>
        <Button type="button" variant="ghost" size="sm" @click="rows.push({ key: '', value: '' })">
          <Plus class="size-4" aria-hidden="true" />
          {{ t('page.system.codeRule.mapping.add') }}
        </Button>
      </div>
    </div>

    <template #footer>
      <Button type="button" variant="ghost" size="sm" @click="emit('update:open', false)">
        {{ t('common.cancel') }}
      </Button>
      <Button type="button" size="sm" @click="handleConfirm">
        {{ t('common.confirm') }}
      </Button>
    </template>
  </FormDialog>
</template>
