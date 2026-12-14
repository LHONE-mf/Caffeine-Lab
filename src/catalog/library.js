import {storedDose,portionMg} from '../dose.js';
import {check} from '../storage/records.js';
import {items} from './items.js';

export function serving(item,count,language) {
  check(count>0 && item.size>0 && isFinite(item.size),'Portion');
  const mg=portionMg(count,item.mg);
  const fields=storedDose(mg,{
    lo:item.lo===null ? null : portionMg(count,item.lo),
    hi:item.hi===null ? null : portionMg(count,item.hi)
  });
  fields.name=item.name || item.names[language];
  check(typeof fields.name==='string' && fields.name.trim(),'Name');
  fields.portion=count;
  fields.source=item.origin || (item.source==='efsa' ? 'reference' : 'manufacturer');
  fields.drinkId=item.id;
  return fields;
}

export function byVolume(item,ml,lang) {
  check(item.unit==='ml' || item.unit==='fl oz US','Not liquid');
  return serving(item,portionMg(ml,1)/(item.size*(item.unit==='ml'?1:29.5735295625)),lang);
}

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
  const counts=Object.create(null);
  const current=list(db.root);
  for (let i=0;i<current.length;i++) counts[current[i].id]=0;
  function scan(i) {
    if (i===db.root.count) {
      done(current.filter(x=>counts[x.id]>0).sort((a,b)=>counts[b.id]-counts[a.id]));
      return;
    }
    db.read(i,rows=>{
      for (let k=0;k<rows.length;k++) {
        const id=rows[k].drinkId;
        if (counts[id]!==undefined) counts[id]++;
      }
      scan(i+1);
    });
  }
  scan(0);
}
