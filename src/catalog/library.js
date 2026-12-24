import {check} from '../storage/records.js';
import {items} from './items.js';
import {frequentIn} from './servings.js';
export {serving,byVolume} from './servings.js';

export function list(root) {
  const fav=root.favorites || [];
  const all=items.concat(root.recipes);
  return all.filter(x=>fav.indexOf(x.id)>=0).concat(all.filter(x=>fav.indexOf(x.id)<0));
}

export function favorite(root,id,enabled) {
  check(list(root).some(x=>x.id===id),'Missing drink');
  root.favorites=(root.favorites || []).filter(key=>key!==id);
  if (enabled) root.favorites.push(id);
}

// Stream only on demand. Count registrations, not fractional servings.
export function frequent(db,done) {
  return frequentIn(list(db.root),db,done);
}
