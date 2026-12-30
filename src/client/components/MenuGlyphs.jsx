/** Small action glyphs shared by the expanded DingTalk action panel. */
function Glyph({ children }) {
  return (
    <svg
      viewBox="0 0 16 16"
      width={16}
      height={16}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.35}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export function ArrowRightGlyph() {
  return (
    <Glyph>
      <path d="M3.2 8H12.8M8.8 4L12.8 8L8.8 12" />
    </Glyph>
  )
}

export function ReturnGlyph() {
  return (
    <Glyph>
      <path d="M5.2 11L11 5.2M5.6 5.2H11V10.6" />
    </Glyph>
  )
}

export function TrashGlyph() {
  return (
    <Glyph>
      <path d="M3 4.5H13M6 4.5V3.2H10V4.5M4.5 4.5L5.2 13H10.8L11.5 4.5M6.8 7V11M9.2 7V11" />
    </Glyph>
  )
}
