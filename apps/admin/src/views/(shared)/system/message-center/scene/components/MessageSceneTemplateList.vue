<script setup lang="ts">
import type { MessageSceneResult, MessageTemplateOptionResult } from '@panova/framework/service/api'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import { Eye, X } from '@lucide/vue'
import { sourceTagClass } from '@panova/framework/components/message'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { Label } from '@panova/ui/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@panova/ui/components/ui/radio-group'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 场景关联的模板：预置模板始终可用，可以打开查看，其余为关联的模板，单选其中一份作为默认模板；租户未单独设置时只读显示平台的关联；已保存的关联不再满足场景时标出原因
defineOptions({ name: 'MessageSceneTemplateList' })

const props = defineProps<Props>()

const emit = defineEmits<{
  /** 修改后的关联模板编码和默认模板编码，默认模板为空串表示预置模板 */
  change: [templateCodes: string[], defaultTemplateCode: string]
  /** 查看预置模板 */
  viewPreset: [template: MessageTemplateOptionResult]
}>()

interface Props {
  /** 编辑中的场景，沿用平台时从这里读取平台的关联 */
  scene: MessageSceneResult
  /** 关联的模板编码，为 null 表示沿用平台的关联 */
  templateCodes: Nullable<string[]>
  /** 默认模板编码，空串表示预置模板 */
  defaultTemplateCode: string
  /** 可关联的模板 */
  options: MessageTemplateOptionResult[]
  /** 可选模板读取中 */
  loading?: boolean
}

const { t } = useI18n()

/** 是否沿用平台的关联 */
const inherited = computed(() => props.templateCodes == null)

/** 预置模板的编码，单选框里代表预置模板 */
const presetCode = computed(() => props.scene.presetTemplateCode ?? '')

/** 预置模板，可选模板读取完成前为空 */
const presetOption = computed(() => props.options.find(item => item.code === presetCode.value))

/** 显示的模板：沿用平台时为平台的关联，否则为编辑中的关联 */
const rows = computed(() => (props.templateCodes ?? (props.scene.templateInherited
  ? props.scene.templateCodes
  : []))
  .map(code => ({
    code,
    option: props.options.find(item => item.code === code),
  })))

/** 显示的默认模板编码，单选框的值 */
const defaultValue = computed(() => {
  // 沿用平台时显示平台的默认模板
  const value = inherited.value
    ? (props.scene.defaultTemplateCode ?? '')
    : props.defaultTemplateCode

  return value === ''
    ? presetCode.value
    : value
})

/** 不满足场景要求的模板，键为模板编码，值为原因 */
const issueReasons = computed(() => new Map(props.scene.templateIssues.map(issue => [issue.templateCode, issue.reason])))

/** 列表下方逐条说明不满足的原因，名称取可选模板，读取完成前显示编码 */
const issueLines = computed(() => props.scene.templateIssues.map(issue => t('page.system.messageScene.template.issue', {
  name: props.options.find(item => item.code === issue.templateCode)?.name ?? issue.templateCode,
  reason: issue.reason,
})))

/** 还可以关联的模板，预置模板始终可用，不再列出 */
const addOptions = computed<SelectOption<string>[]>(() => props.options
  .filter(item => item.code !== presetCode.value && !(props.templateCodes ?? []).includes(item.code))
  .map(item => ({
    value: item.code,
    label: item.name,
    hint: item.platform
      ? t('page.system.messageScene.template.platform')
      : undefined,
    searchText: `${item.name} ${item.code}`,
  })))

/**
 * 关联一份模板，排在已关联的模板之后
 *
 * @param value 选择器的新值
 */
function handleAdd(value: unknown) {
  if (typeof value === 'string' && value !== '' && props.templateCodes) {
    emit('change', [...props.templateCodes, value], props.defaultTemplateCode)
  }
}

/**
 * 取消关联；取消的是默认模板时改回预置模板
 *
 * @param code 模板编码
 */
