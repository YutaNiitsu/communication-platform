// src/stores/useUnreadStore.ts

import { defineStore } from "pinia"

import { MessageReadClient }
  from "@/clients/MessageReadClient"

import type {
  ChannelUnreadCount
} from "@/types/ChannelUnreadCount"

interface UnreadState {

  unreadCounts:
    Record<number, number>

}

export const useUnreadStore =
  defineStore(
    "unread",

    {

      state: (): UnreadState => ({

        unreadCounts: {}

      }),

      getters: {

        getUnreadCount:
          (state) =>
          (channelId: number) => {

            return (
              state.unreadCounts[
                channelId
              ] ?? 0
            )
          }

      },

      actions: {

        /**
         * 初期ロード
         */
        async loadUnreadCounts() {

          const counts:
            ChannelUnreadCount[] =
            await MessageReadClient
              .getUnreadCounts()

          const map:
            Record<number, number> = {}

          for (
            const item
            of counts
          ) {

            map[item.channel_id] =
              item.unread_count
          }

          this.unreadCounts =
            map
        },

        /**
         * WebSocket更新
         */
        updateUnreadCount(

          channelId: number,

          unreadCount: number

        ) {

          this.unreadCounts[
            channelId
          ] = unreadCount
        },

        /**
         * 既読更新
         */
        async markAsRead(

          channelId: number,

          lastReadMessageId:
            number

        ) {

          await MessageReadClient
            .updateReadState(
              channelId,
              lastReadMessageId
            )

          this.unreadCounts[
            channelId
          ] = 0
        },

        /**
         * 全削除
         * ログアウト用
         */
        clear() {

          this.unreadCounts = {}
        }

      }

    }
)
