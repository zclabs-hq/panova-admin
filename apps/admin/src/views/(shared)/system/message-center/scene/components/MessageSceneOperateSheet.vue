<script setup lang="ts">
import type { MessageSceneResult, MessageTemplateOptionResult } from '@panova/framework/service/api'
import type { UseMessageScenePageReturn } from '../composables/useMessageScenePage'
import { Eye, Plus, RotateCcw } from '@lucide/vue'
import { LoadingState } from '@panova/framework/components/feedback'
import { FormField, FormGrid, FormSection, FormSheet, StatusSwitch } from '@panova/framework/components/form'
import { sourceTagClass } from '@panova/framework/components/message'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE } from '@panova/framework/enums'
import { fieldErrors, focusFirstInvalidField, toDynamicSchema } from '@panova/framework/lib/form'
import { ReceiverRuleList } from '@panova/framework/mechanisms/receiver-rule'
import { useAuthStore } from '@panova/framework/stores/auth'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { Button } from '@panova/ui/components/ui/button'
import { Textarea } from '@panova/ui/components/ui/textarea'
import { BADGE_BASE_CLASS } from '@panova/ui/lib/tone'
import { revalidateLogic, useForm } from '@tanstack/vue-form'
import { computed, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useMessageSceneFormSchema } from '../form/schema'
import { emptySceneForm, mergeCreatedTemplate, pickSceneForm, toSceneRuleCandidates } from '../shared/scene-form'
import MessageSceneChannelList from './MessageSceneChannelList.vue'
import MessageScenePreviewDialog from './MessageScenePreviewDialog.vue'
import MessageSceneTemplateList from './MessageSceneTemplateList.vue'

// 编辑消息场景的基本信息、发送渠道、关联的模板与接收人规则
defineOptions({ name: 'MessageSceneOperateSheet' })

const props = defineProps<Props>()

interface Props {
  /** 消息场景页状态 */
  ctx: UseMessageScenePageReturn
}

const { t } = useI18n()

/** 消息渠道字典 */
const channelDict = useDict(DICT_TYPE.MESSAGE_CHANNEL)

/** 预览权限 */
const authStore = useAuthStore()

/** 编辑流程 */
const formAction = props.ctx.form

/** 编辑中的场景详情 */
const scene = props.ctx.detail

/** 场景表单校验规则 */
const schema = useMessageSceneFormSchema()

/** 表单字段关联的稳定 ID */
const formId = useId()

/** 场景编辑表单 */
const form = useForm({
  onSubmitInvalid: () => { void focusFirstInvalidField(formId) },
  defaultValues: emptySceneForm(),
  canSubmitWhenInvalid: true,
  validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
  validators: {
    onDynamic: toDynamicSchema(schema),
  },
  onSubmit: ({ value }) => formAction.handleSubmit(value),
})

/** 表单当前值，用于预览 */
const values = form.useStore(state => state.values)

/** 是否有新建模板的权限 */
const canCreateTemplate = computed(() => authStore.hasPerm('sys:message-template:create'))

/**
 * 修改关联的模板和默认模板
 *
 * @param templateCodes 关联的模板编码，为 null 表示沿用平台
 * @param defaultTemplateCode 默认模板编码，空串表示预置模板
 */
function changeTemplates(templateCodes: Nullable<string[]>, defaultTemplateCode: string) {
  form.setFieldValue('templateCodes', templateCodes)
  form.setFieldValue('defaultTemplateCode', defaultTemplateCode)
}

/**
 * 不再沿用平台，从平台当前的关联开始单独设置
 *
 * @param value 编辑中的场景
 */
function customizeTemplates(value: MessageSceneResult) {
  changeTemplates([...value.templateCodes], value.defaultTemplateCode ?? '')
}

/**
 * 打开场景的预置模板，平台可以编辑，租户只读查看
 *
 * @param template 预置模板
 */
function handleViewPreset(template: MessageTemplateOptionResult) {
  props.ctx.templateEditor.handleOpenByIdSheet(template.id, template.name)
}

/** 在场景中新建模板，新建后后端已关联到场景，这里合并到编辑中的关联 */
function handleCreateTemplate() {
  props.ctx.createTemplate((code, latest) => {
    const templateCodes = mergeCreatedTemplate(form.getFieldValue('templateCodes'), code, latest)

    changeTemplates(templateCodes, values.value.templateCodes == null
      ? (latest.defaultTemplateCode ?? '')
      : values.value.defaultTemplateCode)
  })
}

// 打开抽屉或详情返回后用最新配置重置表单，关闭期间保留内容供动画使用
watch([
  () => formAction.open.value,
  scene,
], ([opened, value]) => {
  if (opened) {
    form.reset(value
      ? pickSceneForm(value)
      : emptySceneForm())
  }
}, { immediate: true })

/** 抽屉关闭时结束当前编辑 */
const open = computed({
  get: () => formAction.open.value,
  set: (v) => {
    if (!v) {
      formAction.handleCloseSheet()
    }
  },
})

/** 抽屉说明，带出场景编码 */
const description = computed(() => t('page.system.messageScene.sheetDescription', { code: formAction.row.value?.sceneCode ?? '' }))
</script>

