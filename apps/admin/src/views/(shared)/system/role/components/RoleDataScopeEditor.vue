<script setup lang="ts">
import type { AdvancedFilterEditorContext } from '@panova/framework/components/data-table'
import type { DataScopeType } from '@panova/framework/enums'
import type { FilterGroup } from '@panova/framework/service/api'
import type { DataScopeDraft } from '../shared/data-scope-draft'
import { BuildingComplex, Check, ChevronDown, ListFilter, Network, Users } from '@lucide/vue'
import { AdvancedFilterPanel, serializeDraft, toRequestFilter } from '@panova/framework/components/data-table'
import { FormSheet } from '@panova/framework/components/form'
import { useTableFilterDraft } from '@panova/framework/composables/table-filter/useTableFilterDraft'
import { useTableFilterOptions } from '@panova/framework/composables/table-filter/useTableFilterOptions'
import { useDict } from '@panova/framework/composables/useDict'
import { DATA_SCOPE_TYPE, dataScopeAllowsFilter, dataScopeRequiresIds, DICT_TYPE } from '@panova/framework/enums'
import { PopoverCommand } from '@panova/ui/components/ui-ext/popover-command'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { Button } from '@panova/ui/components/ui/button'
import { CommandEmpty, CommandGroup, CommandItem } from '@panova/ui/components/ui/command'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoleDataScopeOptions } from '../composables/useRoleDataScopeOptions'

/** 单个资源动作的范围编辑输入 */
interface Props {
  /** 资源编码，用于加载可授权字段 */
  resourceCode: string
  /** 当前读或写范围草稿 */
  scope?: DataScopeDraft
  /** 资源支持的范围类型 */
  supportedScopeTypes?: DataScopeType[]
  /** 是否允许配置自定义筛选 */
  filterable?: boolean
}

/** 编辑器只上报草稿变化，由父面板保存 */
interface Emits {
  /** 本次修改的范围字段 */
  change: [value: Partial<DataScopeDraft>]
}

// 编辑资源规则的单个读写范围
defineOptions({ name: 'RoleDataScopeEditor' })

const props = withDefaults(defineProps<Props>(), { filterable: true })

const emit = defineEmits<Emits>()

type DataScopeSelectKind = 'org' | 'dept' | 'user'

interface DataScopeTypeGroup {
  key: 'basic' | 'org' | 'dept' | 'self' | 'custom'
  types: DataScopeType[]
}

/** 按业务含义分组，在下拉列表中展示 14 种数据范围 */
const DATA_SCOPE_TYPE_GROUPS = [
  {
    key: 'basic',
    types: [DATA_SCOPE_TYPE.NONE, DATA_SCOPE_TYPE.ALL],
  },
  {
    key: 'org',
    types: [DATA_SCOPE_TYPE.ORG, DATA_SCOPE_TYPE.ORG_AND_CHILD, DATA_SCOPE_TYPE.CHILD_ORG],
  },
  {
    key: 'dept',
    types: [DATA_SCOPE_TYPE.DEPT, DATA_SCOPE_TYPE.DEPT_AND_CHILD, DATA_SCOPE_TYPE.MANAGED_DEPT_AND_CHILD],
  },
  {
    key: 'self',
    types: [DATA_SCOPE_TYPE.SELF, DATA_SCOPE_TYPE.SELF_AND_CHILD_ORG],
  },
  {
    key: 'custom',
    types: [
      DATA_SCOPE_TYPE.CUSTOM_ORG,
      DATA_SCOPE_TYPE.CUSTOM_DEPT,
      DATA_SCOPE_TYPE.CUSTOM_USER,
      DATA_SCOPE_TYPE.CUSTOM_FILTER,
    ],
  },
] satisfies DataScopeTypeGroup[]

const { t } = useI18n()

/** 数据范围类型字典，提供每种范围的名称和说明 */
const scopeTypeDict = useDict(DICT_TYPE.DATA_SCOPE_TYPE)

