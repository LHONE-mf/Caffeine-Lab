// Key numbers are stable controller actions, resolved through visible cards
// before each click. Each case starts with its own in-memory journal.
export function cases() {
  const start=[2,2,0,0,11,3,2,5,11,4,2,3,0,0,11,7];
  const home=[...start,12,5,'5h',12,11];
  const more=[...home,12],settings=[...more,3],add=[...home,0];
  const graph=[...more,9],plan=[...graph,12],model=[...plan,12];
  const manual=[...add,5,8,0,11],history=[...more,2],recipe=[...manual,5,0,9];
  const blue=[12,3,2,1,1,1,4,12,11];
  const goalZero=[2,2,0,0,11,3,2,0,0,11,4,2,3,0,0,11,7,...blue];
  const triple=[2,6,0,0,11,3,3,0,0,11,4,1,3,0,0,11,7,12,6,12,11];
  const stats=['weekEarlier',...start,12,4,'weekLater',12,5,'dayLater',12,2,'awardsSeed',16];
  const half=[0,4,3,0,15,5,11,0], filtered=[0,4,1,2,0];
  const drinks=[6,...half,...half,...filtered,12,4,'dayLater',12,2,16,3];
  const charts=[[14,23,50],6,12,4,[15,0,10],12,5,[16,12,0],2,16,11,11,12];
  const december=[...charts,...Array(11).fill(1)];
  const paths={
    breakdown:[...drinks,'markStats'],
    breakdownMg:[...drinks,11,'markStats'],
    breakdownEntries:[...drinks,11,11,'markStats'],
    breakdownTime:[...drinks,11,11,11,'markStats'],
    breakdownTimeTail:[...drinks,11,11,11,'next','markStats'],
    breakdownEmpty:[6,12,2,16,3,'markStats'],
    statsPlotYear:[...december,'markStats'],
    statsPlotMonth:[...december,12,'markStats'],
    statsPlotLine:[...december,12,11,1,'markStats'],
    statsPlotEmpty:[6,2,16,12,'markStats'],
    statsYearLast:[...charts.slice(0,-1),11,11,11,'next','markStats'],
    statsMidnight:[[14,23,50],6,12,4,[15,0,10],12,4,[16,12,0],2,16,'next','markStats'],
    statsOpposite:[[14,0,0],6,12,4,[15,12,0],12,4,[16,12,0],2,16,'next','markStats'],
    statsLastEmpty:[6,2,16,'next','markStats'],
    statsGoal:[...stats,'next',5,'markStats'],
    statsGoalEmpty:[6,2,16,'next',5,'markStats'],
    statsGoalLink:[...stats,'next','markStats'],
    statsYear:[...stats,11,11,'markStats'],statsYearEmpty:[6,2,16,11,11,'markStats'],stats:[...stats,'markStats'],statsAwards:[...stats,2,'markStats'],
    statsEmpty:[6,12,2,16,'markStats'],
    statsLoading:[6,12,2,'pending',16,'markStats'],
    statsError:[6,12,2,'readFail',16,'markStats'],
    triple,tripleMenu:[...triple,12],goalZero,goalPostZero:[...goalZero,12,4,1,7,7],goalFull:[...home,1],goalHalf:[...home,...blue],goalOff:[6,12,3,2,1,1,1,4],
    setup:[],loading:['hold'],empty:[6],emptyHistory:[6,12,2],error:['fail',6],
    home,more,settings,profile:[...settings,0],goals:[...settings,1],schedule:[...settings,1,4],
    sunday:[...settings,1,4,'next'],display:[...settings,2],mass:[...settings,0,0,7,0,11,8,12,3,2],alerts:[...settings,3],data:[...settings,4],
    reset:[...settings,4,2],add,other:[...add,'next'],favoriteCycle:[6,0,4,4,0,4,1,4,0,8],dailyHistory:[...home,2],sleepShortcut:[...home,10],catalog:[...add,4],portion:[...add,4,3],
    gel:[...add,4,1,1,1,1,1,1],colaUS:[6,12,3,2,2,4,0,4,1,1,1,1],strengthEntry:[...add,7,3,2,11,2,5,0,11],
    custom:recipe,copy:[...add,4,6],serving:[...add,4,5],recipeEdit:[...recipe,6],removeRecipe:[...recipe,7],favorite:[...recipe,4,0],frequent:[...add,4,2,0,0],
    input:[...add,5,8,0],invalid:[...add,5,11],strength:[...add,7],volume:[...add,7,3,2,11],
    entry:manual,time:[...manual,1],range:[...manual,6],bounds:[...manual,6,2,5,11],
    calc:[...add,6],blend:[...add,6,1,1,'next'],calculated:[...add,6,2,1,0,11,5,1,11,4,8,0,11,'next'],
    history,day:[...history,4],full:[...home,1,1,1,12,2],dayTools:[...home,1,1,1,12,2,'next'],detail:[...history,2],edit:[...history,2,4],remove:[...history,2,5],
    deleteDay:[...history,5],graph,cursor:[...graph,0,'point'],options:[...graph,4],reloaded:[...graph,4,4],long:[...graph,0],short:[...graph,0,0],rangeOn:[...graph,4,2],date:[...graph,4,1],historical:[...graph,4,1,11],
    peak:[...graph,4,3],plan,planMore:[...plan,'next'],help:[...plan,11],helpMore:[...plan,11,'next'],
    upper:[...plan,6],once:[...plan,7,0,1,3,0,11],disabled:[6,12,10],model,pick:[...model,1],
    modeled:[...model,0,8,0,11],delay:[...model,0,8,0,11,2,6,0,11],
    latest:[...model,0,8,0,11,'next'],noUpper:[...model,1,2,4],compare:[...model,0,8,0,11,11],
    taken:[...model,0,8,0,11,12],saved:[...home,1],over:[...home,1,1],busy:[...home,'pending',1],
    dense:[...start,...Array.from({length:65},()=>[12,5,'minute']).flat(),12,9]
  };
  for(let n=1;n<5;n++) {
    const theme=[12,3,2,...Array(n).fill(1),4];
    paths['theme'+n]=[...settings,2,...Array(n).fill(1),4];
    paths['statsYearTheme'+n]=[...stats.slice(0,-4),...theme,12,2,16,11,11,'markStats'];
    paths['statsGoalTheme'+n]=[...stats.slice(0,-4),...theme,2,16,'next',5,'markStats'];
    paths['planMoreTheme'+n]=[...home,...theme,12,9,12,'next'];
  }
  paths.planMoreUpper=[...plan,6,'next'];
  paths.planMoreEmpty=[6,12,10,'next'];
  return paths;
}
