<script setup lang="ts">
import type { SysUserRow } from '@panova/framework/service/api'
import type { SelectOption, SelectOptionValue } from '@panova/ui/components/ui-ext/select'
import type { UseTenantUserAddReturn } from '../composables/useTenantUserAdd'
import { FormDialog, FormField } from '@panova/framework/components/form'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { getUserDisplayName } from '@panova/utils/display'
import { isPresent } from '@panova/utils/value'
import { computed, useId } from 'vue'
import { useI18n } from 'vue-i18n'

// 加入租户成员弹窗：从已有启用账号中搜索并选择用户
defineOptions({ name: 'TenantUserAddDialog' })

const props = defineProps<{
  /** 候选账号查询、选择和加入租户的流程 */
  ctx: UseTenantUserAddReturn
}>()

const { t } = useI18n()

interface UserSelectOption extends SelectOption {
  user: SysUserRow
}

/** 远程候选中始终保留当前已选账号 */
const userSelectOptions = computed<UserSelectOption[]>(() => {
  const mapped = props.ctx.userOptions.value.map(toUserOption)

  // 当前已选账号，不因搜索翻页消失
  const current = props.ctx.selectedUser.value

  if (current != null && !mapped.some(item => item.value === current.id)) {
    return [
      toUserOption(current),
      ...mapped,
    ]
  }
  return mapped
})

/**
 * 生成成员选择器中展示的用户名称和账号文本
 * @param user 候选或已选用户
 */
function getUserLabel(user: SysUserRow): string {
  return user.realName && user.realName.length > 0
    ? `${user.realName} / ${user.account}`
    : user.account
}

/**
 * 把启用账号适配为成员选项，并保留完整用户对象供提交
 *
 * @param user 候选或已选用户
 * @returns 带 searchText 的扩展选项
 */
function toUserOption(user: SysUserRow): UserSelectOption {
  return {
    label: getUserLabel(user),
    value: user.id,
    searchText: `${user.realName ?? ''} ${user.account}`,
    user,
  }
}

/**
 * 把选中的用户 id 映射回用户对象
 *
 * @param value OptionSelect 回写的用户 id 或空值
 */
function handleUserSelect(value: Nullish<SelectOptionValue | ''>) {
  if (!isPresent(value)) {
    return
  }

  const option = userSelectOptions.value.find(item => item.value === String(value))

  if (option != null) {
    props.ctx.selectUser(option.user)
  }
}

/** 成员选择表单的稳定字段 ID */
const formId = useId()
</script>

<template>
  <FormDialog
    :open="props.ctx.open.value"
    :title="t('page.system.tenant.userTable.addTitle')"
    :description="t('page.system.tenant.userTable.addDesc')"
    width="md"
    content-class="p-base"
    :loading="props.ctx.submitting.value"
    :ok-disabled="!props.ctx.canSubmit.value"
    :ok-text="t('page.system.tenant.userTable.add')"
    @update:open="props.ctx.setOpen"
    @submit="props.ctx.submit"
  >
    <FormField
      :id="`${formId}-tenant-user-add-user`"
      v-slot="{ control }"
      :label="t('page.system.tenant.userTable.addUserLabel')"
      required
    >
      <OptionSelect
        v-bind="control"
        :model-value="props.ctx.selectedUser.value?.id"
        :options="userSelectOptions"
        search-mode="remote"
        :loading="props.ctx.querying.value"
        :placeholder="t('fields.selectPlaceholder', { label: t('page.system.tenant.userTable.addUserLabel') })"
        :search-placeholder="t('page.system.tenant.userTable.addUserSearchPlaceholder')"
        @search="props.ctx.setKeyword"
        @update:model-value="handleUserSelect"
      >
        <template #option="{ option }">
          <span class="row min-w-0 flex-1 gap-tight">
            <span class="min-w-0 flex-1 truncate">{{ getUserDisplayName(option.user) }}</span>
            <span v-if="option.user.realName" class="max-w-1/2 shrink-0 truncate font-mono text-caption-muted">{{ option.user.account }}</span>
          </span>
        </template>
        <template #empty>
          {{ t('common.empty') }}
        </template>
      </OptionSelect>
    </FormField>
  </FormDialog>
</template>
