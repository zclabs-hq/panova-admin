// 消息场景对外复用的规则候选、转换和渠道勾选组，手动发送、公告和模板测试沿用同一套规则
export { default as MessageChannelCheckboxes } from './components/MessageChannelCheckboxes.vue'
export { useReceiverRulesSchema } from './form/schema'
export { toRuleParams, toSceneRuleCandidates, usableSceneChannels } from './shared/scene-form'
