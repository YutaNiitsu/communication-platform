// src/stores/useUnreadStore.ts

import { defineStore } from "pinia"

import { MessageReadClient }
  from "@/clients/MessageReadClient"

import type {
  ChannelUnreadInfo
} from "@/types/ChannelUnreadInfo"

export const useUnreadStore =
  defineStore(
    "unread",

    {

      state: () => ({

        unreadInfos:
          {} as Record<
            number,
            ChannelUnreadInfo
          >

      }),

      getters: {

        getUnreadInfo:
          (state) =>
          (channelId: number) => {

            return (
              state.unreadInfos[
                channelId
              ] ?? {

                unreadCount: 0,

                hasMention: false,

                hasReply: false

              }
            )

          }

      },

      actions: {

        /**
         * APIロード
         */
        async loadUnreadCounts() {

          const counts =
            await MessageReadClient
              .getUnreadCounts()

          const map:
            Record<
              number,
              ChannelUnreadInfo
            > = {}

          for (
            const item
            of counts
          ) {

            map[
              item.channelId
            ] = {

              unreadCount:
                item.unreadCount,

              hasMention:
                item.hasMention ??
                false,

              hasReply:
                item.hasReply ??
                false

            }

          }

          this.unreadInfos =
            map

        },

        /**
         * メッセージ受信
         */
        updateUnreadInfo(

          channelId: number,

          unreadCount: number,

          hasMention:  boolean = false,

          hasReply:  boolean = false

        ) {

          this.unreadInfos[channelId] = {

            unreadCount,

            hasMention,

            hasReply

          }

        },

        /**
         * メンション通知
         */
        markMention(
          channelId: number
        ) {

          const current =
            this.unreadInfos[
              channelId
            ]

          if (!current) {
            return
          }

          current.hasMention =
            true

        },

        /**
         * 返信通知
         */
        markReply(
          channelId: number
        ) {

          const current =
            this.unreadInfos[
              channelId
            ]

          if (!current) {
            return
          }

          current.hasReply =
            true

        },

        /**
         * 既読更新
         */
        async markAsRead(
          channelId: number,
          lastReadMessageId: number,
          hasMention: boolean = false,
          hasReply: boolean = false
        ) {

          await MessageReadClient
            .updateReadState(
              channelId,
              lastReadMessageId
            )

          this.unreadInfos[
            channelId
          ] = {
            unreadCount: 0,
            hasMention: hasMention,
            hasReply: hasReply
          }
        },

        /**
         * WebSocket:
         * unread_count_updated
         */
        onUnreadCountUpdated(
          event: any
        ) {

          this.updateUnreadInfo(

            Number(
              event.channel_id
              ??
              event.channelId
            ),

            Number(
              event.unread_count
              ??
              event.unreadCount
              ??
              0
            ),

            Boolean(
              event.has_mention
              ??
              event.hasMention
            ),

            Boolean(
              event.has_reply
              ??
              event.hasReply
            )

          )

        }

      }

    }
)
