// src/stores/MemberStore.ts
import { defineStore } from "pinia"
import { ChannelClient } from "@/clients/ChannelClient"
import { useChannelStore } from "@/stores/useChannelStore"

export const useMemberStore = defineStore("member", {
  state: () => ({
    members: [] as Array<{
      userId: number
      username: string
      role: number // 0: 管理者, 1: 一般ユーザー
      isActive: boolean
      joinedAt: string
    }>,
    memberRequest: 0,
    loading: false
  }),

  actions: {
    async fetchMembers(channelId: number) {
      const request=++this.memberRequest
      this.loading = true
      try {
        const members = await ChannelClient.getMembers(channelId)
        if(request!==this.memberRequest)return
        this.members = members.map((m: any) => ({
          userId: m.userId,
          username: m.username,
          role: m.role,
          isActive: m.isActive ?? true,
          joinedAt: m.joinedAt
        }))
      } finally {
        if(request===this.memberRequest)this.loading = false
      }
    },

    async joinChannel(channelId: number, userId: number) {
      await ChannelClient.joinChannel(channelId, userId)
      await this.fetchMembers(channelId)
    },

    async leaveChannel(channelId: number, userId: number) {
      await ChannelClient.leaveChannel(channelId, userId)
      await this.fetchMembers(channelId)
    },

    async addMember(channelId: number, userId: number) {
      await ChannelClient.joinChannel(channelId, userId)
      await this.fetchMembers(channelId)
    },

    async onChannelJoined(
      event: any
    ) {

      const eventChannelId =
        Number(
          event.channelId
          ??
          event.channel_id
        )

      const channelStore =
        useChannelStore()

      if (
        channelStore
          .currentChannel?.id
        !== eventChannelId
      ) {
        return
      }

      await this.fetchMembers(
        eventChannelId
      )

    },

    async onChannelLeft(
      event: any
    ) {

      const eventChannelId =
        Number(
          event.channelId
          ??
          event.channel_id
        )

      const channelStore =
        useChannelStore()

      if (
        channelStore
          .currentChannel?.id
        !== eventChannelId
      ) {
        return
      }

      await this.fetchMembers(
        eventChannelId
      )

    }

  }
})