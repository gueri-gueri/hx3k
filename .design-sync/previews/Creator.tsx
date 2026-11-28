import { Creator } from 'hx3k'

export const Default = () => <Creator user={{ username: 'amp_sculptor', avatar_url: null, is_verified: false }} />

export const Verified = () => <Creator user={{ username: 'fluxtone', avatar_url: null, is_verified: true }} />

export const Large = () => <Creator user={{ username: 'fluxtone', avatar_url: null, is_verified: true }} size={26} />
