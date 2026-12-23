<script setup lang="ts">
import type { FileUploadSettingResult } from '@panova/framework/service/api'
import type { UseSettingCenterReturn } from '../../composables/useSettingCenter'
import { SettingField, SettingItemCard, SettingNumberField } from '@panova/framework/components/setting'
import { SETTING_DEFINITION_TYPE } from '@panova/framework/enums'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { Switch } from '@panova/ui/components/ui/switch'
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

/** 文件上传设置接收的参数 */
interface Props {
  /** 系统设置提供的编辑草稿和更新方法 */
  ctx: UseSettingCenterReturn
}

// 配置上传大小、扩展名白名单、分享期限、缩略图和打包下载上限
defineOptions({ name: 'FileUploadSettingPanel' })

const props = defineProps<Props>()

const { t } = useI18n()

/** 扩展名的合法格式，与后端校验一致 */
const EXTENSION_PATTERN = /^[a-z0-9]{1,16}$/

/** 暂存扩展名输入内容，失去焦点或按回车时整理并更新设置草稿 */
const extensionText = ref('')

watch(
  () => props.ctx.draft.value?.fileUploadPolicy.allowedExtensions,
  (extensions) => {
    extensionText.value = (extensions ?? []).join(', ')
  },
  { immediate: true },
)

/**
 * 修改系统设置的上传规则草稿，字段类型决定可传入的值，保存由系统设置统一处理
 * @param key 要更新的字段
 * @param value 与字段匹配的取值
 */
function updateFileUpload<TKey extends keyof FileUploadSettingResult>(key: TKey, value: FileUploadSettingResult[TKey]) {
  props.ctx.updateField(SETTING_DEFINITION_TYPE.FILE_UPLOAD_POLICY, view => view.fileUploadPolicy, key, value)
}

/**
 * 整理扩展名文本：按逗号、空格分隔，去掉开头的点并转为小写，丢弃格式不正确的项并去重
 * @param text 输入框文本
 * @returns 扩展名列表
 */
function parseExtensions(text: string): string[] {
  return [
    ...new Set(text.split(/[\s,，]+/)
      .map(item => item.trim().replace(/^\.+/, '').toLowerCase())
      .filter(item => EXTENSION_PATTERN.test(item))),
  ]
}

/** 整理扩展名并更新设置草稿，输入框按逗号分隔显示 */
function commitExtensions() {
  const extensions = parseExtensions(extensionText.value)

  updateFileUpload('allowedExtensions', extensions)
  extensionText.value = extensions.join(', ')
}
</script>

<template>
  <SettingItemCard
    v-if="props.ctx.draft.value"
    :title="t('page.system.setting.meta.group.system_file_upload.label')"
    :description="t('page.system.setting.meta.group.system_file_upload.desc')"
    :setting-key="SETTING_DEFINITION_TYPE.FILE_UPLOAD_POLICY"
    :override-state="props.ctx.overrideState.value"
    :revert-disabled="props.ctx.saving.value"
    @revert="props.ctx.revertActiveSetting"
  >
    <div class="col">
      <SettingField
        v-slot="{ editable, control }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.FILE_UPLOAD_POLICY"
        field="allowedExtensions"
        :label="t('page.system.setting.meta.field.system_file_upload.allowedExtensions')"
        :help="t('page.system.setting.meta.fieldDesc.system_file_upload.allowedExtensions')"
      >
        <TextInput
          v-bind="control"
          v-model="extensionText"
          class="w-full min-w-0"
          :clearable="false"
          :disabled="!editable"
          @blur="commitExtensions"
          @keydown.enter="commitExtensions"
        />
      </SettingField>

      <SettingField
        v-slot="{ editable }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.FILE_UPLOAD_POLICY"
        field="maxSizeMb"
        :label="t('page.system.setting.meta.field.system_file_upload.maxSizeMb')"
        :help="t('page.system.setting.meta.fieldDesc.system_file_upload.maxSizeMb')"
      >
        <SettingNumberField
          :model-value="props.ctx.draft.value.fileUploadPolicy.maxSizeMb"
          :min="1"
          :max="1024"
          :disabled="!editable"
          @update:model-value="value => updateFileUpload('maxSizeMb', value)"
        />
      </SettingField>

      <SettingField
        v-slot="{ editable }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.FILE_UPLOAD_POLICY"
        field="maxShareDays"
        :label="t('page.system.setting.meta.field.system_file_upload.maxShareDays')"
        :help="t('page.system.setting.meta.fieldDesc.system_file_upload.maxShareDays')"
      >
        <SettingNumberField
          :model-value="props.ctx.draft.value.fileUploadPolicy.maxShareDays"
          :min="1"
          :max="365"
          :disabled="!editable"
          @update:model-value="value => updateFileUpload('maxShareDays', value)"
        />
      </SettingField>

      <SettingField
        v-slot="{ editable }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.FILE_UPLOAD_POLICY"
        field="thumbnailEnabled"
        :label="t('page.system.setting.meta.field.system_file_upload.thumbnailEnabled')"
        :help="t('page.system.setting.meta.fieldDesc.system_file_upload.thumbnailEnabled')"
      >
        <Switch
          :model-value="props.ctx.draft.value.fileUploadPolicy.thumbnailEnabled"
          :disabled="!editable"
          @update:model-value="value => updateFileUpload('thumbnailEnabled', value)"
        />
      </SettingField>

      <SettingField
        v-slot="{ editable }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.FILE_UPLOAD_POLICY"
        field="zipMaxFiles"
        :label="t('page.system.setting.meta.field.system_file_upload.zipMaxFiles')"
        :help="t('page.system.setting.meta.fieldDesc.system_file_upload.zipMaxFiles')"
      >
        <SettingNumberField
          :model-value="props.ctx.draft.value.fileUploadPolicy.zipMaxFiles"
          :min="1"
          :max="1000"
          :disabled="!editable"
          @update:model-value="value => updateFileUpload('zipMaxFiles', value)"
        />
      </SettingField>

      <SettingField
        v-slot="{ editable }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.FILE_UPLOAD_POLICY"
        field="zipMaxSizeMb"
        :label="t('page.system.setting.meta.field.system_file_upload.zipMaxSizeMb')"
        :help="t('page.system.setting.meta.fieldDesc.system_file_upload.zipMaxSizeMb')"
      >
        <SettingNumberField
          :model-value="props.ctx.draft.value.fileUploadPolicy.zipMaxSizeMb"
          :min="1"
          :max="10240"
          :disabled="!editable"
          @update:model-value="value => updateFileUpload('zipMaxSizeMb', value)"
        />
      </SettingField>
    </div>
  </SettingItemCard>
</template>
