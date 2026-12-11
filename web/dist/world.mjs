import {dayAt,dateLabel,newId} from "./planner.mjs";
import {e,icon,dl} from "./ui.mjs";

const key="triageable.destination.v1.";
const draftKey="triageable.destination.draft";
const blocks=[
  [["10:00","Explore the city center","city center"],["14:00","Visit a local landmark","landmarks"]],
  [["10:00","Browse a local market","markets"],["14:00","Spend an afternoon outdoors","parks"]],
  [["10:00","Discover a museum or gallery","museums"],["14:00","Walk a new neighborhood","walking areas"]],
  [["10:00","Take a scenic walk","scenic walks"],["14:00","Find a local specialty","local food"]],
  [["10:00","Visit a favorite spot again","attractions"],["14:00","Pick up something for the road","local shops"]]
];
function valid(t) {
  return t && typeof t.id==="string" && typeof t.destination==="string" && t.destination.trim() &&
    /^\d{4}-\d{2}-\d{2}$/.test(t.start) && Number.isFinite(Date.parse(t.start)) &&
    Number.isInteger(t.people) && t.people>=1 && t.people<=6 && Array.isArray(t.days) && t.days.length>0 && t.days.length<=5 &&
    t.days.every(d=>Array.isArray(d)&&d.every(s=>s&&["id","time","name","query"].every(k=>typeof s[k]==="string")));
}
export function createJourney(destination,start,days,people) {
  return {id:newId(),destination:destination.trim(),start,people,days:blocks.slice(0,days).map(pair=>pair.map(([time,name,query])=>({id:newId(),time,name,query})))};
}
export function journeyText(t) {
  return [t.destination+" itinerary",t.people+" traveler"+(t.people===1?"":"s"),...t.days.flatMap((stops,i)=>["","Day "+(i+1)+" · "+dayAt(t.start,i),...stops.map(s=>s.time+"  "+s.name)])].join("\n");
}
function mapLink(query,destination){return "https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(query+", "+destination);}
function read(store,key){try{const value=JSON.parse(store.getItem(key));return valid(value)?value:null;}catch{return null;}}
export function worldPlanner({go,paint,message,modal}) {
  let current=null,day=0;
  try{current=read(sessionStorage,draftKey);}catch{}
  function saved(){try{return Object.keys(localStorage).filter(k=>k.startsWith(key)).map(k=>read(localStorage,k)).filter(Boolean).reverse();}catch{return [];}}
  function persist(force=false){
    try{sessionStorage.setItem(draftKey,JSON.stringify(current));}catch{}
    try{if(force||localStorage.getItem(key+current.id))localStorage.setItem(key+current.id,JSON.stringify(current));return true;}catch{message("Browser storage is unavailable. Download your itinerary to keep a copy.");return false;}
  }
  function start(form){current=createJourney(form.get("destination"),form.get("start"),Number(form.get("days")),Number(form.get("people")));day=0;persist();go("journey");}
  function rows(items){return items.map(t=>`<div class="saved-item"><div class="saved-symbol">${icon("compass",26)}</div><div><span class="eyebrow">ITINERARY</span><h2>${e(t.destination)}</h2><p>${e(dayAt(t.start,0))} · ${t.days.length} days</p></div><div class="saved-buttons"><button class="secondary" data-w="open" data-id="${e(t.id)}">Open trip</button><button class="icon-btn" data-w="delete" data-id="${e(t.id)}" aria-label="Delete ${e(t.destination)}">${icon("trash",17)}</button></div></div>`).join("");}
  const format=date=>dateLabel(date,{weekday:"short",month:"short",day:"numeric"});
  function view(){
    if(!current)return "";
    const t=current,stops=t.days[day],date=dayAt(t.start,day),kept=saved().some(s=>s.id===t.id);
    return `<div class="shell inner-page journey"><div class="page-intro"><p class="eyebrow">${icon("compass",15)} TRIP ITINERARY</p><h1>${e(t.destination)}</h1><p>${e(format(t.start))}${t.days.length>1?" – "+e(format(dayAt(t.start,t.days.length-1))):""} · ${t.people} traveler${t.people===1?"":"s"}</p></div><div class="world-actions"><button class="primary" data-w="save">${icon("bookmark",16)} ${kept?"Saved in this browser":"Save trip"}</button><button class="secondary" data-w="export">${icon("download",16)} Download itinerary</button></div>
      <div class="day-tabs" aria-label="Itinerary days">${t.days.map((_,i)=>`<button class="${i===day?"active":""}" ${i===day?'aria-current="true"':""} data-w="day" data-day="${i}">Day ${i+1}</button>`).join("")}</div>
      <section class="panel world-day"><p class="eyebrow">${e(format(date))}</p><h2>Day ${day+1}</h2><p class="muted">Use the suggested activities as a starting point, or add places you already have in mind.</p>
      <ul>${stops.map(s=>`<li><time>${e(s.time)}</time><div><strong>${e(s.name)}</strong><a href="${e(mapLink(s.query,t.destination))}" target="_blank" rel="noopener noreferrer">Explore on Maps ↗</a></div><button class="text-btn" data-w="edit" data-id="${e(s.id)}" aria-label="Edit ${e(s.name)}">Edit</button></li>`).join("")}</ul>
      <button class="secondary" data-w="add">${icon("plus",15)} Add a stop</button></section></div>`;
  }
  document.addEventListener("click",ev=>{
    const btn=ev.target.closest("[data-w]");if(!btn)return;
    const act=btn.dataset.w,id=btn.dataset.id;
    if(act==="open"){const t=saved().find(s=>s.id===id);if(t){current=t;day=0;persist();go("journey");}return;}
    if(act==="delete"){modal("Delete this saved trip?",`<p>This removes the itinerary from this browser.</p><div class="dialog-actions"><button class="secondary" data-act="close-dialog">Cancel</button><button class="danger" data-w="confirm-delete" data-id="${e(id)}">Delete trip</button></div>`);return;}
    if(act==="confirm-delete"){try{localStorage.removeItem(key+id);if(current?.id===id){current=null;sessionStorage.removeItem(draftKey);}paint();message("Trip deleted.");}catch{message("Could not delete this trip.");}return;}
    if(!current)return;
    if(act==="save"){if(persist(true)){paint();message("Trip saved. Future edits save automatically.");}return;}
    if(act==="day"){day=Number(btn.dataset.day);paint();return;}
    if(act==="export"){dl(current.destination.replace(/[^\p{L}\p{N} -]/gu,"").slice(0,70)+" itinerary.txt",journeyText(current),"text/plain;charset=utf-8");return;}
    const stop=current.days[day].find(s=>s.id===id);
    if(act==="remove"&&stop){current.days[day]=current.days[day].filter(s=>s.id!==id);persist();paint();return;}
    if(act==="add"||act==="edit"&&stop){
      modal(stop?"Edit stop":"Add a stop",`<form id="world-stop" data-id="${e(id||"")}"><label class="field"><span>Place or activity</span><input name="name" required maxlength="160" placeholder="e.g. Nishiki Market" value="${e(stop?.name||"")}"></label><label class="field"><span>Start time</span><input name="time" type="time" required value="${e(stop?.time||"12:00")}"></label><div class="dialog-actions">${stop?`<button type="button" class="text-btn" data-w="remove" data-id="${e(id)}">Remove stop</button>`:""}<button class="primary" type="submit">${stop?"Save changes":"Add stop"}</button></div></form>`);
    }
  });
  document.addEventListener("submit",ev=>{
    if(ev.target.id!=="world-stop")return;
    ev.preventDefault();const form=ev.target, fields=new FormData(form),name=String(fields.get("name")).trim();if(!name){form.elements.name.focus();return;}
    const stops=current.days[day],stop=stops.find(s=>s.id===form.dataset.id);
    const query=stop?.name===name?stop.query:name;
    if(stop)Object.assign(stop,{name,query,time:fields.get("time")});else stops.push({id:newId(),name,query,time:fields.get("time")});
    stops.sort((a,b)=>a.time.localeCompare(b.time));persist();paint();message(stop?"Stop updated.":"Stop added.");
  });
  return {start,view,saved,rows,get current(){return current;}};
}
