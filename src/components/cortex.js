// The display asset contains shaded contours sampled from the left fsaverage5
// surface. See public/cortex-license.txt. All activity below is illustrative.
// The model and its trace use the same phase colours, even without WebGL.
const ice = [149, 242, 246];
const pearl = [209, 187, 255];
const peak = [255, 179, 133];
const trough = [90, 242, 211];

export function signalColor(topic, pulse) {
  if (pulse) return pulse.trough ? trough : peak;
  return topic === 2 ? pearl : ice;
}

const vertex = `
  attribute vec4 point;
  uniform vec2 angle, cursor, origin;
  uniform float size, time, hover, age, beat;
  uniform vec4 pulse; // spatial scale, radius, strength, flash
  uniform int topic;
  uniform vec3 ink, accent;
  varying vec4 tint;

  mat2 rotate(float a) {
    return mat2(cos(a), sin(a), -sin(a), cos(a));
  }
  void main() {
    vec3 p = point.xyz;
    p.xz = rotate(angle.x) * p.xz;
    p.yz = rotate(angle.y) * p.yz;
    p.xy = rotate(-0.1) * p.xy;
    float d = distance(p.xy, origin);
    float crest;
    float impulse = 0.;
    if (topic == 0) {
      // A moving phase gradient and a new wavefront from each tap.
      float phase = .077*p.x + .038*p.z + .019*p.y + .55*sin(.07*p.y) - time*1.45;
      crest = smoothstep(-.25, 1., cos(phase));
      float front = d - age*64.;
      impulse = (1.-smoothstep(0., 13., abs(front))) * (1.-smoothstep(1.45, 2.9, age));
      p.xy += (p.xy-origin) / max(d, 1.) * impulse*3.8;
      p.y += 1.5*sin(phase);
    } else if (topic == 1) {
      // The moving contour and the timing trace share the same wavefront.
      float localDistance = d / pulse.x;
      impulse = pulse.z * (1.-smoothstep(0., 12., abs(d-pulse.y)/pulse.x));
      float flash = pulse.w * (1.-smoothstep(0., 35., localDistance));
      crest = (.2+.15*cos(age*3.14159+.035*p.y)) * (1.-smoothstep(0., 95., localDistance)) + .4*flash;
      p.xy += (p.xy-origin) / max(d, 9.) * pulse.x * (5.2*impulse + 2.5*flash);
    } else {
      crest = .17 + .15*sin(.06*p.y+time);
      impulse = beat;
      p.xy *= 1. + beat*.045;
    }
    vec2 delta = p.xy - cursor;
    float focus = hover*(1.-smoothstep(0., 29., length(delta)));
    p.xy += delta*.25*focus;
    float signal = clamp(crest + impulse*1.8 + focus*.8, 0., 1.);
    float depth = smoothstep(-30., 27., p.z);
    float shade = (.12 + point.w*1.7) * (.3+.7*depth);
    // A sparse fringe of drifting points breaks up the silhouette while
    // the denser contours retain the folds of the cortical surface.
    float seed = fract(sin(dot(point.xyz, vec3(28.3, 74.5, 3.1))) * 4381.2);
    float dust = smoothstep(.92, 1., seed);
    float shimmer = .5+.5*sin(1.7*time + 136.*seed);
    p.xy += dust * vec2(cos(520.*seed + .21*time), sin(364.*seed + .3*time)) * (5.+6.*shimmer);
    float violet = smoothstep(-26., 62., p.y-.21*p.x);
    vec3 base = mix(ink, vec3(.78,.65,1.), violet);
    vec3 light = mix(base, accent, signal);
    float glint = smoothstep(.82, 1., seed)*shimmer;
    light = mix(light, vec3(.98,1.,1.), (.38*glint + .24*point.w)*(1.-impulse));
    float alpha = min(.97, shade*(.66+.40*signal) + .32*impulse + .2*glint);
    tint = vec4(light, alpha * (1.-.54*dust));
    gl_PointSize = max(1., size*(1.04+.48*depth+.53*signal+1.1*impulse+1.35*glint));
    gl_Position = vec4(p.xy / vec2(102., -75.), 0., 1.);
  }
`;

const fragment = `
  precision mediump float;
  varying vec4 tint;
  void main() {
    float r = length(gl_PointCoord - .5);
    gl_FragColor = vec4(tint.rgb, tint.a * (1. - smoothstep(.24, .5, r)));
  }
`;

function unpack(buffer) {
  // Little-endian x:10, y:10, z:8, shading:4. Far contours come first.
  const view = new DataView(buffer);
  const points = new Float32Array(buffer.byteLength);
  for (let i = 0; i < buffer.byteLength; i += 4) {
    const v = view.getUint32(i, true);
    points[i] = ((v & 1023) - 512) / 5;
    points[i + 1] = (((v >>> 10) & 1023) - 512) / 5;
    points[i + 2] = (((v >>> 20) & 255) - 128) / 3;
    points[i + 3] = (v >>> 28) / 15;
  }
  return points;
}

export function createCortex(canvas, buffer) {
  const gl = canvas.getContext("webgl", { antialias: false, depth: false });
  if (!gl) return null;

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  const data = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, data);
  gl.bufferData(gl.ARRAY_BUFFER, unpack(buffer), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "point");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 4, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const uniforms = {};
  for (const name of ["angle", "cursor", "origin", "size", "time", "hover", "age", "pulse", "beat", "topic", "ink", "accent"]) {
    uniforms[name] = gl.getUniformLocation(program, name);
  }

  return {
    draw({ x, y, hover, time, origin, start, pulse, topic, beat, dark, scroll, accent }) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uniforms.angle, .12 + .06*Math.sin(time*.55) + hover*x*.0035 + scroll*.48, -.17 + hover*y*.003);
      gl.uniform2f(uniforms.cursor, x, y);
      gl.uniform2fv(uniforms.origin, origin);
      gl.uniform1f(uniforms.size, canvas.width / 610);
      gl.uniform1f(uniforms.time, time);
      gl.uniform1f(uniforms.hover, hover);
      gl.uniform1f(uniforms.age, time - start);
      if (pulse) gl.uniform4f(uniforms.pulse, pulse.range, pulse.radius, pulse.strength, pulse.flash);
      gl.uniform1f(uniforms.beat, beat);
      gl.uniform1i(uniforms.topic, topic);
      gl.uniform3fv(uniforms.ink, dark ? [.58, .68, .99] : [.55, .72, 1.]);
      gl.uniform3f(uniforms.accent, accent[0]/255, accent[1]/255, accent[2]/255);
      gl.drawArrays(gl.POINTS, 0, buffer.byteLength / 4);
    },
    dispose() {
      gl.deleteBuffer(data);
      gl.deleteProgram(program);
    },
  };
}
