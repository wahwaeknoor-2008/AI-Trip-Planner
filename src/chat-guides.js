// Suggested travel order for country requests. Explicit city choices take priority.
export const routes = {
  IT: ["FCO", "FLR", "VCE", "MXP"],
  JP: ["HND", "kyoto", "KIX"],
  FR: ["CDG", "LYS", "NCE"],
  ES: ["MAD", "SVQ", "BCN"],
  PT: ["LIS", "porto"],
  GB: ["LHR", "EDI"],
  NL: ["AMS", "RTM"],
  DE: ["BER", "MUC"],
  CA: ["YYZ", "YOW", "YUL"],
  US: ["new-york", "IAD", "BOS"],
  IN: ["DEL", "JAI", "UDR"],
  AU: ["SYD", "MEL"],
  TH: ["BKK", "CNX", "HKT"],
  VN: ["HAN", "DAD", "SGN"],
  MA: ["marrakech", "CMN"],
  GR: ["athens", "JTR"],
  ZA: ["cape-town"],
  ID: ["bali"],
  AE: ["DXB", "AUH"],
  MX: ["MEX", "PBC"],
};

// Each idea pairs a stop with one practical suggestion. Theme labels also
// let the planner exclude unwanted activities before semantic ranking.
const ideas = {
  FCO: [
    "culture|Colosseum & Roman Forum|Reserve a timed entry for the Colosseum. Pick a short section of the Forum to explore before lunch in Monti.",
    "outdoors family free|Villa Borghese|Pack a picnic, look for the little lake and walk to the Pincio terrace for views over Piazza del Popolo.",
    "food family|Testaccio Market|Share small plates from the stalls at lunchtime. Let everyone pick a new Roman snack to try.",
    "culture free|Trevi Fountain & Pantheon|Start early at the fountain and follow the lanes to Piazza della Rotonda. Pause for gelato on the way.",
    "culture|Vatican Museums|Choose a few galleries in advance and reserve a morning slot. Keep the rest of the day open for Prati.",
    "food free|Trastevere|Start at Piazza di Santa Maria and follow the side streets to a trattoria for cacio e pepe.",
    "family|Explora children’s museum|Check timed play sessions before visiting. Allow time for a snack near Piazza del Popolo.",
    "outdoors|Appian Way|Visit the ancient road in the cooler morning hours. Plan a short out-and-back walk on the uneven stones.",
    "coast|Ostia beach|Take the train toward Lido di Ostia and check local beach access and swimming conditions.",
    "culture family|Castel Sant’Angelo|Explore the fortress ramps, then spot the angel statues on Ponte Sant’Angelo.",
  ],
  FLR: [
    "culture free|Florence Cathedral & Piazza del Duomo|See the marble façades from the square and follow the pedestrian streets toward Piazza della Signoria.",
    "food family|Mercato Centrale|Share a Tuscan lunch in San Lorenzo, then compare gelato flavors on a short walk through the market streets.",
    "outdoors family|Boboli Gardens|Bring water for the hillside paths. Find the fountains and leave time for a rest in the Oltrarno.",
    "culture|Accademia Gallery|Book a timed visit to see Michelangelo’s David, then stop in Piazza San Marco.",
    "outdoors free|Ponte Vecchio & the Arno|Browse the bridge windows and follow the river to Ponte Santa Trinita for sunset views.",
    "culture family|Museo Galileo|Look for the historic globes and telescopes. Pair the visit with a riverside break.",
    "culture|Uffizi Gallery|Choose a handful of Renaissance paintings to find, then take a break in Piazza della Signoria.",
  ],
  VCE: [
    "family outdoors|Grand Canal by vaporetto|Ride Line 1 past the palaces toward San Marco. Allow extra time for boarding with luggage.",
    "culture free|St. Mark’s Square|Visit early, see the basilica mosaics from the square and walk along the lagoon toward the Bridge of Sighs.",
    "food|Rialto Market|Check market days, browse produce in the morning and share cicchetti nearby.",
    "family culture|Murano glass workshops|Take a lagoon boat to Murano. Choose a demonstration with clearly posted prices and times.",
    "outdoors free|Cannaregio canals|Walk the quieter canals around Fondamenta della Misericordia and leave time for a waterside snack.",
    "coast family|Lido di Venezia|Use the vaporetto to reach the Lido, then choose a public beach access point for a seaside break.",
  ],
  MXP: [
    "culture|Milan Duomo|Reserve a terrace time if you want rooftop views, then walk through Galleria Vittorio Emanuele II.",
    "outdoors free family|Sempione Park|Pair the castle courtyards with a picnic in the park.",
    "food|Navigli|Walk the canals and stop for an early evening meal.",
  ],
  HND: [
    "culture free|Asakusa & Sensō-ji|Enter through Kaminarimon Gate and follow Nakamise Street to the temple grounds.",
    "outdoors family free|Ueno Park|Explore the pond and shady paths. Pick one nearby museum if it rains.",
    "food|Tsukiji Outer Market|Go early to sample tamagoyaki and compare the food stalls.",
    "family|Odaiba waterfront|Ride the Yurikamome across Rainbow Bridge, then explore the waterfront and science exhibits at Miraikan.",
    "culture outdoors|Meiji Shrine|Follow the wooded approach and pause for a snack in Harajuku.",
    "food free|Shibuya Crossing|Watch a crossing cycle from the edge and explore nearby ramen shops.",
  ],
  CDG: [
    "outdoors family free|Eiffel Tower & Champ de Mars|Bring a picnic and see the tower from the lawns. Reserve ahead if you want to go up.",
    "culture|Louvre Museum|Choose one wing for a timed visit and break for lunch by the Palais Royal.",
    "food|Rue Cler|Pick up bread, fruit and cheese for a Parisian picnic.",
    "family outdoors|Luxembourg Gardens|Look for miniature sailboats near the pond and make time for the playground.",
    "culture free|Montmartre|Use the funicular to reach Sacré-Cœur and explore the streets around Place du Tertre.",
  ],
  LHR: [
    "culture family free|Natural History Museum|Start with the dinosaurs and the blue whale. Check entry slots in advance.",
    "outdoors free|South Bank|Walk beside the Thames from Westminster Bridge toward the London Eye.",
    "food|Borough Market|Visit before the lunch rush and try a few shared dishes near Southwark Cathedral.",
    "family outdoors free|Kensington Gardens|Look for the Peter Pan statue and take a break by the Round Pond.",
  ],
  MAD: [
    "culture|Prado Museum|Choose a short gallery route and relax by the fountains on Paseo del Prado.",
    "outdoors family free|Retiro Park|Walk to the lake and pack a picnic.",
    "food|Plaza Mayor|Explore the arcades and stop for churros nearby.",
  ],
  BCN: [
    "culture|Sagrada Família|Book a timed entry and look for the forest-like columns.",
    "outdoors family|Park Güell|Reserve entry ahead and look for mosaic animals.",
    "coast free|Barceloneta|Walk the beachfront promenade and stop for a seaside lunch.",
  ],
  LIS: [
    "culture|Belém|Visit the Jerónimos Monastery area and try a pastel de nata.",
    "family|Lisbon Oceanarium|Explore the central tank and take a riverside break.",
    "food free|Alfama|Follow the downhill lanes and find a neighborhood lunch spot.",
  ],
  DXB: [
    "culture free|Al Fahidi|Explore the shaded lanes and cross Dubai Creek by abra.",
    "family|Dubai Mall|Find the aquarium viewing panel and take a break by Burj Lake.",
    "coast free|Kite Beach|Go early for a cool walk and breakfast by the water.",
  ],
  DEL: [
    "culture|Humayun’s Tomb|Go early for the red sandstone architecture and formal gardens.",
    "outdoors family free|Lodhi Garden|Follow the paths between the historic tombs and lawns.",
    "food|Chandni Chowk|Explore with a local food guide and try freshly cooked snacks.",
  ],
  JAI: [
    "culture|Amber Fort|Start in the cooler morning and check transport options to the entrance.",
    "family|Jantar Mantar|Find the giant sundial and see how it tracks time.",
    "food|Old City bazaars|Browse textiles and try a freshly made kachori.",
  ],
  AMS: [
    "family|NEMO Science Museum|Try hands-on experiments and pause by the waterfront.",
    "outdoors family free|Vondelpark|Walk or cycle a short loop and stop at a playground.",
    "culture|Museumplein|Choose a museum and reserve an entry slot before arrival.",
  ],
};
export function guideIdeas(d) {
  // A cross-border flight gateway has a different city from its destination.
  if (d.id !== d.airport && d.style === "Custom trip") return [];
  return (ideas[d.airport] || []).map((line) => {
    const [tags, title, detail] = line.split("|");
    return { tags, title, detail };
  });
}
