<script setup lang="ts">
import { ChevronDown, PinOff, RotateCcw, Rows3, SlidersHorizontal, SquarePen, WandSparkles } from '@lucide/vue'
import {
  DataTableBulkActions,
  DataTableInlineEdit,
  DataTablePagination,
  DataTableRoot,
  DataTableRowActions,
  DataTableRowContextMenu,
  DataTableTable,
  DataTableToolbar,
} from '@panova/framework/components/data-table'
import { PageMain } from '@panova/framework/components/page'
import { formatDateTime } from '@panova/framework/lib/dayjs'
import { OperationLogPeek, OperationLogSheet } from '@panova/framework/mechanisms/operation-log'
import { Button } from '@panova/ui/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@panova/ui/components/ui/card'
import {
  ContextMenuItem,
  ContextMenuSeparator,
} from '@panova/ui/components/ui/context-menu'
import { Label } from '@panova/ui/components/ui/label'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@panova/ui/components/ui/select'
import { Slider } from '@panova/ui/components/ui/slider'
import { Switch } from '@panova/ui/components/ui/switch'
import { Tabs, TabsList, TabsTrigger } from '@panova/ui/components/ui/tabs'
import { cn } from '@panova/ui/lib/cn'
import { BADGE_BASE_CLASS } from '@panova/ui/lib/tone'
import { proxyRefs } from 'vue'
import { useI18n } from 'vue-i18n'
import { usePlaygroundTable } from '../composables/usePlaygroundTable'
import operationLog from '../operation-log'
import {
  getMockCreator,
  getRoleLabel,
  getStatusClass,
  getStatusLabel,
  getUserInitials,
  groupByOptions,
  pageSizeOptions,
  sizeOptions,
} from '../shared'

// 展示表格配置面板与实时预览，演示状态和交互由 usePlaygroundTable 管理
defineOptions({ name: 'PlaygroundTableLab' })

const { t } = useI18n()

/** 将演示状态中的 ref 解包，模板通过 ctx 直接读取属性和调用方法 */
const ctx = proxyRefs(usePlaygroundTable())
</script>

