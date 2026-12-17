import { sampleEmailWithSignature } from './SignaturesPanel';

test('l’aperçu place la signature au bas d’un exemple d’e-mail de 600 px', () => {
  const html = sampleEmailWithSignature('<table><tr><td>Minamba Camara</td></tr></table>');
  expect(html).toContain('max-width:600px');
  expect(html).toContain('Bonjour Camille,');
  expect(html.indexOf('Minamba Camara')).toBeGreaterThan(html.indexOf('Je reste à votre disposition'));
});
