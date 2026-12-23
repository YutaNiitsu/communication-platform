// The read and reservation share one IndexedDB transaction across tabs.
const pending=new Set<string>()
const shown=new Set<string>()
const day=86400000
function connect():Promise<IDBDatabase>{
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('chat-notifications',1)
    request.onupgradeneeded=()=>request.result.createObjectStore('claims').createIndex('time','time')
    request.onsuccess=()=>resolve(request.result)
    request.onerror=request.onblocked=()=>reject(new Error('Storage unavailable'))
  })
}
async function update(db:IDBDatabase,key:string,owner:string,action:'claim'|'shown'|'release'){
  return new Promise<boolean>((resolve,reject)=>{
    const tx=db.transaction('claims','readwrite')
    const store=tx.objectStore('claims')
    let ok=false
    tx.oncomplete=()=>resolve(ok)
    tx.onabort=()=>reject(tx.error)
    const now=Date.now()
    const lookup=store.get(key)
    lookup.onsuccess=()=>{
      const old=lookup.result
      if(action==='claim'){
        if(old && now-old.time<(old.shown?7*day:60000))return
        const stale=store.index('time').openCursor(IDBKeyRange.upperBound(now-7*day))
        stale.onsuccess=()=>{
          const row=stale.result
          if(row){if(row.primaryKey!==key)row.delete();row.continue()}
        }
      }else if(old?.owner!==owner)return
      if(action==='release')store.delete(key)
      else store.put({time:now,owner,shown:action==='shown'},key)
      ok=true
    }
  })
}
export async function once(key:string,display:(release:()=>Promise<void>)=>Promise<boolean>){
  if(pending.has(key)||shown.has(key))return
  pending.add(key)
  let db:IDBDatabase|undefined
  try{
    const owner=crypto.getRandomValues(new Uint32Array(3)).join('-')
    db=await connect()
    if(!await update(db,key,owner,'claim'))return
    let success=false
    try{
      success=await display(async()=>{
        shown.delete(key)
        try{
          const storage=await connect()
          try{await update(storage,key,owner,'release')}finally{storage.close()}
        }catch{ /* A timed reservation still expires if storage is lost. */ }
      })
      if(success)shown.add(key)
    }finally{await update(db,key,owner,success?'shown':'release')}
  }finally{db?.close();pending.delete(key)}
}
