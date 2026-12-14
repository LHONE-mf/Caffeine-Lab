import {coffee,methods} from '../catalog/coffee.js';
import {storedDose} from '../dose.js';
import {saveRecipe} from '../catalog/recipes.js';

function point(value) { return {value,lo:null,hi:null}; }
export function calculator(u,existing) {
  const {draw,t,number}=u;
  const r=existing?JSON.parse(JSON.stringify(existing.formula)):{method:'espresso',kind:'arabica',fraction:1};
  const kinds=['arabica','robusta','blend','decaf','unknown'];
  const modes=methods.concat(['instant']);
  function cycle(key,values) {
    r[key]=values[(values.indexOf(r[key])+1)%values.length];
    if (key==='method') delete r.eta;
    else {
      delete r.w;delete r.arabica;delete r.robusta;delete r.arabicaShare;
    }
    view();
  }
  function field(key,title,scalar) {
    const value=scalar?r[key]:r[key] && r[key].value;
    const multiplier=key==='grams'?1:100;
    const shown=value===undefined?null:Math.round(value*multiplier*100)/100;
    return [title+' '+(shown===null?'—':shown),()=>number(title,shown,0.01,n=>{
      if (n<0 || (multiplier===100 && n>100)) throw Error('Value');
      r[key]=scalar?n/multiplier:point(n/multiplier);
      view();
    },view)];
  }
  function view() {
    let result=null;
    try { result=coffee(r); } catch(e) { /* Incomplete manual inputs stay unknown. */ }
    const name=existing?existing.name:t(r.method)+' #'+(u.seq+1);
    const buttons=[[t(r.method),()=>cycle('method',modes)],[t(r.kind),()=>cycle('kind',kinds)],
      field('grams','g',true),field('fraction',t('taken'),true),
      r.method==='instant'?null:field('eta','η %')];
    if (r.kind==='blend') buttons.push(field('arabicaShare','A %',true),field('arabica','wA %'),field('robusta','wR %'));
    else buttons.push(field('w','w %'));
    if (result) {
      buttons.push([t('recipe'),()=>u.write((db,done)=>{
        saveRecipe(db,{id:existing && existing.id,name,size:1,unit:'portion',formula:r});done();
      })],[t('add'),()=>u.prepare(Object.assign(storedDose(result.mg,result),{
        drinkId:'raw-'+r.method,portion:1,source:'raw',name}),view)]);
    }
    draw('calc',t('calc'),result?Math.round(result.mg)+' mg':'—',t('manual')+' · '+t('range')+' ?',buttons,u.add);
  }
  view();
}
