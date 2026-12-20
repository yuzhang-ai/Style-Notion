import * as THREE from './vendor/three.module.min.js';
import { ISSUES } from './gallery-data.js?v=4';
import { stations, sections, spacing, passages, cameraFormat } from './gallery/collection.js';
import { installWings, studySize } from './gallery/wings.js?v=2';
import { mountIssue01, runBauhausTileFlip } from './issues/issue-01-bauhaus.js?v=6';

import { shell, galleryRadius } from './gallery/light.js';

// 70 个展台共用一条弧形轨道。弧长以米计，空间坐标与离线烘焙共用半径。
const DEG = Math.PI / 180;

// 冻结的空间建筑尺度（保持缓弯构图、双墙可见与展位比例）
const ARCH = {
  innerRadius: galleryRadius-2.2,
  outerRadius: galleryRadius+2.2,
  corridorWidth: 4.4,
  centerRadius: galleryRadius,
  wallHeight: 5.15,
  thetaMin: -12 / galleryRadius,
  thetaMax: 288 / galleryRadius,
  arcSegments: 1130,
  slotSpacing: spacing,
  frameCenterY: 2.18,
  posterWidth: 3.40,
  posterHeight: 3.40 * (9 / 16), // 1.9125，严格 16:9
  frameBorder: 0.052,
  frameDepth: 0.095,
  wallClearance: 0.055,
};

const FRAME_W = ARCH.posterWidth + ARCH.frameBorder * 2;
const FRAME_H = ARCH.posterHeight + ARCH.frameBorder * 2;

const TRACK_R_OUTER = ARCH.outerRadius - 1.24;
const TRACK_R_INNER = ARCH.innerRadius + 1.24;
const TRACK_Y = ARCH.wallHeight - 0.038;

const BAKED_DIRECT_SCALE = 3.2;
const BAKED_INDIRECT_SCALE = 1.2;

// One sky for the ceiling, both walls, the floor and their planar reflections.
// Back-project each point along the sun direction onto the clerestory above it.
const daylight = { value: 0 };
const skylightGLSL = `
  uniform float uDay;
  float skylight(vec3 worldPos) {
    vec2 roof = worldPos.xz + vec2(0.53, 0.24) * (5.15 - worldPos.y);
    float arc = atan(-roof.y, roof.x) * ${galleryRadius.toFixed(1)};
    float edge = abs(length(roof) - ${galleryRadius.toFixed(1)});
    float gap = abs(mod(arc + 1.6, 3.2) - 1.6);
    float pen = 0.018 + max(0.0, 5.15 - worldPos.y) * 0.038;
    float light = 1.0 - smoothstep(0.72 - pen, 0.72 + pen, edge);
    return light * smoothstep(0.105 - pen, 0.105 + pen, gap);
  }
`;

const VIEWER_STATE = {
  ROAMING: 'ROAMING',
  OPENING: 'OPENING',
  VIEWING: 'VIEWING',
  CLOSING: 'CLOSING',
};

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeInOutCubic(t) {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/** 计算画框在凹面外墙或凸面内墙上的无穿墙安装半径 */
function computeFrameMountRadius(side, frameWidth, frameDepth) {
  if (side === 'inner') {
    return ARCH.innerRadius + ARCH.wallClearance + frameDepth * 0.5;
  }
  return Math.sqrt(
    Math.pow(ARCH.outerRadius - ARCH.wallClearance, 2) - Math.pow(frameWidth * 0.5, 2)
  );
}

function computeWallNormal(side, theta) {
  if (side === 'inner') {
    return new THREE.Vector3(Math.cos(theta), 0, -Math.sin(theta));
  }
  return new THREE.Vector3(-Math.cos(theta), 0, Math.sin(theta));
}

function computeWallRotationY(side, theta) {
  return side === 'inner' ? theta + Math.PI * 0.5 : theta - Math.PI * 0.5;
}

/**
 * 构建室内展厅 PMREM 环境反射贴图
 */
function createGalleryEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0b0c0e);

  const wallMat = new THREE.MeshBasicMaterial({ color: 0x1c1d20, side: THREE.BackSide });
  envScene.add(new THREE.Mesh(new THREE.BoxGeometry(16, 6, 28), wallMat));

  const ceilMat = new THREE.MeshBasicMaterial({ color: 0x121316 });
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(16, 28), ceilMat);
  ceil.position.y = 2.98;
  ceil.rotation.x = Math.PI * 0.5;
  envScene.add(ceil);

  const flrMat = new THREE.MeshBasicMaterial({ color: 0x141517 });
  const flr = new THREE.Mesh(new THREE.PlaneGeometry(16, 28), flrMat);
  flr.position.y = -2.98;
  flr.rotation.x = -Math.PI * 0.5;
  envScene.add(flr);

  const spotEmissiveA = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 3.0, 2.7) });
  const spotEmissiveB = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.8, 1.65) });
  const panelGeo = new THREE.PlaneGeometry(1.1, 2.2);

  for (let i = -2; i <= 2; i++) {
    const z = i * 5.2;
    const rightPatch = new THREE.Mesh(panelGeo, i % 2 === 0 ? spotEmissiveA : spotEmissiveB);
    rightPatch.position.set(6.4, 2.65, z);
    rightPatch.rotation.set(Math.PI * 0.38, -Math.PI * 0.5, 0);
    envScene.add(rightPatch);

    const leftPatch = new THREE.Mesh(panelGeo, spotEmissiveB);
    leftPatch.position.set(-6.4, 2.65, z + 2.5);
    leftPatch.rotation.set(Math.PI * 0.38, Math.PI * 0.5, 0);
    envScene.add(leftPatch);
  }

  const wallBounceMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.38, 0.38, 0.39) });
  const bounceStripGeo = new THREE.PlaneGeometry(24, 2.4);
  const rightBounce = new THREE.Mesh(bounceStripGeo, wallBounceMat);
  rightBounce.position.set(7.92, 0.15, 0);
  rightBounce.rotation.y = -Math.PI * 0.5;
  envScene.add(rightBounce);

  const leftBounce = new THREE.Mesh(bounceStripGeo, wallBounceMat);
  leftBounce.position.set(-7.92, 0.10, 0);
  leftBounce.rotation.y = Math.PI * 0.5;
  envScene.add(leftBounce);

  const envRT = pmrem.fromScene(envScene, 0.036);
  pmrem.dispose();

  envScene.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) obj.material.dispose();
  });

  return envRT.texture;
}

// Web delivery maps and the original files share the same pixel dimensions.
function loadGalleryTextures(textureLoader, maxAnisotropy, onProgress, useRaytracedGlass) {
  const tracker = { total: 0, loaded: 0, ready: false, failed: [] };

  function loadTex(url, { srgb = false, repeat = true, linearOnly = false } = {}) {
    tracker.total += 1;
    function done() {
      tracker.loaded += 1;
      tracker.ready = tracker.loaded === tracker.total && !tracker.failed.length;
      onProgress();
    }
    function failure() {
      tracker.failed.push(url);
      done();
    }
    const tex = textureLoader.load(url, done, undefined, () => {
      if (!url.endsWith('.webp')) return failure();
      const name = url.split('/').at(-1).slice(0, -5);
      const source = name.startsWith('gallery_') ? 'baked/' + name + '.png' : 'textures/' + name + '.jpg';
      console.warn('Gallery map unavailable, trying source', source);
      textureLoader.load('./assets/' + source, original => {
        tex.image = original.image;
        tex.needsUpdate = true;
        done();
      }, undefined, failure);
    });
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    tex.anisotropy = linearOnly ? 1 : Math.min(maxAnisotropy,4);
    tex.minFilter = linearOnly ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    if (linearOnly) tex.generateMipmaps = false;
    return tex;
  }

  return {
    tracker,
    walnut: loadTex('./assets/gallery/american_walnut_veneer_diff_1k.webp'),
    wall: {
      finish: loadTex('./assets/gallery/plastered_wall_02_diff_1k.webp'),
      albedo: loadTex('./assets/gallery/wall_albedo_clean.webp', { srgb: true }),
      normal: loadTex('./assets/gallery/wall_normal_trowel.webp'),
      ao: loadTex('./assets/gallery/wall_ao.webp'),
      macro: loadTex('./assets/gallery/wall_macro_clean.webp'),
    },
    floor: {
      finish: loadTex('./assets/gallery/concrete_floor_02_diff_1k.webp'),
      albedo: loadTex('./assets/gallery/floor_albedo_clean.webp', { srgb: true }),
      normal: loadTex('./assets/gallery/floor_normal_sharp.webp'),
      ao: loadTex('./assets/gallery/floor_ao.webp'),
      macro: loadTex('./assets/gallery/floor_macro_clean.webp'),
    },
    ceiling: {
      albedo: loadTex('./assets/textures/ceiling_albedo_clean.jpg', { srgb: true }),
      normal: loadTex('./assets/textures/ceiling_normal.jpg'),
      roughness: loadTex('./assets/textures/ceiling_roughness.jpg'),
    },
    frame: {
      albedo: loadTex('./assets/textures/frame_albedo.jpg', { srgb: true }),
      normal: loadTex('./assets/textures/frame_normal.jpg'),
      roughness: loadTex('./assets/textures/frame_roughness.jpg'),
    },
    paper: {
      normal: loadTex('./assets/textures/paper_normal.jpg'),
    },
    baked: {
      ...(useRaytracedGlass && {
        outerDirect: loadTex('./assets/baked/outer_direct.png', { repeat: false, linearOnly: true }),
        outerIndirect: loadTex('./assets/baked/outer_indirect.png', { repeat: false, linearOnly: true }),
        innerDirect: loadTex('./assets/baked/inner_direct.png', { repeat: false, linearOnly: true }),
        innerIndirect: loadTex('./assets/baked/inner_indirect.png', { repeat: false, linearOnly: true }),
      }),
      floor: loadTex('./assets/gallery/gallery_floor.webp', { repeat: false }),
      outer: loadTex('./assets/gallery/gallery_outer.webp', { repeat: false }),
      inner: loadTex('./assets/gallery/gallery_inner.webp', { repeat: false }),
      ceilingIndirect: loadTex('./assets/baked/ceiling_indirect.png', { repeat: false, linearOnly: true }),
    },
  };
}

/**
 * 构建真实物理米制 UV 曲墙几何
 */
function buildCurvedWallGeometry(radius, height, thetaMin, thetaMax, segments, faceInward, tileMeters = 2.35, yOffset = 0) {
  const geom = new THREE.BufferGeometry();
  const cols = segments + 1;
  const positions = new Float32Array(cols * 2 * 3);
  const uvs = new Float32Array(cols * 2 * 2);
  const indices = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const theta = lerp(thetaMin, thetaMax, t);
    const x = radius * Math.cos(theta);
    const z = -radius * Math.sin(theta);
    const u = ((theta - thetaMin) * radius) / tileMeters;

    const bIdx = i * 2;
    positions[bIdx * 3] = x;
    positions[bIdx * 3 + 1] = yOffset;
    positions[bIdx * 3 + 2] = z;
    uvs[bIdx * 2] = u;
    uvs[bIdx * 2 + 1] = yOffset / tileMeters;

    const tIdx = bIdx + 1;
    positions[tIdx * 3] = x;
    positions[tIdx * 3 + 1] = yOffset + height;
    positions[tIdx * 3 + 2] = z;
    uvs[tIdx * 2] = u;
    uvs[tIdx * 2 + 1] = (yOffset + height) / tileMeters;
  }

  for (let i = 0; i < segments; i++) {
    const b0 = i * 2;
    const t0 = b0 + 1;
    const b1 = (i + 1) * 2;
    const t1 = b1 + 1;
    if (faceInward) {
      indices.push(b0, t1, b1, b0, t0, t1);
    } else {
      indices.push(b0, b1, t1, b0, t1, t0);
    }
  }

  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * 构建真实物理米制 UV 弧形环带几何
 */
function buildCurvedRingGeometry(rInner, rOuter, y, thetaMin, thetaMax, segments, faceUp, tileMeters = 2.65) {
  const geom = new THREE.BufferGeometry();
  const cols = segments + 1;
  const positions = new Float32Array(cols * 2 * 3);
  const uvs = new Float32Array(cols * 2 * 2);
  const indices = [];
  const midR = (rInner + rOuter) * 0.5;
  const radialSpan = rOuter - rInner;

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const theta = lerp(thetaMin, thetaMax, t);
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    const u = ((theta - thetaMin) * midR) / tileMeters;

    const iIdx = i * 2;
    positions[iIdx * 3] = rInner * cosT;
    positions[iIdx * 3 + 1] = y;
    positions[iIdx * 3 + 2] = -rInner * sinT;
    uvs[iIdx * 2] = u;
    uvs[iIdx * 2 + 1] = 0;

    const oIdx = iIdx + 1;
    positions[oIdx * 3] = rOuter * cosT;
    positions[oIdx * 3 + 1] = y;
    positions[oIdx * 3 + 2] = -rOuter * sinT;
    uvs[oIdx * 2] = u;
    uvs[oIdx * 2 + 1] = radialSpan / tileMeters;
  }

  for (let i = 0; i < segments; i++) {
    const i0 = i * 2;
    const o0 = i0 + 1;
    const i1 = (i + 1) * 2;
    const o1 = i1 + 1;
    if (faceUp) {
      indices.push(i0, o0, o1, i0, o1, i1);
    } else {
      indices.push(i0, o1, o0, i0, i1, o1);
    }
  }

  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

