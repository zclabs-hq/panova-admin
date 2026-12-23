<script setup lang="ts">
import type { SettingScope } from '@panova/framework/enums'
import { BuildingComplex, Globe } from '@lucide/vue'
import { SETTING_SCOPE } from '@panova/framework/enums'
import { Tabs, TabsList, TabsTrigger } from '@panova/ui/components/ui/tabs'
import { useI18n } from 'vue-i18n'

// 平台控制台配置层切换：全局默认 / 某租户
defineOptions({ name: 'SettingScopeBar' })

const props = defineProps<Props>()

const emit = defineEmits<{
  /** 用户选择的新配置层 */
  select: [contextType: SettingScope]
}>()

/** 平台配置层切换参数 */
interface Props {
  /** 当前正在维护平台默认值还是租户配置 */
  contextType: SettingScope
  /** 加载或保存进行中禁止切层，避免结果刷新到另一层取值 */
  disabled?: boolean
}

const { t } = useI18n()

/**
 * 只接受平台默认值和租户配置两个已知层级
 * @param value 标签组件返回的目标配置层
 */
function handleContextTypeChange(value: string | number) {
  if (value === SETTING_SCOPE.PLATFORM || value === SETTING_SCOPE.TENANT)
    emit('select', value)
}
</script>

<template>
  <Tabs :model-value="props.contextType" @update:model-value="handleContextTypeChange">
    <TabsList class="tabs-list-compact" :aria-label="t('page.system.setting.center.scopeLabel')">
      <!-- 窄屏只留图标，把一行让给搜索框；文字仍留给读屏软件 -->
      <TabsTrigger
        :value="SETTING_SCOPE.PLATFORM"
        class="tabs-trigger-compact"
        :title="t('page.system.setting.center.scopeGlobal')"
        :disabled="props.disabled"
      >
        <Globe class="size-3.5" aria-hidden="true" />
        <span class="max-sm:sr-only">{{ t('page.system.setting.center.scopeGlobal') }}</span>
      </TabsTrigger>
      <TabsTrigger
        :value="SETTING_SCOPE.TENANT"
        class="tabs-trigger-compact"
        :title="t('page.system.setting.center.scopeTenant')"
        :disabled="props.disabled"
      >
        <BuildingComplex class="size-3.5" aria-hidden="true" />
        <span class="max-sm:sr-only">{{ t('page.system.setting.center.scopeTenant') }}</span>
      </TabsTrigger>
    </TabsList>
  </Tabs>
</template>
