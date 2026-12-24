export const wallLight = (base, plate, { x, y, width, height }, roomWidth, roomHeight) => ({
  backgroundImage: 'url(' + base + plate + '-light.png)',
  backgroundSize: (roomWidth / width * 100) + '% ' + (roomHeight / height * 100) + '%',
  backgroundPosition: (x / (roomWidth - width) * 100) + '% ' + (y / (roomHeight - height) * 100) + '%',
});

export const finish = (direction = 160, shade = .1, shadow = 1) => {
  // direction = angle CSS qui va de la lumière vers l'ombre (180° : la lumière tombe d'en haut ; 270° : elle vient de droite).
  const horizontal = Math.sin(direction * Math.PI / 180);
  const vertical = -Math.cos(direction * Math.PI / 180);
  return {
    // Côté d'où vient la lumière (reflet de la plaque) et sens des ombres portées (plaque, cadre sur la toile).
    '--hot-x': (50 - horizontal * 44).toFixed(1) + '%',
    '--cast-dx': horizontal.toFixed(3),
    '--cast-dy': vertical.toFixed(3),
    '--light-direction': direction + 'deg',
    '--print-shade': shade,
    '--frame-shadow': shadow,
    '--cast-x': (Math.abs(horizontal) < .15 ? 0 : horizontal * 1.3).toFixed(2),
    '--lit-left': horizontal >= 0 ? '.35' : '.10',
    '--lit-right': horizontal >= 0 ? '.10' : '.35',
  };
};
