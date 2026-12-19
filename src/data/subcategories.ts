import type { CategoryId, TimelineItem } from './types';

// Subcategories are generated from the data: each item is matched against these keyword
// rules using its title and description, and goes into the subcategory whose keyword appears
// FIRST in the text (so "American basketball player and Olympic champion" is Basketball).
// Items that match nothing go under "Other". Empty subcategories are not shown.
// To rename, reorder or add a subcategory, edit this list.

export interface Subcategory {
  id: string;
  name: string;
  re: RegExp;
}

const r = (words: string) => new RegExp(`\\b(${words})`, 'i');

export const SUBCATEGORIES: Record<Exclude<CategoryId, 'pinned'>, Subcategory[]> = {
  evolution: [
    { id: 'ancestors', name: 'Human ancestors', re: r('homo|australopith|ardipith|"?lucy|"?ardi|neanderthal|denisovan|hominin|sapiens|chimpanzee') },
    { id: 'tools', name: 'Tools & fire', re: r('tool|fire|acheulean|pottery|hand axe') },
    { id: 'art', name: 'Early art', re: r('cave|paint|venus|engrav|blombos|lascaux|chauvet|figurine') },
    { id: 'migration', name: 'Migrations', re: r('spread|reach|settle|out of africa|migrat|cross') },
    { id: 'farming', name: 'Farming & first towns', re: r('farm|agricultur|domestic|town|jericho|tepe|stonehenge|neolithic|village') },
  ],
  empires: [
    { id: 'treaties', name: 'Treaties & agreements', re: r('treaty|agreement|convention|accord|charter|declaration|magna carta|pact|protocol') },
    { id: 'dynasties', name: 'Dynasties & royal houses', re: r('dynasty|house of|shogunate|royal house') },
    { id: 'empires', name: 'Empires & kingdoms', re: r('empire|kingdom|caliphate|sultanate|khanate|realm|monarchy|principality|duchy') },
    { id: 'civilisations', name: 'Ancient civilisations', re: r('civilisation|civilization|city-state|culture\\b|sumer|minoan|olmec|maya') },
    { id: 'republics', name: 'Republics & modern countries', re: r('republic|country|sovereign state|nation|federation|union\\b|state in|confederation') },
    { id: 'turning-points', name: 'Turning points', re: r('fall of|restoration|independence|election|founded|unification|partition|collapse|year of') },
  ],
  leaders: [
    { id: 'monarchs', name: 'Kings, queens & emperors', re: r('king|queen|emperor|empress|monarch|pharaoh|sultan|tsar|czar|shah|khan|caliph|prince|princess|duke|regent|ruler|reign') },
    { id: 'heads-of-government', name: 'Presidents & prime ministers', re: r('president|prime minister|chancellor|premier|head of state') },
    { id: 'military', name: 'Military leaders', re: r('general|admiral|military|commander|marshal|conquer|warlord') },
    { id: 'revolutionaries', name: 'Revolutionaries & activists', re: r('revolutionar|activist|civil rights|independence|anti-apartheid|dissident|resistance') },
    { id: 'politicians', name: 'Politicians & diplomats', re: r('politician|diplomat|statesman|stateswoman|senator|governor|minister|lawyer|mayor') },
  ],
  religion: [
    { id: 'christianity', name: 'Christianity', re: r('christ|jesus|pope|church|bishop|catholic|protestant|reformation|nicaea|schism|saint|priest|theolog|apostle|monk|nun|orthodox|luther') },
    { id: 'islam', name: 'Islam', re: r('islam|muhammad|hijra|imam|qur|muslim|sufi') },
    { id: 'buddhism', name: 'Buddhism', re: r('buddh') },
    { id: 'hinduism', name: 'Hinduism', re: r('hindu|veda|rigveda|upanishad|yoga') },
    { id: 'judaism', name: 'Judaism', re: r('jew|judai|torah|hebrew|rabbi|talmud') },
    { id: 'chinese', name: 'Chinese philosophy', re: r('confuci|tao|laozi|mencius|zhuangzi') },
    { id: 'philosophy', name: 'Philosophers & ideas', re: r('philosoph|enlightenment|axial|thinker|scientific revolution|existential|ethic') },
    { id: 'other-religions', name: 'Other religions', re: r('sikh|zoroast|jain|shinto|bahá|religio') },
  ],
  science: [
    { id: 'medicine', name: 'Medicine & health', re: r('vaccin|penicillin|anaesthe|anesthe|physician|surgeon|medic|genome|dna|disease|psychiatr|psycholog|psychoanal|neurolog|nurse') },
    { id: 'physics', name: 'Physics & astronomy', re: r('physic|astronom|relativity|telescope|higgs|fission|x-ray|quantum|gravit|planet|galileo') },
    { id: 'chemistry', name: 'Chemistry & the elements', re: r('chemi|chemical element|periodic|element\\b|metal|alchem') },
    { id: 'maths', name: 'Mathematics', re: r('mathematic|euclid|zero|logician|geometr|algebra|calculus|statistic') },
    { id: 'biology', name: 'Biology & nature', re: r('biolog|naturalist|evolution|botan|zoolog|genetic|species|origin of species|ecolog') },
    { id: 'computing', name: 'Computers & the internet', re: r('computer|internet|arpanet|world wide web|software|programmer|microprocessor|transistor|chatgpt|artificial intelligence|iphone|smartphone|eniac') },
    { id: 'inventions', name: 'Inventions & engineering', re: r('invent|engine|telephone|telegraph|radio|television|printing|railway|car\\b|motor|light bulb|battery|wheel|steam|photograph|engineer|bronze|iron|copper|paper|gunpowder|coin|alphabet|writing|industrial') },
    { id: 'society', name: 'Economics & society', re: r('economi|sociolog|historian|anthropolog|linguist|entrepreneur|business|philanthrop') },
  ],
  exploration: [
    { id: 'space', name: 'Space', re: r('space|astronaut|cosmonaut|moon|satellite|sputnik|apollo|probe|mars|voyager|orbit|gagarin|rocket|hubble|webb') },
    { id: 'flight', name: 'Flight', re: r('aviat|flight|pilot|lindbergh|aircraft|balloon') },
    { id: 'poles-mountains', name: 'Poles & mountains', re: r('pole|everest|arctic|antarctic|mountaineer|summit|climb') },
    { id: 'sea', name: 'Voyages by sea', re: r('voyage|sail|fleet|expedition|circumnaviga|navigator|columbus|magellan|da gama|cook|polynesian|sea\\b') },
    { id: 'land', name: 'Explorers & travellers', re: r('explorer|travel|journey|traveller|traveler') },
  ],
  wars: [
    { id: 'battles', name: 'Battles & sieges', re: r('battle|siege|landing|d-day|attack on|raid|bombing') },
    { id: 'revolutions', name: 'Revolutions & uprisings', re: r('revolution|rebellion|uprising|revolt|insurrection|protest|independence|coup|putsch|euromaidan|bastille') },
    { id: 'genocides', name: 'Genocides & atrocities', re: r('genocide|holocaust|massacre|holodomor|atrocit|ethnic cleansing') },
    { id: 'world-wars', name: 'World wars & the Cold War', re: r('world war|cold war|pearl harbor|hiroshima|cuban missile') },
    { id: 'civil-wars', name: 'Civil wars', re: r('civil war') },
    { id: 'terrorism', name: 'Terrorism', re: r('terror|september 11|hijack') },
    { id: 'wars', name: 'Other wars', re: r('war|conflict|crusade|invasion|conquest|campaign') },
  ],
  arts: [
    { id: 'music', name: 'Music', re: r('compos|singer|musician|album|symphony|jazz|rock|hip hop|band|opera|pianist|rapper|song|violinist|guitar|conductor|beatles|music') },
    { id: 'film', name: 'Film, TV & theatre', re: r('film|actor|actress|director|theatre|theater|talkie|cinema|comedian|television|screenwriter|movie|stage') },
    { id: 'literature', name: 'Literature & poetry', re: r('writer|novel|poet|playwright|dramatist|literar|epic|iliad|odyssey|book|author|tale|essayist|journalist|aeneid|hamlet|comedy|don quixote|bible|qur|scripture') },
    { id: 'painting', name: 'Painting & sculpture', re: r('paint|sculpt|artist|fresco|mona lisa|starry night|guernica|venus|impressionis|portrait|sistine|terracotta|drawing|cartoonist') },
    { id: 'architecture', name: 'Architecture & monuments', re: r('architect|pyramid|cathedral|temple|colosseum|taj|wall|building|church|mosque|palace|castle|tower|monument|parthenon|hagia|angkor|notre-dame|machu|bridge') },
    { id: 'photography', name: 'Photography & design', re: r('photograph|designer|fashion') },
    { id: 'movements', name: 'Art movements', re: r('renaissance|romanticism|baroque|modernism|age\\b') },
  ],
  sports: [
    { id: 'soccer', name: 'Soccer (association football)', re: r('footballer|soccer|fifa|uefa|world cup|football association|association football') },
    { id: 'american-football', name: 'American football', re: r('american football|nfl|super bowl|quarterback') },
    { id: 'basketball', name: 'Basketball', re: r('basketball|nba') },
    { id: 'baseball', name: 'Baseball', re: r('baseball|mlb|colour line|color line') },
    { id: 'tennis', name: 'Tennis', re: r('tennis|wimbledon') },
    { id: 'athletics', name: 'Athletics (track & field)', re: r('athlet|sprint|runner|marathon|mile\\b|100 m|track and field|hurdl|decathl|pole vault|long jump') },
    { id: 'combat', name: 'Boxing & combat sports', re: r('box|wrestl|martial|judo|karate|mma|ufc|fencer') },
    { id: 'motor', name: 'Motor racing', re: r('racing driver|formula one|motorcycl|grand prix|nascar|rally driver|racing') },
    { id: 'cycling', name: 'Cycling', re: r('cycli|tour de france|bicycle') },
    { id: 'swimming', name: 'Swimming & diving', re: r('swim|diver|diving') },
    { id: 'chess', name: 'Chess', re: r('chess') },
    { id: 'golf', name: 'Golf', re: r('golf') },
    { id: 'ice-hockey', name: 'Ice hockey', re: r('hockey') },
    { id: 'cricket', name: 'Cricket', re: r('cricket') },
    { id: 'winter', name: 'Winter sports', re: r('ski|skat|snowboard|bobsle|curling|winter') },
    { id: 'olympics', name: 'Olympics & multi-sport games', re: r('olympi|paralympi|commonwealth games') },
    { id: 'ancient', name: 'Ancient & traditional sports', re: r('ballgame|chariot|ancient') },
  ],
  disasters: [
    { id: 'pandemics', name: 'Plagues & pandemics', re: r('plague|pandemic|epidemic|influenza|flu\\b|covid|ebola|hiv|aids|black death|cholera|smallpox|outbreak') },
    { id: 'earthquakes', name: 'Earthquakes & tsunamis', re: r('earthquake|tsunami|quake') },
    { id: 'volcanoes', name: 'Volcanic eruptions', re: r('erupt|volcan|vesuvius|krakatoa|tambora|toba|thera') },
    { id: 'storms', name: 'Storms & floods', re: r('cyclone|hurricane|typhoon|storm|flood|tornado') },
    { id: 'famines', name: 'Famines', re: r('famine|starvation') },
    { id: 'accidents', name: 'Accidents & disasters', re: r('flight|air|crash|sinking|titanic|nuclear|chernobyl|fukushima|explosion|fire|submersible|disaster|accident') },
    { id: 'economic', name: 'Economic crashes', re: r('wall street|depression|financial crisis|stock market') },
  ],
};

