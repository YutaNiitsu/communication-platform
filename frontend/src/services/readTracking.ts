import {active} from '@/stores/useUnreadStore'

export class Exposure {
  private since:number|undefined
  private seen:[number,number][]=[]
  private layout=''
  private range=''
  pause(){ this.since=undefined }
  sample(now:number, top:number, height:number, viewport:number, revision:string){
    if(height<=0 || viewport<=0){this.pause();return false}
    const key=[height,viewport,revision].join(':')
    if(key!==this.layout){this.layout=key;this.pause();this.seen=[]}
    const start=Math.max(0,-top), end=Math.min(height,viewport-top)
    if(end<=start || (height<=viewport && (start>0 || end<height))){
      this.pause()
      return false
    }
    const range=start+':'+end
    if(this.range!==range){this.pause();this.range=range}
    this.since??=now
    if(now-this.since<500)return false
    // Merge only fully exposed intervals. Never bridge an unseen gap.
    let lo=start, hi=end
    this.seen=this.seen.filter(([a,b])=>{
      if(b<lo || a>hi)return true
      lo=Math.min(lo,a);hi=Math.max(hi,b)
      return false
    })
    this.seen.push([lo,hi])
    return lo===0 && hi===height
  }
}

export function track(root:HTMLElement,confirm:(id:string)=>void, thread=false){
  const visible=new Set<HTMLElement>()
  const pending=new Map<string,Exposure>()
  const done=new Set<string>()
  const observed=new Map<HTMLElement,string>()
  let frame=0, stable=0, last='', stopped=false
  const pause=()=>{stable=0;pending.forEach(x=>x.pause())}
  const io=new IntersectionObserver(entries=>{
    for(const entry of entries){
      const el=entry.target as HTMLElement
      if(entry.isIntersecting && observed.has(el)) visible.add(el)
      else {visible.delete(el);pending.get(el.dataset.viewId??'')?.pause()}
    }
  },{root})
  function refresh(){
    for(const [el,id] of observed){
      if(!root.contains(el)||el.dataset.viewId!==id){
        io.unobserve(el);visible.delete(el);observed.delete(el);pending.delete(id)
      }
    }
    root.querySelectorAll<HTMLElement>('[data-view-id]').forEach(el=>{
      const id=el.dataset.viewId!
      if(!observed.has(el)&&!done.has(id)){
        observed.set(el,id);io.observe(el)
      }
    })
  }
  function tick(now:number){
    if(stopped)return
    frame=requestAnimationFrame(tick)
    if(!active()||!root.isConnected){suspend();return}
    const layout=[root.scrollTop,root.clientWidth,root.clientHeight,root.scrollHeight].join(':')
    if(layout!==last){last=layout;pause();return}
    if(++stable<2)return
    const box=root.getBoundingClientRect()
    const start=Math.max(0,box.top+root.clientTop)
    const height=Math.min(innerHeight,box.top+root.clientTop+root.clientHeight)-start
    for(const el of visible){
      const id=el.dataset.viewId!
      if(!el.isConnected||observed.get(el)!==id||done.has(id))continue
      const rect=el.getBoundingClientRect()
      const exposure=pending.get(id)??new Exposure()
      pending.set(id,exposure)
      const x=rect.left+rect.width/2
      const y=(Math.max(start,rect.top)+Math.min(start+height,rect.bottom))/2
      const covered=!el.contains(document.elementFromPoint(x,y))
      if(covered || rect.width<=0 || el.querySelector('textarea') ||
         el.checkVisibility?.({visibilityProperty:true,opacityProperty:true})===false){
        exposure.pause();continue
      }
      if(exposure.sample(now,rect.top-start,rect.height,height,rect.width+':'+el.dataset.revision)){
        done.add(id);pending.delete(id);visible.delete(el);io.unobserve(el);confirm(id)
      }
    }
  }
  const mutations=new MutationObserver(refresh)
  mutations.observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['data-view-id']})
  function suspend(){
    pause()
    if(thread)pending.clear()
  }
  window.addEventListener('blur',suspend)
  document.addEventListener('visibilitychange',suspend)
  root.addEventListener('scroll',pause)
  refresh()
  frame=requestAnimationFrame(tick)
  return ()=>{
    stopped=true;cancelAnimationFrame(frame);io.disconnect();mutations.disconnect()
    window.removeEventListener('blur',suspend)
    document.removeEventListener('visibilitychange',suspend)
    root.removeEventListener('scroll',pause)
  }
}
