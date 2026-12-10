// src/clients/MessageReadClient.ts

import { api } from "@/services/api"

export const MessageReadClient = {

  /**
   * 既読更新
   */
  async updateReadState(
    channelId: number,
    lastReadMessageId: number
  ) {
    
    const res = await api.post(
      `/channels/${channelId}/read`,
      {
        last_read_message_id:
          lastReadMessageId
      }
    )

    return res.data
  },

  /**
   * チャンネル別未読件数取得
   */
  async getUnreadCounts() {

    const res = await api.get(
      "/channels/unread-counts"
    )

    return res.data
  },

  /**
   * 既読状態取得
   */
  async getReadState(
    channelId: number
  ) {

    const res = await api.get(
      `/channels/${channelId}/read-state`
    )

    return res.data
  }
}