import { ago, bce, ce, type Precision } from '../time';
import type { CategoryId, TimelineItem } from './types';

// SAMPLE DATA SET (v0.1)
// ----------------------
// Each item links out to Wikipedia + Britannica rather than copying their content.
// `dateSource` says which source the dates follow; `dateNote` explains disagreements.
// Dates follow the English Wikipedia article for the item (checked against Britannica where
// they differ) unless the note says otherwise.

type D = [number, Precision];
interface Opts {
  circa?: boolean;
  wikidata?: string;
  dateSource?: string;
  dateNote?: string;
  ongoing?: boolean;
}
const WP = 'Wikipedia';

function event(id: string, category: CategoryId, title: string, at: D, importance: TimelineItem['importance'], wikipedia: string, summary: string, o: Opts = {}): TimelineItem {
  return { id, category, title, kind: 'event', start: at[0], startPrecision: at[1], importance, wikipedia, summary, dateSource: o.dateSource ?? WP, ...o };
}
function period(id: string, category: CategoryId, title: string, from: D, to: D | 'ongoing', importance: TimelineItem['importance'], wikipedia: string, summary: string, o: Opts = {}): TimelineItem {
  const ongoing = to === 'ongoing';
  return {
    id, category, title, kind: 'period', start: from[0], startPrecision: from[1],
    end: ongoing ? undefined : to[0], endPrecision: ongoing ? undefined : to[1], ongoing,
    importance, wikipedia, summary, dateSource: o.dateSource ?? WP, ...o,
  };
}
function person(id: string, category: CategoryId, title: string, born: D, died: D | 'living', importance: TimelineItem['importance'], wikipedia: string, summary: string, o: Opts = {}): TimelineItem {
  const living = died === 'living';
  return {
    id, category, title, kind: 'person', start: born[0], startPrecision: born[1],
    end: living ? undefined : died[0], endPrecision: living ? undefined : died[1], ongoing: living,
    importance, wikipedia, summary, dateSource: o.dateSource ?? WP, ...o,
  };
}

const y = (n: number): D => [n, 'year'];
const yb = (n: number): D => [bce(n), 'year'];
const day = (yr: number, m: number, d: number): D => [ce(yr, m, d), 'day'];
const mya = (n: number): D => [ago(n * 1e6), 'mya'];
const ka = (n: number): D => [ago(n * 1e3), 'ka'];

