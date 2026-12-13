import {test} from "node:test";
import assert from "node:assert/strict";
import {localDestination,initialPlaces} from "../dist/discovery.mjs";
import {offlineRoute,project,along,osmPlace} from "../dist/corridor.mjs";
import {fitsHours,makeSlots,recommend,rankPlace} from "../dist/recommend.mjs";
import {preferencesFor,inferInterests} from "../dist/interests.mjs";
import {readRoute} from "../dist/route-form.mjs";
import {createJourney,validJourney,journeyText} from "../dist/itinerary.mjs";

function trip(a="Boston",b="New York",mode="car",notes="",days=1){
  const center=localDestination(b);
  return {...createJourney(b,"2026-12-12",days,3,center),transport:mode,origin:a,originLabel:a,fromPoint:localDestination(a),destinationLabel:b,notes};
}
function draft(t){return recommend(t,offlineRoute(t),initialPlaces(t.center));}
test("travel mode, order and distances shape a road day",()=>{
  const t=trip(),route=offlineRoute(t);
  assert.equal(route.source,"guide");
  assert.ok(Math.abs(project(route,along(route,.4)).progress-.4)<.01);
  const plan=draft(t);
  assert.ok(validJourney({...t,...plan}));
  const first=plan.days[0][0];
  assert.equal(first.pick.kind,"Breakfast");
  assert.ok(first.lat&&first.lng&&first.alternatives.length);
  assert.ok(plan.days[0].filter(s=>s.pick.route&&s.lat).length>=2);
  const reverse=trip("New York","Boston");
  assert.notEqual(draft(reverse).days[0][0].name,first.name);
});
test("scheduled trips respect an arrival window and never schedule road breaks",()=>{
  for(const mode of ["train","flight","bus","ferry"]){
    const t=trip("London","Paris",mode,"arrive at 2 pm, art museums");
    const {days,plan}=draft(t);
    assert.equal(plan.time,"14:00");
    assert.ok(days[0].every(s=>s.time>="14:00"&&!s.pick.route));
    assert.match(days[0].find(s=>s.pick.kind==="Explore").name,/Louvre|Orsay/);
  }
});
test("filter out closed venues, including early closing and overnight hours",()=>{
  const sat="2026-12-12";
  assert.equal(fitsHours("Mo-Fr 06:00-20:00; Sa-Su 08:00-11:00",sat,600,50),true);
  assert.equal(fitsHours("Mo-Fr 06:00-20:00; Sa-Su 08:00-11:00",sat,640,50),false);
  assert.equal(fitsHours("Fr 18:00-02:30",sat,45,45),true);
  assert.equal(fitsHours("sunrise-sunset",sat,600,60),null);
  assert.equal(fitsHours("Mo-Fr 09:00-18:00",sat,600,60),false);
});
test("declared needs and trip feasibility override soft matches and popularity",()=>{
  const t=trip("Boston","New York","car","wheelchair access, vegetarian, Indian cuisine");
  const context={t,pref:preferencesFor(t),route:offlineRoute(t)};
  const slot={kind:"Lunch",day:0,time:730,duration:50,date:t.start,progress:null};
  const p={name:"Test lunch",...{lat:40.72,lng:-73.99},wheelchair:"yes",vegetarian:true,category:"Restaurant",cuisine:"indian",hours:"24/7"};
  const score=extra=>rankPlace({...p,...extra},slot,context);
  assert.ok(score({}).score>score({cuisine:"greek"}).score);
  for(const x of [{hours:"08:00-12:30"},{wheelchair:"limited"},{wheelchair:undefined},{vegetarian:undefined},{lat:41}])assert.equal(score(x),null);
  assert.equal(rankPlace(p,{...slot,progress:.45},context),null);
  assert.ok(draft(t).days[0].every(p=>p.pick.unplaced));
});
test("family rest stops account for facilities and pets",()=>{
  const t=trip("Boston","New York","car","Traveling with a dog.");
  const route=offlineRoute(t),ctx={t,route,pref:preferencesFor(t)};
  const slot={kind:"Break",time:650,duration:25,date:t.start,progress:.5};
  const park={name:"Rest park",...along(route,.5),category:"Park"};
  const rank=props=>rankPlace({...park,...props},slot,ctx);
  assert.equal(rank({dogs:"no"}),null);
  assert.ok(rank({dogs:"yes",toilets:true,parking:true}).score>rank({}).score);
  assert.match(rank({}).check,/pet policy/);
});
test("edits survive replanning and trip notes stay private",()=>{
  const t=trip("Boston","New York","car","private detail 123");
  t.days[0].push({id:"mine",time:"09:15",name:"Family stop"});
  const result=draft(t);
  assert.deepEqual(result.days[0][0],t.days[0][0]);
  assert.doesNotMatch(journeyText({...t,...result}),/private detail/);
});
test("no repeated meals and no overnight driving claims on long routes",()=>{
  const t=trip("Boston","Seattle","car","frequent breaks",3);
  const {slots,partial}=makeSlots(t,{...offlineRoute(t),source:"road"},preferencesFor(t));
  assert.ok(partial&&slots.some(s=>s.kind==="Overnight"));
  for(let d=0;d<3;d++)for(const meal of ["Breakfast","Lunch","Dinner"])
    assert.ok(slots.filter(x=>x.day===d&&x.kind===meal).length<=1);
});
test("typed place ambiguity uses origin proximity and preserves explicit selections",()=>{
  const place=value=>({value,dataset:{}});
  const form={elements:{origin:place("Seattle"),destination:place("Portland"),notes:place(""),transport:place("car"),end:place(""),people:place("1")}};
  assert.equal(readRoute(form).center.region,"Oregon, USA");
  form.elements.destination.dataset.place=JSON.stringify(localDestination("Portland, Maine, USA"));
  assert.equal(readRoute(form).center.region,"Maine, USA");
});
test("catalog parsing and on-device AI are bounded to supported facts and interests",async()=>{
  const p=osmPlace({id:1,type:"node",lat:41,lon:-75,tags:{name:"Test",amenity:"cafe","diet:vegan":"yes",wheelchair:"yes",cuisine:"south_indian"}});
  assert.equal(p.cuisine,"south indian");
  assert.ok(p.vegetarian&&p.vegan);
  let destroyed=false;
  assert.deepEqual(await inferInterests("sleep",{availability:async()=>"downloadable"}),[]);
  const ai=await inferInterests("countryside",{availability:async()=>"available",create:async()=>({prompt:async()=>"outdoors, vegan, made-up",destroy(){destroyed=true;}})});
  assert.deepEqual(ai,["outdoors"]);assert.ok(destroyed);
  assert.deepEqual(preferencesFor({notes:"non-vegetarian"}).diet,[]);
});