function createCeilingPBRMaterial(textures) {
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xffffff),
    map: textures.ceiling.albedo,
    normalMap: textures.ceiling.normal,
    normalScale: new THREE.Vector2(0.36, 0.36),
    roughnessMap: textures.ceiling.roughness,
    roughness: 0.96,
    metalness: 0.0,
    envMapIntensity: 0.14,
  });

  const uniforms = {
    uIndirectLM: { value: textures.baked.ceilingIndirect },
    uInnerRadius: { value: ARCH.innerRadius },
    uOuterRadius: { value: ARCH.outerRadius },
    uCenterRadius: { value: ARCH.centerRadius },
    uThetaMin: { value: ARCH.thetaMin },
    uThetaMax: { value: ARCH.thetaMax },
    uIndirectScale: { value: BAKED_INDIRECT_SCALE },
    uDay: daylight,
  };

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vCeilWorldPos;`)
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>\nvCeilWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uIndirectLM;
        uniform float uInnerRadius;
        uniform float uOuterRadius;
        uniform float uCenterRadius;
        uniform float uThetaMin;
        uniform float uThetaMax;
        uniform float uIndirectScale;
        ${skylightGLSL}
        varying vec3 vCeilWorldPos;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        {
          // 更均质细腻的冷炭灰声学石膏喷涂顶面（显著区别于温润灰泥墙面与细磨地面）
          float clum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          diffuseColor.rgb = mix(vec3(clum * 0.965, clum * 0.985, clum * 1.028), vec3(0.080, 0.083, 0.088), 0.46);
          float cArc = atan(-vCeilWorldPos.z, vCeilWorldPos.x) * uCenterRadius;
          float fwC = max(fwidth(cArc), 0.002);
          float seamPhase = abs(fract((cArc + 2.5) / 5.0) - 0.5) * 5.0;
          float seamFade = smoothstep(0.052, 0.015, fwC);
          float seam = (1.0 - smoothstep(max(0.005, fwC * 0.60), max(0.015, fwC * 1.55), seamPhase)) * seamFade;
          diffuseColor.rgb *= (1.0 - seam * 0.24);
        }`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        {
          float cTheta = atan(-vCeilWorldPos.z, vCeilWorldPos.x);
          float cRad = length(vCeilWorldPos.xz);
          vec2 lmUv = vec2(
            clamp((cTheta - uThetaMin) / (uThetaMax - uThetaMin), 0.001, 0.999),
            clamp((cRad - (uInnerRadius - 0.30)) / ((uOuterRadius + 0.30) - (uInnerRadius - 0.30)), 0.002, 0.998)
          );
          // 深炭灰沉稳声学吊顶（压低漫反射与红棕偏色，确保吊顶自然暗于受光展墙，杜绝“顶面发粉反亮”！）
          vec3 bakedCeil = pow(texture2D(uIndirectLM, lmUv).rgb, vec3(2.2)) * uIndirectScale;
          float cLuma = dot(bakedCeil, vec3(0.2126, 0.7152, 0.0722));
          vec3 cleanCeil = mix(vec3(cLuma * 0.98, cLuma * 0.99, cLuma * 1.03), bakedCeil, 0.36);
          reflectedLight.directDiffuse = vec3(0.0);
          reflectedLight.directSpecular = vec3(0.0);
          reflectedLight.indirectDiffuse = diffuseColor.rgb * (cleanCeil * 0.68);
          float skyGlass = skylight(vCeilWorldPos);
          reflectedLight.indirectDiffuse += (1.0-uDay) * skyGlass * vec3(0.009,0.012,0.019);
          reflectedLight.indirectDiffuse += uDay * (diffuseColor.rgb * vec3(3.6,3.85,4.1)
            + skyGlass * vec3(1.8,1.97,2.18));
          reflectedLight.indirectSpecular *= 0.14;
        }`
      );
  };

  mat.customProgramCacheKey = () => 'gallery-ceiling-baked-v7';
  return mat;
}

/**
 * 程序生成真实 f/8 全画幅建筑镜头高光核心 + 清晰纤细 8 芒光学衍射星芒与自然色散（在 r=0.88 前严格归零杜绝方形灰雾框！）
 */
function createCameraStarburstGlareTexture() {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const half = size * 0.5;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - half + 0.5) / half;
      const dy = (y - half + 0.5) / half;
      const r = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      // 严格圆形归零窗函数：确保 r >= 0.88 处像素值恒为 0，100% 杜绝方形雾块边角！
      const win = smoothstep(0.90, 0.22, r);

      // 紧致光学核心与克制镜头内漫射（不再产生灰白雾团！）
      const core = Math.exp(-r * r * 145.0);
      const halation = (0.14 / (1.0 + r * r * 58.0)) * win;

      // 真实 f/8 8 叶片光圈清晰纤细衍射星芒（向外优雅延展至 r=0.85，远超光核半径，彻底解决“零衍射星芒”！）
      const rayA = Math.pow(Math.abs(Math.cos(ang * 4.0 + 0.28)), 96.0);
      const rayB = Math.pow(Math.abs(Math.cos(ang * 4.0 + 0.28 + Math.PI / 8.0)), 145.0) * 0.45;
      const rayEnv = Math.exp(-r * 2.55) * smoothstep(0.03, 0.12, r) * win;
      const diffraction = (rayA + rayB) * rayEnv * 0.72;

      const val = clamp((core + halation + diffraction) * win, 0, 1);
      const idx = (y * size + x) * 4;
      const warmEdge = smoothstep(0.05, 0.55, r);
      const dispR = clamp((core + halation * 1.04 + diffraction * 1.16) * win, 0, 1);
      const dispG = clamp(val * lerp(0.99, 0.88, warmEdge), 0, 1);
      const dispB = clamp((core + halation * 0.84 + diffraction * 0.76) * lerp(0.96, 0.70, warmEdge) * win, 0, 1);
      img.data[idx] = Math.round(255 * dispR);
      img.data[idx + 1] = Math.round(255 * dispG);
      img.data[idx + 2] = Math.round(255 * dispB);
      img.data[idx + 3] = Math.round(255 * val);
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 程序生成软漫射暖光槽溢光贴图
 */
function createSoftGlowTexture() {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const half = size * 0.5;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - half + 0.5) / half;
      const dy = (y - half + 0.5) / half;
      const r = Math.hypot(dx, dy);
      const val = clamp(Math.exp(-r * r * 5.2) * Math.max(0, 1.0 - r), 0, 1);
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round(255 * val);
      img.data[idx + 1] = Math.round(232 * val);
      img.data[idx + 2] = Math.round(202 * val);
      img.data[idx + 3] = Math.round(255 * val);
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 构建带嵌入式双灯槽、真实高动态（HDR）发光光学灯具、建筑机电细部与哑光拼缝踢脚的完整建筑骨架
 */
function buildRecessedCeilingAndFixtures(scene, thetaMin, thetaMax, ceilingMat, lampPositions) {
  const archGroup = new THREE.Group();
  const glareSprites = [];
  const fixtures = [];
  const troughHalfW = 0.068;
  const troughDepth = 0.072;
  const H = ARCH.wallHeight;

  // 1. 四段主吊顶弧带 + 中央嵌入式线性双槽空调回风口（带中间暗金属导流叶片，彻底取代 1px 纯黑线！）
  const hvacHalfW = 0.022;
  const bands = [
    [ARCH.innerRadius - 0.25, TRACK_R_INNER - troughHalfW],
    [TRACK_R_INNER + troughHalfW, ARCH.centerRadius - hvacHalfW],
    [ARCH.centerRadius + hvacHalfW, TRACK_R_OUTER - troughHalfW],
    [TRACK_R_OUTER + troughHalfW, ARCH.outerRadius + 0.25],
  ];
  for (const [r0, r1] of bands) {
    archGroup.add(
      new THREE.Mesh(
        buildCurvedRingGeometry(r0, r1, H, thetaMin, thetaMax, ARCH.arcSegments, false, 2.8),
        ceilingMat
      )
    );
  }
  const hvacRecessMat = new THREE.MeshStandardMaterial({
    color: 0x0d0e11,
    roughness: 0.94,
    metalness: 0.0,
  });
  const hvacVaneMat = new THREE.MeshStandardMaterial({
    color: 0x1d1f24,
    roughness: 0.56,
    metalness: 0.42,
    envMapIntensity: 0.35,
  });
  archGroup.add(
    new THREE.Mesh(
      buildCurvedRingGeometry(ARCH.centerRadius - hvacHalfW, ARCH.centerRadius + hvacHalfW, H + 0.036, thetaMin, thetaMax, 220, false, 4.0),
      hvacRecessMat
    )
  );
  archGroup.add(
    new THREE.Mesh(
      buildCurvedRingGeometry(ARCH.centerRadius - 0.0045, ARCH.centerRadius + 0.0045, H + 0.008, thetaMin, thetaMax, 220, false, 4.0),
      hvacVaneMat
    )
  );

  // 收集全部真正亮起（isLit !== false）的轨道射灯 3D 坐标，供灯槽侧壁与顶槽实时接收真实暖光溢色！
  const MAX_LIT_LAMPS = 8;
  const litLampVecs = [];
  for (const cfg of lampPositions) {
    if (cfg.isLit === false) continue;
    const trL = cfg.side === 'outer' ? TRACK_R_OUTER : TRACK_R_INNER;
    litLampVecs.push(new THREE.Vector4(
      trL * Math.cos(cfg.theta),
      H - 0.14,
      -trL * Math.sin(cfg.theta),
      clamp(cfg.lensGlow ?? 0.65, 0.2, 1.0)
    ));
    if (litLampVecs.length >= MAX_LIT_LAMPS) break;
  }
  const litLampCount = litLampVecs.length;
  while (litLampVecs.length < MAX_LIT_LAMPS) {
    litLampVecs.push(new THREE.Vector4(0, -999, 0, 0));
  }

  function enhanceTroughMaterial(baseMat, spillGain, keyTag) {
    baseMat.onBeforeCompile = (shader) => {
      shader.uniforms.uLitLamps = { value: litLampVecs };
      shader.uniforms.uLitLampCount = { value: litLampCount };
      shader.uniforms.uSpillGain = { value: spillGain };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vTroughWPos;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvTroughWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform vec4 uLitLamps[${MAX_LIT_LAMPS}];
          uniform int uLitLampCount;
          uniform float uSpillGain;
          varying vec3 vTroughWPos;`
        )
        .replace(
          '#include <lights_fragment_end>',
          `#include <lights_fragment_end>
          {
            float proxWarm = 0.0;
            for (int i = 0; i < ${MAX_LIT_LAMPS}; i++) {
              if (i >= uLitLampCount) break;
              vec3 dL = vTroughWPos - uLitLamps[i].xyz;
              float d2 = dot(dL, dL);
              proxWarm += uLitLamps[i].w * exp(-d2 * 3.4);
            }
            reflectedLight.indirectDiffuse += vec3(0.22, 0.185, 0.145) * proxWarm * uSpillGain;
          }`
        );
    };
    baseMat.customProgramCacheKey = () => `gallery-trough-lit-v7-${keyTag}`;
    return baseMat;
  }

  // 2. 内凹灯槽顶板、侧壁与阳极铝导轨（仅在亮灯附近接收真实槽内暖溢光，无灯暗处自然隐入阴影，绝不泛蓝灰自发光！）
  const coveRecessMat = new THREE.MeshStandardMaterial({
    color: 0x0a0b0d,
    roughness: 0.94,
    metalness: 0.0,
  });
  const darkRecessMat = enhanceTroughMaterial(
    new THREE.MeshStandardMaterial({
      color: 0x07080a,
      roughness: 0.95,
      metalness: 0.02,
      envMapIntensity: 0.02,
    }),
    0.20,
    'top'
  );
  const troughWallMat = enhanceTroughMaterial(
    new THREE.MeshStandardMaterial({
      color: 0x0b0c0e,
      roughness: 0.90,
      metalness: 0.04,
      envMapIntensity: 0.04,
    }),
    0.34,
    'wall'
  );
  const trackRailMat = enhanceTroughMaterial(
    new THREE.MeshStandardMaterial({
      color: 0x0a0b0d,
      roughness: 0.84,
      metalness: 0.16,
      envMapIntensity: 0.03,
    }),
    0.20,
    'rail'
  );
  const hardwareMat = new THREE.MeshStandardMaterial({
    color: 0x222429,
    roughness: 0.64,
    metalness: 0.38,
    envMapIntensity: 0.14,
  });
  const conductorBrassMat = new THREE.MeshStandardMaterial({
    color: 0x5c4d3a,
    roughness: 0.54,
    metalness: 0.68,
    envMapIntensity: 0.24,
  });
  const flangeTrimMat = new THREE.MeshStandardMaterial({
    color: 0x17181c,
    roughness: 0.76,
    metalness: 0.22,
    envMapIntensity: 0.09,
  });

  for (const tr of [TRACK_R_OUTER, TRACK_R_INNER]) {
    archGroup.add(
      new THREE.Mesh(
        buildCurvedRingGeometry(tr - troughHalfW, tr + troughHalfW, H + troughDepth, thetaMin, thetaMax, 360, false, 4.0),
        darkRecessMat
      )
    );
    archGroup.add(
      new THREE.Mesh(
        buildCurvedWallGeometry(tr - troughHalfW, troughDepth, thetaMin, thetaMax, 360, false, 4.0, H),
        troughWallMat
      )
    );
    archGroup.add(
      new THREE.Mesh(
        buildCurvedWallGeometry(tr + troughHalfW, troughDepth, thetaMin, thetaMax, 360, true, 4.0, H),
        troughWallMat
      )
    );
    // 两侧齐平嵌入式阳极黑铝收口边条
    archGroup.add(
      new THREE.Mesh(
        buildCurvedRingGeometry(tr - troughHalfW - 0.011, tr - troughHalfW, H - 0.001, thetaMin, thetaMax, 360, false, 4.0),
        flangeTrimMat
      )
    );
    archGroup.add(
      new THREE.Mesh(
        buildCurvedRingGeometry(tr + troughHalfW, tr + troughHalfW + 0.011, H - 0.001, thetaMin, thetaMax, 360, false, 4.0),
        flangeTrimMat
      )
    );
    archGroup.add(
      new THREE.Mesh(
        buildCurvedRingGeometry(tr - 0.022, tr + 0.022, H + 0.026, thetaMin, thetaMax, 360, false, 4.0),
        trackRailMat
      )
    );
    // 轨道内部双排真实黄铜导电排细条
    archGroup.add(
      new THREE.Mesh(
        buildCurvedRingGeometry(tr - 0.015, tr - 0.011, H + 0.024, thetaMin, thetaMax, 360, false, 4.0),
        conductorBrassMat
      )
    );
    archGroup.add(
      new THREE.Mesh(
        buildCurvedRingGeometry(tr + 0.011, tr + 0.015, H + 0.024, thetaMin, thetaMax, 360, false, 4.0),
        conductorBrassMat
      )
    );

    // 每 ~2.2m 真实分段弯轨机械接驳连接器 + 端头电源接线盒（仅近景清晰可见、远端无假反光白点！）
    const couplerGeo = new THREE.BoxGeometry(0.088, 0.028, 0.145);
    const couplerSeamGeo = new THREE.BoxGeometry(0.148, 0.006, 0.014);
    for (let deg = 9; deg <= 56; deg += 3.2) {
      const th = deg * DEG;
      const box = new THREE.Mesh(couplerGeo, hardwareMat);
      box.position.set(tr * Math.cos(th), H + 0.016, -tr * Math.sin(th));
      box.rotation.y = th;
      archGroup.add(box);
      const seam = new THREE.Mesh(couplerSeamGeo, flangeTrimMat);
      seam.position.set(tr * Math.cos(th), H - 0.002, -tr * Math.sin(th));
      seam.rotation.y = th;
      archGroup.add(seam);
    }
  }

  // 3. 真实当代美术馆合规吊顶机电硬件：嵌入式暗石墨消防喷淋花盘（带微小暗铜溅水盘）+ 低轮廓哑灰光电烟感探测器
  const sprEscutcheonMat = new THREE.MeshStandardMaterial({
    color: 0x2b2d32,
    roughness: 0.44,
    metalness: 0.58,
    envMapIntensity: 0.48,
  });
  const sprCavityMat = new THREE.MeshStandardMaterial({
    color: 0x090a0c,
    roughness: 0.92,
    metalness: 0.10,
  });
  const sprBrassMat = new THREE.MeshStandardMaterial({
    color: 0x7a684a,
    roughness: 0.42,
    metalness: 0.78,
    envMapIntensity: 0.55,
  });
  const sprRingGeo = new THREE.RingGeometry(0.022, 0.044, 24);
  const sprLipGeo = new THREE.TorusGeometry(0.036, 0.004, 10, 24);
  const sprCupGeo = new THREE.CircleGeometry(0.023, 20);
  const sprDeflectorGeo = new THREE.CylinderGeometry(0.011, 0.014, 0.016, 12);

  for (const sprSpec of [
    { deg: 17.5, rOff: -0.62 },
    { deg: 24.4, rOff: 0.64 },
    { deg: 31.8, rOff: -0.60 },
    { deg: 39.2, rOff: 0.62 },
  ]) {
    const th = sprSpec.deg * DEG;
    const r = ARCH.centerRadius + sprSpec.rOff;
    const sx = r * Math.cos(th);
    const sz = -r * Math.sin(th);
    const sGrp = new THREE.Group();
    sGrp.position.set(sx, H - 0.002, sz);

    const ring = new THREE.Mesh(sprRingGeo, sprEscutcheonMat);
    ring.rotation.x = Math.PI * 0.5;
    const lip = new THREE.Mesh(sprLipGeo, sprEscutcheonMat);
    lip.rotation.x = Math.PI * 0.5;
    lip.position.y = -0.003;
    const cup = new THREE.Mesh(sprCupGeo, sprCavityMat);
    cup.rotation.x = Math.PI * 0.5;
    cup.position.y = 0.002;
    const defl = new THREE.Mesh(sprDeflectorGeo, sprBrassMat);
    defl.position.y = -0.009;
    sGrp.add(ring, lip, cup, defl);
    archGroup.add(sGrp);
  }

  // 低轮廓暗炭灰建筑光电烟雾探测器（两枚，按规范错位布置，低调克制但清晰可辨！）
  const smokeBodyMat = new THREE.MeshStandardMaterial({
    color: 0x26282d,
    roughness: 0.62,
    metalness: 0.14,
    envMapIntensity: 0.34,
  });
  const smokeVentMat = new THREE.MeshStandardMaterial({
    color: 0x0e0f12,
    roughness: 0.88,
    metalness: 0.08,
  });
  for (const smSpec of [
    { deg: 20.6, rOff: 0.44 },
    { deg: 34.4, rOff: -0.46 },
  ]) {
    const th = smSpec.deg * DEG;
    const r = ARCH.centerRadius + smSpec.rOff;
    const smGrp = new THREE.Group();
    smGrp.position.set(r * Math.cos(th), H - 0.001, -r * Math.sin(th));
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.052, 0.016, 24), smokeBodyMat);
    base.position.y = -0.008;
    const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.012, 24), smokeVentMat);
    vent.position.y = -0.020;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.036, 0.010, 24), smokeBodyMat);
    cap.position.y = -0.029;
    smGrp.add(base, vent, cap);
    archGroup.add(smGrp);
  }

  // 地面嵌入式暗青铜地插/检修面板（靠近内弧墙踢脚线，真实当代美术馆地面不可忽视的实拍建筑细部！）
  const floorBoxMat = new THREE.MeshStandardMaterial({
    color: 0x2a2724,
    roughness: 0.44,
    metalness: 0.58,
    envMapIntensity: 0.55,
  });
  const floorBoxRimMat = new THREE.MeshStandardMaterial({
    color: 0x111214,
    roughness: 0.85,
    metalness: 0.20,
  });
  for (const boxSpec of [
    { deg: 19.6, r: ARCH.innerRadius + 0.42 },
    { deg: 34.8, r: ARCH.outerRadius - 0.46 },
  ]) {
    const bth = boxSpec.deg * DEG;
    const fBoxGrp = new THREE.Group();
    fBoxGrp.position.set(boxSpec.r * Math.cos(bth), 0.0012, -boxSpec.r * Math.sin(bth));
    fBoxGrp.rotation.y = bth;
    const rim = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.21), floorBoxRimMat);
    rim.rotation.x = -Math.PI * 0.5;
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.194, 0.194), floorBoxMat);
    plate.rotation.x = -Math.PI * 0.5;
    plate.position.y = 0.0005;
    fBoxGrp.add(rim, plate);
    archGroup.add(fBoxGrp);
  }

  // 4. 墙脚建筑内凹阴影缝 + 带 2.4m 分段拼缝、哑光微尘粗糙度起伏的玄武岩踢脚（彻底消除 1px 连续 CAD 反光亮边！）
  const baseboardMat = new THREE.MeshStandardMaterial({
    color: 0x151618,
    roughness: 0.90,
    metalness: 0.03,
    envMapIntensity: 0.08,
  });
  baseboardMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vBaseWPos;`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>\nvBaseWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vBaseWPos;`)
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        {
          float bArc = atan(-vBaseWPos.z, vBaseWPos.x) * ${galleryRadius.toFixed(1)};
          float bId = floor(bArc / 2.4);
          float bTone = 0.86 + 0.28 * fract(sin(bId * 91.7) * 43758.5);
          float bJoint = abs(fract(bArc / 2.4) - 0.5) * 2.4;
          float fwB = max(fwidth(bArc), 0.002);
          float seamB = (1.0 - smoothstep(max(0.0025, fwB * 0.5), max(0.0085, fwB * 1.6), bJoint)) * smoothstep(0.042, 0.008, fwB);
          // 靠近地面 2cm 极微弱清洁水渍/微尘明暗起伏
          float dustBand = exp(-vBaseWPos.y * 42.0) * (0.06 + 0.10 * fract(sin(floor(bArc * 3.2) * 37.3) * 43758.5));
          diffuseColor.rgb *= bTone * (1.0 - seamB * 0.65) * (1.0 + dustBand);
        }`
      );
  };
  baseboardMat.customProgramCacheKey = () => 'gallery-baseboard-v6';

  const baseH = 0.062;
  const baseThick = 0.010;
  archGroup.add(
    new THREE.Mesh(
      buildCurvedWallGeometry(ARCH.outerRadius - baseThick, baseH, thetaMin, thetaMax, 280, true, 4.0, 0),
      baseboardMat
    )
  );
  archGroup.add(
    new THREE.Mesh(
      buildCurvedRingGeometry(ARCH.outerRadius - baseThick, ARCH.outerRadius, baseH, thetaMin, thetaMax, 280, true, 4.0),
      coveRecessMat
    )
  );
  archGroup.add(
    new THREE.Mesh(
      buildCurvedWallGeometry(ARCH.innerRadius + baseThick, baseH, thetaMin, thetaMax, 280, false, 4.0, 0),
      baseboardMat
    )
  );
  archGroup.add(
    new THREE.Mesh(
      buildCurvedRingGeometry(ARCH.innerRadius, ARCH.innerRadius + baseThick, baseH, thetaMin, thetaMax, 280, true, 4.0),
      coveRecessMat
    )
  );

  // 顶墙真实 22mm 嵌入式建筑 Z 型金属阴角阴影收口槽（双层台阶暗铝收边，彻底消灭零半径多边形锐切顶墙线！）
  const revealTrimMat = new THREE.MeshStandardMaterial({
    color: 0x1d1f23,
    roughness: 0.72,
    metalness: 0.24,
    envMapIntensity: 0.16,
  });
  archGroup.add(
    new THREE.Mesh(
      buildCurvedRingGeometry(ARCH.outerRadius - 0.032, ARCH.outerRadius, H - 0.022, thetaMin, thetaMax, 280, false, 4.0),
      coveRecessMat
    )
  );
  archGroup.add(
    new THREE.Mesh(
      buildCurvedWallGeometry(ARCH.outerRadius - 0.032, 0.024, thetaMin, thetaMax, 280, true, 4.0, H - 0.022),
      revealTrimMat
    )
  );
  archGroup.add(
    new THREE.Mesh(
      buildCurvedRingGeometry(ARCH.innerRadius, ARCH.innerRadius + 0.032, H - 0.022, thetaMin, thetaMax, 280, false, 4.0),
      coveRecessMat
    )
  );
  archGroup.add(
    new THREE.Mesh(
      buildCurvedWallGeometry(ARCH.innerRadius + 0.032, 0.024, thetaMin, thetaMax, 280, false, 4.0, H - 0.022),
      revealTrimMat
    )
  );

  // 5. 工业精密级 ERCO 博物馆轨道射灯（清晰机加工散热鳍环、U型压铸支架、外露银灰阻尼旋钮、防眩条纹深筒与真实遮光裁切！）
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x383b42,
    roughness: 0.42,
    metalness: 0.58,
    envMapIntensity: 0.85,
  });
  const bezelMat = new THREE.MeshStandardMaterial({
    color: 0x6a6761,
    roughness: 0.34,
    metalness: 0.74,
    envMapIntensity: 1.05,
  });
  const pivotScrewMat = new THREE.MeshStandardMaterial({
    color: 0x9c9890,
    roughness: 0.28,
    metalness: 0.84,
    envMapIntensity: 1.25,
  });

  const starGlareTex = createCameraStarburstGlareTexture();
  const softGlowTex = createSoftGlowTexture();

  const adapterGeo = new THREE.BoxGeometry(0.064, 0.048, 0.175);
  const latchGeo = new THREE.BoxGeometry(0.072, 0.014, 0.032);
  const yokeSideGeo = new THREE.BoxGeometry(0.014, 0.112, 0.024);
  const pivotBoltGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.018, 12);
  const stemGeo = new THREE.CylinderGeometry(0.013, 0.013, 0.078, 12);
  const barrelGeo = new THREE.CylinderGeometry(0.048, 0.054, 0.21, 24);
  const finGeo = new THREE.CylinderGeometry(0.062, 0.062, 0.007, 24);
  const capGeo = new THREE.CylinderGeometry(0.050, 0.050, 0.028, 24);
  const snootOuterGeo = new THREE.CylinderGeometry(0.055, 0.052, 0.072, 48, 1, true);
  const snootLipGeo = new THREE.TorusGeometry(0.052, 0.003, 12, 48);
  // 反光杯严格小口朝内贴透镜(0.030)、大口朝外张开至防眩筒口(0.048)，48 边高细分消除低模锯齿！
  const cupGeo = new THREE.CylinderGeometry(0.030, 0.048, 0.052, 48, 1, true);
  const lensGeo = new THREE.CircleGeometry(0.030, 48);
  const cableArcGeo = new THREE.TorusGeometry(0.046, 0.0045, 8, 16, Math.PI * 0.65);
  const troughSpillGeo = new THREE.PlaneGeometry(0.70, 0.22);

  const offBodyMat = new THREE.MeshStandardMaterial({
    color: 0x141518,
    roughness: 0.90,
    metalness: 0.10,
    envMapIntensity: 0.02,
  });
  const offCupMat = new THREE.MeshStandardMaterial({
    color: 0x0c0d0f,
    roughness: 0.92,
    metalness: 0.05,
    envMapIntensity: 0.02,
    side: THREE.BackSide,
  });
  const offLensMat = new THREE.MeshStandardMaterial({
    color: 0x08090b,
    roughness: 0.85,
    metalness: 0.04,
    envMapIntensity: 0.02,
  });

  function addLampFixture(cfg) {
    const isLit = cfg.isLit !== false;
    const tr = cfg.side === 'outer' ? TRACK_R_OUTER : TRACK_R_INNER;
    const lampGroup = new THREE.Group();
    const lx = tr * Math.cos(cfg.theta);
    const lz = -tr * Math.sin(cfg.theta);
    lampGroup.position.set(lx, H + 0.02, lz);

    const activeBody = isLit ? bodyMat : offBodyMat;
    const activeBezel = isLit ? bezelMat : offBodyMat;

    const adapter = new THREE.Mesh(adapterGeo, activeBody);
    adapter.position.y = -0.018;
    adapter.rotation.y = cfg.theta;
    lampGroup.add(adapter);

    const latch = new THREE.Mesh(latchGeo, activeBezel);
    latch.position.set(0, -0.036, 0);
    latch.rotation.y = cfg.theta;
    lampGroup.add(latch);

    const stem = new THREE.Mesh(stemGeo, activeBody);
    stem.position.y = -0.072;
    lampGroup.add(stem);

    const yokeL = new THREE.Mesh(yokeSideGeo, activeBezel);
    yokeL.position.set(-0.056, -0.145, 0);
    const yokeR = new THREE.Mesh(yokeSideGeo, activeBezel);
    yokeR.position.set(0.056, -0.145, 0);
    // 两侧外露精密阻尼锁紧转轴螺帽（近景高光可辨！）
    const boltL = new THREE.Mesh(pivotBoltGeo, isLit ? pivotScrewMat : offBodyMat);
    boltL.rotation.z = Math.PI * 0.5;
    boltL.position.set(-0.065, -0.175, 0);
    const boltR = new THREE.Mesh(pivotBoltGeo, isLit ? pivotScrewMat : offBodyMat);
    boltR.rotation.z = Math.PI * 0.5;
    boltR.position.set(0.065, -0.175, 0);
    const yokePivot = new THREE.Group();
    yokePivot.rotation.y = cfg.theta;
    yokePivot.add(yokeL, yokeR, boltL, boltR);
    lampGroup.add(yokePivot);

    const headPivot = new THREE.Group();
    headPivot.position.y = -0.175;
    lampGroup.add(headPivot);

    const headWorld = new THREE.Vector3(lx, H - 0.155, lz);
    const targetR = cfg.side === 'outer' ? ARCH.outerRadius - 0.06 : ARCH.innerRadius + 0.06;
    const tTheta = cfg.theta + (cfg.aimOffsetTheta || 0);
    const targetWorld = new THREE.Vector3(
      targetR * Math.cos(tTheta),
      cfg.aimY ?? ARCH.frameCenterY,
      -targetR * Math.sin(tTheta)
    );
    const aimDir = targetWorld.clone().sub(headWorld).normalize();
    headPivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), aimDir);

    const barrel = new THREE.Mesh(barrelGeo, activeBody);
    barrel.position.y = -0.010;
    headPivot.add(barrel);

    // 清晰立体的四层机加工散热鳍环 + 外部弯折黑编织供电引线
    for (const fy of [0.068, 0.049, 0.030, 0.011]) {
      const fin = new THREE.Mesh(finGeo, activeBezel);
      fin.position.y = fy;
      headPivot.add(fin);
    }

    const rearCap = new THREE.Mesh(capGeo, activeBezel);
    rearCap.position.y = 0.098;
    headPivot.add(rearCap);

    if (isLit) {
      const cableArc = new THREE.Mesh(cableArcGeo, offBodyMat);
      cableArc.position.set(0.046, 0.072, 0.0);
      cableArc.rotation.z = -Math.PI * 0.15;
      headPivot.add(cableArc);
    }

    // 加深前端黑色防眩遮光筒外壳与微倒角前端环口（清晰裁切深处透镜，彻底杜绝大白球漫出筒身！）
    const snootOuter = new THREE.Mesh(snootOuterGeo, activeBody);
    snootOuter.position.y = -0.132;
    headPivot.add(snootOuter);

    const snootLip = new THREE.Mesh(snootLipGeo, activeBezel);
    snootLip.rotation.x = Math.PI * 0.5;
    snootLip.position.y = -0.168;
    headPivot.add(snootLip);

    if (!isLit) {
      // 未布展暗廊的已熄灭实景轨道灯具（哑光零虚假白反光，杜绝远处小亮斑！）
      const darkCup = new THREE.Mesh(cupGeo, offCupMat);
      darkCup.position.y = -0.142;
      headPivot.add(darkCup);

      const darkLens = new THREE.Mesh(lensGeo, offLensMat);
      darkLens.position.y = -0.118;
      darkLens.rotation.x = Math.PI * 0.5;
      headPivot.add(darkLens);

      archGroup.add(lampGroup);
      return;
    }

    // 真实深防眩反光杯内壁（内底贴近透镜 y=-0.118 炽亮暖金，向外口 y=-0.168 自然收暗为深古铜黑！）
    const glow = clamp(cfg.lensGlow ?? 0.65, 0.25, 1.0);
    const cupMatInst = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        uGlow: { value: glow },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        precision highp float;
        uniform float uGlow;
        varying vec2 vUv;
        void main() {
          float depthGrad = pow(clamp(vUv.y, 0.0, 1.0), 1.65);
          vec3 col = mix(vec3(0.08, 0.07, 0.06), vec3(4.8, 3.9, 2.8) * uGlow, depthGrad);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const cup = new THREE.Mesh(cupGeo, cupMatInst);
    cup.position.y = -0.142;
    headPivot.add(cup);

    // 真实遮光筒内部径向柔边 HDR LED 透镜（高动态辐射度由 2D 镜头光圈波动光学衍射与光学晕光后期统一卷积，零每灯星芒错位与锯齿！）
    const lensMat = new THREE.ShaderMaterial({
      uniforms: {
        uGlow: { value: glow },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        precision highp float;
        uniform float uGlow;
        varying vec2 vUv;
        void main() {
          float r = length((vUv - 0.5) * 2.0);
          float core = mix(2.2, 34.0, smoothstep(1.0, 0.24, r)) * uGlow;
          vec3 col = vec3(core, core * 0.92, core * 0.79);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const lens = new THREE.Mesh(lensGeo, lensMat);
    lens.position.y = -0.142;
    lens.rotation.x = Math.PI * 0.5;
    headPivot.add(lens);

    // 极柔和贴近筒口内部的微小内部漫射光核（不再使用 3D 星芒贴片，所有 8 芒光学衍射与色散严格由统一 2D 相机镜头光圈后期生成！）
    const glareMat = new THREE.SpriteMaterial({
      map: softGlowTex,
      color: new THREE.Color(2.4 * glow, 2.05 * glow, 1.60 * glow),
      transparent: true,
      opacity: 0.34 * glow,
      depthTest: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const glareSprite = new THREE.Sprite(glareMat);
    const apertureWorld = headWorld.clone().addScaledVector(aimDir, 0.148);
    glareSprite.position.copy(apertureWorld);
    const baseScale = 0.24 + 0.12 * glow;
    glareSprite.scale.set(baseScale, baseScale, 1);
    archGroup.add(glareSprite);
    glareSprites.push({
      sprite: glareSprite,
      mat: glareMat,
      worldPos: apertureWorld,
      aimDir: aimDir.clone(),
      baseGlow: glow,
      baseScale,
    });

    // 灯槽周边极克制的暖杂散溢光
    const spillMat = new THREE.MeshBasicMaterial({
      map: softGlowTex,
      color: new THREE.Color(0.62 * glow, 0.52 * glow, 0.40 * glow),
      transparent: true,
      opacity: 0.30,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const spillMesh = new THREE.Mesh(troughSpillGeo, spillMat);
    spillMesh.position.set(lx, H - 0.002, lz);
    spillMesh.rotation.order = 'YXZ';
    spillMesh.rotation.y = cfg.theta + Math.PI * 0.5;
    spillMesh.rotation.x = Math.PI * 0.5;
    archGroup.add(spillMesh);
    archGroup.add(lampGroup);
    fixtures.push({ arc: cfg.theta * ARCH.centerRadius, lampGroup, glareSprite, spillMesh });
  }

  lampPositions.forEach(addLampFixture);
  scene.add(archGroup);

  const _tmpGlareToCam = new THREE.Vector3();
  function updateLampGlare(cameraPos) {
    for (const g of glareSprites) {
      _tmpGlareToCam.subVectors(cameraPos, g.worldPos);
      const dist = Math.max(1.0, _tmpGlareToCam.length());
      _tmpGlareToCam.divideScalar(dist);
      const align = clamp(_tmpGlareToCam.dot(g.aimDir), 0, 1);
      const snootClip = clamp((align - 0.02) / 0.98, 0, 1);
      const alignCurve = Math.pow(snootClip, 1.30);
      const op = g.baseGlow * (0.34 + 0.56 * alignCurve);
      const sc = g.baseScale * (0.72 + 0.72 * Math.pow(snootClip, 1.15)) * clamp(dist / 6.5, 0.80, 1.34);
      g.mat.opacity = clamp(op, 0.28, 0.92);
      g.sprite.scale.set(sc, sc, 1);
    }
  }

  function followLamps(arc, lights) {
    for (const f of fixtures) {
      const near = f.arc >= arc - 9 && f.arc < arc + 56;
      f.lampGroup.visible = f.glareSprite.visible = f.spillMesh.visible = near;
    }
    lights.slice(0, MAX_LIT_LAMPS).forEach(({pos,glow}, i) => {
      litLampVecs[i].set(pos.x,pos.y,pos.z,glow);
    });
  }
  return { archGroup, updateLampGlare, followLamps };
}

/**
 * 构建真实 45° 斜角拼接倒角实木画框
 * - 严格按框条长度方向重算全六面 3D 盒子投影 UV（竖框竖纹、横框横纹）
 * - 真实可见 2.2mm 45° 拼角 V 型阴影微槽 + 顶框边缘受顶射灯掠射高光增强（彻底消除“无缝一体黑盒”感！）
 */
function enhanceWoodFrameMaterial(frameMat, frameWidth, frameHeight, keyTag) {
  const hw = frameWidth * 0.5;
  const hh = frameHeight * 0.5;
  const isIssue = keyTag === 'issue';
  frameMat.onBeforeCompile = (shader) => {
    shader.uniforms.uFrameHalf = { value: new THREE.Vector2(hw, hh) };
    shader.uniforms.uIsIssue = { value: isIssue ? 1.0 : 0.0 };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFrameLocalPos;\nvarying vec3 vFrameLocalNrm;\nvarying vec3 vFrameWorldNrm;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvFrameLocalPos = position;\nvFrameLocalNrm = normalize(objectNormal);\nvFrameWorldNrm = normalize(mat3(modelMatrix) * objectNormal);'
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec2 uFrameHalf;\nuniform float uIsIssue;\nvarying vec3 vFrameLocalPos;\nvarying vec3 vFrameLocalNrm;\nvarying vec3 vFrameWorldNrm;')
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        {
          // 细腻自然的实木手擦漆微哑光泽起伏（克制连贯，绝不在预留框外框上产生明暗斑块！）
          float gWave = sin(vFrameLocalPos.x * 8.5 + vFrameLocalPos.y * 7.2) * 0.5 + 0.5;
          float upDust = smoothstep(0.60, 0.96, vFrameWorldNrm.y) * 0.14;
          roughnessFactor = clamp(
            roughnessFactor * mix(0.92, 1.10, gWave) + upDust,
            0.46,
            0.90
          );
        }`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        {
          // 真实 45° 木工斜角拼缝（清晰可辨的 3mm 拼角暗缝 + 横竖木框跨 45° 接缝的真实受光色差与微倒角，彻底消除“无缝一体挤压盒”！）
          vec2 cDist = uFrameHalf - abs(vFrameLocalPos.xy);
          float diagSigned = cDist.x - cDist.y;
          float diag = abs(diagSigned);
          float inCorner = step(cDist.x, 0.078) * step(cDist.y, 0.078);
          float fwMiter = max(fwidth(diag), 0.0012);
          float miterGroove = (1.0 - smoothstep(max(0.0014, fwMiter * 0.45), max(0.0044, fwMiter * 1.45), diag)) * inCorner;
          float miterBevel = smoothstep(0.0022, 0.0052, diag) * (1.0 - smoothstep(0.0052, 0.0115, diag)) * inCorner * step(0.0, diagSigned);
          float grainAniso = mix(0.92, 1.07, smoothstep(-0.003, 0.003, diagSigned));
          float railTone = mix(1.0, grainAniso, inCorner);
          reflectedLight.indirectDiffuse *= railTone * (1.0 - miterGroove * 0.88);
          reflectedLight.directDiffuse *= railTone * (1.0 - miterGroove * 0.88);
          float edgeMod = 0.82 + 0.18 * sin(vFrameLocalPos.y * 6.5 + vFrameLocalPos.x * 5.2);
          reflectedLight.directSpecular *= edgeMod;
          reflectedLight.indirectSpecular = reflectedLight.indirectSpecular * edgeMod + vec3(0.052, 0.046, 0.040) * miterBevel;

          // 顶框水平朝上面在头顶射灯下的真实掠射缎面高光（带极微弱自然落尘柔化）
          float upFace = smoothstep(0.55, 0.95, vFrameWorldNrm.y);
          reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.16, 0.145, 0.128) * upFace;
          reflectedLight.indirectSpecular += vec3(0.022, 0.020, 0.017) * upFace * edgeMod;

          // 外侧实木框立面承接紧邻亮墙的真实自上而下漫反射补光梯度（上部受顶射墙光略亮、下部渐深，呈现温润实木质地而非均质死黑板！）
          float outerSide = smoothstep(0.65, 0.96, abs(vFrameLocalNrm.x));
          float sideVertGrad = mix(0.18, 0.58, clamp(vFrameLocalPos.y / max(uFrameHalf.y, 0.01) * 0.5 + 0.5, 0.0, 1.0));
          reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(1.04, 0.98, 0.91) * sideVertGrad * outerSide;

          // 包豪斯高亮棉纸与红黄蓝色块对黑色实木内槽壁的真实间接漫反射溢色（Color Bleed！）
          if (uIsIssue > 0.5) {
            vec2 toCenter = normalize(-vFrameLocalPos.xy + vec2(1e-5));
            float innerFace = smoothstep(0.55, 0.92, dot(vFrameLocalNrm.xy, toCenter));
            if (innerFace > 0.01) {
              vec2 uvF = vFrameLocalPos.xy / (uFrameHalf * 2.0) + 0.5;
              vec3 bleedCol = vec3(0.15, 0.14, 0.12); // 米白纸基暖白溢色
              float redZone = smoothstep(0.45, 0.82, uvF.y) * (smoothstep(0.55, 0.92, uvF.x) + smoothstep(0.35, 0.08, uvF.x));
              float blueZone = smoothstep(0.55, 0.12, uvF.y) * smoothstep(0.58, 0.95, uvF.x);
              float yelZone = smoothstep(0.28, 0.02, uvF.y) * exp(-pow((uvF.x - 0.38) / 0.18, 2.0));
              bleedCol += vec3(0.14, 0.025, 0.020) * redZone + vec3(0.020, 0.055, 0.14) * blueZone + vec3(0.13, 0.10, 0.02) * yelZone;
              reflectedLight.indirectDiffuse += bleedCol * innerFace * 0.26;
            }
          }
        }`
      );
  };
  frameMat.customProgramCacheKey = () => `gallery-wood-frame-v9-${keyTag}`;
  return frameMat;
}

function buildMiteredBeveledFrame(frameWidth, frameHeight, border, totalDepth, frameMat) {
  const group = new THREE.Group();
  const bevel = 0.0024;
  const gap = 0.0018; // 1.8mm 真实 45° 斜拼倒角微缝
  const hw = frameWidth * 0.5;
  const hh = frameHeight * 0.5;
  const iw = hw - border;
  const ih = hh - border;
  const extrudeOpts = {
    depth: totalDepth - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: 0,
    bevelSegments: 3,
  };

  function makeRail(pts, isVertical) {
    const s = new THREE.Shape();
    s.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
    s.closePath();
    const geom = new THREE.ExtrudeGeometry(s, extrudeOpts);
    geom.computeVertexNormals();

    // 按真实木材加工纹理方向重投影全顶点 UV：
    // frame_albedo.jpg 木纹沿 U 轴水平延伸 -> 水平框条 U 沿 X、竖向框条 U 沿 Y（包含正面、倒角与全部外侧/内侧立面！）
    const posAttr = geom.attributes.position;
    const nrmAttr = geom.attributes.normal;
    const uvAttr = geom.attributes.uv;
    for (let i = 0; i < posAttr.count; i++) {
      const px = posAttr.getX(i);
      const py = posAttr.getY(i);
      const pz = posAttr.getZ(i);
      const nx = Math.abs(nrmAttr.getX(i));
      const ny = Math.abs(nrmAttr.getY(i));
      const nz = Math.abs(nrmAttr.getZ(i));
      let u;
      let v;
      if (isVertical) {
        u = py * 1.15;
        v = (nz >= nx ? px : pz) * 1.15;
      } else {
        u = px * 1.15;
        v = (nz >= ny ? py : pz) * 1.15;
      }
      uvAttr.setXY(i, u, v);
    }
    uvAttr.needsUpdate = true;

    const mesh = new THREE.Mesh(geom, frameMat);
    mesh.position.z = -(totalDepth - bevel * 2) * 0.5;
    return mesh;
  }

  const topRail = makeRail([[-hw + gap, hh], [hw - gap, hh], [iw - gap, ih], [-iw + gap, ih]], false);
  const botRail = makeRail([[-iw + gap, -ih], [iw - gap, -ih], [hw - gap, -hh], [-hw + gap, -hh]], false);
  const leftRail = makeRail([[-hw, -hh + gap], [-iw, -ih + gap], [-iw, ih - gap], [-hw, hh - gap]], true);
  const rightRail = makeRail([[iw, -ih + gap], [hw, -hh + gap], [hw, hh - gap], [iw, ih - gap]], true);
  group.add(topRail, botRail, leftRail, rightRail);

  return { group, mesh: rightRail, hitParts: [topRail, botRail, leftRail, rightRail] };
}

/**
 * 绘制实体美术馆墙面展签板（严格遵循上方画框 3 档浓重投影内的能量守恒：绝无发光白字或高光亮边！）
 */
function drawPlaqueCanvas(canvas) {
  const g=canvas.getContext('2d');
  g.fillStyle='#ebe8dd'; g.fillRect(0,0,canvas.width,canvas.height);
  g.fillStyle='#252521'; g.font='600 72px "Microsoft YaHei",sans-serif';
  g.fillText('C11',42,101); g.fillText('包豪斯',236,101);
}

function drawCuratorialPanelCanvas(canvas, issue) {
  const W = canvas.width;
  const H = canvas.height;
  const ctx = canvas.getContext('2d');

  // 暖石灰无酸美术馆棉纸底色（自带极克制的纤维微杂点）
  ctx.fillStyle = '#8b857b';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 3600; i++) {
    const px = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1) * W;
    const py = Math.abs((Math.sin(i * 78.233) * 24634.6345) % 1) * H;
    ctx.fillStyle = (i & 1) ? 'rgba(255,250,240,0.032)' : 'rgba(20,18,16,0.036)';
    ctx.fillRect(px, py, 2, 2);
  }

  // 极细微的包豪斯出版网格参考线（低对比度印刷灰）
  ctx.strokeStyle = 'rgba(24, 23, 21, 0.055)';
  ctx.lineWidth = 1.5;
  for (let x = 140; x < W; x += 140) {
    ctx.beginPath();
    ctx.moveTo(x, 68);
    ctx.lineTo(x, H - 68);
    ctx.stroke();
  }
  for (let y = 120; y < H; y += 120) {
    ctx.beginPath();
    ctx.moveTo(76, y);
    ctx.lineTo(W - 76, y);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(22, 22, 20, 0.22)';
  ctx.fillRect(88, 128, W - 176, 2);

  const swColors = ['#A82E30', '#B3901E', '#20457A', '#17181A'];
  swColors.forEach((hex, idx) => {
    ctx.fillStyle = hex;
    ctx.fillRect(88 + idx * 34, 86, 22, 12);
  });

  const sans = '"Noto Sans SC", "Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
  const mono = '"JetBrains Mono", "IBM Plex Mono", ui-monospace, Menlo, monospace';

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  ctx.font = `500 26px ${mono}`;
  ctx.fillStyle = '#383632';
  ctx.fillText('EXHIBITION NOTES  ·  NO. 01', 250, 99);

  ctx.font = `600 66px ${sans}`;
  ctx.fillStyle = '#18181a';
  ctx.fillText('审美笔记', 88, 250);

  ctx.font = `400 34px ${mono}`;
  ctx.fillStyle = '#34322f';
  ctx.fillText(`${issue.posterTitle}  /  ${issue.date}`, 88, 314);

  ctx.font = `500 38px ${sans}`;
  ctx.fillStyle = '#22211f';
  ctx.fillText(issue.theme, 88, 412);

  ctx.font = `400 28px ${sans}`;
  ctx.fillStyle = '#363430';
  ctx.fillText('面积分出主次，红黄蓝进格线才不散成一盘贴纸。', 88, 476);
  ctx.fillText('从一张当代构成帧切入，回看魏玛 1919 百年谱系。', 88, 526);

  ctx.fillStyle = 'rgba(22, 22, 20, 0.18)';
  ctx.fillRect(88, H - 150, W - 176, 1.5);

  ctx.font = `400 22px ${mono}`;
  ctx.fillStyle = '#423f3a';
  ctx.fillText('CURATED ARCHIVE  ·  ISSUE 01 ON VIEW  ·  RIGHT GALLERY WALL', 88, H - 96);
}

/**
 * 创建海报棉质艺术微喷纸 PBR 材质
 * - 物理 4.5cm 顶框内沿定向实影 + 双灯渐柔半影
 * - 310g 细纹无酸棉纸微起伏张力与纸面齿纹纤维（彻底告别死平矢量位图感！）
 */
function createPosterPaperMaterial(posterTex, paperNormalTex) {
  paperNormalTex.repeat.set(4.5, 2.6);
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xf6f3ec),
    map: posterTex,
    normalMap: paperNormalTex,
    normalScale: new THREE.Vector2(0.34, 0.34),
    roughness: 0.90,
    metalness: 0.0,
    envMapIntensity: 0.12,
  });

  const uniforms = {
    uViewFocus: { value: 0.0 },
  };
  mat.userData.uniforms = uniforms;

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uViewFocus;`)
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        {
          float paperLum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          float inkDensity = 1.0 - smoothstep(0.42, 0.78, paperLum);
          // 细微棉纸纤维与油墨光泽微差
          float tooth = fract(sin(dot(floor(vMapUv * vec2(720.0, 405.0)), vec2(12.9898, 78.233))) * 43758.5453);
          roughnessFactor = clamp(mix(0.94, 0.46, inkDensity) + (tooth - 0.5) * 0.05, 0.38, 0.96);
        }`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        {
          float distTop = 1.0 - vMapUv.y;
          float distBot = vMapUv.y;
          float distL = vMapUv.x;
          float distR = 1.0 - vMapUv.x;

          float topUmbra = mix(0.15, 1.0, smoothstep(0.010, 0.036, distTop));
          float topPenumbra = mix(0.52, 1.0, smoothstep(0.022, 0.095, distTop));
          // 主射灯从左上方斜射（外框投影向右下方延伸）：左框内沿落影更深，受直射的右框内沿仅保留极细环境暗缝！
          float sideLipL = mix(0.42, 1.0, smoothstep(0.005, 0.036, distL));
          float sideLipR = mix(0.84, 1.0, smoothstep(0.002, 0.012, distR));
          float botLip = mix(0.76, 1.0, smoothstep(0.002, 0.018, distBot));
          float rabbetShadow = mix(topUmbra * topPenumbra * sideLipL * sideLipR * botLip, 1.0, 0.08 * clamp(uViewFocus, 0.0, 1.0));

          float vertGrad = mix(0.58, 1.10, smoothstep(0.0, 0.90, vMapUv.y));
          float horizBell = mix(0.82, 1.06, exp(-pow((vMapUv.x - 0.5) / 0.46, 2.0)));
          vec3 galleryIrrad = vec3(0.76, 0.72, 0.67) * vertGrad * horizBell;
          vec3 focusedIrrad = vec3(0.84, 0.82, 0.79) * mix(0.91, 1.02, smoothstep(0.0, 0.88, vMapUv.y));
          vec3 paperIrrad = mix(galleryIrrad, focusedIrrad, clamp(uViewFocus, 0.0, 1.0));

          // 3.4m 大幅无酸棉纸真实的微弱装裱张力波纹（消除数学平展贴图感！）
          float paperRipple = 1.0
            + 0.028 * sin(vMapUv.x * 3.14159) * sin(vMapUv.y * 3.14159)
            + 0.014 * sin(vMapUv.x * 11.4 + vMapUv.y * 2.8) * cos(vMapUv.y * 7.2 - vMapUv.x * 1.9);
          float microFiber = 0.985 + 0.030 * fract(sin(dot(floor(vMapUv * vec2(840.0, 470.0)), vec2(91.7, 37.3))) * 43758.5453);

          reflectedLight.directDiffuse = vec3(0.0);
          reflectedLight.indirectDiffuse = diffuseColor.rgb * paperIrrad * rabbetShadow * paperRipple * microFiber;
          reflectedLight.directSpecular *= (0.85 * rabbetShadow);
          reflectedLight.indirectSpecular *= 0.38;
        }`
      );
  };
  mat.customProgramCacheKey = () => 'gallery-poster-paper-v9';
  return mat;
}

