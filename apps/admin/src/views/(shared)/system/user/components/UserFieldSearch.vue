<script setup lang="ts">
import type { UserSearchField } from '../shared/user-field-search'
import { InputGroupSelect, InputGroupTextInput } from '@panova/ui/components/ui-ext/input-group'
import { InputGroup } from '@panova/ui/components/ui/input-group'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

/** 搜索输入仅通知外层提交，不自行查询 */
interface Emits {
  /** 用户在输入框按下回车 */
  enter: []
}

// 用户单字段搜索输入：输入框组左侧为字段下拉，右侧为增强输入框
defineOptions({ name: 'UserFieldSearch' })

const props = withDefaults(defineProps<{
  /** 与其他筛选控件并排时使用紧凑布局 */
  compact?: boolean
}>(), {
  compact: false,
})

const emit = defineEmits<Emits>()

/** 当前选中的搜索字段 */
const field = defineModel<UserSearchField>('field', { default: 'account' })

/** 原始搜索输入词，提交时再由页面同步到查询参数 */
const value = defineModel<string>('value', { default: '' })

const { t } = useI18n()

/** 搜索字段与语言键的对应关系 */
const searchFieldLabelMap = {
  account: 'fields.account',
  realName: 'fields.realName',
  phone: 'fields.phone',
} satisfies Record<UserSearchField, string>

/** 下拉选项，随界面语言切换同步更新 */
const fieldOptions = computed((): { value: UserSearchField, label: string }[] => [
  {
    value: 'account',
    label: t('fields.account'),
  },
  {
    value: 'realName',
    label: t('fields.realName'),
  },
  {
    value: 'phone',
    label: t('fields.phone'),
  },
])

/** 提示当前搜索字段的输入框占位文案 */
const placeholder = computed(() =>
  t('fields.inputPlaceholder', {
    label: t(searchFieldLabelMap[field.value]),
  }),
)
</script>

<template>
  <InputGroup :class="props.compact ? 'w-100 max-w-full shrink-0' : 'flex-1'">
    <InputGroupSelect
      v-model="field"
      variant="field"
      :aria-label="t('advancedFilter.selectField')"
      class="w-32"
      :options="fieldOptions"
      :clearable="false"
    />
    <InputGroupTextInput
      v-model="value"
      :placeholder="placeholder"
      @enter="emit('enter')"
    />
  </InputGroup>
</template>
