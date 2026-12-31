// Кнопка (або клік по кулі) вмикає і вимикає світло: гаснуть і вікна, і куля
const message = document.getElementById('message');
const button = document.getElementById('power');
let redraw = function () {};

function toggleLight() {
  const isDark = document.body.classList.toggle('dark');
  message.textContent = isDark ? '🔌 Світла немає' : '💡 Світло є';
  button.textContent = isDark ? 'Увімкнути світло' : 'Вимкнути світло';
  redraw();
}

button.onclick = toggleLight;
document.querySelector('.orb').onclick = toggleLight;

// Поява блоків під час прокрутки. Самі рухи описані у style.css
function startReveal() {
  const blocks = document.querySelectorAll(
    '.house, .story, .stats, .block > h2, .note, .cols > *, .certs li, .contacts'
  );
  const observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      entry.target.classList.remove('wait');
      observer.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -40px' });

  blocks.forEach(function (block) {
    // Сусідні колонки з'являються по черзі. Рядки сертифікатів і так ідуть один за одним
    if (block.matches('.cols > *')) {
      block.style.setProperty('--i', [...block.parentElement.children].indexOf(block) % 3);
    }
    block.classList.add('reveal', 'wait');
    observer.observe(block);
  });

  document.querySelectorAll('.pills li').forEach(function (pill, i) {
    pill.style.setProperty('--i', i);
  });
}

startReveal();

// Скляна куля на першому екрані. Цей код виконує відеокарта (WebGL)
const vertexCode = `
  attribute vec2 p;
  void main() { gl_Position = vec4(p, 0.0, 1.0); }
`;

const fragmentCode = `
  precision highp float;
  uniform vec2 size;
  uniform float time;
  uniform float light; // 1 = світло є, 0 = немає
  uniform float turn;  // поворот від прокрутки

  // Відстань до поверхні: куля, злегка зім'ята хвилями
  float shape(vec3 p) {
    float t = time * 0.35;
    float c = cos(turn), s = sin(turn);
    p.xz = mat2(c, -s, s, c) * p.xz;
    float wave = sin(p.x * 2.3 + t) * sin(p.y * 2.0 - t * 0.8 + 1.0) * sin(p.z * 2.1 + t * 0.6 + 0.8);
    float fold = sin(p.x * 1.6 - p.y * 2.4 + t * 0.7);
    return (length(p * vec3(0.94, 1.04, 1.0)) - 1.0 - wave * 0.2 - fold * 0.07) * 0.7;
  }

  vec3 normalAt(vec3 p) {
    vec2 e = vec2(0.002, 0.0);
    return normalize(vec3(
      shape(p + e.xyy) - shape(p - e.xyy),
      shape(p + e.yxy) - shape(p - e.yxy),
      shape(p + e.yyx) - shape(p - e.yyx)));
  }

  // Переливи: темний, синій, червоний, помаранчевий, кремовий
  vec3 film(float x) {
    x = 0.5 - 0.5 * cos(x * 6.2832);
    vec3 c = mix(vec3(0.02, 0.02, 0.05), vec3(0.08, 0.16, 0.95), smoothstep(0.0, 0.3, x));
    c = mix(c, vec3(0.85, 0.06, 0.22), smoothstep(0.3, 0.55, x));
    c = mix(c, vec3(1.0, 0.42, 0.08), smoothstep(0.55, 0.8, x));
    return mix(c, vec3(1.0, 0.85, 0.62), smoothstep(0.8, 1.0, x));
  }

  void main() {
    vec2 uv = (gl_FragCoord.xy * 2.0 - size) / min(size.x, size.y);
    vec3 from = vec3(0.0, 0.0, 4.2);
    vec3 ray = normalize(vec3(uv, -2.9));
    float d = 2.4, nearest = 1.0;
    bool hit = false;

    for (int i = 0; i < 64; i++) {
      float s = shape(from + ray * d);
      nearest = min(nearest, s);
      if (s < 0.002) { hit = true; break; }
      d += s;
      if (d > 6.5) break;
    }

    if (!hit) {
      // М'яке згладжування краю
      float a = (1.0 - smoothstep(0.0, 0.012, nearest)) * 0.6;
      gl_FragColor = vec4(vec3(0.75, 0.4, 0.35) * a * (0.1 + 0.9 * light), a);
      return;
    }

    vec3 p = from + ray * d;
    vec3 n = normalAt(p);
    float edge = 1.0 - max(dot(n, -ray), 0.0);
    vec3 r = reflect(ray, n);

    // Відбиття смугастих ламп дає довгі кольорові стрічки
    float bands = edge * 1.25 + r.y * 0.28 + sin(r.x * 2.6 + p.y * 1.7) * 0.16 + time * 0.015;
    float glow = smoothstep(0.12, 0.85, edge + 0.22 * sin(p.x * 2.0 + p.y * 3.0 + time * 0.2));
    vec3 color = film(bands) * glow * 1.15;

    // Заломлене світло всередині скла
    vec3 b = refract(ray, n, 0.72);
    float inner = pow(max(sin(b.x * 6.0 + b.y * 4.0 + p.y * 2.0), 0.0), 4.0);
    color += film(bands + 0.35) * inner * 0.32;

    // Білі відблиски
    float key = pow(max(dot(r, normalize(vec3(-0.5, 0.8, 0.45))), 0.0), 38.0);
    float side = pow(max(dot(r, normalize(vec3(0.9, -0.1, 0.35))), 0.0), 60.0);
    color += vec3(1.0, 0.94, 0.88) * (key * 0.75 + side * 0.5);

    // Без світла лишається тільки слабкий холодний контур
    vec3 off = vec3(0.035, 0.035, 0.045) + vec3(0.2, 0.22, 0.3) * pow(edge, 3.0);
    gl_FragColor = vec4(mix(off, color + 0.015, light), 1.0);
  }
`;

