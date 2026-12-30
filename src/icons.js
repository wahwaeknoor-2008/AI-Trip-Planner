const icons = import.meta.glob(
  "../node_modules/lucide-static/icons/{navigation,map,star,log-in,door-open,list,hotel,receipt-text,check-circle,globe,bookmark,chevron-down,chevron-left,chevron-right,arrow-up-right,arrow-up,arrow-right,arrow-left,plane,plane-takeoff,car-front,ship,bed-double,compass,calendar-days,wallet,map-pin,sliders-horizontal,users,x,check,search,plus,minus,sparkles,tickets,download,menu,landmark,waves,mountain,building-2,heart,route,sun,clock,briefcase-business,luggage}.svg",
  { eager: true, query: "?raw", import: "default" },
);
const shapes = Object.fromEntries(
  Object.entries(icons).map(([file, markup]) => [
    file.split("/").pop().slice(0, -4),
    markup.match(/<svg[^>]*>([\s\S]*?)<\/svg>/)[1],
  ]),
);
export const icon = (name, size = 20) =>
  '<svg aria-hidden="true" class="icon i-' +
  name +
  '" width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
  (shapes[name] || "") +
  "</svg>";