/** 过滤当前资源不支持的范围类型后展示分组选项 */
const scopeTypeGroups = computed(() => DATA_SCOPE_TYPE_GROUPS.map(group => ({
  ...group,
  types: group.types.filter(type => (props.supportedScopeTypes?.includes(type) ?? true)
    && (props.filterable || type !== DATA_SCOPE_TYPE.CUSTOM_FILTER)),
})).filter(group => group.types.length > 0))

/** 对象候选和授权字段的加载状态及操作 */
const {
  objectLoading,
  objectError,
  objectOptions,
  canLoadMoreUsers,
  authorizationLoading,
  authorizationError,
  authorizationFields,
  syncSelectedIds,
  loadObjectOptions,
  searchObjectOptions,
  loadMoreObjectOptions,
  loadAuthorizationFields,
  resetObjectOptions,
  resetAuthorizationFields,
} = useRoleDataScopeOptions()

/** 组织、部门或用户选择弹层的开关 */
const { state: objectsOpen, setTrue: showObjects, setFalse: hideObjects, setValue: setObjectsOpen } = useBoolean()

/** 自定义筛选编辑弹层的开关 */
const { state: filterOpen, setTrue: showFilter, setFalse: hideFilter, setValue: setFilterOpen } = useBoolean()

/** 对象选择弹层中尚未确认的 ID */
const draftIds = ref<string[]>([])

/** 筛选编辑器的校验与操作提示 */
const warning = ref('')

/** 打开筛选编辑器时使用的当前生效表达式 */
const appliedFilter = shallowRef<FilterGroup>()

/** 当前资源允许用于授权筛选的字段 */
const authorizationFieldList = computed(() => authorizationFields.value)

/** 授权字段对应的筛选值选项，归属字段的选项是范围类型，沿用范围类型的名称 */
const { getFieldOptions } = useTableFilterOptions(value => scopeTypeDict.label(value))

/** 筛选弹层内独立维护的表达式草稿 */
const filterDraft = useTableFilterDraft({
  fields: authorizationFields,
  appliedFilter,
  warning,
  onChanged: () => undefined,
})

/** 当前生效的数据范围类型；scope 由父级保存，本组件只维护弹层草稿和展示状态 */
const currentType = computed(() => props.scope?.dataScopeType ?? DATA_SCOPE_TYPE.NONE)

/** 当前范围类型的显示文字 */
const currentTypeLabel = computed(() => scopeTypeDict.label(currentType.value))

/** 指定对象类型才显示选择入口 */
const showObjectButton = computed(() => dataScopeRequiresIds(currentType.value))

/** 资源和范围类型都允许时显示筛选入口 */
const showFilterButton = computed(() => props.filterable && dataScopeAllowsFilter(currentType.value))

/** 当前范围已选择的对象数量 */
const objectCount = computed(() => props.scope?.dataScopeIds.length ?? 0)

/** 当前范围是否已有筛选条件 */
const hasFilter = computed(() => (props.scope?.dataScopeFilter?.children.length ?? 0) > 0)

/** 用户对象选择需要支持远程搜索 */
const isUserSelect = computed(() => currentType.value === DATA_SCOPE_TYPE.CUSTOM_USER)

/**
 * 需要手动勾选时解析文案种类，避免 keyof typeof 断言
 *
 * @param type 范围类型
 * @returns org / dept / user；其他类型为 null
 */
function toSelectKind(type: DataScopeType): DataScopeSelectKind | null {
  if (type === DATA_SCOPE_TYPE.CUSTOM_ORG) {
    return 'org'
  }
  if (type === DATA_SCOPE_TYPE.CUSTOM_DEPT) {
    return 'dept'
  }
  if (type === DATA_SCOPE_TYPE.CUSTOM_USER) {
    return 'user'
  }
  return null
}

/** 当前指定对象类型映射的选择器种类 */
const selectKind = computed(() => toSelectKind(currentType.value))

