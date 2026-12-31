import * as T from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

/**
 * Bakes a lightweight procedural midnight environment map (cool indigo sky + moon
 * above, warm golden lantern bounce below) for realistic PBR reflections on gold,
 * marble, water, and train surfaces.
 */
export function createNightEnvironment(renderer) {
  const pmrem = new T.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new T.Scene();
  envScene.background = new T.Color("#0b1528");

  const dome = new T.Mesh(
    new T.SphereGeometry(10, 24, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      vertexShader:
        "varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `
        varying vec3 vPos;
        void main() {
          vec3 d = normalize(vPos);
          float up = smoothstep(-0.35, 0.75, d.y);
          vec3 low = vec3(0.18, 0.12, 0.08);
          vec3 mid = vec3(0.08, 0.14, 0.24);
          vec3 top = vec3(0.02, 0.04, 0.11);
          vec3 c = mix(low, mid, smoothstep(-0.25, 0.15, d.y));
          c = mix(c, top, up);
          vec3 moonDir = normalize(vec3(0.30, 0.25, -1.0));
          float m = max(0.0, dot(d, moonDir));
          c += vec3(0.45, 0.55, 0.75) * pow(m, 18.0);
          gl_FragColor = vec4(c, 1.0);
        }
      `,
    }),
  );
  envScene.add(dome);

  // Subtle warm lantern bounce patches on the lower hemisphere
  const bounceGeo = new T.SphereGeometry(0.6, 8, 8);
  const bounceMat = new T.MeshBasicMaterial({ color: "#ffb86b" });
  for (const [x, y, z] of [
    [-3, -2.5, -3],
    [3, -2.5, -2],
    [0, -2.5, 3],
  ]) {
    const b = new T.Mesh(bounceGeo, bounceMat);
    b.position.set(x, y, z);
    envScene.add(b);
  }

  const rt = pmrem.fromScene(envScene, 0.04);
  dome.geometry.dispose();
  dome.material.dispose();
  bounceGeo.dispose();
  bounceMat.dispose();
  pmrem.dispose();
  return rt;
}

/**
 * Creates a soft volumetric-style light cone mesh with smooth edge & vertical
 * fade (zero heavy raymarching, mobile-friendly).
 */
export function createLightShaft(color = "#ffd99a", height = 3.8, radius = 1.15, opacity = 0.14) {
  const geo = new T.CylinderGeometry(0.08, radius, height, 18, 1, true);
  geo.translate(0, -height / 2, 0);
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: {
      uColor: { value: new T.Color(color) },
      uOpacity: { value: opacity },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        float vert = smoothstep(0.0, 0.55, vUv.y) * smoothstep(1.0, 0.82, vUv.y);
        float edge = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), 1.6);
        float alpha = vert * edge * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
  const mesh = new T.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return {
    mesh,
    setOpacity(v) {
      mat.uniforms.uOpacity.value = v;
    },
  };
}

/**
 * Selective bloom post-processing pipeline with automatic fallback for low-end
 * or reduced-FX mobile devices.
 */
export function createPostPipeline(renderer, scene, camera) {
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  const bloomPass = new UnrealBloomPass(
    new T.Vector2(innerWidth, innerHeight),
    0.32, // gentle strength — avoids washed-out night
    0.42, // soft radius
    0.86, // high threshold — only bright emissives & moon bloom
  );
  const outputPass = new OutputPass();

  composer.addPass(renderPass);
  composer.addPass(bloomPass);
  composer.addPass(outputPass);

  return {
    composer,
    bloomPass,
    resize(w, h, dpr) {
      composer.setPixelRatio(dpr);
      composer.setSize(w, h);
      bloomPass.resolution.set(w, h);
    },
    render(useBloom) {
      if (useBloom) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
    },
    dispose() {
      bloomPass.dispose();
      composer.dispose();
    },
  };
}
