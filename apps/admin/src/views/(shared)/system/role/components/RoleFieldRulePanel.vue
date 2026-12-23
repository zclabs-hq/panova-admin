<script setup lang="ts">
import type { FieldPermissionLevel } from '@panova/framework/enums'
import type { FieldResourceFieldResult, SysRoleResult } from '@panova/framework/service/api'
import type { UseRoleFieldRulesReturn } from '../composables/useRoleFieldRules'
import { EmptyState, LoadingBar, LoadingState } from '@panova/framework/components/feedback'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, FIELD_PERMISSION_LEVEL } from '@panova/framework/enums'
import { useAuthStore } from '@panova/framework/stores/auth'
import { SegmentedButtonGroup } from '@panova/ui/components/ui-ext/segmented-button-group'
import { Button } from '@panova/ui/components/ui/button'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import RoleRuleToolbar from './RoleRuleToolbar.vue'

/** 当前角色决定字段权限规则的加载和保存目标 */
interface Props {
  /** 当前选中角色；为空时面板显示授权引导 */
  role?: SysRoleResult | null
  /** 字段权限规则的加载、草稿和保存，由角色页创建 */
  ctx: UseRoleFieldRulesReturn
}

// 按资源分组展示角色的字段级权限，支持切换可编辑、只读与隐藏级别并覆盖保存
defineOptions({ name: 'RoleFieldRulePanel' })

const props = defineProps<Props>()

const { t } = useI18n()

/** 操作入口按当前身份的权限码显示 */
const authStore = useAuthStore()

/** 字段权限级别字典，提供选项文案 */
const levelDict = useDict(DICT_TYPE.FIELD_PERMISSION_LEVEL)

/** 全部字段权限级别，按可编辑、只读、隐藏排序 */
const ALL_LEVELS: readonly FieldPermissionLevel[] = [
  FIELD_PERMISSION_LEVEL.EDITABLE,
  FIELD_PERMISSION_LEVEL.READ_ONLY,
  FIELD_PERMISSION_LEVEL.HIDDEN,
]

/** 可编辑字段允许选择的全部级别选项 */
const editableLevelOptions = computed(() =>
  ALL_LEVELS.map(value => ({
    value,
    label: levelDict.label(value),
  })),
)

/** 只读展示字段仅允许在只读与隐藏之间切换 */
const readOnlyLevelOptions = computed(() =>
  ALL_LEVELS
    .filter(value => value !== FIELD_PERMISSION_LEVEL.EDITABLE)
    .map(value => ({
      value,
      label: levelDict.label(value),
    })),
)

/** 页面传入的字段权限规则状态 */
const {
  isBuiltinScope,
  resources,
  visibleResources,
  loading,
  saving,
  loadError,
  getFieldLevel,
  isFieldDirty,
  load,
  handleLevelChange,
} = props.ctx

/** 当前身份具备保存权限且非内置管理员角色时允许修改 */
const canSave = computed(() => !isBuiltinScope.value && authStore.hasPerm('sys:role:field-rule:save'))

/** 刷新前检查所有字段，包括暂时被搜索隐藏的行 */
const dirty = computed(() => resources.value.some(resource =>
  resource.fields.some(field => isFieldDirty(resource.resourceCode, field)),
))

/**
 * 将单个资源下的受控字段拆分为固定字段与动态自定义字段两组
 *
 * @param fields 资源下全部可见受控字段
 * @returns 固定字段与自定义字段分组
 */
function splitFieldGroups(fields: readonly FieldResourceFieldResult[]) {
  const fixed = fields.filter(field => !field.custom)

  const custom = fields.filter(field => field.custom)

  return [
    {
      key: 'fixed',
      label: t('page.system.role.fieldRuleFixedGroup'),
      fields: fixed,
    },
    {
      key: 'custom',
      label: t('page.system.role.fieldRuleCustomGroup'),
      fields: custom,
    },
  ].filter(group => group.fields.length > 0)
}
</script>

<template>
  <section class="col min-h-0 min-w-0 flex-1 gap-tight">
    <RoleRuleToolbar
      v-if="props.role"
      :key="props.role.id"
      :ctx="props.ctx"
      :can-save="canSave"
      :dirty="dirty"
      :search-placeholder="t('page.system.role.fieldRuleSearch')"
    />

    <EmptyState v-if="!props.role" class="min-h-0 flex-1" :text="t('page.system.role.authorizationEmpty')" />
    <div v-else-if="loadError" class="col min-h-0 flex-1 items-center justify-center gap-base">
      <p class="text-description-muted">
        {{ t('page.system.role.fieldRuleLoadFailed') }}
      </p>
      <Button type="button" variant="outline" size="sm" @click="load">
        {{ t('common.retry') }}
      </Button>
    </div>
    <LoadingState v-else-if="loading && resources.length === 0" class="min-h-0 flex-1 p-base" />
    <EmptyState
      v-else-if="visibleResources.length === 0"
      class="min-h-0 flex-1"
      :text="resources.length === 0 ? t('page.system.role.fieldRuleEmpty') : t('common.noResults')"
    />
    <div v-else class="relative col min-h-0 flex-1 overflow-hidden">
      <LoadingBar v-if="loading" />
      <div class="col scroll-y-fill gap-tight" :inert="loading || saving">
        <div
          v-for="resource in visibleResources"
          :key="resource.resourceCode"
          class="rounded-lg surface-raised"
        >
          <div class="row-between gap-tight border-b px-base py-tight">
            <div class="row min-w-0 gap-tight">
              <span class="truncate text-title-compact">{{ resource.label }}</span>
              <span class="truncate font-mono text-caption-muted">{{ resource.resourceCode }}</span>
            </div>
            <span
              v-if="isBuiltinScope"
              class="shrink-0 whitespace-nowrap"
              :class="[BADGE_BASE_CLASS, TONE_CLASS.info]"
            >
              {{ t('page.system.role.fieldRuleBuiltinScope') }}
            </span>
          </div>

          <div class="divided-list">
            <template v-for="group in splitFieldGroups(resource.fields)" :key="group.key">
              <div
                v-if="resource.fields.some(field => field.custom)"
                class="bg-muted/40 px-base py-1.5 text-caption-muted"
              >
                {{ group.label }}
              </div>
              <div
                v-for="field in group.fields"
                :key="field.fieldKey"
                class="row-between flex-wrap gap-tight px-base py-tight"
              >
                <div class="col min-w-0 gap-0.5">
                  <div class="row min-w-0 gap-tight">
                    <span class="truncate text-sm font-medium">{{ field.label }}</span>
                    <span
                      v-if="isFieldDirty(resource.resourceCode, field)"
                      class="shrink-0 whitespace-nowrap"
                      :class="[BADGE_BASE_CLASS, TONE_CLASS.warning]"
                    >
                      {{ t('page.system.role.dataRuleStatus.unsaved') }}
                    </span>
                  </div>
                  <span class="truncate font-mono text-caption-muted">{{ field.fieldKey }}</span>
                </div>

                <span v-if="isBuiltinScope" class="text-description-muted">
                  {{ levelDict.label(getFieldLevel(resource.resourceCode, field)) }}
                </span>
                <SegmentedButtonGroup
                  v-else
                  :model-value="getFieldLevel(resource.resourceCode, field)"
                  :options="field.editable ? editableLevelOptions : readOnlyLevelOptions"
                  :disabled="!canSave || loading || saving"
                  @update:model-value="value => handleLevelChange(resource.resourceCode, field.fieldKey, value)"
                />
              </div>
            </template>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
