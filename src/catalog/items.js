// Version 1. Amounts in mg per stated serving, no published interval.
function item(id,group,market,source,size,unit,mg,ru,en,zh) {
  return {id,group,market,source,size,unit,mg,lo:null,hi:null,
    basis:'No bounds published',names:{ru,en,zh}};
}
export const items=[
  item('espresso','coffee','EU','efsa',60,'ml',80,'Эспрессо','Espresso','浓缩咖啡'),
  item('filter','coffee','EU','efsa',200,'ml',90,'Фильтр','Filter coffee','滴滤咖啡'),
  item('black-tea','tea','EU','efsa',220,'ml',50,'Чёрный чай','Black tea','红茶'),
  item('red-bull-gb','energy','GB','rb',250,'ml',80,'Red Bull','Red Bull','红牛'),
  item('coke-us','cola','US','coke',12,'fl oz US',34,'Coca-Cola','Coca-Cola','可口可乐'),
  item('diet-us','cola','US','coke',12,'fl oz US',46,'Diet Coke','Diet Coke','健怡可乐'),
  item('gu-jet-us','sport','US','gu',1,'packet',40,'GU Jet Blackberry','GU Jet Blackberry','GU 黑莓能量胶'),
  item('plain','other','EU','efsa',50,'g',25,'Тёмный шоколад','Plain chocolate','黑巧克力'),
  item('milk','other','EU','efsa',50,'g',10,'Молочный шоколад','Milk chocolate','牛奶巧克力')
];
