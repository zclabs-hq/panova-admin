<script setup lang="ts">
import type { LogLoginResultValue } from '@panova/framework/enums'
import type { UseLogLoginPageReturn } from '../composables/useLogLoginPage'
import { DataTableFilter } from '@panova/framework/components/data-table'
import { FormDateRangePicker } from '@panova/framework/components/form'
import { useDict } from '@panova/framework/composables/useDict'
import { LOG_RANGE_PRESET_KEYS } from '@panova/framework/constants'
import { DICT_TYPE, LOG_LOGIN_ACTION, LOG_RESULT } from '@panova/framework/enums'
import { InputGroup, InputGroupSelect, InputGroupTextInput } from '@panova/ui/components/ui-ext/input-group'
import { isEnumValue, isOneOf } from '@panova/utils/value'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 登录日志按账号、动作、结果、追踪标识和时间范围筛选
defineOptions({ name: 'LogLoginSearch' })

const props = defineProps<{
  /** 登录日志分页和筛选状态 */
  ctx: UseLogLoginPageReturn
}>()

const { t } = useI18n()

/** 登录日志只有成功、拒绝、失败三种结果，筛选项和搜索值都按它收窄 */
const LOG_LOGIN_RESULTS: readonly LogLoginResultValue[] = [LOG_RESULT.SUCCESS, LOG_RESULT.REJECTED, LOG_RESULT.FAILURE]

/** 登录动作字典 */
const actionDict = useDict(DICT_TYPE.LOG_LOGIN_ACTION)

/** 日志结果字典 */
const resultDict = useDict(DICT_TYPE.LOG_RESULT)

/** 只列出登录日志会出现的结果 */
const resultOptions = computed(() => resultDict.options.value.filter(option => isOneOf(LOG_LOGIN_RESULTS, option.value)))

/** 输入期间编辑、尚未提交的查询条件 */
const { searchParams } = props.ctx

/**
 * 清空动作时不再按登录动作筛选，保留其他条件
 * @param value 下拉选中的动作
 */
function handleActionChange(value: Nullable<string | number | boolean>) {
  props.ctx.updateSearchDraft({
    action: isEnumValue(LOG_LOGIN_ACTION, value)
      ? value
      : undefined,
  })
}

/**
 * 结果下拉的取值收窄为登录日志的结果，清空时不限制
 * @param value 下拉返回的原始值
 */
function handleResultChange(value: Nullable<string | number | boolean | ''>) {
  const result = String(value ?? '')

  props.ctx.updateSearchDraft({
    result: isOneOf(LOG_LOGIN_RESULTS, result)
      ? result
      : '',
  })
}
</script>

<template>
  <DataTableFilter @search="props.ctx.handleSearch" @reset="props.ctx.handleReset">
    <InputGroup :label="t('page.log.login.account')">
      <InputGroupTextInput
        :model-value="searchParams.account ?? ''"
        @update:model-value="value => props.ctx.updateSearchDraft({ account: String(value) })"
        @enter="props.ctx.handleSearch"
      />
    </InputGroup>
    <InputGroup :label="t('page.log.loginAction.title')">
      <InputGroupSelect
        :model-value="searchParams.action ?? ''"
        :options="actionDict.options.value"
        @update:model-value="handleActionChange"
      />
    </InputGroup>
    <InputGroup :label="t('page.log.result.title')">
      <InputGroupSelect
        :model-value="searchParams.result"
        :options="resultOptions"
        @update:model-value="handleResultChange"
      />
    </InputGroup>
    <InputGroup :label="t('page.log.traceId')">
      <InputGroupTextInput
        :model-value="searchParams.traceId ?? ''"
        @update:model-value="value => props.ctx.updateSearchDraft({ traceId: String(value) })"
        @enter="props.ctx.handleSearch"
      />
    </InputGroup>
    <InputGroup :label="t('page.log.timeRange')" class="xl:col-span-3">
      <FormDateRangePicker
        :model-value="props.ctx.timeRange.value"
        value-kind="DATETIME"
        variant="group"
        :preset-keys="[...LOG_RANGE_PRESET_KEYS]"
        @update:model-value="props.ctx.setTimeRange"
      />
    </InputGroup>
  </DataTableFilter>
</template>
