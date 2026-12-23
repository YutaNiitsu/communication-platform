import {readingPaused} from '@/services/noticeNavigation'
import {defineStore} from 'pinia'
import {MessageReadClient as client, type ReadState} from '@/clients/MessageReadClient'

export const active = () => !readingPaused() && document.visibilityState==='visible' && document.hasFocus()
const requestId=()=>Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
type Batch = {requestId:string, viewedIds:string[],baseVersion:string}
type Queue = {ids:Set<string>, timer?:number, busy:boolean, batch?:Batch, retries:number, held:boolean}
export const useUnreadStore = defineStore('unread',{
  state:()=>({
    states:{} as Record<number,ReadState>,
    queues:{} as Record<number,Queue>,
    generation:0,
    offline:false
  }),
  actions:{
    label(c:number){
      const s=this.states[c]
      return s?.hasMention || s?.hasReply ? '宛先あり' : s?.hasUnread ? '未読あり' : ''
    },
    apply(s:ReadState){
      if (!s?.version) { void this.loadUnreadCounts(); return }
      const c=Number(s.channelId)
      const old=this.states[c]
      if(!old || BigInt(s.version)>BigInt(old.version)) this.states[c]=s
    },
    forget(c:number){
      clearTimeout(this.queues[c]?.timer)
      delete this.queues[c]
      delete this.states[c]
    },
    clearSession(){
      this.generation++
      for(const q of Object.values(this.queues)) clearTimeout(q.timer)
      this.queues={}
      this.states={}
    },
    async loadUnreadCounts(c?:number){
      const generation=this.generation
      const rows=await client.states(c)
      if(generation!==this.generation) return
      if(c===undefined){
        const allowed=new Set(rows.map(s=>Number(s.channelId)))
        for(const id of Object.keys(this.states).map(Number)) if(!allowed.has(id)){
          clearTimeout(this.queues[id]?.timer)
          delete this.queues[id]
          delete this.states[id]
        }
      }
      rows.forEach(s=>this.apply(s))
    },
    enqueue(c:number,id:string){
      if(readingPaused())return
      const s=this.states[c]
      if(!s || (s.lastReadMessageId && BigInt(id)<=BigInt(s.lastReadMessageId)))return
      const q=this.queues[c] ??= {ids:new Set<string>(),busy:false,retries:0,held:false}
      q.ids.add(id)
      this.schedule(c,q.ids.size>=100 ? 0 : 300)
    },
    schedule(c:number,delay=0){
      if(readingPaused())return
      const q=this.queues[c]
      if(!q || !q.ids.size || q.busy || q.held || this.offline) return
      if(q.timer!==undefined && (delay || q.retries)) return
      clearTimeout(q.timer)
      q.timer=window.setTimeout(()=>{q.timer=undefined;void this.flush(c)},delay)
    },
    resume(){
      for(const c of Object.keys(this.queues).map(Number)) this.schedule(c)
    },
    async flush(c:number){
      const q=this.queues[c],s=this.states[c]
      if(!q || q.busy || !active() || !s || this.offline || !q.ids.size) return
      q.busy=true
      const batch=q.batch ??= {requestId:requestId(),viewedIds:[...q.ids].slice(0,100),baseVersion:s.version}
      try{
        const result=await client.save(c,s.firstUnreadId && batch.viewedIds.includes(s.firstUnreadId)?'read':'views',batch)
        if(q!==this.queues[c]) return
        this.apply(result)
        batch.viewedIds.forEach(id=>q.ids.delete(id))
        q.batch=undefined
        q.retries=0
      }catch(e:any){
        if(q!==this.queues[c]) return
        const code=e.response?.status
        if(code===403){delete this.states[c];delete this.queues[c];return}
        if(code===409){
          // Isolate a deleted ID without dropping the other confirmations.
          q.batch=undefined
          if(batch.viewedIds.length===1) q.ids.delete(batch.viewedIds[0]!)
          else q.batch={...batch,requestId:requestId(),viewedIds:batch.viewedIds.slice(0,1)}
          try{await this.loadUnreadCounts(c)}catch{q.held=true}
        }else if((code && code<500) || ++q.retries>3) q.held=true
      }finally{
        q.busy=false
        this.schedule(c,q.retries ? 1000*2**(q.retries-1) : 0)
      }
    },
    retry(c:number){
      const q=this.queues[c]
      if(q){q.retries=0;q.held=false;this.schedule(c)}
    }
  }
})
