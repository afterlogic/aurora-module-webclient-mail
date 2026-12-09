export const SmtpAuthType = {
  NoAuthentication: '0',
  UseSpecifiedCredentials: '1',
  UseUserCredentials: '2',
} as const

export type SmtpAuthTypeValue = (typeof SmtpAuthType)[keyof typeof SmtpAuthType]
