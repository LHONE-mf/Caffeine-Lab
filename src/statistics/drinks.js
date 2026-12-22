import { items } from '../catalog/items.js';
import { methods } from '../catalog/coffee.js';

export const intervalOf = row=>Math.floor(new Date(row.at+row.offset*60000).getUTCHours()/4);

const itemFor = id=>items.find(item=>item.id===id);
export function rankedDrink(id) {
  if (itemFor(id)) return true;
  if (id.slice(0,5)!=='user-' || id.length===5) return false;
  for (let i=5;i<id.length;i++) if (id[i]<'0' || id[i]>'9') return false;
  return true;
}
export function drinkCategory(row) {
  const id=row.drinkId;
  const item=itemFor(id);
  if (item) return item.group;
  if (row.source==='raw' || id==='raw-instant' ||
      (id.slice(0,4)==='raw-' && methods.indexOf(id.slice(4))>=0)) return 'coffee';
  return null;
}

export function topFive(rows, metric) {
  const ranked = rows.slice().sort((a,b)=>b[metric]-a[metric]);
  if (ranked.length<=5 || ranked[4][metric]!==ranked[5][metric]) {
    return {leaders:ranked.slice(0,5),cutoffTie:null};
  }
  const value = ranked[4][metric];
  const leaders = ranked.filter(row=>row[metric]>value);
  return {leaders,cutoffTie:{
    slots:5-leaders.length,
    candidates:ranked.filter(row=>row[metric]===value)
  }};
}

// Keep drink IDs bounded. If the limit is reached, categories remain exact
// and rankings are unavailable. Never display a top based on a partial set.
export function breakdown(lang) {
  let drinks=Object.create(null), count=0;
  const intervals=[0,0,0,0,0,0];
  const groups=Object.create(null);
  function add(map,key,name,mg) {
    const row=map[key] || (map[key]={name,recordedMg:0,entries:0});
    row.recordedMg+=mg;
    row.entries++;
  }
  return {
    include(row) {
      intervals[intervalOf(row)]+=row.mg;
      const group=drinkCategory(row) || 'unknown';
      add(groups,group,group,row.mg);
      if (!drinks || !rankedDrink(row.drinkId)) return;
      if (!drinks[row.drinkId] && ++count>64) {drinks=null;return;}
      const item=itemFor(row.drinkId);
      add(drinks,row.drinkId,item?item.names[lang]:row.name.slice(0,16),row.mg);
    },
    finish() {
      const categories=Object.keys(groups).map(key=>groups[key]);
      if (!drinks) return {categories,intervals};
      const rows=Object.keys(drinks).map(key=>drinks[key]);
      return {categories,intervals,byMg:topFive(rows,'recordedMg'),byEntries:topFive(rows,'entries')};
    }
  };
}
