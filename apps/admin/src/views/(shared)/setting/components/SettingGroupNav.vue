<script setup lang="ts" generic="TKey extends string">
import type { SectionPickerGroup } from '@panova/framework/components/page'
import type { SettingNavigationCategory } from '../composables/useSettingCenter'
import { SectionPicker } from '@panova/framework/components/page'
import { PlainButton } from '@panova/ui/components/ui-ext/plain-button'
import { cn } from '@panova/ui/lib/cn'
import { computed } from 'vue'

// 系统设置导航：宽屏按分类竖排设置组，窄于 lg 时收成一个选择按钮
defineOptions({ name: 'SettingGroupNav' })

const props = defineProps<Props>()

const emit = defineEmits<{
  /** 用户选择的设置组编码 */
  select: [settingKey: TKey]
}>()

/** 设置分组导航参数 */
interface Props {
  /** 按分类组织的导航项 */
  categories: SettingNavigationCategory<TKey>[]
  /** 当前激活的设置组编码 */
  active: TKey
}

/** 当前设置组及其分类的名称，显示在窄屏的选择按钮上 */
const activeLabels = computed(() => {
  for (const category of props.categories) {
    const item = category.items.find(entry => entry.key === props.active)

    if (item) {
      return { category: category.label, item: item.label }
    }
  }
  return null
})

/** 窄屏浮层的分组，每个分类一组 */
const pickerGroups = computed<SectionPickerGroup<TKey>[]>(() => props.categories.map(category => ({
  key: category.category,
  title: category.label,
  options: category.items.map(item => ({
    key: item.key,
    label: item.label,
    value: item.key,
    current: item.key === props.active,
  })),
})))
</script>

<template>
  <div>
    <SectionPicker
      class="lg:hidden"
      :groups="pickerGroups"
      :parent="activeLabels?.category"
      :current="activeLabels?.item ?? ''"
      @select="(settingKey) => emit('select', settingKey)"
    />

    <!-- 宽屏：左栏竖排，始终展开 -->
    <nav class="col gap-base max-lg:hidden">
      <div v-for="category in props.categories" :key="category.category" class="option-list">
        <p class="px-tight py-0.5 text-caption-muted">
          {{ category.label }}
        </p>
        <PlainButton
          v-for="item in category.items"
          :key="item.key"
          :class="cn(
            'option-row h-control text-left',
            item.key === props.active
              ? 'option-row-selected'
              : 'text-muted-foreground hover:bg-accent hover:text-foreground',
          )"
          :aria-current="item.key === props.active ? 'page' : undefined"
          @click="emit('select', item.key)"
        >
          <span class="truncate">{{ item.label }}</span>
        </PlainButton>
      </div>
    </nav>
  </div>
</template>