test("limited-access roads can make a nearby stop unsuitable",async()=>{
  const {extraMinutes}=await import("../dist/corridor.mjs");
  assert.equal(extraMinutes([[0,600,540],[600,0,600],[540,360,0]],0,2,1),5);
  assert.equal(extraMinutes([[0,600,null],[],[540,360,0]],0,2,1),null);
  const t=trip(),route=offlineRoute(t),pref=preferencesFor(t),slot={progress:.6,kind:"Lunch",time:755,date:t.start,duration:45};
  const rank=detour=>rankPlace({...along(route,.6),category:"Restaurant",name:"Sample",detour},slot,{route,t,pref});
  assert.ok(rank(3).score>rank(11).score);
  assert.equal(rank(21),null);
  assert.equal(rank(null),null);
});
test("a leisurely drive still includes time for visits, and breakfast preferences stay in the morning",()=>{
  const t=trip("Boston","New York","car","frequent breaks and parks");
  const pref=preferencesFor(t);
  assert.ok(pref.relaxed&&!pref.interests.has("quick"));
  assert.ok(draft(t).days[0].some(s=>s.pick.kind==="Explore"));
  const slot={day:0,progress:null,kind:"Dinner",date:t.start,duration:60,time:1080};
  assert.equal(rankPlace({name:"Coffee",category:"Café",lat:40.72,lng:-73.99},slot,{t,pref,route:null}),null);
});

test("an unverified long connection does not invent rest stops, including late departures",()=>{
  const t=trip("New York","Delhi","car","leave at 11 pm",2);
  const result=draft(t);
  assert.equal(result.days[0][0].pick.kind,"Departure");
  assert.ok(result.plan.unknownRoute);
  assert.equal(result.days.flat().length,1);
});

test("the workspace loads the complete draft interface",async()=>{
  const {worldPlanner}=await import("../dist/world.mjs");
  const {schedule}=await import("../dist/trip-views.mjs");
  assert.equal(typeof worldPlanner,"function");
  const t=trip();
  Object.assign(t,draft(t));
  assert.match(schedule(t,0,false),/How we picked these stops/);
});
