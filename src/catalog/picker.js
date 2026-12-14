import {list,serving} from './library.js';

export function picker() {
  let menu=[];
  let favorites=[];
  let index=-1;
  let count=1;
  function reset(page) {
    index=-1;
    page.menuText='Drinks';
    page.leftText='+60';
    page.middleText='+100';
    page.rightText='+150';
    page.undoText='Undo last';
    page.caption='Remaining (estimate)';
  }
  function refresh(root) {
    menu=list(root);
    favorites=root.favorites || [];
  }
  function choose(page,key) {
    if (index<0 && key!=='menu') return null;
    if (key==='menu' && index>=0) return {action:'load'};
    if (key==='menu' || key==='next' || key==='prev') {
      index=(index+(key==='prev'?-1:1)+menu.length)%menu.length;
      count=1;
    }
    const item=menu[index];
    const star=favorites.indexOf(item.id)>=0;
    if (key==='star') return {action:'star',id:item.id,enabled:!star};
    if (key==='portion') count=count===1?1.5:count===1.5?0.5:1;
    const fields=serving(item,count,'en');
    if (key==='save') return {action:'drink',fields};
    page.menuText='Back';
    page.todayText=fields.name;
    page.remainingText=fields.mg+' mg';
    page.caption=(item.market || 'Custom')+' / '+item.size+' '+item.unit;
    page.thresholdText='Serving x '+count;
    page.leftText='Prev';
    page.middleText='Add';
    page.rightText='Next';
    page.undoText=star?'Unfavorite':'Favorite';
    page.limitText='Portion';
    page.status=(index+1)+' / '+menu.length+' · '+fields.source;
    return {action:'browse'};
  }
  return {reset,refresh,choose};
}
