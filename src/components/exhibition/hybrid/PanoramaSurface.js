import { useLayoutEffect, useRef } from 'react';

// The texture uses +Z for the front wall, +Y for the ceiling and +X for the right wall.
const vertexSource = `
attribute vec2 point;
uniform vec2 extent;
uniform vec2 angle;
varying highp vec3 direction;
void main() {
  vec2 ray = point * extent;
  vec2 c = cos(angle), s = sin(angle);
  float forward = c.y - ray.y * s.y;
  direction = vec3(c.x * ray.x + s.x * forward,
                        c.y * ray.y + s.y,
                        c.x * forward - s.x * ray.x);
  gl_Position = vec4(point, 0., 1.);
}`;
const fragmentSource = `
precision highp float;
varying highp vec3 direction;
uniform samplerCube room;
void main() {
  gl_FragColor = textureCube(room, direction);
}`;

export default function PanoramaSurface({ images, size, perspective, controller, angles }) {
  const canvas = useRef(null);
  const viewport = useRef(null);

  useLayoutEffect(() => {
    const element = canvas.current;
    const gl = element.getContext('webgl', {
      alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance',
    });
    if (!gl) return;
    let dispose;
    function initialize() {
      const program = gl.createProgram();
      const shaders = [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]].map(([type, source]) => {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
        return shader;
      });
      gl.linkProgram(program);
      shaders.forEach(shader => gl.deleteShader(shader));
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        gl.deleteProgram(program);
        return;
      }
      gl.useProgram(program);
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const point = gl.getAttribLocation(program, 'point');
      gl.enableVertexAttribArray(point);
      gl.vertexAttribPointer(point, 2, gl.FLOAT, false, 0, 0);
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_CUBE_MAP, texture);
      ['right', 'left', 'up', 'down', 'front', 'back'].forEach((face, i) => {
        gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, images[face]);
      });
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const extent = gl.getUniformLocation(program, 'extent');
      const angle = gl.getUniformLocation(program, 'angle');
      dispose = () => {
        gl.deleteTexture(texture);
        gl.deleteBuffer(buffer);
        gl.deleteProgram(program);
      };
      if (gl.getError() !== gl.NO_ERROR) return;
      let movingWidth = 1600;
      let previousDraw = 0;
      let lateFrames = 0;
      controller.current = (dragging = false) => {
        if (!viewport.current) return;
        const { width, height, focal } = viewport.current;
        const now = performance.now();
        const interval = now - previousDraw;
        previousDraw = dragging ? now : 0;
        lateFrames = dragging && interval > 30 && interval < 200 ? lateFrames + 1 : 0;
        if (lateFrames === 4) {
          movingWidth = Math.max(960, movingWidth - 320);
          lateFrames = 0;
        }
        const ratio = Math.min(window.devicePixelRatio || 1, 2,
          (dragging ? movingWidth : 3072) / Math.max(width, height));
        const columns = Math.max(1, Math.round(width * ratio));
        const rows = Math.max(1, Math.round(height * ratio));
        if (element.width !== columns) element.width = columns;
        if (element.height !== rows) element.height = rows;
        gl.viewport(0, 0, element.width, element.height);
        gl.uniform2f(extent, width / (2 * focal), height / (2 * focal));
        gl.uniform2f(angle, angles.current.yaw * Math.PI / 180, angles.current.pitch * Math.PI / 180);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        element.hidden = false;
      };
      controller.current();
    }
    function lost(event) {
      event.preventDefault();
      element.hidden = true;
      controller.current = null;
      dispose = null;
    }
    initialize();
    element.addEventListener('webglcontextlost', lost);
    element.addEventListener('webglcontextrestored', initialize);
    return () => {
      controller.current = null;
      element.hidden = true;
      element.removeEventListener('webglcontextlost', lost);
      element.removeEventListener('webglcontextrestored', initialize);
      dispose?.();
      queueMicrotask(() => {
        if (!element.isConnected && !gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext();
      });
    };
  }, [images, controller, angles]);

  useLayoutEffect(() => {
    viewport.current = { ...size, focal: perspective };
    controller.current?.();
  }, [size, perspective, controller]);
  return <canvas className="hybrid__surface" ref={canvas} hidden aria-hidden="true" />;
}
