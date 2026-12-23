<script setup lang="ts">
import type { ReceiverRuleDraft } from '@panova/framework/mechanisms/receiver-rule'
import type { MessageContactParams, MessageSceneResult, UserContextOptionsResult } from '@panova/framework/service/api'
import type { UseMessageScenePreviewReturn } from '../composables/useMessageScenePreview'
import { FormDialog, FormField, FormGrid, FormSection } from '@panova/framework/components/form'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, RECEIVER_OPERATOR } from '@panova/framework/enums'
import { flattenDeptTreeWithOrg, toMemberOption } from '@panova/framework/mechanisms/receiver-rule'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { flattenNamedTreeOptions, toNamedPathOptions } from '@panova/utils/tree'
import { toOptionalText } from '@panova/utils/value'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 根据模拟业务数据和编辑中的规则预览接收人，结果不保存
defineOptions({ name: 'MessageScenePreviewDialog' })

const props = defineProps<Props>()

interface Props {
  /** 预览状态 */
  preview: UseMessageScenePreviewReturn
  /** 场景 */
  scene: MessageSceneResult
  /** 编辑中的规则 */
  rules: ReceiverRuleDraft[]
  /** 工作区的组织、部门和成员 */
  options?: UserContextOptionsResult
}

const { t } = useI18n()

/** 消息渠道字典 */
const channelDict = useDict(DICT_TYPE.MESSAGE_CHANNEL)

/** 模拟数据 */
const sample = props.preview.sample

/** 成员下拉项 */
const userOptions = computed(() => (props.options?.leaderCandidates ?? []).map(toMemberOption))

/** 需要模拟选择的业务相关人类型，操作人单独填写 */
const relatedFields = computed(() => props.scene.relatedUsers.filter(item => item.code !== RECEIVER_OPERATOR))

/** 组织下拉项 */
const orgOptions = computed(() => flattenNamedTreeOptions(props.options?.orgTree ?? []))

/** 部门下拉项 */
const deptOptions = computed(() => toNamedPathOptions(flattenDeptTreeWithOrg(props.options?.deptTree, props.options?.orgTree)))

/**
 * 修改某个外部联系人的字段
 *
 * @param code 联系人编码
 * @param patch 要覆盖的字段
 */
function handleContact(code: string, patch: Partial<MessageContactParams>) {
  sample.value.contacts = {
    ...sample.value.contacts,
    [code]: {
      ...sample.value.contacts[code],
      ...patch,
    },
  }
}

/**
 * 某个外部联系人地址的格式错误
 *
 * @param code 联系人编码
 * @param key 邮箱或手机号
 * @returns 错误文案，没有错误时为空数组
 */
function errorsOf(code: string, key: 'email' | 'phone'): string[] {
  const error = props.preview.sampleErrors.value[`${code}.${key}`]

  return error
    ? [error]
    : []
}

/** 用当前规则和模拟数据发起预览 */
function handlePreview() {
  void props.preview.handleSubmit(props.scene.sceneCode, props.rules)
}
</script>