function handleRemove(code: string) {
  if (props.templateCodes) {
    emit('change', props.templateCodes.filter(item => item !== code), props.defaultTemplateCode === code
      ? ''
      : props.defaultTemplateCode)
  }
}

/**
 * 选择默认模板
 *
 * @param value 单选框的值
 */
function handleDefault(value: unknown) {
  if (props.templateCodes && typeof value === 'string') {
    emit('change', props.templateCodes, value === presetCode.value
      ? ''
      : value)
  }
}
</script>

<template>
  <div class="col gap-base">
    <p v-if="inherited" class="text-description-muted">
      {{ props.scene.templateInherited ? t('page.system.messageScene.template.inherited') : t('page.system.messageScene.template.inheritAfterSave') }}
    </p>
    <RadioGroup
      :model-value="defaultValue"
      :disabled="inherited"
      :aria-label="t('page.system.messageScene.template.default')"
      class="col gap-0 rounded-md border px-base"
      @update:model-value="handleDefault"
    >
      <div class="row-between gap-tight border-b py-tight last:border-b-0">
        <Label class="min-w-0 cursor-pointer gap-tight leading-normal font-normal">
          <RadioGroupItem :value="presetCode" />
          <span class="truncate">{{ presetOption?.name ?? presetCode }}</span>
          <span :class="[BADGE_BASE_CLASS, sourceTagClass(false)]">
            {{ t('page.system.messageScene.template.preset') }}
          </span>
          <span v-if="issueReasons.has(presetCode)" :class="[BADGE_BASE_CLASS, TONE_CLASS.warning]" :title="issueReasons.get(presetCode)">
            {{ t('page.system.messageScene.template.incompatible') }}
          </span>
        </Label>
        <div class="row-inline gap-tight">
          <span v-if="defaultValue === presetCode" :class="[BADGE_BASE_CLASS, sourceTagClass(true)]">
            {{ t('page.system.messageScene.template.defaultMark') }}
          </span>
          <ActionIconButton v-if="presetOption" :label="t('common.view')" @click="emit('viewPreset', presetOption)">
            <Eye aria-hidden="true" />
          </ActionIconButton>
        </div>
      </div>
      <div
        v-for="row in rows"
        :key="row.code"
        class="row-between gap-tight border-b py-tight last:border-b-0"
      >
        <Label class="min-w-0 cursor-pointer gap-tight leading-normal font-normal">
          <RadioGroupItem :value="row.code" />
          <span class="truncate" :class="row.option ? undefined : 'text-destructive'">
            {{ row.option?.name ?? t('page.system.messageScene.template.missing', { code: row.code }) }}
          </span>
          <span v-if="row.option?.platform" :class="[BADGE_BASE_CLASS, sourceTagClass(false)]">
            {{ t('page.system.messageScene.template.platform') }}
          </span>
          <span v-if="row.option && issueReasons.has(row.code)" :class="[BADGE_BASE_CLASS, TONE_CLASS.warning]" :title="issueReasons.get(row.code)">
            {{ t('page.system.messageScene.template.incompatible') }}
          </span>
        </Label>
        <div class="row-inline gap-tight">
          <span v-if="defaultValue === row.code" :class="[BADGE_BASE_CLASS, sourceTagClass(true)]">
            {{ t('page.system.messageScene.template.defaultMark') }}
          </span>
          <ActionIconButton
            v-if="!inherited"
            :label="t('page.system.messageScene.template.unlink')"
            @click="handleRemove(row.code)"
          >
            <X aria-hidden="true" />
          </ActionIconButton>
        </div>
      </div>
    </RadioGroup>
    <ul v-if="issueLines.length > 0" class="col gap-tight text-sm text-warning">
      <li v-for="line in issueLines" :key="line">
        {{ line }}
      </li>
    </ul>
    <OptionSelect
      v-if="!inherited"
      class="w-72 max-w-full"
      model-value=""
      :options="addOptions"
      :loading="props.loading"
      :placeholder="t('page.system.messageScene.template.link')"
      :aria-label="t('page.system.messageScene.template.link')"
      @update:model-value="handleAdd"
    />
  </div>
</template>
