import {active} from '@/stores/useUnreadStore'

export class Exposure {
  private since=new Map<number,number>()
  private seen=new Set<number>()
  private layout=''
  pause(){ this.since.clear() }
  sample(now:number, top:number, height:number, viewport:number, revision:string){
    if(height<=0 || viewport<=0){this.pause();return false}
    const key=[height,viewport,revision].join(':')
    if(key!==this.layout){this.layout=key;this.pause();this.seen.clear()}
    const size=height>viewport ? viewport/2 : height
    const count=Math.ceil(height/size)
    for(let i=0;i<count;i++){
      if(this.seen.has(i)) continue
      if(top+i*size<0 || top+Math.min(height,(i+1)*size)>viewport){
        this.since.delete(i)
        continue
      }
      const start=this.since.get(i)??now
      this.since.set(i,start)
      if(now-start>=500) this.seen.add(i)
    }
    return this.seen.size===count
  }
}

export function track(root:HTMLElement,confirm:(id:string)=>void){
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
    if(!active()||!root.isConnected){pause();return}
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
  window.addEventListener('blur',pause)
  document.addEventListener('visibilitychange',pause)
  root.addEventListener('scroll',pause)
  refresh()
  frame=requestAnimationFrame(tick)
  return ()=>{
    stopped=true;cancelAnimationFrame(frame);io.disconnect();mutations.disconnect()
    window.removeEventListener('blur',pause)
    document.removeEventListener('visibilitychange',pause)
    root.removeEventListener('scroll',pause)
  }
}
