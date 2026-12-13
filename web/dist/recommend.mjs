import {dayAt,newId} from "./planner.mjs";
import {distance,located,normalize,isFood,unique} from "./discovery.mjs";
import {along,project,roadTrip,curated,estimateDetours} from "./corridor.mjs";
import {preferencesFor} from "./interests.mjs";

const days=["Su","Mo","Tu","We","Th","Fr","Sa"];
const toMinutes=s=>Number(s.slice(0,2))*60+Number(s.slice(3));
const round=n=>Math.round(n/5)*5;
const clock=n=>[Math.floor(n/60),n%60].map(x=>String(x).padStart(2,"0")).join(":");

// Only decide when the complete weekly rule is understood. Holidays and
// exceptions still need checking, even for a regular-hours match.
export function fitsHours(hours,date,at,duration){
  if(!hours)return null;
  if(hours==="24/7")return true;
  const weekday=new Date(date+"T12:00:00Z").getUTCDay();
  let ok=false;
  for(const part of hours.split(";")){
    const m=part.trim().match(/^(?:((?:Mo|Tu|We|Th|Fr|Sa|Su)(?:[-,](?:Mo|Tu|We|Th|Fr|Sa|Su))*)\s+)?(off|closed|\d\d:\d\d-\d\d:\d\d(?:,\s*\d\d:\d\d-\d\d:\d\d)*)$/);
    if(!m)return null;
    const includes=d=>!m[1]||m[1].split(",").some(range=>{
      const [a,b=a]=range.split("-").map(x=>days.indexOf(x));
      return a>b?d>=a||d<=b:d>=a&&d<=b;
    });
    if(/off|closed/.test(m[2])){
      if(includes(weekday))return false;
      continue;
    }
    for(const pair of m[2].split(",")){
      const [a,b]=pair.trim().split("-").map(toMinutes);
      if(includes(weekday)&&a<=at&&at+duration<=(b<=a?b+1440:b))ok=true;
      if(b<=a&&includes((weekday+6)%7)&&at+duration<=b)ok=true;
    }
  }
  return ok;
}

