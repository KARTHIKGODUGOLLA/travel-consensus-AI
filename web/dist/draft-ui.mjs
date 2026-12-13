import {e,icon} from "./ui.mjs";
import {mapLink,samePlace} from "./itinerary.mjs";

export function draftSummary(t,day){
  if(!t.origin)return "";
  if(t.pending)return `<div class="draft-status" role="status"><span class="draft-loader"></span><div><strong>Planning your stops</strong><p>Checking places, timing and travel preferences…</p></div></div>`;
  const plan=t.plan;
  if(!plan||t.planError)return `<button data-w="retry-draft" class="secondary">${t.planError?"Try planning again":"Suggest stops"}</button>`;
  const route=plan.source==="road"?"Estimated drive":plan.source==="guide"?"Approximate drive":"";
  const length=route?Math.floor(plan.minutes/60)+"h "+plan.minutes%60+"m":"";
  const lead=day?"A day near "+t.destination:plan.scheduled?"After arrival":route?plan.km+" km · "+length:"Suggested stops";
  const timing=day?"Flexible local times":plan.scheduled?"Planning from "+plan.time:plan.time+" start";
  const extra=[];
  if(!day&&route)extra.push(route+" before stops, detours and traffic. Extra driving estimates compare passing a place with leaving the route and returning to it.");
  if(!day&&plan.scheduled)extra.push("Times are examples at your destination. Check your booking for arrival and transfers.");
  if(!day&&!plan.scheduled&&!route)extra.push("Road routing is unavailable for this trip. Check travel times and choose any unplaced stops.");
  if(plan.ai)extra.push("Your device’s language model helped interpret your interests.");
  extra.push("Suggestions favor places close to your route or destination, with time for each visit. Regular hours may change. Confirm details before leaving.");
  const warnings=[];
  if(plan.unlocated)warnings.push("Select both places from the search suggestions to improve this plan.");
  else if(plan.unknownRoute)warnings.push("We couldn’t confirm a continuous route. Check directions or change travel mode before planning breaks.");\n  else if(plan.partial)warnings.push("This is a partial journey. Add travel days to cover the remaining distance.");
  if(plan.access)warnings.push("New suggestions require listed wheelchair access. Confirm entrances and facilities directly.");
  if(plan.allergy)warnings.push("Meal venues were left out because dietary safety needs confirmation.");
  else if(plan.food)warnings.push("New food suggestions require listed diet options. Confirm menus directly.");
  if(plan.pet)warnings.push("Check pet policies before visiting.");
  const text=`${timing} · ${!day&&route?"Before stops":"Draft times"}`;
  return `<div class="draft-card">
    <div class="draft-head">${icon("route",19)}<strong>${e(lead)}</strong><button type="button" data-w="details" class="draft-link">Adjust</button></div>
    <p>${e(text)}</p>
    ${warnings.length?`<p class="draft-warning">${e(warnings.join(" "))}</p>`:""}
    <details><summary>How we picked these stops</summary><p>${e(extra.join(" "))}</p><p>Ratings aren’t included. Open Maps to see reviews. To change the timing, add “leave at 7 am” or “arrive at 3 pm” to your notes.</p></details>
  </div>`;
}
const source=p=>typeof p?.source==="string"&&p.source.startsWith("https://")?`<a href="${e(p.source)}" target="_blank" rel="noopener">Listing</a>`:"";
export function pickInfo(t,s){
  const p=s.pick;
  if(!p)return `<a href="${e(mapLink(s,t))}" target="_blank" rel="noopener">Google Maps</a>`;
  const swap=s.alternatives?.some(a=>!t.days.flat().some(x=>samePlace(x,a)));
  return `<p class="pick-reason">${e(p.region?p.region+" · ":"")}${e(p.why)}</p>
    ${p.check?`<span class="pick-check">${e(p.check)}</span>`:""}
    <div class="pick-actions">
      ${swap?`<button data-w="alternatives" data-id="${e(s.id)}" class="draft-link" aria-label="Swap ${e(s.name)}">Swap</button>`:""}
      ${p.unplaced&&!["Departure","Arrival"].includes(p.kind)?`<button data-w="edit" data-id="${e(s.id)}" class="draft-link">Choose place</button>`:""}
      <a href="${e(mapLink(s,t))}" target="_blank" rel="noopener">${p.unplaced?"Search Maps":"Map & reviews"}</a>${source(p)}
    </div>`;
}
export function draftChoices(t,s){
  return `<p class="trip-hint">${e(s.pick.kind)} at ${e(s.time)} · Choose a replacement for ${e(s.name)}.</p>
  ${s.alternatives.map((a,index)=>t.days.flat().some(x=>samePlace(x,a))?"":`<div class="draft-choice"><strong>${e(a.time)} · ${e(a.name)}</strong>
    <p>${e(a.pick.region?a.pick.region+" · ":"")}${e(a.pick.why)}</p><p>${e(a.pick.check)}</p>
    <div class="pick-actions"><button class="secondary" data-w="replace-pick" data-id="${e(s.id)}" data-index="${index}">Use this stop</button><a href="${e(mapLink(a,t))}" target="_blank" rel="noopener">Map & reviews</a></div></div>`).join("")}`;
}
