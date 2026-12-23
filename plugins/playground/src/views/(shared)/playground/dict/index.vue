<script setup lang="ts">
import type { SelectOptionValue } from '@panova/ui/components/ui-ext/select'
import { PageMain, PageTitle } from '@panova/framework/components/page'
import { useDict } from '@panova/framework/composables/useDict'
import { COMMON_STATUS, DICT_TYPE } from '@panova/framework/enums'
import { renderDictBadge } from '@panova/framework/lib/dict'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'

// 字典与枚举演示页，含字典徽标、字典下拉和前端枚举
defineOptions({ name: 'PlaygroundDict' })

const { t } = useI18n()

/** 启停状态字典，徽标示例 */
const statusDict = useDict(DICT_TYPE.COMMON_STATUS)

/** 性别字典，单选下拉示例 */
const genderDict = useDict(DICT_TYPE.USER_GENDER)

/** 菜单类型字典，多选下拉示例 */
const menuTypeDict = useDict(DICT_TYPE.MENU_TYPE)

/** 参与演示的后端字典，徽标配色取自字典项的 color 字段 */
const badgeDicts = [
  {
    code: DICT_TYPE.COMMON_STATUS,
    dict: statusDict,
  },
  { code: DICT_TYPE.USER_GENDER, dict: genderDict },
  { code: DICT_TYPE.MENU_TYPE, dict: menuTypeDict },
  {
    code: DICT_TYPE.ORG_TYPE,
    dict: useDict(DICT_TYPE.ORG_TYPE),
  },
]

/** 单选下拉的当前值 */
const gender = ref<Nullable<SelectOptionValue | ''>>('')

/** 多选下拉的当前值 */
const menuTypes = ref<SelectOptionValue[]>([])

/** 枚举绑定字典生成的筛选项 */
const taskStatusOptions = useDict(DICT_TYPE.TASK_STATUS).options

/** 枚举单选的当前值 */
const taskStatus = ref<Nullable<SelectOptionValue | ''>>('')
</script>

<template>
  <PageMain :fixed="false" class="col gap-shell">
    <PageTitle :title="t('route.playground.dict')" :description="t('page.playground.dict.subtitle')" />

    <!-- 字典徽标：每行一个字典，列出全部字典项 -->
    <section class="col gap-base">
      <h2 class="text-title">
        {{ t('page.playground.dict.badgeTitle') }}
      </h2>
      <div class="col divide-y rounded-lg border">
        <div
          v-for="entry in badgeDicts"
          :key="entry.code"
          class="grid gap-tight px-base py-tight sm:grid-cols-[14rem_1fr] sm:items-center sm:gap-base"
        >
          <code class="font-mono text-description-muted">{{ entry.code }}</code>
          <div class="row flex-wrap gap-1">
            <component
              :is="renderDictBadge(entry.dict, item.value)"
              v-for="item in entry.dict.options.value"
              :key="item.value"
            />
          </div>
        </div>
      </div>
    </section>

    <!-- 字典下拉：options 直接传入 OptionSelect -->
    <section class="col gap-base">
      <h2 class="text-title">
        {{ t('page.playground.dict.selectTitle') }}
      </h2>
      <div class="grid gap-base sm:grid-cols-2 lg:grid-cols-3">
        <div class="col gap-tight">
          <span class="text-label-muted">{{ t('page.playground.dict.singleSelect') }}</span>
          <OptionSelect v-model="gender" :options="genderDict.options.value" search-mode="none" clearable />
        </div>
        <div class="col gap-tight">
          <span class="text-label-muted">{{ t('page.playground.dict.multipleSelect') }}</span>
          <OptionSelect v-model="menuTypes" multiple :options="menuTypeDict.options.value" clearable />
        </div>
      </div>
    </section>

    <!-- 后端枚举：判断用生成的枚举，选项和文案取绑定的字典 -->
    <section class="col gap-base">
      <h2 class="text-title">
        {{ t('page.playground.dict.enumTitle') }}
      </h2>
      <div class="grid gap-base sm:grid-cols-2 lg:grid-cols-3">
        <div class="col gap-tight">
          <span class="text-label-muted">{{ t('page.playground.dict.enumSelect') }}</span>
          <OptionSelect v-model="taskStatus" :options="taskStatusOptions" clearable />
        </div>
        <div class="col gap-tight">
          <span class="text-label-muted">{{ t('page.playground.dict.statusBadge') }}</span>
          <div class="row min-h-control gap-1">
            <component :is="renderDictBadge(statusDict, COMMON_STATUS.ENABLED)" />
            <component :is="renderDictBadge(statusDict, COMMON_STATUS.DISABLED)" />
          </div>
        </div>
      </div>
      <p class="rounded-md bg-muted/50 px-base py-tight text-caption-muted">
        {{ t('page.playground.dict.enumNote') }}
      </p>
    </section>
  </PageMain>
</template>
