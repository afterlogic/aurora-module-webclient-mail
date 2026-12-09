/**
 * Legacy Enums.ReplyType from modules/MailWebclient/js/enums.js
 */
export const ReplyType = {
  Reply: 'reply',
  ReplyAll: 'reply-all',
  Resend: 'resend',
  Forward: 'forward',
  ForwardAsAttach: 'eml',
} as const

export type ReplyTypeValue = (typeof ReplyType)[keyof typeof ReplyType]

export const ComposeRouteType = {
  To: 'to',
  Drafts: 'drafts',
  Data: 'data',
  Attachments: 'attachments',
  ...ReplyType,
} as const

export type ComposeRouteTypeValue =
  | (typeof ComposeRouteType)[keyof typeof ComposeRouteType]
  | ''

export const MESSAGE_COMPOSE_ROUTE_TYPES = new Set<string>([
  ReplyType.Reply,
  ReplyType.ReplyAll,
  ReplyType.Resend,
  ReplyType.Forward,
  ComposeRouteType.Drafts,
  ReplyType.ForwardAsAttach,
])

export const OBJECT_COMPOSE_ROUTE_TYPES = new Set<string>([
  ReplyType.ForwardAsAttach,
  ComposeRouteType.Attachments,
  ComposeRouteType.Data,
])
