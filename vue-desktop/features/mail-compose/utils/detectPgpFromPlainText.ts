export interface PgpDraftDetection {
  secured: boolean
  encrypted: boolean
}

export function detectPgpFromPlainText(text: string): PgpDraftDetection {
  const encrypted = text.includes('-----BEGIN PGP MESSAGE-----')
  const signed = text.includes('-----BEGIN PGP SIGNED MESSAGE-----')

  return {
    secured: signed || encrypted,
    encrypted,
  }
}