export const ITEMS: TimelineItem[] = [
  // ---------------- Prehistory & human evolution ----------------
  event('hominin-split', 'evolution', 'Human and chimpanzee lineages split', mya(7), 1, 'Human_evolution',
    'The ancestors of humans and chimpanzees diverge; Sahelanthropus tchadensis (~7 million years ago) is one of the oldest known possible hominins.',
    { circa: true, dateNote: 'Genetic and fossil estimates range from about 5 to 13 million years ago; ~7 Mya follows the oldest widely accepted candidate fossils.' }),
  event('lomekwi', 'evolution', 'Oldest known stone tools (Lomekwi)', mya(3.3), 2, 'Lomekwi',
    'Stone tools found at Lomekwi 3, Kenya, older than the genus Homo.', { circa: true }),
  event('lucy', 'evolution', '"Lucy" (Australopithecus afarensis)', mya(3.2), 2, 'Lucy_(Australopithecus)',
    'A famous, 40% complete skeleton of an upright-walking human relative, found in Ethiopia in 1974.', { circa: true, wikidata: 'Q192232' }),
  period('homo-habilis', 'evolution', 'Homo habilis', mya(2.4), mya(1.4), 2, 'Homo_habilis',
    'An early member of the genus Homo, associated with Oldowan stone tools.', { circa: true }),
  period('homo-erectus', 'evolution', 'Homo erectus', mya(1.9), ka(110), 1, 'Homo_erectus',
    'The first human species to spread out of Africa across Asia; lived for nearly two million years.',
    { circa: true, dateNote: 'Last-appearance estimates vary; ~110,000 years ago is from the Ngandong (Java) dating published in 2019.' }),
  event('fire', 'evolution', 'Evidence of controlled fire', mya(1), 3, 'Control_of_fire_by_early_humans',
    'Burned bone and ash at Wonderwerk Cave, South Africa, are among the earliest evidence of fire use.',
    { circa: true, dateNote: 'Claims range from ~1.5 million to ~400,000 years ago for habitual use; ~1 Mya is the Wonderwerk Cave evidence.' }),
  period('neanderthals', 'evolution', 'Neanderthals', ka(400), ka(40), 1, 'Neanderthal',
    'Close human relatives in Europe and western Asia. Many people today carry a little Neanderthal DNA.', { circa: true }),
  event('homo-sapiens', 'evolution', 'Homo sapiens appears', ka(300), 1, 'Homo_sapiens',
    'The oldest fossils of our species, from Jebel Irhoud in Morocco, date to about 300,000 years ago.',
    { circa: true, wikidata: 'Q15978631', dateNote: 'Older textbooks give ~200,000 years (Omo Kibish, Ethiopia). The 2017 Jebel Irhoud dating pushed this back to ~300,000 years; Wikipedia and Britannica both now cite it.' }),
  period('out-of-africa', 'evolution', 'Modern humans spread out of Africa', ka(70), ka(50), 2, 'Recent_African_origin_of_modern_humans',
    'The main wave of migration that took Homo sapiens across Asia, to Australia and later Europe.', { circa: true }),
  event('lascaux', 'evolution', 'Lascaux cave paintings', ka(17), 3, 'Lascaux',
    'Hundreds of painted animals in a cave in southwestern France.', { circa: true }),
  event('gobekli', 'evolution', 'Göbekli Tepe built', [bce(9500), 'century'], 3, 'Göbekli_Tepe',
    'Monumental stone enclosures in Turkey, built by hunter-gatherers before farming took hold.', { circa: true }),
  event('agriculture', 'evolution', 'Farming begins (Neolithic Revolution)', [bce(10000), 'century'], 1, 'Neolithic_Revolution',
    'People in the Fertile Crescent begin domesticating plants and animals, leading to settled villages.', { circa: true }),

  // ---------------- Empires & states ----------------
  period('egypt', 'empires', 'Ancient Egypt (dynastic era)', [bce(3100), 'century'], yb(30), 1, 'Ancient_Egypt',
    'From the unification of Upper and Lower Egypt to the Roman conquest after Cleopatra\'s death.', { circa: true }),
  period('indus', 'empires', 'Indus Valley Civilisation (mature)', [bce(2600), 'century'], [bce(1900), 'century'], 2, 'Indus_Valley_Civilisation',
    'Planned cities such as Harappa and Mohenjo-daro in today\'s Pakistan and northwest India.', { circa: true }),
  period('akkad', 'empires', 'Akkadian Empire', yb(2334), yb(2154), 3, 'Akkadian_Empire',
    'Often called the first empire, founded by Sargon of Akkad in Mesopotamia.', { circa: true, dateNote: 'Middle chronology dates; other chronologies shift these by decades.' }),
  period('shang', 'empires', 'Shang dynasty', [bce(1600), 'century'], yb(1046), 2, 'Shang_dynasty',
    'The earliest Chinese dynasty confirmed by written records (oracle bones).', { circa: true }),
  period('achaemenid', 'empires', 'Achaemenid Persian Empire', yb(550), yb(330), 2, 'Achaemenid_Empire',
    'Founded by Cyrus the Great; at its height the largest empire the world had yet seen.'),
  period('roman-republic', 'empires', 'Roman Republic', yb(509), yb(27), 2, 'Roman_Republic',
    'Rome governed by elected magistrates and the Senate, before the emperors.'),
  period('maurya', 'empires', 'Maurya Empire', yb(322), yb(185), 3, 'Maurya_Empire',
    'Unified most of the Indian subcontinent; Ashoka was its best-known ruler.', { circa: true }),
  period('han', 'empires', 'Han dynasty', yb(202), y(220), 2, 'Han_dynasty',
    'A golden age of Chinese history; the Silk Road trade routes opened in this period.'),
  period('roman-empire', 'empires', 'Roman Empire (to fall of the West)', yb(27), y(476), 1, 'Roman_Empire',
    'From Augustus to the deposition of the last Western emperor, Romulus Augustulus.',
    { dateNote: 'The eastern half continued as the Byzantine Empire until 1453; some historians therefore end the Roman Empire in 1453.' }),
  period('byzantine', 'empires', 'Byzantine (Eastern Roman) Empire', y(330), day(1453, 5, 29), 2, 'Byzantine_Empire',
    'The eastern Roman Empire, ruled from Constantinople until the city fell to the Ottomans.',
    { dateNote: 'Start dates of 330 (founding of Constantinople) and 395 (permanent East–West split) are both used; we follow Wikipedia\'s 330.' }),
  period('abbasid', 'empires', 'Abbasid Caliphate', y(750), y(1258), 2, 'Abbasid_Caliphate',
    'Ruled from Baghdad, a centre of the Islamic Golden Age, until the Mongol sack of the city.'),
  period('hre', 'empires', 'Holy Roman Empire', y(800), day(1806, 8, 6), 2, 'Holy_Roman_Empire',
    'A union of territories in central Europe, from Charlemagne\'s coronation until Francis II dissolved it.',
    { dateNote: 'Some historians date it from Otto I\'s coronation in 962 instead of Charlemagne in 800.' }),
  period('mongol', 'empires', 'Mongol Empire', y(1206), y(1368), 1, 'Mongol_Empire',
    'The largest contiguous land empire in history, founded by Genghis Khan.'),
  period('ottoman', 'empires', 'Ottoman Empire', y(1299), y(1922), 1, 'Ottoman_Empire',
    'Grew from a small Anatolian state into an empire spanning three continents.', { circa: true }),
  period('aztec', 'empires', 'Aztec Empire', y(1428), y(1521), 2, 'Aztec_Empire',
    'The Triple Alliance of Tenochtitlan, Texcoco and Tlacopan in central Mexico.'),
  period('inca', 'empires', 'Inca Empire', y(1438), y(1533), 2, 'Inca_Empire',
    'The largest empire of pre-Columbian America, centred on Cusco in the Andes.'),
  period('mughal', 'empires', 'Mughal Empire', y(1526), y(1857), 2, 'Mughal_Empire',
    'Ruled much of South Asia; builders of the Taj Mahal.'),
  period('qing', 'empires', 'Qing dynasty', y(1644), y(1912), 2, 'Qing_dynasty', 'The last imperial dynasty of China.'),
  period('usa', 'empires', 'United States', day(1776, 7, 4), 'ongoing', 1, 'United_States',
    'Declared independence from Great Britain on 4 July 1776.'),
  period('ussr', 'empires', 'Soviet Union', day(1922, 12, 30), day(1991, 12, 26), 1, 'Soviet_Union',
    'A communist state spanning Eurasia, from its founding treaty to its dissolution.'),

  // ---------------- Political leaders (lifespans) ----------------
  person('hammurabi', 'leaders', 'Hammurabi', yb(1810), yb(1750), 3, 'Hammurabi',
    'King of Babylon, known for one of the oldest written law codes.', { circa: true }),
  person('alexander', 'leaders', 'Alexander the Great', yb(356), yb(323), 1, 'Alexander_the_Great',
    'Macedonian king whose conquests stretched from Greece to India.', { wikidata: 'Q8409' }),
  person('qin-shi-huang', 'leaders', 'Qin Shi Huang', yb(259), yb(210), 2, 'Qin_Shi_Huang',
    'First emperor of a unified China.'),
  person('ashoka', 'leaders', 'Ashoka', yb(304), yb(232), 3, 'Ashoka', 'Maurya emperor who promoted Buddhism after the Kalinga war.', { circa: true }),
  person('caesar', 'leaders', 'Julius Caesar', yb(100), yb(44), 1, 'Julius_Caesar',
    'Roman general and dictator, assassinated on the Ides of March, 44 BCE.', { wikidata: 'Q1048' }),
  person('augustus', 'leaders', 'Augustus', yb(63), y(14), 2, 'Augustus', 'First Roman emperor.'),
  person('charlemagne', 'leaders', 'Charlemagne', y(748), y(814), 2, 'Charlemagne',
    'King of the Franks, crowned emperor in 800.', { circa: true, dateNote: 'Birth year is uncertain: 742, 747 and 748 are all proposed; Wikipedia now gives 2 April 747/748.' }),
  person('genghis', 'leaders', 'Genghis Khan', y(1162), y(1227), 1, 'Genghis_Khan', 'Founder of the Mongol Empire.',
    { circa: true, dateNote: 'Birth year estimates range from 1155 to 1167; 1162 is the most common.' }),
  person('elizabeth-i', 'leaders', 'Elizabeth I', day(1533, 9, 7), day(1603, 3, 24), 3, 'Elizabeth_I',
    'Queen of England and Ireland; her reign is called the Elizabethan era.',
    { dateNote: 'Dates are in the Julian calendar used in England at the time, as Wikipedia gives them.' }),
  person('washington', 'leaders', 'George Washington', day(1732, 2, 22), day(1799, 12, 14), 2, 'George_Washington',
    'First President of the United States.', { wikidata: 'Q23' }),
  person('napoleon', 'leaders', 'Napoleon Bonaparte', day(1769, 8, 15), day(1821, 5, 5), 1, 'Napoleon',
    'French military leader and emperor who conquered much of Europe.', { wikidata: 'Q517' }),
  person('lincoln', 'leaders', 'Abraham Lincoln', day(1809, 2, 12), day(1865, 4, 15), 2, 'Abraham_Lincoln',
    '16th US President, who led the Union through the Civil War and ended slavery.', { wikidata: 'Q91' }),
  person('victoria', 'leaders', 'Queen Victoria', day(1819, 5, 24), day(1901, 1, 22), 3, 'Queen_Victoria',
    'Queen of the United Kingdom for 63 years.'),
  person('gandhi', 'leaders', 'Mahatma Gandhi', day(1869, 10, 2), day(1948, 1, 30), 2, 'Mahatma_Gandhi',
    'Led India\'s non-violent independence movement.', { wikidata: 'Q1001' }),
  person('churchill', 'leaders', 'Winston Churchill', day(1874, 11, 30), day(1965, 1, 24), 2, 'Winston_Churchill',
    'British Prime Minister during the Second World War.'),
  person('mandela', 'leaders', 'Nelson Mandela', day(1918, 7, 18), day(2013, 12, 5), 2, 'Nelson_Mandela',
    'Anti-apartheid leader and South Africa\'s first Black president.', { wikidata: 'Q8023' }),

  // ---------------- Religion & philosophy ----------------
  person('buddha', 'religion', 'Siddhartha Gautama (the Buddha)', [bce(563), 'century'], [bce(483), 'century'], 2, 'The_Buddha',
    'Founder of Buddhism.', { circa: true, dateNote: 'Traditional dates are c. 563–483 BCE; many scholars now favour c. 480–400 BCE. We show the traditional dates.' }),
  person('confucius', 'religion', 'Confucius', yb(551), yb(479), 2, 'Confucius', 'Chinese philosopher whose teachings shaped East Asian culture.'),
  person('socrates', 'religion', 'Socrates', yb(470), yb(399), 3, 'Socrates', 'Athenian philosopher, a founder of Western philosophy.', { circa: true }),
  person('plato', 'religion', 'Plato', yb(428), yb(348), 3, 'Plato', 'Student of Socrates and founder of the Academy in Athens.', { circa: true }),
  person('aristotle', 'religion', 'Aristotle', yb(384), yb(322), 2, 'Aristotle', 'Philosopher and scientist; tutor of Alexander the Great.'),
  event('birth-of-jesus', 'religion', 'Birth of Jesus', yb(4), 1, 'Nativity_of_Jesus',
    'The event the Anno Domini (AD/CE) calendar era was designed to count from.',
    { circa: true, dateNote: 'Most scholars place Jesus\'s birth between 6 and 4 BCE, before Herod the Great\'s death. The AD era was calculated by Dionysius Exiguus in 525 CE and is a few years off. Both Wikipedia and Britannica give c. 6–4 BCE.' }),
  person('jesus', 'religion', 'Jesus of Nazareth', yb(4), y(30), 2, 'Jesus',
    'Central figure of Christianity.', { circa: true, wikidata: 'Q302', dateNote: 'Born c. 6–4 BCE; crucifixion usually dated 30 or 33 CE.' }),
  person('muhammad', 'religion', 'Muhammad', y(570), day(632, 6, 8), 1, 'Muhammad', 'Founder of Islam.', { circa: true, wikidata: 'Q9458' }),
  person('luther', 'religion', 'Martin Luther', day(1483, 11, 10), day(1546, 2, 18), 3, 'Martin_Luther', 'German priest whose writings started the Protestant Reformation.'),
  event('reformation', 'religion', 'Protestant Reformation begins', day(1517, 10, 31), 2, 'Reformation',
    'Martin Luther publishes his Ninety-five Theses, traditionally said to be nailed to a church door in Wittenberg.'),

  // ---------------- Science & technology ----------------
  event('wheel', 'science', 'The wheel', [bce(3500), 'century'], 3, 'Wheel', 'Wheels appear in Mesopotamia, the northern Caucasus and Central Europe.', { circa: true }),
  event('writing', 'science', 'Writing invented (cuneiform)', [bce(3200), 'century'], 1, 'History_of_writing',
    'Sumerians in Mesopotamia develop cuneiform; Egyptian hieroglyphs appear around the same time.', { circa: true }),
  event('printing-press', 'science', 'Gutenberg\'s printing press', y(1440), 1, 'Printing_press',
    'Movable-type printing spreads across Europe, making books cheap and plentiful.', { circa: true }),
  event('copernicus', 'science', 'Copernicus: Sun at the centre', y(1543), 3, 'De_revolutionibus_orbium_coelestium',
    'Copernicus publishes his heliocentric model of the solar system.'),
  person('newton', 'science', 'Isaac Newton', day(1643, 1, 4), day(1727, 3, 31), 2, 'Isaac_Newton',
    'Laws of motion, universal gravitation and calculus.',
    { wikidata: 'Q935', dateNote: 'England still used the Julian calendar: Newton was born on 25 December 1642 (Julian) = 4 January 1643 (Gregorian). We show Gregorian dates.' }),
  event('principia', 'science', 'Newton\'s Principia published', day(1687, 7, 5), 3, 'Philosophiæ_Naturalis_Principia_Mathematica',
    'Sets out the laws of motion and gravitation.'),
  period('industrial-revolution', 'science', 'Industrial Revolution', y(1760), y(1840), 1, 'Industrial_Revolution',
    'Machines, factories and steam power transform manufacturing, beginning in Britain.', { circa: true }),
  person('darwin', 'science', 'Charles Darwin', day(1809, 2, 12), day(1882, 4, 19), 2, 'Charles_Darwin',
    'Naturalist who explained evolution by natural selection. Born the same day as Abraham Lincoln.', { wikidata: 'Q1035' }),
  event('origin-of-species', 'science', 'On the Origin of Species', day(1859, 11, 24), 3, 'On_the_Origin_of_Species',
    'Darwin publishes his theory of evolution by natural selection.'),
  person('curie', 'science', 'Marie Curie', day(1867, 11, 7), day(1934, 7, 4), 3, 'Marie_Curie',
    'Pioneer of radioactivity research and the first person to win two Nobel Prizes.', { wikidata: 'Q7186' }),
  person('einstein', 'science', 'Albert Einstein', day(1879, 3, 14), day(1955, 4, 18), 2, 'Albert_Einstein',
    'Developed the theory of relativity.', { wikidata: 'Q937' }),
  event('wright', 'science', 'First powered flight', day(1903, 12, 17), 2, 'Wright_Flyer',
    'The Wright brothers fly at Kitty Hawk, North Carolina.'),
  event('penicillin', 'science', 'Penicillin discovered', day(1928, 9, 28), 3, 'Penicillin',
    'Alexander Fleming notices mould killing bacteria, leading to the first antibiotic.',
    { dateNote: 'Fleming\'s discovery is usually dated 28 September 1928; the exact day comes from his later recollection.' }),
  event('www', 'science', 'World Wide Web proposed', day(1989, 3, 12), 2, 'World_Wide_Web',
    'Tim Berners-Lee submits his proposal for the Web at CERN.'),

  // ---------------- Exploration & space ----------------
  event('nz', 'exploration', 'Polynesians settle New Zealand', y(1280), 4, 'History_of_New_Zealand',
    'The last major land mass to be settled by humans.', { circa: true, dateNote: 'Estimates range from about 1250 to 1300.' }),
  event('columbus', 'exploration', 'Columbus reaches the Americas', day(1492, 10, 12), 1, 'Voyages_of_Christopher_Columbus',
    'Landfall in the Bahamas begins lasting contact between Europe and the Americas.'),
  period('magellan', 'exploration', 'First circumnavigation (Magellan–Elcano)', day(1519, 9, 20), day(1522, 9, 6), 2, 'Magellan_expedition',
    'The first voyage around the world; Magellan died on the way and Elcano completed it.'),
  event('sputnik', 'exploration', 'Sputnik 1', day(1957, 10, 4), 3, 'Sputnik_1', 'The first artificial satellite, launched by the Soviet Union.'),
  event('moon', 'exploration', 'First Moon landing (Apollo 11)', day(1969, 7, 20), 1, 'Apollo_11',
    'Neil Armstrong and Buzz Aldrin walk on the Moon.', { wikidata: 'Q43653' }),

  // ---------------- Wars & conflicts ----------------
  period('punic', 'wars', 'Punic Wars', yb(264), yb(146), 3, 'Punic_Wars', 'Three wars between Rome and Carthage, ending with Carthage destroyed.'),
  period('peloponnesian', 'wars', 'Peloponnesian War', yb(431), yb(404), 3, 'Peloponnesian_War', 'Athens against Sparta and their allies.'),
  period('crusades', 'wars', 'The Crusades', y(1096), y(1291), 2, 'Crusades', 'Religious wars over the Holy Land.'),
  period('hundred-years', 'wars', 'Hundred Years\' War', y(1337), y(1453), 3, 'Hundred_Years\'_War', 'England and France fight over the French throne.'),
  event('fall-constantinople', 'wars', 'Fall of Constantinople', day(1453, 5, 29), 2, 'Fall_of_Constantinople', 'The Ottomans capture the Byzantine capital.'),
  period('thirty-years', 'wars', 'Thirty Years\' War', y(1618), y(1648), 3, 'Thirty_Years\'_War', 'One of Europe\'s most destructive wars, ended by the Peace of Westphalia.'),
  period('american-revolution', 'wars', 'American Revolutionary War', day(1775, 4, 19), day(1783, 9, 3), 2, 'American_Revolutionary_War', 'The Thirteen Colonies win independence from Britain.'),
  period('french-revolution', 'wars', 'French Revolution', day(1789, 5, 5), day(1799, 11, 9), 1, 'French_Revolution',
    'Overthrow of the monarchy and the rise of republican ideas in France.',
    { dateNote: 'Usually dated from the Estates General (5 May 1789) to Napoleon\'s coup of 18 Brumaire (9 November 1799).' }),
  event('bastille', 'wars', 'Storming of the Bastille', day(1789, 7, 14), 3, 'Storming_of_the_Bastille', 'Parisians seize the Bastille fortress; now France\'s national day.'),
  period('us-civil-war', 'wars', 'American Civil War', day(1861, 4, 12), day(1865, 5, 26), 2, 'American_Civil_War', 'The Union against the Confederacy; ended slavery in the US.',
    { dateNote: 'Often said to end with Lee\'s surrender on 9 April 1865; Wikipedia uses 26 May 1865, the last major surrender.' }),
  period('ww1', 'wars', 'World War I', day(1914, 7, 28), day(1918, 11, 11), 1, 'World_War_I', 'A global war centred on Europe; about 20 million deaths.',
    { dateNote: 'Ends with the Armistice of 11 November 1918; the Treaty of Versailles was signed in 1919.' }),
  period('ww2', 'wars', 'World War II', day(1939, 9, 1), day(1945, 9, 2), 1, 'World_War_II', 'The deadliest conflict in history.'),
  period('cold-war', 'wars', 'Cold War', y(1947), day(1991, 12, 26), 2, 'Cold_War', 'Geopolitical rivalry between the US and the Soviet Union.'),

  // ---------------- Arts & culture ----------------
  event('gilgamesh', 'arts', 'Epic of Gilgamesh', [bce(2100), 'century'], 3, 'Epic_of_Gilgamesh', 'One of the earliest surviving great works of literature.', { circa: true }),
  event('iliad', 'arts', 'Homer\'s Iliad', [bce(750), 'century'], 3, 'Iliad', 'Ancient Greek epic poem about the Trojan War.', { circa: true, dateNote: 'Usually dated to the 8th century BCE; some scholars prefer the 7th.' }),
  period('renaissance', 'arts', 'The Renaissance', y(1400), y(1600), 1, 'Renaissance', 'A rebirth of art, learning and science that began in Italy.', { circa: true }),
  person('leonardo', 'arts', 'Leonardo da Vinci', day(1452, 4, 15), day(1519, 5, 2), 2, 'Leonardo_da_Vinci', 'Painter of the Mona Lisa, inventor and scientist.', { wikidata: 'Q762', dateNote: 'Julian calendar dates, as given by Wikipedia.' }),
  person('shakespeare', 'arts', 'William Shakespeare', day(1564, 4, 26), day(1616, 4, 23), 2, 'William_Shakespeare', 'English playwright and poet.',
    { wikidata: 'Q692', dateNote: 'His exact birth date is unknown; 26 April 1564 is his baptism date. Julian calendar dates.' }),
  person('mozart', 'arts', 'Wolfgang Amadeus Mozart', day(1756, 1, 27), day(1791, 12, 5), 3, 'Wolfgang_Amadeus_Mozart', 'Prolific composer of the Classical era.'),
  person('beethoven', 'arts', 'Ludwig van Beethoven', day(1770, 12, 17), day(1827, 3, 26), 3, 'Ludwig_van_Beethoven', 'Composer bridging the Classical and Romantic eras.',
    { dateNote: 'His birth date is unknown; 17 December 1770 is his baptism date.' }),

  // ---------------- Sports ----------------
  period('ancient-olympics', 'sports', 'Ancient Olympic Games', yb(776), y(393), 2, 'Ancient_Olympic_Games',
    'Athletic festival held every four years at Olympia, Greece.', { dateNote: '776 BCE is the traditional first date; the end in 393/394 CE (Theodosius I) is debated.' }),
  event('wimbledon', 'sports', 'First Wimbledon Championships', day(1877, 7, 9), 4, '1877_Wimbledon_Championship', 'The oldest tennis tournament in the world begins.'),
  event('olympics-1896', 'sports', 'First modern Olympic Games', day(1896, 4, 6), 2, '1896_Summer_Olympics', 'Held in Athens, Greece.'),
  event('world-cup-1930', 'sports', 'First FIFA World Cup', day(1930, 7, 13), 3, '1930_FIFA_World_Cup', 'Held in Uruguay; the hosts won.'),
  event('owens-1936', 'sports', 'Jesse Owens wins four Olympic golds', day(1936, 8, 3), 4, 'Jesse_Owens', 'At the Berlin Olympics; this marks his first gold (100 m).'),
  person('pele', 'sports', 'Pelé', day(1940, 10, 23), day(2022, 12, 29), 4, 'Pelé', 'Brazilian footballer, three-time World Cup winner.'),
  person('ali', 'sports', 'Muhammad Ali', day(1942, 1, 17), day(2016, 6, 3), 4, 'Muhammad_Ali', 'Three-time world heavyweight boxing champion.'),

  // ---------------- Disasters & pandemics ----------------
  event('vesuvius', 'disasters', 'Eruption of Vesuvius buries Pompeii', y(79), 3, 'Eruption_of_Mount_Vesuvius_in_79_AD',
    'The Roman towns of Pompeii and Herculaneum are buried in ash.',
    { dateNote: 'The traditional date is 24 August 79 CE (from Pliny the Younger). An inscription found in 2018 suggests October; Wikipedia gives the year only, so we do too.' }),
  period('black-death', 'disasters', 'Black Death', y(1346), y(1353), 1, 'Black_Death', 'Bubonic plague kills perhaps a third to half of Europe\'s population.'),
  period('spanish-flu', 'disasters', '1918 flu pandemic', y(1918), y(1920), 2, 'Spanish_flu', 'An influenza pandemic that killed tens of millions worldwide.'),
  event('tsunami-2004', 'disasters', 'Indian Ocean earthquake and tsunami', day(2004, 12, 26), 4, '2004_Indian_Ocean_earthquake_and_tsunami', 'One of the deadliest natural disasters recorded.'),
  period('covid', 'disasters', 'COVID-19 pandemic', day(2020, 3, 11), day(2023, 5, 5), 2, 'COVID-19_pandemic', 'A global coronavirus pandemic.',
    { dateNote: 'Shown from the WHO pandemic declaration (11 March 2020) to the end of the WHO global health emergency (5 May 2023). The virus was first identified in December 2019.' }),
];
