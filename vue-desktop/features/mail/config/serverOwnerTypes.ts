export const ServerOwnerType = {
  Account: 'account',
  Tenant: 'tenant',
  SuperAdmin: 'superadmin',
} as const

export type ServerOwnerTypeValue = (typeof ServerOwnerType)[keyof typeof ServerOwnerType]