/** 选择器标题使用的组织、部门或用户名称 */
const selectKindLabel = computed(() =>
  selectKind.value === null
    ? ''
    : t(`page.system.role.dataScopeSelectKind.${selectKind.value}`),
)

/** 对象选择按钮的无障碍说明 */
const selectActionLabel = computed(() => t('page.system.role.dataScopeSelectAria', {
  type: selectKindLabel.value,
  count: objectCount.value,
}))

/** 对象选择弹层标题 */
const selectSheetTitle = computed(() => t('page.system.role.dataScopeSelectTitle', {
  type: selectKindLabel.value,
}))

/** 对象候选搜索框的占位文案 */
const selectPlaceholder = computed(() => t('page.system.role.dataScopeSelectPlaceholder', {
  type: selectKindLabel.value,
}))

/** 按对象类型选择对应图标 */
const selectActionIcon = computed(() => {
  if (selectKind.value === 'org') {
    return BuildingComplex
  }
  if (selectKind.value === 'dept') {
    return Network
  }
  return Users
})

/** 区分已配置和未配置的筛选按钮文案 */
const filterActionLabel = computed(() =>
  hasFilter.value
    ? t('page.system.role.dataScopeFilterConfiguredAria')
    : t('page.system.role.dataScopeFilterAria'),
)

/** 字段尚未就绪或加载失败时禁止确认筛选 */
const filterOkDisabled = computed(() =>
  authorizationLoading.value
  || authorizationError.value
  || authorizationFieldList.value.length === 0,
)

/** 把筛选草稿操作交给高级筛选面板 */
const filterEditor: AdvancedFilterEditorContext = {
  fields: authorizationFieldList,
  draft: filterDraft.draft,
  validationErrors: filterDraft.validationErrors,
  missingValueKeys: filterDraft.missingValueKeys,
  validationFocusKey: filterDraft.validationFocusKey,
  clearValidationFocus: filterDraft.clearValidationFocus,
  addRule: filterDraft.addRule,
  addGroup: filterDraft.addGroup,
  removeNode: filterDraft.removeNode,
  reorderNodes: filterDraft.reorderNodes,
  updateLogic: filterDraft.updateLogic,
  updateRuleField: filterDraft.updateRuleField,
  updateRuleOperator: filterDraft.updateRuleOperator,
  updateRuleValue: filterDraft.updateRuleValue,
  getFieldOptions,
}

/**
 * 切换范围类型
 *
 * @param type 选中的范围类型
 */
function handleTypeChange(type: DataScopeType) {
  emit('change', { dataScopeType: type })
}

/**
 * 选中范围后关闭下拉并提交变更
 *
 * @param type 选中的范围类型
 * @param close 关闭 PopoverCommand
 */
function handleSelectType(type: DataScopeType, close: () => void) {
  handleTypeChange(type)
  close()
}

/** 打开组织、部门或用户选择器；失败保留 sheet 并展示 error */
async function handleOpenObjects() {
  draftIds.value = [
    ...(props.scope?.dataScopeIds ?? []),
  ]
  syncSelectedIds(draftIds.value)
  showObjects()
  await loadObjectOptions(currentType.value)
}

/** 确认当前勾选的组织、部门或用户 */
function handleConfirmObjects() {
  emit('change', {
    dataScopeIds: [...draftIds.value],
  })
  hideObjects()
}

/**
 * 更新勾选并同步 unavailable 占位
 * @param value 穿梭框当前选中的对象 ID
 */
function handleDraftIdsChange(value: Array<string | number | boolean>) {
  draftIds.value = value.map(String)
  syncSelectedIds(draftIds.value)
}

/**
 * CUSTOM_USER 远程搜索
 * @param keyword 用户候选的远程搜索词
 */
function handleObjectSearch(keyword: string) {
  if (!isUserSelect.value) {
    return
  }
  void searchObjectOptions(keyword)
}

