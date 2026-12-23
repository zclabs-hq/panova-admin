<script setup lang="ts">
import type { SysUserRow } from '@panova/framework/service/api'
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { LoadingState } from '@panova/framework/components/feedback'
import { FormDialog } from '@panova/framework/components/form'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { Button } from '@panova/ui/components/ui/button'
import { Checkbox } from '@panova/ui/components/ui/checkbox'
import { Label } from '@panova/ui/components/ui/label'
import { getUserDisplayName } from '@panova/utils/display'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { UserFieldSearch } from '@/views/(shared)/system/user'
import { useUserPickerSearch } from '../composables/useUserPickerSearch'

// 角色批量添加用户弹层
defineOptions({ name: 'RoleUserAssignDialog' })

const props = withDefaults(defineProps<Props>(), {
  roleName: '',
  assignedUserIds: () => new Set<string>(),
  loading: false,
})

const emit = defineEmits<{
  /** 父组件同步弹窗开关 */
  'update:open': [value: boolean]
  /** 提交本次新增绑定的用户 ID */
  'submit': [userIds: string[]]
}>()

interface Props {
  /** 弹窗是否打开 */
  open: boolean
  /** 当前被授权角色名称 */
  roleName?: string
  /** 当前角色已关联用户 ID，包含手动绑定与继承授权来源 */
  assignedUserIds?: Set<string>
  /** 提交期间禁用重复操作 */
  loading?: boolean
}

const { t } = useI18n()

/** 用户搜索、分页和加载状态 */
const {
  users,
  total,
  pageNo,
  totalPages,
  searchField,
  searchValue,
  querying,
  search: handleSearch,
  prevPage: handlePrev,
  nextPage: handleNext,
} = useUserPickerSearch({
  open: () => props.open,
})

/** 本次准备追加绑定的用户 ID */
const selectedIds = ref<Set<string>>(new Set())

/** 标题包含当前角色名称 */
const title = computed(() =>
  t('page.system.role.assignUserAddTitle', { name: props.roleName }),
)

watch(
  () => props.open,
  (open) => {
    if (open) {
      selectedIds.value = new Set()
    }
  },
)

/**
 * 更新待绑定用户的多选状态，已绑定用户不允许再次选择
 * @param user 候选用户行
 * @param checked 该行的新勾选状态
 */
function toggleSelect(user: SysUserRow, checked: boolean) {
  if (props.assignedUserIds.has(user.id)) {
    return
  }

  const next = new Set(selectedIds.value)

  if (checked) {
    next.add(user.id)
  }
  else {
    next.delete(user.id)
  }
  selectedIds.value = next
}

/** 将当前待绑定用户 ID 列表提交给父组件 */
function submitSelectedUsers() {
  emit('submit', Array.from(selectedIds.value))
}
</script>

<template>
  <FormDialog
    :open="props.open"
    :title="title"
    :description="t('page.system.role.assignUserAddHint')"
    width="lg"
    content-class="col min-h-0 p-base"
    :loading="props.loading"
    :ok-disabled="selectedIds.size === 0"
    :ok-text="t('common.confirm')"
    @update:open="(v: boolean) => emit('update:open', v)"
    @submit="submitSelectedUsers"
  >
    <div class="col h-112 min-h-0 gap-base">
      <div class="row shrink-0 gap-tight">
        <UserFieldSearch
          v-model:field="searchField"
          v-model:value="searchValue"
          @enter="handleSearch"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          class="shrink-0"
          :disabled="querying"
          @click="handleSearch"
        >
          {{ t('common.search') }}
        </Button>
      </div>

      <!-- 用户列表：勾选要加进角色的用户，已在角色里的置灰不可选 -->
      <div class="col scroll-y-fill gap-1">
        <LoadingState v-if="querying && users.length === 0" class="p-tight" />
        <div v-else-if="users.length === 0" class="state-empty-muted">
          {{ t('common.empty') }}
        </div>
        <Label
          v-for="user in users"
          v-else
          :key="user.id"
          class="choice-row gap-tight border leading-normal"
          :class="[
            props.assignedUserIds.has(user.id) && 'pointer-events-none opacity-60',
            selectedIds.has(user.id) ? 'border-primary option-row-selected' : 'font-normal',
          ]"
        >
          <Checkbox
            :model-value="selectedIds.has(user.id) || props.assignedUserIds.has(user.id)"
            :disabled="props.assignedUserIds.has(user.id)"
            @update:model-value="(v) => toggleSelect(user, Boolean(v))"
          />
          <div class="row min-w-0 flex-1 gap-tight">
            <span class="truncate font-medium">{{ getUserDisplayName(user) }}</span>
            <span class="truncate font-mono text-caption-muted">{{ user.account }}</span>
          </div>
          <span v-if="props.assignedUserIds.has(user.id)" class="shrink-0 text-caption-muted">
            {{ t('common.selected') }}
          </span>
        </Label>
      </div>

      <footer class="row-between shrink-0 text-caption-muted">
        <span>{{ t('common.total', { total }) }}</span>
        <div class="row gap-tight">
          <ActionIconButton
            :label="t('common.previousPage')"
            :tooltip="false"
            :disabled="pageNo <= 1 || querying"
            @click="handlePrev"
          >
            <ChevronLeft aria-hidden="true" />
          </ActionIconButton>
          <span>{{ pageNo }} / {{ totalPages }}</span>
          <ActionIconButton
            :label="t('common.nextPage')"
            :tooltip="false"
            :disabled="pageNo >= totalPages || querying"
            @click="handleNext"
          >
            <ChevronRight aria-hidden="true" />
          </ActionIconButton>
        </div>
      </footer>
    </div>
  </FormDialog>
</template>