<template>
  <!-- 表格能力试验台：左边配置各种开关，右边实时预览 1000 行数据的表格效果 -->
  <PageMain class="h-full min-h-0 gap-tight overflow-hidden">
    <!-- 顶部指标卡：宽屏下第一张与左侧配置栏同宽，其余三张平分右侧，与下方两栏对齐 -->
    <section class="grid shrink-0 gap-tight md:grid-cols-2 xl:grid-cols-[300px_repeat(3,minmax(0,1fr))]">
      <Card
        v-for="metric in ctx.summaryMetrics"
        :key="metric.key"
        class="gap-tight py-tight"
      >
        <CardHeader class="px-tight pb-0">
          <CardDescription class="text-xs">
            {{ metric.label }}
          </CardDescription>
          <CardTitle class="text-xl leading-none font-semibold">
            {{ metric.value }}
          </CardTitle>
        </CardHeader>
        <CardContent class="px-tight pt-0 text-xs text-muted-foreground">
          {{ metric.helper }}
        </CardContent>
      </Card>
    </section>

    <!-- 主体：左侧配置面板 + 右侧表格预览 -->
    <section class="grid min-h-0 flex-1 gap-tight overflow-hidden xl:grid-cols-[300px_minmax(0,1fr)]">
      <!-- 配置栏隐藏滚动条，滚动条占的宽度会让卡片比上方指标卡窄一截 -->
      <div class="scrollbar-none col min-h-0 gap-tight overflow-y-auto">
        <!-- 左侧：能力配置面板，密度、分组、分页、虚拟滚动和各种开关 -->
        <Card class="gap-tight py-tight">
          <CardHeader class="px-tight pb-0">
            <CardTitle class="row gap-tight text-base">
              <SlidersHorizontal class="size-4" aria-hidden="true" />
              能力配置面板
            </CardTitle>
            <CardDescription>
              集中测试表格的渲染、交互、工具栏与布局能力。
            </CardDescription>
          </CardHeader>

          <CardContent class="col gap-tight px-tight pt-0">
            <div class="col gap-tight">
              <Label class="text-xs leading-normal text-muted-foreground">密度</Label>
              <Tabs v-model="ctx.size">
                <TabsList class="tabs-list-compact w-full">
                  <TabsTrigger
                    v-for="option in sizeOptions"
                    :key="option.value"
                    :value="option.value"
                    class="tabs-trigger-compact flex-1"
                  >
                    {{ option.label }}
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            <div class="grid gap-tight sm:grid-cols-2 xl:grid-cols-1">
              <div class="col gap-tight">
                <Label class="text-xs leading-normal text-muted-foreground">{{ t('page.playground.table.groupBy') }}</Label>
                <Select v-model="ctx.groupBy">
                  <SelectTrigger size="sm" class="w-full">
                    <SelectValue :placeholder="t('fields.selectPlaceholder', { label: t('page.playground.table.groupBy') })" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup class="option-list">
                      <SelectItem
                        v-for="option in groupByOptions"
                        :key="option.value"
                        :value="option.value"
                        class="select-option-state"
                      >
                        {{ option.label }}
                      </SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>

              <div class="col gap-tight">
                <Label class="text-xs leading-normal text-muted-foreground">{{ t('page.playground.table.pageSize') }}</Label>
                <Select v-model="ctx.pageSize">
                  <SelectTrigger size="sm" class="w-full" :disabled="!ctx.isPagination">
                    <SelectValue :placeholder="t('fields.selectPlaceholder', { label: t('page.playground.table.pageSize') })" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup class="option-list">
                      <SelectItem
                        v-for="option in pageSizeOptions"
                        :key="option"
                        :value="option"
                        class="select-option-state"
                      >
                        {{ option }} / 页
                      </SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div class="col gap-tight rounded-lg border bg-muted/20 p-tight">
              <div class="row-between gap-base">
                <div>
                  <p class="text-sm font-medium">
                    虚拟滚动参数
                  </p>
                  <p class="text-caption-muted">
                    建议在 1000 行数据下配合滚动体验一起测试。
                  </p>
                </div>
                <span class="rounded-md border bg-background px-tight py-1 text-caption-muted">
                  {{ ctx.virtualConfig.gt }} / {{ ctx.virtualConfig.overscan }}
                </span>
              </div>

              <div class="col gap-tight">
                <div class="row-between text-caption-muted">
                  <span>启用阈值</span>
                  <span>{{ ctx.virtualConfig.gt }} 行</span>
                </div>
                <Slider v-model="ctx.virtualThreshold" :min="20" :max="300" :step="10" :disabled="!ctx.virtualScroll" />
              </div>

              <div class="col gap-tight">
                <div class="row-between text-caption-muted">
                  <span>Overscan</span>
                  <span>{{ ctx.virtualConfig.overscan }} 行</span>
                </div>
                <Slider v-model="ctx.virtualOverscan" :min="4" :max="30" :step="1" :disabled="!ctx.virtualScroll" />
              </div>
            </div>

            <section
              v-for="group in ctx.toggleGroups"
              :key="group.title"
              class="col gap-tight"
            >
              <div class="row-between gap-base">
                <h3 class="text-title-compact">
                  {{ group.title }}
                </h3>
                <span class="text-caption-muted">
                  {{ group.items.filter(item => item.model.value).length }}/{{ group.items.length }}
                </span>
              </div>

              <div class="col gap-tight">
                <Label
                  v-for="item in group.items"
                  :key="item.key"
                  class="flex cursor-pointer items-start justify-between gap-tight rounded-lg border bg-background p-tight leading-normal transition-colors hover:bg-accent"
                >
                  <div class="col min-w-0 gap-1">
                    <p class="text-sm leading-normal font-medium">{{ item.label }}</p>
                    <p class="text-caption-muted">{{ item.description }}</p>
                  </div>
                  <Switch
                    :model-value="item.model.value"
                    @update:model-value="value => item.model.value = value === true"
                  />
                </Label>
              </div>
            </section>
          </CardContent>
        </Card>

        <!-- 快速实验动作：一键重置、展开前几行、清空置顶 -->
        <Card class="gap-tight py-tight">
          <CardHeader class="px-tight pb-0">
            <CardTitle class="row gap-tight text-base">
              <WandSparkles class="size-4" aria-hidden="true" />
              快速实验动作
            </CardTitle>
            <CardDescription>
              用这些动作快速验证展开、置顶、布局重置、模式恢复与记录页。
            </CardDescription>
          </CardHeader>

          <CardContent class="grid gap-tight px-tight pt-0 sm:grid-cols-2 xl:grid-cols-1">
            <Button variant="outline" size="sm" class="justify-start" @click="ctx.handleResetPlayground">
              <RotateCcw class="size-4" aria-hidden="true" />
              恢复默认配置
            </Button>
            <Button variant="outline" size="sm" class="justify-start" @click="ctx.handleResetTableState">
              <Rows3 class="size-4" aria-hidden="true" />
              重置表格状态
            </Button>
            <Button variant="outline" size="sm" class="justify-start" @click="ctx.handleExpandFirstRows">
              <ChevronDown class="size-4" aria-hidden="true" />
              展开前 3 行详情
            </Button>
            <Button variant="outline" size="sm" class="justify-start" @click="ctx.handleClearPinnedRows">
              <PinOff class="size-4" aria-hidden="true" />
              清空置顶行
            </Button>
            <Button variant="outline" size="sm" class="justify-start" @click="ctx.handleOpenRecord()">
              <SquarePen class="size-4" aria-hidden="true" />
              在记录页新建用户
            </Button>
          </CardContent>
        </Card>
      </div>

      <!-- 右侧：表格预览区 -->
      <div class="col min-h-0 gap-tight overflow-hidden">
        <!-- 状态摘要卡：当前分组、工具栏能力数、已渲染行数等 -->
        <Card class="shrink-0 gap-tight py-tight">
          <CardContent class="grid gap-tight px-tight pt-0 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
            <div class="col min-w-0 gap-1">
              <div class="row flex-wrap gap-tight">
                <h2 class="text-title">
                  DataTable 能力实验台
                </h2>
                <span class="rounded-md border bg-background px-tight py-1 text-caption-muted">
                  过滤后 {{ ctx.table.getFilteredRowModel().rows.length }} 行
                </span>
              </div>
              <p class="text-description-muted">
                在同一页面里切换布局、交互和工具栏能力，观察 1000 行数据下的体验变化。
              </p>
            </div>

            <div class="col min-w-0 gap-tight">
              <div class="row flex-wrap gap-tight">
                <span class="rounded-md border bg-background px-tight py-1 text-caption-muted">
                  当前分组：{{ ctx.activeGroupingLabel }}
                </span>
                <span class="rounded-md border bg-background px-tight py-1 text-caption-muted">
                  工具栏 {{ ctx.toolbarEnabledCount }} 项能力
                </span>
                <span class="rounded-md border bg-background px-tight py-1 text-caption-muted">
                  {{ ctx.paginationModeLabel }}
                </span>
                <span class="rounded-md border bg-background px-tight py-1 text-caption-muted">
                  {{ ctx.visibleModeLabel }}
                </span>
                <span class="rounded-md border bg-background px-tight py-1 text-caption-muted">
                  1000 行演示数据
                </span>
                <span class="rounded-md border bg-background px-tight py-1 text-caption-muted">
                  已渲染 {{ ctx.renderedCount }} 行
                </span>
              </div>

              <div class="rounded-lg border bg-muted/20 p-tight text-description-muted">
                {{ ctx.lastInteraction }}
              </div>
            </div>
          </CardContent>
        </Card>

        <!-- 通过 cell-列ID 插槽覆盖 columns.ts 中对应列的默认渲染 -->
        <Card class="min-h-0 flex-1 gap-tight overflow-hidden py-tight">
          <CardHeader class="px-tight pb-0">
            <div class="flex items-start justify-between gap-tight">
              <div class="col min-w-0 gap-1">
                <CardTitle class="text-base">
                  表格预览
                </CardTitle>
                <CardDescription>
                  顶部信息已收纳，优先保证表格区域完整可见。
                </CardDescription>
              </div>

              <span class="rounded-md border bg-background px-tight py-1 text-caption-muted">
                {{ ctx.table.getFilteredRowModel().rows.length }} / 1000
              </span>
            </div>
          </CardHeader>

          <CardContent class="min-h-0 flex-1 px-tight pb-tight">
            <DataTableRoot
              class="h-full min-h-0"
              :bordered="ctx.hasBorder"
              content-class="h-full"
            >
              <template #toolbar>
                <DataTableToolbar
                  :table="ctx.table"
                  :loading="ctx.isLoading"
                  :show-column-toggle="ctx.showToolbarColumnToggle"
                  :show-clear-filters="ctx.showToolbarClearFilters"
                  :show-toggle-all-expanded="ctx.showToolbarExpandToggle"
                  :show-global-filter="ctx.showGlobalFilter"
                  search-placeholder="搜索姓名、邮箱、团队、角色"
                  :on-refresh="ctx.showToolbarRefresh ? ctx.handleRefresh : undefined"
                />
              </template>

              <DataTableTable
                :table="ctx.table"
                :loading="ctx.isLoading"
                :show-footer="ctx.showFooter"
                :enable-keyboard-navigation="ctx.enableKeyboardNavigation"
                :enable-row-drag="ctx.enableRowDrag"
                :enable-column-drag="ctx.enableColumnDrag"
                :enable-row-context-menu="ctx.enableRowContextMenu"
                :bordered="ctx.hasBorder"
                :striped="ctx.isStriped"
                :size="ctx.size"
                :virtual-scroll="ctx.virtualConfig"
                class="h-full"
                empty-text="没有匹配数据"
                @row-click="row => ctx.handleRowClick(row.original)"
                @row-activate="row => ctx.handleRowActivate(row.original)"
                @refresh="ctx.handleRefresh"
                @update:row-order="ctx.handleRowOrderUpdate"
              >
                <!-- 用户列详情的展开按钮由表格生成 -->
                <template #cell-name="{ row, cell }">
                  <div class="row min-w-0 gap-tight">
                    <div class="row-center size-8 shrink-0 rounded-md bg-muted text-xs font-semibold text-foreground">
                      {{ getUserInitials(row.name) }}
                    </div>

                    <div class="col min-w-0 gap-1">
                      <div class="row flex-wrap gap-tight">
                        <span class="truncate font-medium">{{ row.name }}</span>
                        <OperationLogPeek
                          :id="row.id"
                          :definition="operationLog"
                          :creator="getMockCreator(row)"
                          @view-all="ctx.handleOpenOperations(row)"
                        />
                        <span
                          v-if="cell.row.getIsPinned()"
                          class="rounded-md border bg-background px-1.5 py-0.5 text-caption-muted"
                        >
                          {{ cell.row.getIsPinned() === 'top' ? '顶部置顶' : '底部置顶' }}
                        </span>
                      </div>
                      <p class="truncate text-caption-muted">
                        {{ row.city }} · {{ row.team }}
                      </p>
                    </div>
                  </div>
                </template>

                <template #cell-email="{ row }">
                  <div class="col min-w-0 gap-1">
                    <p class="truncate font-medium">
                      {{ row.email }}
                    </p>
                    <p class="text-caption-muted">
                      最近登录：{{ formatDateTime(row.lastLoginAt) }}
                    </p>
                  </div>
                </template>

                <template #cell-team="{ row }">
                  <div class="col gap-1">
                    <p class="font-medium">
                      {{ row.team }}
                    </p>
                    <p class="text-caption-muted">
                      所在城市：{{ row.city }}
                    </p>
                  </div>
                </template>

                <template #cell-role="{ row }">
                  <span class="text-sm">{{ getRoleLabel(row.role) }}</span>
                </template>

                <template #cell-status="{ row }">
                  <span :class="cn(BADGE_BASE_CLASS, getStatusClass(row.status))">
                    {{ getStatusLabel(row.status) }}
                  </span>
                </template>

                <template #cell-score="{ row }">
                  <DataTableInlineEdit
                    :model-value="row.score"
                    type="number"
                    preview-class="justify-end"
                    @commit="value => ctx.handleScoreCommit(row, value)"
                  />
                </template>

                <template #cell-createdAt="{ row }">
                  <div class="col gap-1">
                    <p class="text-sm">
                      {{ formatDateTime(row.createdAt) }}
                    </p>
                    <p class="text-caption-muted">
                      最近活跃：{{ formatDateTime(row.lastLoginAt) }}
                    </p>
                  </div>
                </template>

                <template #cell-actions="{ row }">
                  <DataTableRowActions :row="row" :actions="ctx.rowActions" />
                </template>

                <!-- 通用详情，批量展开时显示 -->
                <template #expanded-row="{ row }">
                  <div class="col gap-tight rounded-lg border bg-background p-base">
                    <p class="text-label-muted">
                      综合详情 · expanded-row（整表展开 / 程序化展开时显示）
                    </p>
                    <div class="grid gap-base md:grid-cols-2 xl:grid-cols-4">
                      <div class="col gap-1">
                        <p class="text-caption-muted">
                          用户信息
                        </p>
                        <p class="font-medium">
                          {{ row.name }}
                        </p>
                        <p class="text-description-muted">
                          {{ row.email }}
                        </p>
                      </div>
                      <div class="col gap-1">
                        <p class="text-caption-muted">
                          角色与状态
                        </p>
                        <p class="font-medium">
                          {{ getRoleLabel(row.role) }}
                        </p>
                        <p class="text-description-muted">
                          {{ getStatusLabel(row.status) }}
                        </p>
                      </div>
                      <div class="col gap-1">
                        <p class="text-caption-muted">
                          活跃概览
                        </p>
                        <p class="font-medium">
                          登录 {{ row.loginCount }} 次
                        </p>
                        <p class="text-description-muted">
                          待办 {{ row.taskCount }} 项
                        </p>
                      </div>
                      <div class="col gap-tight">
                        <p class="text-caption-muted">
                          详情快捷操作
                        </p>
                        <div class="row flex-wrap gap-tight">
                          <Button variant="outline" size="sm" @click="ctx.handlePinRow(row.id, 'top')">
                            顶部置顶
                          </Button>
                          <Button variant="outline" size="sm" @click="ctx.handlePinRow(row.id, 'bottom')">
                            底部置顶
                          </Button>
                          <Button variant="outline" size="sm" @click="ctx.handlePinRow(row.id, false)">
                            取消置顶
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                </template>

                <!-- 用户列详情 -->
                <template #expanded-name="{ row }">
                  <div class="col gap-tight rounded-lg border bg-background p-base">
                    <p class="text-label-muted">
                      用户档案 · expanded-name（点用户列箭头展开）
                    </p>
                    <div class="grid gap-base md:grid-cols-3">
                      <div class="col gap-1">
                        <p class="text-caption-muted">
                          姓名
                        </p>
                        <p class="font-medium">
                          {{ row.name }}
                        </p>
                      </div>
                      <div class="col gap-1">
                        <p class="text-caption-muted">
                          邮箱
                        </p>
                        <p class="text-description-muted">
                          {{ row.email }}
                        </p>
                      </div>
                      <div class="col gap-1">
                        <p class="text-caption-muted">
                          角色
                        </p>
                        <p class="text-description-muted">
                          {{ getRoleLabel(row.role) }}
                        </p>
                      </div>
                    </div>
                  </div>
                </template>

                <!-- 团队列详情 -->
                <template #expanded-team="{ row }">
                  <div class="col gap-tight rounded-lg border bg-background p-base">
                    <p class="text-label-muted">
                      团队详情 · expanded-team（点团队列箭头展开）
                    </p>
                    <div class="grid gap-base md:grid-cols-3">
                      <div class="col gap-1">
                        <p class="text-caption-muted">
                          团队
                        </p>
                        <p class="font-medium">
                          {{ row.team }}
                        </p>
                      </div>
                      <div class="col gap-1">
                        <p class="text-caption-muted">
                          所在城市
                        </p>
                        <p class="text-description-muted">
                          {{ row.city }}
                        </p>
                      </div>
                      <div class="col gap-1">
                        <p class="text-caption-muted">
                          待办数
                        </p>
                        <p class="text-description-muted">
                          {{ row.taskCount }} 项
                        </p>
                      </div>
                    </div>
                  </div>
                </template>

                <template #context-menu="{ row }">
                  <DataTableRowContextMenu :row="row" :actions="ctx.rowActions" />
                  <ContextMenuSeparator />
                  <ContextMenuItem @select="ctx.handleToggleExpanded(row.id)">
                    {{ ctx.table.getRow(row.id)?.getIsExpanded() ? '折叠详情' : '展开详情' }}
                  </ContextMenuItem>
                  <ContextMenuItem @select="ctx.handlePinRow(row.id, 'top')">
                    置顶到顶部
                  </ContextMenuItem>
                  <ContextMenuItem @select="ctx.handlePinRow(row.id, 'bottom')">
                    置顶到底部
                  </ContextMenuItem>
                  <ContextMenuItem @select="ctx.handlePinRow(row.id, false)">
                    取消置顶
                  </ContextMenuItem>
                </template>
              </DataTableTable>

              <template v-if="ctx.isPagination" #pagination>
                <DataTablePagination :table="ctx.table" :page-sizes="pageSizeOptions" :loading="ctx.isLoading" />
              </template>
            </DataTableRoot>
          </CardContent>
        </Card>
      </div>
    </section>

    <!-- 勾选多行后浮现的批量操作条 -->
    <DataTableBulkActions v-if="ctx.showBulkActions" :table="ctx.table">
      <Button type="button" variant="outline" size="sm" @click="ctx.handleBulkPin('top')">
        批量置顶到顶部
      </Button>
      <Button type="button" variant="outline" size="sm" @click="ctx.handleBulkPin('bottom')">
        批量置顶到底部
      </Button>
      <Button type="button" variant="outline" size="sm" @click="ctx.handleBulkPin(false)">
        取消置顶
      </Button>
    </DataTableBulkActions>

    <!-- 行操作和悬浮卡“查看全部”打开的操作记录 -->
    <OperationLogSheet :ctx="ctx.operationLogSheet" :definition="operationLog" />
  </PageMain>
</template>
