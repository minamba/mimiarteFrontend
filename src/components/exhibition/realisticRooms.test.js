import fs from 'fs';
import path from 'path';
import { createHash } from 'crypto';
import files from './realisticRooms.json';
import { withRealisticRoom } from './realisticRooms';

const original = { sceneKind: 'Glb', sceneUrl: '/origine.glb', exposureEv: 0, scene: { kind: 'glb', url: '/origine.glb', budget: { a: 1 } }, cameras: ['x'] };

describe('salles réalistes', () => {
  test('une exposition sans version réaliste garde sa salle', () => {
    expect(withRealisticRoom('EXPO-INCONNUE', original)).toBe(original);
  });

  test.each(Object.keys(files))('%s : fichiers livrés, empreinte et poids exacts', (code) => {
    const config = withRealisticRoom(code, original);
    expect(config.sceneUrl).toMatch(/realiste\.glb$/);
    expect(config.cameras).toBe(original.cameras);
    expect(config.scene.realistic.probe).toHaveLength(3);
    const glb = fs.readFileSync(path.join(process.cwd(), 'public', config.sceneUrl));
    expect(glb.length).toBe(config.scene.bytes);
    expect(glb.length).toBeLessThan(config.scene.maxBytes);
    expect(createHash('sha256').update(glb).digest('hex')).toBe(config.scene.sha256);
    const { parkUrl } = config.scene.realistic;
    expect(!parkUrl || fs.existsSync(path.join(process.cwd(), 'public', parkUrl))).toBe(true);
  });
});
