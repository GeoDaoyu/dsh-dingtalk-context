/**
 * Browser entry for dsh-dingtalk-context.
 *
 * Registers the composer button in conversation.input.left. After the user
 * confirms, the button sends one fixed instruction through the current
 * Session's own prompt path so the installed DingTalk plugin reads the group
 * inside the conversation.
 */
import { DingtalkContextButton } from './components/DingtalkContextButton.jsx'
import { messages } from './messages.js'
import confirmStyles from './styles/confirm.css'
import triggerStyles from './styles/trigger.css'

const NAME = 'dsh-dingtalk-context'
const NS = 'dingtalkContext'
const STYLES = `${triggerStyles}\n${confirmStyles}`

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
  }, props => <DingtalkContextButton {...props} ctx={ctx} />))
}
