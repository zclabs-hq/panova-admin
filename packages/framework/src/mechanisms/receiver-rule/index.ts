// 接收人规则的公共编辑组件，消息中心的场景、手动发送、公告和审批共用
export { default as ReceiverRuleList } from './components/ReceiverRuleList.vue'
export {
  findRuleIssue,
  flattenDeptTreeWithOrg,
  RULE_LEVEL_MAX,
  toMemberOption,
} from './shared/receiver-rule'
export type { ReceiverRuleCandidates, ReceiverRuleDraft } from './shared/receiver-rule'
