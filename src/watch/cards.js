// Each token is one row. Two digits share a row, a colon joins a label
// and its value, | separates pages. IDs refer to the screen's own actions.
const layouts={
  setup:'0 23 4 1', settings:'0 1 2 3', display:'0 1 23', alerts:'0 1', data:'0 1 2',
  profile:'01 23 45 67', goals:'01 23 4', schedule:'0 12 34 56|7 8',
  more:'9 2 3', entry:'0 12 35 46',
  catalog:'01 2 34 56|7', range:'0 1 2', time:'0 12 34 5',
  calc:'0 1 23 45|67 89', detail:'0:1 2:3 4 5',
  graph:'01 23', graphTools:'1 2 3 4', metrics:'01 23 4:5 6:7', plan:'0:1 2:3 4:5 67|8 9',
  help:'0:1 2:3 4:5 6:7|8:9', pick:'01 2', simulation:'01 23 4 5|6:7 8:9',
  statsPlot:'01', statistics:'0 1 2 3|4 5', breakdown:'0 1 2 3|4 5 6', goalsReport:'0 1 2', awards:'0 1 2', confirm:'0 1', error:'0'
};
const foot={add:[10,8,null],number:[10,11,null],setup:[6,5,7],settings:[10,null,4],display:[10,null,4],alerts:[10,null,2],
  profile:[10,null,8],goals:[10,null,5],schedule:[10,null,9],time:[10,null,6]};
export function cards(u) {
  const p=u.page;
  let index=0,sections=[],keys=[];
  function render() {
    const screen=u.screen;
    const rows=sections[index];
    keys=[];
    function cell(id,pos,paired,caption) {
      let label=caption || p['b'+id] || '';
      const live=id!==null && u.enabled(id);
      const shortcut=screen==='add' && (id===0 || id===2);
      if (live && shortcut) label='+ '+label;
      else if (live && (screen==='settings' || screen==='more' || screen==='add')) label+=' ›';
      if (screen==='entry' && id===6) label+=' '+p.b7;
      const n=label.length;
      const size=paired?(n>12?16:n>9?19:22):(n>24?18:n>18?20:24);
      p['line'+pos]=label;
      p['size'+pos]=size+'px';
      p['tone'+pos]=!live?p.bg:(shortcut || screen==='entry' && id===0 || screen==='confirm' && id===1)?'#65312c':'#22262c';
      keys[pos]=live?id:null;
    }
    for(let i=0;i<4;i++) {
      const row=rows[i] || '';
      const pair=row.length===2;
      const a=row?Number(row[0]):null;
      const b=pair?Number(row[1]):null;
      const caption=row.length===3?p['b'+a]+'  ·  '+p['b'+row[2]]:'';
      const spaced=screen==='plan' && index?'68px':
        screen==='statistics'?(!index && i<2 && !u.enabled(a)?'34px':'54px'):null;
      p['row'+i]=row?(spaced || (screen==='graph'?'48px':sections.length>1?'50px':screen==='more'?'52px':'55px')):'0px';
      p['wide'+i]=pair?'164px':'334px';
      p['side'+i]=pair?'164px':'0px';
      cell(a,i*2,pair,caption);
      cell(b,i*2+1,pair,'');
    }
    const nav=foot[screen] || [10,11,12];
    for(let i=0;i<3;i++) {
      const id=nav[i];
      p['nav'+i]=id===null?'':p['b'+id] || '';
      const width=i===1?(screen==='breakdown'?'200px':screen==='plan'?'54px':screen==='more'?'94px':'104px'):
        screen==='graph' || screen==='plan' && i===2?'112px':'80px';
      p['navWidth'+i]=p['nav'+i]?width:'0px';
      keys[i+8]=id;
    }
    p.pager=sections.length>1?(index?'↑  2 / 2':'↓  1 / 2'):'';
    if (p.pager && !index && screen==='add') p.pager='↓  '+p.b7;
    if (p.pager && !index && screen==='statistics') p.pager=u.t('timeGoal')+' ›';
    p.turnHeight=p.pager?(screen==='plan' || screen==='statistics'?'60px':'40px'):'0px';
    p.route=screen;
    p.idList=keys.join(',');
  }
  u.arrange=()=>{
    const s=u.screen;
    index=0;
    let spec=layouts[s] || '';
    if (s==='graph' && u.enabled(4)) spec='04';
    if (s==='history') {
      let n=2;
      spec='01';
      while(n<8 && p['b'+n]!==u.t('editDay')) {
        spec+=' '+n+':'+(n+1);
        n+=2;
      }
      spec+=(n===8?'|':' ')+n+(p['b'+(n+1)]?String(n+1):'');
    }
    if (s==='add') {
      const fav=u.enabled(0),hot=u.enabled(2);
      spec=fav||hot?(fav?'01 ':'')+(hot?'23 ':'')+'45 69|7':'4 5 6 9|7';
      if(!fav) p.value=hot?u.t('often'):u.t('drink');
      p.note=fav || hot?'+ = '+u.t('save')+(fav && hot?' · '+u.t('often')+' ↓':''):'';
    }
    sections=spec.split('|').map(group=>group.split(' ').filter(row=>{
      for(let i=0;i<row.length;i++) if(p['b'+row[i]]) return true;
      return false;
    })).filter(group=>group.length);
    if (!sections.length) sections=[[]];
    const menu=s==='more',number=s==='number';
    p.navSize=s==='graph' && u.enabled(4)?'22px':'18px';
    p.axisWidth='206px';
    p.axisHeight='24px';
    p.stepSize='34px';p.stepWidth='52px';
    p.heading=menu?'0px':'72px';
    p.keypad=number?'216px':'0px';
    p.quick=menu?'66px':'0px';
    p.footer=s==='loading'?'0px':'52px';
    p.titleSize=String(p.title).length>18 || s==='graph'?'18px':'22px';
    p.valueSize=String(p.value).length>16?'22px':'30px';
    if(menu) p.note=p.b8;
    render();
  };
  u.flip=direction=>{
    if(sections.length<2) return;
    index=direction==='up'?1:direction==='down'?0:1-index;
    render();
  };
  u.slot=i=>{
    if(i===11) u.flip();
    else if(keys[i]!==null) u.press(keys[i]);
  };
}
