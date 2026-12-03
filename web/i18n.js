// Page text in Spanish (Rioplatense) and English. Same API as the other Kosmik apps.
// The report itself stays in English.

const ES = {
  'html.appearance': 'Aspecto e idioma',
  'look.title': 'Aspecto', 'look.studio': 'Estudio', 'look.daylight': 'Claro', 'look.pixel': 'Pixel',
  'lang.group': 'Idioma',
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
  'report.copy': 'Copiar para la IA',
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
  'el.Fire': 'Fuego', 'el.Water': 'Agua', 'el.Wind': 'Viento', 'el.Electric': 'Eléctrico', 'el.Iron': 'Hierro',
  'foot.unofficial': 'Herramienta de fans no oficial, sin relación con SHIFT UP ni Level Infinite.',
  'foot.more': 'Más herramientas de Kosmik',
  'foot.source': 'Código fuente',
  'foot.kofi': 'Apoyar en Ko-fi',
};

const EN = {
  'html.appearance': 'Look and language',
  'look.title': 'Look', 'look.studio': 'Studio', 'look.daylight': 'Daylight', 'look.pixel': 'Pixel',
  'lang.group': 'Language',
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
  'report.copy': 'Copy for AI',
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
  'el.Fire': 'Fire', 'el.Water': 'Water', 'el.Wind': 'Wind', 'el.Electric': 'Electric', 'el.Iron': 'Iron',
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
