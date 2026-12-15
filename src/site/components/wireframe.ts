import { h, prefersReducedMotion, watchVisibility, whenNear } from '../lib/dom';
import { onTheme, themeColors } from '../theme';
import { decodeWireModel, hexToRgb, lookAt, multiply, perspective, rotateX, rotateZ, scale, translateScale, type WireModel } from '../lib/wire-math';

const VERTEX = `#version 300 es
in vec3 a_position;
uniform mat4 u_mvp;
uniform vec2 u_offset;
void main() {
  gl_Position = u_mvp * vec4(a_position, 1.0);
  gl_Position.xy += u_offset * gl_Position.w;
}`;

const FRAGMENT = `#version 300 es
precision mediump float;
uniform vec3 u_color;
out vec4 outColor;
void main() { outColor = vec4(u_color, 1.0); }`;

// Line-art model renderer for the prepared moody.mx wire models. The solid is drawn into depth only, so it
// hides the back edges without painting anything, and the canvas stays transparent over the field. Edges
// get the same misregistered split as the cover's ink: two fringe passes a pixel either side, then the ink.
// It rotates and bobs at rest and turns toward the pointer on hover.

export function wireframe(source: string, label: string, modelScale = 3): HTMLElement {
  const root = h('div', { class: 'wireframe', role: 'img', 'aria-label': label });
  const status = h('p', { class: 'wireframe__status', role: 'status' }, 'Loading model…');
  root.append(status);
  whenNear(root, () => void load());

  async function load(): Promise<void> {
    status.textContent = 'Loading model…';
    status.hidden = false;
    try {
      const response = await fetch(source);
      if (!response.ok) throw new Error('Model unavailable');
      mount(decodeWireModel(await response.arrayBuffer()));
      status.hidden = true;
    } catch {
      status.replaceChildren(h('button', { type: 'button', class: 'control', onclick: () => void load() }, 'Retry 3D model'));
    }
  }

  function mount(model: WireModel): void {
    const canvas = h('canvas', { class: 'wireframe__canvas', 'aria-hidden': 'true' });
    root.prepend(canvas);
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'low-power' });
    if (!gl) {
      canvas.remove();
      status.textContent = 'This browser cannot draw the 3D model.';
      return;
    }
    const compile = (type: number, text: string) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      return shader;
    };
    const program = gl.createProgram()!;
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.bindAttribLocation(program, 0, 'a_position');
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      canvas.remove();
      status.textContent = 'The 3D model could not be drawn.';
      return;
    }
    const u = {
      mvp: gl.getUniformLocation(program, 'u_mvp'),
      offset: gl.getUniformLocation(program, 'u_offset'),
      color: gl.getUniformLocation(program, 'u_color'),
    };

    const vao = (data: Int16Array, index?: Uint32Array) => {
      const array = gl.createVertexArray()!;
      gl.bindVertexArray(array);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.SHORT, true, 0, 0);
      if (index) {
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
      }
      gl.bindVertexArray(null);
      return array;
    };
    const solid = vao(model.positions, model.indices);
    const edges = vao(model.edges);

    const readColors = () => {
      const styles = getComputedStyle(root);
      return {
        ink: hexToRgb(themeColors().ink),
        a: hexToRgb(styles.getPropertyValue('--split-a').trim() || '#ff2d3d'),
        b: hexToRgb(styles.getPropertyValue('--split-b').trim() || '#2f6bff'),
      };
    };
    let colors = readColors();
    const pose = { rx: -Math.PI / 2, rz: 0, y: 0, spin: 0 };
    const pointer = { x: 0, y: 0, focus: false };
    let width = 1;
    let height = 1;
    let dpr = 1;

    const draw = () => {
      const w = Math.max(1, Math.round(width * dpr));
      const hgt = Math.max(1, Math.round(height * dpr));
      if (canvas.width !== w || canvas.height !== hgt) {
        canvas.width = w;
        canvas.height = hgt;
      }
      gl.viewport(0, 0, w, hgt);
      gl.clearColor(0, 0, 0, 0);
      gl.colorMask(true, true, true, true);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.useProgram(program);

      const view = multiply(perspective(50, w / hgt, 0.1, 1000), lookAt([0, 30, 100]));
      const world = multiply(translateScale(pose.y, 1), multiply(rotateX(pose.rx), multiply(rotateZ(pose.rz), scale(modelScale * model.extent))));
      gl.uniformMatrix4fv(u.mvp, false, multiply(view, world));

      // depth only: the solid occludes back edges but paints nothing
      gl.uniform2f(u.offset, 0, 0);
      gl.colorMask(false, false, false, false);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1, 1);
      gl.bindVertexArray(solid);
      gl.drawElements(gl.TRIANGLES, model.indices.length, gl.UNSIGNED_INT, 0);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.colorMask(true, true, true, true);

      gl.bindVertexArray(edges);
      const px = (2 * 0.8 * dpr) / w;
      ([[colors.a, -px], [colors.b, px], [colors.ink, 0]] as const).forEach(([colour, dx]) => {
        gl.uniform3fv(u.color, colour);
        gl.uniform2f(u.offset, dx, 0);
        gl.drawArrays(gl.LINES, 0, model.edges.length / 3);
      });
      gl.bindVertexArray(null);
    };

    let frame = 0;
    let last = 0;
    let active = false;
    const step = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const smoothing = 1 - Math.exp(-6 * dt);
      if (pointer.focus) pose.spin = pose.rz;
      else pose.spin += dt * 1.5;
      pose.rx += (-Math.PI / 2 + (pointer.focus ? pointer.y * 0.5 : 0) - pose.rx) * smoothing;
      pose.rz += ((pointer.focus ? pointer.x * 0.5 : pose.spin) - pose.rz) * smoothing;
      pose.y += ((pointer.focus ? pointer.y * 0.5 : Math.sin(pose.spin * 0.8) * 3.5) - pose.y) * smoothing;
      draw();
      frame = active ? requestAnimationFrame(step) : 0;
    };
    const setActive = (next: boolean) => {
      active = next && !prefersReducedMotion();
      if (active && !frame) {
        last = performance.now();
        frame = requestAnimationFrame(step);
      } else if (!active) draw();
    };

    root.addEventListener('pointermove', (event) => {
      const rect = root.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -(((event.clientY - rect.top) / rect.height) * 2 - 1);
      pointer.focus = event.pointerType !== 'touch';
    });
    root.addEventListener('pointerleave', () => (pointer.focus = false));
    new ResizeObserver(([entry]) => {
      width = entry.contentRect.width;
      height = entry.contentRect.height;
      dpr = Math.min(devicePixelRatio || 1, 1.5);
      if (!frame) draw();
    }).observe(root);
    onTheme(() => {
      colors = readColors();
      if (!frame) draw();
    });
    watchVisibility(root, setActive);
    canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
  }

  return root;
}
