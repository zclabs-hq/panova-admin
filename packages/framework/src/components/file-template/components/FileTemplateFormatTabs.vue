<script setup lang="ts">
import type { FileFormat } from '@panova/framework/enums'
import { FILE_FORMAT } from '@panova/framework/enums'
import { Tabs, TabsList, TabsTrigger } from '@panova/ui/components/ui/tabs'
import { isEnumValue } from '@panova/utils/value'
import { useI18n } from 'vue-i18n'

// 导出格式页签：个数等于所选模板已维护的格式数，宽度随内容
defineOptions({ name: 'FileTemplateFormatTabs' })

const props = defineProps<{
  /** 所选模板已维护的格式 */
  formats: readonly FileFormat[]
  /** 读屏使用的页签组名称 */
  label: string
}>()

/** 选中的格式 */
const format = defineModel<FileFormat | ''>({ required: true })

const { t } = useI18n()

/**
 * 页签切换时只接受导出格式
 *
 * @param value 页签的值
 */
function handleChange(value: unknown) {
  if (isEnumValue(FILE_FORMAT, value))
    format.value = value
}
</script>

<template>
  <Tabs :model-value="format" @update:model-value="handleChange">
    <TabsList class="tabs-list-compact w-fit" :aria-label="props.label">
      <TabsTrigger v-for="item in props.formats" :key="item" :value="item" class="tabs-trigger-compact">
        {{ t(`file.template.format.${item}`) }}
      </TabsTrigger>
    </TabsList>
  </Tabs>
</template>