function startOrb() {
  const canvas = document.getElementById('orb');
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true });

  function compile(type, code) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    return shader;
  }

  let program = null;
  if (gl) {
    program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, vertexCode));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragmentCode));
    gl.linkProgram(program);
  }
  if (!program || !gl.getProgramParameter(program, gl.LINK_STATUS)) {
    canvas.parentElement.classList.add('plain');
    return;
  }

  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const place = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(place);
  gl.vertexAttribPointer(place, 2, gl.FLOAT, false, 0, 0);

  const sizeAt = gl.getUniformLocation(program, 'size');
  const timeAt = gl.getUniformLocation(program, 'time');
  const lightAt = gl.getUniformLocation(program, 'light');
  const turnAt = gl.getUniformLocation(program, 'turn');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  let light = 0;
  let time = 4;
  let age = 0; // секунди від першого кадру
  let turn = 0;
  let last = 0;
  let visible = false;
  let frame = 0;

  // Лампа під час відкриття: блимнула, пригасла, розгорілася
  function lamp(t) {
    if (t < 0.2) return 0;
    if (t < 0.3) return 0.55;
    if (t < 0.5) return 0.12;
    return 1;
  }

  function draw(now) {
    frame = 0;
    const step = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    const target = document.body.classList.contains('dark') ? 0 : calm.matches ? 1 : lamp(age);

    if (calm.matches) {
      light = target;
      turn = 0;
    } else {
      time += step;
      age += step;
      // Під час спалаху світло реагує швидше, потім плавно
      light += (target - light) * Math.min(step * (age < 0.5 ? 16 : 5), 1);
      turn += ((scrollY / innerHeight) * 1.6 - turn) * Math.min(step * 6, 1);
    }

    gl.uniform2f(sizeAt, canvas.width, canvas.height);
    gl.uniform1f(timeAt, time);
    gl.uniform1f(lightAt, light);
    gl.uniform1f(turnAt, turn);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (visible && !calm.matches) redraw();
  }

  redraw = function () {
    if (!frame) frame = requestAnimationFrame(draw);
  };

  new ResizeObserver(function () {
    const scale = Math.min(devicePixelRatio, 1.5);
    canvas.width = Math.round(canvas.clientWidth * scale);
    canvas.height = Math.round(canvas.clientHeight * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
    redraw();
  }).observe(canvas);

  // Не навантажуємо відеокарту, коли кулі не видно
  new IntersectionObserver(function (entries) {
    visible = entries[0].isIntersecting;
    last = 0;
    if (visible) redraw();
  }).observe(canvas);

  calm.addEventListener('change', redraw);
}

startOrb();