export function makeSlots(t,route,pref){
  const road=roadTrip(t),active=["walk","bike"].includes(t.transport);
  const scheduled=!road&&!active;
  const slots=[];
  const cap=t.days.length;
  const meal=!pref.avoid.includes("food")&&!pref.allergy;
  const fast=pref.interests.has("quick"),stride=pref.relaxed||pref.pet?85:fast?145:115;
  const total=route?.minutes||0;
  let day=0,at=scheduled?pref.arrival:pref.start;
  function put(kind,time,duration,progress=null){
    time=round(time);
    if(day>=cap||time<0||time+duration>=1440)return;
    slots.push({day,kind,time,duration,progress,date:dayAt(t.start,day)});
  }
  let partial=false;
  if(road||active){
    if(!route){
      put("Departure",Math.min(1410,at),15);
      return {slots,partial:true,scheduled,unlocated:true};
    }
    if(route.source==="direct"&&total>540){
      put("Departure",Math.min(1410,at),15);
      return {slots,partial:true,scheduled,unknownRoute:true};
    }
    let elapsed=0,driving=0;
    while(elapsed<total&&day<cap){
      const remaining=total-elapsed;
      let hop=Math.min(remaining,stride);
      if(elapsed===0&&at>=300&&at<570&&remaining>80&&meal&&!pref.noBreakfast&&!pref.direct)hop=Math.min(65,hop);
      if(remaining-hop<35)hop=remaining;
      if(driving+hop>540||at+hop>=1410){
        if(!driving&&!slots.some(s=>s.day===day))put("Departure",Math.min(1410,at),15);
        if(day+1>=cap){
          if(!slots.some(s=>s.day===day))put("Break",Math.min(1400,at),15,elapsed/total);
          partial=true;break;
        }
        if(driving>0)put("Overnight",Math.min(1375,at),45,elapsed/total);
        day++;driving=0;at=480;continue;
      }
      driving+=hop;elapsed+=hop;at+=hop;
      if(elapsed>=total)break;
      if(pref.direct)continue;
      let kind=meal&&at>=330&&at<650&&!pref.noBreakfast&&!slots.some(s=>s.kind==="Breakfast"&&s.day===day)?"Breakfast":
        meal&&at>=690&&at<870?"Lunch":meal&&at>=1050&&at<1200?"Dinner":"Break";
      if(slots.some(s=>s.kind===kind&&s.day===day))kind="Break";
      const duration=kind==="Break"?(pref.relaxed?30:20):fast?25:45;
      put(kind,at,duration,elapsed/total);
      at+=duration;
    }
    at+=20;
  }
  if(!partial){
    // Times on a scheduled journey are local destination planning windows.
    if(!pref.direct||scheduled){
      if(at<620&&meal&&!pref.noBreakfast&&!slots.some(s=>s.day===day&&s.kind==="Breakfast")){
        put("Breakfast",Math.max(420,at),40);
        at=Math.max(420,at)+65;
      }
      if(at>=675&&at<=850&&meal&&!slots.some(s=>s.day===day&&s.kind==="Lunch")){
        put("Lunch",at,55);at+=85;
      }
      if(at<=1070&&!fast){
        put("Explore",at,75);at+=110;
      }
      if(meal&&at<1190){
        if(at<=850&&!slots.some(s=>s.day===day&&s.kind==="Lunch"))put("Lunch",Math.max(735,at),55);
        else if(at>=920&&!slots.some(s=>s.day===day&&s.kind==="Dinner"))put("Dinner",Math.max(1080,at),60);
      }
    }
    if(!slots.some(s=>s.day===day))put("Arrival",Math.min(1400,Math.max(0,at-20)),15);
    for(day++;day<cap;day++){
      put("Explore",600,95);
      if(meal)put("Lunch",755,60);
      put("Explore",pref.relaxed?930:890,90);
    }
  }
  return {slots,partial,scheduled};
}

export function searchAreas(t,route,slots){
  const areas=[];
  const add=(p,radius)=>{if(located(p)&&!areas.some(x=>distance(x,p)<1))areas.push({...p,radius});};
  if(route&&route.source!=="direct"){
    for(const s of slots.filter(s=>s.progress!=null&&s.kind!=="Overnight").slice(0,4))add({...along(route,s.progress),kind:s.kind},3300);
  }else if(route&&route.length<8)add(along(route,.5),1300);
  add(t.center,2400);
  return areas;
}

