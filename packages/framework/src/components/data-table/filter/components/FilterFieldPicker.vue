<script setup lang="ts">
import { Plus } from '@lucide/vue'
import { PopoverCommand } from '@panova/ui/components/ui-ext/popover-command'
import { Button } from '@panova/ui/components/ui/button'
import {
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from '@panova/ui/components/ui/command'
import { useI18n } from 'vue-i18n'
import { injectTableFilterContext } from '../composables/useTableFilterContext'

// 基础筛选栏添加尚未展示的字段
defineOptions({ name: 'FilterFieldPicker' })

const { t } = useI18n()

/** 当前表格筛选上下文 */
const ctx = injectTableFilterContext()

/**
 * 将选中的字段加入基础筛选栏
 * @param fieldKey 要加入基础栏的字段键
 * @param close 选中后关闭字段选择弹层的回调
 */
function handleSelectField(fieldKey: string, close: () => void) {
  ctx.addVisibleField(fieldKey)
  close()
}
</script>

<template>
  <PopoverCommand
    :search-placeholder="t('advancedFilter.searchField')"
    content-class="w-80"
  >
    <template #trigger>
      <Button
        type="button"
        variant="outline"
        size="sm"
        class="h-control border-dashed text-muted-foreground"
        :disabled="ctx.addableFields.value.length === 0"
      >
        <Plus data-icon="inline-start" aria-hidden="true" />
        {{ t('advancedFilter.quickAdd') }}
      </Button>
    </template>

    <template #default="{ close }">
      <CommandEmpty>{{ t('advancedFilter.noMatchingFields') }}</CommandEmpty>
      <CommandGroup class="option-list p-0">
        <CommandItem
          v-for="field in ctx.addableFields.value"
          :key="field.fieldKey"
          :value="field.label"
          class="select-option-row"
          @select="handleSelectField(field.fieldKey, close)"
        >
          <span class="truncate">{{ field.label }}</span>
        </CommandItem>
      </CommandGroup>
    </template>
  </PopoverCommand>
</template>
