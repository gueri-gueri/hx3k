import { BrowseButton } from 'hx3k'

export const Default = () => <BrowseButton />

export const Large = () => <BrowseButton large />

// The menu's TONE3000 entry, in the 208px the menu leaves inside its padding.
export const InMenu = () => (
  <div style={{ width: 208 }}>
    <BrowseButton menu />
  </div>
)

export const InMenuCurrent = () => (
  <div style={{ width: 208 }}>
    <BrowseButton menu current />
  </div>
)