/**
 * 创建严格物理一致的 NormalBlending 光追博物馆防眩玻璃材质（Optium Museum Acrylic）
 * - 彻底移除不存在的虚拟“白色轨道灯带与大圆柔光箱光斑”！
 * - 真实映出对侧昏暗弧形灰泥墙、对侧策展框微弱剪影、天花深暗灯槽与精确位置的小尺寸真实开启灯头微亮点！
 * - 当观众点击画作并转正至 0° 垂直凝视时，Schlick Fresnel 自然收敛至 ~0.8%，画面极致通透！
 */
function createRaytracedMuseumGlazingMaterial({
  side,
  textures,
  oppositeFrameTheta = 0.4889,
  oppositeFrameHalfW = 1.08,
  oppositeFrameHalfH = 0.71,
  reflLamps = [],
}) {
  const isOuter = side === 'outer';
  const MAX_REFL_LAMPS = 4;
  const lampPosArr = [];
  const lampDirArr = [];
  for (let i = 0; i < MAX_REFL_LAMPS; i++) {
    const l = reflLamps[i];
    if (l) {
      lampPosArr.push(new THREE.Vector4(l.pos.x, l.pos.y, l.pos.z, l.glow));
      lampDirArr.push(new THREE.Vector3(l.dir.x, l.dir.y, l.dir.z));
    } else {
      lampPosArr.push(new THREE.Vector4(0, -999, 0, 0));
      lampDirArr.push(new THREE.Vector3(0, -1, 0));
    }
  }

  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.NormalBlending,
    uniforms: {
      uOppDirectLM: { value: isOuter ? textures.baked.innerDirect : textures.baked.outerDirect },
      uOppIndirectLM: { value: isOuter ? textures.baked.innerIndirect : textures.baked.outerIndirect },
      uCeilLM: { value: textures.baked.ceilingIndirect },
      uWallAlbedo: { value: textures.wall.albedo },
      uOppRadius: { value: isOuter ? ARCH.innerRadius : ARCH.outerRadius },
      uThetaMin: { value: ARCH.thetaMin },
      uThetaMax: { value: ARCH.thetaMax },
      uWallHeight: { value: ARCH.wallHeight },
      uOppFrameTheta: { value: oppositeFrameTheta },
      uOppFrameHalfW: { value: oppositeFrameHalfW },
      uOppFrameHalfH: { value: oppositeFrameHalfH },
      uReflLamps: { value: lampPosArr },
      uReflLampDirs: { value: lampDirArr },
      uReflLampCount: { value: Math.min(reflLamps.length, MAX_REFL_LAMPS) },
      uOpacityScale: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform sampler2D uOppDirectLM;
      uniform sampler2D uOppIndirectLM;
      uniform sampler2D uCeilLM;
      uniform sampler2D uWallAlbedo;
      uniform float uOppRadius;
      uniform float uThetaMin;
      uniform float uThetaMax;
      uniform float uWallHeight;
      uniform float uOppFrameTheta;
      uniform float uOppFrameHalfW;
      uniform float uOppFrameHalfH;
      uniform vec4 uReflLamps[${MAX_REFL_LAMPS}];
      uniform vec3 uReflLampDirs[${MAX_REFL_LAMPS}];
      uniform int uReflLampCount;
      uniform float uOpacityScale;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        // 真实大幅博物馆浮法/防眩亚克力极细腻的微米级面形起伏
        vec3 N = normalize(vWorldNormal + vec3(
          sin(vUv.x * 4.4 + vUv.y * 1.2) * 0.0055,
          cos(vUv.y * 4.0 - vUv.x * 0.9) * 0.0050,
          0.0
        ));
        float ndv = clamp(dot(N, V), 0.0, 1.0);

        // 克制真实的 Optium 博物馆防眩镀膜 Fresnel（0° ~0.8%，60° ~5.2%，78° ~13%——微提暗部黑位而不泛白起雾！）
        float fBase = 0.008 + 0.20 * pow(1.0 - ndv, 3.25);
        float alpha = clamp(fBase * uOpacityScale, 0.0, 0.24);

        vec3 R = reflect(-V, N);
        vec3 reflCol = vec3(0.022, 0.024, 0.027);

        float a = R.x * R.x + R.z * R.z;
        float b = 2.0 * (vWorldPos.x * R.x + vWorldPos.z * R.z);
        float c = (vWorldPos.x * vWorldPos.x + vWorldPos.z * vWorldPos.z) - uOppRadius * uOppRadius;
        float disc = b * b - 4.0 * a * c;

        float tWall = 1e9;
        if (disc >= 0.0 && a > 1e-6) {
          float sq = sqrt(disc);
          float t1 = (-b - sq) / (2.0 * a);
          float t2 = (-b + sq) / (2.0 * a);
          if (t1 > 0.15) tWall = t1;
          else if (t2 > 0.15) tWall = t2;
        }

        float tCeil = (R.y > 0.005) ? ((uWallHeight - vWorldPos.y) / R.y) : 1e9;
        float tFloor = (R.y < -0.005) ? (-vWorldPos.y / R.y) : 1e9;

        if (tCeil < tWall && tCeil < tFloor && tCeil < 45.0) {
          vec3 hit = vWorldPos + R * tCeil;
          float hTh = atan(-hit.z, hit.x);
          float hR = length(hit.xz);
          vec2 cUv = vec2(
            clamp((hTh - uThetaMin) / (uThetaMax - uThetaMin), 0.001, 0.999),
            clamp((hR - ${ (galleryRadius-2.5).toFixed(2) }) / 5.0, 0.002, 0.998)
          );
          vec3 cLight = pow(texture2D(uCeilLM, cUv).rgb, vec3(2.2)) * 1.2;
          reflCol = vec3(0.11, 0.115, 0.125) * cLight * 1.9;
          // 真实顶面嵌入式暗轨槽（深灰暗凹槽，绝非虚假发光白色灯带！）
          float dTrIn = abs(hR - ${TRACK_R_INNER.toFixed(2)});
          float dTrOut = abs(hR - ${TRACK_R_OUTER.toFixed(2)});
          float recessMask = smoothstep(0.085, 0.055, min(dTrIn, dTrOut));
          reflCol *= mix(1.0, 0.34, recessMask);
        } else if (tWall < tFloor && tWall < 45.0) {
          vec3 hit = vWorldPos + R * tWall;
          if (hit.y >= 0.0 && hit.y <= uWallHeight) {
            float hTh = atan(-hit.z, hit.x);
            vec2 wUv = vec2(
              clamp((hTh - uThetaMin) / (uThetaMax - uThetaMin), 0.001, 0.999),
              clamp(hit.y / uWallHeight, 0.002, 0.998)
            );
            vec3 wDir = pow(texture2D(uOppDirectLM, wUv).rgb, vec3(2.2)) * 3.2;
            vec3 wInd = pow(texture2D(uOppIndirectLM, wUv).rgb, vec3(2.2)) * 1.2;
            vec3 wAlb = texture2D(uWallAlbedo, vec2(hTh * uOppRadius * 0.42, hit.y * 0.42)).rgb;
            float wl = dot(wAlb, vec3(0.299, 0.587, 0.114));
            wAlb = mix(vec3(wl), wAlb, 0.25);
            reflCol = wAlb * (wDir * 1.9 + wInd * 2.3) + vec3(0.016, 0.018, 0.021);

            // 若反射命中的是对侧策展框，呈现出深色框剪影与极微弱的排版标题亮影
            float fArcD = abs((hTh - uOppFrameTheta) * uOppRadius);
            float fYD = hit.y - 2.18;
            if (fArcD < uOppFrameHalfW && abs(fYD) < uOppFrameHalfH) {
              reflCol *= 0.44;
              if (abs(fYD - 0.16) < 0.18 && fArcD < uOppFrameHalfW * 0.65) {
                reflCol += vec3(0.032, 0.031, 0.029);
              }
            }
          }
        } else if (tFloor < 45.0) {
          reflCol = vec3(0.030, 0.031, 0.033);
        }

        // 仅在反射射线真正掠过实际点亮灯头开口且处于防眩筒张角内时，映出极小克制的真实点状微光
        for (int i = 0; i < ${MAX_REFL_LAMPS}; i++) {
          if (i >= uReflLampCount) break;
          vec3 toL = uReflLamps[i].xyz - vWorldPos;
          float proj = dot(toL, R);
          if (proj > 0.4) {
            vec3 perp = toL - R * proj;
            float angDist = length(perp) / proj;
            float snootVis = smoothstep(0.20, 0.65, dot(-R, uReflLampDirs[i]));
            float pin = exp(-pow(angDist / 0.014, 2.0)) * snootVis * uReflLamps[i].w;
            reflCol += vec3(1.5, 1.32, 1.08) * pin;
          }
        }

        // 博物馆 AR 防眩镀膜极微弱的冷绿/蓝灰偏色（斜角才可细察）
        vec3 arCoatTint = mix(vec3(1.0), vec3(0.90, 1.04, 1.01), smoothstep(0.30, 0.85, 1.0 - ndv));
        gl_FragColor = vec4(reflCol * arCoatTint, alpha);
      }
    `,
  });
}

/**
 * 构建已刊画框组件（16:9 原图零裁切 + 45° 清晰拼角木框 + 4.5cm 顶框内沿投影 + NormalBlending 光追防眩玻璃 + 实装展签）
 */
/**
 * 创建真实实时平面镜面反射博物馆防眩玻璃材质（真实映出对侧弧墙、对侧画作与真实开启灯头！）
 * - 100% 物理光学一致：右墙包豪斯玻璃实时映出左墙弧面/策展展板/顶灯；左墙策展玻璃实时映出右墙红黄蓝包豪斯画作！
 * - 当观众点击画作转正至 0° 垂直凝视时，Schlick Fresnel 自然收敛至 ~1.0% 且 uOpacityScale 淡退，画面极致通透！
 */
function createPlanarMirrorGlazingMaterial({ planarTexture, planarMatrixUniform, gain = 1.65, arTint = [0.91, 1.04, 1.01] }) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.NormalBlending,
    uniforms: {
      uGlassRefl: { value: planarTexture },
      uGlassReflMatrix: planarMatrixUniform,
      uReflGain: { value: gain },
      uArTint: { value: new THREE.Vector3(arTint[0], arTint[1], arTint[2]) },
      uOpacityScale: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform sampler2D uGlassRefl;
      uniform mat4 uGlassReflMatrix;
      uniform float uReflGain;
      uniform vec3 uArTint;
      uniform float uOpacityScale;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        // 真实 3.4m 大尺幅超白低铁浮法博物馆玻璃：微米级细腻面形波纹（绝不把锐利镜面倒影糊成中粗糙度雾斑！）
        vec2 waveOff = vec2(
          sin(vUv.x * 4.8 + vUv.y * 1.4) * 0.0014 + cos(vUv.x * 13.5 - vUv.y * 5.2) * 0.0006,
          cos(vUv.y * 4.2 - vUv.x * 1.1) * 0.0011 + sin(vUv.y * 11.8 + vUv.x * 4.6) * 0.0005
        );
        vec3 N = normalize(vWorldNormal + vec3(waveOff.x * 1.6, waveOff.y * 1.6, 0.0));
        float ndv = clamp(dot(N, V), 0.0, 1.0);

        // 真实 Optium 防眩镀膜博物馆玻璃 Schlick Fresnel（低反射率 ~1.0%–14%，斜角清晰锐利映出对侧墙面微影而不把深黑墨柱洗白成灰！）
        float grazing = pow(1.0 - ndv, 3.0);
        float fBase = 0.010 + 0.24 * grazing;
        float alpha = clamp(fBase * uOpacityScale, 0.0, 0.24);

        vec4 clipP = uGlassReflMatrix * vec4(vWorldPos, 1.0);
        vec2 reflUv = (clipP.xy / max(clipP.w, 0.0001)) * 0.5 + 0.5 + waveOff;
        // Filter only the reflected image. Keep the print and frame at native resolution.
        vec2 px = 0.62 / vec2(textureSize(uGlassRefl, 0));
        vec2 uv = clamp(reflUv, vec2(0.006), vec2(0.994));
        vec3 reflCol = 0.25 * (
          texture2D(uGlassRefl, uv + px).rgb + texture2D(uGlassRefl, uv - px).rgb +
          texture2D(uGlassRefl, uv + vec2(px.x,-px.y)).rgb +
          texture2D(uGlassRefl, uv + vec2(-px.x,px.y)).rgb
        );
        float wallBand = exp(-pow((vUv.y - (0.56 - vUv.x * 0.14)) / 0.34, 2.0));
        float upperTrackGlint = exp(-pow((vUv.y - (0.86 - vUv.x * 0.08)) / 0.09, 2.0)) * (0.45 + 0.55 * sin(vUv.x * 7.5 + 0.8));
        vec3 roomAmbientRefl = (
          vec3(0.036, 0.034, 0.032) * (0.45 + 0.65 * wallBand)
          + vec3(0.032, 0.031, 0.030) * upperTrackGlint
        ) * smoothstep(0.18, 0.78, 1.0 - ndv);
        vec3 tint = mix(vec3(1.0), uArTint, smoothstep(0.18, 0.76, 1.0 - ndv));
        vec3 outCol = (reflCol * (uReflGain * 1.85) + roomAmbientRefl) * tint;
        gl_FragColor = vec4(outCol, alpha);
      }
    `,
  });
}

