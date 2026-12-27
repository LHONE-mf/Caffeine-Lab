import {frequentIn} from '../catalog/servings.js';
import {convertVolume} from '../profile.js';
import {calculator} from './calculator.js';

export function drinks(u) {
  const {t,draw,number}=u;
  const {list,favorite,serving,manual,saveRecipe,removeRecipe}=u.drinkBook;
  const name=item=>item.name || item.names[u.lang];
  function save(entry) {
    u.write((db,done)=>{saveRecipe(db,entry);done();});
  }
  function catalog(index,select,back) {
    const items=list(u.root);
    const i=(index+items.length)%items.length;
    const item=items[i];
    const star=(u.root.favorites || []).indexOf(item.id)>=0;
    const view=()=>catalog(i,select,back);
    const liquid=item.unit==='ml'||item.unit==='fl oz US';
    const oz=u.prefs.oz;
    const size=liquid?convertVolume(item.size,item.unit==='ml'?'ml':'us fl oz',oz?'us fl oz':'ml'):item.size;
    let unit=item.unit;
    if (liquid) unit=oz?'US fl oz':'ml';
    else if (unit==='packet' || unit==='portion') unit=t(unit);
    const buttons=[
      [t('prev'),()=>catalog(i-1,select,back)],[t('more'),()=>catalog(i+1,select,back)],
      [t('add'),()=>select(serving(item,1,u.lang),view)],
      [t('portion'),()=>number(t('portion'),1,0.5,n=>select(serving(item,n,u.lang),view),view)],
      [t('fav')+(star?' −':' +'),()=>u.write((db,done)=>{favorite(db.root,item.id,!star);done();},null,true)],
      liquid?[t('volume')+' '+unit,()=>number(unit,Math.round(size*100)/100,1,n=>select(serving(item,n/size,u.lang),view),view)]:null,
      [item.name?t('edit'):t('copy'),()=>{
        if (item.formula) { calculator(u,item);return; }
        number('mg',item.mg,1,n=>save({id:item.id,name:item.name || name(item)+' #'+(u.seq+1),
          size:item.size,unit:item.unit,mg:n,lo:null,hi:null}),view);
      }]
    ];
    if (item.name) buttons.push([t('remove'),()=>u.confirm(name(item),()=>u.write((db,done)=>{
      removeRecipe(db.root,item.id);done();
    }),view)]);
    draw('catalog',name(item),Math.round(item.mg)+' mg',(item.market || t('custom'))+' · '+Math.round(size*100)/100+' '+unit,buttons,back);
  }
  u.catalog=(select,back)=>catalog(0,select,back);
  function manualInput() {
    number('mg',null,1,n=>u.prepare(manual(n),u.add),u.add);
  }
  function concentration() {
    number(t('dose100'),null,1,c=>number('ml',null,1,ml=>{
      if (c<0 || ml<=0) throw Error('Volume');
      const fields=manual(ml*c/100,{lo:null,hi:null});
      fields.name=c+' '+t('dose100');
      fields.portion=ml/100;
      u.prepare(fields,u.add);
    },u.add),u.add);
  }
  function shortcuts(favs,hot,pos) {
    const i=pos%Math.max(1,favs.length), j=pos%Math.max(1,hot.length);
    const fav=favs[i], often=hot[j];
    function direct(item) { return item?[name(item),()=>u.register(serving(item,1,u.lang))]:['—']; }
    function adjust(item) { return item?[t('portion')+' '+Math.round(item.mg)+' mg',()=>catalog(list(u.root).indexOf(item),u.prepare,u.add)]:null; }
    const cycle=favs.length>1 || hot.length>1;
    draw('add',t('add'),t('fav'),t('often')+' ↓',[
      direct(fav),adjust(fav),direct(often),adjust(often),
      [t('catalog'),()=>u.catalog(u.prepare,u.add)],[t('manual'),manualInput],
      [t('calc'),()=>calculator(u)],[t('dose100'),concentration],
      cycle?[t('cycle')+' ›',()=>shortcuts(favs,hot,pos+1)]:null,u.root.recipes.length?[t('custom'),()=>catalog(list(u.root).findIndex(x=>x.name),u.prepare,u.add)]:null
    ],u.reload);
  }
  u.add=()=>{
    const favs=list(u.root).filter(x=>(u.root.favorites || []).indexOf(x.id)>=0);
    const hits=u.root.roll && u.root.roll.hits;
    if (hits) {
      const match=item=>hits.find(pair=>pair[0]===item.id);
      const ranked=list(u.root).filter(match).sort((a,b)=>match(b)[1]-match(a)[1]);
      shortcuts(favs,ranked,0);
      return;
    }
    if (!u.hasRecords || u.hotSeq===u.seq) { shortcuts(favs,u.hasRecords?u.hot:[],0);return; }
    shortcuts(favs,[],0);
    u.page.note=u.t('wait');
    u.background((db,done)=>frequentIn(list(db.root),db,done),rows=>{
      u.hotSeq=u.seq;
      u.hot=rows.map(row=>list(u.root).find(item=>item.id===row.id)).filter(Boolean);
      shortcuts(favs,u.hot,0);
    },()=>{u.page.note=t('error');});
  };
}