<template>
  <FormDialog
    :open="props.preview.open.value"
    :title="t('page.system.messageScene.preview.title')"
    :description="t('page.system.messageScene.preview.description')"
    width="xl"
    :loading="props.preview.pending.value"
    :ok-text="t('page.system.messageScene.preview.run')"
    :cancel-text="t('common.close')"
    @update:open="open => !open && props.preview.handleCloseDialog()"
    @submit="handlePreview"
  >
    <div class="col gap-loose">
      <FormSection :title="t('page.system.messageScene.preview.sample')">
        <FormGrid>
          <FormField v-slot="{ control }" :label="t('page.system.messageScene.rule.operator')">
            <OptionSelect
              v-bind="control"
              :model-value="sample.operatorId ?? ''"
              :options="userOptions"
              clearable
              :placeholder="t('fields.selectPlaceholder', { label: t('page.system.messageScene.rule.operator') })"
              @update:model-value="(v) => sample.operatorId = toOptionalText(v)"
            />
          </FormField>
          <FormField v-for="item in relatedFields" :key="item.code" v-slot="{ control }" :label="item.name">
            <OptionSelect
              v-bind="control"
              multiple
              :model-value="sample.related[item.code] ?? []"
              :options="userOptions"
              clearable
              :placeholder="t('fields.selectPlaceholder', { label: item.name })"
              @update:model-value="(v) => sample.related = { ...sample.related, [item.code]: v.map(String) }"
            />
          </FormField>
          <FormField v-if="props.scene.providesAnchorOrg" v-slot="{ control }" :label="t('page.system.messageScene.preview.anchorOrg')">
            <OptionSelect
              v-bind="control"
              :model-value="sample.anchorOrgId ?? ''"
              :options="orgOptions"
              clearable
              :placeholder="t('fields.selectPlaceholder', { label: t('page.system.messageScene.preview.anchorOrg') })"
              @update:model-value="(v) => sample.anchorOrgId = toOptionalText(v)"
            />
          </FormField>
          <FormField v-if="props.scene.providesAnchorDept" v-slot="{ control }" :label="t('page.system.messageScene.preview.anchorDept')">
            <OptionSelect
              v-bind="control"
              :model-value="sample.anchorDeptId ?? ''"
              :options="deptOptions"
              clearable
              :placeholder="t('fields.selectPlaceholder', { label: t('page.system.messageScene.preview.anchorDept') })"
              @update:model-value="(v) => sample.anchorDeptId = toOptionalText(v)"
            />
          </FormField>
        </FormGrid>
        <FormGrid v-for="item in props.scene.contacts" :key="item.code">
          <FormField
            v-slot="{ control }"
            :label="t('page.system.messageScene.preview.contactEmail', { name: item.name })"
            :errors="errorsOf(item.code, 'email')"
          >
            <TextInput
              v-bind="control"
              :model-value="sample.contacts[item.code]?.email ?? ''"
              :placeholder="t('fields.inputPlaceholder', { label: t('page.system.messageScene.preview.contactEmail', { name: item.name }) })"
              @update:model-value="(v) => handleContact(item.code, { email: toOptionalText(v) })"
            />
          </FormField>
          <FormField
            v-slot="{ control }"
            :label="t('page.system.messageScene.preview.contactPhone', { name: item.name })"
            :errors="errorsOf(item.code, 'phone')"
          >
            <TextInput
              v-bind="control"
              :model-value="sample.contacts[item.code]?.phone ?? ''"
              :placeholder="t('fields.inputPlaceholder', { label: t('page.system.messageScene.preview.contactPhone', { name: item.name }) })"
              @update:model-value="(v) => handleContact(item.code, { phone: toOptionalText(v) })"
            />
          </FormField>
        </FormGrid>
      </FormSection>

      <FormSection v-if="props.preview.result.value" :title="t('page.system.messageScene.preview.result')">
        <div class="col gap-base text-sm">
          <div class="col gap-tight">
            <span class="font-medium">{{ t('page.system.messageScene.preview.users', { count: props.preview.result.value.users.length }) }}</span>
            <p v-if="props.preview.result.value.users.length === 0" class="text-muted-foreground">
              {{ t('page.system.messageScene.preview.none') }}
            </p>
            <div v-else class="row flex-wrap gap-tight">
              <span v-for="user in props.preview.result.value.users" :key="user.id" class="rounded-md border px-tight py-0.5 text-xs">
                {{ user.name }}
              </span>
            </div>
          </div>

          <div class="col gap-tight">
            <span class="font-medium">{{ t('page.system.messageScene.preview.externals', { count: props.preview.result.value.externals.length }) }}</span>
            <p v-if="props.preview.result.value.externals.length === 0" class="text-muted-foreground">
              {{ t('page.system.messageScene.preview.none') }}
            </p>
            <ul v-else class="col gap-1">
              <li v-for="(item, index) in props.preview.result.value.externals" :key="index" class="row-inline gap-tight text-xs">
                <span class="text-muted-foreground">{{ channelDict.label(item.channel) }}</span>
                <span class="font-mono">{{ item.mask }}</span>
                <span v-if="item.name">{{ item.name }}</span>
              </li>
            </ul>
          </div>

          <div v-if="props.preview.result.value.issues.length > 0" class="col gap-tight">
            <span class="font-medium text-destructive">{{ t('page.system.messageScene.preview.issues') }}</span>
            <ul class="col gap-1 text-xs">
              <li v-for="(issue, index) in props.preview.result.value.issues" :key="index">
                <span v-if="issue.position" class="text-muted-foreground">{{ t('page.system.messageScene.preview.rulePosition', { position: issue.position }) }}</span>
                {{ issue.message }}
              </li>
            </ul>
          </div>
        </div>
      </FormSection>
    </div>
  </FormDialog>
</template>
