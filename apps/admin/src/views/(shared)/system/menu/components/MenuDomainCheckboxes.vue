<script setup lang="ts">
import type { MenuDomainOption } from '../composables/useMenuDomainEdit'
import { Checkbox } from '@panova/ui/components/ui/checkbox'
import { Label } from '@panova/ui/components/ui/label'
import { cn } from '@panova/ui/lib/cn'
import { BADGE_BASE_CLASS } from '@panova/ui/lib/tone'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { toggleMenuDomain } from '../composables/useMenuDomainEdit'
import { normalizeMenuDomains } from '../shared/menu-domain'

// 菜单和按钮表单共用的可用范围勾选组，每个范围是一张可点击的勾选卡片
defineOptions({ name: 'MenuDomainCheckboxes' })

const props = defineProps<{
  /** 可勾选的范围，由调用方按场景过滤 */
  options: MenuDomainOption[]
  /** FormField 插槽提供的控件属性；第一个勾选框沿用其 id，点击字段标题时聚焦到它 */
  control: { id: string } & Record<string, unknown>
}>()

/** 已勾选的范围值；修改时保留无法识别的值，避免误删以后新增的范围 */
const model = defineModel<number[]>({ required: true })

const { t } = useI18n()

/** 本地化后的范围选项 */
const localizedOptions = computed(() => props.options.map(option => ({
  ...option,
  label: t(option.labelKey),
})))

/** 当前已勾选的范围，兼容接口返回的重复值 */
const selected = computed(() => normalizeMenuDomains(model.value))

/**
 * 计算勾选框 id，第一个沿用字段 id，其余追加范围值
 *
 * @param index 选项序号
 * @param value 范围值
 * @returns 勾选框 id
 */
function optionId(index: number, value: number) {
  return index === 0
    ? props.control.id
    : `${props.control.id}-${value}`
}
</script>

<template>
  <div class="row flex-wrap gap-tight" role="group" :aria-label="t('page.system.menu.domains')">
    <Label
      v-for="(option, index) in localizedOptions"
      :key="option.value"
      :for="optionId(index, option.value)"
      :class="cn(
        'h-control shrink-0 cursor-pointer gap-tight rounded-md border bg-background px-tight leading-normal font-normal whitespace-nowrap transition-colors',
        selected.includes(option.value) && 'border-primary/50 bg-primary/5',
      )"
    >
      <Checkbox
        v-bind="props.control"
        :id="optionId(index, option.value)"
        :aria-label="option.label"
        :model-value="selected.includes(option.value)"
        @update:model-value="(checked: boolean | 'indeterminate') => model = toggleMenuDomain(model, option.value, checked === true)"
      />
      <span :class="cn(BADGE_BASE_CLASS, option.badgeClass, 'font-semibold')">
        {{ option.label }}
      </span>
    </Label>
  </div>
</template>
