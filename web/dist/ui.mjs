export const e = value => String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const paths={
  pin:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.4"/>',
  calendar:'<rect x="3.5" y="5" width="17" height="16" rx="3"/><path d="M7.5 3v4m9-4v4M4 10h16m-12 4h3"/>',
  group:'<circle cx="9" cy="8" r="3"/><path d="M2.5 20v-2c0-3 3-5 6.5-5s6.5 2 6.5 5v2m.2-14.5a3 3 0 0 1 0 5.7M17.5 14c2.5.6 4 2 4 4.5V20"/>',
  bookmark:'<path d="M6.5 4.5h11v16l-5.5-3.8-5.5 3.8Z"/>',
  compass:'<circle cx="12" cy="12" r="8.8"/><path d="m15.8 8.2-2.4 5.2-5.2 2.4 2.4-5.2Z"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 4 2c-1 .7-1.5 1.2-1.5 2.8m0 2.5v.2"/>',
  chevron:'<path d="m9 6 6 6-6 6"/>', down:'<path d="m7 10 5 5 5-5"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>', check:'<path d="m4 12 5 5L20 6"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2.4"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  leaf:'<path d="M20 3c1.5 8-1.5 17-10 16-3-.4-5-2.5-5-6 0-6 6-9 15-10ZM3 21l12-12"/>',
  map:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3ZM9 3v15m6-12v15"/>',
  menu:'<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
  edit:'<path d="M4 20l4.5-1 11-11-3.5-3.5-11 11ZM13.7 6.8l3.5 3.5"/>',
  share:'<path d="M12 15V3m-4 4 4-4 4 4M5 12v7c0 1 1 2 2 2h10c1 0 2-1 2-2v-7"/>',
  undo:'<path d="M4 10h10a6 6 0 1 1 0 12m-6-16-4 4 4 4" transform="translate(0 -2)"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.3"/>',
  ticket:'<path d="M3 7h18v4a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4Zm12 0v2m0 2v2m0 2v3"/>',
  sunrise:'<path d="M2 18h20M5 21h14M7 16a5 5 0 1 1 10 0M12 3v3M3.5 9l2.1 1.5m12.8 0 2.1-1.5"/>',
  heart:'<path d="M12 20 4.5 12A4.8 4.8 0 0 1 12 6a4.8 4.8 0 0 1 7.5 6Z"/>',
  trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13m-8 2v8m4-8v8"/>',
  route:'<circle cx="5" cy="18" r="2"/><circle cx="19" cy="5" r="2"/><path d="M7 18h7a3 3 0 0 0 0-6h-3a3.5 3.5 0 0 1 0-7h6"/>',
  download:'<path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4"/>',
  dish:'<path d="M3 15h18M5 15a7 7 0 0 1 14 0M12 8V5m-6 14h12"/>'
};
export const icon = (id,size=18) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${paths[id]||""}</svg>`;
export const wordmark = () => '<img src="./assets/mark.svg" alt="" width="36" height="36"><span>Triageable</span>';
export function options(items,selected) {return Object.entries(items).map(([id,label])=>`<option value="${e(id)}"${String(selected)===id?" selected":""}>${e(label)}</option>`).join("");}
export const attr = flag => flag?" selected":"";
export function select(name,label,values,selected) {
  return `<label class="field"><span>${e(label)}</span><span class="select-wrap"><select name="${e(name)}">${options(values,selected)}</select>${icon("down",16)}</span></label>`;
}
export function dl(filename,data,type) {
  const href=URL.createObjectURL(new Blob([data],{type})),a=document.createElement("a");
  a.href=href;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),60000);
}
