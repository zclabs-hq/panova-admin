<script setup lang="ts">
import type { TransferOption, TransferOptionValue, TreeTransferOption } from '@panova/ui/components/ui-ext/transfer'
import { PageMain, PageTitle } from '@panova/framework/components/page'
import { OptionTransfer, TreeOptionTransfer } from '@panova/ui/components/ui-ext/transfer'
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'

// 穿梭框演示页，含平铺选项和树形选项
defineOptions({ name: 'PlaygroundTransfer' })

const { t } = useI18n()

/** 平铺穿梭框的候选成员，最后一位禁用 */
const USER_OPTIONS: TransferOption[] = [
  {
    value: 'u1',
    label: '张三',
    subLabel: 'zhangsan',
    description: '研发部',
  },
  {
    value: 'u2',
    label: '李四',
    subLabel: 'lisi',
    description: '研发部',
  },
  {
    value: 'u3',
    label: '王五',
    subLabel: 'wangwu',
    description: '产品部',
  },
  {
    value: 'u4',
    label: '赵六',
    subLabel: 'zhaoliu',
    description: '销售部',
  },
  {
    value: 'u5',
    label: '钱七',
    subLabel: 'qianqi',
    description: '财务部',
  },
  {
    value: 'u6',
    label: '孙八',
    subLabel: 'sunba',
    description: '已离职',
    disabled: true,
  },
]

/** 树形穿梭框的组织结构，选父节点等于选中全部下级 */
const ORG_TREE: TreeTransferOption[] = [
  {
    value: 'hq',
    label: '集团总部',
    children: [
      {
        value: 'rd',
        label: '研发中心',
        children: [
          { value: 'rd-fe', label: '前端组' },
          { value: 'rd-be', label: '后端组' },
          { value: 'rd-qa', label: '测试组' },
        ],
      },
      {
        value: 'biz',
        label: '业务中心',
        children: [
          { value: 'biz-sales', label: '销售部' },
          { value: 'biz-ops', label: '运营部' },
        ],
      },
    ],
  },
  {
    value: 'branch',
    label: '华东分公司',
    children: [
      { value: 'branch-sales', label: '销售部' },
      { value: 'branch-finance', label: '财务部' },
    ],
  },
]

/** 平铺穿梭框已选成员 */
const selectedUsers = ref<TransferOptionValue[]>(['u2'])

/** 树形穿梭框已选部门 */
const selectedOrgs = ref<TransferOptionValue[]>(['rd-fe'])
</script>

<template>
  <PageMain :fixed="false" class="col gap-shell">
    <PageTitle :title="t('route.playground.transfer')" :description="t('page.playground.transfer.subtitle')" />

    <!-- 平铺穿梭框：搜索、批量移动与禁用项 -->
    <section class="col gap-base">
      <h2 class="text-title">
        {{ t('page.playground.transfer.flatTitle') }}
      </h2>
      <OptionTransfer
        v-model="selectedUsers"
        :options="USER_OPTIONS"
        :source-title="t('page.playground.transfer.available')"
        :target-title="t('page.playground.transfer.selected')"
        column-min-height="min-h-80"
      />
    </section>

    <!-- 树形穿梭框：按层级展开，选中父节点会带上全部下级 -->
    <section class="col gap-base">
      <h2 class="text-title">
        {{ t('page.playground.transfer.treeTitle') }}
      </h2>
      <TreeOptionTransfer
        v-model="selectedOrgs"
        :tree="ORG_TREE"
        :source-title="t('page.playground.transfer.available')"
        :target-title="t('page.playground.transfer.selected')"
        column-min-height="min-h-80"
      />
    </section>
  </PageMain>
</template>
