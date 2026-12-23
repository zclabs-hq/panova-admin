<script setup lang="ts">
import type { UseSettingCenterReturn } from '../../composables/useSettingCenter'
import { PREFERENCE_SECTIONS } from '@panova/framework/components/preferences'
import { SettingItemCard } from '@panova/framework/components/setting'
import { SETTING_DEFINITION_TYPE } from '@panova/framework/enums'
import { getKeys } from '@panova/utils/object'
import { useI18n } from 'vue-i18n'
import SettingSection from '../SettingSection.vue'

/** 平台或租户默认偏好由共享系统设置持有草稿 */
interface Props {
  /** 当前设置层的草稿与更新方法 */
  ctx: UseSettingCenterReturn
}

// 复用偏好控件编辑平台或租户默认值，变更先存草稿，保存后生效
defineOptions({ name: 'UserPreferencePanel' })

const props = defineProps<Props>()

const { t } = useI18n()

/**
 * 该偏好字段在当前配置层是否显示
 *
 * @param key 偏好字段名
 * @returns 是否显示该字段
 */
function fieldVisible(key: string): boolean {
  return props.ctx.fieldVisible(SETTING_DEFINITION_TYPE.USER_PREFERENCE, key)
}

/**
 * 该偏好字段在当前配置层是否允许编辑
 *
 * @param key 偏好字段名
 * @returns 是否允许编辑该字段
 */
function fieldEditable(key: string): boolean {
  return props.ctx.fieldEditable(SETTING_DEFINITION_TYPE.USER_PREFERENCE, key)
}

/**
 * 该偏好字段在当前配置层是否只读（能看到但不可改）
 *
 * @param key 偏好字段名
 * @returns 是否只读
 */
function fieldReadonly(key: string): boolean {
  return props.ctx.fieldReadonly(SETTING_DEFINITION_TYPE.USER_PREFERENCE, key)
}

/**
 * 分区至少有一个可见字段时才渲染
 * 租户视角下整组被平台隐藏时，分区标题也不显示
 *
 * @param keys 分区包含的字段名列表
 * @returns 是否渲染该分区
 */
function sectionVisible(keys: (keyof App.AppSettings)[]): boolean {
  return keys.some(fieldVisible)
}

/**
 * 逐字段更新系统默认偏好草稿，保存后提交，不修改管理员个人偏好
 *
 * @param patch 本次改动的字段，如 { colorScheme: 'zinc' }
 */
function applyPatch(patch: Partial<App.AppSettings>) {
  for (const key of getKeys(patch))
    applyOne(patch, key)
}

/**
 * 把 patch 里的一个字段写进草稿
 * 用泛型让字段名和取值共享同一个类型参数，保证写进去的值类型和字段对得上
 *
 * @param patch 本次改动的字段集合
 * @param key 要写入的字段名
 */
function applyOne<K extends keyof App.AppSettings>(patch: Partial<App.AppSettings>, key: K) {
  const value = patch[key]

  if (value !== undefined)
    props.ctx.updateField<App.AppSettings, K>(SETTING_DEFINITION_TYPE.USER_PREFERENCE, view => view.userPreference, key, value)
}
</script>

<template>
  <SettingItemCard
    v-if="props.ctx.draft.value"
    :title="t('page.system.setting.meta.group.system_user_preference.label')"
    :description="t('page.system.setting.meta.group.system_user_preference.desc')"
    :setting-key="SETTING_DEFINITION_TYPE.USER_PREFERENCE"
    :override-state="props.ctx.overrideState.value"
    :revert-disabled="props.ctx.saving.value"
    @revert="props.ctx.revertActiveSetting"
  >
    <div class="divided-list">
      <template v-for="section in PREFERENCE_SECTIONS" :key="section.titleKey">
        <SettingSection v-if="sectionVisible(section.fields)" :title="t(section.titleKey)">
          <component
            :is="section.component"
            :settings="props.ctx.draft.value.userPreference"
            :field-visible="fieldVisible"
            :field-editable="fieldEditable"
            :field-readonly="fieldReadonly"
            @update="applyPatch"
          />
        </SettingSection>
      </template>
    </div>
  </SettingItemCard>
</template>
