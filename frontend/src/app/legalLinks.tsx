import { isNative } from '../platform'

const legalRoutes = {
  privacy: { path: '/gizlilik-politikasi', file: '/privacy.html', label: 'Gizlilik politikası' },
  notice: { path: '/kvkk', file: '/kvkk.html', label: 'KVKK aydınlatma metni' },
  terms: { path: '/kullanim-kosullari', file: '/terms.html', label: 'Kullanım koşulları' },
  deletion: { path: '/hesap-silme', file: '/account-deletion.html', label: 'Hesap silme' },
  support: { path: '/destek', file: '/support.html', label: 'Destek' },
} as const

type LegalDocument = keyof typeof legalRoutes

export function LegalLink({ document }: { document: LegalDocument }) {
  const item = legalRoutes[document]
  const href = isNative()
    ? `https://my-finance-webapp-fd.web.app${item.path}`
    : import.meta.env.DEV ? item.file : item.path
  return (
    <a
      className="inline-flex min-h-11 items-center text-accent-text underline underline-offset-4"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
    >
      {item.label}
    </a>
  )
}

export function PrivacyPolicyLink({ documents = ['notice', 'privacy', 'terms', 'deletion', 'support'] }: {
  documents?: readonly LegalDocument[]
}) {
  return (
    <nav aria-label="Yasal belgeler" className="flex flex-wrap items-center gap-x-4 text-label">
      {documents.map(document => <LegalLink key={document} document={document} />)}
    </nav>
  )
}
