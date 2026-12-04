// Page text in Spanish (Rioplatense) and English. Same API as the other Kosmik apps.
// The report itself stays in English.

const ES = {
  'html.appearance': 'Aspecto e idioma',
  'look.title': 'Aspecto', 'look.studio': 'Estudio', 'look.daylight': 'Claro', 'look.pixel': 'Pixel',
  'lang.group': 'Idioma',
  'nav.start': 'Volver al inicio', 'nav.report': 'Ver tu reporte',
  'steps.title': 'Primeros pasos',
  'steps.save': 'Guardá el marcador',
  'steps.saveHint': 'Arrastrá el botón a tu barra de marcadores (aparece con Ctrl+Shift+B). Una sola vez.',
  'steps.get': 'Bajá tus datos',
  'steps.getHint': 'Entrá a blablalink con tu cuenta y tocá el marcador ahí. Se descarga un archivo.',
  'steps.getGo': 'Abrir blablalink',
  'steps.open': 'Abrí el archivo',
  'steps.openHint': 'Soltalo en cualquier parte de esta página. El nombre empieza con nikke-raw.',
  'steps.dragMe': 'Acá no hace nada: arrastralo a tu barra de marcadores y tocalo en blablalink.',
  'drop.title': 'Soltá tu archivo acá',
  'drop.hint': 'o hacé clic para elegirlo. Se lee en tu computadora y no se sube a ningún lado.',
  'get.title': 'Qué incluye el reporte',
  'get.nikkes': 'Todas tus Nikkes', 'get.nikkesText': 'Nivel, limit break, habilidades, vínculo, HP, ATK, DEF y CP.',
  'get.gear': 'Equipo', 'get.gearText': 'Cada pieza con sus líneas de Overload y qué tan buenas salieron.',
  'get.skills': 'Mejoras de habilidades', 'get.skillsText': 'Cuánto cuesta cada una y, si cargás tus materiales, cuáles podés pagar.',
  'get.cubes': 'Cubos, muñecos y tesoros', 'get.cubesText': 'Quién los tiene y en qué nivel.',
  'get.account': 'Recursos y progreso', 'get.accountText': 'Gemas, créditos, campaña, torres y las SSR que te faltan.',
  'get.sample': 'Ver una cuenta de ejemplo',
  'raids.title': 'Raids',
  'raids.until': 'Hasta el {date}', 'raids.from': 'Empieza el {date}', 'raids.ended': 'Terminó el {date}',
  'raids.weak': 'Débil a {element}', 'raids.best': 'Tus Attackers más fuertes: {names}',
  'faq.title': 'Preguntas frecuentes',
  'faq.safe': '¿Qué hace el marcador?', 'faq.safeText': 'Lee lo mismo que tu perfil de blablalink, con la sesión que ya tenés abierta. No ve tu contraseña ni tus cookies, y no cambia nada en tu cuenta.',
  'faq.stuck': 'La exportación se traba', 'faq.stuckText': 'Cerrá las herramientas de desarrollador del navegador. blablalink se congela mientras están abiertas.',
  'faq.empty': 'No encuentra mi cuenta', 'faq.emptyText': 'Vinculá tu cuenta de NIKKE en blablalink y probá de nuevo.',
  'faq.missing': '¿Qué no incluye?', 'faq.missingText': 'Tu inventario, el equipo sin usar y los resultados de arena y raids: blablalink no los comparte. Los materiales los podés cargar a mano.',
  'sample.name': 'Cuenta de ejemplo',
  'account.none': 'Sin datos todavía',
  'load.progress': 'Descargando datos del juego… {done} de {total}',
  'load.start': 'Descargando datos del juego…',
  'load.unreadable': 'No se puede leer {name}. Elegí el archivo que empieza con nikke-raw.',
  'load.wrong': '{name} no es una exportación de tu cuenta. Elegí el archivo que empieza con nikke-raw.',
  'load.offline': 'No se pudieron descargar los datos del juego. Revisá tu conexión y volvé a abrir el archivo.',
  'load.partial': 'Faltaron {n} archivos con datos del juego, así que algunas estadísticas no están. Volvé a abrir el archivo para reintentar.',
  'roster.title': 'Tus Nikkes',
  'roster.count': '{n} Nikkes', 'roster.synchro': 'Synchro {n}', 'roster.campaign': 'Campaña {n}',
  'col.name': 'Nikke', 'col.element': 'Elemento', 'col.burst': 'Burst', 'col.level': 'Nivel', 'col.lb': 'Limit break',
  'col.skills': 'Habilidades', 'col.cp': 'CP',
  'report.title': 'Tu reporte',
  'report.copy': 'Copiar',
  'report.another': 'Abrir otro archivo',
  'report.hint': 'Pegalo en ChatGPT o Claude y preguntale, por ejemplo, en qué cinco Nikkes invertir ahora. El reporte está en inglés.',
  'report.save': 'Guardar una copia',
  'report.copied': 'Copiado',
  'report.copyFailed': 'No se pudo copiar. Guardá el reporte como archivo.',
  'save.md': 'Reporte', 'save.roster': 'Nikkes (Excel)', 'save.gear': 'Equipo (Excel)',
  'items.title': 'Tus materiales',
  'items.hint': 'Opcional. blablalink no ve tu inventario; con esto, el reporte dice qué mejoras de habilidades podés pagar. Queda guardado en este navegador.',
  'items.other': 'Otros objetos, uno por línea',
  'items.added': 'Materiales agregados',
  'cubes.title': 'Nivel de los cubos sin equipar',
  'el.Fire': 'Fuego', 'el.Water': 'Agua', 'el.Wind': 'Viento', 'el.Electronic': 'Eléctrico', 'el.Iron': 'Hierro',
  'foot.unofficial': 'Herramienta de fans no oficial, sin relación con SHIFT UP ni Level Infinite.',
  'foot.more': 'Más herramientas de Kosmik',
  'foot.source': 'Código fuente',
  'foot.kofi': 'Apoyar en Ko-fi',
};

