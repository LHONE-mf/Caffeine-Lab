import {add,edit} from '../storage/journal.js';
import {storedDose} from '../dose.js';
import {saveRecipe} from '../catalog/recipes.js';
import {chooseTime,clock,stamp} from './time.js';

export function editor(u) {
  const {draw,t,number}=u;
  u.prepare=(original,back,cursor)=>{
    let time=cursor?{at:original.at,offset:original.offset}:null;
    let base=original,fields=original;
    function setDose(mg,limits) {
      fields=Object.assign({},fields,storedDose(mg,limits),{source:'manual'});
      if (fields.drinkId==='manual' || fields.drinkId.indexOf('quick')===0) {
        fields.name=fields.mg+' mg';
        fields.drinkId='manual';
      }
      base=fields;
      view();
    }
    function range() {
      draw('range',t('range'),fields.mg+' mg','',[
        [t('fixed'),()=>setDose(fields.mg)],
        [t('unknown'),()=>setDose(fields.mg,{lo:null,hi:null})],
        ['min / max',()=>number('min',fields.lo,1,lo=>number('max',fields.hi,1,hi=>setDose(fields.mg,{lo,hi}),range),range)]
      ],view);
    }
    function scale(count) {
      if (count<=0) throw Error('Portion');
      const ratio=count/base.portion;
      const limits={lo:base.lo===null?null:base.lo*ratio,hi:base.hi===null?null:base.hi*ratio};
      const fixed=base.mg===base.lo && base.mg===base.hi;
      fields=Object.assign({},base,storedDose(base.mg*ratio,fixed?undefined:limits),{portion:count});
      view();
    }
    function commit() {
      if (time && time.at>u.now()) { u.page.note=t('future');return; }
      u.write((db,done,now,offset)=>{
        const when=time || {at:now,offset};
        if (cursor) edit(db,cursor.page,original.id,Object.assign({},fields,when),now,done);
        else add(db,fields,when.at,when.offset,now,done);
      });
    }
    function recipe() {
      u.write((db,done)=>{
        saveRecipe(db,{name:fields.name+' #'+db.seq,size:1,unit:'portion',
          mg:fields.mg,lo:fields.lo,hi:fields.hi});
        done();
      });
    }
    function view() {
      const bound=v=>v===null?'?':v;
      draw('entry',fields.name,fields.mg+' mg',time?stamp(clock(time.at,time.offset)):t('now'),[
        [t('save'),commit],[t('time'),()=>chooseTime(u,time,value=>{time=value;view();},view)],
        [t('amount'),()=>number('mg',fields.mg,1,n=>setDose(n),view)],
        ['× '+fields.portion,()=>number(t('portion'),fields.portion,0.5,scale,view)],
        [t('drink'),()=>u.catalog(d=>{base=d;fields=d;view();},view)],
        [t('recipe'),recipe],
        [t('range'),range],[bound(fields.lo)+'–'+bound(fields.hi)]
      ],back);
    }
    view();
  };
}
