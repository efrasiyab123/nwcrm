'use client'

import logoDark from '@/assets/images/logo-dark.png'
import LogoLight from '@/assets/images/logo-light.png'
import Image from 'next/image'
import Link from 'next/link'

/** Auth sayfalarında kullanılan logo – yükseklik 56px (önceden 28–32 idi) */
const LOGO_HEIGHT = 56

export default function AuthLogo() {
  return (
    <div className="mx-auto mb-4 text-center auth-logo" style={{ minHeight: LOGO_HEIGHT }}>
      <Link href="/dashboards/analytics" className="logo-dark">
        <Image src={logoDark} width={180} height={LOGO_HEIGHT} alt="Logo" className="d-block mx-auto" style={{ width: 'auto', height: `${LOGO_HEIGHT}px`, maxWidth: '100%' }} />
      </Link>
      <Link href="/dashboards/analytics" className="logo-light">
        <Image src={LogoLight} width={180} height={LOGO_HEIGHT} alt="Logo" className="d-block mx-auto" style={{ width: 'auto', height: `${LOGO_HEIGHT}px`, maxWidth: '100%' }} />
      </Link>
    </div>
  )
}
