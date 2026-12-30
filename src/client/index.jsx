/**
 * Browser entry for dsh-dingtalk-context.
 *
 * Registers the composer menu and candidate picker in
 * conversation.input.left and the clear result in conversation.input.dock.
 * Prompt sends use the current Session's own prompt path so the installed
 * DingTalk plugin reads or sends inside the conversation; the confirmed clear
 * action calls the owner-only Host route directly.
 */
import { ClearReportBar } from './components/ClearReportBar.jsx'
import { DingtalkMenu } from './components/DingtalkMenu.jsx'
import { messages } from './messages.js'
import menuStyles from './styles/menu.css'
import reportStyles from './styles/report-bar.css'
import triggerStyles from './styles/trigger.css'

const NAME = 'dsh-dingtalk-context'
const NS = 'dingtalkContext'
const STYLES = `${triggerStyles}\n${menuStyles}\n${reportStyles}`

/** Mount the plugin stylesheet once for the lifetime of the slot owner. */
function mountStyles() {
  if (typeof document === 'undefined') return () => {}
  const tag = document.createElement('style')
  tag.dataset.plugin = NAME
  tag.dataset.pluginCss = `${NAME}/styles.css`
  tag.textContent = STYLES
  document.head.appendChild(tag)
  return () => { tag.remove() }
}

export const inject = ['slots', 'locale', 'sessions']

export function apply(ctx) {
  ctx.effect(() => mountStyles(), `${NAME}: styles`)
  ctx.effect(() => ctx.locale.register(NS, messages), `${NAME}: dictionaries`)

  ctx.slots.inject('conversation.input.left', () => ctx.slots.register({
    name: 'conversation.input.left',
    id: 'dingtalk-context',
    order: 150,
    locale: NS,
  }, props => <DingtalkMenu {...props} ctx={ctx} />))

  ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
    name: 'conversation.input.dock',
    id: 'dingtalk-context-clear',
    order: 20,
    locale: NS,
  }, props => <ClearReportBar {...props} />))
}
