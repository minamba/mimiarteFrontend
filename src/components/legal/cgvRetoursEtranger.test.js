// CGV art. 7, paragraphe « Retours depuis l'étranger » (contrôle d'Omar du 23/12/2026 16:45) : réimpression ou
// remboursement sans aucun frais pour le client quel que soit le pays (L217-11), étiquette fournie si nous demandons
// le retour ; plus aucune phrase « retour seulement avec notre accord / frais des retours que nous demandons ».
const fs = require('fs');
const path = require('path');

const read = (suffix) => fs.readFileSync(path.join(__dirname, `legalDocuments${suffix}.js`), 'utf8');

const LANGS = {
  fr: { suffix: '', start: 'Retours depuis l’étranger', must: ['sans aucun frais pour le client', 'L217-11', 'nous fournissons l’étiquette'],
    old: ['accord préalable', 'que nous demandons sont à notre charge'] },
  en: { suffix: '.en', start: 'Returns from abroad', must: ['at no cost whatsoever to the customer', 'L217-11', 'we provide the label'],
    old: ['prior agreement', 'are borne by us'] },
  de: { suffix: '.de', start: 'Rücksendungen aus dem Ausland', must: ['ohne jegliche Kosten für den Kunden', 'L217-11', 'Versandetikett'],
    old: ['vorherigen Zustimmung', 'tragen wir'] },
  es: { suffix: '.es', start: 'Devoluciones desde el extranjero', must: ['sin ningún gasto para el cliente', 'L217-11', 'facilitamos la etiqueta'],
    old: ['acuerdo previo', 'corren de nuestra cuenta'] },
  it: { suffix: '.it', start: 'Resi dall’estero', must: ['senza alcuna spesa per il cliente', 'L217-11', 'forniamo l’etichetta'],
    old: ['accordo preventivo', 'sono a nostro carico'] },
  ar: { suffix: '.ar', start: 'المرتجعات من الخارج', must: ['دون أي تكاليف على العميل', 'L217-11', 'ملصق الشحن'],
    old: ['بموافقتنا المسبقة', 'ونتحمّل تكاليف الإرجاع'] },
  zh: { suffix: '.zh', start: '海外退货', must: ['不向客户收取任何费用', 'L217-11', '运单标签'],
    old: ['事先征得我们同意', '其费用由我们承担'] },
};

// Le paragraphe = du titre « Retours… » jusqu'à la fin de la balise <p>.
const paragraph = (text, start) => {
  const i = text.indexOf(start);
  if (i < 0) return null;
  return text.slice(i, text.indexOf('</p>', i));
};

describe('CGV : retours depuis l’étranger (7 langues)', () => {
  test.each(Object.entries(LANGS))('%s', (lang, l) => {
    const text = read(l.suffix);
    const p = paragraph(text, l.start);
    expect([lang, p !== null]).toEqual([lang, true]);
    l.must.forEach((m) => expect([lang, m, p.includes(m)]).toEqual([lang, m, true]));
    l.old.forEach((o) => expect([lang, o, text.includes(o)]).toEqual([lang, o, false]));
    // rien dans ce paragraphe ne vise la rétractation
    expect([lang, /rétractation|withdrawal|Widerruf|desistimiento|recesso|العدول|撤回/.test(p)]).toEqual([lang, false]);
  });
});
