import fs from 'fs';
import path from 'path';
import { LEGAL_INFO } from '../../lib/content/legal/legalInfo';

test('identité légale complète (seul le téléphone de l\'éditeur n\'est pas fourni)', () => {
  const { host, mediator } = LEGAL_INFO;
  [LEGAL_INFO.ownerName, LEGAL_INFO.tradeName, LEGAL_INFO.siteName, LEGAL_INFO.siret, LEGAL_INFO.rcsOrRne,
    LEGAL_INFO.address, LEGAL_INFO.publicationDirector, host.name, host.address, mediator.name, mediator.address,
    mediator.website].forEach((value) => expect(value).toBeTruthy());
  expect(LEGAL_INFO.siret).toBe('924 291 800 00010');
  expect(host.phone).toBe('09 70 80 89 11');
  const info = fs.readFileSync(path.join(__dirname, '../../lib/content/legal/legalInfo.js'), 'utf8');
  expect(info).toContain('2026-12-25');
});

test.each(['', '.en', '.de', '.es', '.it', '.ar', '.zh'])('legalDocuments%s.js : nom commercial, RNE, téléphone', (lang) => {
  const source = fs.readFileSync(path.join(__dirname, `legalDocuments${lang}.js`), 'utf8');
  expect(source.match(/\.tradeName\}/g)).toHaveLength(2);
  expect(source).toContain('924 291 800');
  expect(source).toContain('20/11/2023');
  expect(source).toMatch(/\.host\.phone && \(/);
});
