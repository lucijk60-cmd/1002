import * as THREE from 'three';

export type WeatherMood = 'night' | 'dusk' | 'foggy_dawn' | 'day' | 'storm';

export interface WaterSkyRig {
  oceanMesh: THREE.Mesh;
  oceanMaterial: THREE.ShaderMaterial;
  skyMesh: THREE.Mesh;
  skyMaterial: THREE.ShaderMaterial;
  rainPoints: THREE.Points;
  rainMaterial: THREE.PointsMaterial;
  sunDir: THREE.Vector3;
  update: (elapsed: number, dt: number, playerX: number, playerZ: number, lightningBoost: number) => void;
  setMood: (mood: WeatherMood, scene: THREE.Scene, hemi: THREE.HemisphereLight, sun: THREE.DirectionalLight) => void;
  dispose: () => void;
}

/**
 * Continuous seamless animated ocean (Bay of Bengal & surrounding border water),
 * atmospheric sky dome shader (sunrise/sunset/day/night/storm), and tropical rain particle system.
 */
export function createWaterSkySystem(isSoftwareGl: boolean): WaterSkyRig {
  const sunDir = new THREE.Vector3(0.45, 0.35, -0.82).normalize();

  // === 1. SEAMLESS ANIMATED OCEAN WATER SHADER ===
  const oceanGeo = new THREE.PlaneGeometry(1800, 1800, isSoftwareGl ? 32 : 96, isSoftwareGl ? 32 : 96);
  oceanGeo.rotateX(-Math.PI / 2);

  const oceanMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: sunDir.clone() },
      uDeepColor: { value: new THREE.Color(0x062436) },
      uShallowColor: { value: new THREE.Color(0x165f6b) },
      uSkyColor: { value: new THREE.Color(0x172b3d) },
      uSunColor: { value: new THREE.Color(0xc8dcf5) },
      uFogColor: { value: new THREE.Color(0x0a131c) },
      uFogDensity: { value: 0.0042 },
      uRippleStrength: { value: 1.0 },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uRippleStrength;
      varying vec3 vWorldPos;
      varying float vWave;

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float w1 = sin(wp.x * 0.065 + uTime * 1.15) * cos(wp.z * 0.055 + uTime * 0.9);
        float w2 = sin(wp.x * 0.14 - wp.z * 0.11 + uTime * 1.65) * 0.45;
        float wave = (w1 + w2) * 0.18 * uRippleStrength;
        wp.y += wave;
        vWave = wave;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uSkyColor;
      uniform vec3 uSunColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec3 vWorldPos;
      varying float vWave;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      void main() {
        vec2 p = vWorldPos.xz;
        // Analytical animated wave ripples for crisp sunlight sparkle
        float rx = cos(p.x * 0.22 + uTime * 1.8) * 0.08 + sin(p.y * 0.34 - uTime * 1.3) * 0.06;
        float rz = sin(p.y * 0.25 + uTime * 1.6) * 0.08 + cos(p.x * 0.31 + uTime * 1.1) * 0.06;
        vec3 N = normalize(vec3(rx, 1.0, rz));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 H = normalize(uSunDir + V);

        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);
        float spec = pow(max(dot(N, H), 0.0), 96.0);

        // Coastal green-blue shift around Bangladesh landmass radius (~170m)
        float distFromCenter = length(p * vec2(1.0, 0.85));
        float shallowMask = 1.0 - smoothstep(90.0, 215.0, distFromCenter);
        vec3 waterCol = mix(uDeepColor, uShallowColor, clamp(shallowMask * 0.78 + vWave * 0.65, 0.0, 1.0));

        // Subtle shoreline/crest foam highlights
        float foam = smoothstep(0.14, 0.26, vWave + sin(p.x * 0.45 + p.y * 0.38 + uTime * 2.2) * 0.06);
        waterCol = mix(waterCol, vec3(0.72, 0.86, 0.90), foam * 0.18 * (0.35 + shallowMask * 0.65));

        vec3 col = mix(waterCol, uSkyColor, fresnel * 0.62) + uSunColor * spec * 1.25;

        // Exponential horizon fog to dissolve ocean into sky seamlessly (no square border!)
        float viewDist = length(cameraPosition - vWorldPos);
        float fogFactor = 1.0 - exp(-pow(viewDist * uFogDensity, 2.0));
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(col, 0.93);
      }
    `,
    transparent: true,
    depthWrite: true,
  });

  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMaterial);
  oceanMesh.position.y = -0.02;
  oceanMesh.receiveShadow = false;

  // === 2. ATMOSPHERIC SKY DOME ===
  const skyGeo = new THREE.SphereGeometry(780, 28, 16);
  const skyMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uZenith: { value: new THREE.Color(0x07101d) },
      uHorizon: { value: new THREE.Color(0x162436) },
      uSunColor: { value: new THREE.Color(0xc8dcf5) },
      uSunDir: { value: sunDir.clone() },
      uFlash: { value: 0 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uFlash;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uZenith, pow(h, 0.58));
        float sunGlow = pow(max(dot(normalize(vDir), normalize(uSunDir)), 0.0), 48.0);
        float sunHalo = pow(max(dot(normalize(vDir), normalize(uSunDir)), 0.0), 6.0);
        col += uSunColor * (sunGlow * 1.15 + sunHalo * 0.28);
        col += vec3(0.75, 0.85, 1.0) * uFlash;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMaterial);

  // === 3. TROPICAL RAIN / THUNDERSTORM PARTICLES ===
  const rainCount = isSoftwareGl ? 320 : 1200;
  const rainPositions = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainPositions[i * 3] = (Math.random() - 0.5) * 90;
    rainPositions[i * 3 + 1] = Math.random() * 32;
    rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 90;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMaterial = new THREE.PointsMaterial({
    color: 0xa6c4d8,
    size: 0.22,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const rainPoints = new THREE.Points(rainGeo, rainMaterial);
  rainPoints.frustumCulled = false;

  let activeRain = false;

  const setMood = (
    mood: WeatherMood,
    scene: THREE.Scene,
    hemi: THREE.HemisphereLight,
    sun: THREE.DirectionalLight
  ) => {
    activeRain = mood === 'storm';
    rainMaterial.opacity = activeRain ? 0.55 : 0.0;

    if (mood === 'dusk') {
      sunDir.set(-0.78, 0.24, -0.58).normalize();
      skyMaterial.uniforms.uZenith.value.setHex(0x16172d);
      skyMaterial.uniforms.uHorizon.value.setHex(0x7c3a3c);
      skyMaterial.uniforms.uSunColor.value.setHex(0xff9c63);
      oceanMaterial.uniforms.uDeepColor.value.setHex(0x0c1e2f);
      oceanMaterial.uniforms.uShallowColor.value.setHex(0x28585e);
      oceanMaterial.uniforms.uSkyColor.value.setHex(0x6e3a42);
      oceanMaterial.uniforms.uSunColor.value.setHex(0xffad73);
      oceanMaterial.uniforms.uFogColor.value.setHex(0x3a2328);
      oceanMaterial.uniforms.uFogDensity.value = 0.0044;
      scene.background = new THREE.Color(0x3a2328);
      (scene.fog as THREE.FogExp2).color.setHex(0x3a2328);
      (scene.fog as THREE.FogExp2).density = 0.0048;
      hemi.color.setHex(0xe2987e);
      hemi.groundColor.setHex(0x2b2421);
      hemi.intensity = 0.95;
      sun.color.setHex(0xffb580);
      sun.intensity = 1.45;
      sun.position.copy(sunDir).multiplyScalar(110);
    } else if (mood === 'foggy_dawn') {
      sunDir.set(0.72, 0.28, -0.64).normalize();
      skyMaterial.uniforms.uZenith.value.setHex(0x2a455e);
      skyMaterial.uniforms.uHorizon.value.setHex(0x8aa0ab);
      skyMaterial.uniforms.uSunColor.value.setHex(0xffe7c2);
      oceanMaterial.uniforms.uDeepColor.value.setHex(0x103847);
      oceanMaterial.uniforms.uShallowColor.value.setHex(0x28706e);
      oceanMaterial.uniforms.uSkyColor.value.setHex(0x7c96a4);
      oceanMaterial.uniforms.uSunColor.value.setHex(0xffe4b8);
      oceanMaterial.uniforms.uFogColor.value.setHex(0x6c828f);
      oceanMaterial.uniforms.uFogDensity.value = 0.0056;
      scene.background = new THREE.Color(0x6c828f);
      (scene.fog as THREE.FogExp2).color.setHex(0x6c828f);
      (scene.fog as THREE.FogExp2).density = 0.0062;
      hemi.color.setHex(0xcbe0eb);
      hemi.groundColor.setHex(0x39423a);
      hemi.intensity = 1.15;
      sun.color.setHex(0xfff0d4);
      sun.intensity = 1.35;
      sun.position.copy(sunDir).multiplyScalar(110);
    } else if (mood === 'day') {
      sunDir.set(0.55, 0.68, -0.48).normalize();
      skyMaterial.uniforms.uZenith.value.setHex(0x1e5c8e);
      skyMaterial.uniforms.uHorizon.value.setHex(0x8bb6cc);
      skyMaterial.uniforms.uSunColor.value.setHex(0xfff6dd);
      oceanMaterial.uniforms.uDeepColor.value.setHex(0x0b425c);
      oceanMaterial.uniforms.uShallowColor.value.setHex(0x1e8380);
      oceanMaterial.uniforms.uSkyColor.value.setHex(0x7daec9);
      oceanMaterial.uniforms.uSunColor.value.setHex(0xfff3d1);
      oceanMaterial.uniforms.uFogColor.value.setHex(0x7ea5bd);
      oceanMaterial.uniforms.uFogDensity.value = 0.0034;
      scene.background = new THREE.Color(0x7ea5bd);
      (scene.fog as THREE.FogExp2).color.setHex(0x7ea5bd);
      (scene.fog as THREE.FogExp2).density = 0.0038;
      hemi.color.setHex(0xb8dcf0);
      hemi.groundColor.setHex(0x3e4d37);
      hemi.intensity = 1.1;
      sun.color.setHex(0xfff3d6);
      sun.intensity = 1.75;
      sun.position.copy(sunDir).multiplyScalar(120);
    } else if (mood === 'storm') {
      sunDir.set(0.3, 0.52, -0.8).normalize();
      skyMaterial.uniforms.uZenith.value.setHex(0x090f17);
      skyMaterial.uniforms.uHorizon.value.setHex(0x23303d);
      skyMaterial.uniforms.uSunColor.value.setHex(0x8fa8bd);
      oceanMaterial.uniforms.uDeepColor.value.setHex(0x061924);
      oceanMaterial.uniforms.uShallowColor.value.setHex(0x123e47);
      oceanMaterial.uniforms.uSkyColor.value.setHex(0x223240);
      oceanMaterial.uniforms.uSunColor.value.setHex(0x89a9c2);
      oceanMaterial.uniforms.uFogColor.value.setHex(0x18232d);
      oceanMaterial.uniforms.uFogDensity.value = 0.0068;
      oceanMaterial.uniforms.uRippleStrength.value = 1.75;
      scene.background = new THREE.Color(0x18232d);
      (scene.fog as THREE.FogExp2).color.setHex(0x18232d);
      (scene.fog as THREE.FogExp2).density = 0.0072;
      hemi.color.setHex(0x6d859c);
      hemi.groundColor.setHex(0x1f2626);
      hemi.intensity = 0.8;
      sun.color.setHex(0x9fb8cf);
      sun.intensity = 0.72;
      sun.position.copy(sunDir).multiplyScalar(110);
    } else {
      // Crisp moonlit horror night (clear visibility over Bangladesh rivers & bridges!)
      sunDir.set(0.45, 0.42, -0.78).normalize();
      skyMaterial.uniforms.uZenith.value.setHex(0x060d18);
      skyMaterial.uniforms.uHorizon.value.setHex(0x162638);
      skyMaterial.uniforms.uSunColor.value.setHex(0xb8d4f2);
      oceanMaterial.uniforms.uDeepColor.value.setHex(0x041724);
      oceanMaterial.uniforms.uShallowColor.value.setHex(0x104452);
      oceanMaterial.uniforms.uSkyColor.value.setHex(0x182c42);
      oceanMaterial.uniforms.uSunColor.value.setHex(0xc8e0ff);
      oceanMaterial.uniforms.uFogColor.value.setHex(0x101c2a);
      oceanMaterial.uniforms.uFogDensity.value = 0.0044;
      oceanMaterial.uniforms.uRippleStrength.value = 1.0;
      scene.background = new THREE.Color(0x101c2a);
      (scene.fog as THREE.FogExp2).color.setHex(0x101c2a);
      (scene.fog as THREE.FogExp2).density = 0.0046;
      hemi.color.setHex(0x88aac9);
      hemi.groundColor.setHex(0x212926);
      hemi.intensity = 0.92;
      sun.color.setHex(0xcde2fc);
      sun.intensity = 1.08;
      sun.position.copy(sunDir).multiplyScalar(110);
    }
    skyMaterial.uniforms.uSunDir.value.copy(sunDir);
    oceanMaterial.uniforms.uSunDir.value.copy(sunDir);
  };

  const update = (elapsed: number, dt: number, playerX: number, playerZ: number, lightningBoost: number) => {
    oceanMaterial.uniforms.uTime.value = elapsed;
    skyMaterial.uniforms.uFlash.value = lightningBoost;
    skyMesh.position.set(playerX, 0, playerZ);
    if (activeRain) {
      rainPoints.position.set(playerX, 0, playerZ);
      const pos = rainGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) - dt * 26;
        if (y < 0) y = 32;
        pos.setY(i, y);
      }
      pos.needsUpdate = true;
    }
  };

  const dispose = () => {
    oceanGeo.dispose();
    oceanMaterial.dispose();
    skyGeo.dispose();
    skyMaterial.dispose();
    rainGeo.dispose();
    rainMaterial.dispose();
  };

  return { oceanMesh, oceanMaterial, skyMesh, skyMaterial, rainPoints, rainMaterial, sunDir, update, setMood, dispose };
}
