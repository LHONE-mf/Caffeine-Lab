import {coffee} from './coffee.js';
import {serving,favorite} from './library.js';
import {check} from '../storage/records.js';

export function saveRecipe(db,entry) {
  const recipes=db.root.recipes;
  const index=recipes.findIndex(r=>r.id===entry.id);
  const id=index<0 ? 'user-'+db.seq : entry.id;
  check(!recipes.some((r,i)=>i!==index && r.id===id));
  const {mg,lo,hi}=entry.formula ? coffee(entry.formula) : entry;
  const {name,size,unit}=entry;
  check(typeof name==='string' && name.trim() && typeof size==='number');
  check(['ml','g','packet','fl oz US','portion'].indexOf(unit)>=0);
  const copy={id,name,size,unit,mg,lo,hi,origin:entry.formula?'raw':'manual'};
  if (entry.formula) copy.formula=JSON.parse(JSON.stringify(entry.formula));
  serving(copy,1,'en');
  if (index<0) recipes.push(copy);
  else recipes[index]=copy;
  return copy;
}

export function removeRecipe(root,id) {
  check(root.recipes.some(x=>x.id===id),'Not a recipe');
  favorite(root,id,false);
  root.recipes=root.recipes.filter(x=>x.id!==id);
}
