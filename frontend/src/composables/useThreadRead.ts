import {computed, nextTick, onMounted, onBeforeUnmount, ref, watch, type Ref} from 'vue'
import {currentMove,land,unavailable} from '@/services/noticeNavigation'
import {api} from '@/services/api'
import {track} from '@/services/readTracking'
import {threadPrefix} from '@/services/threadPrefix'
import {useUnreadStore, active} from '@/stores/useUnreadStore'
import {MessageReadClient} from '@/clients/MessageReadClient'
import {useMessageStore} from '@/stores/useMessageStore'

export function useThreadRead(root:Ref<HTMLElement|undefined>, c:number, parent:number) {
  const ticket=currentMove()
  const targeted=()=>ticket && currentMove()===ticket && !ticket.arrived && ticket.channel===c && ticket.parent===parent
  const store=useUnreadStore(), messages=useMessageStore()
  const ids=ref<string[]>([]), ready=ref(false), failed=ref(false)
  const first=computed(()=>ids.value[0])
  const candidates=new Set<string>()
  const generation=store.generation
  let disposed=false, running=false, refresh=true, full=true, blocked=false
  let conflicts=0
  let stop:(()=>void)|undefined
  const live=()=>!disposed && generation===store.generation
  const endpoint='/channels/'+c+'/threads/'+parent+'/read-state'
  function latest(){
    const el=root.value
    if(el) el.scrollTop=el.scrollHeight
  }

  async function loadReplies(){
    const {data}=await api.get<any[]>('/messages/'+parent+'/replies/details')
    if(!live())return
    const known=new Set(messages.messages.map(m=>m.id))
    for(const item of data){
      const row=item.message
      if(Number(row.channelId)!==c || Number(row.replyToMessageId)!==parent || known.has(Number(row.id)))continue
      messages.messages.push({...row,id:Number(row.id),userId:Number(row.userId),
        channelId:c,replyToMessageId:parent,mentionedUserIds:item.mentions.map((m:any)=>m.mentionedUserId),
        reactions:item.reactions.map((r:any)=>({emoji:r.reactionType,users:r.users})),
        attachments:item.attachments.map((a:any)=>messages.normalizeAttachment(a))})
    }
  }

  async function sync(){
    if(running || blocked || !live())return
    running=true
    try{
      while(live()){
        if(refresh){
          refresh=false
          const {data}=await api.get<{version:string,unreadIds:string[]}>(endpoint)
          if(!live())return
          const loaded=new Set(messages.messages.map(m=>String(m.id)))
          if(full || data.unreadIds.some(id=>!loaded.has(id))){
            full=false
            await loadReplies()
          }
          if(!live())return
          if(BigInt(data.version)<BigInt(store.states[c]?.version??'0')){
            refresh=true
            continue
          }
          if(BigInt(data.version)>BigInt(store.states[c]?.version??'0'))await store.loadUnreadCounts(c)
          if(!live())return
          if(refresh)continue
          ids.value=data.unreadIds
          const pending=new Set(ids.value)
          for(const id of candidates)if(!pending.has(id))candidates.delete(id)
          if(!ready.value){
            ready.value=true
            await nextTick()
            const el=root.value
            if(!live() || !el)return
            const marker=el.querySelector('.thread-boundary')
            if(ticket && targeted())land(ticket,el)
            else if(marker)el.scrollTop+=marker.getBoundingClientRect().top-el.getBoundingClientRect().top
            else if(!first.value)latest()
            stop=track(el,id=>{if(live()){candidates.add(id);void sync()}},true)
          }
          if(refresh)continue
        }
        const viewedIds=threadPrefix(ids.value,candidates)
        if(!viewedIds.length || !active() || store.offline)return
        const result=await MessageReadClient.save(c,'read',{
          threadId:parent,viewedIds,baseVersion:store.states[c]?.version,
          requestId:crypto.getRandomValues(new Uint32Array(4)).join('-')
        })
        conflicts=0
        if(generation===store.generation && store.states[c])store.apply(result)
        refresh=true
      }
    }catch(e:any){
      if(!live())return
      if(targeted())unavailable()
      refresh=full=true
      if(e.response?.status===403){blocked=true;stop?.();store.forget(c);ready.value=false}
      failed.value=true
      if(e.response?.status===409 && ++conflicts<=3 && !blocked)window.setTimeout(retry,500)
    }finally{running=false}
  }
  function retry(){
    if(!live()||blocked)return
    failed.value=false
    refresh=true
    void sync()
  }
  function resume(){if(active())void sync()}
  watch(()=>store.states[c]?.version,()=>{refresh=true;void sync()})
  watch(()=>store.offline,offline=>{if(!offline){full=true;retry()}})
  onMounted(()=>{
    window.addEventListener('focus',resume)
    window.addEventListener('notice-resume',resume)
    document.addEventListener('visibilitychange',resume)
    void sync()
  })
  onBeforeUnmount(()=>{
    if(targeted())unavailable()
    disposed=true
    window.removeEventListener('notice-resume',resume)
    stop?.()
    candidates.clear()
    window.removeEventListener('focus',resume)
    document.removeEventListener('visibilitychange',resume)
  })
  return {ready,failed,first,latest,retry}
}
