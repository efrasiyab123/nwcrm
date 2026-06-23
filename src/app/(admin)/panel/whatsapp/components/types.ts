export type CardButton = {
  subType: 'quick_reply' | 'url'
  text?: string
  payload?: string
}

export type CarouselCard = {
  id?: string
  sortOrder?: number
  imageUrl: string
  title?: string | null
  description?: string | null
  bodyParams?: string[] | null
  buttons?: CardButton[] | null
}

export type Carousel = {
  id: string
  name: string
  templateName: string
  languageCode: string
  templateKind?: string
  messageStyle?: string | null
  scenario?: string | null
  bodyParams?: string[] | null
  isActive: boolean
  cards: CarouselCard[]
  createdAt: string
}

export type WhatsappSettings = {
  id: string | null
  accessTokenMasked: string
  hasAccessToken: boolean
  phoneNumberId: string
  businessAccountId: string
  apiVersion: string
  defaultLanguage: string
  profileName?: string
  isActive?: boolean
  profiles?: Array<{
    id: string
    profileName: string
    isActive: boolean
    hasAccessToken: boolean
    phoneNumberId: string
    apiVersion: string
    defaultLanguage: string
    accessTokenMasked: string
  }>
}

export type MessageLog = {
  id: string
  toPhone: string
  templateName: string
  status: string
  mode?: string
  messageId?: string | null
  errorMessage?: string | null
  createdAt: string
  carousel?: { id: string; name: string } | null
  customer?: { id: string; adSoyad: string } | null
  campaign?: { id: string; name: string } | null
  createdByUser?: { email: string; firstName?: string | null; lastName?: string | null } | null
}