const foodKinds=["Breakfast","Lunch","Dinner"];
const outdoors=/park|garden|picnic|beach|viewpoint|greenway|trail|waterfront/i;
const easy=/rest area|service area|fuel|picnic|park|garden|viewpoint|playground/i;
const culture=/museum|gallery|exhibit|art cent/i;
const families=/playground|zoo|aquarium|science|children|family/i;
const cafe=/caf[eé]|bakery|coffee/i;
function typeOf(p){
  if(isFood(p))return "food";
  if(outdoors.test(p.category+" "+p.name))return "outdoors";
  if(culture.test(p.category+" "+p.name))return "culture";
  if(/fuel|service area|rest area/i.test(p.category))return "service";
  return "sights";
}
export function rankPlace(p,slot,ctx){
  const {pref,route,t}=ctx,road=slot.progress!=null;
  if(!located(p)||!p.name||!located(t.center))return null;
  const food=foodKinds.includes(slot.kind),kind=typeOf(p),cuisine=normalize(p.cuisine||"");
  if(pref.avoid.includes(kind)||pref.avoidCuisine.some(x=>cuisine.includes(x)))return null;
  if(pref.access&&p.wheelchair==="no"||pref.mobility&&p.wheelchair!=="yes")return null;
  if(pref.pet&&p.dogs==="no")return null;
  if(pref.avoid.includes("coffee")&&cafe.test(p.category))return null;
  if(kind==="food"&&(pref.allergy||!pref.diet.every(d=>p[d])))return null;
  if(food&&kind!=="food"||!food&&kind==="food")return null;
  if(slot.kind==="Breakfast"&&!(cafe.test(p.category)||p.breakfast||/breakfast|brunch|pancake|bagel/.test(cuisine)))return null;
  if(food&&slot.kind!=="Breakfast"&&cafe.test(p.category)&&!p.cuisine)return null;
  if(slot.kind==="Break"&&!easy.test(p.category))return null;
  if(slot.kind==="Explore"&&kind==="service"||/dog park/i.test(p.category)&&!pref.pet)return null;
  if(slot.kind==="Explore"&&/playground/i.test(p.category)&&!pref.interests.has("family"))return null;
  if(slot.kind==="Overnight"||slot.kind==="Arrival"||slot.kind==="Departure")return null;
  if(distance(p,t.center)<.04||located(t.fromPoint)&&distance(p,t.fromPoint)<.04)return null;
  let score=0,progress=null;
  const why=[];
  if(road){
    if(!route||route.source==="direct")return null;
    const point=p.projection||project(route,p);
    progress=point.progress;
    const delta=Math.abs(progress-slot.progress)*route.minutes;
    const limit=pref.interests.has("quick")?1.6:route.source==="guide"?6:4;
    if(point.gap>limit||delta>Math.min(40,route.minutes*.18)||progress<.04||progress>.96)return null;
    score+=35-20*point.gap/limit-.45*delta;
    if(p.detour!==undefined){
      if(p.detour===null||p.detour>(pref.interests.has("quick")?10:20))return null;
      score+=14-p.detour*1.9;
      why.push("Est. "+(p.detour||"<1")+" min extra driving");
    }else why.push(route.source==="road"?`${point.gap<.1?"Within 100 m":point.gap.toFixed(1)+" km"} from the route line`:"Along the suggested corridor");
  }else{
    const gap=distance(t.center,p);
    const max=t.transport==="walk"||pref.relaxed?2.5:8;
    if(gap>max)return null;
    score+=25-16*gap/max;
    why.push(`${gap.toFixed(1)} km from the destination`);
  }
  const at=round(slot.time+(road?(progress-slot.progress)*route.minutes+(p.detour||0)/2:0));
  if(slot.kind==="Lunch"&&(at<660||at>910)||slot.kind==="Breakfast"&&at>665||slot.kind==="Dinner"&&at<990)return null;
  if(at<0||at+slot.duration>=1440)return null;
  const open=fitsHours(p.hours,slot.date,at,slot.duration);
  if(open===false)return null;
  if(open)score+=14;
  if(p.curated)score+=8;
  if(pref.access&&p.wheelchair==="yes"){score+=32;why.unshift("Wheelchair access listed");}
  const match=pref.wanted.find(x=>cuisine.includes(x));
  if(food&&match){score+=40;why.unshift(match.charAt(0).toUpperCase()+match.slice(1)+" cuisine");}
  if(food&&pref.diet.length)why.unshift("Diet options listed");
  if(food&&slot.kind==="Breakfast"&&p.breakfast){score+=10;why.push("Breakfast served");}
  if(food&&slot.kind!=="Breakfast"&&/restaurant|market|food court/i.test(p.category))score+=8;
  if(slot.kind==="Breakfast"&&pref.interests.has("coffee")&&cafe.test(p.category)){score+=20;why.unshift("Coffee stop");}
  if(!food&&pref.interests.has(kind)){score+=24;why.unshift(kind==="culture"?"Art & culture":kind==="outdoors"?"Outdoor stop":"Local sight");}
  if(pref.interests.has("family")&&families.test(p.category+p.name)){score+=20;why.unshift("Family outing");}
  if(road&&p.parking){score+=8;why.push("Parking listed");}
  if(road&&p.toilets){score+=t.people>2?12:8;why.push("Restrooms listed");}
  if(pref.pet&&(p.dogs==="yes"||p.dogs==="leashed"||p.category==="Dog park")){score+=24;why.unshift("Dogs allowed per listing");}
  if(pref.pet&&kind==="outdoors")score+=9;
  if(slot.kind==="Break"&&kind==="service")score+=8;
  const checks=[];
  if(!open)checks.push("hours");
  if(pref.access&&p.wheelchair!=="yes")checks.push("access");
  if(pref.pet&&!["yes","leashed"].includes(p.dogs)&&p.category!=="Dog park")checks.push("pet policy");
  if(food&&pref.diet.length)checks.push("menu");
  if(food&&pref.wanted.length&&!match)checks.push("cuisine");
  if(open)why.push("Fits regular hours");
  return {score,progress,at,place:p,why:why.slice(0,3).join(" · "),check:checks.length?"Check "+checks.join(", "):""};
}

