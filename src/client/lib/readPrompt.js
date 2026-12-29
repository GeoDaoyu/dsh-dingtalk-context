/** Compose the read instruction from the selected candidates. */
export function buildReadPrompt(t, items) {
  const lines = items.map(item => [
    item.id,
    item.time,
    item.sender || t('picker.unknownSender'),
    t(`kind.${item.kind}`),
    item.preview || t('picker.noPreview'),
  ].join(' · '))
  return `${t('read.prompt')}\n\n${t('read.selected')}\n${lines.map(line => `- ${line}`).join('\n')}`
}