/** 打开授权筛选编辑器；字段由菜单在服务端解析 */
async function handleOpenFilter() {
  warning.value = ''
  showFilter()

  const loaded = await loadAuthorizationFields(props.resourceCode)

  if (!loaded) {
    return
  }
  appliedFilter.value = props.scope?.dataScopeFilter ?? undefined
  filterDraft.replaceFilterDraft(props.scope?.dataScopeFilter ?? undefined)
  filterDraft.hideValidation()
}

/** 授权字段加载失败后重试 */
async function handleRetryAuthorizationFields() {
  const loaded = await loadAuthorizationFields(props.resourceCode)

  if (!loaded) {
    return
  }
  appliedFilter.value = props.scope?.dataScopeFilter ?? undefined
  filterDraft.replaceFilterDraft(props.scope?.dataScopeFilter ?? undefined)
  filterDraft.hideValidation()
}

/** 对象选项加载失败后重试 */
async function handleRetryObjectOptions() {
  await loadObjectOptions(currentType.value)
}

/** 确认授权筛选；空分组按未配置提交 */
function handleConfirmFilter() {
  filterDraft.showValidation()
  if (filterDraft.firstValidationIssue.value !== undefined) {
    filterDraft.showIssue(filterDraft.firstValidationIssue.value)
    return
  }

  const next = toRequestFilter(serializeDraft(filterDraft.draft.value), authorizationFieldList.value)

  emit('change', {
    dataScopeFilter: next.children.length === 0
      ? null
      : next,
  })
  hideFilter()
}

watch(objectsOpen, (open) => {
  if (!open) {
    draftIds.value = []
    resetObjectOptions()
  }
})

watch(filterOpen, (open) => {
  if (!open) {
    resetAuthorizationFields()
  }
})
</script>