function buildIssueExhibit(issue, theta, side, maxAnisotropy, textureLoader, textures, onTextureReady, reflLamps = [], glassPlanar = null) {
  const mountR = computeFrameMountRadius(side, FRAME_W, ARCH.frameDepth);
  const group = new THREE.Group();
  group.position.set(
    mountR * Math.cos(theta),
    ARCH.frameCenterY,
    -mountR * Math.sin(theta)
  );
  group.rotation.y = computeWallRotationY(side, theta);

  const mountMat = new THREE.MeshStandardMaterial({
    color: 0x0a0a0c,
    roughness: 0.92,
    metalness: 0.08,
  });
  const mountW = side === 'inner' ? FRAME_W * 0.62 : FRAME_W - 0.34;
  const mountD = side === 'inner' ? 0.08 : 0.14;
  const mountMesh = new THREE.Mesh(
    new THREE.BoxGeometry(mountW, FRAME_H - 0.22, mountD),
    mountMat
  );
  mountMesh.position.z = -(ARCH.frameDepth * 0.5 + mountD * 0.5 - 0.01);
  group.add(mountMesh);

  const backingMesh = new THREE.Mesh(
    new THREE.BoxGeometry(FRAME_W - 0.016, FRAME_H - 0.016, ARCH.frameDepth - 0.016),
    new THREE.MeshStandardMaterial({ color: 0x121214, roughness: 0.9 })
  );
  backingMesh.position.z = -0.008;
  group.add(backingMesh);

  // 45° 真实拼角哑光黑胡桃实木倒角画框（略提胡桃木纹法线深度，外侧立面清晰呈现实木纹理而非死黑块！）
  const frameMat = enhanceWoodFrameMaterial(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x4b443e),
      map: textures.frame.albedo,
      normalMap: textures.frame.normal,
      normalScale: new THREE.Vector2(0.46, 0.46),
      roughnessMap: textures.frame.roughness,
      roughness: 0.56,
      metalness: 0.07,
      envMapIntensity: 0.84,
    }),
    FRAME_W,
    FRAME_H,
    'issue'
  );
  const frameDepthWithLip = ARCH.frameDepth + 0.030;
  const miteredFrame = buildMiteredBeveledFrame(
    FRAME_W,
    FRAME_H,
    ARCH.frameBorder,
    frameDepthWithLip,
    frameMat
  );
  miteredFrame.group.position.z = 0.015;
  group.add(miteredFrame.group);

  // 完整 16:9 艺术微喷棉纸海报
  const posterTex = textureLoader.load(issue.posterFull, onTextureReady, undefined, () => {
    // Preserve a readable print even if the full-size asset is unavailable.
    textureLoader.load(issue.posterPreview, preview => {
      posterTex.image = preview.image;
      posterTex.needsUpdate = true;
      onTextureReady();
    }, undefined, onTextureReady);
  });
  posterTex.colorSpace = THREE.SRGBColorSpace;
  posterTex.anisotropy = maxAnisotropy;
  posterTex.minFilter = THREE.LinearMipmapLinearFilter;
  posterTex.magFilter = THREE.LinearFilter;

  const posterMat = createPosterPaperMaterial(posterTex, textures.paper.normal);
  const posterMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(ARCH.posterWidth + 0.004, ARCH.posterHeight + 0.004),
    posterMat
  );
  posterMesh.position.z = ARCH.frameDepth * 0.5 - 0.006;
  posterMesh.userData = { issueId: issue.id, interactive: true, wallSide: side };
  group.add(posterMesh);

  // 真实实时平面镜面反射博物馆玻璃（细腻克制的 1024px 超清真实倒影：对侧弧墙、门洞与地面微影清晰可辨且绝不发白遮画！）
  const glazingMat = glassPlanar
    ? createPlanarMirrorGlazingMaterial({
        planarTexture: glassPlanar.texture,
        planarMatrixUniform: glassPlanar.matrixUniform,
        gain: .325,
        arTint: [0.90, 1.04, 1.02],
      })
    : createRaytracedMuseumGlazingMaterial({
        side,
        textures,
        oppositeFrameTheta: ARCH.slotStartDeg * DEG + 0.56 * (ARCH.slotSpacing / ARCH.centerRadius),
        oppositeFrameHalfW: 1.08,
        oppositeFrameHalfH: 0.71,
        reflLamps,
      });
  const glazingMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(ARCH.posterWidth + 0.004, ARCH.posterHeight + 0.004),
    glazingMat
  );
  glazingMesh.position.z = ARCH.frameDepth * 0.5 + 0.011;
  glazingMesh.renderOrder = 2;
  group.add(glazingMesh);

  // 15mm 厚哑光深岩灰阳极铝展签板（2.5K 超清排版字体，彻底消除近景展签文字与海报眉题的清晰度落差！）
  const plaqueCanvas = document.createElement('canvas');
  plaqueCanvas.width = 960;
  plaqueCanvas.height = 152;
  drawPlaqueCanvas(plaqueCanvas, issue, false);

  const plaqueTex = new THREE.CanvasTexture(plaqueCanvas);
  plaqueTex.colorSpace = THREE.SRGBColorSpace;
  plaqueTex.anisotropy = maxAnisotropy;
  plaqueTex.minFilter = THREE.LinearMipmapLinearFilter;
  plaqueTex.magFilter = THREE.LinearFilter;

  const plaqueW = 1.12;
  const plaqueH = plaqueW * (plaqueCanvas.height / plaqueCanvas.width);
  const plaqueThick = 0.015;
  const plaqueYOffset = -FRAME_H * 0.5 - 0.145 - plaqueH * 0.5;

  // 严格阻断直射 SpotLight 穿透画框：3 档深影内展签文字严格服从阴影照度守恒，15mm 实体厚边保留微弱侧缘立体捕光！
  function maskInFrameUmbra(mat, tag, edgeKind = 'face') {
    const fresAmt = edgeKind === 'top' ? '0.010' : edgeKind === 'side' ? '0.052' : '0.032';
    const diffCol = edgeKind === 'top' ? 'vec3(0.16, 0.155, 0.15)' : edgeKind === 'side' ? 'vec3(0.42, 0.40, 0.38)' : 'vec3(0.56, 0.55, 0.51)';
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        {
          vec3 pV = normalize(geometryViewDir);
          float pNdv = clamp(dot(normal, pV), 0.0, 1.0);
          float pFresnel = pow(1.0 - pNdv, 3.6) * ${fresAmt};
          reflectedLight.directDiffuse = vec3(0.0);
          reflectedLight.directSpecular = vec3(0.0);
          reflectedLight.indirectDiffuse = diffuseColor.rgb * ${diffCol};
          reflectedLight.indirectSpecular = reflectedLight.indirectSpecular * 0.06 + vec3(pFresnel * 0.94, pFresnel * 0.95, pFresnel * 0.98);
        }`
      );
    };
    mat.customProgramCacheKey = () => `gallery-plaque-umbra-v15-${tag}`;
    return mat;
  }

  const plaqueSideMat = maskInFrameUmbra(
    new THREE.MeshStandardMaterial({
      color: 0x242529,
      roughness: 0.66,
      metalness: 0.18,
      envMapIntensity: 0.10,
      transparent: true,
      opacity: 1.0,
    }),
    'side',
    'side'
  );
  const plaqueTopMat = maskInFrameUmbra(
    new THREE.MeshStandardMaterial({
      color: 0x0c0d0f,
      roughness: 0.94,
      metalness: 0.03,
      envMapIntensity: 0.02,
      transparent: true,
      opacity: 1.0,
    }),
    'top',
    'top'
  );
  const plaqueFaceMat = maskInFrameUmbra(
    new THREE.MeshStandardMaterial({
      map: plaqueTex,
      roughness: 0.84,
      metalness: 0.04,
      envMapIntensity: 0.05,
      transparent: true,
      opacity: 1.0,
    }),
    'face',
    'face'
  );
  const plaqueGroup = new THREE.Group();
  plaqueGroup.position.set(0, plaqueYOffset, ARCH.frameDepth * 0.5 - 0.033);

  const plaqueBox = new THREE.Mesh(
    new THREE.BoxGeometry(plaqueW, plaqueH, plaqueThick),
    [plaqueSideMat, plaqueSideMat, plaqueTopMat, plaqueSideMat, plaqueFaceMat, plaqueSideMat]
  );
  plaqueBox.userData = { issueId: issue.id, interactive: true, wallSide: side };
  plaqueGroup.add(plaqueBox);

  // 四角氧化暗古铜实装微钉帽（严格服从 3 档阴影照度，绝不发亮抢光！）
  const pinMat = maskInFrameUmbra(
    new THREE.MeshStandardMaterial({
      color: 0x242220,
      roughness: 0.62,
      metalness: 0.32,
      envMapIntensity: 0.12,
      transparent: true,
      opacity: 1.0,
    }),
    'pin'
  );
  const pinGeo = new THREE.CylinderGeometry(0.0085, 0.0085, 0.006, 14);
  const pxOff = plaqueW * 0.5 - 0.026;
  const pyOff = plaqueH * 0.5 - 0.024;
  for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const pin = new THREE.Mesh(pinGeo, pinMat);
    pin.rotation.x = Math.PI * 0.5;
    pin.position.set(sx * pxOff, sy * pyOff, plaqueThick * 0.5 + 0.0022);
    plaqueGroup.add(pin);
  }

  group.add(plaqueGroup);

  const hitW = FRAME_W + 0.16;
  const hitH = FRAME_H + 0.18 + plaqueH;
  const hitMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(hitW, hitH),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.set(0, -(0.16 + plaqueH) * 0.5, ARCH.frameDepth * 0.5 + 0.025);
  hitMesh.userData = { issueId: issue.id, interactive: true, wallSide: side };
  group.add(hitMesh);

  return {
    type: 'issue',
    side,
    issue,
    theta,
    group,
    frameMesh: miteredFrame.mesh,
    frameHitParts: miteredFrame.hitParts,
    posterMesh,
    glazingMesh,
    posterTex,
    glazingMat,
    plaqueGroup,
    plaqueMesh: plaqueBox,
    plaqueCanvas,
    plaqueTex,
    plaqueMat: plaqueFaceMat,
    plaqueSideMat,
    plaqueTopMat,
    plaquePinMat: pinMat,
    posterMat,
    frameMat,
    hitMesh,
    frameWidth: FRAME_W,
    frameHeight: FRAME_H,
    worldNormal: computeWallNormal(side, theta),
    worldCenter: group.position.clone(),
    lastCompactMode: false,
    setPlaqueOpacity(alpha) {
      const a = clamp(alpha, 0, 1);
      plaqueFaceMat.opacity = a;
      plaqueSideMat.opacity = a;
      plaqueTopMat.opacity = a;
      pinMat.opacity = a;
      plaqueGroup.visible = a > 0.01;
    },
    redrawPlaque(isCompactPortrait) {
      drawPlaqueCanvas(plaqueCanvas, issue, isCompactPortrait);
      plaqueTex.needsUpdate = true;
      this.lastCompactMode = isCompactPortrait;
    },
  };
}

/**
 * 构建左墙真实美术馆策展前言版面（45° 实木拼角框 + 无酸卡纸排版 + 顶框内沿投影 + NormalBlending 光追玻璃）
 */
function buildCuratorialIntroFrame(theta, side, issue, maxAnisotropy, textures, { width = 2.08, aspect = 1.55, reflLamps = [], glassPlanar = null } = {}) {
  const height = width / aspect;
  const border = 0.038;
  const depth = 0.056;
  const frameWidth = width + 2 * border;
  const frameHeight = height + 2 * border;
  const radius = computeFrameMountRadius(side, frameWidth, depth);

  const group = new THREE.Group();
  group.position.set(
    radius * Math.cos(theta),
    ARCH.frameCenterY,
    -radius * Math.sin(theta)
  );
  group.rotation.y = computeWallRotationY(side, theta);

  const mountD = side === 'inner' ? 0.058 : 0.085;
  const mountMesh = new THREE.Mesh(
    new THREE.BoxGeometry(frameWidth * 0.56, frameHeight - 0.16, mountD),
    new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.92 })
  );
  mountMesh.position.z = -(depth * 0.5 + mountD * 0.5 - 0.01);
  group.add(mountMesh);

  const frameMat = enhanceWoodFrameMaterial(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x36332f),
      map: textures.frame.albedo,
      normalMap: textures.frame.normal,
      normalScale: new THREE.Vector2(0.24, 0.24),
      roughnessMap: textures.frame.roughness,
      roughness: 0.72,
      metalness: 0.04,
      envMapIntensity: 0.45,
    }),
    frameWidth,
    frameHeight,
    'curatorial'
  );

  const backingMesh = new THREE.Mesh(
    new THREE.BoxGeometry(frameWidth - 0.014, frameHeight - 0.014, depth - 0.014),
    new THREE.MeshStandardMaterial({ color: 0x121214, roughness: 0.92 })
  );
  backingMesh.position.z = -0.007;
  group.add(backingMesh);

  const rails = buildMiteredBeveledFrame(frameWidth, frameHeight, border, depth + 0.022, frameMat);
  rails.group.position.z = 0.011;
  group.add(rails.group);

  const panelCanvas = document.createElement('canvas');
  panelCanvas.width = 2048;
  panelCanvas.height = 1320;
  const pCtxScale = panelCanvas.getContext('2d');
  pCtxScale.scale(2048 / 1240, 1320 / 800);
  drawCuratorialPanelCanvas({ width: 1240, height: 800, getContext: () => pCtxScale }, issue);
  const panelTex = new THREE.CanvasTexture(panelCanvas);
  panelTex.colorSpace = THREE.SRGBColorSpace;
  panelTex.anisotropy = maxAnisotropy;
  panelTex.minFilter = THREE.LinearMipmapLinearFilter;
  panelTex.magFilter = THREE.LinearFilter;

  const panelMat = new THREE.MeshStandardMaterial({
    map: panelTex,
    normalMap: textures.paper.normal,
    normalScale: new THREE.Vector2(0.12, 0.12),
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.12,
  });
  panelMat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
      {
        float dTop = 1.0 - vMapUv.y;
        float topLip = mix(0.24, 1.0, smoothstep(0.010, 0.038, dTop)) * mix(0.64, 1.0, smoothstep(0.022, 0.095, dTop));
        float sideLip = smoothstep(0.0, 0.028, vMapUv.x) * smoothstep(0.0, 0.028, 1.0 - vMapUv.x);
        // 明显的自上而下顶射光照度梯度（消除“平直贴图展板”感）
        float vertSpot = mix(0.46, 1.24, smoothstep(0.0, 0.86, vMapUv.y));
        float horizSpot = mix(0.78, 1.08, exp(-pow((vMapUv.x - 0.5) / 0.46, 2.0)));
        reflectedLight.directDiffuse = vec3(0.0);
        reflectedLight.indirectDiffuse = diffuseColor.rgb * vec3(0.80, 0.77, 0.73) * vertSpot * horizSpot * topLip * mix(0.64, 1.0, sideLip);
      }`
    );
  };
  panelMat.customProgramCacheKey = () => 'gallery-curatorial-panel-v5';

  const panelMesh = new THREE.Mesh(new THREE.PlaneGeometry(width + 0.004, height + 0.004), panelMat);
  panelMesh.position.z = depth * 0.5 - 0.006;
  panelMesh.userData = { wallSide: side };
  group.add(panelMesh);

  // 配备真实实时平面镜面反射博物馆玻璃（大倾角清晰映出对侧弧墙、包豪斯画作暖红微影与远端亮厅！）
  const glazingMat = glassPlanar
    ? createPlanarMirrorGlazingMaterial({
        planarTexture: glassPlanar.texture,
        planarMatrixUniform: glassPlanar.matrixUniform,
        gain: .23,
        arTint: [0.92, 1.03, 1.01],
      })
    : createRaytracedMuseumGlazingMaterial({
        side,
        textures,
        oppositeFrameTheta: ARCH.slotStartDeg * DEG,
        oppositeFrameHalfW: FRAME_W * 0.5,
        oppositeFrameHalfH: FRAME_H * 0.5,
        reflLamps,
      });
  const glazingMesh = new THREE.Mesh(new THREE.PlaneGeometry(width + 0.004, height + 0.004), glazingMat);
  glazingMesh.position.z = depth * 0.5 + 0.008;
  glazingMesh.renderOrder = 2;
  group.add(glazingMesh);

  return {
    type: 'arch-bay',
    side,
    theta,
    group,
    panelMesh,
    glazingMesh,
    glazingMat,
    frameWidth,
    frameHeight,
    worldNormal: computeWallNormal(side, theta),
    worldCenter: group.position.clone(),
    redrawPanel() {
      pCtxScale.setTransform(2048 / 1240, 0, 0, 1320 / 800, 0, 0);
      drawCuratorialPanelCanvas({ width: 1240, height: 800, getContext: () => pCtxScale }, issue);
      panelTex.needsUpdate = true;
    },
  };
}

/**
 * 基于走廊几何路径求解漫游相机机位（严格保持冻结基线参数）
 */
function solveCameraPose(focusTheta, vw, vh) {
  const aspect = vw / Math.max(1, vh);
  const format = cameraFormat(vw, vh);
  const isPortrait = format === 'tall';
  const isShortLandscape = format === 'short';
  const centerR = ARCH.centerRadius;

  let lateralOffset;
  let backDistance;
  let yawDeg;
  let pitchDeg;
  let camY;
  let horizontalFov;

  if (isPortrait) {
    lateralOffset = 0.05;
    backDistance = 5.84;
    yawDeg = -2.12;
    pitchDeg = 0.6;
    camY = 1.63;
    horizontalFov = 61;
  } else if (isShortLandscape) {
    lateralOffset = 0.0;
    backDistance = 5.35;
    yawDeg = -2.35;
    pitchDeg = 0;
    camY = 1.625;
    horizontalFov = 70;
  } else {
    lateralOffset = 0.0;
    backDistance = 5.74;
    yawDeg = -2.30;
    pitchDeg = 1.65;
    camY = 1.625;
    horizontalFov = 70;
  }

  // A stabilised dolly line that bends slightly around the displays.
  // All offsets are functions of distance, so stopping never snaps the lens.
  const m = focusTheta * centerR;
  const drift = .115*Math.sin(.26*m+.82)+.035*Math.sin(.63*m);
  camY += .009*Math.sin(m*1.36+.1);
  yawDeg += .93*Math.cos(.26*m+.82)-.44*Math.sin(.44*m);
  const camR = centerR + lateralOffset + drift;
  const camTheta = focusTheta - backDistance / centerR;

  const cx = camR * Math.cos(camTheta);
  const cz = -camR * Math.sin(camTheta);

  const tangentX = -Math.sin(camTheta);
  const tangentZ = -Math.cos(camTheta);
  const rightX = Math.cos(camTheta);
  const rightZ = -Math.sin(camTheta);

  const yaw = yawDeg * DEG;
  const fwdX = tangentX * Math.cos(yaw) + rightX * Math.sin(yaw);
  const fwdZ = tangentZ * Math.cos(yaw) + rightZ * Math.sin(yaw);

  const lookDist = 10;
  const lookY = camY + lookDist * Math.tan(pitchDeg * DEG);
  const vFov = (2 * Math.atan(Math.tan(horizontalFov * DEG * 0.5) / aspect)) / DEG;

  return {
    position: new THREE.Vector3(cx, camY, cz),
    lookAt: new THREE.Vector3(cx + fwdX * lookDist, lookY, cz + fwdZ * lookDist),
    vFov,
    hFov: horizontalFov,
    camR,
    camY,
    yawDeg,
    pitchDeg,
    backDistance,
    camTheta,
    isPortrait,
    isShortLandscape,
  };
}

/**
 * 测量展台海报四角在屏幕上的投影与几何规整度
 */
function measureMeshScreenBounds(mesh, camera, vw, vh) {
  const geom = mesh.geometry;
  if (!geom.boundingBox) geom.computeBoundingBox();
  const box = geom.boundingBox;
  const localCorners = {
    tl: new THREE.Vector3(box.min.x, box.max.y, box.max.z),
    tr: new THREE.Vector3(box.max.x, box.max.y, box.max.z),
    bl: new THREE.Vector3(box.min.x, box.min.y, box.max.z),
    br: new THREE.Vector3(box.max.x, box.min.y, box.max.z),
  };

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let allInFront = true;
  const corners = {};

  mesh.updateWorldMatrix(true, false);
  for (const [key, localP] of Object.entries(localCorners)) {
    const p = localP.clone().applyMatrix4(mesh.matrixWorld).project(camera);
    if (p.z < -1 || p.z > 1) allInFront = false;
    const sx = (p.x * 0.5 + 0.5) * vw;
    const sy = (-p.y * 0.5 + 0.5) * vh;
    corners[key] = { x: Number(sx.toFixed(2)), y: Number(sy.toFixed(2)) };
    minX = Math.min(minX, sx);
    maxX = Math.max(maxX, sx);
    minY = Math.min(minY, sy);
    maxY = Math.max(maxY, sy);
  }

  const leftEdgeHeight = Math.hypot(corners.bl.x - corners.tl.x, corners.bl.y - corners.tl.y);
  const rightEdgeHeight = Math.hypot(corners.br.x - corners.tr.x, corners.br.y - corners.tr.y);
  const topDx = Math.max(1e-4, corners.tr.x - corners.tl.x);
  const botDx = Math.max(1e-4, corners.br.x - corners.bl.x);

  return {
    allInFront,
    minX,
    maxX,
    minY,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
    centerX: (minX + maxX) * 0.5,
    centerY: (minY + maxY) * 0.5,
    widthRatio: (maxX - minX) / vw,
    centerXRatio: ((minX + maxX) * 0.5) / vw,
    centerYRatio: ((minY + maxY) * 0.5) / vh,
    leftMarginRatio: minX / vw,
    rightMarginRatio: (vw - maxX) / vw,
    corners,
    leftEdgeHeight: Number(leftEdgeHeight.toFixed(2)),
    rightEdgeHeight: Number(rightEdgeHeight.toFixed(2)),
    edgeHeightRatio: Number((leftEdgeHeight / Math.max(1e-3, rightEdgeHeight)).toFixed(4)),
    topSlope: Number(((corners.tr.y - corners.tl.y) / topDx).toFixed(4)),
    bottomSlope: Number(((corners.br.y - corners.bl.y) / botDx).toFixed(4)),
  };
}

