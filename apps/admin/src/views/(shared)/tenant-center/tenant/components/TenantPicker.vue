<script setup lang="ts">
import type { TenantResult } from '@panova/framework/service/api'
import type { SelectOptionValue } from '@panova/ui/components/ui-ext/select'
import type { TenantSelectOption } from '../shared'
import { ChevronsUpDown, Search } from '@lucide/vue'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE } from '@panova/framework/enums'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { Avatar, AvatarFallback } from '@panova/ui/components/ui/avatar'
import { Button } from '@panova/ui/components/ui/button'
import { cn } from '@panova/ui/lib/cn'
import { getAvatarInitial } from '@panova/utils/display'
import { isPresent } from '@panova/utils/value'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

/** 选择器的候选数据和远程分页状态 */
interface Props {
  /** 已加载的租户候选 */
  tenants: TenantResult[]
  /** 远程查询是否正在进行 */
  loading?: boolean
  /** 服务端是否还有下一页 */
  hasMore?: boolean
  /** 每次远程查询的页大小 */
  pageSize: number
  /** 禁止选择时的状态 */
  disabled?: boolean
}

/** 将搜索词交给外层执行远程查询 */
interface Emits {
  /** 用户输入的租户搜索词 */
  search: [keyword: string]
}

// 共享租户选择器展示名称、编码和状态，由外层加载数据
defineOptions({ name: 'TenantPicker' })

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  hasMore: false,
})

const emit = defineEmits<Emits>()

/** 当前选中的租户对象 */
const selected = defineModel<Nullable<TenantResult>>({ default: null })

const { t } = useI18n()

/** 租户状态字典 */
const tenantStatusDict = useDict(DICT_TYPE.TENANT_STATUS)

/** 统一租户选择器表头和结果行的列宽，避免调整一处后出现错位 */
const gridCols = 'grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-base'

/** 保留已选租户，即使它尚未出现在当前候选页 */
const options = computed<TenantSelectOption[]>(() => {
  const list = props.tenants.map(toOption)

  const current = selected.value

  if (current != null && !list.some(item => item.value === current.id)) {
    return [
      toOption(current),
      ...list,
    ]
  }
  return list
})

/**
 * 把租户记录适配为 OptionSelect 选项，并保留完整对象供三列插槽使用
 *
 * @param tenant 当前候选或已选租户
 * @returns 带 searchText 的扩展选项
 */
function toOption(tenant: TenantResult): TenantSelectOption {
  return {
    label: tenant.name,
    value: tenant.id,
    searchText: `${tenant.name} ${tenant.code}`,
    tenant,
  }
}

/**
 * 把选中的租户 id 映射回租户对象；清空时只写回 null，id 与对象只有这一处来源
 *
 * @param value OptionSelect 回写的租户 id 或空值
 */
function handleUpdate(value: Nullish<SelectOptionValue | ''>) {
  if (!isPresent(value)) {
    selected.value = null
    return
  }

  const option = options.value.find(item => item.value === String(value))

  selected.value = option?.tenant ?? null
}
</script>

<template>
  <OptionSelect
    :model-value="selected?.id"
    :options="options"
    clearable
    search-mode="remote"
    :loading="props.loading"
    :disabled="props.disabled"
    :placeholder="t('page.system.tenant.searchPlaceholder')"
    :search-placeholder="t('page.system.tenant.searchPlaceholder')"
    content-class="w-[26rem]"
    @update:model-value="handleUpdate"
    @search="emit('search', $event)"
  >
    <template #trigger="{ open }">
      <Button
        type="button"
        variant="outline"
        size="sm"
        role="combobox"
        :aria-expanded="open"
        class="h-control! w-full min-w-0 justify-between gap-tight px-tight font-normal hover:bg-background has-[>svg]:px-tight"
      >
        <span class="row min-w-0 flex-1 gap-tight">
          <Search class="size-4 shrink-0 text-muted-foreground" />
          <span v-if="selected" class="truncate text-sm text-foreground">{{ selected.name }}</span>
          <span v-else class="truncate text-muted-foreground">{{ t('page.system.tenant.searchPlaceholder') }}</span>
        </span>
        <ChevronsUpDown class="size-3.5 shrink-0 text-muted-foreground" />
      </Button>
    </template>

    <template v-if="options.length > 0" #header>
      <div :class="cn(gridCols, 'p-tight text-label-muted')">
        <span>{{ t('page.system.tenant.search.colTenant') }}</span>
        <span>{{ t('page.system.tenant.search.colCode') }}</span>
        <span>{{ t('common.status') }}</span>
      </div>
    </template>

    <template #option="{ option, selected: optionSelected }">
      <span
        :class="cn(
          gridCols,
          'min-w-0 flex-1',
          optionSelected && 'font-medium',
        )"
      >
        <span class="row min-w-0 gap-tight">
          <Avatar class="size-6 shrink-0">
            <AvatarFallback class="bg-primary/10 text-xs font-semibold text-primary">
              {{ getAvatarInitial(option.tenant.name) }}
            </AvatarFallback>
          </Avatar>
          <span class="truncate text-sm">{{ option.tenant.name }}</span>
        </span>
        <span class="shrink-0 font-mono text-caption-muted">{{ option.tenant.code }}</span>
        <span class="row-inline shrink-0 gap-1 text-caption-muted">
          <span class="size-1.5 rounded-full" :class="tenantStatusDict.dotClass(option.tenant.status)" />
          {{ tenantStatusDict.label(option.tenant.status) }}
        </span>
      </span>
    </template>

    <template #empty>
      {{ t('page.system.tenant.search.empty') }}
    </template>

    <template v-if="props.hasMore" #footer>
      <p class="border-t divider-soft p-tight text-caption-muted">
        {{ t('page.system.tenant.search.moreHint', { count: props.pageSize }) }}
      </p>
    </template>
  </OptionSelect>
</template>