<template>
  <FormSheet
    v-model:open="open"
    :content-id="formId"
    :title="t('page.system.messageScene.editTitle')"
    :description="description"
    width="lg"
    :loading="formAction.submitting.value"
    :ok-disabled="scene == null"
    @submit="form.handleSubmit()"
  >
    <!-- 标题旁显示场景来源：系统默认或已修改 -->
    <template v-if="scene" #after-title>
      <span class="font-normal" :class="[BADGE_BASE_CLASS, sourceTagClass(scene.customized)]">
        {{ scene.customized ? t('page.system.messageScene.source.customized') : t('page.system.messageScene.source.default') }}
      </span>
    </template>

    <LoadingState v-if="scene == null" kind="form" :rows="6" :columns="2" />
    <div v-else class="col gap-loose">
      <FormSection :title="t('page.system.messageScene.section.basic')">
        <FormGrid>
          <form.Field name="name">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('page.system.messageScene.form.name')"
                required
                :hint="t('page.system.messageScene.form.defaultName', { name: scene.defaultName })"
                :errors="fieldErrors(field)"
              >
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="t('fields.inputPlaceholder', { label: t('page.system.messageScene.form.name') })"
                  @update:model-value="(v) => field.handleChange(String(v))"
                  @blur="field.handleBlur"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="status">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('common.status')"
                :hint="scene.canDisable ? undefined : t('page.system.messageScene.form.cannotDisable')"
              >
                <div class="row h-control">
                  <StatusSwitch
                    v-bind="control"
                    :model-value="field.state.value"
                    :disabled="!scene.canDisable"
                    @update:model-value="(v) => field.handleChange(v)"
                  />
                </div>
              </FormField>
            </template>
          </form.Field>

          <form.Field name="remark">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('fields.remark')"
                :errors="fieldErrors(field)"
                class="md:col-span-2"
              >
                <Textarea
                  v-bind="control"
                  :model-value="field.state.value"
                  :rows="2"
                  @update:model-value="(v) => field.handleChange(String(v))"
                  @blur="field.handleBlur"
                />
              </FormField>
            </template>
          </form.Field>
        </FormGrid>
      </FormSection>

      <FormSection
        :title="t('page.system.messageScene.section.channels')"
        :description="t('page.system.messageScene.channelForm.verifiedHint')"
      >
        <form.Field name="channels">
          <template #default="{ field }">
            <FormField :id="`${formId}-${field.name}`">
              <MessageSceneChannelList
                :available="scene.availableChannels"
                :channels="field.state.value"
                :accounts="props.ctx.channelOptions.value"
                :sms-error="fieldErrors(field)[0]"
                @change="(v) => field.handleChange(v)"
              />
            </FormField>
          </template>
        </form.Field>
      </FormSection>

      <!-- 手动发送每次填写正文，不关联模板 -->
      <FormSection
        v-if="scene.usesTemplates"
        :title="t('page.system.messageScene.section.templates')"
        :description="t('page.system.messageScene.template.hint')"
      >
        <template #actions>
          <Button
            v-if="values.templateCodes == null"
            type="button"
            variant="outline"
            size="sm"
            @click="customizeTemplates(scene)"
          >
            {{ t('page.system.messageScene.template.customize') }}
          </Button>
          <Button
            v-else-if="props.ctx.canInheritTemplates"
            type="button"
            variant="outline"
            size="sm"
            @click="changeTemplates(null, '')"
          >
            <RotateCcw class="size-4" aria-hidden="true" />
            {{ t('page.system.messageScene.template.inherit') }}
          </Button>
          <Button
            v-if="values.templateCodes != null && values.defaultTemplateCode !== ''"
            type="button"
            variant="outline"
            size="sm"
            @click="changeTemplates(values.templateCodes, '')"
          >
            <RotateCcw class="size-4" aria-hidden="true" />
            {{ t('page.system.messageScene.template.restorePreset') }}
          </Button>
          <Button
            v-if="canCreateTemplate"
            type="button"
            variant="outline"
            size="sm"
            @click="handleCreateTemplate"
          >
            <Plus class="size-4" aria-hidden="true" />
            {{ t('page.system.messageScene.template.create') }}
          </Button>
        </template>

        <form.Field name="templateCodes">
          <template #default="{ field }">
            <FormField :id="`${formId}-${field.name}`" :errors="fieldErrors(field)">
              <MessageSceneTemplateList
                :scene="scene"
                :template-codes="field.state.value"
                :default-template-code="values.defaultTemplateCode"
                :options="props.ctx.templateOptions.value"
                :loading="props.ctx.receiverLoading.value"
                @change="changeTemplates"
                @view-preset="handleViewPreset"
              />
            </FormField>
          </template>
        </form.Field>
      </FormSection>

      <!-- 发送时直接指定接收人的场景只显示说明，不提供规则编辑或预览 -->
      <FormSection
        :title="t('page.system.messageScene.section.receivers')"
        :description="scene.explicitReceivers ? t('page.system.messageScene.rule.explicit') : t('page.system.messageScene.rule.mergeHint')"
      >
        <template v-if="!scene.explicitReceivers && authStore.hasPerm('sys:message-scene:preview')" #actions>
          <Button type="button" variant="outline" size="sm" @click="props.ctx.preview.handleOpenDialog()">
            <Eye class="size-4" aria-hidden="true" />
            {{ t('page.system.messageScene.preview.open') }}
          </Button>
        </template>

        <form.Field v-if="!scene.explicitReceivers" name="receiverRules">
          <template #default="{ field }">
            <ReceiverRuleList
              :rules="field.state.value"
              :candidates="toSceneRuleCandidates(scene, channelDict.label)"
              :empty-text="t('page.system.messageScene.rule.empty')"
              :invalid-hint="(count) => t('page.system.messageScene.rule.invalidHint', { count })"
              :options="props.ctx.receiverOptions.value"
              :loading="props.ctx.receiverLoading.value"
              :errors="fieldErrors(field)"
              @change="(v) => field.handleChange(v)"
            />
          </template>
        </form.Field>
      </FormSection>
    </div>

    <MessageScenePreviewDialog
      v-if="scene"
      :preview="props.ctx.preview"
      :scene="scene"
      :rules="values.receiverRules"
      :options="props.ctx.receiverOptions.value"
    />
  </FormSheet>
</template>
