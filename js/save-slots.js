// Remember the last version actually read or saved by this tab. An old
// background tab can flush on pagehide long after another tab has progressed.
export function saveSlots(storage) {
  const known=new Map();
  const memory=new Map();
  const protectedKeys=new Set();
  // Quarantine unreadable slots. A fresh game may run in this tab without
  // replacing the original bytes, even if storage becomes writable again.
  function protect(key) { protectedKeys.add(key);memory.set(key,null); }
  function read(key) {
    if (memory.has(key)) return memory.get(key);
    known.delete(key);
    const raw=storage().getItem(key);
    known.set(key,raw);
    return raw;
  }
  function changed(key) {
    if (!known.has(key) || memory.has(key)) return false;
    try { return known.get(key)!==storage().getItem(key); }
    catch { return false; }
  }
  function write(key,raw) {
    if (memory.has(key)) { memory.set(key,raw); return "memory"; }
    try {
      const current=storage().getItem(key);
      if (current!==(known.get(key)??null)) return "changed";
      storage().setItem(key,raw);
      known.set(key,raw);
      memory.delete(key);
      return "saved";
    } catch {
      memory.set(key,raw);
      return "memory";
    }
  }
  // Only the explicit retry action can promote a temporary session.
  // Keep the session exportable on conflict, denied access or quota failure.
  function retry(key) {
    const raw=memory.get(key);
    if(typeof raw!=="string")return "memory";
    try {
      const disk=storage(),expected=known.get(key)??null;
      if(disk.getItem(key)!==expected)return "changed";
      if(protectedKeys.has(key)&&expected!==null){
        const recovery=key+"-recovery",prior=disk.getItem(recovery);
        if(prior!==null&&prior!==expected)return "occupied";
        if(prior===null)disk.setItem(recovery,expected);
        if(disk.getItem(recovery)!==expected)return "memory";
        if(disk.getItem(key)!==expected)return "changed";
      }
      disk.setItem(key,raw);
      known.set(key,raw);
      memory.delete(key);
      protectedKeys.delete(key);
      return "saved";
    }catch{return "memory";}
  }
  function clear(key) {
    // Resetting a temporary session must not remove the persistent slot.
    if(memory.delete(key)){known.delete(key);protectedKeys.delete(key);return true;}
    try {
      if(!known.has(key)||storage().getItem(key)!==known.get(key))return false;
      storage().removeItem(key);
    } catch { return false; }
    known.set(key,null);
    return true;
  }
  return {read,write,changed,clear,protect,retry,temporary:key=>memory.has(key)};
}
