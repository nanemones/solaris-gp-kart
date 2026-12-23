// Solaris GP: Apex — Custom GLSL ShaderMaterials
// Ocean waves with sunset glint, molten lava sea, magma waterfalls, dual aurora curtains & boost chevrons.

const THREE = window.THREE;

export function createOceanWaveShader() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.06, 0.24, -0.97).normalize() },
      uDeepColor: { value: new THREE.Color(0x064f7e) },
      uShallowColor: { value: new THREE.Color(0x18b2d6) },
      uSunColor: { value: new THREE.Color(0xffde8c) },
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
      uniform vec3 uSunDir;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uSunColor;
      varying vec3 vWorldPos;
      float wave(vec2 p, float t) {
        return sin(p.x * 0.14 + t * 1.4) * 0.45 + cos(p.y * 0.11 - t * 1.1) * 0.38 + sin((p.x + p.y) * 0.22 + t * 1.9) * 0.22;
      }
      void main() {
        vec2 p = vWorldPos.xz;
        float h = wave(p, uTime);
        vec3 N = normalize(vec3((h - wave(p + vec2(0.7, 0.0), uTime)) * 0.36, 1.0, (h - wave(p + vec2(0.0, 0.7), uTime)) * 0.36));
        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        vec3 col = mix(uDeepColor, uShallowColor, clamp(h * 0.4 + 0.56, 0.0, 1.0));
        col = mix(col, vec3(0.5, 0.88, 1.0), fresnel * 0.44);
        vec3 H = normalize(uSunDir + V);
        col += uSunColor * (pow(max(dot(N, H), 0.0), 38.0) * 1.5 + pow(max(dot(N, H), 0.0), 6.0) * 0.32);
        col = mix(col, vec3(0.93, 0.57, 0.38), smoothstep(180.0, 660.0, length(vWorldPos.xz - cameraPosition.xz)));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

export function createMoltenLavaShader() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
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
      float n2d(vec2 p, float t) {
        return (sin(p.x * 0.09 + t * 0.6) * cos(p.y * 0.08 - t * 0.45)
          + sin((p.x * 0.16 - p.y * 0.14) + t * 0.85) * 0.6
          + cos((p.x * 0.05 + p.y * 0.19) - t * 0.5) * 0.45) * 0.5 + 0.5;
      }
      void main() {
        vec2 p = vWorldPos.xz;
        float heat = clamp(n2d(p, uTime) * 0.68 + n2d(p * 1.7 + vec2(12.4, -7.2), -uTime * 0.7) * 0.45, 0.0, 1.0);
        vec3 col = mix(vec3(0.11, 0.03, 0.03), vec3(0.96, 0.25, 0.03), smoothstep(0.30, 0.65, heat));
        col = mix(col, vec3(1.0, 0.86, 0.30), smoothstep(0.68, 0.94, heat));
        col = mix(col, vec3(0.30, 0.08, 0.07), smoothstep(140.0, 560.0, length(vWorldPos.xz - cameraPosition.xz)));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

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
        float vFade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.32, vUv.y);
        float eFade = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
        vec3 col = mix(uColorA, uColorB, smoothstep(0.22, 0.85, vUv.y));
        gl_FragColor = vec4(col, rays * vFade * eFade * 0.72);
      }
    `,
  });
}

export function createBoostChevronShader(primaryHex = 0x00f2ff, secondaryHex = 0xffd24c) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(primaryHex) },
      uColorB: { value: new THREE.Color(secondaryHex) },
    },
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
        float chev = smoothstep(0.18, 0.3, scroll) * (1.0 - smoothstep(0.56, 0.68, scroll));
        float rail = step(0.86, xDist);
        vec3 chevCol = mix(uColorA, uColorB, sin(vUv.y * 6.0 - uTime * 4.0) * 0.5 + 0.5);
        vec3 col = mix(vec3(0.03, 0.09, 0.18), chevCol, chev * (1.0 - rail));
        col += vec3(1.0) * smoothstep(0.32, 0.42, scroll) * (1.0 - smoothstep(0.45, 0.54, scroll)) * 0.55 * (1.0 - rail);
        gl_FragColor = vec4(mix(col, uColorB, rail), 1.0);
      }
    `,
  });
}