/**
 * 构建 24mm 全画幅移轴镜头线性 HDR 摄影后期与平面反射模糊管线
 * - 双层光学 Bloom（紧晕 + 宽晕）真实承接 HDR 过曝轨道射灯（10.5+ linear）并柔和包住海报白边！
 * - 极克制 24mm 光学微像差（边角 1.15px 横向色散 + 微像散 + 物理 cos⁴ 暗角 + 全画幅暗部 ISO-1600 亮度/色彩读出颗粒）
 */
function createPostPipeline(renderer) {
  const fsGeo = new THREE.PlaneGeometry(2, 2);
  const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const blurMat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tInput: { value: null },
      uTexelStep: { value: new THREE.Vector2(1 / 512, 0) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform sampler2D tInput;
      uniform vec2 uTexelStep;
      varying vec2 vUv;
      void main() {
        vec3 sum = texture2D(tInput, vUv).rgb * 0.204164;
        sum += (texture2D(tInput, vUv + uTexelStep * 1.407333).rgb + texture2D(tInput, vUv - uTexelStep * 1.407333).rgb) * 0.304005;
        sum += (texture2D(tInput, vUv + uTexelStep * 3.294215).rgb + texture2D(tInput, vUv - uTexelStep * 3.294215).rgb) * 0.093913;
        gl_FragColor = vec4(sum, 1.0);
      }
    `,
  });
  const blurScene = new THREE.Scene();
  blurScene.add(new THREE.Mesh(fsGeo, blurMat));

  const brightMat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tInput: { value: null },
      uThreshold: { value: 1.05 },
      uSrcTexel: { value: new THREE.Vector2(1 / 1440, 1 / 900) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform sampler2D tInput;
      uniform float uThreshold;
      uniform vec2 uSrcTexel;
      varying vec2 vUv;

      vec3 extractHdr(vec2 uvSample) {
        vec3 c = texture2D(tInput, clamp(uvSample, vec2(0.001), vec2(0.999))).rgb;
        float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
        float excess = max(0.0, luma - uThreshold);
        float knee = excess / (luma + 0.001) * smoothstep(uThreshold, uThreshold + 0.45, luma);
        return min(c * knee, vec3(28.0));
      }

      void main() {
        vec3 sum = vec3(0.0);
        for (int iy = 0; iy < 2; iy++) {
          for (int ix = 0; ix < 2; ix++) {
            vec2 off = vec2(float(ix) * 2. - 1., float(iy) * 2. - 1.) * uSrcTexel;
            sum += extractHdr(vUv + off);
          }
        }
        gl_FragColor = vec4(sum * .25, 1.0);
      }
    `,
  });
  const brightScene = new THREE.Scene();
  brightScene.add(new THREE.Mesh(fsGeo, brightMat));

  // Low-energy eight-point flare from the highlight buffer.
  const diffMat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tBloomTight: { value: null },
      uAspect: { value: 1440 / 900 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform sampler2D tBloomTight;
      uniform float uAspect;
      varying vec2 vUv;
      void main() {
        vec2 aspectFix = vec2(1.0 / max(uAspect, 0.5), 1.0);
        vec3 diffractionSum = vec3(0.0);
        vec2 axes[4];
        axes[0] = vec2(0.9703, 0.2419) * aspectFix;
        axes[1] = vec2(-0.2419, 0.9703) * aspectFix;
        axes[2] = vec2(0.5150, 0.8572) * aspectFix;
        axes[3] = vec2(-0.8572, 0.5150) * aspectFix;
        for (int a = 0; a < 4; a++) {
          vec2 dir = axes[a];
          float axisGain = (a < 2) ? 1.0 : 0.62;
          for (int k = 1; k <= 7; k++) {
            float fk = float(k);
            float dist = fk * 0.0056;
            float w = exp(-fk * 0.36) * axisGain;
            diffractionSum += (texture2D(tBloomTight, vUv + dir*dist).rgb
                             + texture2D(tBloomTight, vUv - dir*dist).rgb) * w;
          }
        }
        gl_FragColor = vec4(diffractionSum, 1.0);
      }
    `,
  });
  const diffScene = new THREE.Scene();
  diffScene.add(new THREE.Mesh(fsGeo, diffMat));

  const aoMat = new THREE.ShaderMaterial({
    depthTest:false,depthWrite:false,
    uniforms:{tZ:{value:null},proj:{value:new THREE.Vector2()},px:{value:new THREE.Vector2()}},
    vertexShader:blurMat.vertexShader,
    fragmentShader:`
      varying vec2 vUv;
      uniform sampler2D tZ;
      uniform vec2 px;
      uniform vec2 proj;
      vec3 unproject(vec2 uv){
        float d=textureLod(tZ,uv,0.).r;
        float z=(.12*130.)/(130.-d*129.88);
        return vec3((2.*uv-1.)*proj,-1.)*z;
      }
      // View-space, bilateral contact occlusion for the undersides of fittings.
      // Constant taps and metric radii keep the shadows stable during travel.
      float contactOcclusion(vec2 uv, vec2 pixel){
        vec3 p=unproject(uv);
        if(p.z< -19.)return 1.;
        vec3 r=unproject(uv+vec2(pixel.x,0.))-p;
        vec3 l=p-unproject(uv-vec2(pixel.x,0.));
        vec3 t=unproject(uv+vec2(0.,pixel.y))-p;
        vec3 b=p-unproject(uv-vec2(0.,pixel.y));
        vec3 norm=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));
        float occ=0.;
        vec2 disk=vec2(1.,0.);
        for(int i=0;i<16;i++){
          float rad=.012+.0031*float(i*i);
          vec2 q=uv+disk*rad/(-2.*proj*p.z);
          vec3 v=unproject(q)-p;
          float d=length(v);
          occ+=max(0.,dot(norm,v)/max(.001,d)-.075)*(1.-smoothstep(.08,.63,d));
          disk=mat2(-.73737,.67549,-.67549,-.73737)*disk;
        }
        return clamp(1.-occ*.139,.36,1.);
      }

      void main(){
        gl_FragColor=vec4(contactOcclusion(vUv,px),0.,0.,1.);
      }
    `
  });
  const aoScene=new THREE.Scene();
  aoScene.add(new THREE.Mesh(fsGeo,aoMat));

  const compositeMat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tScene: { value: null },
      tAO: { value: null },
      tBloomTight: { value: null },
      tBloomWide: { value: null },
      tDiffraction: { value: null },
      uExposure: { value: 1.47 },
      uResolution: { value: new THREE.Vector2(1440, 900) },
      uFocusMix: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform sampler2D tScene,tAO;
      uniform sampler2D tBloomTight;
      uniform sampler2D tBloomWide;
      uniform sampler2D tDiffraction;
      uniform float uExposure;
      uniform vec2 uResolution;
      uniform float uFocusMix;
      varying vec2 vUv;

      vec3 agxDefaultContrastApprox(vec3 x) {
        vec3 x2 = x * x;
        vec3 x4 = x2 * x2;
        return + 15.5 * x4 * x2
               - 40.14 * x4 * x
               + 31.96 * x4
               - 6.868 * x2 * x
               + 0.4298 * x2
               + 0.1191 * x
               - 0.00232;
      }

      vec3 agxTonemap(vec3 val) {
        const mat3 agx_mat = mat3(
          0.842479062253094, 0.0423282422610123, 0.0423756549057051,
          0.0784335999999992, 0.878468636469772, 0.0784336,
          0.0792237451477643, 0.0791661274605434, 0.879142973793104
        );
        const mat3 agx_mat_inv = mat3(
          1.19687900512017, -0.0528968517574562, -0.0529716355144438,
          -0.0980208811401368, 1.15190312990417, -0.0980434501171241,
          -0.0990297440797205, -0.0989611768448433, 1.15107367264116
        );
        val = max(val, vec3(1e-6));
        val = agx_mat * val;
        val = clamp(log2(val), -12.47393, 4.026069);
        val = (val - (-12.47393)) / (4.026069 - (-12.47393));
        val = agxDefaultContrastApprox(val);
        val = agx_mat_inv * val;
        return clamp(val, 0.0, 1.0);
      }

      float hash12(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }

      void main() {
        vec2 texel = 1.0 / max(uResolution, vec2(1.0));
        vec2 centered = vUv - 0.5;
        float aspect = uResolution.x / max(uResolution.y, 1.0);
        float rNorm = length(centered * vec2(min(aspect, 1.45) * 0.78, 1.0));

        // 极其克制的 24mm 广角真实负桶形微光学畸变（漫游态打破 100% CAD 直线感，正对看画时归零保证严密 0° 矩形）
        float kDist = mix(aspect < 0.85 ? -0.024 : -0.014, 0.0, uFocusMix);
        vec2 uvLens = 0.5 + centered * (1.0 + kDist * (rNorm * rNorm - 0.35));
        uvLens = clamp(uvLens, vec2(0.001), vec2(0.999));

        // 24mm 蔡司级全画幅广角镜头克制横向色散（中心零色散，外缘仅 ~0.4-1.1px 真实微色边）
        float caMask = smoothstep(0.32, 0.98, rNorm) * mix(1.0, 0.12, uFocusMix);
        vec2 caOff = normalize(centered + vec2(1e-5)) * texel * (0.36 * caMask);
        float hdrR = texture2D(tScene, clamp(uvLens + caOff, vec2(0.0), vec2(1.0))).r;
        float hdrG = texture2D(tScene, uvLens).g;
        float hdrB = texture2D(tScene, clamp(uvLens - caOff, vec2(0.0), vec2(1.0))).b;
        vec3 hdr = vec3(hdrR, hdrG, hdrB);

        vec3 bloomTight = texture2D(tBloomTight, uvLens).rgb;
        vec3 bloomWide = texture2D(tBloomWide, uvLens).rgb;
        vec3 diffractionSum = texture2D(tDiffraction, uvLens).rgb;

        // Share the four neighbours between the edge resolve and optical bloom.
        // Use compressed luminance so a bright window cannot pull dark frame edges outwards.
        vec3 hN1 = texture2D(tScene, uvLens + vec2(texel.x, 0.0)).rgb;
        vec3 hN2 = texture2D(tScene, uvLens - vec2(texel.x, 0.0)).rgb;
        vec3 hN3 = texture2D(tScene, uvLens + vec2(0.0, texel.y)).rgb;
        vec3 hN4 = texture2D(tScene, uvLens - vec2(0.0, texel.y)).rgb;
        const vec3 luma = vec3(0.2126, 0.7152, 0.0722);
        float centerLum = dot(hdr,luma);
        vec4 values = vec4(dot(hN1,luma),dot(hN2,luma),dot(hN3,luma),dot(hN4,luma));
        float maxNeighLum = max(max(values.x,values.y),max(values.z,values.w));
        float hi = max(maxNeighLum,centerLum);
        float lo = min(centerLum,min(min(values.x,values.y),min(values.z,values.w)));
        float contrast = (hi-lo)/(hi+0.018);
        if (contrast > 0.29) {
          vec4 perceptual = sqrt(max(values,vec4(0.0)));
          vec2 tangent = vec2(perceptual.z-perceptual.w, perceptual.y-perceptual.x);
          tangent *= inversesqrt(max(dot(tangent,tangent),0.00001));
          vec2 stepUV = texel * tangent * 0.84;
          vec3 along = 0.5 * (texture2D(tScene,uvLens+stepUV).rgb + texture2D(tScene,uvLens-stepUV).rgb);
          vec3 crossMean = 0.25 * (hN1+hN2+hN3+hN4);
          float edgeMix = smoothstep(0.29,0.82,contrast) * mix(0.64,0.24,uFocusMix);
          hdr = mix(hdr,mix(along,crossMean,.27+.25*smoothstep(.85,1.6,hi)),edgeMix);
        }
        float hdrPsfMix = smoothstep(.86,2.8,hi) * 0.72;
        if (hdrPsfMix > 0.005) {
          hdr = mix(hdr,(hdr*1.5+hN1+hN2+hN3+hN4)/5.5,hdrPsfMix);
        }

        // 真实 f/5.6 景深与像场边缘光学柔化（克制底边柔化，保留前景地面颗粒清晰度，同时自然微柔远端 15m 弯道！）
        float edgePsf = smoothstep(0.38, 1.10, rNorm) * mix(0.36, 0.06, uFocusMix);
        float foreNearSoft = (smoothstep(0.12, 0.0, vUv.y) * 0.22 + smoothstep(0.14, 0.0, vUv.x) * 0.28) * (1.0 - uFocusMix);
        float farBendDist = length((vUv - vec2(aspect < 0.85 ? 0.28 : 0.38, 0.47)) * vec2(1.4, 1.8));
        float farBendSoft = smoothstep(0.24, 0.04, farBendDist) * 0.28 * (1.0 - uFocusMix);
        float psfMask = clamp(edgePsf + foreNearSoft + farBendSoft, 0.0, 0.54);
        if (psfMask > 0.01) {
          vec2 stepP = texel * (1.0 + psfMask * 1.05);
          vec3 s1 = texture2D(tScene, uvLens + vec2(stepP.x, stepP.y)).rgb;
          vec3 s2 = texture2D(tScene, uvLens + vec2(-stepP.x, stepP.y)).rgb;
          vec3 s3 = texture2D(tScene, uvLens + vec2(stepP.x, -stepP.y)).rgb;
          vec3 s4 = texture2D(tScene, uvLens + vec2(-stepP.x, -stepP.y)).rgb;
          hdr = mix(hdr, (hdr * 1.5 + s1 + s2 + s3 + s4) / 5.5, psfMask);
        }

        hdr*=mix(texture2D(tAO,uvLens).r,1.,uFocusMix*.65);
        vec3 col = hdr + bloomTight * 0.104 + bloomWide * 0.036 + diffractionSum * (0.058 * (1.0 - uFocusMix * 0.85));

        // 物理 cos⁴ 镜头边角失光
        vec2 p = centered * 2.0;
        p.x *= aspect * 0.60;
        float r2 = dot(p, p);
        float vigStrength = mix(0.112, 0.06, uFocusMix);
        col *= pow(1.0 / (1.0 + r2 * vigStrength), 2.0);

        // 曝光与 AgX Punchy 建筑摄影冲印
        col *= uExposure;
        vec3 srgb = agxTonemap(col);
        srgb = pow(max(srgb, vec3(0.0)), vec3(1.13));
        float satLuma = dot(srgb, vec3(0.2126, 0.7152, 0.0722));
        srgb = clamp(mix(vec3(satLuma), srgb, 1.015), 0.0, 1.0);

        // 严格光子散粒噪声 + 真实黑电平微抬 + 深暗吊顶专属全画幅 ISO-1600 CMOS 拜耳读出噪点
        vec2 pix = floor(vUv * uResolution);
        vec2 coarsePix = floor(pix * 0.44);
        float lum = dot(srgb, vec3(0.299, 0.587, 0.114));
        float shadowWeight = pow(smoothstep(0.30, 0.003, lum), 1.45);
        float deepShadow = pow(smoothstep(0.14, 0.002, lum), 1.15);
        float fineN = (hash12(pix + vec2(17.1, 31.7)) + hash12(pix + vec2(91.3, 13.9)) - 1.0);
        float medN = (hash12(coarsePix + vec2(53.4, 29.1)) - 0.5) * 1.05;
        float lumaGrain = (fineN * 0.56 + medN * 0.44) * (0.0002 + 0.029 * shadowWeight + 0.013 * deepShadow);
        float cR = (hash12(coarsePix + vec2(11.3, 71.9)) - 0.5) * (0.020 * shadowWeight + 0.028 * deepShadow);
        float cB = (hash12(coarsePix + vec2(83.7, 19.3)) - 0.5) * (0.022 * shadowWeight + 0.030 * deepShadow);
        srgb = srgb + vec3(0.0055 * deepShadow) + vec3(lumaGrain + cR, lumaGrain - (cR + cB) * 0.38, lumaGrain + cB);

        gl_FragColor = vec4(clamp(srgb, 0.0, 1.0), 1.0);
      }
    `,
  });
  const compositeScene = new THREE.Scene();
  compositeScene.add(new THREE.Mesh(fsGeo, compositeMat));

  const resolveMat=new THREE.ShaderMaterial({
    depthTest:false,depthWrite:false,uniforms:{source:{value:null}},
    vertexShader:blurMat.vertexShader,
    fragmentShader:`
      varying vec2 vUv;
      uniform sampler2D source;
      void main(){gl_FragColor=texture2D(source,vUv);}
    `
  });
  const resolveScene=new THREE.Scene();
  resolveScene.add(new THREE.Mesh(fsGeo,resolveMat));

  const isWebGL2 = renderer.capabilities.isWebGL2;
  const rtOpts = {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
  };

  let sceneRT = null;
  let motionSceneRT = null;
  let bloomTightA = null;
  let bloomTightB = null;
  let bloomWideA = null;
  let bloomWideB = null;
  let diffractionRT = null;
  let aoRT = null;
  let colourRT;
  let outerGlassRT = null;
  let innerGlassRT = null;
  let fullSize = { rw: 1440, rh: 900 };
  let motionSize = { mw: 1440, mh: 900 };

  function resize(w, h, dpr) {
    const rw = Math.max(1, Math.round(w * dpr));
    const rh = Math.max(1, Math.round(h * dpr));
    fullSize = { rw, rh };

    // Keep film grain, shadow position and the radiometric response common to both targets.
    const motionDpr = Math.min(dpr, Math.sqrt(1160000 / Math.max(1, w * h)));
    const mw = Math.max(1, Math.round(w * motionDpr));
    const mh = Math.max(1, Math.round(h * motionDpr));
    motionSize = { mw, mh };

    const bw = Math.max(64, Math.round(mw * 0.25));
    const bh = Math.max(64, Math.round(mh * 0.25));
    const ww = Math.max(32, Math.round(mw * 0.125));
    const wh = Math.max(32, Math.round(mh * 0.125));
    // 博物馆防眩镀膜玻璃仅 1%–13% 暗反射，448px 在斜角依然清晰且填充率降 5.2×
    const glW = Math.min(448, Math.max(256, Math.round(w * 0.34)));
    const glH = Math.min(448, Math.max(256, Math.round(h * 0.34)));

    [sceneRT, motionSceneRT, bloomTightA, bloomTightB, bloomWideA, bloomWideB, diffractionRT, aoRT, colourRT, outerGlassRT, innerGlassRT].forEach((rt) => rt?.dispose());

    sceneRT = new THREE.WebGLRenderTarget(rw, rh, {
      ...rtOpts,
      depthBuffer: true,
      stencilBuffer: false,
      samples: isWebGL2 ? 4 : 0,
    });
    sceneRT.depthTexture=new THREE.DepthTexture(rw,rh);
    motionSceneRT =
      mw < rw || mh < rh
        ? new THREE.WebGLRenderTarget(mw, mh, {
            ...rtOpts,
            depthBuffer: true,
            stencilBuffer: false,
            samples: 0,
          })
        : sceneRT;
    if(motionSceneRT!==sceneRT) motionSceneRT.depthTexture=new THREE.DepthTexture(mw,mh);
    bloomTightA = new THREE.WebGLRenderTarget(bw, bh, { ...rtOpts, depthBuffer: false });
    bloomTightB = new THREE.WebGLRenderTarget(bw, bh, { ...rtOpts, depthBuffer: false });
    bloomWideA = new THREE.WebGLRenderTarget(ww, wh, { ...rtOpts, depthBuffer: false });
    bloomWideB = new THREE.WebGLRenderTarget(ww, wh, { ...rtOpts, depthBuffer: false });
    colourRT = new THREE.WebGLRenderTarget(mw,mh, {depthBuffer:false, stencilBuffer:false});
    aoRT = new THREE.WebGLRenderTarget(bw*2, bh*2, {
      format:THREE.RedFormat, type:THREE.UnsignedByteType, depthBuffer:false,
      minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter
    });
    diffractionRT = new THREE.WebGLRenderTarget(ww, wh, { ...rtOpts, depthBuffer: false });
    outerGlassRT = new THREE.WebGLRenderTarget(glW, glH, { ...rtOpts, depthBuffer: true });
    innerGlassRT = new THREE.WebGLRenderTarget(glW, glH, { ...rtOpts, depthBuffer: true });

    diffMat.uniforms.uAspect.value = rw / Math.max(rh, 1);
    brightMat.uniforms.uSrcTexel.value.set(1 / rw, 1 / rh);
    return {
      outerGlassTexture: outerGlassRT.texture,
      innerGlassTexture: innerGlassRT.texture,
    };
  }

  function blurPass(srcRT, midRT, dstRT, radiusScale = 1.0) {
    const w = midRT.width;
    const h = midRT.height;
    blurMat.uniforms.tInput.value = srcRT.texture;
    blurMat.uniforms.uTexelStep.value.set(radiusScale / w, 0);
    renderer.setRenderTarget(midRT);
    renderer.render(blurScene, fsCam);

    blurMat.uniforms.tInput.value = midRT.texture;
    blurMat.uniforms.uTexelStep.value.set(0, radiusScale / h);
    renderer.setRenderTarget(dstRT);
    renderer.render(blurScene, fsCam);
  }

  function renderGlassMirror(scene, mirrorCamera, hideObj, clipPlane, which) {
    const targetRT = which === 'outer' ? outerGlassRT : innerGlassRT;
    if (!targetRT) return;
    const prevVis = hideObj ? hideObj.visible : true;
    if (hideObj) hideObj.visible = false;
    renderer.clippingPlanes = [clipPlane];
    renderer.setRenderTarget(targetRT);
    renderer.clear();
    renderer.render(scene, mirrorCamera);
    renderer.clippingPlanes = [];
    if (hideObj) hideObj.visible = prevVis;
  }

  function renderMainWithPost(scene, camera, focusMix, fastMotion = false) {
    const activeRT = fastMotion && motionSceneRT ? motionSceneRT : sceneRT;
    if (!activeRT) return;
    const srcW = activeRT === motionSceneRT ? motionSize.mw : fullSize.rw;
    const srcH = activeRT === motionSceneRT ? motionSize.mh : fullSize.rh;

    renderer.setRenderTarget(activeRT);
    renderer.clear();
    renderer.render(scene, camera);

    // Evaluate contact shadows once per 2x2 neighbourhood. The same
    // occlusion target is used while travelling and at rest.
    aoMat.uniforms.tZ.value = activeRT.depthTexture;
    aoMat.uniforms.proj.value.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5]);
    aoMat.uniforms.px.value.set(1/srcW,1/srcH);
    renderer.setRenderTarget(aoRT);
    renderer.render(aoScene,fsCam);

    brightMat.uniforms.tInput.value = activeRT.texture;
    brightMat.uniforms.uSrcTexel.value.set(1 / srcW, 1 / srcH);
    renderer.setRenderTarget(bloomTightA);
    renderer.render(brightScene, fsCam);
    blurPass(bloomTightA, bloomTightB, bloomTightA, 1.15);

    diffMat.uniforms.tBloomTight.value = bloomTightA.texture;
    renderer.setRenderTarget(diffractionRT);
    renderer.render(diffScene, fsCam);

    blurPass(bloomTightA, bloomWideB, bloomWideA, 1.60);
    blurPass(bloomWideA, bloomWideB, bloomWideA, 2.40);

    // Offsets must follow the actual source buffer when the camera is moving.
    compositeMat.uniforms.uResolution.value.set(srcW, srcH);
    compositeMat.uniforms.tScene.value = activeRT.texture;
    compositeMat.uniforms.tAO.value = aoRT.texture;
    compositeMat.uniforms.tBloomTight.value = bloomTightA.texture;
    compositeMat.uniforms.tBloomWide.value = bloomWideA.texture;
    compositeMat.uniforms.tDiffraction.value = diffractionRT.texture;
    compositeMat.uniforms.uFocusMix.value = focusMix;
    const upscale = activeRT!==sceneRT;
    renderer.setRenderTarget(upscale ? colourRT : null);
    renderer.render(compositeScene, fsCam);
    if(upscale){
      resolveMat.uniforms.source.value=colourRT.texture;
      renderer.setRenderTarget(null);
      renderer.render(resolveScene,fsCam);
    }
  }

  return {
    resize,
    prepare() {
      return Promise.all([aoScene, brightScene, blurScene, diffScene, compositeScene, resolveScene]
        .map(pass => renderer.compileAsync(pass, fsCam)));
    },
    renderGlassMirror,
    renderMainWithPost,
    getOuterGlassTexture: () => outerGlassRT?.texture || null,
    getInnerGlassTexture: () => innerGlassRT?.texture || null,
  };
}

