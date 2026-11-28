// The app's context for the design system. Creator, FitChip, BrowseButton and ExternalLink read it (useApp), so a design
// wraps its tree in HX3KProvider: the components get their texts in the language asked for, and actions that do nothing,
// since a design has no app behind it. Rebuilt on 2026-11-28 from the bundle of the 2026-11-24 sync, whose file was lost.
import { type ReactNode, useEffect, useMemo } from 'react'
import { type AppContext, Ctx } from '../src/renderer/src/context'
import { type Lang, translator } from '../src/renderer/src/i18n'

const noop = (): void => {}

export function HX3KProvider({
  children,
  lang = 'en',
  theme = 'dark',
  surface = false,
}: {
  children?: ReactNode
  /** The components' own strings: chip labels, "Browse TONE3000". */
  lang?: Lang
  /** Set on <html data-theme>, which every --t3k-* color keys off. */
  theme?: 'dark' | 'light'
  /** Paints the app's canvas behind children, for a host page whose background is not the app's. */
  surface?: boolean
}): ReactNode {
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.lang = lang
  }, [theme, lang])
  const value = useMemo(
    () =>
      ({
        t: translator(lang),
        lang,
        view: { name: 'tones' },
        go: noop,
        tab: 'mine',
        setTab: noop,
        pages: new Map(),
        browse: noop,
        library: [],
        setLibrary: noop,
        reloadLibrary: async () => {},
        notify: noop,
        fail: noop,
        open: noop,
        announce: noop,
        focusScreen: noop,
        focusOnReturn: { current: null },
        applyState: noop,
      }) as unknown as AppContext,
    [lang],
  )
  const content = surface ? (
    <div style={{ background: 'var(--t3k-canvas)', color: 'var(--t3k-fg)', fontFamily: 'var(--t3k-font)', fontSize: 14, lineHeight: 1.5, padding: 16, borderRadius: 8 }}>
      {children}
    </div>
  ) : (
    children
  )
  return <Ctx.Provider value={value}>{content}</Ctx.Provider>
}
