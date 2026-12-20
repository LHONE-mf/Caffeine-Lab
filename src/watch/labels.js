export const themes=['#ff8975','#e7ba8d','#86dfbe','#90c7ff','#f0f1f3'];
export const languages=['auto','ru','en','zh'];
export function language(pref,system) {
  const name=pref && pref!=='auto'?pref:String(system || '').slice(0,2).toLowerCase();
  return name==='ru'||name==='zh'?name:'en';
}
export const words={
  menu:['Ещё','More','更多'], estimate:['Остаток сейчас','Est. remaining','当前估算剩余'], intake:['Выпито сегодня','Intake today','今日摄入'],
  concentration:['Концентрация','Concentration','估算浓度'],
  simulate:['Модель','Model','模拟'], noTime:['Нет времени','No time','无可用时间'],
  logNow:['Выпил?','Taken?','已饮用?'], latest:['Последнее','Latest','最晚时间'],
  until:['До сна','Until sleep','直到睡前'], noUpper:['Нет верх. гр.','No upper','上限未知'],
  past:['Время прошло','Time passed','时间已过'],
  withoutCup:['Синий · без','Blue · without','蓝色 · 原始'], withCup:['Оранж. · с','Orange · with','橙色 · 加入'],
  budget:['Бюджет','Budget','额度'], upper:['Верх','Upper','保守'], central:['Оценка','Base','估算'],
  once:['Разово','Once','单次'], limited:['Ограничено','Limited','有限'],
  home:['Главная','Home','首页'], add:['Добавить','Add','添加'], history:['История','History','历史'],
  settings:['Настройки','Settings','设置'], back:['Назад','Back','返回'], more:['Далее','Next','下一项'],
  prev:['Ранее','Prev','上一项'], done:['Готово','Done','完成'], save:['Записать','Save','保存'],
  skip:['Пропуск','Skip','跳过'], setup:['Настройка','Setup','初始设置'], profile:['Профиль','Profile','个人'],
  mass:['Масса','Weight','体重'], goal:['Цели и сон','Goals & sleep','目标和睡眠'], day:['За день','Daily','每日'],
  sleep:['Сон','Sleep','睡眠'], display:['Экран','Display','显示'], alert:['Уведомления','Alerts','提醒'],
  data:['Данные','Data','数据'], lang:['Язык','Language','语言'], theme:['Тема','Theme','主题'],
  repeat:['Повторить','Repeat','重复'], undo:['Отмена','Undo','撤销'], today:['Сегодня','Today','今天'],
  left:['Остаток','Remaining','估算剩余'], reload:['Обновить','Reload','刷新'], empty:['Нет записей','No records','暂无记录'],
  above:['Выше цели','Over goal','超出目标'], saved:['Сохранено','Saved','已保存'], error:['Ошибка','Error','错误'],
  wait:['Загрузка…','Loading...','加载中'], writing:['Запись…','Saving...','保存中'], invalid:['Проверьте ввод','Check input','请检查输入'],
  catalog:['Каталог','Drinks','饮品'], manual:['Вручную','Manual','手动'], calc:['Расчёт','Calculator','计算器'],
  fav:['Избранное','Favorite','收藏'], often:['Частые','Frequent','常用'], portion:['Порция','Serving','份量'],
  recipe:['Рецепт','Recipe','配方'], edit:['Изменить','Edit','修改'], remove:['Удалить','Delete','删除'],
  confirm:['Подтвердить?','Confirm?','确认操作？'], yes:['Да','Yes','是'], no:['Нет','No','否'],
  date:['ГГГГММДД','YYYYMMDD','年月日'], hour:['Часы','Hour','小时'], minute:['Минуты','Minute','分钟'],
  time:['Время','Time','时间'], now:['Сейчас','Now','现在'], future:['Будущее время','Future time','未来时间'],
  offset:['UTC минуты','UTC minutes','UTC 分钟'], clear:['Очистить','Clear','清除'], reset:['Сброс','Reset','重置'],
  all:['Все','All','全部'], off:['Выкл','Off','关'], on:['Вкл','On','开'], units:['Единицы','Units','单位'],
  range:['Диапазон','Range','范围'], fixed:['Фиксир.','Fixed','固定'], unknown:['Неизвестно','Unknown','未知'],
  beans:['Зёрна','Beans','咖啡豆'], method:['Способ','Method','方式'], grams:['Масса г','Grams','克'],
  arabica:['Арабика','Arabica','阿拉比卡'], robusta:['Робуста','Robusta','罗布斯塔'], decaf:['Декаф','Decaf','低因'],
  blend:['Смесь','Blend','混合'], instant:['Растворимый','Instant','速溶'], espresso:['Эспрессо','Espresso','浓缩'],
  filter:['Фильтр','Filter','滴滤'], press:['Френч-пресс','French press','法压'], turkish:['Турка','Turkish','土耳其'],
  moka:['Гейзер','Moka','摩卡壶'],cup:['Чашка','Cup','杯泡'],cold:['Холодный','Cold brew','冷萃'],
  aeropress:['AeroPress','AeroPress','爱乐压'], taken:['Выпито %','Drank %','饮用 %'], copy:['Копия','Copy','副本'],
  amount:['Доза','Dose','剂量'], drink:['Напиток','Drink','饮品'], deleteDay:['Удалить день','Delete day','删除整天'],
  loss:['Удаление приложения','Uninstalling app','卸载应用'], loss2:['Может стереть данные','May erase all data','可能丢失数据'],
  futureOnly:['Для новых доз','New doses only','仅限新记录'], visual:['Визуальные','Visual','视觉提醒'],
  vibrate:['Вибро н/д','Haptics N/A','振动不可用'], refresh:['Повторить чтение','Retry read','重新读取'],
  absorption:['Всас. мин','Absorb min','吸收 分钟'], elimination:['Вывед. ч','Elim. h','消除 小时'],
  limit:['Цель','Goal','目标'], without:['Нет цели','No goal','无目标'], system:['Система','System','系统'],
  weekdays:['Пн Вт Ср Чт Пт Сб Вс','Mo Tu We Th Fr Sa Su','一 二 三 四 五 六 日'],
  editDay:['Дата','Date','日期'], graph:['График','Graph','曲线'], peak:['Пик / кг / л','Peak / kg / L','峰值 / 单位'],
  dense:['Слишком много точек','Too many points','数据点过多'], plan:['План','Plan','计划'],
  number:['Число','Number','数字'], focus:['Головка','Crown','表冠'], out:['Отпустить','Release','释放'],
  volume:['Объём','Volume','体积'], cancel:['Отмена','Cancel','取消'], last:['Последняя','Last','最后'],
  custom:['Свои','My drinks','我的饮品'],portionUnit:['Порций','Servings','份数'], dose100:['мг/100 мл','mg/100 ml','毫克/100毫升'],
  stats:['Статистика','Statistics','统计'], week:['Неделя','Week','周'], month:['Месяц','Month','月'], year:['Год','Year','年'],
  avg:['Среднее за день','Daily average','日均值'], mgDay:['мг/д','mg/day','毫克/天'], period:['Период','Period','周期'],
  change:['К пред. периоду','Vs previous','较上期'], streak:['Серия записей','Log streak','连续记录'],
  atLeast:['не менее','at least','至少'], dayShort:['дн.','d','天'], awards:['Награды','Awards','成就'],
  warning:['Только для взрослых','Adults only','仅限成人'], model:['Оценка, не диагноз','Estimate only','仅供估算']
};
export function label(lang,k) {
  return words[k][lang==='ru'?0:lang==='zh'?2:1];
}
