// Transformation Jest (tests seulement) : three.js 0.187 est publié en ES modules seulement, avec des blocs
// « static { } » que le preset de CRA ne lit pas. Ses fichiers passent par @babel/preset-env (node courant) ;
// tout le reste garde EXACTEMENT la transformation de CRA (react-scripts/config/jest/babelTransform).
const babelJest = require('babel-jest').default || require('babel-jest');
const cra = require('react-scripts/config/jest/babelTransform');

const esm = babelJest.createTransformer({
  babelrc: false,
  configFile: false,
  presets: [[require.resolve('@babel/preset-env'), { targets: { node: 'current' } }]],
  plugins: [require.resolve('@babel/plugin-transform-class-static-block')],
});

const isThree = (file) => /[\\/]node_modules[\\/]three[\\/]/.test(file);

module.exports = {
  process: (src, file, ...rest) => (isThree(file) ? esm : cra).process(src, file, ...rest),
  getCacheKey: (src, file, ...rest) => `${isThree(file) ? 'esm' : 'cra'}:${(isThree(file) ? esm : cra).getCacheKey(src, file, ...rest)}`,
};