// Suspended opal glass. Instance the repeating fittings so a run of lamps
// costs three draw calls per pass, including the floor and glazing passes.
function addPendants(scene) {
  const fittings = [], drops = [], shades = [];
  const matrix = new THREE.Matrix4();
  function put(list, theta, across, height, radius, halfHeight) {
    const r = ARCH.centerRadius + across;
    list.push(matrix.makeScale(radius, halfHeight, radius)
      .setPosition(r * Math.cos(theta), height, -r * Math.sin(theta)).clone());
  }
  const sizes = [
    [0, 3.92, 0.305, 0.194],
  ];
  for (const arc of [1.6, 14.4, 59.2, 72.0, 84.8]) {
    const theta = arc / ARCH.centerRadius;
    for (const [cross, y, radius, rise] of sizes) {
      const top = y + rise;
      put(drops, theta, cross, (ARCH.wallHeight + top) / 2, 0.009, (ARCH.wallHeight - top) / 2);
      put(fittings, theta, cross, ARCH.wallHeight - 0.043, 0.072, 0.048);
      // Spun brass canopy, stepped collar and retaining nut, seated into the glass.
      put(fittings, theta, cross, top - 0.004, radius * 0.32, 0.018);
      put(fittings, theta, cross, top + 0.041, radius * 0.205, 0.030);
      put(fittings, theta, cross, top + 0.077, radius * 0.095, 0.012);
      put(fittings, theta, cross, y - rise + 0.002, radius * 0.134, 0.009);
      put(fittings, theta, cross, y - rise - 0.014, radius * 0.070, 0.009);
      put(shades, theta, cross, y, radius, rise);
    }
  }
  function batch(parts, geometry, material) {
    const mesh = new THREE.InstancedMesh(geometry, material, parts.length);
    parts.forEach((m, i) => mesh.setMatrixAt(i, m));
    scene.add(mesh);
  }
  const cylinder = new THREE.CylinderGeometry(1, 1, 2, 24);
  batch(drops, cylinder, new THREE.MeshBasicMaterial({ color: 0x241e18 }));
  batch(fittings, cylinder, new THREE.MeshStandardMaterial({
    color: 0xad824c, metalness: 0.82, roughness: 0.27, envMapIntensity: 1.45,
  }));

  // Thin polished exterior over a diffusing opal layer. Work in local coordinates
  // for the flutes so they follow the shade in both the camera and its reflections.
  const opal = new THREE.MeshStandardMaterial({
    color: 0xe9e6de, roughness: 0.22, envMapIntensity: 0.45,
  });
  opal.onBeforeCompile = (shader) => {
    shader.uniforms.uDay = daylight;
    shader.vertexShader = 'varying vec3 vShade;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nvShade = position;'
    );
    shader.fragmentShader = 'uniform float uDay;\nvarying vec3 vShade;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `vec3 p = normalize(vShade);
       vec3 N = inverseTransformDirection(normal, viewMatrix);
       vec3 V = inverseTransformDirection(geometryViewDir, viewMatrix);
       float ndv = clamp(dot(N,V),0.0,1.0);
       float rim = pow(1.0 - ndv, 2.35);
       float collar = smoothstep(0.78,1.0,p.y);
       float foot = smoothstep(0.952,1.0,-p.y);
       float phi = atan(p.z,p.x) * 48.0;
       float visibility = 1.0 - smoothstep(1.3,3.1,fwidth(phi));
       float flute = visibility * (1.0 - smoothstep(0.77,0.98,abs(p.y)));
       vec3 facet = normalize(N + vec3(-p.z,0.0,p.x) * sin(phi) * flute * 0.028);
       vec3 reflected = reflect(-V,facet);
       float skylightBand = smoothstep(0.10,0.55,reflected.y) *
         (1.0 - smoothstep(0.22,0.42,abs(reflected.x + 0.33 * reflected.z)));
       float glint = pow(max(0.0,dot(reflected, normalize(vec3(0.68,0.52,0.51)))),42.0);
       float lampCore = exp(-1.7 * pow(abs(p.y - 0.08),2.0)) * pow(ndv,0.88);
       vec3 lit = vec3(0.36,0.20,0.086) + vec3(3.1,2.26,1.46) * lampCore;
       vec3 unlit = vec3(0.70,0.625,0.495) * (0.70 + 0.38 * N.y + 0.10 * N.x);
       vec3 milk = mix(lit,unlit,uDay) * (1.0 + 0.105 * flute * cos(phi));
       milk *= (1.0 - 0.63 * collar) * (1.0 - 0.62 * foot) * (1.0 - 0.44 * rim);
       vec3 gloss = vec3(0.88,0.94,1.0) * skylightBand * mix(0.18,0.52,uDay);
       gloss += vec3(1.0,0.84,0.63) * glint * 0.70;
       outgoingLight = milk + outgoingLight * 0.23 + gloss + vec3(0.16,0.15,0.13) * rim;
       #include <opaque_fragment>`
    );
  };
  batch(shades, new THREE.SphereGeometry(1, 64, 40), opal);
}