export const OTHER = 'other';

export function subcategoryList(cat: CategoryId): Subcategory[] {
  if (cat === 'pinned') return [];
  return SUBCATEGORIES[cat];
}

export function subcategoryName(cat: CategoryId, id: string): string {
  if (id === OTHER) return 'Other';
  return subcategoryList(cat).find((s) => s.id === id)?.name ?? id;
}

const cache = new WeakMap<TimelineItem, string>();

/** Which subcategory an item belongs to (cached). */
export function subOf(it: TimelineItem): string {
  let s = cache.get(it);
  if (s !== undefined) return s;
  // People are described by their summary ("American basketball player"); events by title first.
  const text = (it.kind === 'person' ? `${it.summary} ${it.title}` : `${it.title} ${it.summary}`).toLowerCase();
  let best = OTHER;
  let pos = Infinity;
  for (const sc of subcategoryList(it.category)) {
    const m = sc.re.exec(text);
    if (m && m.index < pos) {
      pos = m.index;
      best = sc.id;
    }
  }
  s = best;
  cache.set(it, s);
  return s;
}

/** Best category and subcategory for free text, e.g. a Wikidata event type ("battle", "film"). */
export function classifyText(text: string): { cat: Exclude<CategoryId, 'pinned'>; sub: string } | null {
  const t = text.toLowerCase();
  let best: { cat: Exclude<CategoryId, 'pinned'>; sub: string } | null = null;
  let pos = Infinity;
  for (const cat of Object.keys(SUBCATEGORIES) as Array<Exclude<CategoryId, 'pinned'>>) {
    for (const sc of SUBCATEGORIES[cat]) {
      const m = sc.re.exec(t);
      if (m && m.index < pos) {
        pos = m.index;
        best = { cat, sub: sc.id };
      }
    }
  }
  return best;
}
