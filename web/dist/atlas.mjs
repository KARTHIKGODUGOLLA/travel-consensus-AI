import {located} from "./discovery.mjs";
import {e} from "./ui.mjs";

const colors=["#245941","#92502c","#415b8a","#7c487b","#906821","#137275"];
export const dayColor=i=>colors[i%colors.length];

export function createAtlas(element,onPin){
  const L=window.L;
  const map=L.map(element,{scrollWheelZoom:false,zoomControl:false,attributionControl:false}).setView([25,10],2);
  L.control.zoom({position:"bottomleft"}).addTo(map);
  L.control.attribution({prefix:false}).addTo(map);
  const layer=L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{
    maxZoom:19,minZoom:1,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>'
  }).addTo(map);
  const notice=element.parentNode.querySelector(".map-notice");
  let loaded=false;
  layer.on("tileload",()=>{loaded=true;notice.hidden=true;});
  layer.on("tileerror",()=>{if(!loaded)notice.hidden=false;});
  const points=L.layerGroup().addTo(map);
  const markers=new Map();
  let bounds=[],center,overview,pinMode=false;
  const resize=new ResizeObserver(()=>map.invalidateSize({pan:false}));
  resize.observe(element);
  function fit(){
    map.invalidateSize();
    if(bounds.length)map.fitBounds(bounds,{padding:[42,58],maxZoom:15,animate:false});
    else if(located(center))map.setView([center.lat,center.lng],13,{animate:false});
    else map.setView([25,10],2);
  }
  function marker(p,number,color,action){
    if(!located(p))return;
    const pos=[p.lat,p.lng];
    bounds.push(pos);
    const marker=L.marker(pos,{
      title:p.name,alt:p.name,
      icon:L.divIcon({html:'<span style="background:'+color+'">'+number+'</span>',className:"trip-pin",iconSize:[32,32],iconAnchor:[16,16]})
    }).addTo(points);
    const popup=document.createElement("div");
    popup.className="trip-popup";
    popup.innerHTML=`<strong>${e(p.name)}</strong>${action}`;
    marker.bindPopup(popup,{offset:[0,-12],minWidth:135});
    markers.set(p,marker);
  }
  function update(trip,day,all,places){
    points.clearLayers();
    markers.clear();
    bounds=[];
    center=trip.center;
    overview=all;
    if(trip.origin&&!places){
      const line=[];
      if(overview||day===0){
        marker(trip.fromPoint,"A","#233d32","<span>Starting point</span>");
        line.push(trip.fromPoint);
      }
      trip.days.forEach((stops,i)=>{
        if(!overview&&i!==day)return;
        stops.forEach((stop,j)=>{
          marker(stop,j+1,dayColor(i),`<span>Day ${i+1} · ${e(stop.time)}</span><button data-w="edit" data-id="${e(stop.id)}" data-day="${i}">Edit stop</button>`);
          line.push(stop);
        });
      });
      if(overview||day===trip.days.length-1){
        marker(trip.center,"B","#a15930","<span>Destination</span>");
        line.push(trip.center);
      }
      if(overview&&trip.plan?.path?.length){
        const guide=trip.plan.source==="guide";
        L.polyline(trip.plan.path,{color:"#2e644b",weight:4,opacity:.85,dashArray:guide?"8 7":null,interactive:false}).addTo(points);
        bounds.push(...trip.plan.path);
      }else for(let i=1;i<line.length;i++){
        const a=line[i-1],b=line[i];
        if(located(a)&&located(b)){
          L.polyline([[a.lat,a.lng],[b.lat,b.lng]],{color:"#245941",weight:3,opacity:.85,dashArray:trip.transport==="flight"?"3 9":"7 6",interactive:false}).addTo(points);
        }
      }
    }else if(places){
      places.forEach((p,i)=>marker(p,i+1,"#265d46",`<button data-w="pick" data-index="${i}">Add to day ${day+1}</button>`));
    }else{
      trip.days.forEach((stops,i)=>{
        if(!overview&&i!==day)return;
        const color=dayColor(i);
        stops.forEach((p,j)=>{
          const prev=stops[j-1];
          if(located(prev)&&located(p)){
            L.polyline([[prev.lat,prev.lng],[p.lat,p.lng]],{color,weight:3,opacity:0.85,dashArray:"5 7",interactive:false}).addTo(points);
          }
          marker(p,j+1,color,`<span>Day ${i+1} · ${e(p.time)}</span><button data-w="edit" data-id="${e(p.id)}" data-day="${i}">Edit stop</button>`);
        });
      });
    }
    fit();
  }
  function focus(p){
    const pin=markers.get(p);
    if(pin){map.setView(pin.getLatLng(),Math.max(14,map.getZoom()),{animate:false});pin.openPopup();}
  }
  function setPinMode(active){
    pinMode=active;
    element.classList.toggle("pin-mode",active);
    const button=element.parentNode.querySelector('[data-w="pin"]');
    button.setAttribute("aria-pressed",String(active));
    button.textContent=active?"Cancel pin":"Drop a pin";
  }
  map.on("click",ev=>{
    if(!pinMode)return;
    setPinMode(false);
    onPin({lat:ev.latlng.lat,lng:ev.latlng.lng});
  });
  return {update,focus,fit,togglePin:()=>setPinMode(!pinMode),destroy:()=>{resize.disconnect();map.remove();}};
}
