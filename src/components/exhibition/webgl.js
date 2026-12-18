// Le navigateur sait-il dessiner en WebGL ? (évalué une fois ; module à part pour pouvoir le simuler en test)
export const supportsWebGL = (() => {
  try {
    const c = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
})();
