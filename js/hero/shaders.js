export const skyVertex = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 1.0, 1.0);
}`;

export const skyFragment = `
varying vec2 vUv;
uniform float time, aspect, horizon, sun;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1, 0)), f.x),
    mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x),
    f.y);
}

float fbm(vec2 p) {
  float amp = 0.5, sum = 0.0;
  for (int i = 0; i < 5; i++) {
    sum += amp * noise(p);
    p = p * 2.03 + 7.1;
    amp *= 0.5;
  }
  return sum;
}

void main() {
  const float rows = 230.0;
  vec2 p = floor(vec2(vUv.x * aspect, vUv.y) * rows) / rows;
  float y = (p.y - horizon) / (1.0 - horizon);
  float up = max(y, 0.0);
  float depth = 1.0 / (0.22 + up * 1.25);
  vec2 q = vec2((p.x - aspect * 0.5) * depth * 1.5, depth * 2.4);

  float clouds = fbm(q + vec2(time * 0.018, time * 0.008) + fbm(q * 1.7 - time * 0.012) * 1.1);
  float gap = smoothstep(0.47, 0.72, clouds);
  float dx = p.x / aspect - sun;
  float glow = exp(-up * 3.1) * exp(-dx * dx * 3.2);

  vec3 night = mix(vec3(0.030, 0.020, 0.030), vec3(0.085, 0.055, 0.078), clouds);
  vec3 fire = mix(vec3(0.55, 0.10, 0.055), vec3(1.05, 0.34, 0.13), smoothstep(0.25, 0.95, glow));
  vec3 color = night + fire * gap * (glow * 1.25 + 0.10 * exp(-up * 1.4));
  color += vec3(0.40, 0.095, 0.06) * exp(-abs(y) * 9.0) * (0.45 + 0.75 * exp(-dx * dx * 6.0));
  gl_FragColor = vec4(color, 1.0);
}`;

// r: how much a pixel has moved lately, g: its brightness on the previous frame
export const motionFragment = `
varying vec2 vUv;
uniform sampler2D frame, previous;
uniform float rate, decay, reset;

void main() {
  vec2 last = texture2D(previous, vUv).rg;
  float light = sqrt(max(dot(texture2D(frame, vUv).rgb, vec3(0.3, 0.59, 0.11)), 0.0));
  float moved = smoothstep(0.012, 0.06, abs(light - last.g) * rate);
  gl_FragColor = vec4(max(last.r * decay, moved) * (1.0 - reset), light, 0.0, 1.0);
}`;

export const tapeVertex = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

export const tapeFragment = `
varying vec2 vUv;
uniform sampler2D frame, motion;
uniform float time, fade, red;
uniform vec2 size;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
  vec2 uv = vUv;
  float row = floor(uv.y * size.y / 3.0);
  float tick = floor(time * 12.0);
  float tear = step(0.9965, hash(vec2(floor(row / 2.0), tick)));
  float band = smoothstep(0.035, 0.0, abs(fract(uv.y + time * 0.045) - 0.5));
  uv.x += (hash(vec2(row, tick)) - 0.5) * (0.0009 + band * 0.006);
  uv.x += tear * (hash(vec2(tick, row)) - 0.5) * 0.02;

  float shift = 0.0005 + 0.0016 * length(vUv - 0.5);
  vec3 color = vec3(
    texture2D(frame, uv + vec2(shift, 0)).r,
    texture2D(frame, uv).g,
    texture2D(frame, uv - vec2(shift, 0)).b);

  vec3 bloom = vec3(0.0);
  for (int i = 0; i < 18; i++) {
    float angle = float(i) * 2.4;
    float radius = sqrt((float(i) + 0.5) / 18.0) * 0.011;
    vec2 offset = vec2(cos(angle), sin(angle)) * vec2(radius * size.y / size.x, radius);
    bloom += max(texture2D(frame, uv + offset).rgb - 0.32, 0.0);
  }
  color += bloom * 0.045;
  color = color / (1.0 + color * 0.28);
  color = pow(max(color, 0.0), vec3(0.4545));

  float gray = dot(color, vec3(0.3, 0.59, 0.11)) * 0.6;
  vec3 negative = mix(vec3(gray), vec3(1.0, gray * 0.3, gray * 0.3), texture2D(motion, uv).r * 0.9);
  color = mix(color, negative, red);

  color *= 0.945 + 0.055 * sin(vUv.y * size.y * 2.0944);
  color += (hash(vUv * size + fract(time) * 91.0) - 0.5) * (0.055 + band * 0.10);
  color += tear * 0.05 * hash(vec2(floor(uv.x * 60.0), tick));

  float vignette = smoothstep(1.05, 0.32, length((vUv - 0.5) * vec2(1.05, 1.12)));
  gl_FragColor = vec4(color * mix(0.35, 1.0, vignette) * fade, 1.0);
}`;