const EN = {
  'html.appearance': 'Look and language',
  'look.title': 'Look', 'look.studio': 'Studio', 'look.daylight': 'Daylight', 'look.pixel': 'Pixel',
  'lang.group': 'Language',
  'nav.start': 'Back to start', 'nav.report': 'See your report',
  'steps.title': 'First steps',
  'steps.save': 'Save the bookmark',
  'steps.saveHint': 'Drag the button to your bookmarks bar (Ctrl+Shift+B shows it). Only once.',
  'steps.get': 'Get your data',
  'steps.getHint': 'Log in to blablalink and click the bookmark there. A file downloads.',
  'steps.getGo': 'Open blablalink',
  'steps.open': 'Open the file',
  'steps.openHint': 'Drop it anywhere on this page. Its name starts with nikke-raw.',
  'steps.dragMe': "It does nothing here: drag it to your bookmarks bar, then click it on blablalink.",
  'drop.title': 'Drop your file here',
  'drop.hint': "or click to choose it. It's read on your computer and never uploaded.",
  'get.title': "What's in the report",
  'get.nikkes': 'Every Nikke you own', 'get.nikkesText': 'Level, limit break, skills, bond, HP, ATK, DEF and CP.',
  'get.gear': 'Gear', 'get.gearText': 'Each piece with its Overload lines and how good the rolls are.',
  'get.skills': 'Skill upgrades', 'get.skillsText': 'What each one costs and, if you add your materials, which you can afford.',
  'get.cubes': 'Cubes, dolls and treasures', 'get.cubesText': 'Who has them and at what level.',
  'get.account': 'Resources and progress', 'get.accountText': "Gems, credits, campaign, towers and the SSRs you're missing.",
  'get.sample': 'See a sample account',
  'raids.title': 'Raids',
  'raids.until': 'Until {date}', 'raids.from': 'Starts {date}', 'raids.ended': 'Ended {date}',
  'raids.weak': 'Weak to {element}', 'raids.best': 'Your strongest Attackers: {names}',
  'faq.title': 'Common questions',
  'faq.safe': 'What does the bookmark do?', 'faq.safeText': "It reads what your blablalink profile shows, using the login you already have. It doesn't see your password or cookies, and changes nothing on your account.",
  'faq.stuck': 'The export gets stuck', 'faq.stuckText': "Close your browser's developer tools. blablalink freezes while they're open.",
  'faq.empty': "It can't find my account", 'faq.emptyText': 'Link your NIKKE account on blablalink and try again.',
  'faq.missing': "What's not included?", 'faq.missingText': "Your inventory, unused gear, and arena and raid results: blablalink doesn't share them. You can type in your materials.",
  'sample.name': 'Sample account',
  'account.none': 'No data yet',
  'load.progress': 'Downloading game data… {done} of {total}',
  'load.start': 'Downloading game data…',
  'load.unreadable': "{name} can't be read. Choose the file that starts with nikke-raw.",
  'load.wrong': "{name} isn't an export of your account. Choose the file that starts with nikke-raw.",
  'load.offline': "Couldn't download the game data. Check your connection and open the file again.",
  'load.partial': "{n} game data files didn't download, so some stats are missing. Open the file again to retry.",
  'roster.title': 'Your Nikkes',
  'roster.count': '{n} Nikkes', 'roster.synchro': 'Synchro {n}', 'roster.campaign': 'Campaign {n}',
  'col.name': 'Nikke', 'col.element': 'Element', 'col.burst': 'Burst', 'col.level': 'Level', 'col.lb': 'Limit break',
  'col.skills': 'Skills', 'col.cp': 'CP',
  'report.title': 'Your report',
  'report.copy': 'Copy',
  'report.another': 'Open another file',
  'report.hint': 'Paste it into ChatGPT or Claude and ask, for example, which five Nikkes to invest in next.',
  'report.save': 'Save a copy',
  'report.copied': 'Copied',
  'report.copyFailed': "Couldn't copy. Save the report as a file instead.",
  'save.md': 'Report', 'save.roster': 'Roster (Excel)', 'save.gear': 'Gear (Excel)',
  'items.title': 'Your materials',
  'items.hint': "Optional. blablalink can't see your inventory; with these, the report says which skill upgrades you can afford. Remembered in this browser.",
  'items.other': 'Other items, one per line',
  'items.added': 'Materials added',
  'cubes.title': 'Levels of unequipped cubes',
  'el.Fire': 'Fire', 'el.Water': 'Water', 'el.Wind': 'Wind', 'el.Electronic': 'Electric', 'el.Iron': 'Iron',
  'foot.unofficial': 'Unofficial fan tool, not affiliated with SHIFT UP or Level Infinite.',
  'foot.more': 'More Kosmik tools',
  'foot.source': 'Source code',
  'foot.kofi': 'Support on Ko-fi',
};

const DICTS = { es: ES, en: EN };
const LANG_KEY = 'ks-lang';
let lang = 'en';

/** Stored choice, else the browser's languages (Spanish if any of them is Spanish). */
export function initialLanguage() {
  try {
    const stored = localStorage.getItem(LANG_KEY);
    if (DICTS[stored]) return stored;
  } catch { /* storage blocked: follow the browser */ }
  return navigator.languages.some((l) => l.toLowerCase().startsWith('es')) ? 'es' : 'en';
}

export function setLanguage(next, remember = false) {
  lang = next;
  document.documentElement.lang = lang;
  if (!remember) return;
  try { localStorage.setItem(LANG_KEY, lang); } catch { /* not remembered */ }
}

export const getLanguage = () => lang;

export function t(key, params = {}) {
  return (DICTS[lang][key] ?? key).replace(/\{(\w+)\}/g, (all, k) => String(params[k] ?? all));
}