<template>
  <div
    class="row h-control min-w-0 flex-1 overflow-hidden rounded-md bg-background ring-1 ring-input ring-inset"
    @click.stop
  >
    <PopoverCommand
      class="min-w-0 flex-1 self-stretch"
      :search-placeholder="t('page.system.role.dataScopeTypeSearch')"
      content-class="w-80"
    >
      <template #trigger="{ open }">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          role="combobox"
          :aria-expanded="open"
          :aria-label="t('page.system.role.dataScopeTypeTriggerAria', { name: currentTypeLabel })"
          :title="currentTypeLabel"
          class="h-control w-full min-w-0 justify-between gap-tight rounded-none px-tight font-normal hover:bg-accent"
        >
          <span class="min-w-0 truncate">{{ currentTypeLabel }}</span>
          <ChevronDown class="size-3.5 shrink-0 text-muted-foreground" />
        </Button>
      </template>
      <template #default="{ close }">
        <CommandEmpty>{{ t('common.noResults') }}</CommandEmpty>
        <CommandGroup
          v-for="group in scopeTypeGroups"
          :key="group.key"
          :heading="t(`page.system.role.dataScopeTypeGroup.${group.key}`)"
          class="option-list p-0"
        >
          <CommandItem
            v-for="type in group.types"
            :key="type"
            :value="`${scopeTypeDict.label(type)} ${scopeTypeDict.description(type)}`"
            class="option-row w-full cursor-pointer py-tight text-left"
            @select="handleSelectType(type, close)"
          >
            <span class="col min-w-0 flex-1 gap-0.5">
              <span class="truncate">
                {{ scopeTypeDict.label(type) }}
              </span>
              <span class="line-clamp-2 text-caption-muted">
                {{ scopeTypeDict.description(type) }}
              </span>
            </span>
            <Check
              class="size-4 shrink-0"
              :class="type === currentType ? 'opacity-100' : 'opacity-0'"
            />
          </CommandItem>
        </CommandGroup>
      </template>
    </PopoverCommand>

    <Button
      v-if="showObjectButton"
      type="button"
      variant="ghost"
      size="sm"
      class="h-control shrink-0 gap-0.5 rounded-none border-l border-input px-1.5 font-normal has-[>svg]:px-1.5"
      :class="objectCount > 0 ? 'text-primary' : 'text-muted-foreground'"
      :aria-label="selectActionLabel"
      :title="selectActionLabel"
      @click="handleOpenObjects"
    >
      <component :is="selectActionIcon" class="size-3.5" />
      <span class="text-xs">{{ objectCount }}</span>
    </Button>
    <Button
      v-if="showFilterButton"
      type="button"
      variant="ghost"
      size="sm"
      class="h-control w-control shrink-0 rounded-none border-l border-input px-0 has-[>svg]:px-0"
      :class="hasFilter ? 'text-primary' : 'text-muted-foreground'"
      :aria-label="filterActionLabel"
      :title="filterActionLabel"
      @click="handleOpenFilter"
    >
      <ListFilter class="size-3.5" />
    </Button>
  </div>

  <FormSheet
    :open="objectsOpen"
    :title="selectSheetTitle"
    width="md"
    @update:open="setObjectsOpen"
    @submit="handleConfirmObjects"
    @cancel="hideObjects"
  >
    <div class="col gap-tight">
      <p v-if="objectError" class="text-sm text-destructive">
        {{ t('page.system.role.dataScopeOptionLoadFailed') }}
        <Button type="button" variant="link" size="sm" class="h-auto p-0 align-baseline font-normal" @click="handleRetryObjectOptions">
          {{ t('common.retry') }}
        </Button>
      </p>
      <OptionSelect
        :multiple="true"
        :model-value="draftIds"
        :options="objectOptions"
        clearable
        :loading="objectLoading"
        :placeholder="selectPlaceholder"
        :search-mode="isUserSelect ? 'remote' : 'local'"
        @update:model-value="handleDraftIdsChange"
        @search="handleObjectSearch"
      >
        <template v-if="isUserSelect" #option="{ option }">
          <span class="row min-w-0 flex-1 gap-tight">
            <span class="min-w-0 flex-1 truncate">{{ option.label }}</span>
            <span
              v-if="option.secondary"
              class="max-w-36 shrink-0 truncate text-caption-muted"
            >
              {{ option.secondary }}
            </span>
          </span>
        </template>
        <template v-if="canLoadMoreUsers" #footer>
          <div class="border-t p-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              class="h-control w-full"
              :disabled="objectLoading"
              @click="loadMoreObjectOptions"
            >
              {{ objectLoading ? t('page.system.role.dataScopeOptionLoading') : t('page.system.role.dataScopeLoadMore') }}
            </Button>
          </div>
        </template>
      </OptionSelect>
    </div>
  </FormSheet>

  <FormSheet
    :open="filterOpen"
    :title="t('page.system.role.dataScopeFilterTitle')"
    :description="t('page.system.role.dataScopeFilterHint')"
    width="lg"
    content-class="col overflow-hidden p-base"
    :ok-disabled="filterOkDisabled"
    @update:open="setFilterOpen"
    @submit="handleConfirmFilter"
    @cancel="hideFilter"
  >
    <p v-if="authorizationLoading" class="text-description-muted">
      {{ t('page.system.role.dataScopeFilterLoading') }}
    </p>
    <p v-else-if="authorizationError" class="text-sm text-destructive">
      {{ t('page.system.role.dataScopeFilterLoadFailed') }}
      <Button type="button" variant="link" size="sm" class="h-auto p-0 align-baseline font-normal" @click="handleRetryAuthorizationFields">
        {{ t('common.retry') }}
      </Button>
    </p>
    <p v-else-if="authorizationFieldList.length === 0" class="text-description-muted">
      {{ t('page.system.role.dataScopeFilterEmpty') }}
    </p>
    <AdvancedFilterPanel v-else :ctx="filterEditor" class="max-h-none min-h-0 flex-1">
      <template #actions>
        <span v-if="warning.length > 0" class="text-xs text-destructive">{{ warning }}</span>
      </template>
    </AdvancedFilterPanel>
  </FormSheet>
</template>
