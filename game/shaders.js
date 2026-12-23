// Solaris GP: Apex — Custom GLSL ShaderMaterials (Ocean Waves, Molten Lava, Aurora Curtains & Boost Chevrons)

const THREE = window.THREE;

// Shimmering coastal turquoise ocean with golden sunset sun-path specular glint
export function createOceanWaveShader() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.15, 0.25, -0.95).normalize() },
      uDeepColor: { value: new THREE.Color(0x064e7a) },
      uShallowColor: { value: new THREE.Color(0x16a8cc) },
      uSunColor: { value: new THREE.Color(0xffd788) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uSunColor;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      float waveHeight(vec2 p, float t) {
        float w = sin(p.x * 0.14 + t * 1.4) * 0.45;
        w += cos(p.y * 0.11 - t * 1.1) * 0.38;
        w += sin((p.x + p.y) * 0.22 + t * 1.9) * 0.22;
        return w;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float h = waveHeight(p, uTime);
        float hx = waveHeight(p + vec2(0.7, 0.0), uTime) - h;
        float hz = waveHeight(p + vec2(0.0, 0.7), uTime) - h;
        vec3 N = normalize(vec3(-hx * 0.35, 1.0, -hz * 0.35));

        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        vec3 waterCol = mix(uDeepColor, uShallowColor, clamp(h * 0.4 + 0.55, 0.0, 1.0));
        waterCol = mix(waterCol, vec3(0.45, 0.85, 0.98), fresnel * 0.42);

        // Golden sunset specular shimmer path
        vec3 H = normalize(uSunDir + V);
        float spec = pow(max(dot(N, H), 0.0), 42.0);
        float broadGlint = pow(max(dot(N, H), 0.0), 6.0) * 0.28;
        vec3 col = waterCol + uSunColor * (spec * 1.35 + broadGlint);

        // Subtle warm sunset horizon blend
        float dist = length(vWorldPos.xz - cameraPosition.xz);
        float fogAmt = smoothstep(180.0, 660.0, dist);
        col = mix(col, vec3(0.92, 0.56, 0.38), fogAmt);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

// Flowing glowing molten lava sea with dark cooling basalt veins
export function createMoltenLavaShader() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vWorldPos;

      float pattern(vec2 p, float t) {
        float a = sin(p.x * 0.09 + t * 0.6) * cos(p.y * 0.08 - t * 0.45);
        float b = sin((p.x * 0.16 - p.y * 0.14) + t * 0.85) * 0.6;
        float c = cos((p.x * 0.05 + p.y * 0.19) - t * 0.5) * 0.45;
        return (a + b + c) * 0.5 + 0.5;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float n = pattern(p, uTime);
        float n2 = pattern(p * 1.7 + vec2(12.4, -7.2), -uTime * 0.7);
        float heat = clamp(n * 0.68 + n2 * 0.45, 0.0, 1.0);

        vec3 crust = vec3(0.11, 0.03, 0.03);
        vec3 magma = vec3(0.95, 0.24, 0.03);
        vec3 bright = vec3(1.0, 0.84, 0.28);

        vec3 col = mix(crust, magma, smoothstep(0.32, 0.66, heat));
        col = mix(col, bright, smoothstep(0.68, 0.94, heat));

        float dist = length(vWorldPos.xz - cameraPosition.xz);
        float fogAmt = smoothstep(140.0, 560.0, dist);
        col = mix(col, vec3(0.30, 0.08, 0.07), fogAmt);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

// Shimmering vertical emerald, cyan & violet GLSL aurora borealis curtains
export function createAuroraSkyShader(colorA = 0x24ffbe, colorB = 0x8f5cff) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 pos = position;
        pos.y += sin(uv.x * 16.0 + uTime * 1.1) * 4.5;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;

      void main() {
        float rays = 0.55 + 0.45 * sin(vUv.x * 46.0 + uTime * 1.6) * cos(vUv.x * 23.0 - uTime * 0.9);
        float vertFade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.35, vUv.y);
        float edgeFade = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
        vec3 col = mix(uColorA, uColorB, smoothstep(0.25, 0.85, vUv.y));
        float alpha = rays * vertFade * edgeFade * 0.62;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

// Scrolling electric boost chevron GLSL shader for boost pads & glowing shortcut ramps
export function createBoostChevronShader(primaryHex = 0x00f2ff, secondaryHex = 0xffd24c) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(primaryHex) },
      uColorB: { value: new THREE.Color(secondaryHex) },
    },
    transparent: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;

      void main() {
        float xDist = abs(vUv.x - 0.5) * 2.0;
        float scroll = fract(vUv.y * 4.0 - uTime * 2.6 + xDist * 0.55);
        float chevron = smoothstep(0.18, 0.3, scroll) * (1.0 - smoothstep(0.56, 0.68, scroll));
        float rail = step(0.86, xDist);
        vec3 base = vec3(0.03, 0.09, 0.18);
        vec3 chevCol = mix(uColorA, uColorB, sin(vUv.y * 6.0 - uTime * 4.0) * 0.5 + 0.5);
        vec3 col = mix(base, chevCol, chevron * (1.0 - rail));
        col += vec3(1.0) * smoothstep(0.32, 0.42, scroll) * (1.0 - smoothstep(0.45, 0.54, scroll)) * 0.55 * (1.0 - rail);
        col = mix(col, uColorB, rail);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}