export function initGallery({guide, connectGuide, destination, initialT, endPreview, showFallback, SESSION_STATE_KEY}) {
  const stageEl = document.getElementById('galleryStage');
  const canvasWrap = document.getElementById('canvasWrap');
  if (!stageEl || !canvasWrap) return;

  const urlParams = new URLSearchParams(window.location.search);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
    });
  } catch (err) {
    console.warn('WebGL init failed, switching to fallback:', err);
    showFallback();
    return;
  }

  if (!renderer.getContext()) {
    showFallback();
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x08090b, 1);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.autoClear = false;
  renderer.domElement.className = 'tunnel-canvas';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  canvasWrap.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x090a0d);
  // 极克制的大气衰减（杜绝远端弧廊坠入游戏黑雾盲区！）
  scene.fog = new THREE.FogExp2(0x090a0d, 0.0038);
  let revealed = false;
  let afterReveal = null;
  function revealScene() {
    if (revealed || !pipelineWarmedUp) return;
    revealed = true;
    endPreview();
    afterReveal?.();
    afterReveal = null;
  }
  // 发起传输后再同步构建环境贴图与反射目标。
  const maxAnisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  const textureLoader = new THREE.TextureLoader();
  let needsRender = true;
  let posterTexReady = false;

  const textures = loadGalleryTextures(textureLoader, maxAnisotropy, () => {
    if (revealed) needsRender = true;
    scheduleWarmUpIfReady();
  }, ISSUES.length > 1);
  scene.environment = createGalleryEnvironment(renderer);

  const camera = new THREE.PerspectiveCamera(52, 1, 0.12, 130);
  const mirrorCamera = new THREE.PerspectiveCamera(52, 1, 0.12, 130);
  const outerGlassMatrixUniform = { value: new THREE.Matrix4() };
  const innerGlassMatrixUniform = { value: new THREE.Matrix4() };

  const post = createPostPipeline(renderer);
  const initSize = {
    w: Math.max(1, Math.round(stageEl.getBoundingClientRect().width || window.innerWidth)),
    h: Math.max(1, Math.round(stageEl.getBoundingClientRect().height || window.innerHeight)),
  };
  const { outerGlassTexture, innerGlassTexture } = post.resize(
    initSize.w,
    initSize.h,
    Math.min(window.devicePixelRatio || 1, 2)
  );

  const slotStep = spacing / ARCH.centerRadius;
  const stopAngles = stations.map(s => s.arc / ARCH.centerRadius);
  const issueStops = ISSUES.map(issue => stations.find(s => s.id === issue.id));
  const issueAngles = issueStops.map(s => stopAngles[s.index]);
  const issueSides = issueStops.map(s => s.side);
  const thetaMax = ARCH.thetaMax;
  const innerArchSpecs = [{ theta: issueAngles[0], width: 2.08, aspect: 1.55 }];
  const lampPositions = [
    ...stations.map(s => ({ side:s.side, theta:stopAngles[s.index], aimY:2.3, lensGlow:.74 })),
    {side:'inner', theta:issueAngles[0], aimY:2.24, lensGlow:.74},
  ];

  // 提取全部真实点亮射灯的 3D 位置与照射方向（供地面 GGX 顶灯长条高光反射与辅助玻璃光追使用！）
  function mapLampSpec(cfg) {
    const tr = cfg.side === 'outer' ? TRACK_R_OUTER : TRACK_R_INNER;
    const wr = cfg.side === 'outer' ? ARCH.outerRadius - 0.06 : ARCH.innerRadius + 0.06;
    const pos = new THREE.Vector3(tr * Math.cos(cfg.theta), ARCH.wallHeight - 0.16, -tr * Math.sin(cfg.theta));
    const tTh = cfg.theta + (cfg.aimOffsetTheta || 0);
    const tgt = new THREE.Vector3(wr * Math.cos(tTh), cfg.aimY ?? ARCH.frameCenterY, -wr * Math.sin(tTh));
    return { pos, dir: tgt.sub(pos).normalize(), glow: clamp(cfg.lensGlow ?? 0.6, 0.2, 1.0) };
  }
  const allLitFloorLamps = lampPositions.map(cfg => ({
    ...mapLampSpec(cfg), arc: cfg.theta * ARCH.centerRadius, side: cfg.side
  }));
  const aroundBauhaus = [...allLitFloorLamps].sort((a,b) =>
    Math.abs(a.arc - issueStops[0].arc) - Math.abs(b.arc - issueStops[0].arc));
  const outerGlassReflLamps = aroundBauhaus.filter(l => l.side === 'inner').slice(0,4);
  const innerGlassReflLamps = aroundBauhaus.filter(l => l.side === 'outer').slice(0,4);

  // 为 3D 实体构件提供与烘焙色温一致的精简实时光照
  const hemiLight = new THREE.HemisphereLight(0xffefde, 0xb39a87, 1.03);
  scene.add(hemiLight);
  const key = new THREE.DirectionalLight(0xffe1b5, 1.02);
  key.position.set(3, 8, 4);
  scene.add(key);

  function addAccentSpotForObject(side, theta, intensity, aimY = ARCH.frameCenterY) {
    const tr = side === 'outer' ? TRACK_R_OUTER : TRACK_R_INNER;
    const wr = side === 'outer' ? ARCH.outerRadius - 0.05 : ARCH.innerRadius + 0.05;
    const spot = new THREE.SpotLight(0xfff5ea, intensity, 12.0, 44 * DEG, 0.88, 1.5);
    spot.position.set(tr * Math.cos(theta), TRACK_Y - 0.19, -tr * Math.sin(theta));
    spot.target.position.set(wr * Math.cos(theta), aimY, -wr * Math.sin(theta));
    scene.add(spot);
    scene.add(spot.target);
    return spot;
  }

  addAccentSpotForObject('outer', issueAngles[0] - 0.022, 34, ARCH.frameCenterY + 0.22);
  addAccentSpotForObject('outer', issueAngles[0] + 0.022, 30, ARCH.frameCenterY + 0.22);

  addAccentSpotForObject('inner', innerArchSpecs[0].theta, 18, ARCH.frameCenterY + 0.16);

  const outerWallMat = shell('outer',textures,daylight,stations,passages,skylightGLSL);
  const outerWallMesh = new THREE.Mesh(
    buildCurvedWallGeometry(ARCH.outerRadius, ARCH.wallHeight, ARCH.thetaMin, thetaMax, ARCH.arcSegments, true, 2.85),
    outerWallMat
  );
  outerWallMesh.userData = { wallSide: 'outer' };
  outerWallMesh.renderOrder = 8;
  scene.add(outerWallMesh);

  // 2. 内弧墙（左墙）
  const innerWallMat = shell('inner',textures,daylight,stations,passages,skylightGLSL);
  const innerWallMesh = new THREE.Mesh(
    buildCurvedWallGeometry(ARCH.innerRadius, ARCH.wallHeight, ARCH.thetaMin, thetaMax, ARCH.arcSegments, false, 2.85),
    innerWallMat
  );
  innerWallMesh.userData = { wallSide: 'inner' };
  innerWallMesh.renderOrder = 8;
  scene.add(innerWallMesh);

  const floorMat = shell('floor',textures,daylight,stations,passages,skylightGLSL);
  const floorMesh = new THREE.Mesh(
    buildCurvedRingGeometry(ARCH.innerRadius - 0.15, ARCH.outerRadius + 0.15, 0, ARCH.thetaMin, thetaMax, ARCH.arcSegments, true, 2.25),
    floorMat
  );
  floorMesh.userData = { wallSide: 'floor' };
  floorMesh.renderOrder = 8;
  scene.add(floorMesh);

  // 4. 嵌入式双灯槽声学吊顶 + HDR 光学轨道射灯 + 建筑机电细节 + 远端弯道下一展厅天光门洞（为深廊与画框玻璃提供真实建筑远景倒影！）
  addPendants(scene);
  const ceilingMat = createCeilingPBRMaterial(textures);
  const { updateLampGlare, followLamps } = buildRecessedCeilingAndFixtures(
    scene,
    ARCH.thetaMin,
    thetaMax,
    ceilingMat,
    lampPositions
  );

  // 主展台、馆内习作和第一期前言共用一个实景查看层。
  const issueExhibits = [];
  const wings = installWings(scene, ARCH, maxAnisotropy, daylight, textures);
  const archBays = [];
  const interactiveMeshes = [];
  const wallRayTargets = [outerWallMesh, innerWallMesh];

  ISSUES.forEach((issue, idx) => {
    const exhibit = buildIssueExhibit(
      issue,
      issueAngles[idx],
      issueSides[idx],
      maxAnisotropy,
      textureLoader,
      textures,
      () => {
        posterTexReady = true;
        needsRender = true;
        scheduleWarmUpIfReady();
      },
      issueSides[idx] === 'outer' ? outerGlassReflLamps : innerGlassReflLamps,
      idx === 0 ? { texture: outerGlassTexture, matrixUniform: outerGlassMatrixUniform } : null
    );
    scene.add(exhibit.group);
    issueExhibits.push(exhibit);
    interactiveMeshes.push(exhibit.hitMesh);
    wallRayTargets.push(exhibit.hitMesh);
  });

  // Published works retain their original indices for the issue and glass passes.
  const exhibits = [...issueExhibits, ...wings.studies];
  const entries = exhibits.map(ex => ex.issue);
  // Published issues come first in exhibits, but browsing always follows the walls.
  const stationById = new Map(stations.map(s => [s.id, s]));
  const entryByStop = stations.map(s => entries.findIndex(e => e.id === s.id));
  for (const ex of wings.studies) {
    interactiveMeshes.push(ex.hitMesh);
    wallRayTargets.push(ex.hitMesh);
  }

  innerArchSpecs.forEach((spec, idx) => {
    const bay = buildCuratorialIntroFrame(spec.theta, 'inner', ISSUES[0], maxAnisotropy, textures, {
      ...spec,
      reflLamps: innerGlassReflLamps,
      glassPlanar: idx === 0 ? { texture: innerGlassTexture, matrixUniform: innerGlassMatrixUniform } : null,
    });
    scene.add(bay.group);
    archBays.push(bay);
    wallRayTargets.push(bay.panelMesh);
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      const compact = lastViewport.w / Math.max(1, lastViewport.h) < 0.85;
      issueExhibits.forEach((ex) => ex.redrawPlaque(compact));

      archBays.forEach((b) => b.redrawPanel?.());
      needsRender = true;
    });
  }

  // UI 引用
  const brandLink = document.getElementById('brandHome');
  const issueA11yBtn = document.getElementById('issueA11yBtn');

  const viewerEl = document.getElementById('artworkViewer');
  const viewerStage = document.getElementById('viewerScrollArea');
  const viewerPrev = document.getElementById('viewerPrev');
  const viewerNext = document.getElementById('viewerNext');
  const viewerTopbar = viewerEl?.querySelector('.viewer-topbar');
  const viewerDock = viewerEl?.querySelector('.viewer-dock');
  const viewerCloseBtn = document.getElementById('viewerClose');
  const viewerIndexEl = document.getElementById('viewerIndex');
  const viewerTitleEl = document.getElementById('viewerTitle');
  const viewerCtaEl = document.getElementById('viewerCta');
  const issueTransitionLayerEl = document.getElementById('issueTransitionLayer');
  const issueAppShellEl = document.getElementById('issueAppShell');

  const MAX_STOP = stopAngles.length - 1;
  const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let prefersReducedMotion = reduceMotionQuery.matches;
  reduceMotionQuery.addEventListener?.('change', (e) => {
    prefersReducedMotion = e.matches;
  });

  let linkedStation = destination?.code;
  let currentT = initialT;
  let targetT = initialT;
  let hoveredIssueId = null;
  let hoverBoost = 0;
  let viewerState = VIEWER_STATE.ROAMING;
  let activeIssueIndex = -1;
  let lastTriggerEl = null;
  let lastViewport = { w: initSize.w, h: initSize.h };
  let lastPose = null;
  let lastDragMeta = {
    mode: 'start-wall-follow',
    startWallSide: 'outer',
    horizontalSign: 1,
  };

  let navAnim = null;

  function cancelNavAnim() {
    navAnim = null;
  }

  const gaze = {
    exhibit: null,
    progress: 0,
    direction: 0,
    durationMs: 940,
    lastFrameTime: 0,
    pushedHistory: false,
    startR: ARCH.centerRadius,
    startTheta: 0,
    startY: 1.80,
    startQuat: new THREE.Quaternion(),
    startVFov: 52,
    endR: ARCH.centerRadius - 1.2,
    endTheta: 0,
    endY: 2.04,
    endQuat: new THREE.Quaternion(),
    endVFov: 48,
  };

  function computeExhibitViewPose(exhibit, vw, vh) {
    const aspect = vw / Math.max(1, vh);
    const format = cameraFormat(vw, vh);
    const isPortrait = format === 'tall';
    const isShortLandscape = format === 'short';

    const topBarH = viewerTopbar ? Math.max(48, viewerTopbar.getBoundingClientRect().height || 60) : (isShortLandscape ? 48 : 60);
    const dockH = viewerDock
      ? Math.max(88, viewerDock.getBoundingClientRect().height || (isPortrait ? 200 : isShortLandscape ? 92 : 148))
      : (isPortrait ? 200 : isShortLandscape ? 92 : 148);

    const topSafe = topBarH + (isShortLandscape ? 8 : 14);
    const bottomSafe = dockH + (isShortLandscape ? 8 : 12);
    const sideSafe = isPortrait ? 14 : isShortLandscape ? 32 : 56;

    const availW = Math.max(120, vw - sideSafe * 2);
    const availH = Math.max(120, vh - topSafe - bottomSafe);

    let targetHFov = isPortrait ? 58 : isShortLandscape ? 78 : 68;
    let targetVFov = (2 * Math.atan(Math.tan(targetHFov * DEG * 0.5) / aspect)) / DEG;

    const fillW = isPortrait ? 0.94 : 0.84;
    const fillH = isPortrait ? 0.88 : isShortLandscape ? 0.86 : 0.84;

    const posterWorldPos = new THREE.Vector3();
    exhibit.posterMesh.getWorldPosition(posterWorldPos);
    const posterR = Math.hypot(posterWorldPos.x, posterWorldPos.z);

    const maxSafeDist = exhibit.side === 'outer'
      ? Math.max(2.1, posterR - (ARCH.innerRadius + .84))
      : Math.max(2.1, ARCH.outerRadius - .84 - posterR);

    const reqDistW = (exhibit.frameWidth / ((availW / vw) * fillW)) / (2 * Math.tan(targetHFov * DEG * 0.5));
    const reqDistH = (exhibit.frameHeight / ((availH / vh) * fillH)) / (2 * Math.tan(targetVFov * DEG * 0.5));
    let viewDist = Math.max(reqDistW, reqDistH, 2.15);

    if (viewDist > maxSafeDist) {
      viewDist = maxSafeDist;
      const needTanV = Math.max(
        (exhibit.frameHeight / ((availH / vh) * fillH)) / (2 * viewDist),
        (exhibit.frameWidth / ((availW / vw) * fillW)) / (2 * viewDist * aspect)
      );
      targetVFov = clamp((2 * Math.atan(needTanV)) / DEG, 34, isPortrait ? 124 : 82);
    }

    const endR = exhibit.side === 'outer' ? posterR - viewDist : posterR + viewDist;
    const endTheta = exhibit.theta;

    const stageCenterPx = topSafe + availH * 0.5;
    const ndcShiftY = (vh * 0.5 - stageCenterPx) / (vh * 0.5);
    const halfVisH = viewDist * Math.tan(targetVFov * DEG * 0.5);
    const endY = clamp(posterWorldPos.y - ndcShiftY * halfVisH, 1.35, 2.85);

    const endPos = new THREE.Vector3(endR * Math.cos(endTheta), endY, -endR * Math.sin(endTheta));
    const lookTarget = endPos.clone().addScaledVector(exhibit.worldNormal, -viewDist);

    const tempCam = new THREE.PerspectiveCamera();
    tempCam.position.copy(endPos);
    tempCam.up.set(0, 1, 0);
    tempCam.lookAt(lookTarget);

    return {
      endR,
      endTheta,
      endY,
      endPos,
      endQuat: tempCam.quaternion.clone(),
      endVFov: targetVFov,
      viewDist,
    };
  }

  function syncPlaqueVisibility(alpha) {
    if (issueExhibits[0]) issueExhibits[0].setPlaqueOpacity(alpha);

  }

  function aimAtExhibit(w, h) {
    const pose = computeExhibitViewPose(gaze.exhibit, w, h);
    gaze.endR = pose.endR;
    gaze.endTheta = pose.endTheta;
    gaze.endY = pose.endY;
    gaze.endQuat.copy(pose.endQuat);
    gaze.endVFov = pose.endVFov;
  }

  function applyGazeTransition(p) {
    if (!gaze.exhibit) return;
    const t = clamp(p, 0, 1);
    const posT = smoothstep(0,1,t);
    const rotT = smoothstep(0,1,t);
    const fovT = smoothstep(0,1,t);

    const r = lerp(gaze.startR, gaze.endR, posT);
    const theta = lerp(gaze.startTheta, gaze.endTheta, posT);
    const y = lerp(gaze.startY, gaze.endY, posT);

    camera.position.set(r * Math.cos(theta), y, -r * Math.sin(theta));
    camera.quaternion.copy(gaze.startQuat).slerp(gaze.endQuat, rotT);
    camera.fov = lerp(gaze.startVFov, gaze.endVFov, fovT);
    camera.aspect = lastViewport.w / Math.max(1, lastViewport.h);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);

    const focusMix = smoothstep(0.35, 0.96, t);
    if (gaze.exhibit.posterMat?.userData?.uniforms) {
      gaze.exhibit.posterMat.userData.uniforms.uViewFocus.value = focusMix;
    }
    if (gaze.exhibit.glazingMat?.uniforms) {
      gaze.exhibit.glazingMat.uniforms.uOpacityScale.value = 1.0 - focusMix * 0.90;
    }

    const plaqueVis = 1.0 - smoothstep(0.56, 0.84, t);
    syncPlaqueVisibility(plaqueVis);

    if (viewerState === VIEWER_STATE.OPENING && viewerEl) {
      if (t >= 0.76) {
        viewerEl.classList.add('is-chrome-visible');
      } else {
        viewerEl.classList.remove('is-chrome-visible');
      }
    }
  }

  function isViewerActive() {
    return viewerState !== VIEWER_STATE.ROAMING;
  }

  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();

  function getViewportSize() {
    const rect = stageEl.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width || window.innerWidth));
    const h = Math.max(1, Math.round(rect.height || window.innerHeight));
    return { w, h };
  }

  function isTouchLikeViewport() {
    return window.matchMedia('(pointer: coarse)').matches || lastViewport.w < 768;
  }

  // 展廊停驻时让作品占满视野。触屏设备保留可见入口。
  const canHideHud = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 768px)');
  let quietTimer;
  function wakeHud() {
    stageEl.classList.remove('is-quiet');
    clearTimeout(quietTimer);
    if (!canHideHud.matches || isViewerActive()) return;
    quietTimer = setTimeout(() => {
      if (stageEl.querySelector('.hud-top :hover, .hud-top :focus-visible, .playing, dialog[open]')) return;
      stageEl.classList.add('is-quiet');
    }, 5600);
  }
  function beginRoam() {
    wakeHud();
  }
  for (const event of ['pointermove', 'pointerdown', 'focusin', 'focusout']) {
    stageEl.addEventListener(event, wakeHud, { passive: true });
  }
  canHideHud.addEventListener('change', wakeHud);

  function travelScale(t) {
    return passages.some(p => t >= p.after-.04 && t <= p.after+1.04) ? .45 : 1;
  }

  function setTravelTarget(value, immediate = false) {
    afterReveal = null;
    if (value !== targetT) beginRoam();
    targetT = clamp(value, 0, MAX_STOP);
    if (immediate) {
      cancelNavAnim();
      currentT = targetT;
    }
    needsRender = true;
  }

  function goToStop(stopIdx, tourMs = 0) {
    if (isViewerActive()) return;
    afterReveal = null;
    beginRoam();
    const clamped = clamp(stopIdx, 0, MAX_STOP);
    targetT = clamped;

    if (!revealed || prefersReducedMotion || Math.abs(clamped - currentT) < 0.001 || (!tourMs && Math.abs(clamped - currentT) > 2.5)) {
      cancelNavAnim();
      currentT = clamped;
      persistGalleryState(false);
      needsRender = true;
      return;
    }

    const dist = Math.abs(clamped - currentT);
    const crosses = passages.some(p => Math.min(clamped,currentT)<=p.after && Math.max(clamped,currentT)>=p.after+1);
    const durationMs = tourMs || (crosses ? 4850 : clamp(840 + dist * 810, 720, 2750));
    navAnim = {
      demo: tourMs > 0,
      startT: currentT,
      endT: clamped,
      startTime: performance.now(),
      durationMs,
    };
    needsRender = true;
  }

  function stepToStop(direction) {
    const eps = 0.02;
    const base = navAnim ? navAnim.endT : targetT;
    const stopIdx =
      direction > 0
        ? Math.floor(base + eps) + 1
        : Math.ceil(base - eps) - 1;
    goToStop(stopIdx);
  }


  function persistGalleryState(isViewing) {
    try {
      sessionStorage.setItem(
        SESSION_STATE_KEY,
        JSON.stringify({
          currentT,
          issueId: entries[activeIssueIndex]?.id ?? null,
          viewerOpen: isViewing,
          ts: Date.now(),
        })
      );
    } catch (_) {}
  }

  // Keep an explicit station link accurate without adding a history entry per step.
  // The bare entry URL continues to restore the precise camera position from the session.
  function syncStationLink() {
    if (!destination || isViewerActive() || navAnim || dragState.isDrag || currentT !== targetT) return;
    const code = stations[Math.round(currentT)].code;
    if (linkedStation === code) return;
    const url = new URL(window.location.href);
    if (url.searchParams.has('issue')) return;
    url.searchParams.set('station', code);
    window.history.replaceState(window.history.state, '', url);
    linkedStation = code;
  }

  function populateViewerContent(issueIndex) {
    const issue = entries[issueIndex];
    if (!issue) return;
    const station = stationById.get(issue.id);
    viewerPrev.disabled = station.index === 0;
    viewerNext.disabled = station.index === MAX_STOP;
    viewerIndexEl.textContent = station.code + '  /  ' + sections[station.hall][0];
    viewerTitleEl.textContent = station.theme;
    viewerCtaEl.href = issue.href;
    const study = issueIndex >= ISSUES.length;
    viewerEl.classList.toggle('is-study', study);
    layerButton.hidden = !study;
    if (study) {
      viewerCtaEl.target = '_blank';
      viewerCtaEl.rel = 'noopener noreferrer';
      viewerCtaEl.textContent = '参考出处';
      viewerCtaEl.title = issue.source;
      layerButton.textContent = issue.action;
      layerButton.setAttribute('aria-pressed','false');
      return;
    }
    viewerCtaEl.removeAttribute('target');
    viewerCtaEl.removeAttribute('title');
    viewerCtaEl.removeAttribute('rel');
    viewerCtaEl.textContent = '进入专题';
  }

  function settleViewerOpen() {
    viewerState = VIEWER_STATE.VIEWING;
    gaze.direction = 0;
    gaze.progress = 1;
    applyGazeTransition(1);

    if (viewerEl) {
      viewerEl.classList.remove('is-transitioning', 'is-closing', 'is-chrome-visible');
      viewerEl.classList.add('is-settled');
    }
    viewerEl.focus({ preventScroll: true });
    persistGalleryState(true);
    needsRender = true;
  }

  function releaseExhibit() {
    if (gaze.exhibit) {
      if (gaze.exhibit.posterMat?.userData?.uniforms) {
        gaze.exhibit.posterMat.userData.uniforms.uViewFocus.value = 0;
      }
      if (gaze.exhibit.glazingMat?.uniforms) {
        gaze.exhibit.glazingMat.uniforms.uOpacityScale.value = 1;
      }
    }
    if (gaze.exhibit?.alternate) gaze.exhibit.setLayer(false);
  }

  let viewerSwap = null;
  let queuedStep = 0;
  function stepViewer(direction) {
    if (viewerState !== VIEWER_STATE.VIEWING || issueViewState !== 'CLOSED') return;
    if (viewerSwap) {
      queuedStep = direction;
      return;
    }
    const stop = stationById.get(entries[activeIssueIndex].id);
    const next = stations[stop.index + direction];
    if (!next) return;
    const show = () => {
      if (viewerState !== VIEWER_STATE.VIEWING || issueViewState !== 'CLOSED') return;
      const focus = document.activeElement;
      releaseExhibit();
      setTravelTarget(next.index, true);
      activeIssueIndex = entryByStop[next.index];
      gaze.exhibit = exhibits[activeIssueIndex];
      populateViewerContent(activeIssueIndex);
      aimAtExhibit(lastViewport.w, lastViewport.h);
      applyGazeTransition(1);
      guide.update(currentT, false);
      if (focus?.disabled || focus?.hidden) viewerCloseBtn.focus({ preventScroll: true });
      if (history.state?.galleryViewer) {
        const url = new URL(location.href);
        if (destination) url.searchParams.set('station', next.code);
        history.replaceState({galleryViewer:true, issueIndex:activeIssueIndex}, '', url);
      }
      persistGalleryState(true);
      renderAll(true);
      needsRender = false;
    };
    // Crossfade two front-facing views. A 3D traverse would swing the camera
    // through the frames when adjacent works hang on opposite walls.
    if (prefersReducedMotion || !document.startViewTransition) return show();
    document.documentElement.classList.add('viewer-swap');
    viewerSwap = document.startViewTransition(show);
    viewerSwap.finished.finally(() => {
      viewerSwap = null;
      document.documentElement.classList.remove('viewer-swap');
      const direction = queuedStep;
      queuedStep = 0;
      if (direction) stepViewer(direction);
    });
  }

  function finishViewerClose() {
    releaseExhibit();
    syncPlaqueVisibility(1);
    gaze.direction = 0;
    gaze.progress = 0;
    gaze.exhibit = null;
    activeIssueIndex = -1;
    viewerState = VIEWER_STATE.ROAMING;

    if (viewerEl) {
      viewerEl.classList.remove('is-transitioning', 'is-settled', 'is-chrome-visible', 'is-closing');
      viewerEl.hidden = true;
    }
    stageEl.classList.remove('is-viewer-transition');
    stageEl.inert = false;
    wakeHud();
    renderer.domElement.style.cursor = 'grab';
    updateCameraFromCurrentT();

    if (lastTriggerEl && typeof lastTriggerEl.focus === 'function' && document.contains(lastTriggerEl)) {
      lastTriggerEl.focus({ preventScroll: true });
    }
    persistGalleryState(false);
    needsRender = true;
  }

  function openViewer(issueIndex, triggerEl = null) {
    if (!revealed) {
      afterReveal = () => openViewer(issueIndex, triggerEl);
      return;
    }
    const issue = entries[issueIndex];
    const exhibit = exhibits[issueIndex];
    if (!issue || !exhibit || !viewerEl) return;

    if (viewerState === VIEWER_STATE.CLOSING && activeIssueIndex === issueIndex && gaze.exhibit) {
      viewerState = VIEWER_STATE.OPENING;
      gaze.direction = 1;
      gaze.durationMs = isTouchLikeViewport() ? 800 : 940;
      gaze.lastFrameTime = performance.now();
      viewerEl.classList.remove('is-closing');
      viewerEl.classList.add('is-transitioning');
      needsRender = true;
      return;
    }

    if (viewerState !== VIEWER_STATE.ROAMING) return;

    // Selecting a distant work must not cut through its neighbouring gateway.
    const stop = stationById.get(issue.id);
    if (Math.abs(currentT - stop.index) > 1.02) setTravelTarget(stop.index, true);
    lastTriggerEl = triggerEl || document.activeElement;
    activeIssueIndex = issueIndex;
    hoveredIssueId = null;
    renderer.domElement.style.cursor = 'default';
    cancelNavAnim();
    setTravelTarget(currentT, true);

    const startPose = updateCameraFromCurrentT();
    gaze.exhibit = exhibit;
    gaze.startR = startPose.camR;
    gaze.startTheta = startPose.camTheta;
    gaze.startY = startPose.camY;
    gaze.startQuat.copy(camera.quaternion);
    gaze.startVFov = camera.fov;

    populateViewerContent(issueIndex);
    viewerEl.hidden = false;
    viewerEl.classList.remove('is-settled', 'is-chrome-visible', 'is-closing');
    viewerEl.classList.add('is-transitioning');

    const { w, h } = getViewportSize();
    lastViewport = { w, h };
    aimAtExhibit(w, h);

    try {
      if (!gaze.pushedHistory) {
        window.history.pushState({ galleryViewer: true, issueIndex }, '');
        gaze.pushedHistory = true;
      }
    } catch (_) {}

    stageEl.inert = true;
    stageEl.classList.add('is-viewer-transition');

    if (prefersReducedMotion) {
      settleViewerOpen();
      renderAll();
      return;
    }

    gaze.progress = 0;
    gaze.direction = 1;
    gaze.durationMs = isTouchLikeViewport() ? 820 : 950;
    gaze.lastFrameTime = performance.now();
    viewerState = VIEWER_STATE.OPENING;

    applyGazeTransition(0);
    needsRender = true;
  }

  function closeViewer({ fromPopState = false } = {}) {
    if (viewerState === VIEWER_STATE.ROAMING || !viewerEl) return;
    queuedStep = 0;
    viewerSwap?.skipTransition();

    if (!fromPopState && gaze.pushedHistory) {
      gaze.pushedHistory = false;
      try {
        if (window.history.state && window.history.state.galleryViewer) {
          window.history.back();
        }
      } catch (_) {}
    } else if (fromPopState) {
      gaze.pushedHistory = false;
    }

    if (viewerState === VIEWER_STATE.OPENING) {
      viewerState = VIEWER_STATE.CLOSING;
      gaze.direction = -1;
      gaze.durationMs = isTouchLikeViewport() ? 680 : 780;
      gaze.lastFrameTime = performance.now();
      viewerEl.classList.remove('is-chrome-visible');
      viewerEl.classList.add('is-closing');
      needsRender = true;
      return;
    }

    if (viewerState === VIEWER_STATE.CLOSING) return;

    if (prefersReducedMotion || !gaze.exhibit) {
      finishViewerClose();
      renderAll();
      return;
    }

    const { w, h } = getViewportSize();
    lastViewport = { w, h };
    const stopIndex = Math.floor(currentT);
    const nextStopIndex = Math.min(stopIndex + 1, stopAngles.length - 1);
    const focusTheta = lerp(stopAngles[stopIndex], stopAngles[nextStopIndex], currentT - stopIndex);
    const returnPose = solveCameraPose(focusTheta, w, h);
    const tmpCam = new THREE.PerspectiveCamera();
    tmpCam.position.copy(returnPose.position);
    tmpCam.lookAt(returnPose.lookAt);
    gaze.startR = returnPose.camR;
    gaze.startTheta = returnPose.camTheta;
    gaze.startY = returnPose.camY;
    gaze.startQuat.copy(tmpCam.quaternion);
    gaze.startVFov = returnPose.vFov;

    gaze.progress = 1;
    gaze.direction = -1;
    gaze.durationMs = isTouchLikeViewport() ? 700 : 800;
    gaze.lastFrameTime = performance.now();
    viewerState = VIEWER_STATE.CLOSING;

    viewerEl.classList.remove('is-settled', 'is-chrome-visible');
    viewerEl.classList.add('is-transitioning', 'is-closing');

    applyGazeTransition(1);
    needsRender = true;
  }

  let issueViewState = 'CLOSED'; // 'CLOSED' | 'ENTERING' | 'OPEN' | 'EXITING'
  let mountedIssue = null;
  let activeTileFlip = null;
  let issuePushedHistory = false;

  function openIssueDetail(issueIndex = 0, { skipAnimation = false } = {}) {
    const issue = ISSUES[issueIndex];
    const exhibit = issueExhibits[issueIndex];
    if (!issue || !exhibit || !issueAppShellEl || !issueTransitionLayerEl) return;
    if (issueViewState !== 'CLOSED') return;

    // 若尚未进入墙面正对视角，先立正到展台机位以取得精确 3D 矩形
    if (!gaze.exhibit || viewerState === VIEWER_STATE.ROAMING) {
      activeIssueIndex = issueIndex;
      const { w: vw, h: vh } = getViewportSize();
      lastViewport = { w: vw, h: vh };
      const startPose = updateCameraFromCurrentT();
      gaze.exhibit = exhibit;
      gaze.startR = startPose.camR;
      gaze.startTheta = startPose.camTheta;
      gaze.startY = startPose.camY;
      gaze.startQuat.copy(camera.quaternion);
      gaze.startVFov = camera.fov;
      populateViewerContent(issueIndex);
      aimAtExhibit(vw, vh);
      stageEl.inert = true;
      stageEl.classList.add('is-viewer-transition');
      settleViewerOpen();
      renderAll(true);
    }

    const { w, h } = getViewportSize();
    const b = measureMeshScreenBounds(exhibit.posterMesh, camera, w, h);
    const fromRect = { left: b.minX, top: b.minY, width: b.width, height: b.height };

    if (!mountedIssue) {
      mountedIssue = mountIssue01(issueAppShellEl, {
        standalone: false,
        onBackToGallery: () => closeIssueDetail({ fromPopState: false, returnToCorridor: true }),
      });
    }

    issueAppShellEl.hidden = false;
    mountedIssue.reset();
    issueAppShellEl.scrollTop = 0;

    if (skipAnimation || prefersReducedMotion) {
      issueAppShellEl.style.opacity = '1';
      issueAppShellEl.style.pointerEvents = 'auto';
      mountedIssue.setDockingState(false);
      mountedIssue.setEnteringState(false);
      if (viewerEl) viewerEl.hidden = true;
      issueViewState = 'OPEN';
      persistGalleryState(true);
      return;
    }

    issueViewState = 'ENTERING';
    issueAppShellEl.style.opacity = '0';
    issueAppShellEl.style.pointerEvents = 'none';
    mountedIssue.setDockingState(true);
    mountedIssue.setEnteringState(true);

    // 同步读取停靠目标 Hero 左上精确像素框
    const toRect = mountedIssue.getHeroPosterRect();
    if (viewerEl) {
      viewerEl.classList.remove('is-settled', 'is-chrome-visible');
      viewerEl.classList.add('is-closing');
    }

    try {
      const targetUrl = new URL(window.location.href);
      targetUrl.searchParams.set('issue', '01');
      window.history.pushState({ galleryIssue: issue.id, issueIndex }, '', targetUrl.pathname + targetUrl.search);
      issuePushedHistory = true;
    } catch (_) {}

    activeTileFlip?.cancel();
    activeTileFlip = runBauhausTileFlip({
      layerEl: issueTransitionLayerEl,
      fromRect,
      toRect,
      posterUrl: issue.posterPreview,
      direction: 'enter',
      reducedMotion: prefersReducedMotion,
      onMidReveal: () => {
        issueAppShellEl.style.opacity = '1';
        mountedIssue.setEnteringState(false);
      },
      onComplete: () => {
        activeTileFlip = null;
        mountedIssue.setDockingState(false);
        issueAppShellEl.style.pointerEvents = 'auto';
        if (viewerEl) {
          viewerEl.hidden = true;
          viewerEl.classList.remove('is-closing');
        }
        issueViewState = 'OPEN';
        persistGalleryState(true);
      },
    });
  }

  async function closeIssueDetail({ fromPopState = false, returnToCorridor = true } = {}) {
    if (issueViewState === 'CLOSED' || issueViewState === 'EXITING') return;
    const exhibit = gaze.exhibit || issueExhibits[0];
    const issue = ISSUES[activeIssueIndex >= 0 ? activeIssueIndex : 0];
    if (!exhibit || !issue || !issueAppShellEl || !issueTransitionLayerEl) return;

    activeTileFlip?.cancel();
    activeTileFlip = null;

    if (!fromPopState && (issuePushedHistory || new URL(location.href).searchParams.has('issue'))) {
      issuePushedHistory = false;
      try {
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete('issue');
        window.history.replaceState({ galleryViewer: true, issueIndex: activeIssueIndex }, '', cleanUrl.pathname + cleanUrl.search);
      } catch (_) {}
    } else if (fromPopState) {
      issuePushedHistory = false;
    }

    // 等封面回到原位，再测量停靠点。
    issueViewState = 'EXITING';
    issueAppShellEl.style.pointerEvents = 'none';
    await mountedIssue?.prepareExit();
    issueAppShellEl.scrollTop = 0;
    const fromRect = mountedIssue?.getHeroPosterRect();

    // 唤醒 3D 展廊并立刻补一帧清晰的正对画框画面作为底部承接
    const { w, h } = getViewportSize();
    lastViewport = { w, h };
    gaze.exhibit = exhibit;
    aimAtExhibit(w, h);
    gaze.progress = 1;
    applyGazeTransition(1);
    renderAll(true);

    const b = measureMeshScreenBounds(exhibit.posterMesh, camera, w, h);
    const toRect = { left: b.minX, top: b.minY, width: b.width, height: b.height };

    if (prefersReducedMotion || !fromRect) {
      issueAppShellEl.style.opacity = '0';
      issueAppShellEl.style.pointerEvents = 'none';
      issueAppShellEl.hidden = true;
      issueViewState = 'CLOSED';
      if (viewerEl) {
        viewerEl.hidden = false;
        viewerEl.classList.remove('is-closing');
        viewerEl.classList.add('is-settled');
      }
      if (returnToCorridor) closeViewer();
      return;
    }

    activeTileFlip = runBauhausTileFlip({
      layerEl: issueTransitionLayerEl,
      fromRect,
      toRect,
      posterUrl: issue.posterPreview,
      direction: 'exit',
      reducedMotion: prefersReducedMotion,
      onMidReveal: () => { issueAppShellEl.hidden = true; },
      onComplete: () => {
        activeTileFlip = null;
        issueViewState = 'CLOSED';
        if (viewerEl) {
          viewerEl.hidden = false;
          viewerEl.classList.remove('is-closing', 'is-transitioning');
          viewerEl.classList.add('is-settled');
        }
        needsRender = true;
        if (returnToCorridor) {
          window.setTimeout(() => {
            if (issueViewState === 'CLOSED' && viewerState === VIEWER_STATE.VIEWING) {
              closeViewer();
            }
          }, 90);
        }
      },
    });

  }

  window.addEventListener('popstate', () => {
    if (issueViewState === 'OPEN' || issueViewState === 'ENTERING') {
      closeIssueDetail({ fromPopState: true, returnToCorridor: false });
      return;
    }
    if (isViewerActive()) {
      closeViewer({ fromPopState: true });
    }
  });

  const layerButton = document.getElementById('studyLayer');
  function toggleLayer() {
    if (viewerState !== VIEWER_STATE.VIEWING || !gaze.exhibit?.setLayer) return;
    const ex = gaze.exhibit;
    ex.setLayer(!ex.alternate);
    layerButton.textContent = ex.alternate ? '还原画面' : ex.issue.action;
    layerButton.setAttribute('aria-pressed', String(ex.alternate));
    needsRender = true;
  }
  layerButton.addEventListener('click',toggleLayer);
  viewerCtaEl?.addEventListener('click', (e) => {
    if (activeIssueIndex >= ISSUES.length) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      persistGalleryState(true);
      return;
    }
    e.preventDefault();
    openIssueDetail(activeIssueIndex >= 0 ? activeIssueIndex : 0);
  });

  viewerCloseBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    closeViewer();
  });

  function isPointerOverActiveArtwork(clientX, clientY) {
    if (!gaze.exhibit || !setPointerNdc(clientX, clientY)) return false;
    raycaster.setFromCamera(pointerNdc, camera);
    const targets = [gaze.exhibit.posterMesh, ...(gaze.exhibit.frameHitParts || [gaze.exhibit.frameMesh])];
    const hits = raycaster.intersectObjects(targets, false);
    return hits.length > 0;
  }

  viewerPrev.addEventListener('click', () => stepViewer(-1));
  viewerNext.addEventListener('click', () => stepViewer(1));
  viewerStage.addEventListener('pointermove', (e) => {
    if (viewerState !== VIEWER_STATE.VIEWING || e.pointerType === 'touch') return;
    viewerStage.classList.remove('touch');
    viewerStage.style.cursor = isPointerOverActiveArtwork(e.clientX, e.clientY) ? (gaze.exhibit.setLayer ? 'pointer' : 'default') : 'zoom-out';
  });

  // On touch screens keep the art clear and recognize a deliberate sideways swipe.
  let swipeStart = null;
  let swiped = false;
  viewerStage.addEventListener('pointerdown', e => {
    swiped = false;
    swipeStart = e.isPrimary && e.pointerType === 'touch' ? e : null;
    viewerStage.classList.toggle('touch', e.pointerType === 'touch');
  });
  viewerStage.addEventListener('pointercancel', () => { swipeStart = null; });
  viewerStage.addEventListener('pointerup', e => {
    if (swipeStart?.pointerId !== e.pointerId) return;
    const dx = e.clientX - swipeStart.clientX;
    const dy = e.clientY - swipeStart.clientY;
    swipeStart = null;
    swiped = Math.hypot(dx, dy) > 12;
    if (Math.abs(dx) < Math.max(50, Math.abs(dy) * 1.6)) return;
    stepViewer(dx < 0 ? 1 : -1);
  });

  viewerStage?.addEventListener('click', (e) => {
    if (swiped || e.target.closest('button') || viewerSwap) return;
    if (viewerState === VIEWER_STATE.VIEWING && isPointerOverActiveArtwork(e.clientX, e.clientY)) {
      toggleLayer();
      return;
    }
    closeViewer();
  });

  function setPointerNdc(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    return true;
  }

  function hitTestInteractive(clientX, clientY) {
    if (!setPointerNdc(clientX, clientY)) return null;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(interactiveMeshes.filter(mesh => mesh.parent.visible), false);
    if (hits.length > 0 && hits[0].object.userData?.interactive) {
      return hits[0].object.userData.issueId;
    }
    return null;
  }

  function hitTestDragWallSide(clientX, clientY) {
    if (!setPointerNdc(clientX, clientY)) {
      return { startWallSide: 'outer', horizontalSign: 1 };
    }
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(wallRayTargets, false);
    if (hits.length > 0) {
      const side = hits[0].object.userData?.wallSide;
      if (side === 'inner') {
        return { startWallSide: 'inner', horizontalSign: -1 };
      }
      if (side === 'outer') {
        return { startWallSide: 'outer', horizontalSign: 1 };
      }
    }
    return { startWallSide: 'neutral-outer', horizontalSign: 1 };
  }

  canvasWrap.addEventListener(
    'wheel',
    (e) => {
      if (isViewerActive()) return;
      e.preventDefault();
      if (dragState.active && dragState.isDrag) return;
      const scale = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 240 : 1;
      const raw = (Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * scale;
      const clamped = clamp(raw, -220, 220);
      if (clamped === 0) return;
      if (navAnim) {
        cancelNavAnim();
        targetT = currentT;
      }
      setTravelTarget(targetT + clamped * travelScale(targetT) * 0.0024, false);
    },
    { passive: false }
  );

  window.addEventListener('pagehide', () => persistGalleryState(isViewerActive()));

  const dragState = {
    active: false,
    pointerId: null,
    pointerType: 'mouse',
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    totalMove: 0,
    isDrag: false,
    lockedAxis: null,
    startT: 0,
    horizontalSign: 1,
    startWallSide: 'outer',
    pressedIssueId: null,
  };

  canvasWrap.addEventListener('pointerdown', (e) => {
    if (isViewerActive() || dragState.active) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const wallHit = hitTestDragWallSide(e.clientX, e.clientY);

    dragState.active = true;
    dragState.pointerId = e.pointerId;
    dragState.pointerType = e.pointerType || 'mouse';
    dragState.startX = e.clientX;
    dragState.startY = e.clientY;
    dragState.lastX = e.clientX;
    dragState.lastY = e.clientY;
    dragState.totalMove = 0;
    dragState.isDrag = false;
    dragState.lockedAxis = null;
    dragState.startWallSide = wallHit.startWallSide;
    dragState.horizontalSign = wallHit.horizontalSign;
    dragState.pressedIssueId = hitTestInteractive(e.clientX, e.clientY);

    lastDragMeta = {
      mode: 'start-wall-follow',
      startWallSide: wallHit.startWallSide,
      horizontalSign: wallHit.horizontalSign,
    };

    try {
      canvasWrap.setPointerCapture(e.pointerId);
    } catch (_) {}
  });

  let lastHoverCheckTime = 0;
  canvasWrap.addEventListener('pointermove', (e) => {
    if (isViewerActive()) return;

    if (!dragState.active || e.pointerId !== dragState.pointerId) {
      if (e.pointerType === 'mouse') {
        const now = performance.now();
        if (now - lastHoverCheckTime < 28) return;
        lastHoverCheckTime = now;
        const hitId = hitTestInteractive(e.clientX, e.clientY);
        if (hitId !== hoveredIssueId) {
          hoveredIssueId = hitId;
          renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
          needsRender = true;
        }
      }
      return;
    }

    const dx = e.clientX - dragState.lastX;
    const dy = e.clientY - dragState.lastY;
    dragState.lastX = e.clientX;
    dragState.lastY = e.clientY;
    dragState.totalMove += Math.hypot(dx, dy);

    const threshold = dragState.pointerType === 'touch' ? 10 : 6;
    if (!dragState.isDrag && dragState.totalMove > threshold) {
      dragState.isDrag = true;
      cancelNavAnim();
      targetT = currentT;
      dragState.startT = currentT;
      hoveredIssueId = null;
      renderer.domElement.style.cursor = 'grabbing';
    }

    if (!dragState.isDrag) return;

    const totalDx = e.clientX - dragState.startX;
    const totalDy = e.clientY - dragState.startY;
    let deltaStep = 0;

    if (dragState.pointerType === 'touch') {
      if (!dragState.lockedAxis) {
        dragState.lockedAxis = Math.abs(totalDy) >= Math.abs(totalDx) ? 'y' : 'x';
      }
      const span = Math.max(280, Math.min(lastViewport.w, lastViewport.h) * 0.95);
      deltaStep =
        dragState.lockedAxis === 'y'
          ? -dy / span
          : (dragState.horizontalSign * dx) / span;
    } else {
      const span = Math.max(360, lastViewport.w * 0.45);
      deltaStep = (dragState.horizontalSign * dx) / span;
    }

    setTravelTarget(targetT + deltaStep * travelScale(targetT) * 1.38, true);
  });

  function finishPointer(e, canceled) {
    if (!dragState.active || e.pointerId !== dragState.pointerId) return;
    const wasDrag = dragState.isDrag;
    dragState.active = false;
    dragState.isDrag = false;
    dragState.pointerId = null;

    try {
      canvasWrap.releasePointerCapture(e.pointerId);
    } catch (_) {}

    if (isViewerActive()) return;

    if (wasDrag) {
      currentT = targetT;
      renderer.domElement.style.cursor = 'grab';
      persistGalleryState(false);
      needsRender = true;
      updateScene(performance.now());
      return;
    }

    if (!canceled && dragState.pressedIssueId) {
      const idx = entries.findIndex((it) => it.id === dragState.pressedIssueId);
      if (idx >= 0) {
        openViewer(idx);
      }
    }
  }

  canvasWrap.addEventListener('pointerup', (e) => finishPointer(e, false));
  canvasWrap.addEventListener('pointercancel', (e) => finishPointer(e, true));

  canvasWrap.addEventListener('pointerleave', () => {
    if (!dragState.active && hoveredIssueId) {
      hoveredIssueId = null;
      renderer.domElement.style.cursor = 'grab';
      needsRender = true;
    }
  });

  brandLink?.addEventListener('click', (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    if (isViewerActive()) {
      closeViewer();
    } else {
      goToStop(0);
    }
  });

  const openStation = (index, trigger = document.getElementById('routeOpen')) => {
    openViewer(entryByStop[index], trigger);
  };
  issueA11yBtn.addEventListener('click', () => openStation(Math.round(currentT), issueA11yBtn));
  const guideControls = {
    step: stepToStop,
    jump: index => {
      setTravelTarget(index,true);
      persistGalleryState(false);
    },
    look: () => openStation(Math.round(currentT)),
    halt: () => { setTravelTarget(currentT,true); persistGalleryState(false); },
    cross: after => {
      setTravelTarget(after,true);
      if (revealed) goToStop(after+1, 6900);
      else afterReveal = () => goToStop(after+1, 6900);
    }
  };

  window.addEventListener('keydown', (e) => {
    if (guide.isOpen()) return;
    if (!revealed && e.key === 'Escape') afterReveal = null;
    if (issueViewState === 'OPEN') {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeIssueDetail({ fromPopState: false, returnToCorridor: true });
      }
      return;
    }
    if (isViewerActive()) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeViewer();
      } else if (!e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault();
        stepViewer(e.key === 'ArrowLeft' ? -1 : 1);
      }
      return;
    }

    wakeHud();
    if (e.key === 'Escape' && navAnim) {
      setTravelTarget(currentT,true);
    } else if (e.key === 'Enter' && !e.target.closest('button, a')) {
      e.preventDefault();
      openStation(Math.round(currentT));
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      stepToStop(1);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      stepToStop(-1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      goToStop(0);
    }
  });

  function updateCameraFromCurrentT() {
    const { w, h } = lastViewport;
    const stopIndex = Math.floor(currentT);
    const nextStopIndex = Math.min(stopIndex + 1, stopAngles.length - 1);
    const focusTheta = lerp(stopAngles[stopIndex], stopAngles[nextStopIndex], currentT - stopIndex);
    const pose = solveCameraPose(focusTheta, w, h);
    lastPose = pose;

    camera.fov = pose.vFov;
    camera.aspect = w / Math.max(1, h);
    camera.position.copy(pose.position);
    camera.up.set(0, 1, 0);
    camera.lookAt(pose.lookAt);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    return pose;
  }

  function syncSize() {
    const { w, h } = getViewportSize();
    lastViewport = { w, h };
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;

    const { outerGlassTexture: newOuterGlass, innerGlassTexture: newInnerGlass } = post.resize(w, h, dpr);

    if (issueExhibits[0]?.glazingMat?.uniforms?.uGlassRefl) {
      issueExhibits[0].glazingMat.uniforms.uGlassRefl.value = newOuterGlass;
    }
    if (archBays[0]?.glazingMat?.uniforms?.uGlassRefl) {
      archBays[0].glazingMat.uniforms.uGlassRefl.value = newInnerGlass;
    }

    const isPortrait = w / h < 0.85;
    issueExhibits.forEach((ex) => {
      if (ex.lastCompactMode !== isPortrait) {
        ex.redrawPlaque(isPortrait);
      }
    });

    if (isViewerActive() && gaze.exhibit) {
      aimAtExhibit(w, h);
      applyGazeTransition(gaze.progress);
    } else {
      updateCameraFromCurrentT();
    }

    needsRender = true;
  }

  window.addEventListener('resize', syncSize);
  window.addEventListener('orientationchange', () => window.setTimeout(syncSize, 120));
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', syncSize);
  }
  syncSize();

  const _tmpForward = new THREE.Vector3();
  const _tmpLook = new THREE.Vector3();
  const _tmpUp = new THREE.Vector3();
  const _tmpPlanePos = new THREE.Vector3();
  const _tmpClipPlane = new THREE.Plane();
  const _tmpRFwd = new THREE.Vector3();
  const _tmpRUp = new THREE.Vector3();
  const _tmpClipOrigin = new THREE.Vector3();
  const _camFrustum = new THREE.Frustum();
  const _camProjView = new THREE.Matrix4();
  const _tmpSphere = new THREE.Sphere();

  let glassReflInitialized = false;
  let settleTimerId = 0;
  let pipelineWarmedUp = false;
  let lightTween;

  function isCurrentlyMoving() {
    return (
      Boolean(lightTween) ||
      dragState.isDrag ||
      Boolean(navAnim) ||
      Math.abs(targetT - currentT) > 0.0015 ||
      viewerState === VIEWER_STATE.OPENING ||
      viewerState === VIEWER_STATE.CLOSING
    );
  }

  function scheduleHighQualitySettle() {
    if (settleTimerId) window.clearTimeout(settleTimerId);
    settleTimerId = window.setTimeout(() => {
      settleTimerId = 0;
      if (!isCurrentlyMoving()) {
        renderAll(true);
      }
    }, 110);
  }

  function isExhibitGlazingInFrustum(exhibit) {
    if (!exhibit?.glazingMesh) return false;
    const g = exhibit.glazingMesh.geometry;
    if (!g.boundingSphere) g.computeBoundingSphere();
    exhibit.glazingMesh.updateWorldMatrix(true, false);
    _tmpSphere.copy(g.boundingSphere).applyMatrix4(exhibit.glazingMesh.matrixWorld);
    return _camFrustum.intersectsSphere(_tmpSphere);
  }

  function renderExhibitGlassMirror(exhibit, matrixUniform, which, skipFrustumCheck = false) {
    if (!exhibit?.glazingMesh || !exhibit.worldNormal) return;
    const cameraArc = Math.atan2(-camera.position.z,camera.position.x)*ARCH.centerRadius;
    if (Math.abs(cameraArc - issueStops[0].arc) > 22) return;
    if (!skipFrustumCheck && !isExhibitGlazingInFrustum(exhibit)) return;
    exhibit.glazingMesh.getWorldPosition(_tmpPlanePos);
    const n = exhibit.worldNormal;
    const distCam = _tmpForward.subVectors(camera.position, _tmpPlanePos).dot(n);
    if (distCam <= 0.08) return;

    camera.getWorldDirection(_tmpForward);
    _tmpUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
    const dotF = _tmpForward.dot(n);
    const dotU = _tmpUp.dot(n);

    mirrorCamera.fov = camera.fov;
    mirrorCamera.aspect = camera.aspect;
    mirrorCamera.near = camera.near;
    mirrorCamera.far = camera.far;
    mirrorCamera.position.copy(camera.position).addScaledVector(n, -2.0 * distCam);
    _tmpRFwd.copy(_tmpForward).addScaledVector(n, -2.0 * dotF);
    _tmpRUp.copy(_tmpUp).addScaledVector(n, -2.0 * dotU).normalize();
    _tmpLook.copy(mirrorCamera.position).addScaledVector(_tmpRFwd, 10.0);
    mirrorCamera.up.copy(_tmpRUp);
    mirrorCamera.lookAt(_tmpLook);
    mirrorCamera.updateProjectionMatrix();
    mirrorCamera.updateMatrixWorld(true);

    matrixUniform.value.multiplyMatrices(mirrorCamera.projectionMatrix, mirrorCamera.matrixWorldInverse);

    _tmpClipOrigin.copy(_tmpPlanePos).addScaledVector(n, 0.025);
    _tmpClipPlane.setFromNormalAndCoplanarPoint(n, _tmpClipOrigin);
    updateLampGlare(mirrorCamera.position);
    post.renderGlassMirror(scene, mirrorCamera, exhibit.group, _tmpClipPlane, which);
  }

  let warmUpScheduled = false;
  let programsReady = false;
  async function uploadVisibleMaps(visible) {
    const maps = new Set([textures.walnut]);
    for (const group of [textures.wall, textures.floor, textures.baked, textures.ceiling, textures.paper]) {
      for (const map of Object.values(group)) maps.add(map);
    }
    for (const {material} of visible.children) {
      for (const key of ['map', 'normalMap', 'roughnessMap']) if (material[key]) maps.add(material[key]);
    }
    let slice = performance.now();
    for (const map of maps) {
      if (pipelineWarmedUp) return;
      if (!map.image?.width) continue;
      renderer.initTexture(map);
      if (performance.now() - slice > 9) {
        await new Promise(requestAnimationFrame);
        slice = performance.now();
      }
    }
  }
  async function prepareView() {
    const arc = Math.atan2(-camera.position.z,camera.position.x) * ARCH.centerRadius;
    wings.update(arc, gaze.exhibit, 0, null, 0);
    _camFrustum.setFromProjectionMatrix(_camProjView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    // compileAsync traverses hidden objects too. Provide only the meshes in view,
    // without moving them out of their own groups or duplicating lights.
    const visible = new THREE.Group();
    scene.traverseVisible(object => {
      if (object.isMesh && object.material.visible &&
          (!object.frustumCulled || _camFrustum.intersectsObject(object))) visible.children.push(object);
    });
    const programs = renderer.extensions.has('KHR_parallel_shader_compile')
      ? Promise.all([renderer.compileAsync(visible, camera, scene), post.prepare()]) : null;
    await new Promise(requestAnimationFrame);
    await Promise.all([programs, uploadVisibleMaps(visible)]);
  }
  function scheduleWarmUpIfReady() {
    if (pipelineWarmedUp || warmUpScheduled || !programsReady) return;
    if (textures.tracker.failed.length) {
      warmUpScheduled = true;
      console.error('Gallery textures could not be loaded', textures.tracker.failed);
      showFallback();
      return;
    }
    if (textures.tracker.ready && posterTexReady) {
      warmUpScheduled = true;
      requestAnimationFrame(() => warmUpPipeline());
    }
  }

  function warmUpPipeline() {
    if (pipelineWarmedUp) return;
    pipelineWarmedUp = true;
    // Submit only materials and prints that contribute to this view.
    renderAll(true);
    requestAnimationFrame(revealScene);
  }

  function renderAll(forceFullQuality = false) {
    const isMoving = !forceFullQuality && glassReflInitialized && isCurrentlyMoving();

    const focusMix = isViewerActive() ? smoothstep(0.35, 0.96, gaze.progress) : 0.0;
    const cameraArc = Math.atan2(-camera.position.z, camera.position.x)*ARCH.centerRadius;
    wings.update(cameraArc, gaze.exhibit, focusMix, hoveredIssueId, hoverBoost);
    const near = [...allLitFloorLamps].sort((a,b) =>
      Math.abs(a.arc-cameraArc-5) - Math.abs(b.arc-cameraArc-5));
    followLamps(cameraArc, near);

    _camProjView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _camFrustum.setFromProjectionMatrix(_camProjView);

    // Only C11 has real glazing. Keep glass updates local and synchronous.
    if (Math.abs(cameraArc-issueStops[0].arc)<22) {
      if (focusMix < .86) renderExhibitGlassMirror(issueExhibits[0], outerGlassMatrixUniform, 'outer');
      if (viewerState===VIEWER_STATE.ROAMING) renderExhibitGlassMirror(archBays[0], innerGlassMatrixUniform,'inner');
    }
    glassReflInitialized=true;
    if (isMoving) scheduleHighQualitySettle();
    if (!isMoving && settleTimerId) {
      window.clearTimeout(settleTimerId);
      settleTimerId = 0;
    }

    // 3. 恢复主相机灯晕朝向并执行全画幅 HDR 后期合成
    updateLampGlare(camera.position);
    post.renderMainWithPost(scene, camera, focusMix, isMoving);
  }

  let lastTime = performance.now();

  function updateScene(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    if (viewerState === VIEWER_STATE.ROAMING) {
      if (dragState.active && dragState.isDrag) {
        currentT = targetT;
      } else if (navAnim) {
        const elapsed = now - navAnim.startTime;
        const rawP = clamp(elapsed / navAnim.durationMs, 0, 1);
        // Short acceleration ramps, constant speed through the doorway.
        const ramp=navAnim.demo ? .17 : .27;
        const q=Math.min(rawP,1-rawP);
        const dist=q<ramp?q*q*(1-q/(3*ramp))/ramp:q-ramp/3;
        const eased=rawP<.5 ? dist/(1-2*ramp/3) : 1-dist/(1-2*ramp/3);
        currentT = lerp(navAnim.startT, navAnim.endT, eased);
        if (rawP >= 1) {
          currentT = navAnim.endT;
          navAnim = null;
          persistGalleryState(false);
        } else {
          needsRender = true;
        }
      } else {
        const diff = targetT - currentT;
        if (Math.abs(diff) < 0.0005 || prefersReducedMotion) {
          currentT = targetT;
        } else {
          const smooth = 1 - Math.exp(-8.0 * dt);
          currentT += diff * smooth;
          needsRender = true;
        }
      }
    }

    const targetHover = hoveredIssueId && viewerState === VIEWER_STATE.ROAMING ? 1.0 : 0.0;
    const hDiff = targetHover - hoverBoost;
    if (Math.abs(hDiff) > 0.002) {
      hoverBoost += hDiff * (1 - Math.exp(-12 * dt));
      needsRender = true;
    } else {
      hoverBoost = targetHover;
    }

    if (viewerState === VIEWER_STATE.ROAMING) {
      updateCameraFromCurrentT();
    } else if (viewerState === VIEWER_STATE.OPENING || viewerState === VIEWER_STATE.CLOSING) {
      const fDt = Math.min(120, Math.max(0, now - gaze.lastFrameTime));
      gaze.lastFrameTime = now;
      gaze.progress = clamp(
        gaze.progress + (gaze.direction * fDt) / Math.max(1, gaze.durationMs),
        0,
        1
      );
      applyGazeTransition(gaze.progress);

      if (viewerState === VIEWER_STATE.OPENING && gaze.progress >= 1) {
        settleViewerOpen();
      } else if (viewerState === VIEWER_STATE.CLOSING && gaze.progress <= 0) {
        finishViewerClose();
      } else {
        needsRender = true;
      }
    } else if (viewerState === VIEWER_STATE.VIEWING) {
      applyGazeTransition(1);
    }

    const { w, h } = lastViewport;

    issueExhibits.forEach(ex => {
      const isHovered = hoveredIssueId === ex.issue.id ? hoverBoost : 0;
      ex.frameMat.envMapIntensity = lerp(0.85, 1.15, isHovered);

      if (viewerState === VIEWER_STATE.ROAMING) syncPlaqueVisibility(1);
    });

    syncStationLink();
    guide.update(currentT, !!navAnim?.demo);
    // Keep camera and hit targets current while shaders load.
    if (revealed || pipelineWarmedUp) renderAll();
  }

  const lightButton = document.getElementById('lightMode');

  function setLight(target, animate) {
    const start = daylight.value;
    lightTween = { start, target, time: performance.now(), duration: animate ? 1300 * Math.abs(target - start) : 0 };
    if (!animate) updateLight(performance.now());
  }
  function updateLight(now) {
    const {start, target, time, duration} = lightTween;
    const t = duration && !prefersReducedMotion ? clamp((now - time) / duration, 0, 1) : 1;
    const value = lerp(start, target, easeInOutCubic(t));
    daylight.value = value;
    hemiLight.intensity = .91 + 1.72 * value;
    key.intensity = 1.02 + value;
    scene.fog.color.setRGB(0.0027 + value * 0.44, 0.003 + value * 0.47, 0.004 + value * 0.51);
    needsRender = true;
    if (t >= 1) lightTween = null;
  }
  const requestedLight = () => lightButton.getAttribute('aria-pressed') === 'true' ? 1 : 0;
  setLight(requestedLight(), false);
  lightButton.addEventListener('click', () => {
    setLight(requestedLight(), revealed && !prefersReducedMotion);
  });

  let lastProjection = 0;
  function tick(now) {
    requestAnimationFrame(tick);
    if (issueViewState === 'OPEN') return;
    if (lightTween) updateLight(now);
    if (!prefersReducedMotion && viewerState===VIEWER_STATE.VIEWING &&
        gaze.exhibit?.issue.code?.startsWith('J') && now-lastProjection>=1000/24) {
      gaze.exhibit.setPhase((now%4800)/4800);
      lastProjection=now;
      needsRender=true;
    }
    if (needsRender || viewerState === VIEWER_STATE.OPENING || viewerState === VIEWER_STATE.CLOSING) {
      needsRender = false;
      updateScene(now);
    }
  }
  requestAnimationFrame(tick);

  window.__GALLERY_INSPECT__ = () => {
    const { w, h } = getViewportSize();
    const issue0 = issueExhibits[0];
    const station = stations[Math.round(currentT)];
    const firstInnerBay = archBays.find((b) => b.side === 'inner');

    let posterWorldPos = null;
    let posterWorldQuat = null;
    let cameraAngleToPosterDeg = null;
    if (issue0) {
      const wp = new THREE.Vector3();
      const wq = new THREE.Quaternion();
      issue0.posterMesh.getWorldPosition(wp);
      issue0.posterMesh.getWorldQuaternion(wq);
      posterWorldPos = wp.toArray().map((n) => Number(n.toFixed(4)));
      posterWorldQuat = wq.toArray().map((n) => Number(n.toFixed(4)));

      const camFwd = new THREE.Vector3();
      camera.getWorldDirection(camFwd);
      const dotVal = clamp(camFwd.dot(issue0.worldNormal.clone().negate()), -1, 1);
      cameraAngleToPosterDeg = Number((Math.acos(dotVal) / DEG).toFixed(2));
    }

    return {
      viewport: { w, h },
      currentT,
      targetT,
      maxStop: MAX_STOP,
      viewerOpen: isViewerActive(),
      viewerState,
      issueViewState,
      transitionProgress: Number(gaze.progress.toFixed(4)),
      cameraAngleToPosterDeg,
      visiblePosterCount: issue0 && issue0.posterMesh.visible ? 1 : 0,
      allTexturesReady: textures.tracker.ready && posterTexReady,
      daylight: daylight.value,
      loadedPrints: wings.studies.filter(s => s.posterMesh.material.map).length,
      textureProgress: { loaded: textures.tracker.loaded, total: textures.tracker.total, posterTexReady },
      publishedCount: ISSUES.length,
      arch: {
        centerRadius: ARCH.centerRadius,
        innerRadius: ARCH.innerRadius,
        outerRadius: ARCH.outerRadius,
        corridorWidth: ARCH.corridorWidth,
        slotSpacing: ARCH.slotSpacing,
        slotStepDeg: Number((slotStep / DEG).toFixed(2)),
        posterWidth: ARCH.posterWidth,
        posterHeight: Number(ARCH.posterHeight.toFixed(3)),
      },
      cameraLive: {
        position: camera.position.toArray().map((n) => Number(n.toFixed(4))),
        quaternion: camera.quaternion.toArray().map((n) => Number(n.toFixed(4))),
        fov: Number(camera.fov.toFixed(2)),
      },
      camera: lastPose
        ? {
            camR: lastPose.camR,
            camY: lastPose.camY,
            yawDeg: lastPose.yawDeg,
            pitchDeg: lastPose.pitchDeg,
            hFov: lastPose.hFov,
            vFov: Number(lastPose.vFov.toFixed(2)),
            backDistance: lastPose.backDistance,
            camThetaDeg: Number((lastPose.camTheta / DEG).toFixed(2)),
          }
        : null,
      dragMeta: lastDragMeta,
      posterBounds: issue0 ? measureMeshScreenBounds(issue0.posterMesh, camera, w, h) : null,
      frameBounds: issue0 ? measureMeshScreenBounds(issue0.frameMesh, camera, w, h) : null,
      posterWorldPos,
      posterWorldQuat,
      plaqueBounds: issue0 ? measureMeshScreenBounds(issue0.plaqueMesh, camera, w, h) : null,
      plaqueOpacity: issue0 ? Number(issue0.plaqueMat.opacity.toFixed(3)) : 0,
      station: station.code,
      exhibitCount: exhibits.length,
      innerBayBounds: firstInnerBay ? measureMeshScreenBounds(firstInnerBay.panelMesh, camera, w, h) : null,
      goToStopImmediate: (idx) => {
        if (isViewerActive()) finishViewerClose();
        cancelNavAnim();
        targetT = clamp(idx, 0, MAX_STOP);
        currentT = targetT;
        updateScene(performance.now());
      },
      openViewer: () => openViewer(0, issueA11yBtn),
      closeViewer: () => closeViewer(),
      enterIssue: () => openIssueDetail(0),
      exitIssue: (returnToCorridor = true) => closeIssueDetail({ fromPopState: false, returnToCorridor }),
      setTransitionProgress: (p) => {
        const clampedP = clamp(Number(p) || 0, 0, 1);
        const exhibit = issueExhibits[0];
        if (!exhibit || !viewerEl) return;
        if (viewerState === VIEWER_STATE.ROAMING) {
          const startPose = updateCameraFromCurrentT();
          gaze.exhibit = exhibit;
          gaze.startR = startPose.camR;
          gaze.startTheta = startPose.camTheta;
          gaze.startY = startPose.camY;
          gaze.startQuat.copy(camera.quaternion);
          gaze.startVFov = camera.fov;
          populateViewerContent(0);
          viewerEl.hidden = false;
          viewerEl.classList.remove('is-settled', 'is-chrome-visible', 'is-closing');
          viewerEl.classList.add('is-transitioning');
          stageEl.classList.add('is-viewer-transition');
          const { w: vw, h: vh } = getViewportSize();
          lastViewport = { w: vw, h: vh };
          const endPose = computeExhibitViewPose(exhibit, vw, vh);
          gaze.endR = endPose.endR;
          gaze.endTheta = endPose.endTheta;
          gaze.endY = endPose.endY;
          gaze.endQuat.copy(endPose.endQuat);
          gaze.endVFov = endPose.endVFov;
        }
        gaze.direction = 0;
        gaze.progress = clampedP;
        if (clampedP >= 1) {
          viewerState = VIEWER_STATE.VIEWING;
          viewerEl.classList.remove('is-transitioning', 'is-closing', 'is-chrome-visible');
          viewerEl.classList.add('is-settled');
        } else if (clampedP <= 0) {
          finishViewerClose();
          renderAll();
          return;
        } else {
          viewerState = VIEWER_STATE.VIEWING;
          viewerEl.classList.remove('is-settled', 'is-closing');
          viewerEl.classList.add('is-transitioning');
          if (clampedP >= 0.76) viewerEl.classList.add('is-chrome-visible');
          else viewerEl.classList.remove('is-chrome-visible');
        }
        applyGazeTransition(clampedP);
        renderAll(true);
      },
    };
  };

  renderer.domElement.style.cursor = 'grab';
  wakeHud();
  updateScene(performance.now());
  connectGuide(guideControls);
  scene.updateMatrixWorld(true);
  prepareView().catch(error => console.warn('Shader warm-up skipped', error)).finally(() => {
    programsReady = true;
    scheduleWarmUpIfReady();
  });

  canvasWrap.onclick = null;
  if (canvasWrap.pendingTap && !urlParams.has('issue')) {
    const hit = hitTestInteractive(...canvasWrap.pendingTap);
    const index = entries.findIndex(issue => issue.id === hit);
    if (index >= 0) openViewer(index);
  }
  delete canvasWrap.pendingTap;
  // A driver that never signals completion can still render synchronously.
  // On slow networks leave the interactive preview up until the maps arrive.
  setTimeout(() => {
    programsReady = true;
    scheduleWarmUpIfReady();
  }, 8000);
  if (urlParams.get('issue') === '01') {
    openIssueDetail(0, { skipAnimation: true });
  }
}
