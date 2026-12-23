<script setup lang="ts">
import type { UseUserPageReturn } from '../composables/useUserPage'
import type { UserFormValues } from '../shared/user-form'
import { BriefcaseBusiness, IdCard } from '@lucide/vue'
import { FormSheet } from '@panova/framework/components/form'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE } from '@panova/framework/enums'
import { focusFirstInvalidField } from '@panova/framework/lib/form'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@panova/ui/components/ui/tabs'
import { toast } from '@panova/ui/lib/toast'
import { getUserDisplayName } from '@panova/utils/display'
import { computed, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useUserBasicForm } from '../composables/useUserBasicForm'
import {
  createDefaultUserForm,
  pickUserForm,
} from '../shared/user-form'
import UserAssignmentPanel from './UserAssignmentPanel.vue'
import UserBasicForm from './UserBasicForm.vue'

// 用户新增和编辑共用的侧边表单，编辑时分资料和归属两个页签，新增时只填资料
defineOptions({ name: 'UserOperateSheet' })

const props = defineProps<Props>()

type SheetTab = 'profile' | 'context'

interface Props {
  /** 用户页面的查询、编辑与归属操作 */
  ctx: UseUserPageReturn
}

const { t } = useI18n()

/** 当前组织选择和用户编辑流程 */
const { orgTree, operate } = props.ctx

/** 基础资料与归属配置的表单操作 */
const { context, submit: submitProfile } = operate

/** 表单开关、模式、提交状态、关闭与当前用户 */
const { open: sheetOpen, mode: sheetMode, submitting: sheetSubmitting, row: editRow, handleCloseSheet } = operate.form

/** 抽屉关闭时同步结束当前编辑 */
const openModel = computed({
  get: () => sheetOpen.value,
  set: (v) => {
    if (!v) {
      handleCloseSheet()
    }
  },
})

/** 归属配置的选项、草稿、错误和提交方法 */
const {
  options: contextOptions,
  value: contextValue,
  loading: contextLoading,
  submitting: contextSubmitting,
  error: contextError,
  handleChange: handleContextChange,
  submit: handleContextSubmit,
} = context

/** 编辑抽屉当前显示的资料或归属页签 */
const activeTab = ref<SheetTab>('profile')

/** 编辑态才显示归属配置页签 */
const isEdit = computed(() => sheetMode.value === 'edit')

/** 共享账号的基础资料由账号本人维护，编辑态只读，只能调整归属 */
const isSharedAccount = computed(() => isEdit.value && Boolean(editRow.value?.sharedAccountFlag))

/** 抽屉标题随新增或编辑模式切换 */
const title = computed(() =>
  isEdit.value
    ? t('page.system.user.editTitle')
    : t('page.system.user.createTitle'),
)

/** 编辑态显示用户名称，新增态提示所选组织 */
const description = computed(() => {
  if (isEdit.value) {
    return getUserDisplayName(editRow.value)
  }
  return orgTree.selectedOrg.value?.name
    ? t('page.system.user.createWithOrg', { name: orgTree.selectedOrg.value.name })
    : t('page.system.user.sheetDesc')
})

/** 性别字段的字典选项 */
const genderDict = useDict(DICT_TYPE.USER_GENDER)

/** 根据新增或编辑模式生成用户基础表单的初始值 */
function buildDefault(): UserFormValues {
  return isEdit.value && editRow.value
    ? pickUserForm(editRow.value)
    : createDefaultUserForm(orgTree.selectedOrg.value?.id)
}

/** 表单字段与错误焦点共用的稳定 ID */
const formId = useId()

/** 用户基础资料的草稿和校验状态 */
const { form } = useUserBasicForm({
  onSubmitInvalid: () => { void focusFirstInvalidField(formId) },
  defaultValues: buildDefault(),
  // 新增时初始密码由提交流程随机生成并弹层显示，表单不再采集密码
  onSubmit: (value) => {
    submitProfile({ value })
  },
})

/** 当前资料与打开时的值是否不同 */
const profileDirty = form.useStore(state => !state.isDefaultValue)

// 打开抽屉时整体复位：回到资料页签（共享账号直接进归属页签），并按当前行（或新增空表单）重置表单
watch(sheetOpen, (open) => {
  if (open) {
    activeTab.value = isSharedAccount.value ? 'context' : 'profile'
    form.reset(buildDefault())
  }
})

// 抽屉不关闭、直接切到另一行编辑时 sheetOpen 不变，需按新行重新同步表单
watch(
  () => editRow.value?.id,
  () => {
    if (sheetOpen.value && isEdit.value) {
      form.reset(buildDefault())
    }
  },
)

/** 当前页签对应的加载或提交状态 */
const isLoading = computed(() => {
  if (isEdit.value && activeTab.value === 'context') {
    return contextLoading.value || contextSubmitting.value
  }
  return sheetSubmitting.value
})

/** 根据当前编辑页签提交基础资料或身份上下文表单 */
function handleSheetSubmit() {
  if (isEdit.value && activeTab.value === 'context') {
    handleContextSubmit()
    return
  }
  if (isSharedAccount.value) {
    toast.warning(t('page.system.user.sharedAccountDenied'))
    return
  }
  form.handleSubmit()
}
</script>

<template>
  <FormSheet
    v-model:open="openModel"
    :content-id="formId"
    :title="title"
    :description="description"
    :width="isEdit ? '2xl' : 'lg'"
    :content-class="isEdit ? 'overflow-hidden p-0' : undefined"
    :loading="isLoading"
    :dirty="profileDirty || context.dirty.value"
    @submit="handleSheetSubmit"
  >
    <!-- 租户内启停改的是成员关系，由表格行操作处理，抽屉不放状态开关 -->
    <template v-if="isEdit">
      <Tabs v-model="activeTab" class="col h-full min-h-0 gap-0">
        <div class="row shrink-0 border-b px-base py-tight">
          <TabsList class="tabs-list-compact">
            <TabsTrigger value="profile" class="tabs-trigger-compact">
              <IdCard class="size-4" aria-hidden="true" />
              {{ t('page.system.user.profileTab') }}
            </TabsTrigger>
            <TabsTrigger value="context" class="tabs-trigger-compact">
              <BriefcaseBusiness class="size-4" aria-hidden="true" />
              {{ t('page.system.user.contextTab') }}
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="profile" class="mt-0 min-h-0 overflow-y-auto px-base pt-tight pb-base data-[state=active]:flex-1">
          <div class="col gap-base">
            <p v-if="isSharedAccount" class="text-caption-muted">
              {{ t('page.system.user.sharedAccountReadonly') }}
            </p>
            <fieldset :disabled="isSharedAccount" class="contents">
              <UserBasicForm
                :form="form"
                :gender-options="genderDict.options.value"
                :identities="isSharedAccount ? null : operate.identities"
                is-edit
              />
            </fieldset>
          </div>
        </TabsContent>

        <!-- 归属页签：配置组织、部门和岗位，单独调用归属保存接口 -->
        <TabsContent value="context" class="tabs-content-fill px-base pt-tight pb-base">
          <UserAssignmentPanel
            :context-options="contextOptions"
            :context-value="contextValue"
            :user-id="editRow?.id ?? ''"
            :loading="contextLoading"
            :error="contextError"
            @update-context="handleContextChange"
          />
        </TabsContent>
      </Tabs>
    </template>

    <!-- 新增态：只填基础资料，初始密码由提交后随机生成并弹层显示 -->
    <template v-else>
      <UserBasicForm
        :form="form"
        :gender-options="genderDict.options.value"
      />
    </template>
  </FormSheet>
</template>
