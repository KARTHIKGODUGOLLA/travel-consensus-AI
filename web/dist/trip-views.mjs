import {e,icon,select} from "./ui.mjs";
import {dateLabel,dayAt} from "./planner.mjs";
import {leg,mapLink,directions,samePlace} from "./itinerary.mjs";
import {located} from "./discovery.mjs";
import {dayColor} from "./atlas.mjs";

const dateTitle=date=>dateLabel(date,{weekday:"long",month:"short",day:"numeric"});
const range=t=>dateLabel(t.start)+(t.days.length>1?" – "+dateLabel(dayAt(t.start,t.days.length-1)):"");
const count=n=>n+" stop"+(n===1?"":"s");
export function workspace(t,kept){
  return `<div class="workspace shell">
    <header class="trip-intro"><div>
      <h1 id="page-title">${e(t.destination)}</h1>
      <button data-w="details" class="trip-details" title="Edit dates, travelers, budget and interests">${icon("calendar",16)} ${range(t)} · ${t.people} traveler${t.people===1?"":"s"} ${t.budget?"· $"+e(t.budget)+" budget":""} ${icon("edit",15)}</button>
    </div>
    <div class="trip-tools">
      <button class="secondary" data-w="export">${icon("download",17)} Download</button>
      <button class="primary" data-w="save">${icon(kept?"check":"bookmark",17)} ${kept?"Saved":"Save trip"}</button>
    </div></header>
    <div class="trip-grid">
      <nav class="trip-sidebar" aria-label="Trip navigation"></nav>
      <div class="trip-editor"></div>
      <section class="atlas" aria-label="Interactive trip map">
        <div class="map-bar"><div class="map-range"><button data-w="range" data-all="0">Day</button><button data-w="range" data-all="1">All days</button></div>
        <button data-w="pin" aria-pressed="false">Drop a pin</button><button data-w="fit" aria-label="Fit map to places" title="Fit map to places">${icon("compass",20)}</button></div>
        <div id="trip-map"></div><div class="map-notice" hidden>Map tiles unavailable. Pins show approximate locations.</div>
        <p class="map-caption"></p>
      </section>
    </div></div>`;
}
export function navigation(t,day,tab){
  const nav=(id,title,symbol)=>`<button data-w="tab" data-tab="${id}" aria-pressed="${tab===id}">${icon(symbol,17)} ${title}</button>`;
  return `${nav("explore","Explore","compass")}${nav("wishlist",`Wishlist · ${t.wishlist.length}`,"heart")}
    <div class="days-heading">Itinerary</div>
    ${t.days.map((stops,i)=>`<button data-w="day" data-day="${i}" data-drop-day="${i}" aria-pressed="${tab==="day"&&i===day}" style="--day-color:${dayColor(i)}">
      <span class="day-dot"></span><span>Day ${i+1}<small>${dateLabel(dayAt(t.start,i))}</small></span><span class="stop-count">${stops.length}</span></button>`).join("")}`;
}
function stopRow(t,day,s,i){
  const prev=t.days[day][i-1];
  const travel=prev&&leg(prev,s,t.mode);
  const attrs=`data-id="${e(s.id)}"`;
  return `<li>${travel?`<a class="leg" href="${e(directions(prev,s,t.mode))}" target="_blank" rel="noopener">${icon("route",15)} ${travel}</a>`:""}
    <div data-stop="${e(s.id)}" data-position="${i}" class="schedule-stop">
      <span class="grip" aria-hidden="true"></span>
      <button class="stop-focus" data-w="focus" ${attrs} ${located(s)?"":"disabled"} aria-label="Show ${e(s.name)} on map">${i+1}</button>
      <div class="stop-body"><time>${e(s.time)}</time><h3>${e(s.name)}</h3>${s.notes?`<p>${e(s.notes)}</p>`:""}
      <a href="${e(mapLink(s,t))}" target="_blank" rel="noopener">${located(s)?"Google Maps":"Search on Maps"}</a></div>
      <button class="icon-btn" data-w="edit" ${attrs} aria-label="Edit ${e(s.name)}" title="Edit or move stop">${icon("edit",17)}</button>
    </div></li>`;
}
export function schedule(t,day,loading){
  const stops=t.days[day],hasLeg=stops.some((p,i)=>located(p)&&located(stops[i-1]));
  return `<section class="day-sheet" style="--day-color:${dayColor(day)}">
    <div class="sheet-title"><div><p class="eyebrow">DAY ${day+1} · ${count(stops.length)}</p>
    <h2>${dateTitle(dayAt(t.start,day))}</h2></div>
    ${hasLeg?`<select id="travel-mode" aria-label="Travel time estimates"><option value="walk">Walking</option><option value="drive" ${t.mode==="drive"?"selected":""}>Driving</option></select>`:""}</div>
    ${!stops.length?`<div class="plan-empty">${icon("map",25)}<p>${loading?"Looking for nearby places…":"Pick a place from Explore, or add a stop of your own."}</p></div>`:""}
    <ol class="schedule" aria-label="Stops for day ${day+1}">${stops.map((s,i)=>stopRow(t,day,s,i)).join("")}</ol>
    <div class="day-actions"><button class="primary" data-w="tab" data-tab="explore">${icon("compass",17)} Explore places</button>
    <button class="secondary" data-w="add">${icon("plus",16)} Add a stop</button></div>
    ${stops.length>1?'<p class="trip-hint">Drag to reorder or move to another day. Times follow the new order.</p>':""}
    ${!t.center&&!loading?'<p class="trip-hint">Choose a location with Drop a pin to explore nearby places.</p>':""}
  </section>`;
}
export function explore(t,day,tab,category,q){
  const wishlist=tab==="wishlist";
  return `<section><div class="sheet-title"><h2>${wishlist?"Wishlist":"Explore"}</h2><label class="target-day">Add to <select id="target-day">${t.days.map((_,i)=>`<option value="${i}" ${i===day?"selected":""}>Day ${i+1}</option>`).join("")}</select></label></div>
    ${wishlist?"":`<form class="place-search" id="find-place"><input type="search" aria-label="Search for places" placeholder="Search sights, cafés, parks…" maxlength="120" value="${e(q)}"><button type="submit" aria-label="Search">${icon("compass",19)}</button></form>
      <div class="category-bar">${["All","Sights","Food","Outdoors"].map(c=>`<button data-w="category" data-category="${c}" aria-pressed="${c===category}">${c}</button>`).join("")}</div>`}
    <div class="places"></div>
    <div class="day-actions"><button class="secondary" data-w="day" data-day="${day}">View day ${day+1}</button><button class="text-btn" data-w="add">${icon("plus",15)} Custom stop</button></div>
    </section>`;
}
function thumbnail(p){
  if(!p.image)return "";
  const src=p.image.startsWith("//")?"https:"+p.image:p.image;
  if(!/^https:\/\/(?:thumb|upload)\.wikimedia\.org\//.test(src))return "";
  const url="https://en.wikipedia.org/wiki/File:"+(p.file?encodeURIComponent(p.file):p.image.split("/").at(-2));
  return `<a class="place-photo" href="${e(url)}" target="_blank" rel="noopener" aria-label="Photo credit for ${e(p.name)}"><img src="${e(src)}" loading="lazy" alt="" width="60" height="60"></a>`;
}
export function placeRows(t,day,tab,places,busy){
  const empty=tab==="wishlist"?"Use the heart beside a place in Explore to save it here.":"No matches here. Try a different name, drop a pin, or add a custom stop.";
  return `${busy?'<p class="trip-hint" role="status">Searching nearby…</p>':""}
  ${!places.length&&!busy?`<div class="plan-empty"><p>${empty}</p></div>`:""}
  ${places.map((p,i)=>{
    const saved=t.wishlist.some(s=>samePlace(p,s));
    const added=t.days[day].some(s=>samePlace(p,s));
    return `<article class="place-row">
      ${thumbnail(p)}
      <button class="place-name" data-w="focus" data-index="${i}"><small>${i+1} · ${e(p.category||"Place")}</small><strong>${e(p.name)}</strong></button>
      <button class="icon-btn" data-w="wish" data-index="${i}" aria-pressed="${saved}" aria-label="${saved?"Remove from wishlist":"Save to wishlist"} ${e(p.name)}">${icon("heart",18)}</button>
      <button class="icon-btn add-place" data-w="pick" data-index="${i}" aria-label="${added?"Added":"Add"} ${e(p.name)} to day ${day+1}" ${added?"disabled":""}>${icon(added?"check":"plus",17)}</button></article>`;
  }).join("")}`;
}
export function stopForm(t,day,stop,time,pin){
  const index=t.days[day].indexOf(stop);
  const days=Object.fromEntries(t.days.map((_,i)=>[i,`Day ${i+1} · ${dateLabel(dayAt(t.start,i))}`]));
  return `<form id="world-stop" data-id="${e(stop?.id||"")}" data-day="${day}">
    ${pin?`<p class="trip-hint">Pinned at ${pin.lat.toFixed(4)}, ${pin.lng.toFixed(4)}</p>`:""}
    <label class="field"><span>Place or activity</span><input name="name" required maxlength="160" placeholder="e.g. Lunch with friends" value="${e(stop?.name||"")}" autocomplete="off"></label>
    ${!pin?'<div class="stop-matches" aria-live="polite"></div>':""}
    <div class="edit-pair">${select("day","Day",days,day)}<label class="field"><span>Start time</span><input name="time" type="time" required value="${e(time)}"></label></div>
    <label class="field"><span>Notes</span><textarea name="notes" rows="2" maxlength="500">${e(stop?.notes)}</textarea></label>
    ${stop&&t.days[day].length>1?`<div class="reorder-buttons"><button type="button" data-w="earlier" class="secondary" ${index===0?"disabled":""}>Move earlier</button><button type="button" data-w="later" class="secondary" ${index===t.days[day].length-1?"disabled":""}>Move later</button></div>`:""}
    <div class="dialog-actions">${stop?`<button type="button" class="text-btn" data-w="remove">Remove stop</button>`:""}<button class="primary" type="submit">${stop?"Save changes":"Add stop"}</button></div>
  </form>`;
}
export function preferences(t){
  return `<form id="trip-details"><div class="edit-pair">
    <label class="field"><span>Start date</span><input type="date" name="start" value="${e(t.start)}" required></label>
    <label class="field"><span>End date</span><input type="date" name="end" value="${dayAt(t.start,t.days.length-1)}" required></label></div>
    <div class="edit-pair"><label class="field"><span>Travelers</span><input name="people" min="1" max="6" type="number" required value="${t.people}"></label>
    <label class="field"><span>Trip budget (USD)</span><input name="budget" type="number" min="0" step="0.01" placeholder="Optional" value="${e(t.budget)}"></label></div>
    <fieldset><legend>Prioritize in Explore</legend>${["Sights","Food","Outdoors"].map(x=>`<label><input name="interests" type="checkbox" value="${x}" ${t.interests.includes(x)?"checked":""}> ${x}</label>`).join("")}</fieldset>
    <p class="trip-hint" id="detail-error" role="alert"></p><div class="dialog-actions"><button class="primary">Save changes</button></div></form>`;
}
