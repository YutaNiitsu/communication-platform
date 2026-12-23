import {ref,computed,watch,nextTick,onUnmounted} from 'vue'
import {track} from '@/services/readTracking'
import {active} from '@/stores/useUnreadStore'

export function useChannelMessages({channelId,route,channelStore,messageStore,memberStore,unreadStore,channelMessages}:any){
  const messageList=ref<HTMLElement|null>(null)
  const isLoadingPast=ref(false),failed=ref(false),previous=ref(false),later=ref(false)
  const far=ref(false),news=ref(false),ready=ref(false)
  const unreadStartMessageId=computed(()=>unreadStore.states[channelId.value]?.firstUnreadId)
  let generation=0, stop:(()=>void)|undefined, bottom=true
  let cursor=0
  function handleScroll(){
    const el=messageList.value
    if(!el)return
    const distance=el.scrollHeight-el.scrollTop-el.clientHeight
    bottom=distance<=2 && !later.value
    far.value=distance>el.clientHeight
    if(bottom)news.value=false
  }
  function scrollToBottom(force=false){
    const g=generation
    void nextTick(()=>{
      const el=messageList.value
      if(g===generation && el && (force || (bottom&&active()))){
        el.scrollTop=el.scrollHeight
        handleScroll()
      }
    })
  }
  async function scrollToTargetMessage(id:number|string){
    await nextTick()
    messageList.value?.querySelector('[data-message-id="'+Number(id)+'"]')?.scrollIntoView({block:'center'})
  }
  function anchor(){
    const root=messageList.value
    const top=root?.getBoundingClientRect().top??0
    const row=Array.from(root?.querySelectorAll('[data-message-id]')??[]).find(e=>e.getBoundingClientRect().bottom>top)
    const y=row?.getBoundingClientRect().top??0
    return ()=>{if(root && row?.isConnected) root.scrollTop+=row.getBoundingClientRect().top-y}
  }
  watch(unreadStartMessageId,async()=>{
    if(!ready.value)return
    const restore=anchor()
    await nextTick()
    restore();handleScroll()
  })
  watch(()=>channelMessages.value.at(-1)?.id,(id,old)=>{
    if(!ready.value || !id || id<=Number(old??0) || isLoadingPast.value)return
    if(bottom && active())scrollToBottom()
    else news.value=true
  })
  async function loadChannelData(c:number,latest=false,noticeId?:number){
    const g=++generation
    stop?.()
    ready.value=false;failed.value=false;news.value=false;isLoadingPast.value=false
    previous.value=false;later.value=false
    messageStore.messages=[]
    try{
      if(!channelStore.channels.length)await channelStore.fetchChannels()
      if(g!==generation)return
      const ch=await channelStore.fetchChannelById(c)
      if(g!==generation)return
      if(!ch)throw Error('channel')
      channelStore.setCurrentChannel(ch)
      await Promise.all([unreadStore.loadUnreadCounts(c),memberStore.fetchMembers(c)])
      if(g!==generation)return
      let around=noticeId?String(noticeId):latest?undefined:route.query.highlightMessageId||unreadStartMessageId.value
      let page=await messageStore.page(c,undefined,40,around)
      if(g!==generation)return
      if(!noticeId && around && !page.rows.some((m:any)=>String(m.id)===String(around))){
        await unreadStore.loadUnreadCounts(c)
        if(g!==generation)return
        around=unreadStartMessageId.value
        page=await messageStore.page(c,undefined,40,around)
        if(g!==generation)return
      }
      const incoming=messageStore.messages.filter((m:any)=>m.channelId===c && !page.rows.some((r:any)=>r.id===m.id))
      messageStore.messages=[...incoming,...page.rows]
      previous.value=page.previous
      cursor=page.rows[0]?.id??0
      later.value=!!around && page.rows.filter((m:any)=>m.id>=Number(around)).length===40
      await nextTick()
      const el=messageList.value
      if(g!==generation||!el)return
      const marker=el.querySelector('.read-divider')
      if(noticeId)await scrollToTargetMessage(noticeId)
      else if(!latest && route.query.highlightMessageId)await scrollToTargetMessage(route.query.highlightMessageId)
      else if(!latest && marker)marker.scrollIntoView({block:'start'})
      else el.scrollTop=el.scrollHeight
      if(g!==generation)return
      if(latest)el.focus({preventScroll:true})
      handleScroll()
      ready.value=true
      stop=track(el,id=>{if(g===generation && c===channelId.value)unreadStore.enqueue(c,id)})
    }catch{if(g===generation)failed.value=true}
  }
  async function more(forward:boolean){
    if(isLoadingPast.value)return
    const g=generation
    isLoadingPast.value=true
    try{
      const page=await messageStore.page(channelId.value,forward?undefined:channelMessages.value[0]?.id,40,undefined,forward?cursor:undefined)
      if(g!==generation)return
      const restore=anchor()
      const ids=new Set(messageStore.messages.map((m:any)=>m.id))
      messageStore.messages.push(...page.rows.filter((m:any)=>!ids.has(m.id)))
      if(forward){cursor=page.rows[0]?.id??cursor;later.value=page.rows.length===40}
      else previous.value=page.previous
      // Bound the rendered window while preserving navigation in both directions.
      const ordered=channelMessages.value
      if(ordered.length>150){
        const windowRows=forward ? ordered.slice(-120) : ordered.slice(0,120)
        const keep=new Set(windowRows.map((m:any)=>m.id))
        messageStore.messages=messageStore.messages.filter((m:any)=>m.channelId!==channelId.value || keep.has(m.id))
        if(forward)previous.value=true
        else {later.value=true;cursor=windowRows.at(-1).id}
      }
      isLoadingPast.value=false
      await nextTick()
      restore();handleScroll()
    }catch{if(g===generation){failed.value=true;stop?.()}}
    finally{if(g===generation)isLoadingPast.value=false}
  }
  const resume=()=>unreadStore.resume()
  window.addEventListener('focus',resume)
  window.addEventListener('notice-resume',resume)
  document.addEventListener('visibilitychange',resume)
  onUnmounted(()=>{
    ++generation;stop?.()
    window.removeEventListener('focus',resume)
    window.removeEventListener('notice-resume',resume)
    document.removeEventListener('visibilitychange',resume)
  })
  return {messageList,isLoadingPast,unreadStartMessageId,loadChannelData,handleScroll,
    scrollToBottom,scrollToTargetMessage,more,previous,later,far,news,failed,ready}
}
