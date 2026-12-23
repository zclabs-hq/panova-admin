<script setup lang="ts">
import type { PreferenceSectionProps } from '../../composables/usePreferenceFieldGate'
import { MULTI_TAB_MODES } from '@panova/framework/constants/multi-tab'
import { SegmentedButtonGroup } from '@panova/ui/components/ui-ext/segmented-button-group'
import { Switch } from '@panova/ui/components/ui/switch'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { usePreferenceFieldGate } from '../../composables/usePreferenceFieldGate'
import PreferenceFieldRow from '../PreferenceFieldRow.vue'

// 顶栏偏好控件组包含全局搜索、多标签页及其子开关，个人中心与系统设置共用，修改通过 update 事件交给调用方
defineOptions({ name: 'TopbarSection' })

const props = defineProps<PreferenceSectionProps>()

const emit = defineEmits<{
  /** 仅包含本次修改的顶栏设置字段 */
  update: [patch: Partial<App.AppSettings>]
}>()

const { t } = useI18n()

/** 控件展示和只读标记遵循字段访问规则 */
const { visible, editable, readonly } = usePreferenceFieldGate(props)

/** 多标签页外观分段选项，遍历模式清单生成；新增模式在清单登记后此处自动带出 */
const multiTabModes = computed(() =>
  MULTI_TAB_MODES.map(mode => ({
    value: mode.value,
    label: t(mode.labelKey),
  })),
)
</script>

<template>
  <!-- 顶栏设置：开关行统一节奏；多标签页的联动子项缩进一档，父开关关掉子行收起 -->
  <section class="col">
    <!-- 全局搜索开关 -->
    <PreferenceFieldRow
      v-if="visible('searchVisible')"
      :label="t('preferences.globalSearch')"
      :readonly="readonly('searchVisible')"
    >
      <template #description>
        {{ t('preferences.globalSearchDesc') }}
        <kbd class="keycap-muted">⌘K</kbd>
      </template>
      <Switch
        :model-value="props.settings.searchVisible"
        :disabled="!editable('searchVisible')"
        @update:model-value="value => emit('update', { searchVisible: value })"
      />
    </PreferenceFieldRow>

    <!-- 多页签：开了才显示拖拽、中键关闭等子行 -->
    <PreferenceFieldRow
      v-if="visible('multiTabVisible')"
      :label="t('preferences.multiTab')"
      :description="t('preferences.multiTabDesc')"
      :readonly="readonly('multiTabVisible')"
    >
      <Switch
        :model-value="props.settings.multiTabVisible"
        :disabled="!editable('multiTabVisible')"
        @update:model-value="value => emit('update', { multiTabVisible: value })"
      />
    </PreferenceFieldRow>
    <template v-if="props.settings.multiTabVisible">
      <PreferenceFieldRow
        v-if="visible('multiTabDraggable')"
        child
        :label="t('preferences.multiTabDraggable')"
        :description="t('preferences.multiTabDraggableDesc')"
        :readonly="readonly('multiTabDraggable')"
      >
        <Switch
          :model-value="props.settings.multiTabDraggable"
          :disabled="!editable('multiTabDraggable')"
          @update:model-value="value => emit('update', { multiTabDraggable: value })"
        />
      </PreferenceFieldRow>
      <PreferenceFieldRow
        v-if="visible('multiTabMiddleClose')"
        child
        :label="t('preferences.multiTabMiddleClose')"
        :description="t('preferences.multiTabMiddleCloseDesc')"
        :readonly="readonly('multiTabMiddleClose')"
      >
        <Switch
          :model-value="props.settings.multiTabMiddleClose"
          :disabled="!editable('multiTabMiddleClose')"
          @update:model-value="value => emit('update', { multiTabMiddleClose: value })"
        />
      </PreferenceFieldRow>
      <PreferenceFieldRow
        v-if="visible('multiTabMode')"
        child
        :label="t('preferences.multiTabMode')"
        :description="t('preferences.multiTabModeDesc')"
        :readonly="readonly('multiTabMode')"
      >
        <SegmentedButtonGroup
          fill
          :options="multiTabModes"
          :model-value="props.settings.multiTabMode"
          :disabled="!editable('multiTabMode')"
          @update:model-value="mode => emit('update', { multiTabMode: mode })"
        />
      </PreferenceFieldRow>
      <PreferenceFieldRow
        v-if="visible('multiTabGrouped')"
        child
        :label="t('preferences.multiTabGrouped')"
        :description="t('preferences.multiTabGroupedDesc')"
        :readonly="readonly('multiTabGrouped')"
      >
        <Switch
          :model-value="props.settings.multiTabGrouped"
          :disabled="!editable('multiTabGrouped')"
          @update:model-value="value => emit('update', { multiTabGrouped: value })"
        />
      </PreferenceFieldRow>
      <PreferenceFieldRow
        v-if="visible('multiTabNumbered')"
        child
        :label="t('preferences.multiTabNumbered')"
        :description="t('preferences.multiTabNumberedDesc')"
        :readonly="readonly('multiTabNumbered')"
      >
        <Switch
          :model-value="props.settings.multiTabNumbered"
          :disabled="!editable('multiTabNumbered')"
          @update:model-value="value => emit('update', { multiTabNumbered: value })"
        />
      </PreferenceFieldRow>
    </template>
  </section>
</template>
