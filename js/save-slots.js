// Remember the last version actually read or saved by this tab. An old
// background tab can flush on pagehide long after another tab has progressed.
export function saveSlots(storage) {
  const known=new Map();
  const memory=new Map();
  function read(key) {
    if (memory.has(key)) return memory.get(key);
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
    if (changed(key)) return "changed";
    try {
      storage().setItem(key,raw);
      known.set(key,raw);
      memory.delete(key);
      return "saved";
    } catch {
      memory.set(key,raw);
      return "memory";
    }
  }
  function clear(key) {
    if(changed(key)) return false;
    try { storage().removeItem(key); } catch { /* blocked storage */ }
    memory.delete(key); known.set(key,null);
    return true;
  }
  return {read,write,changed,clear};
}