function selected(x,slot){
  const p=x.place;
  return {name:p.name,query:p.name+(p.region?", "+p.region:""),category:p.category,lat:p.lat,lng:p.lng,
    time:clock(x.at),pick:{kind:slot.kind,region:p.region,why:x.why,check:x.check,source:p.source,duration:slot.duration,route:slot.progress!=null}};
}

function unresolved(t,slot,ctx){
  const {pref,route}=ctx;
  const road=slot.progress!=null,known=road&&route&&route.source!=="direct";
  const near=known?along(route,slot.progress):null;
  const [name,query]=({
    Break:[pref.pet?"Pet & stretch break":"Stretch & restroom break",pref.pet?"dog park":"rest area with restrooms"],
    Explore:[pref.interests.has("outdoors")?"Outdoor visit":"Local highlights",pref.interests.has("outdoors")?"parks":pref.interests.has("culture")?"museums":"tourist attractions"],
    Departure:["Depart from "+t.origin,t.originLabel],Arrival:["Arrive in "+t.destination,t.destinationLabel],Overnight:["Overnight break","hotels"]
  })[slot.kind]||[slot.kind+" break",`${pref.wanted[0]||""} ${slot.kind} ${slot.kind==="Breakfast"?"cafés":"restaurants"}`.trim()];
  const where=known?`near ${near.lat.toFixed(3)},${near.lng.toFixed(3)}`:road?`between ${t.originLabel} and ${t.destinationLabel}`:`near ${t.destinationLabel}`;
  const why=slot.kind==="Departure"?"Check route and departure time":slot.kind==="Arrival"?"Flexible arrival window":known?`Around km ${Math.round(route.km*slot.progress)} · Choose a location`:road?"Choose a location along your route":"Choose a place near your destination";
  return {name,time:clock(slot.time),query:["Arrival","Departure"].includes(slot.kind)?query:query+" "+where,
    pick:{kind:slot.kind,why,unplaced:true,duration:slot.duration,route:road}};
}

export async function withDetours(t,route,items,ai){
  if(route?.source!=="road")return items;
  const pref=preferencesFor(t,ai);
  const slots=makeSlots(t,route,pref).slots.filter(s=>s.progress!=null&&s.kind!=="Overnight").slice(0,3);
  if(!slots.length)return items;
  const pool=unique([...items.filter(p=>!p.limited),...curated(route,t.center),...items.filter(p=>p.limited)]);
  const groups=slots.map(s=>pool.map(p=>rankPlace(p,s,{pref,route,t})).filter(Boolean)
    .sort((a,b)=>b.score-a.score).slice(0,5).map(x=>x.place)).filter(g=>g.length);
  const times=await estimateDetours(route,groups);
  if(!times.size)return items;
  return pool.map(p=>times.has(p)?{...p,detour:times.get(p)}:p);
}

