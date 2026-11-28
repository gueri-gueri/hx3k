import { ExternalLink, Notice } from 'hx3k'

export const Info = () => (
  <div style={{ maxWidth: 520 }}>
    <Notice>Converted captures are User IR .wav files. Load them into HXtra's NAM A2 Lite block on the HX Stomp, one per IR slot.</Notice>
  </div>
)

export const Error = () => (
  <div style={{ maxWidth: 520 }}>
    <Notice kind="error">TONE3000 didn't answer. Check your connection and try again.</Notice>
  </div>
)

export const WithLink = () => (
  <div style={{ maxWidth: 520 }}>
    <Notice>
      Need HXtra on your HX Stomp first? <ExternalLink href="https://wisemandenny.github.io/hxtra/web/">Set it up in the browser</ExternalLink>.
    </Notice>
  </div>
)
