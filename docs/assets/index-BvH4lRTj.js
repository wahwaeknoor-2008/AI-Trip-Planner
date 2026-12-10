(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))n(e);new MutationObserver(e=>{for(let t of e)if(t.type===`childList`)for(let e of t.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&n(e)}).observe(document,{childList:!0,subtree:!0});function t(e){let t={};return e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t}function n(e){if(e.ep)return;e.ep=!0;let n=t(e);fetch(e.href,n)}})();var e=864e5;function t(t,n){return Math.round((Date.parse(n)-Date.parse(t))/e)}function n(t,n){return new Date(Date.parse(t)+n*e).toISOString().slice(0,10)}var r={USD:1,EUR:.92,GBP:.78,CAD:1.36,AUD:1.52,JPY:150,INR:83,BRL:5,CHF:.89,CNY:7.2,CZK:23,DKK:6.9,HKD:7.8,HUF:360,IDR:15800,ILS:3.7,KRW:1350,MXN:18,MYR:4.7,NOK:10.6,NZD:1.65,PHP:57,PLN:4,SEK:10.5,SGD:1.35,THB:36,TRY:32,ZAR:18.5};function i(e,n,r){let i=r.get(e.origin),a=r.get(n.airport),o=Math.PI/180,s=Math.sin((a[3]-i[3])*o/2)**2+Math.cos(i[3]*o)*Math.cos(a[3]*o)*Math.sin((a[4]-i[4])*o/2)**2,c=12742*Math.asin(Math.sqrt(Math.min(1,s))),l=t(e.start,e.end),u=e.guests,d=i[0]===a[0]?0:Math.round(128+c*.069)*u,f=n.room*l*Math.ceil(u/2),p=n.daily*(l+1)*u;return{flights:d,stay:f,daily:p,total:d+f+p,nights:l}}var a={Coastal:/beach|sea\b|coast|waterfront|ocean|swim|harbou?r|surf/i,Culture:/museum|architect|historic|history|temple|art\b|culture|heritage/i,Outdoors:/natur|hik(e|ing)|trail|forest|mountain|outdoor|wildlife/i,"City breaks":/city|cities|nightlife|urban|shopping|food|market/i};function o(e,t,n,r={}){let o=(e.brief||``).toLowerCase().match(/[\p{L}]{4,}/gu)||[];return t.filter(t=>t.airport!==e.origin).map(t=>{let s=i(e,t,n),c=[t.city,t.country,t.description,...t.stops].join(` `).toLowerCase(),l=o.filter(e=>c.includes(e)).length;return{d:t,cost:s,preference:(r[t.id]||0)*6+(a[t.style]?.test(e.brief)?2:0)+l+(e.style===t.style?4:0)}}).sort((t,n)=>{let r=t.cost.total-n.cost.total;return t.cost.total<=e.budget!=n.cost.total<=e.budget||t.cost.total>e.budget?r:n.preference-t.preference||r})}function s(e,r){let i=t(e.start,e.end)+1,a=(e.brief||``).toLowerCase().split(/\W+/).filter(e=>e.length>2),o=e=>a.filter(t=>e.toLowerCase().includes(t)).length,s=[...r.stops].sort((e,t)=>o(t)-o(e)),c=/slow|relax|easy|gentle|rest/i.test(e.brief);return Array.from({length:i},(t,a)=>{let o=n(e.start,a);if(a===i-1)return{date:o,title:`One last morning`,detail:`Leave time for breakfast, check-out and the transfer to `+r.airport+`. Confirm the departure time with your airline.`};if(a===0)return{date:o,title:`Arrive and settle in`,detail:`Travel from `+r.airport+` to your stay in `+r.city+`. If arrival time allows, start with `+s[0]+`.`};let l=s[a]||`An open day in `+r.city;return{date:o,title:l,detail:a>=s.length?`Keep the day flexible for a return visit or a locally recommended excursion.`:c?`Set aside the morning for `+l+`. Keep the afternoon open for lunch and a rest near your stay.`:`Spend the morning exploring `+l+`. Follow with a neighbourhood lunch and an evening walk near your stay.`}})}function c(e,t,n,r){let{origin:i,start:a,end:o,guests:s}=t,c=n.airport,l=n.city+`, `+n.country,u=(e,t)=>e+`?`+new URLSearchParams(t),d=e=>{let[t,n,r]=e.split(`-`);return n+`/`+r+`/`+t},f=Array.from({length:Math.ceil(s/2)},(e,t)=>Math.min(2,s-t*2)).join(`,`),p=e=>e.slice(2).replaceAll(`-`,``),ee=i+`-`+c+`/`+a+`/`+o+`/`+s+`adults`;switch(e){case`Flights`:return[[`Skyscanner`,u(`https://www.skyscanner.com/transport/flights/`+i.toLowerCase()+`/`+c.toLowerCase()+`/`+p(a)+`/`+p(o)+`/`,{adultsv2:s,currency:r})],[`KAYAK`,`https://www.kayak.com/flights/`+ee],[`Expedia`,u(`https://www.expedia.com/Flights-Search`,{trip:`roundtrip`,leg1:`from:`+i+`,to:`+c+`,departure:`+d(a),leg2:`from:`+c+`,to:`+i+`,departure:`+d(o),passengers:`adults:`+s,mode:`search`})]];case`Hotels`:return[[`Booking.com`,u(`https://www.booking.com/searchresults.html`,{ss:l,checkin:a,checkout:o,group_adults:s,no_rooms:Math.ceil(s/2),selected_currency:r})],[`Expedia`,u(`https://www.expedia.com/Hotel-Search`,{destination:l,startDate:a,endDate:o,adults:f})]];case`Cars`:return[[`KAYAK`,`https://www.kayak.com/cars/`+c+`/`+a+`/`+o],[`Expedia`,u(`https://www.expedia.com/carsearch`,{locn:c,loc2:c,date1:d(a),date2:d(o),time1:`1000AM`,time2:`1000AM`})]];case`Cruises`:return[[`Expedia Cruises`,`https://www.expedia.com/Cruises`],[`Cruise Critic`,`https://www.cruisecritic.com/find-a-cruise`]];case`Activities`:return[[`GetYourGuide`,u(`https://www.getyourguide.com/s/`,{q:l,date_from:a,date_to:o})],[`Tripadvisor`,u(`https://www.tripadvisor.com/Search`,{q:l+` things to do`})]];default:return[]}}async function l(){let e={rates:r,source:`Planning reference rates`,date:null};try{let t=await fetch(`https://api.frankfurter.dev/v1/latest?base=USD`,{signal:AbortSignal.timeout(3500)});if(t.ok){let n=await t.json();n.base===`USD`&&n.rates?.EUR>0&&(e={rates:{USD:1,...n.rates},source:`Frankfurter reference rates`,date:n.date})}}catch{}return e}var u=`modulepreload`,d=function(e,t){return new URL(e,t).href},f={},p={},ee=function(e){return e.pathname.endsWith(`.css`)},te=function(e,t,n){if(t in e)return e[t];let r=n();if(!r){e[t]=void 0;return}let i=r.then(()=>{e[t]=void 0},n=>{throw delete e[t],n});return e[t]=i,i},ne=function(e,t,n){let r=Promise.resolve();if(t&&t.length>0){let e,i=document.querySelector(`meta[property=csp-nonce]`),a=i?.nonce||i?.getAttribute(`nonce`);function o(e){return Promise.all(e.map(e=>Promise.resolve(e).then(e=>({status:`fulfilled`,value:e}),e=>({status:`rejected`,reason:e}))))}function s(e){return import.meta.resolve?new URL(import.meta.resolve(e)):new URL(e,import.meta.url)}r=o(t.map(t=>{t=d(t,n);let r=s(t),i=ee(r);return te(f,r.href,()=>{if(e===void 0){e={all:new Set,styles:new Set};let t=document.getElementsByTagName(`link`);for(let n=t.length-1;n>=0;n--){let r=t[n];e.all.add(r.href),r.rel===`stylesheet`&&e.styles.add(r.href)}}let t=i?e.styles:e.all,n=i?p[r.href]:void 0;if(!n&&t.has(r.href))return;let o=document.createElement(`link`);if(o.rel=i?`stylesheet`:u,i||(o.as=`script`),o.crossOrigin=``,o.href=r.href,a&&o.setAttribute(`nonce`,a),n&&delete p[r.href],n?.isConnected?n.replaceWith(o):document.head.appendChild(o),i)return new Promise((e,t)=>{let n=i=>{o.removeEventListener(`load`,n),o.removeEventListener(`error`,n),i.type===`error`?(p[r.href]=o,t(Error(`Unable to preload CSS for ${r}`))):e(i)};o.addEventListener(`load`,n),o.addEventListener(`error`,n)})})}).filter(e=>e!==void 0))}function i(e){let t=new Event(`vite:preloadError`,{cancelable:!0});if(t.payload=e,window.dispatchEvent(t),!t.defaultPrevented)throw e}return r.then(t=>{for(let e of t||[])e.status===`rejected`&&i(e.reason);return e().catch(i)})};async function re(){return l()}async function ie(e){{let{getAgent:t}=await ne(async()=>{let{getAgent:e}=await import(`./pages-agent-BK-eDi71.js`);return{getAgent:e}},[],import.meta.url);return(await t()).scorePreferences(e)}}async function ae(e,t,n){{let{getAgent:r}=await ne(async()=>{let{getAgent:e}=await import(`./pages-agent-BK-eDi71.js`);return{getAgent:e}},[],import.meta.url);return(await r()).generate(e,t,n)}}var oe=Object.fromEntries(Object.entries(Object.assign({"../node_modules/lucide-static/icons/arrow-left.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-arrow-left"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="m12 19-7-7 7-7" />
  <path d="M19 12H5" />
</svg>
`,"../node_modules/lucide-static/icons/arrow-right.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-arrow-right"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M5 12h14" />
  <path d="m12 5 7 7-7 7" />
</svg>
`,"../node_modules/lucide-static/icons/arrow-up-right.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-arrow-up-right"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M7 7h10v10" />
  <path d="M7 17 17 7" />
</svg>
`,"../node_modules/lucide-static/icons/bed-double.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-bed-double"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M2 20v-8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8" />
  <path d="M4 10V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4" />
  <path d="M12 4v6" />
  <path d="M2 18h20" />
</svg>
`,"../node_modules/lucide-static/icons/bookmark.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-bookmark"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z" />
</svg>
`,"../node_modules/lucide-static/icons/briefcase-business.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-briefcase-business"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M12 12h.01" />
  <path d="M16 6V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
  <path d="M22 13a18.15 18.15 0 0 1-20 0" />
  <rect width="20" height="14" x="2" y="6" rx="2" />
</svg>
`,"../node_modules/lucide-static/icons/building-2.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-building-2"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M10 12h4" />
  <path d="M10 8h4" />
  <path d="M14 21v-3a2 2 0 0 0-4 0v3" />
  <path d="M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2" />
  <path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16" />
</svg>
`,"../node_modules/lucide-static/icons/calendar-days.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-calendar-days"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M8 2v3" />
  <path d="M16 2v3" />
  <rect x="3" y="3" width="18" height="18" rx="2" />
  <path d="M3 9h18" />
  <path d="M8 13h.01" />
  <path d="M12 13h.01" />
  <path d="M16 13h.01" />
  <path d="M8 17h.01" />
  <path d="M12 17h.01" />
  <path d="M16 17h.01" />
</svg>
`,"../node_modules/lucide-static/icons/car-front.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-car-front"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="m21 8-2 2-1.5-3.7A2 2 0 0 0 15.646 5H8.4a2 2 0 0 0-1.903 1.257L5 10 3 8" />
  <path d="M7 14h.01" />
  <path d="M17 14h.01" />
  <rect width="18" height="8" x="3" y="10" rx="2" />
  <path d="M5 18v2" />
  <path d="M19 18v2" />
</svg>
`,"../node_modules/lucide-static/icons/check.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-check"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M20 6 9 17l-5-5" />
</svg>
`,"../node_modules/lucide-static/icons/chevron-down.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-chevron-down"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="m6 9 6 6 6-6" />
</svg>
`,"../node_modules/lucide-static/icons/chevron-left.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-chevron-left"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="m15 18-6-6 6-6" />
</svg>
`,"../node_modules/lucide-static/icons/chevron-right.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-chevron-right"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="m9 18 6-6-6-6" />
</svg>
`,"../node_modules/lucide-static/icons/clock.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-clock"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <circle cx="12" cy="12" r="10" />
  <path d="M12 6v6l4 2" />
</svg>
`,"../node_modules/lucide-static/icons/compass.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-compass"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <circle cx="12" cy="12" r="10" />
  <path d="m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z" />
</svg>
`,"../node_modules/lucide-static/icons/download.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-download"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M12 15V3" />
  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
  <path d="m7 10 5 5 5-5" />
</svg>
`,"../node_modules/lucide-static/icons/globe.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-globe"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <circle cx="12" cy="12" r="10" />
  <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
  <path d="M2 12h20" />
</svg>
`,"../node_modules/lucide-static/icons/heart.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-heart"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5" />
</svg>
`,"../node_modules/lucide-static/icons/landmark.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-landmark"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M10 18v-7" />
  <path d="M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949z" />
  <path d="M14 18v-7" />
  <path d="M18 18v-7" />
  <path d="M3 22h18" />
  <path d="M6 18v-7" />
</svg>
`,"../node_modules/lucide-static/icons/luggage.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-luggage"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M6 20a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2" />
  <path d="M8 18V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v14" />
  <path d="M10 20h4" />
  <circle cx="16" cy="20" r="2" />
  <circle cx="8" cy="20" r="2" />
</svg>
`,"../node_modules/lucide-static/icons/map-pin.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-map-pin"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
  <circle cx="12" cy="10" r="3" />
</svg>
`,"../node_modules/lucide-static/icons/menu.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-menu"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M4 5h16" />
  <path d="M4 12h16" />
  <path d="M4 19h16" />
</svg>
`,"../node_modules/lucide-static/icons/minus.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-minus"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M5 12h14" />
</svg>
`,"../node_modules/lucide-static/icons/mountain.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-mountain"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="m8 3 4 8 5-5 5 15H2z" />
</svg>
`,"../node_modules/lucide-static/icons/navigation.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-navigation"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M10.03 15.76a3 3 0 0 0-1.8-1.8l-5.71-2.08a1 1 0 0 1 .1-1.8l17-7a1 1 0 0 1 1.3 1.3l-7 17a1 1 0 0 1-1.86-.04z" />
</svg>
`,"../node_modules/lucide-static/icons/plane-takeoff.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-plane-takeoff"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M2 22h20" />
  <path d="M6.36 17.4 4 17l-2-4 1.1-.55a2 2 0 0 1 1.8 0l.17.1a2 2 0 0 0 1.8 0L8 12 5 6l.9-.45a2 2 0 0 1 2.09.2l4.02 3a2 2 0 0 0 2.1.2l4.19-2.06a2.4 2.4 0 0 1 1.73-.17L21 7a1.4 1.4 0 0 1 .87 1.99l-.38.76c-.23.46-.6.84-1.07 1.08L7.58 17.2a2 2 0 0 1-1.22.18Z" />
</svg>
`,"../node_modules/lucide-static/icons/plane.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-plane"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2" />
</svg>
`,"../node_modules/lucide-static/icons/plus.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-plus"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M5 12h14" />
  <path d="M12 5v14" />
</svg>
`,"../node_modules/lucide-static/icons/route.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-route"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M9 5h8.5a1 1 0 0 1 0 7h-11a1 1 0 0 0 0 7H15" />
  <circle cx="18" cy="19" r="3" />
  <circle cx="6" cy="5" r="3" />
</svg>
`,"../node_modules/lucide-static/icons/search.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-search"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="m21 21-4.34-4.34" />
  <circle cx="11" cy="11" r="8" />
</svg>
`,"../node_modules/lucide-static/icons/ship.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-ship"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M12 2v2" />
  <path d="M12 9.189V13" />
  <path d="M19 12V6a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v6" />
  <path d="M19.38 19A11.6 11.6 0 0 0 21 13l-8.188-3.639a2 2 0 0 0-1.624 0L3 13.001a11.6 11.6 0 0 0 2.81 7.76" />
  <path d="M2 20c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1s1.2 1 2.5 1c2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1" />
</svg>
`,"../node_modules/lucide-static/icons/sliders-horizontal.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-sliders-horizontal"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M10 5H3" />
  <path d="M12 19H3" />
  <path d="M14 3v4" />
  <path d="M16 17v4" />
  <path d="M21 12h-9" />
  <path d="M21 19h-5" />
  <path d="M21 5h-7" />
  <path d="M8 10v4" />
  <path d="M8 12H3" />
</svg>
`,"../node_modules/lucide-static/icons/sparkles.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-sparkles"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z" />
  <path d="M20 2v4" />
  <path d="M22 4h-4" />
  <circle cx="4" cy="20" r="2" />
</svg>
`,"../node_modules/lucide-static/icons/sun.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-sun"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <circle cx="12" cy="12" r="4" />
  <path d="M12 2v2" />
  <path d="M12 20v2" />
  <path d="m4.93 4.93 1.41 1.41" />
  <path d="m17.66 17.66 1.41 1.41" />
  <path d="M2 12h2" />
  <path d="M20 12h2" />
  <path d="m6.34 17.66-1.41 1.41" />
  <path d="m19.07 4.93-1.41 1.41" />
</svg>
`,"../node_modules/lucide-static/icons/tickets.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-tickets"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="m3.173 8.18 11-5a2 2 0 0 1 2.647.993L18.56 8" />
  <path d="M6 10V8" />
  <path d="M6 14v1" />
  <path d="M6 19v2" />
  <rect x="2" y="8" width="20" height="13" rx="2" />
</svg>
`,"../node_modules/lucide-static/icons/users.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-users"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
  <path d="M16 3.128a4 4 0 0 1 0 7.744" />
  <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
  <circle cx="9" cy="7" r="4" />
</svg>
`,"../node_modules/lucide-static/icons/wallet.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-wallet"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
  <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
</svg>
`,"../node_modules/lucide-static/icons/waves.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-waves"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M2 12q2.5 2 5 0t5 0 5 0 5 0" />
  <path d="M2 19q2.5 2 5 0t5 0 5 0 5 0" />
  <path d="M2 5q2.5 2 5 0t5 0 5 0 5 0" />
</svg>
`,"../node_modules/lucide-static/icons/x.svg":`<!-- @license lucide-static v1.89.0 - ISC -->
<svg
  class="lucide lucide-x"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M18 6 6 18" />
  <path d="m6 6 12 12" />
</svg>
`})).map(([e,t])=>[e.split(`/`).pop().slice(0,-4),t.match(/<svg[^>]*>([\s\S]*?)<\/svg>/)[1]])),m=(e,t=20)=>`<svg aria-hidden="true" class="icon i-`+e+`" width="`+t+`" height="`+t+`" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">`+(oe[e]||``)+`</svg>`,h=[[`porto`,`Porto`,`Portugal`,`OPO`,`Coastal`,`porto`,82,42,`Riverside lanes, tiled façades and Atlantic light.`,`Ribeira waterfront|Jardins do Palácio de Cristal|Mercado do Bolhão|Foz do Douro promenade|São Bento station|Clérigos Tower`],[`kyoto`,`Kyoto`,`Japan`,`KIX`,`Culture`,`kyoto`,88,46,`Temple gardens and lantern-lit backstreets.`,`Higashiyama lanes|Nishiki Market|Arashiyama riverside|Fushimi Inari paths|Kyoto Botanical Gardens|Philosopher’s Path`],[`marrakech`,`Marrakech`,`Morocco`,`RAK`,`Culture`,`marrakech`,58,32,`Courtyard riads, spice markets and rose-red walls.`,`Medina souks|Bahia Palace|Jardin Majorelle|Jemaa el-Fnaa|Dar el Bacha|Menara gardens`],[`bali`,`Bali`,`Indonesia`,`DPS`,`Outdoors`,`bali`,44,26,`Rice terraces and quiet mornings in central Bali.`,`Campuhan Ridge Walk|Ubud Art Market|Saraswati Temple|Tegallalang terraces|Agung Rai Museum|Ubud Palace`],[`cape-town`,`Cape Town`,`South Africa`,`CPT`,`Outdoors`,`cape-town`,72,43,`Mountain trails meet the Atlantic shore.`,`Kirstenbosch gardens|Bo-Kaap streets|Sea Point promenade|Table Mountain cableway|V&A Waterfront|Muizenberg beach`],[`new-york`,`New York`,`United States`,`JFK`,`City breaks`,`new-york`,190,82,`Park walks, independent galleries and late-night slices.`,`Lower East Side|Central Park|Brooklyn Bridge Park|The Metropolitan Museum of Art|High Line|Queens Night Market`],[`manarola`,`Manarola`,`Italy`,`PSA`,`Coastal`,`manarola`,112,55,`Harbour swims and cliffside walks in the Cinque Terre.`,`Manarola harbour|Corniglia village|Vernazza waterfront|Riomaggiore lanes|Volastra terraces|Monterosso beach`],[`mexico`,`Mexico City`,`Mexico`,`MEX`,`Culture`,null,62,34,`Markets, museums and tree-lined neighbourhoods.`,`Chapultepec Park|Coyoacán plaza|Museo Nacional de Antropología|Roma Norte|Xochimilco canals|Mercado de Coyoacán`],[`bangkok`,`Bangkok`,`Thailand`,`BKK`,`City breaks`,null,42,26,`River ferries, temples and night markets.`,`Wat Arun|Chao Phraya river ferry|Bang Rak|Lumphini Park|Wat Pho|Talat Noi`],[`athens`,`Athens`,`Greece`,`ATH`,`Culture`,`athens`,80,45,`Ancient sites and lively neighbourhood squares.`,`Acropolis Museum|Plaka lanes|Ancient Agora|Philopappos Hill|Monastiraki market|National Garden`],[`vancouver`,`Vancouver`,`Canada`,`YVR`,`Outdoors`,`vancouver`,126,64,`Seawall cycling, public markets and forest trails.`,`Stanley Park seawall|Granville Island|Lynn Canyon|Kitsilano Beach|Queen Elizabeth Park|Gastown`],[`sydney`,`Sydney`,`Australia`,`SYD`,`Coastal`,null,122,60,`Harbour ferries, headland trails and ocean pools.`,`Manly ferry|Royal Botanic Garden|Bondi to Coogee walk|The Rocks|Art Gallery of New South Wales|Barangaroo Reserve`],[`istanbul`,`Istanbul`,`Türkiye`,`IST`,`Culture`,null,61,35,`Bosphorus crossings and markets on two continents.`,`Kadıköy market|Galata streets|Spice Bazaar|Süleymaniye Mosque|Gülhane Park|Bosphorus ferry`],[`lima`,`Lima`,`Peru`,`LIM`,`Coastal`,null,56,34,`Pacific cliffs, cevicherías and colourful Barranco.`,`Malecón de Miraflores|Barranco lanes|Museo Larco|Parque Kennedy|Plaza Mayor|Surquillo market`],[`budapest`,`Budapest`,`Hungary`,`BUD`,`City breaks`,null,64,36,`Thermal baths and hillside views of the Danube.`,`Castle District|Great Market Hall|Margaret Island|Széchenyi Baths|Fisherman’s Bastion|City Park`],[`nairobi`,`Nairobi`,`Kenya`,`NBO`,`Outdoors`,null,63,41,`Forest walks and wildlife on the edge of the city.`,`Karura Forest|Nairobi National Museum|Nairobi National Park|City Market|Nairobi Arboretum|Giraffe Centre`],[`hanoi`,`Hanoi`,`Vietnam`,`HAN`,`City breaks`,null,32,22,`Lakeside cafés and bustling old-quarter streets.`,`Hoàn Kiếm Lake|Temple of Literature|Old Quarter|Vietnamese Women’s Museum|West Lake|Trúc Bạch`],[`buenos-aires`,`Buenos Aires`,`Argentina`,`EZE`,`Culture`,null,65,38,`Tango halls, bookshops and late dinners.`,`San Telmo market|Recoleta|Palermo parks|Teatro Colón|Puerto Madero|Museo Nacional de Bellas Artes`]].map(([e,t,n,r,i,a,o,s,c,l])=>({id:e,city:t,country:n,airport:r,style:i,image:a,room:o,daily:s,description:c,stops:l.split(`|`)})),se=[`All trips`,`Coastal`,`Culture`,`Outdoors`,`City breaks`],ce=e=>new Intl.DisplayNames([`en`],{type:`region`}).of(e);function le(e){return h.find(t=>t.airport===e[0]&&t.city===e[1])??{id:e[0],city:e[1],country:ce(e[2]),airport:e[0],style:`Custom trip`,room:95,daily:52,description:`Build a trip around your chosen airport. This first estimate uses a worldwide baseline.`,stops:[`City centre orientation`,`Neighbourhood walking route`,`Local food market`,`Arts and heritage afternoon`,`Nearby day trip`,`Park or waterfront walk`]}}var g=e=>document.querySelector(e),_=e=>String(e??``).replace(/[&<>"']/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`,"'":`&#39;`})[e]),ue=e=>`images/`+e.image+(e.image===`manarola`?`.webp`:`.jpg`),v=()=>{let e=new Date;return[e.getFullYear(),String(e.getMonth()+1).padStart(2,`0`),String(e.getDate()).padStart(2,`0`)].join(`-`)},y=(e,t={month:`short`,day:`numeric`})=>new Intl.DateTimeFormat(`en`,t).format(new Date(e+`T12:00:00`));function b(e,t){try{return JSON.parse(localStorage.getItem(e))??t}catch{return t}}function x(e,t){try{return localStorage.setItem(e,JSON.stringify(t)),!0}catch{return!1}}var S=b(`wayfar-currency`,`USD`),C=r,w=`Planning reference rates`;C[S]||(S=`USD`);var T={origin:`JFK`,start:n(v(),45),end:n(v(),52),guests:1,budget:2500,style:`All trips`,brief:``},de={},E=``,D=[],O=new Map,k=b(`wayfar-saved`,[]),A=0,j=`All trips`,M=!1,N=!1,P=null,F=0;Array.isArray(k)||(k=[]);var I=e=>new Intl.NumberFormat(`en`,{style:`currency`,currency:S,maximumFractionDigits:0}).format(e*C[S]),L={"All trips":`compass`,Coastal:`waves`,Culture:`landmark`,Outdoors:`mountain`,"City breaks":`building-2`},fe={Flights:`plane`,Hotels:`bed-double`,Cars:`car-front`,Cruises:`ship`,Activities:`tickets`},pe=[[`manarola`,`Manarola, Italy`,`Cinque Terre`,`44.107° N, 9.728° E`],[`kyoto`,`Kyoto, Japan`,`Higashiyama`,`35.000° N, 135.780° E`],[`cape-town`,`Cape Town, South Africa`,`Cape Peninsula`,`33.925° S, 18.424° E`]],me=g(`#app`),R=g(`#dialog`),z=(e,t,n=``,r=``)=>`<button type="button" class="`+n+`" data-action="`+e+`" `+r+`>`+t+`</button>`,B=()=>z(`close`,m(`x`),`round close`,`aria-label="Close dialog"`);function V(e){let t=g(`#toast`);t.textContent=e,t.classList.add(`on`),clearTimeout(V.timer),V.timer=setTimeout(()=>t.classList.remove(`on`),2800)}function H(e,t=!1){R.className=t?`wide`:``,g(`#dialog-body`).innerHTML=e,R.open||R.showModal(),R.scrollTop=0}function he(){return`<header><div class="bar"><a class="brand" href="#top" aria-label="Wayfar home"><i>`+m(`navigation`,22)+`</i>wayfar<span>.</span></a><nav aria-label="Primary">`+z(`discover`,`Discover`,`navlink selected`)+z(`booking`,`Booking desk`,`navlink`)+`</nav><div class="header-right">`+z(`currency`,m(`globe`,16)+`<b id="currency">`+S+`</b>`+m(`chevron-down`,12),`currency`)+z(`saved`,m(`bookmark`,16)+`<span>Saved trips</span><small id="saved-count">`+k.length+`</small>`,`saved-btn`,`aria-label="Saved trips"`)+`</div></div></header>`}function ge(){return`<section class="hero"><div class="intro"><div class="eyebrow"><span class="rule"></span> INDEPENDENT TRIP PLANNER</div><h1>Where to<br><em>next?</em></h1><div class="sky-trail" aria-hidden="true"><span></span>`+m(`plane`,33)+`</div><p>Start with a budget and a departure city. Find your somewhere, then plan every step of the journey.</p>`+z(`custom`,`Choose a destination `+m(`arrow-up-right`,15),`destination-link`)+`</div><div class="hero-photo" id="hero-photo"></div></section>`}function _e(){let[e,t,n,r]=pe[A];g(`#hero-photo`).innerHTML=`<img class="fade" src="`+ue({image:e})+`" alt="`+t+` landscape"><div class="photo-shade"></div><div class="photo-num"><span></span> `+String(A+1).padStart(2,`0`)+` / 03</div><div class="caption"><small>`+m(`map-pin`,13)+` `+n+`</small><strong>`+t+`</strong><span>`+r+`</span></div><div class="slide-buttons">`+z(`prev`,m(`chevron-left`,18),`round`,`aria-label="Previous photograph"`)+z(`next`,m(`chevron-right`,18),`round`,`aria-label="Next photograph"`)+`</div>`}function U(e,t,n,r){return z(e,m(r,20)+`<span><small>`+t+`</small><strong>`+_(n)+`</strong></span>`+m(`chevron-down`,13),`field`)}function ve(){return`<section class="planner" id="planner"><div class="plan-head"><h2>`+m(`route`,24)+` Trip planner</h2>`+z(`preferences`,m(`sliders-horizontal`,15)+` Preferences`,`text-btn`)+`</div><div class="fields" id="fields"></div></section>`}function W(){let e=O.get(T.origin);g(`#fields`).innerHTML=U(`origin`,`Leaving from`,(e?.[1]||`New York`)+` (`+T.origin+`)`,`plane-takeoff`)+U(`dates`,`Travel dates`,y(T.start)+` – `+y(T.end),`calendar-days`)+U(`budget`,`Total budget`,I(T.budget),`wallet`)+U(`guests`,`Travelers`,T.guests+` adult`+(T.guests===1?``:`s`),`users`)+z(`plan`,`Find my trip `+m(`arrow-right`,17),`primary`)}function ye(){me.innerHTML=he()+`<main id="top">`+ge()+ve()+`<section id="explore"><div class="section-head"><div><div class="eyebrow"><span class="rule"></span> DESTINATION GUIDE</div><h2 id="guide-title"></h2></div>`+z(`all`,`Explore all `+m(`arrow-up-right`,16),`outline`,`id="explore-all"`)+`</div><div class="filters" id="filters"></div><p id="summary" aria-live="polite"></p><div id="cards" class="cards"></div></section><section class="desk" id="desk"><div><div class="eyebrow"><span class="rule"></span> BOOKING DESK</div><h2>Piece it all together.</h2><p>Compare your options and finish your booking with the provider.</p></div><div class="service-grid">`+Object.entries(fe).map(([e,t])=>z(`booking`,m(t,24)+`<span>`+e+`</span>`+m(`arrow-up-right`,13),`service`,`data-kind="`+e+`"`)).join(``)+`</div></section></main><footer><b>wayfar.</b><a href="./credits.html">Image credits</a>`+z(`top`,`Back to top ↑`,`text-btn`)+`</footer>`,_e(),W(),J()}function G(e,t){return[e.id,t.origin,t.start,t.end,t.guests,t.budget,t.brief,t.style].join(`|`)}function K(e,t){return k.some(n=>G(n.d,n.trip)===G(e,t))}function q(e,t,n){let r=G(e,t),i=k.some(e=>G(e.d,e.trip)===r),a=i?k.filter(e=>G(e.d,e.trip)!==r):[...k,{d:e,trip:{...t},days:n||s(t,e)}];x(`wayfar-saved`,a)?(k=a,g(`#saved-count`).textContent=k.length,V(i?`Trip removed from saved trips`:`Trip saved on this device`),J()):V(`Your browser could not save this trip.`)}function J(){let e=(N?o(T,h,O,T.brief===E?de:{}).map(e=>e.d):h).filter(e=>j===`All trips`||e.style===j);g(`#guide-title`).innerHTML=N?`Your trip matches`:`Find your next <em>escape.</em>`,g(`#filters`).innerHTML=se.map(e=>z(`filter`,m(L[e],14)+e,`chip `+(e===j?`active`:``),`data-id="`+e+`" aria-pressed="`+(e===j)+`"`)).join(``),g(`#summary`).textContent=N?e.filter(e=>i(T,e,O).total<=T.budget).length+` of `+e.length+` match your `+I(T.budget)+` budget for `+T.guests+` adult`+(T.guests===1?``:`s`)+`. Prices are planning estimates.`:``,g(`#explore-all`).innerHTML=M?`Show fewer `+m(`chevron-left`,15):`Explore all `+m(`arrow-up-right`,15),g(`#cards`).innerHTML=(M?e:e.slice(0,3)).map(e=>{let n=O.size?i(T,e,O):null;return`<article class="card"><button class="card-link" data-action="detail" data-id="`+e.id+`" aria-label="Plan a trip to `+_(e.city)+`">`+(e.image?`<img loading="lazy" src="`+ue(e)+`" alt="`+_(e.city)+`">`:`<div class="airport-art"><b>`+e.airport+`</b>`+m(`plane`,42)+`</div>`)+`<span class="card-shade"></span><span class="card-type">`+m(L[e.style],12)+e.style+`</span><span class="card-caption"><small>`+_(e.country)+`</small><strong>`+_(e.city)+`</strong></span></button>`+z(`heart`,m(`bookmark`,17),`bookmark `+(K(e,T)?`marked`:``),`aria-label="Toggle saved trip to `+_(e.city)+`" aria-pressed="`+K(e,T)+`" data-id="`+e.id+`"`)+`<div class="card-info"><span>`+(n?I(n.total)+` est. total`:`Trip estimate`)+`</span><small>`+(N&&n.total>T.budget?`Over budget`:t(T.start,T.end)+` nights`)+`</small></div></article>`}).join(``)}function Y(e,t,n=`apply`,r=`Apply changes`){H(B()+`<h2>`+e+`</h2><form id="edit" data-form="`+n+`">`+t+`<button class="primary" type="submit">`+r+` `+m(`check`,16)+`</button></form>`)}function be(e){H(B()+`<h2>`+(e===`origin`?`Where are you leaving from?`:`Choose a destination`)+`</h2><label class="input-label" for="air-search">City, airport name or IATA code</label><input type="search" id="air-search" placeholder="Search airports worldwide" autocomplete="off"><div id="air-results" class="option-list"></div>`);let t=g(`#air-search`),n=e=>e.normalize(`NFD`).replace(/\p{M}/gu,``).toLowerCase(),r=()=>{let r=n(t.value.trim()),i=D.filter(t=>e===`origin`||t[0]!==T.origin);i=r?i.filter(e=>n([e[0],e[1],e[5]].join(` `)).includes(r)).sort((e,t)=>Number(t[0]===r.toUpperCase())-Number(e[0]===r.toUpperCase())||Number(n(t[1]).startsWith(r))-Number(n(e[1]).startsWith(r))):[`JFK`,`YYZ`,`LHR`,`DEL`,`SYD`,`HND`,`GRU`,`NBO`].map(e=>O.get(e)).filter(t=>t&&(e===`origin`||t[0]!==T.origin)),g(`#air-results`).innerHTML=i.slice(0,16).map(t=>z(e===`origin`?`pick-origin`:`pick-destination`,`<span><b>`+_(t[1])+`, `+_(ce(t[2]))+`</b><small>`+_(t[5])+`</small></span><code>`+t[0]+`</code>`,`option`,`data-id="`+t[0]+`"`)).join(``)||`<p>No matching airport. Try another nearby city.</p>`};t.oninput=r,r(),t.focus()}function xe(e){switch(e){case`dates`:Y(`Travel dates`,`<label>Departure<input type="date" name="start" required min="`+v()+`" value="`+T.start+`"></label><label>Return<input type="date" name="end" min="`+n(T.start,1)+`" max="`+n(T.start,30)+`" required value="`+T.end+`"></label><p>Plan a getaway of 1 to 30 nights.</p>`,`dates`),g(`#edit`).start.onchange=()=>{let e=g(`#edit`);e.start.value&&(e.end.min=n(e.start.value,1),e.end.max=n(e.start.value,30),(e.end.value<e.end.min||e.end.value>e.end.max)&&(e.end.value=n(e.start.value,7)))};break;case`guests`:Y(`Who’s traveling?`,`<label>Adult travelers<input type="number" name="guests" min="1" max="12" step="1" required value="`+T.guests+`"></label><p>Trip estimates cover the whole party, with up to two adults sharing a room.</p>`,`guests`);break;case`budget`:Y(`Set your total budget`,`<label>Whole-trip budget (`+S+`)<input type="number" name="budget" min="1" max="999999999" step="1" required value="`+Math.round(T.budget*C[S])+`"></label><p>Include round-trip flights, accommodation, meals, local transport and activities.</p>`,`budget`);break;case`preferences`:Y(`Travel preferences`,`<label>Favorite kind of trip<select name="style">`+se.map(e=>`<option `+(e===T.style?`selected`:``)+`>`+e+`</option>`).join(``)+`</select></label><label>What would make this trip yours?<textarea maxlength="600" name="brief" placeholder="A relaxed pace, local markets and time by the sea…">`+_(T.brief)+`</textarea></label>`,`preferences`);break;case`currency`:Y(`Display currency`,`<label>Currency<select name="currency">`+Object.keys(C).sort().map(e=>`<option value="`+e+`" `+(e===S?`selected`:``)+`>`+e+` — `+_(new Intl.DisplayNames([`en`],{type:`currency`}).of(e))+`</option>`).join(``)+`</select></label><p>`+_(w)+`. Your underlying trip budget stays the same.</p>`,`currency`)}}function Se(e=`Flights`){H(B()+`<div class="eyebrow">BOOKING DESK</div><h2>Where are you going?</h2><p>Choose a destination to compare `+_(e.toLowerCase())+` for your travel dates.</p><div class="option-list">`+h.filter(e=>e.airport!==T.origin).map(t=>z(`book-destination`,`<span><b>`+_(t.city)+`</b><small>`+_(t.country)+`</small></span>`+m(`arrow-up-right`,16),`option`,`data-id="`+t.id+`" data-kind="`+e+`"`)).join(``)+`</div>`+z(`custom`,`Search worldwide `+m(`search`,16),`outline`,`data-kind="`+e+`"`))}function X(e,t=T,n=`Itinerary`,r=`Flights`,i=null){F++,P={d:e,t:{...t},tab:n,kind:r,days:i||s(t,e),mode:i?`Saved itinerary`:`Built-in itinerary`,busy:!1},Z()}function Z(){let{d:e,t,tab:n,kind:r,days:a,mode:o,busy:s}=P,l=i(t,e,O),u=t.budget-l.total,d=B()+`<div class="eyebrow">`+m(`map-pin`,14)+_(e.country)+`</div><h2>`+_(e.city)+`</h2><p>`+_(e.description)+`</p><div class="trip-facts"><span>`+m(`plane-takeoff`,15)+t.origin+` → `+e.airport+`</span><span>`+m(`calendar-days`,15)+y(t.start)+` – `+y(t.end)+`</span><span>`+m(`users`,15)+t.guests+` adult`+(t.guests===1?``:`s`)+`</span></div><div class="detail-tabs">`+[`Itinerary`,`Budget`,`Book`].map(e=>z(`tab`,e,n===e?`current`:``,`data-id="`+e+`" aria-pressed="`+(e===n)+`"`)).join(``)+`</div>`,f=``;n===`Itinerary`&&(f=`<div class="itinerary-tools"><span>`+_(o)+`</span>`+z(`export`,m(`download`,15)+` Calendar`,`text-btn`)+`</div><form id="refine"><label>Tailor your itinerary<textarea name="brief" maxlength="600" placeholder="Tell the planner what you love, or ask for a slower pace.">`+_(t.brief)+`</textarea></label><button class="outline" `+(s?`disabled`:``)+`>`+m(`sparkles`,15)+(s?`Planning…`:`Generate itinerary`)+`</button><small aria-live="polite">`+_(P.reason||``)+`</small></form><ol class="timeline">`+a.map((e,t)=>`<li><small>DAY `+String(t+1).padStart(2,`0`)+` · `+y(e.date)+`</small><b>`+_(e.title)+`</b><p>`+_(e.detail)+`</p>`+(e.places||[]).filter(e=>/^https:\/\/en\.wikipedia\.org\/\?curid=\d+$/.test(e.url)).map(e=>`<a class="place-source" target="_blank" rel="noopener noreferrer" href="`+_(e.url)+`">`+_(e.title)+` ↗</a>`).join(` `)+`</li>`).join(``)+`</ol>`),n===`Budget`&&(f=`<div class="total"><small>Estimated trip total · `+S+`</small><strong>`+I(l.total)+`</strong><span>`+I(Math.abs(u))+(u>=0?` left in your budget`:` over your budget`)+`</span></div><dl>`+[[`Round-trip flights`,l.flights],[`Accommodation · `+l.nights+` nights`,l.stay],[`Meals, transport & activities`,l.daily]].map(([e,t])=>`<div><dt>`+e+`</dt><dd>`+I(t)+`</dd></div>`).join(``)+`</dl><p>Estimates cover `+t.guests+` adult`+(t.guests===1?``:`s`)+` using distance-based airfare and typical daily allowances. Check final prices, fees and availability with each provider. Optional car hire and cruises are extra.</p><small>`+_(w)+`</small>`),n===`Book`&&(f=`<div class="filters service-tabs">`+Object.entries(fe).map(([e,t])=>z(`kind`,m(t,16)+e,`chip `+(e===r?`active`:``),`data-id="`+e+`"`)).join(``)+`</div><h3>`+r+` for your trip</h3><p>`+(r===`Cruises`?`Choose a sailing region, port and dates on the cruise provider’s site.`:`Compare options for `+_(e.city)+`. Confirm your dates and traveler details with the provider.`)+`</p><div class="providers">`+c(r,t,e,S).map(([e,t])=>`<a href="`+_(t)+`" target="_blank" rel="noopener noreferrer"><span>`+e+`</span>`+m(`arrow-up-right`,18)+`</a>`).join(``)+`</div><small>Availability, payment and booking confirmation come from the provider.</small>`),H(d+f+`<div class="detail-foot">`+z(`save-detail`,m(`bookmark`,16)+(K(e,t)?`Remove saved trip`:`Save trip`),`outline`)+(n===`Book`?``:z(`tab`,`Booking options `+m(`arrow-right`,16),`primary`,`data-id="Book"`))+`</div>`,!0)}async function Ce(e){let t=P;if(!t||t.busy)return;t.t.brief=e.brief.value.trim();let n=F;t.busy=!0,Z();try{let e=await ae(t.t,t.d,O.get(t.d.airport));if(n!==F)return;t.days=e.days,t.mode=e.mode,t.reason=e.reason}catch{if(n!==F)return;t.days=s(t.t,t.d),t.mode=`Built-in itinerary`,t.reason=`Using the destination guide while trip planning services are unavailable.`}if(n!==F)return;t.busy=!1;let r=G(t.d,t.t),i=k.find(e=>G(e.d,e.trip)===r);i&&(i.days=t.days,x(`wayfar-saved`,k)),Z()}function we(){H(B()+`<div class="eyebrow">`+m(`bookmark`,14)+` YOUR COLLECTION</div><h2>Saved trips</h2>`+(k.length?`<div class="option-list">`+k.map((e,t)=>`<div class="saved-row">`+z(`open-saved`,`<span><b>`+_(e.d.city)+`</b><small>`+_(e.trip.origin)+` · `+y(e.trip.start)+` – `+y(e.trip.end)+` · `+I(e.trip.budget)+` budget</small></span>`+m(`arrow-right`,18),`option`,`data-index="`+t+`"`)+z(`remove`,m(`x`,16),`round`,`aria-label="Remove saved trip to `+_(e.d.city)+`" data-index="`+t+`"`)+`</div>`).join(``)+`</div>`:`<p>Bookmark a destination to keep its dates, budget and itinerary on this device.</p>`+z(`discover`,`Browse destinations `+m(`arrow-right`,16),`primary`)))}function Te(){let{d:e,days:t}=P,r=e=>String(e).replace(/\\/g,`\\\\`).replace(/\r?\n/g,`\\n`).replace(/,/g,`\\,`).replace(/;/g,`\\;`),i=e=>e.replaceAll(`-`,``),a=new Date().toISOString().replace(/[-:]/g,``).replace(/\.\d{3}/,``),o=[`BEGIN:VCALENDAR`,`VERSION:2.0`,`PRODID:-//Wayfar//Trip Planner//EN`,`CALSCALE:GREGORIAN`];for(let s of t)o.push(`BEGIN:VEVENT`,`UID:`+e.id+`-`+s.date+`@wayfar.trip`,`DTSTAMP:`+a,`DTSTART;VALUE=DATE:`+i(s.date),`DTEND;VALUE=DATE:`+i(n(s.date,1)),`SUMMARY:`+r(e.city+` · `+s.title),`DESCRIPTION:`+r(s.detail),`END:VEVENT`);o.push(`END:VCALENDAR`);let s=URL.createObjectURL(new Blob([o.join(`\r
`)+`\r
`],{type:`text/calendar;charset=utf-8`})),c=document.createElement(`a`);c.href=s,c.download=`wayfar-`+e.id+`.ics`,c.click(),setTimeout(()=>URL.revokeObjectURL(s),1e3)}var Q=null;function Ee(e){R.open&&R.close(),document.getElementById(e).scrollIntoView({behavior:matchMedia(`(prefers-reduced-motion: reduce)`).matches?`instant`:`smooth`,block:`start`})}async function $(){let e=T.brief;if(e&&e!==E)try{let t=await ie(e);T.brief===e&&(E=e,de=t,J())}catch{}}document.addEventListener(`click`,e=>{let t=e.target.closest(`[data-action]`);if(!t)return;let{action:n,id:r,kind:i,index:a}=t.dataset,o=h.find(e=>e.id===r);switch(n){case`close`:R.close();break;case`prev`:case`next`:A=(A+(n===`prev`?2:1))%3,_e(),g(`#hero-photo [data-action="`+n+`"]`).focus({preventScroll:!0});break;case`currency`:case`budget`:case`dates`:case`guests`:case`preferences`:xe(n);break;case`origin`:be(`origin`);break;case`custom`:Q=i||null,be(`destination`);break;case`pick-origin`:T.origin=r,R.close(),W(),J();break;case`pick-destination`:X(le(O.get(r)),T,Q?`Book`:`Itinerary`,Q||`Flights`);break;case`plan`:$(),N=!0,j=`All trips`,M=!1,J(),Ee(`explore`);break;case`discover`:Ee(`explore`);break;case`booking`:Se(i||`Flights`);break;case`book-destination`:X(o,T,`Book`,i);break;case`filter`:j=r,J();break;case`all`:M=!M,J();break;case`detail`:X(o);break;case`heart`:q(o,T);break;case`saved`:we();break;case`open-saved`:{let e=k[Number(a)];X(e.d,e.trip,`Itinerary`,`Flights`,e.days);break}case`remove`:{let e=k[Number(a)];q(e.d,e.trip),we();break}case`save-detail`:q(P.d,P.t,P.days),Z();break;case`tab`:P.tab=r,Z();break;case`kind`:P.kind=r,Z();break;case`export`:Te();break;case`top`:window.scrollTo({top:0,behavior:`smooth`})}}),document.addEventListener(`submit`,e=>{e.preventDefault();let t=e.target;if(t.id===`refine`){Ce(t);return}if(t.id!==`edit`)return;let n=Object.fromEntries(new FormData(t));switch(t.dataset.form){case`budget`:T.budget=Number(n.budget)/C[S];break;case`currency`:S=n.currency,x(`wayfar-currency`,S),g(`#currency`).textContent=S;break;case`dates`:T.start=n.start,T.end=n.end;break;case`guests`:T.guests=Number(n.guests);break;case`preferences`:T.style=n.style,T.brief=n.brief.trim(),$()}R.close(),W(),J()}),R.addEventListener(`close`,()=>{R.open||(F++,P=null)}),R.addEventListener(`click`,e=>{if(e.target===R){let t=R.getBoundingClientRect();(e.clientX<t.left||e.clientX>t.right||e.clientY<t.top||e.clientY>t.bottom)&&R.close()}});async function De(){try{let e=await fetch(`airports.json`);if(!e.ok)throw Error();D=await e.json(),O=new Map(D.map(e=>[e[0],e])),ye()}catch{me.innerHTML=`<main><h1>Trip planner</h1><p>The airport directory could not load. Refresh the page to retry.</p></main>`;return}try{let e=await re();e.rates?.USD===1&&(e.rates[S]||(e.rates[S]=r[S]),C=e.rates,w=e.source+(e.date?` · `+e.date:``),W(),J())}catch{}}De();export{s as n,h as t};