// A bounded beam search optimizes the whole day. It can pass up the
// highest-ranked individual stop for a pair with less travel between them.
export function recommend(t,route,items,ai=[]){
  const pref=preferencesFor(t,ai),{slots,partial,scheduled,unlocated,unknownRoute}=makeSlots(t,route,pref);
  const ctx={pref,route,t};
  const base=curated(route,t.center);
  const pool=unique([...items.filter(p=>!p.limited),...base,...items.filter(p=>p.limited)]).map(p=>({...p,projection:route&&route.source!=="direct"?project(route,p):null}));
  const lists=t.days.map(d=>d.filter(s=>!s.pick||s.kept));
  const used=new Set(lists.flat().map(p=>normalize(p.name)));
  let missing=0;
  for(let day=0;day<lists.length;day++){
    const manual=lists[day].map(s=>toMinutes(s.time));
    const free=(n,len)=>manual.every(m=>n+len+15<=m||m+75<=n);
    const windows=slots.filter(s=>s.day===day&&free(s.time,s.duration));
    let beams=[{score:0,chosen:[],end:0,progress:-1}];
    for(const slot of windows){
      const options=pool.filter(p=>!used.has(normalize(p.name))).map(p=>rankPlace(p,slot,ctx)).filter(x=>x&&free(x.at,slot.duration)).sort((a,b)=>b.score-a.score).slice(0,12);
      const next=[];
      for(const b of beams){
        for(const x of [...options,null]){
          const at=x?.at??slot.time,progress=x?.progress??slot.progress,prev=b.chosen.at(-1)?.x;
          if(b.end>at||progress!=null&&progress<=b.progress)continue;
          if(x&&b.chosen.some(y=>y.x&&normalize(y.x.place.name)===normalize(x.place.name)))continue;
          let bonus=0;
          if(x&&isFood(x.place)){
            const brand=normalize(x.place.name).split(" ")[0];
            if(brand.length>=4&&b.chosen.some(y=>y.x&&isFood(y.x.place)&&normalize(y.x.place.name).split(" ")[0]===brand))bonus-=18;
          }
          if(prev&&x&&progress==null&&prev.progress==null){
            const km=distance(prev.place,x.place);
            const speed=t.transport==="walk"?4:t.transport==="bike"?12:18;
            if(b.end+km*72/speed>at)continue;
            bonus-=km*(pref.relaxed?6:3);
            if(prev.place.category===x.place.category)bonus-=12;
          }
          next.push({score:b.score+(x?x.score+35:-15)+bonus,chosen:[...b.chosen,{x,slot,options}],end:at+slot.duration,progress:progress??b.progress});
        }
      }
      if(next.length)beams=next.sort((a,b)=>b.score-a.score).slice(0,16);
    }
    const chosen=beams[0].chosen;
    for(const {x} of chosen)if(x)used.add(normalize(x.place.name));
    for(const [i,{x,slot,options}] of chosen.entries()){
      if(!x&&day>0&&slot.kind==="Explore"&&lists[day].some(s=>s.pick?.unplaced&&s.pick.kind==="Explore"))continue;
      const s=x?selected(x,slot):unresolved(t,slot,ctx);
      if(!x&&slot.kind!=="Arrival")missing++;
      const before=chosen[i-1],after=chosen[i+1];
      const alternatives=options.filter(y=>{
        if(used.has(normalize(y.place.name))||Math.abs(y.at-(x?.at??slot.time))>20)return false;
        if(before&&y.at<(before.x?.at??before.slot.time)+before.slot.duration+15)return false;
        if(after&&y.at+slot.duration+15>(after.x?.at??after.slot.time))return false;
        return true;
      }).slice(0,3).map(y=>selected(y,slot));
      lists[day].push({...s,id:newId(),alternatives});
    }
    lists[day].sort((a,b)=>a.time.localeCompare(b.time));
  }
  const routeInfo=roadTrip(t)&&route&&route.source!=="direct";
  const path=routeInfo?route.path.filter((p,i,a)=>i%Math.ceil(a.length/400)===0||i===a.length-1).map(p=>[p.lat,p.lng]):null;
  return {days:lists,plan:{path,source:routeInfo?route.source:null,km:routeInfo?route.km:null,minutes:routeInfo?route.minutes:null,
    time:clock(scheduled?pref.arrival:pref.start),scheduled,missing,partial,unlocated,unknownRoute,ai:!!ai.length,
    allergy:pref.allergy,access:pref.mobility,pet:pref.pet,food:pref.diet.length>0}};
}
