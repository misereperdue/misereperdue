const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const root=path.join(__dirname,"..");
const source=fs.readFileSync(path.join(root,"src/js/chat-pocket.js"),"utf8");
const rows=JSON.parse(fs.readFileSync(path.join(root,"emoji/misere/v61/catalog.json"),"utf8"));
const catalog=rows.map(([id,name,category],index)=>({id,name,category,index}));
function order(items, category) {
  const start=source.indexOf("  const pickerGroups=");
  const end=source.indexOf("  // RGI sequences",start); 
  assert.ok(start>=0&&end>start,"picker has a presentation-only ordering rule");
  return vm.runInNewContext(source.slice(start,end)+"; itemsForCategory(category)",{items,category});
}
function adjacent(ids,...group){
  assert.ok(group.every(id=>ids.includes(id)),"fixture contains "+group.join(", "));
  assert.equal(Math.max(...group.map(x=>ids.indexOf(x)))-Math.min(...group.map(x=>ids.indexOf(x))),group.length-1);
}
test("related cars, keys, belts, watches and cigars occupy consecutive picker slots",()=>{
  const ids=category=>order(catalog,category).map(x=>x.id);
  adjacent(ids("Vehicles"),"g_wagon","maybach_s680","escalade","phantom","toronto_police_cruiser","challenger_hellcat","bmw_750e","bentley_continental_gt","lamborghini_urus_se","porsche_911","range_rover_autobiography");
  adjacent(ids("Vehicles"),"hellcat","maybach_key","bmw_key","porsche_key","range_rover_key","rolls_royce_key","bentley_key","escalade_key");
  adjacent(ids("City & Sport"),"ttc_bus","ttc_streetcar","ttc_subway");
  adjacent(ids("Style"),"lv_belt","chanel_belt","fendi_belt","ferragamo_belt","gucci_belt");
  adjacent(ids("Jewelry"),"ap_swatch","richard_mille","royal_oak");
  adjacent(ids("Lifestyles"),"honey_bourbon","russian_cream");
});
test("the active pack has exactly 194 selectable items and retains the retired indices",()=>{
  const categories=new Set(catalog.map(x=>x.category));
  for(const category of categories){
    const displayed=Array.from(order(catalog,category));
    const expected=catalog.filter(x=>x.category===category&&!["king_von_no_smoke","birkin","cash_phone"].includes(x.id));
    assert.deepEqual(displayed.slice().sort((a,b)=>a.index-b.index),expected);
  }
  assert.equal([...categories].flatMap(category=>Array.from(order(catalog,category))).length,194);
  assert.equal(catalog.find(x=>x.id==="king_von_no_smoke").index,69);
  assert.equal(catalog.find(x=>x.id==="toronto_police_cruiser").index,61);
  const next={id:"future_car",category:"Vehicles",index:catalog.length};
  assert.equal(order([...catalog,next],"Vehicles").at(-1),next);
});

test("the new pack keeps Toronto venues, bottled waters and travel bags together",()=>{
  const ids=category=>order(catalog,category).map(x=>x.id);
  adjacent(ids("City & Sport"),"rogers","scotiabank_arena","toronto_sign");
  adjacent(ids("Drink"),"fiji","evian","voss");
  adjacent(ids("Style"),"lv_keepall","rimowa_silver");
  assert.ok(ids("City & Sport").includes("misery_2027"));
  assert.equal(catalog.some(x=>x.id.includes("pearson")),false);
  assert.equal(new Set(catalog.map(x=>x.id)).size,catalog.length);
});
