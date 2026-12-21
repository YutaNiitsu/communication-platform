import { api } from "@/services/api"

export interface ReadState {
  channelId: string
  firstUnreadId: string | null
  lastReadMessageId: string | null
  version: string
  hasUnread: boolean
  hasMention: boolean
  hasReply: boolean
}

export const MessageReadClient = {
  async states(channelId?: number) {
    return (await api.get<ReadState[]>('/channels/read-states',{params:{channelId}})).data
  },
  async save(channel: number, route: 'read'|'views', body: object) {
    return (await api.post<ReadState>('/channels/'+channel+'/'+route,body)).data
  }
}
