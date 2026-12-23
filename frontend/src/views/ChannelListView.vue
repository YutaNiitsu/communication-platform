<!-- src/views/ChannelListView.vue -->
<template>
  <aside class="sidebar">
    <div class="sidebar__header">
      <span>▽ チャンネル一覧</span>
      <!-- 通常時：ホバーアクションエリア -->
      <div class="sidebar__header-hover-actions">
        <div class="kebab-menu-container" ref="kebabContainerRef">
          <button @click.stop="toggleKebabMenu" class="kebab-btn">⋮</button>
          
          <div v-if="isKebabOpen" class="kebab-dropdown">
            <button 
              @click="toggleArchivedChannels"
              class="kebab-dropdown__item"
            >
              {{ showArchived ? 'アーカイブを非表示' : 'アーカイブを表示' }}
            </button>
          </div>
        </div>
      </div>
    </div>
    
    <!-- スクロール可能なチャンネル一覧エリア -->
    <ul class="channel-list">
      <li
        v-for="channel in displayedChannels"
        :key="channel.id"
        @click="selectChannel(channel.id)"
        :class="['channel-item', { 
          'is-active': currentChannelId === channel.id,
          'is-archived': channel.status === 1 /*  必要に応じてアーカイブ用のスタイルを当てるため */
        }]"
      >
        <span class="channel-name">

          {{ channel.status === 1 ? '🔒' : '#' }}
          {{ channel.name }}

        </span>
        <span v-if="unreadStore.label(channel.id)" class="read-label"
          :class="{direct:unreadStore.label(channel.id)==='宛先あり'}"
          :aria-label="unreadStore.label(channel.id)" role="img">
          <small v-if="unreadStore.label(channel.id)==='宛先あり'">宛先あり</small>
          <i aria-hidden="true"></i>
        </span>
      </li>
    </ul>

    <div class="notice-setting">
      <button v-if="noticeState==='default'" @click="requestNotice">デスクトップ通知を有効にする</button>
      <span v-else-if="noticeState==='granted'">デスクトップ通知 オン</span>
      <span v-else-if="noticeState==='denied'">通知はブラウザ設定でブロックされています</span>
      <span v-else>通知には HTTPS と対応ブラウザが必要です</span>
    </div>
    <!-- 最下部固定のチャンネル作成ボタン -->
    <div class="sidebar__footer">
      <button @click="goCreateChannel" class="sidebar__create-btn">+ チャンネル作成</button>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from "vue"
import { useRoute, useRouter } from "vue-router"
import { useChannelStore } from "@/stores/useChannelStore"
import { useUnreadStore } from "@/stores/useUnreadStore"

import {permission,enable} from '@/services/desktopNotification'
const noticeState=ref(permission())
function updateNotice(){noticeState.value=permission()}
async function requestNotice(){
  try{noticeState.value=await enable()}catch{updateNotice()}
}
onMounted(()=>window.addEventListener('focus',updateNotice))
onUnmounted(()=>window.removeEventListener('focus',updateNotice))
const router = useRouter()
const route = useRoute()
const channelStore = useChannelStore()
const unreadStore = useUnreadStore()

const showArchived = ref(localStorage.getItem("showArchivedChannels") === "true")
const isKebabOpen = ref(false)
const allChannels = computed(() => channelStore.channels)
// メニューの外側クリック検知用のDOM参照
const kebabContainerRef = ref<HTMLElement | null>(null)
const currentChannelId = computed(() => {
  const id = route.params.id
  return id ? Number(id) : null
})

onMounted(async () => {
  // コンポーネント表示時にチャンネル一覧をフェッチする
  if (channelStore.channels.length === 0) {
    await channelStore.fetchChannels()
  }

  document.addEventListener("click", handleClickOutside)

  await unreadStore.loadUnreadCounts()
})

onUnmounted(() => {
  document.removeEventListener("click", handleClickOutside)
})

function selectChannel(id: number) {
  router.push(`/home/${id}`)
}

function goCreateChannel() {
  router.push("/home/channels/create")
}

function toggleKebabMenu() {
  isKebabOpen.value = !isKebabOpen.value
}

// メニューの外側をクリックしたら閉じる判定ロジック
function handleClickOutside(event: MouseEvent) {
  const target = event.target as HTMLElement
  if (kebabContainerRef.value && !kebabContainerRef.value.contains(target)) {
    isKebabOpen.value = false
  }
}

const displayedChannels = computed(() => {
  return allChannels.value.filter(channel => {
    if (showArchived.value) {
      // 「アーカイブを表示」の時は、通常(0)もアーカイブ(1)もすべて表示
      return channel.status === 0 || channel.status === 1
    } else {
      // 「アーカイブを非表示」の時は、通常(0)のチャンネルのみ表示
      return channel.status === 0
    }
  })
})

function toggleArchivedChannels() {
  showArchived.value = !showArchived.value
  localStorage.setItem("showArchivedChannels", String(showArchived.value))
  isKebabOpen.value = false
}

</script>
<style scoped>
.channel-item:has(.read-label){font-weight:700;display:flex;flex-wrap:wrap;padding-right:12px}
.notice-setting{padding:8px 14px;font-size:12px;line-height:1.5}.notice-setting button{color:inherit;cursor:pointer;border:1px solid currentColor;border-radius:6px;padding:6px 8px}
.read-label{margin-left:auto;display:flex;align-items:center;gap:5px}
.read-label i{width:8px;height:8px;border-radius:50%;background:#1D4ED8;box-shadow:0 0 0 2px white}
.direct i{background:#B91C1C}
</style>
