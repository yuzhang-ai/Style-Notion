import * as THREE from './vendor/three.module.min.js';
import { ISSUES, RESERVED_SLOTS } from './gallery-data.js';

/**
 * 「审美每日积累」v6 3D 缓弯美术馆展廊主模块
 * - 物理 PBR 实拍贴图（双尺度防平铺深灰抹灰墙、细磨混凝土地面、可辨结构暗顶、倒角深木画框、无酸装裱亚麻底板、棉质艺术微喷纸）
 * - 统一空间真实布光（双侧嵌入式照明轨道、实体美术馆射灯灯具、双灯重叠主展位洗墙、真实 PCFSoftShadowMap 投影、展厅 PMREM 环境反射与暖/冷阴影色温分离）
 * - 单一海报连续三维空间展开与原路归位（零双图叠影、零淡入淡出跳转），平滑启停漫游与跨页状态衔接
 */

const DEG = Math.PI / 180;

// 冻结的空间建筑尺度（保持缓弯构图、双墙可见与展位比例）
const ARCH = {
  innerRadius: 37.8,
  outerRadius: 42.2,
  corridorWidth: 4.4,
  centerRadius: 40.0,
  wallHeight: 5.15,
  thetaMin: -32 * DEG,
  thetaMax: 135 * DEG,
  arcSegments: 384,
  slotStartDeg: 24,
  slotSpacing: 5.0,       // 相邻展位中心线行走距离（R=40 时约 7.16°）
  reservedSpacing: 5.0,   // 预留展位采用同等步行间距
  frameCenterY: 2.18,
  posterWidth: 3.40,
  posterHeight: 3.40 * (9 / 16), // 1.9125，严格 16:9
  frameBorder: 0.052,
  frameDepth: 0.095,
  wallClearance: 0.055,
};

const FRAME_W = ARCH.posterWidth + ARCH.frameBorder * 2;
const FRAME_H = ARCH.posterHeight + ARCH.frameBorder * 2;

const MAX_OUTER_LIGHTS = 14;
const MAX_INNER_LIGHTS = 14;
const MAX_FRAME_OCCLUDERS = 8;

const VIEWER_STATE = {
  ROAMING: 'ROAMING',
  OPENING: 'OPENING',
  VIEWING: 'VIEWING',
  CLOSING: 'CLOSING',
};

const SESSION_STATE_KEY = 'aesthetic-daily-gallery-state-v6';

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

function easeInOutQuart(t) {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2;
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
 * 程序生成高细腻度博物馆装裱原色暗亚麻织物贴图（用于预留空位与内墙空画框底板，呈现真实布纹而非纯色 CG 灰块）
 */
function createArchivalLinenTextures(maxAnisotropy) {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');
  const imgData = cCtx.createImageData(size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');
  const rData = rCtx.createImageData(size, size);

  // 确定性伪随机，保证帧间稳定
  function hash2(x, y) {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s);
  }

  for (let y = 0; y < size; y++) {
    const weftFiber = (hash2(0, y) - 0.5) * 9.0;
    for (let x = 0; x < size; x++) {
      const warpFiber = (hash2(x, 0) - 0.5) * 9.0;
      const weave = ((x + y) & 1) === 0 ? 3.5 : -3.5;
      const slub = (hash2(x >> 2, y) - 0.5) * 6.5 + (hash2(x, y >> 2) - 0.5) * 6.5;
      const micro = (hash2(x, y) - 0.5) * 5.0;
      const delta = weave + (weftFiber + warpFiber) * 0.55 + slub * 0.45 + micro;

      const idx = (y * size + x) * 4;
      imgData.data[idx] = clamp(Math.round(52 + delta), 26, 84);
      imgData.data[idx + 1] = clamp(Math.round(49 + delta * 0.96), 24, 80);
      imgData.data[idx + 2] = clamp(Math.round(45 + delta * 0.90), 22, 76);
      imgData.data[idx + 3] = 255;

      const rv = clamp(Math.round(226 - delta * 1.4), 196, 248);
      rData.data[idx] = rv;
      rData.data[idx + 1] = rv;
      rData.data[idx + 2] = rv;
      rData.data[idx + 3] = 255;
    }
  }
  cCtx.putImageData(imgData, 0, 0);
  rCtx.putImageData(rData, 0, 0);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(9, 5);
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(9, 5);
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap };
}

/**
 * 构建室内展厅 PMREM 环境反射贴图
 * 中性冷灰暗部 + 暖白顶射灯离散反光面，营造真实美术馆摄影色温对比与动态视角地面反光
 */
function createGalleryEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0f0f10);

  // 中性偏冷深灰建筑四壁（与 3150K 暖射灯形成真实摄影冷暖层次）
  const wallMat = new THREE.MeshBasicMaterial({ color: 0x262628, side: THREE.BackSide });
  const room = new THREE.Mesh(new THREE.BoxGeometry(16, 6, 28), wallMat);
  envScene.add(room);

  const ceilMat = new THREE.MeshBasicMaterial({ color: 0x161618 });
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(16, 28), ceilMat);
  ceil.position.y = 2.98;
  ceil.rotation.x = Math.PI * 0.5;
  envScene.add(ceil);

  const flrMat = new THREE.MeshBasicMaterial({ color: 0x181716 });
  const flr = new THREE.Mesh(new THREE.PlaneGeometry(16, 28), flrMat);
  flr.position.y = -2.98;
  flr.rotation.x = -Math.PI * 0.5;
  envScene.add(flr);

  // 顶部轨道两侧离散暖白射灯反光体
  const spotEmissiveA = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.22, 1.74) });
  const spotEmissiveB = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.62, 1.28) });
  const panelGeo = new THREE.PlaneGeometry(1.35, 2.5);

  for (let i = -2; i <= 2; i++) {
    const z = i * 5.0;
    const rightPatch = new THREE.Mesh(panelGeo, i % 2 === 0 ? spotEmissiveA : spotEmissiveB);
    rightPatch.position.set(6.4, 2.55, z);
    rightPatch.rotation.set(Math.PI * 0.36, -Math.PI * 0.5, 0);
    envScene.add(rightPatch);

    const leftPatch = new THREE.Mesh(panelGeo, spotEmissiveB);
    leftPatch.position.set(-6.4, 2.55, z + 2.4);
    leftPatch.rotation.set(Math.PI * 0.36, Math.PI * 0.5, 0);
    envScene.add(leftPatch);
  }

  // 墙面漫反射暖调回光带
  const wallBounceMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.58, 0.50, 0.42) });
  const bounceStripGeo = new THREE.PlaneGeometry(22, 2.5);
  const rightBounce = new THREE.Mesh(bounceStripGeo, wallBounceMat);
  rightBounce.position.set(7.92, 0.2, 0);
  rightBounce.rotation.y = -Math.PI * 0.5;
  envScene.add(rightBounce);

  const leftBounce = new THREE.Mesh(bounceStripGeo, wallBounceMat);
  leftBounce.position.set(-7.92, 0.1, 0);
  leftBounce.rotation.y = Math.PI * 0.5;
  envScene.add(leftBounce);

  // sigmaRadians <= 0.038 避免 PMREM 采样截断警告
  const envRT = pmrem.fromScene(envScene, 0.036);
  pmrem.dispose();

  envScene.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) obj.material.dispose();
  });

  return envRT.texture;
}

/**
 * 加载全部 PBR 真实材质贴图（墙面、地面、天花板、画框、纸面）
 */
function loadGalleryTextures(textureLoader, maxAnisotropy, onProgress) {
  const tracker = { total: 0, loaded: 0, ready: false };

  function loadTex(url, { srgb = false, repeat = true } = {}) {
    tracker.total += 1;
    const tex = textureLoader.load(
      url,
      () => {
        tracker.loaded += 1;
        if (tracker.loaded >= tracker.total) tracker.ready = true;
        if (onProgress) onProgress();
      },
      undefined,
      () => {
        tracker.loaded += 1;
        if (tracker.loaded >= tracker.total) tracker.ready = true;
        if (onProgress) onProgress();
      }
    );
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    tex.anisotropy = maxAnisotropy;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
  }

  return {
    tracker,
    wall: {
      albedo: loadTex('./assets/textures/wall_albedo.jpg', { srgb: true }),
      normal: loadTex('./assets/textures/wall_normal.jpg'),
      roughness: loadTex('./assets/textures/wall_roughness.jpg'),
      ao: loadTex('./assets/textures/wall_ao.jpg'),
      macro: loadTex('./assets/textures/wall_macro.jpg'),
    },
    floor: {
      albedo: loadTex('./assets/textures/floor_albedo.jpg', { srgb: true }),
      normal: loadTex('./assets/textures/floor_normal.jpg'),
      roughness: loadTex('./assets/textures/floor_roughness.jpg'),
      ao: loadTex('./assets/textures/floor_ao.jpg'),
    },
    ceiling: {
      albedo: loadTex('./assets/textures/ceiling_albedo.jpg', { srgb: true }),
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
    linen: createArchivalLinenTextures(maxAnisotropy),
  };
}

/**
 * 构建真实物理米制 UV 曲墙几何
 */
function buildCurvedWallGeometry(radius, height, thetaMin, thetaMax, segments, faceInward, tileMeters = 2.35) {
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
    positions[bIdx * 3 + 1] = 0;
    positions[bIdx * 3 + 2] = z;
    uvs[bIdx * 2] = u;
    uvs[bIdx * 2 + 1] = 0;

    const tIdx = bIdx + 1;
    positions[tIdx * 3] = x;
    positions[tIdx * 3 + 1] = height;
    positions[tIdx * 3 + 2] = z;
    uvs[tIdx * 2] = u;
    uvs[tIdx * 2 + 1] = height / tileMeters;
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

/**
 * 创建真实 PBR 曲墙材质（中性深炭灰细颗粒矿物抹灰 + 双尺度防重复色差 + 墙角/画框软接触遮蔽 + 宽柔远景建筑洗墙补光）
 */
function createWallPBRMaterial({
  side,
  radius,
  textures,
  distantLights,
  occluders,
}) {
  const isOuter = side === 'outer';
  const maxLights = isOuter ? MAX_OUTER_LIGHTS : MAX_INNER_LIGHTS;
  const lAngles = new Float32Array(maxLights);
  const lIntensities = new Float32Array(maxLights);
  const lWidths = new Float32Array(maxLights);
  const lCount = Math.min(distantLights.length, maxLights);
  for (let i = 0; i < lCount; i++) {
    lAngles[i] = distantLights[i].theta;
    lIntensities[i] = distantLights[i].indirectIntensity;
    lWidths[i] = distantLights[i].beamSpread;
  }

  const occArray = [];
  for (let i = 0; i < MAX_FRAME_OCCLUDERS; i++) {
    const o = occluders[i];
    if (o) {
      occArray.push(new THREE.Vector4(o.theta, o.centerY, o.halfW, o.halfH));
    } else {
      occArray.push(new THREE.Vector4(-999, 0, 0.01, 0.01));
    }
  }

  // 微调为中性暖炭灰（暗部带石膏微冷，受 3150K 射灯时呈高级暖灰抹灰质感）
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(isOuter ? 0xd2d1d0 : 0xcac9c8),
    map: textures.wall.albedo,
    normalMap: textures.wall.normal,
    normalScale: new THREE.Vector2(0.60, 0.60),
    roughnessMap: textures.wall.roughness,
    roughness: 1.0,
    aoMap: textures.wall.ao,
    aoMapIntensity: 0.72,
    metalness: 0.0,
    envMapIntensity: 0.44,
  });

  const uniforms = {
    uMacroMap: { value: textures.wall.macro },
    uWallRadius: { value: radius },
    uWallHeight: { value: ARCH.wallHeight },
    uLightCount: { value: lCount },
    uLightAngles: { value: lAngles },
    uLightIntensities: { value: lIntensities },
    uLightWidths: { value: lWidths },
    uOccCount: { value: Math.min(occluders.length, MAX_FRAME_OCCLUDERS) },
    uOccluders: { value: occArray },
  };

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vArchWorldPos;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vArchWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uMacroMap;
        uniform float uWallRadius;
        uniform float uWallHeight;
        uniform int uLightCount;
        uniform float uLightAngles[${maxLights}];
        uniform float uLightIntensities[${maxLights}];
        uniform float uLightWidths[${maxLights}];
        uniform int uOccCount;
        uniform vec4 uOccluders[${MAX_FRAME_OCCLUDERS}];
        varying vec3 vArchWorldPos;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        {
          float wTheta = atan(-vArchWorldPos.z, vArchWorldPos.x);
          float wArc = wTheta * uWallRadius;
          float wY = vArchWorldPos.y;

          // 双尺度采样打破任何长廊重复纹理
          vec2 uvAlt = vec2(vMapUv.x * 0.47 + vMapUv.y * 0.13 + 0.31, vMapUv.y * 0.53 - vMapUv.x * 0.09 + 0.17);
          vec4 altTex = texture2D(map, uvAlt);
          float blendMask = texture2D(uMacroMap, vec2(wArc * 0.068, wY * 0.13)).r;
          diffuseColor.rgb = mix(diffuseColor.rgb, altTex.rgb, blendMask * 0.42);

          // 轻微降低原贴图偏棕饱和度，使未受光暗面保持高级石膏深灰
          float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          diffuseColor.rgb = mix(vec3(lum * 0.99, lum * 0.995, lum * 1.02), diffuseColor.rgb, 0.58);

          // 大尺度手工抹灰明暗色差
          float m1 = texture2D(uMacroMap, vec2(wArc * 0.082 + wY * 0.02, wY * 0.14 - wArc * 0.012)).r;
          float m2 = texture2D(uMacroMap, vec2(wArc * 0.029 - 0.37, wY * 0.058 + 0.19)).r;
          float macroVal = mix(m1, m2, 0.44);
          diffuseColor.rgb *= mix(0.84, 1.18, macroVal);
        }`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float rMacro = texture2D(uMacroMap, vec2(vArchWorldPos.y * 0.18 + 0.11, atan(-vArchWorldPos.z, vArchWorldPos.x) * uWallRadius * 0.075)).r;
        roughnessFactor = clamp(roughnessFactor + (rMacro - 0.5) * 0.12, 0.76, 0.96);`
      )
      .replace(
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
        float wallTheta = atan(-vArchWorldPos.z, vArchWorldPos.x);
        float wy = vArchWorldPos.y;
        float wh = uWallHeight;

        float floorCornerAO = mix(0.58, 1.0, smoothstep(0.03, 0.25, wy));
        float ceilCornerAO = mix(0.68, 1.0, smoothstep(wh, wh - 0.26, wy));

        // 挂画与空框背面的方向性柔和接触阴影（上方浅、下方略宽）
        float frameContactAO = 1.0;
        for (int i = 0; i < ${MAX_FRAME_OCCLUDERS}; i++) {
          if (i >= uOccCount) break;
          vec4 occ = uOccluders[i];
          float dArc = (wallTheta - occ.x) * uWallRadius;
          float dY = (wy - (occ.y - 0.08));
          vec2 q = abs(vec2(dArc, dY)) - vec2(occ.z * 0.95, occ.w * 0.96);
          float dist = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
          float shadowPenumbra = smoothstep(-0.04, 0.28, dist);
          float downBias = smoothstep(0.35, -0.35, wy - occ.y);
          float occStrength = mix(0.24, 0.58, downBias);
          frameContactAO *= mix(1.0 - occStrength, 1.0, shadowPenumbra);
        }

        float archAO = floorCornerAO * ceilCornerAO * frameContactAO;
        reflectedLight.indirectDiffuse *= archAO;
        reflectedLight.directDiffuse *= mix(1.0, frameContactAO, 0.52) * mix(0.80, 1.0, floorCornerAO);`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        // 建筑宽肩柔边洗墙间接回光（无尖锐三角锥，模拟真实美术馆柔光透镜配光与地面漫反射回光）
        {
          float lTheta = atan(-vArchWorldPos.z, vArchWorldPos.x);
          float ly = vArchWorldPos.y;
          float drop = max(0.0, uWallHeight - ly);
          vec3 indirectWash = vec3(0.0);
          for (int i = 0; i < ${maxLights}; i++) {
            if (i >= uLightCount) break;
            float inten = uLightIntensities[i];
            if (inten <= 0.001) continue;
            float arcD = (lTheta - uLightAngles[i]) * uWallRadius;
            // 宽肩高斯分布（顶部即具备柔和宽度，彻底消除尖顶倒 V 锥形）
            float spread = (1.18 + 0.44 * drop) * uLightWidths[i];
            float horiz = exp(-pow(arcD / spread, 2.0) * 1.15);
            float topSoft = smoothstep(uWallHeight + 0.15, uWallHeight - 1.15, ly);
            float aimBell = exp(-pow((ly - 2.30) / 2.40, 2.0) * 0.72);
            float vert = topSoft * (0.36 * exp(-drop * 0.24) + 0.64 * aimBell);
            float normalMicro = clamp(0.78 + 0.22 * normal.y + 0.14 * abs(normal.x), 0.68, 1.14);
            indirectWash += vec3(1.0, 0.87, 0.72) * horiz * vert * inten * normalMicro;
          }
          // 极轻的地板漫反射暖光上扬（让墙下部不会死黑）
          float floorBounceUp = exp(-ly * 0.65) * 0.045;
          reflectedLight.indirectDiffuse += diffuseColor.rgb * (indirectWash * 0.30 + vec3(0.92, 0.85, 0.76) * floorBounceUp);
        }`
      );
  };

  mat.customProgramCacheKey = () => `gallery-wall-pbr-v2-${side}`;
  return mat;
}

/**
 * 创建真实 PBR 半哑光细磨混凝土地面材质
 * - 双尺度非重复纹理混合（消除远景重复暗点）+ 细磨粗糙度变化 + 现浇伸缩切缝 + 随视角移动的柔光反射
 */
function createFloorPBRMaterial({
  textures,
  outerLights,
  innerLights,
}) {
  const oAngles = new Float32Array(MAX_OUTER_LIGHTS);
  const oIntens = new Float32Array(MAX_OUTER_LIGHTS);
  const oCount = Math.min(outerLights.length, MAX_OUTER_LIGHTS);
  for (let i = 0; i < oCount; i++) {
    oAngles[i] = outerLights[i].theta;
    oIntens[i] = outerLights[i].floorBounce;
  }

  const iAngles = new Float32Array(MAX_INNER_LIGHTS);
  const iIntens = new Float32Array(MAX_INNER_LIGHTS);
  const iCount = Math.min(innerLights.length, MAX_INNER_LIGHTS);
  for (let i = 0; i < iCount; i++) {
    iAngles[i] = innerLights[i].theta;
    iIntens[i] = innerLights[i].floorBounce;
  }

  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xc8c7c5),
    map: textures.floor.albedo,
    normalMap: textures.floor.normal,
    normalScale: new THREE.Vector2(0.52, 0.52),
    roughnessMap: textures.floor.roughness,
    roughness: 0.94,
    aoMap: textures.floor.ao,
    aoMapIntensity: 0.64,
    metalness: 0.0,
    envMapIntensity: 1.12,
  });

  const uniforms = {
    uMacroMap: { value: textures.wall.macro },
    uInnerRadius: { value: ARCH.innerRadius },
    uOuterRadius: { value: ARCH.outerRadius },
    uCenterRadius: { value: ARCH.centerRadius },
    uOuterCount: { value: oCount },
    uOuterAngles: { value: oAngles },
    uOuterIntens: { value: oIntens },
    uInnerCount: { value: iCount },
    uInnerAngles: { value: iAngles },
    uInnerIntens: { value: iIntens },
  };

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vFloorWorldPos;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vFloorWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uMacroMap;
        uniform float uInnerRadius;
        uniform float uOuterRadius;
        uniform float uCenterRadius;
        uniform int uOuterCount;
        uniform float uOuterAngles[${MAX_OUTER_LIGHTS}];
        uniform float uOuterIntens[${MAX_OUTER_LIGHTS}];
        uniform int uInnerCount;
        uniform float uInnerAngles[${MAX_INNER_LIGHTS}];
        uniform float uInnerIntens[${MAX_INNER_LIGHTS}];
        varying vec3 vFloorWorldPos;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        {
          float fTheta = atan(-vFloorWorldPos.z, vFloorWorldPos.x);
          float fRad = length(vFloorWorldPos.xz);
          float fArc = fTheta * uCenterRadius;

          // 旋转双尺度采样彻底消除远景周期性小暗斑
          vec2 rotUv = vec2(vMapUv.x * 0.61 - vMapUv.y * 0.43 + 0.37, vMapUv.x * 0.43 + vMapUv.y * 0.61 + 0.19);
          vec4 altFloor = texture2D(map, rotUv);
          float fMacro1 = texture2D(uMacroMap, vec2(fArc * 0.062 + 0.17, (fRad - uInnerRadius) * 0.16)).r;
          float fMacro2 = texture2D(uMacroMap, vec2(fArc * 0.024 - 0.41, (fRad - uInnerRadius) * 0.07 + 0.3)).r;
          float fMacro = mix(fMacro1, fMacro2, 0.45);
          diffuseColor.rgb = mix(diffuseColor.rgb, altFloor.rgb, smoothstep(0.25, 0.78, fMacro) * 0.62);

          // 中性偏石炭灰细磨混凝土色温校正（避免整体发棕）
          float flum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          diffuseColor.rgb = mix(vec3(flum * 0.98, flum * 0.99, flum * 1.02), diffuseColor.rgb, 0.52);
          diffuseColor.rgb *= mix(0.84, 1.18, fMacro);

          // 现浇细磨混凝土施工切缝（5.0m 间距，极细 8mm 暗槽）
          float jointPhase = abs(fract((fArc + 2.5) / 5.0) - 0.5) * 5.0;
          float sawCut = 1.0 - smoothstep(0.003, 0.011, jointPhase);
          diffuseColor.rgb *= (1.0 - sawCut * 0.22);
        }`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        {
          float rfArc = atan(-vFloorWorldPos.z, vFloorWorldPos.x) * uCenterRadius;
          float rfRad = length(vFloorWorldPos.xz);
          vec2 rotUvR = vec2(vRoughnessMapUv.x * 0.61 - vRoughnessMapUv.y * 0.43 + 0.37, vRoughnessMapUv.x * 0.43 + vRoughnessMapUv.y * 0.61 + 0.19);
          float altRough = texture2D(roughnessMap, rotUvR).g;
          float rMacroF = texture2D(uMacroMap, vec2(rfArc * 0.055 - 0.23, (rfRad - uInnerRadius) * 0.19)).r;
          float baseR = mix(roughnessFactor, altRough, smoothstep(0.25, 0.78, rMacroF) * 0.55);
          float jPhaseR = abs(fract((rfArc + 2.5) / 5.0) - 0.5) * 5.0;
          float sawCutR = 1.0 - smoothstep(0.003, 0.012, jPhaseR);
          // 半哑光细磨混凝土粗糙度 0.38–0.70，保留真实打磨光泽差（非镜面）
          roughnessFactor = clamp(mix(0.39, 0.68, baseR) + (rMacroF - 0.5) * 0.13 + sawCutR * 0.24, 0.34, 0.88);
        }`
      )
      .replace(
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
        float rPos = length(vFloorWorldPos.xz);
        float dOuter = max(0.0, uOuterRadius - rPos);
        float dInner = max(0.0, rPos - uInnerRadius);
        float edgeAO = mix(0.56, 1.0, smoothstep(0.0, 0.26, dOuter))
                     * mix(0.58, 1.0, smoothstep(0.0, 0.26, dInner));
        reflectedLight.indirectDiffuse *= edgeAO;
        reflectedLight.indirectSpecular *= mix(0.48, 1.0, edgeAO);`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        {
          float flTheta = atan(-vFloorWorldPos.z, vFloorWorldPos.x);
          float flRad = length(vFloorWorldPos.xz);
          float dOut = max(0.0, uOuterRadius - flRad);
          float dIn = max(0.0, flRad - uInnerRadius);
          vec3 Vw = normalize(cameraPosition - vFloorWorldPos);
          float ndv = clamp(Vw.y, 0.0, 1.0);
          float fresnel = pow(1.0 - ndv, 3.0) * (1.0 - roughnessFactor * 0.64);
          float specMod = clamp(1.22 - roughnessFactor, 0.22, 0.82);

          vec3 bounceDiff = vec3(0.0);
          vec3 bounceSpec = vec3(0.0);

          for (int i = 0; i < ${MAX_OUTER_LIGHTS}; i++) {
            if (i >= uOuterCount) break;
            float inten = uOuterIntens[i];
            if (inten <= 0.001) continue;
            float arcD = (flTheta - uOuterAngles[i]) * flRad;
            float spread = 1.65 + dOut * 0.68;
            float pool = exp(-pow(arcD / spread, 2.0) * 1.05) * exp(-dOut * 0.38) * inten;
            bounceDiff += vec3(1.0, 0.87, 0.72) * pool;

            vec3 lightPos = vec3((uOuterRadius - 1.15) * cos(uOuterAngles[i]), 4.2, -(uOuterRadius - 1.15) * sin(uOuterAngles[i]));
            vec3 Ldir = normalize(lightPos - vFloorWorldPos);
            vec3 Hdir = normalize(Ldir + Vw);
            float ndh = clamp(dot(vec3(0.0, 1.0, 0.0), Hdir), 0.0, 1.0);
            float roughPow = mix(30.0, 7.0, roughnessFactor);
            float specLobe = pow(ndh, roughPow) * specMod * exp(-length(lightPos - vFloorWorldPos) * 0.105);
            bounceSpec += vec3(1.0, 0.89, 0.76) * specLobe * inten;
          }

          for (int i = 0; i < ${MAX_INNER_LIGHTS}; i++) {
            if (i >= uInnerCount) break;
            float inten = uInnerIntens[i];
            if (inten <= 0.001) continue;
            float arcD = (flTheta - uInnerAngles[i]) * flRad;
            float spread = 1.55 + dIn * 0.64;
            float pool = exp(-pow(arcD / spread, 2.0) * 1.08) * exp(-dIn * 0.42) * inten;
            bounceDiff += vec3(0.98, 0.86, 0.72) * pool * 0.85;

            vec3 lightPos = vec3((uInnerRadius + 1.15) * cos(uInnerAngles[i]), 4.2, -(uInnerRadius + 1.15) * sin(uInnerAngles[i]));
            vec3 Ldir = normalize(lightPos - vFloorWorldPos);
            vec3 Hdir = normalize(Ldir + Vw);
            float ndh = clamp(dot(vec3(0.0, 1.0, 0.0), Hdir), 0.0, 1.0);
            float roughPow = mix(30.0, 7.0, roughnessFactor);
            float specLobe = pow(ndh, roughPow) * specMod * exp(-length(lightPos - vFloorWorldPos) * 0.105);
            bounceSpec += vec3(0.98, 0.87, 0.74) * specLobe * inten * 0.76;
          }

          reflectedLight.indirectDiffuse += diffuseColor.rgb * bounceDiff * 0.22;
          reflectedLight.indirectSpecular += bounceSpec * (0.055 + 0.14 * fresnel);
        }`
      );
  };

  mat.customProgramCacheKey = () => 'gallery-floor-pbr-v2';
  return mat;
}

/**
 * 创建真实 PBR 哑光暗色建筑天花板材质（可辨识微抹灰质感、建筑拼缝、周边阴角层次与柔和向上漫反射回光）
 */
function createCeilingPBRMaterial(textures, outerLights, innerLights) {
  const oAngles = new Float32Array(MAX_OUTER_LIGHTS);
  const oIntens = new Float32Array(MAX_OUTER_LIGHTS);
  const oCount = Math.min(outerLights.length, MAX_OUTER_LIGHTS);
  for (let i = 0; i < oCount; i++) {
    oAngles[i] = outerLights[i].theta;
    oIntens[i] = outerLights[i].ceilingBounce;
  }

  const iAngles = new Float32Array(MAX_INNER_LIGHTS);
  const iIntens = new Float32Array(MAX_INNER_LIGHTS);
  const iCount = Math.min(innerLights.length, MAX_INNER_LIGHTS);
  for (let i = 0; i < iCount; i++) {
    iAngles[i] = innerLights[i].theta;
    iIntens[i] = innerLights[i].ceilingBounce;
  }

  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xe6e4e2),
    map: textures.ceiling.albedo,
    normalMap: textures.ceiling.normal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: textures.ceiling.roughness,
    roughness: 0.96,
    metalness: 0.0,
    envMapIntensity: 0.48,
  });

  const uniforms = {
    uInnerRadius: { value: ARCH.innerRadius },
    uOuterRadius: { value: ARCH.outerRadius },
    uCenterRadius: { value: ARCH.centerRadius },
    uOuterCount: { value: oCount },
    uOuterAngles: { value: oAngles },
    uOuterIntens: { value: oIntens },
    uInnerCount: { value: iCount },
    uInnerAngles: { value: iAngles },
    uInnerIntens: { value: iIntens },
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
        uniform float uInnerRadius;
        uniform float uOuterRadius;
        uniform float uCenterRadius;
        uniform int uOuterCount;
        uniform float uOuterAngles[${MAX_OUTER_LIGHTS}];
        uniform float uOuterIntens[${MAX_OUTER_LIGHTS}];
        uniform int uInnerCount;
        uniform float uInnerAngles[${MAX_INNER_LIGHTS}];
        uniform float uInnerIntens[${MAX_INNER_LIGHTS}];
        varying vec3 vCeilWorldPos;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        {
          // 适度抬升暗顶漫反射基准并加入建筑石膏吊顶 5m 细阴缝，彻底消除“纯黑空洞”感
          float clum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          diffuseColor.rgb = mix(vec3(clum * 0.99, clum * 0.995, clum * 1.02), diffuseColor.rgb, 0.5) * 1.85 + vec3(0.012);
          float cArc = atan(-vCeilWorldPos.z, vCeilWorldPos.x) * uCenterRadius;
          float seamPhase = abs(fract((cArc + 2.5) / 5.0) - 0.5) * 5.0;
          float seam = 1.0 - smoothstep(0.005, 0.018, seamPhase);
          diffuseColor.rgb *= (1.0 - seam * 0.30);
        }`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        {
          float cTheta = atan(-vCeilWorldPos.z, vCeilWorldPos.x);
          float cRad = length(vCeilWorldPos.xz);
          float dOut = max(0.0, uOuterRadius - cRad);
          float dIn = max(0.0, cRad - uInnerRadius);
          float edgeShadow = mix(0.50, 1.0, smoothstep(0.0, 0.28, dOut)) * mix(0.50, 1.0, smoothstep(0.0, 0.28, dIn));
          vec3 upBounce = vec3(0.0);
          for (int i = 0; i < ${MAX_OUTER_LIGHTS}; i++) {
            if (i >= uOuterCount) break;
            float arcD = (cTheta - uOuterAngles[i]) * cRad;
            float g = exp(-pow(arcD / 2.6, 2.0)) * exp(-abs(dOut - 1.15) * 0.58) * uOuterIntens[i];
            upBounce += vec3(0.98, 0.86, 0.72) * g;
          }
          for (int i = 0; i < ${MAX_INNER_LIGHTS}; i++) {
            if (i >= uInnerCount) break;
            float arcD = (cTheta - uInnerAngles[i]) * cRad;
            float g = exp(-pow(arcD / 2.5, 2.0)) * exp(-abs(dIn - 1.15) * 0.60) * uInnerIntens[i];
            upBounce += vec3(0.95, 0.84, 0.70) * g;
          }
          // 柔和中性建筑顶部底光 + 来自受光墙面与地面的向上暖回光
          reflectedLight.indirectDiffuse += diffuseColor.rgb * (vec3(0.24, 0.235, 0.245) + upBounce * 0.58) * edgeShadow;
        }`
      );
  };

  mat.customProgramCacheKey = () => 'gallery-ceiling-pbr-v2';
  return mat;
}

/**
 * 构建美术馆建筑构件：两侧薄型建筑踢脚收口、顶棚阴角收口、双侧弧形嵌入式照明轨道与可清晰辨认的实体轨道射灯灯具
 */
function buildArchitecturalFixtures(scene, thetaMin, thetaMax, outerLightConfigs, innerLightConfigs) {
  const trimGroup = new THREE.Group();

  // 1. 两侧墙脚薄型建筑踢脚板
  const baseboardMat = new THREE.MeshStandardMaterial({
    color: 0x2a2826,
    roughness: 0.48,
    metalness: 0.38,
    envMapIntensity: 0.82,
  });
  const revealMat = new THREE.MeshStandardMaterial({
    color: 0x0f0e0d,
    roughness: 0.86,
    metalness: 0.08,
  });

  const baseH = 0.072;
  const baseThick = 0.013;
  const outerBaseFace = new THREE.Mesh(
    buildCurvedWallGeometry(ARCH.outerRadius - baseThick, baseH, thetaMin, thetaMax, 240, true, 4.0),
    baseboardMat
  );
  outerBaseFace.receiveShadow = true;
  trimGroup.add(outerBaseFace);

  trimGroup.add(
    new THREE.Mesh(
      buildCurvedRingGeometry(ARCH.outerRadius - baseThick, ARCH.outerRadius, baseH, thetaMin, thetaMax, 240, true, 4.0),
      baseboardMat
    )
  );

  const innerBaseFace = new THREE.Mesh(
    buildCurvedWallGeometry(ARCH.innerRadius + baseThick, baseH, thetaMin, thetaMax, 240, false, 4.0),
    baseboardMat
  );
  innerBaseFace.receiveShadow = true;
  trimGroup.add(innerBaseFace);

  trimGroup.add(
    new THREE.Mesh(
      buildCurvedRingGeometry(ARCH.innerRadius, ARCH.innerRadius + baseThick, baseH, thetaMin, thetaMax, 240, true, 4.0),
      baseboardMat
    )
  );

  // 2. 顶部壁面阴角阴影缝收口线
  const coveH = 0.045;
  trimGroup.add(
    new THREE.Mesh(
      buildCurvedRingGeometry(ARCH.outerRadius - 0.065, ARCH.outerRadius, ARCH.wallHeight - coveH, thetaMin, thetaMax, 180, false, 4.0),
      revealMat
    )
  );
  trimGroup.add(
    new THREE.Mesh(
      buildCurvedRingGeometry(ARCH.innerRadius, ARCH.innerRadius + 0.065, ARCH.wallHeight - coveH, thetaMin, thetaMax, 180, false, 4.0),
      revealMat
    )
  );

  // 3. 天花板双侧嵌入式暗枪灰金属照明轨道（距墙 1.24m，使射灯配光呈自然美术馆宽肩洗墙）
  const trackMat = new THREE.MeshStandardMaterial({
    color: 0x2b2927,
    roughness: 0.36,
    metalness: 0.60,
    envMapIntensity: 0.95,
  });
  const trackRadiusOuter = ARCH.outerRadius - 1.24;
  const trackRadiusInner = ARCH.innerRadius + 1.24;
  const trackHalfW = 0.036;
  const trackY = ARCH.wallHeight - 0.038;

  for (const tr of [trackRadiusOuter, trackRadiusInner]) {
    trimGroup.add(
      new THREE.Mesh(
        buildCurvedRingGeometry(tr - trackHalfW, tr + trackHalfW, trackY, thetaMin, thetaMax, 220, false, 4.0),
        trackMat
      )
    );
    const trackSideA = new THREE.Mesh(
      buildCurvedWallGeometry(tr - trackHalfW, 0.038, thetaMin, thetaMax, 220, true, 4.0),
      trackMat
    );
    trackSideA.position.y = trackY;
    trimGroup.add(trackSideA);

    const trackSideB = new THREE.Mesh(
      buildCurvedWallGeometry(tr + trackHalfW, 0.038, thetaMin, thetaMax, 220, false, 4.0),
      trackMat
    );
    trackSideB.position.y = trackY;
    trimGroup.add(trackSideB);
  }

  // 4. 实体圆柱形美术馆专业轨道射灯灯具（清晰可辨的灯体轮廓、枪灰阳极铝壳、暖铜散热环与内嵌暖光透镜）
  const fixtureBodyMat = new THREE.MeshStandardMaterial({
    color: 0x353230,
    roughness: 0.34,
    metalness: 0.62,
    envMapIntensity: 1.05,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0x5c4f42,
    roughness: 0.38,
    metalness: 0.72,
    envMapIntensity: 1.1,
  });
  const baffleMat = new THREE.MeshStandardMaterial({
    color: 0x100e0d,
    roughness: 0.9,
    metalness: 0.1,
  });
  const adapterGeo = new THREE.BoxGeometry(0.074, 0.044, 0.125);
  const stemGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.115, 10);
  const barrelGeo = new THREE.CylinderGeometry(0.054, 0.058, 0.205, 18);
  const collarGeo = new THREE.CylinderGeometry(0.059, 0.059, 0.016, 18);
  const snootGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.036, 18, 1, true);
  const lensGeo = new THREE.CircleGeometry(0.040, 18);

  function addLampFixture(theta, side, trackR, aimY, lensGlow, aimOffsetTheta = 0) {
    const lampGroup = new THREE.Group();
    const lx = trackR * Math.cos(theta);
    const lz = -trackR * Math.sin(theta);
    lampGroup.position.set(lx, trackY, lz);

    const adapter = new THREE.Mesh(adapterGeo, fixtureBodyMat);
    adapter.position.y = -0.022;
    adapter.rotation.y = theta;
    lampGroup.add(adapter);

    const stem = new THREE.Mesh(stemGeo, fixtureBodyMat);
    stem.position.y = -0.082;
    lampGroup.add(stem);

    const headPivot = new THREE.Group();
    headPivot.position.y = -0.165;
    lampGroup.add(headPivot);

    const headWorld = new THREE.Vector3(lx, trackY - 0.165, lz);
    const targetR = side === 'outer' ? ARCH.outerRadius - 0.06 : ARCH.innerRadius + 0.06;
    const tTheta = theta + aimOffsetTheta;
    const targetWorld = new THREE.Vector3(
      targetR * Math.cos(tTheta),
      aimY ?? ARCH.frameCenterY,
      -targetR * Math.sin(tTheta)
    );

    const aimDir = targetWorld.clone().sub(headWorld).normalize();
    headPivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), aimDir);

    const barrel = new THREE.Mesh(barrelGeo, fixtureBodyMat);
    barrel.position.y = -0.015;
    headPivot.add(barrel);

    const collar = new THREE.Mesh(collarGeo, collarMat);
    collar.position.y = -0.085;
    headPivot.add(collar);

    const snoot = new THREE.Mesh(snootGeo, baffleMat);
    snoot.position.y = -0.122;
    headPivot.add(snoot);

    const g = clamp(lensGlow ?? 0.85, 0.30, 1.0);
    const lensMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.0 * g, 0.89 * g, 0.72 * g),
    });
    const lens = new THREE.Mesh(lensGeo, lensMat);
    lens.position.y = -0.112;
    lens.rotation.x = Math.PI * 0.5;
    headPivot.add(lens);

    trimGroup.add(lampGroup);
  }

  outerLightConfigs.forEach((cfg) => {
    if (cfg.dualPair) {
      // 主展位 3.4m 宽海报上方配置真实美术馆双联轨道射灯
      addLampFixture(cfg.theta - 0.019, 'outer', trackRadiusOuter, cfg.aimY, cfg.lensGlow, 0.004);
      addLampFixture(cfg.theta + 0.019, 'outer', trackRadiusOuter, cfg.aimY, cfg.lensGlow * 0.96, -0.004);
    } else {
      addLampFixture(cfg.theta, 'outer', trackRadiusOuter, cfg.aimY, cfg.lensGlow);
    }
  });

  innerLightConfigs.forEach((cfg) => {
    addLampFixture(cfg.theta, 'inner', trackRadiusInner, cfg.aimY, cfg.lensGlow);
  });

  scene.add(trimGroup);
  return { trimGroup, trackRadiusOuter, trackRadiusInner, trackY };
}

/**
 * 构建带 2.5mm 真实倒角的美术馆外画框条
 */
function buildBeveledFrameRails(frameWidth, frameHeight, border, totalDepth, frameMat) {
  const group = new THREE.Group();
  const bevel = 0.0026;
  const innerW = frameWidth - border * 2;
  const innerH = frameHeight - border * 2;

  const shape = new THREE.Shape();
  shape.moveTo(-frameWidth * 0.5, -frameHeight * 0.5);
  shape.lineTo(frameWidth * 0.5, -frameHeight * 0.5);
  shape.lineTo(frameWidth * 0.5, frameHeight * 0.5);
  shape.lineTo(-frameWidth * 0.5, frameHeight * 0.5);
  shape.closePath();

  const hole = new THREE.Path();
  hole.moveTo(-innerW * 0.5, -innerH * 0.5);
  hole.lineTo(-innerW * 0.5, innerH * 0.5);
  hole.lineTo(innerW * 0.5, innerH * 0.5);
  hole.lineTo(innerW * 0.5, -innerH * 0.5);
  hole.closePath();
  shape.holes.push(hole);

  const extrudeGeom = new THREE.ExtrudeGeometry(shape, {
    depth: totalDepth - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: 0,
    bevelSegments: 2,
  });

  const uvAttr = extrudeGeom.attributes.uv;
  for (let i = 0; i < uvAttr.count; i++) {
    uvAttr.setXY(i, uvAttr.getX(i) * 0.85, uvAttr.getY(i) * 0.85);
  }
  extrudeGeom.computeVertexNormals();

  const mesh = new THREE.Mesh(extrudeGeom, frameMat);
  mesh.position.z = -(totalDepth - bevel * 2) * 0.5;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  return { group, mesh };
}

/**
 * 绘制画框下方两行高清无衬线展签
 */
function drawPlaqueCanvas(canvas, issue, isCompactPortrait) {
  const W = canvas.width;
  const H = canvas.height;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, H);

  const metaLine = `${issue.number} · ${issue.date}`;
  const titleLine = issue.theme;

  const sansStack =
    '"Noto Sans SC", "Noto Sans CJK SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, -apple-system, sans-serif';
  const monoStack =
    '"JetBrains Mono", "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

  let metaSize = isCompactPortrait ? 52 : 42;
  let titleSize = isCompactPortrait ? 90 : 74;

  const maxTextWidth = W * 0.84;
  ctx.font = `600 ${titleSize}px ${sansStack}`;
  let measuredTitle = ctx.measureText(titleLine);
  while (measuredTitle.width > maxTextWidth && titleSize > 48) {
    titleSize -= 2;
    ctx.font = `600 ${titleSize}px ${sansStack}`;
    measuredTitle = ctx.measureText(titleLine);
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  ctx.font = `500 ${metaSize}px ${monoStack}`;
  const metaMetrics = ctx.measureText(metaLine);
  const metaAsc = metaMetrics.actualBoundingBoxAscent || metaSize * 0.78;
  const metaDesc = metaMetrics.actualBoundingBoxDescent || metaSize * 0.22;
  const metaH = metaAsc + metaDesc;

  ctx.font = `600 ${titleSize}px ${sansStack}`;
  const titleMetrics = ctx.measureText(titleLine);
  const titleAsc = titleMetrics.actualBoundingBoxAscent || titleSize * 0.86;
  const titleDesc = titleMetrics.actualBoundingBoxDescent || titleSize * 0.18;
  const titleH = titleAsc + titleDesc;

  const gap = isCompactPortrait ? 24 : 22;
  const totalH = metaH + gap + titleH;
  const topY = Math.max(14, (H - totalH) * 0.48);

  ctx.font = `500 ${metaSize}px ${monoStack}`;
  ctx.fillStyle = '#9D9589';
  ctx.fillText(metaLine, W * 0.5, topY + metaAsc);

  ctx.font = `600 ${titleSize}px ${sansStack}`;
  ctx.fillStyle = '#EAE3D8';
  ctx.fillText(titleLine, W * 0.5, topY + metaH + gap + titleAsc);
}

/** 绘制亚麻装裱底板中央的克制空位文字 */
function drawReservedLabelCanvas(canvas, labelText) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = '500 64px "Noto Sans SC", "Noto Sans CJK SC", "PingFang SC", system-ui, sans-serif';
  ctx.fillStyle = '#9A9389';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(labelText, canvas.width * 0.5, canvas.height * 0.5);
}

/**
 * 创建海报艺术微喷纸 PBR 材质（接收真实双联展位射灯、细微棉纸法线与内框缘极细遮蔽）
 */
function createPosterPaperMaterial(posterTex, paperNormalTex) {
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xfaf7f0),
    map: posterTex,
    normalMap: paperNormalTex,
    normalScale: new THREE.Vector2(0.06, 0.06),
    roughness: 0.86,
    metalness: 0.0,
    envMapIntensity: 0.14,
  });

  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <aomap_fragment>',
      `#include <aomap_fragment>
      float edgeLeft = smoothstep(0.0, 0.016, vMapUv.x);
      float edgeRight = smoothstep(0.0, 0.016, 1.0 - vMapUv.x);
      float edgeTop = smoothstep(0.0, 0.032, 1.0 - vMapUv.y);
      float edgeBottom = smoothstep(0.0, 0.020, vMapUv.y);
      float rabbetAO = mix(0.78, 1.0, edgeLeft * edgeRight * edgeBottom) * mix(0.72, 1.0, edgeTop);
      reflectedLight.directDiffuse *= rabbetAO;
      reflectedLight.indirectDiffuse *= rabbetAO;`
    );
  };
  mat.customProgramCacheKey = () => 'gallery-poster-paper-pbr-v2';
  return mat;
}

/**
 * 为空画框亚麻背板增加真实内框缘阴影（上沿深、左右浅，消除平贴感）
 */
function createArchivalLinenMaterial(textures, tintHex) {
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(tintHex),
    map: textures.linen.map,
    normalMap: textures.paper.normal,
    normalScale: new THREE.Vector2(0.18, 0.18),
    roughnessMap: textures.linen.roughnessMap,
    roughness: 0.96,
    metalness: 0.0,
    envMapIntensity: 0.16,
  });
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <aomap_fragment>',
      `#include <aomap_fragment>
      vec2 baseUv = vMapUv / vec2(9.0, 5.0);
      float eL = smoothstep(0.0, 0.05, baseUv.x);
      float eR = smoothstep(0.0, 0.05, 1.0 - baseUv.x);
      float eT = smoothstep(0.0, 0.11, 1.0 - baseUv.y);
      float eB = smoothstep(0.0, 0.04, baseUv.y);
      float innerShadow = mix(0.58, 1.0, eL * eR * eB) * mix(0.48, 1.0, eT);
      reflectedLight.directDiffuse *= innerShadow;
      reflectedLight.indirectDiffuse *= innerShadow;`
    );
  };
  mat.customProgramCacheKey = () => `gallery-linen-mat-${tintHex}`;
  return mat;
}

/**
 * 构建已刊画框组件（16:9 原图零裁切 + 倒角暗胡桃木画框 + 内凹阴影槽 + 真实投影）
 */
function buildIssueExhibit(issue, theta, side, maxAnisotropy, textureLoader, textures, onTextureReady) {
  const mountR = computeFrameMountRadius(side, FRAME_W, ARCH.frameDepth);
  const group = new THREE.Group();
  group.position.set(
    mountR * Math.cos(theta),
    ARCH.frameCenterY,
    -mountR * Math.sin(theta)
  );
  group.rotation.y = computeWallRotationY(side, theta);

  const mountMat = new THREE.MeshStandardMaterial({
    color: 0x0f0e0d,
    roughness: 0.88,
    metalness: 0.1,
  });
  const mountW = side === 'inner' ? FRAME_W * 0.62 : FRAME_W - 0.34;
  const mountD = side === 'inner' ? 0.08 : 0.14;
  const mountMesh = new THREE.Mesh(
    new THREE.BoxGeometry(mountW, FRAME_H - 0.22, mountD),
    mountMat
  );
  mountMesh.position.z = -(ARCH.frameDepth * 0.5 + mountD * 0.5 - 0.01);
  mountMesh.castShadow = true;
  mountMesh.receiveShadow = true;
  group.add(mountMesh);

  // 海报飞出查看时留在画框里的暗亚麻装裱底板
  const backingMat = createArchivalLinenMaterial(textures, 0x3b3834);
  const backingMesh = new THREE.Mesh(
    new THREE.BoxGeometry(FRAME_W - 0.016, FRAME_H - 0.016, ARCH.frameDepth - 0.014),
    backingMat
  );
  backingMesh.position.z = -0.007;
  backingMesh.castShadow = true;
  backingMesh.receiveShadow = true;
  group.add(backingMesh);

  // 深黑胡桃木实木倒角画框（克制深色，倒角边缘捕捉顶部双射灯高光）
  const frameMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x6d655d),
    map: textures.frame.albedo,
    normalMap: textures.frame.normal,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughnessMap: textures.frame.roughness,
    roughness: 0.72,
    metalness: 0.14,
    envMapIntensity: 0.92,
  });
  const frameDepthWithLip = ARCH.frameDepth + 0.016;
  const beveledFrame = buildBeveledFrameRails(
    FRAME_W,
    FRAME_H,
    ARCH.frameBorder,
    frameDepthWithLip,
    frameMat
  );
  beveledFrame.group.position.z = 0.008;
  group.add(beveledFrame.group);

  // 完整 16:9 艺术微喷纸海报面
  const posterTex = textureLoader.load(issue.posterFull, () => {
    if (onTextureReady) onTextureReady();
  });
  posterTex.colorSpace = THREE.SRGBColorSpace;
  posterTex.anisotropy = maxAnisotropy;
  posterTex.minFilter = THREE.LinearMipmapLinearFilter;
  posterTex.magFilter = THREE.LinearFilter;

  const posterMat = createPosterPaperMaterial(posterTex, textures.paper.normal);
  const posterMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(ARCH.posterWidth, ARCH.posterHeight),
    posterMat
  );
  posterMesh.position.z = ARCH.frameDepth * 0.5 + 0.004;
  posterMesh.receiveShadow = true;
  posterMesh.userData = { issueId: issue.id, interactive: true, wallSide: side };
  group.add(posterMesh);

  // 画框下方两行高清无衬线展签（低自发光，由射灯自然照亮）
  const plaqueCanvas = document.createElement('canvas');
  plaqueCanvas.width = 1600;
  plaqueCanvas.height = 224;
  drawPlaqueCanvas(plaqueCanvas, issue, false);

  const plaqueTex = new THREE.CanvasTexture(plaqueCanvas);
  plaqueTex.colorSpace = THREE.SRGBColorSpace;
  plaqueTex.anisotropy = maxAnisotropy;
  plaqueTex.minFilter = THREE.LinearMipmapLinearFilter;
  plaqueTex.magFilter = THREE.LinearFilter;

  const plaqueW = FRAME_W * 0.96;
  const plaqueH = plaqueW * (plaqueCanvas.height / plaqueCanvas.width);
  const plaqueMat = new THREE.MeshStandardMaterial({
    map: plaqueTex,
    transparent: true,
    opacity: 1.0,
    roughness: 0.92,
    metalness: 0.0,
    emissiveMap: plaqueTex,
    emissive: new THREE.Color(0x90877b),
    emissiveIntensity: 0.22,
    depthWrite: false,
    depthTest: true,
  });
  const plaqueMesh = new THREE.Mesh(new THREE.PlaneGeometry(plaqueW, plaqueH), plaqueMat);
  plaqueMesh.position.set(0, -FRAME_H * 0.5 - 0.11 - plaqueH * 0.5, ARCH.frameDepth * 0.5 + 0.006);
  plaqueMesh.userData = { issueId: issue.id, interactive: true, wallSide: side };
  group.add(plaqueMesh);

  const hitW = FRAME_W + 0.16;
  const hitH = FRAME_H + 0.14 + plaqueH;
  const hitMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(hitW, hitH),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.set(0, -(0.14 + plaqueH) * 0.5, ARCH.frameDepth * 0.5 + 0.025);
  hitMesh.userData = { issueId: issue.id, interactive: true, wallSide: side };
  group.add(hitMesh);

  return {
    type: 'issue',
    side,
    issue,
    theta,
    group,
    posterMesh,
    posterTex,
    plaqueMesh,
    plaqueCanvas,
    plaqueTex,
    plaqueMat,
    posterMat,
    frameMat,
    hitMesh,
    frameWidth: FRAME_W,
    frameHeight: FRAME_H,
    worldNormal: computeWallNormal(side, theta),
    worldCenter: group.position.clone(),
    lastCompactMode: false,
    redrawPlaque(isCompactPortrait) {
      drawPlaqueCanvas(plaqueCanvas, issue, isCompactPortrait);
      plaqueTex.needsUpdate = true;
      this.lastCompactMode = isCompactPortrait;
    },
  };
}

/**
 * 构建真实受光的预留展位（精致细框暗木画框 + 亚麻织物装裱底板 + 真实框内阴影与贴墙投影）
 */
function buildReservedExhibit(slot, theta, side, maxAnisotropy, textures) {
  const width = 2.55;
  const height = 2.55 * (9 / 16);
  const border = 0.038;
  const depth = 0.052;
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

  const mountD = side === 'inner' ? 0.06 : 0.10;
  const mountMesh = new THREE.Mesh(
    new THREE.BoxGeometry(frameWidth * 0.66, frameHeight - 0.18, mountD),
    new THREE.MeshStandardMaterial({ color: 0x0e0d0c, roughness: 0.92 })
  );
  mountMesh.position.z = -(depth * 0.5 + mountD * 0.5 - 0.01);
  mountMesh.castShadow = true;
  group.add(mountMesh);

  const frameMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x5e5750),
    map: textures.frame.albedo,
    normalMap: textures.frame.normal,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughnessMap: textures.frame.roughness,
    roughness: 0.72,
    metalness: 0.14,
    envMapIntensity: 0.85,
  });

  const backingMesh = new THREE.Mesh(
    new THREE.BoxGeometry(frameWidth - 0.014, frameHeight - 0.014, depth - 0.012),
    new THREE.MeshStandardMaterial({ color: 0x151412, roughness: 0.92 })
  );
  backingMesh.position.z = -0.008;
  backingMesh.castShadow = true;
  backingMesh.receiveShadow = true;
  group.add(backingMesh);

  const rails = buildBeveledFrameRails(frameWidth, frameHeight, border, depth + 0.014, frameMat);
  rails.group.position.z = 0.005;
  group.add(rails.group);

  // 真实亚麻布装裱底板（带精细编织纹与画框内缘投影）
  const backplateMat = createArchivalLinenMaterial(textures, 0x6e6860);
  const backplateMesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), backplateMat);
  backplateMesh.position.z = depth * 0.5 - 0.002;
  backplateMesh.receiveShadow = true;
  backplateMesh.userData = { wallSide: side };
  group.add(backplateMesh);

  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = 512;
  labelCanvas.height = 144;
  drawReservedLabelCanvas(labelCanvas, slot.labelText);
  const labelTex = new THREE.CanvasTexture(labelCanvas);
  labelTex.colorSpace = THREE.SRGBColorSpace;
  labelTex.anisotropy = maxAnisotropy;

  const labelMat = new THREE.MeshStandardMaterial({
    map: labelTex,
    transparent: true,
    roughness: 0.92,
    emissiveMap: labelTex,
    emissive: new THREE.Color(0x787168),
    emissiveIntensity: 0.20,
    depthWrite: false,
  });
  const labelWidth = 1.20;
  const labelMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(labelWidth, (labelWidth * labelCanvas.height) / labelCanvas.width),
    labelMat
  );
  labelMesh.position.z = depth * 0.5 + 0.003;
  group.add(labelMesh);

  return {
    type: 'reserved',
    side,
    slot,
    theta,
    group,
    backplateMesh,
    labelMesh,
    labelMat,
    frameWidth,
    frameHeight,
    worldNormal: computeWallNormal(side, theta),
    worldCenter: group.position.clone(),
    redrawLabel() {
      drawReservedLabelCanvas(labelCanvas, slot.labelText);
      labelTex.needsUpdate = true;
    },
  };
}

/**
 * 构建克制精致的建筑空展框（内墙点缀，深胡桃木细框 + 亚麻装裱底板 + 真实投影，远处留出纯净弧墙）
 */
function buildArchitecturalFrame(theta, side, textures, { width = 2.08, aspect = 1.55, toneHex = 0x5c5750 } = {}) {
  const height = width / aspect;
  const border = 0.036;
  const depth = 0.048;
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
    new THREE.MeshStandardMaterial({ color: 0x0e0d0c, roughness: 0.92 })
  );
  mountMesh.position.z = -(depth * 0.5 + mountD * 0.5 - 0.01);
  mountMesh.castShadow = true;
  group.add(mountMesh);

  const frameMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x555049),
    map: textures.frame.albedo,
    normalMap: textures.frame.normal,
    normalScale: new THREE.Vector2(0.26, 0.26),
    roughnessMap: textures.frame.roughness,
    roughness: 0.72,
    metalness: 0.14,
    envMapIntensity: 0.80,
  });

  const backingMesh = new THREE.Mesh(
    new THREE.BoxGeometry(frameWidth - 0.014, frameHeight - 0.014, depth - 0.012),
    new THREE.MeshStandardMaterial({ color: 0x151412, roughness: 0.92 })
  );
  backingMesh.position.z = -0.006;
  backingMesh.castShadow = true;
  backingMesh.receiveShadow = true;
  group.add(backingMesh);

  const rails = buildBeveledFrameRails(frameWidth, frameHeight, border, depth + 0.014, frameMat);
  rails.group.position.z = 0.005;
  group.add(rails.group);

  const panelMat = createArchivalLinenMaterial(textures, toneHex);
  const panelMesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), panelMat);
  panelMesh.position.z = depth * 0.5 - 0.002;
  panelMesh.receiveShadow = true;
  panelMesh.userData = { wallSide: side };
  group.add(panelMesh);

  return {
    type: 'arch-bay',
    side,
    theta,
    group,
    panelMesh,
    frameWidth,
    frameHeight,
    worldCenter: group.position.clone(),
  };
}

/**
 * 基于走廊几何路径求解相机机位（冻结基线参数）
 */
function solveCameraPose(focusTheta, vw, vh) {
  const aspect = vw / Math.max(1, vh);
  const isPortrait = aspect < 0.85;
  const isShortLandscape = !isPortrait && vh <= 500;

  const centerR = ARCH.centerRadius;

  let lateralOffset;
  let backDistance;
  let yawDeg;
  let pitchDeg;
  let camY;
  let horizontalFov;

  if (isPortrait) {
    lateralOffset = 0.55;
    backDistance = 5.3;
    yawDeg = -4.5;
    pitchDeg = -2.0;
    camY = 1.76;
    horizontalFov = 54;
  } else if (isShortLandscape) {
    lateralOffset = 0.0;
    backDistance = 5.35;
    yawDeg = -5.0;
    pitchDeg = 0;
    camY = 1.80;
    horizontalFov = 76;
  } else {
    lateralOffset = 0.0;
    backDistance = 5.3;
    yawDeg = -6.0;
    pitchDeg = 0;
    camY = 1.80;
    horizontalFov = 76;
  }

  const camR = centerR + lateralOffset;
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
 * 创建单张海报空间飞行材质：
 * uReadMix = 0 时贴合墙上画廊受光纸面；uReadMix = 1 时平滑还原为 100% 准确原色
 */
function createFlyingPosterMaterial(posterTex) {
  return new THREE.ShaderMaterial({
    transparent: false,
    depthTest: true,
    depthWrite: true,
    toneMapped: false,
    uniforms: {
      uMap: { value: posterTex },
      uReadMix: { value: 0.0 },
      uGalleryWarm: { value: new THREE.Vector3(0.955, 0.925, 0.875) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform sampler2D uMap;
      uniform float uReadMix;
      uniform vec3 uGalleryWarm;
      varying vec2 vUv;

      void main() {
        vec4 texel = texture2D(uMap, vUv);
        float vertLight = mix(0.86, 1.02, smoothstep(0.0, 0.85, vUv.y));
        float rabbetX = smoothstep(0.0, 0.016, vUv.x) * smoothstep(0.0, 0.016, 1.0 - vUv.x);
        float rabbetY = smoothstep(0.0, 0.020, vUv.y) * smoothstep(0.0, 0.032, 1.0 - vUv.y);
        float rabbet = mix(0.84, 1.0, rabbetX * rabbetY);
        vec3 galleryLit = texel.rgb * uGalleryWarm * vertLight * rabbet;
        vec3 finalCol = mix(galleryLit, texel.rgb, clamp(uReadMix, 0.0, 1.0));
        gl_FragColor = vec4(finalCol, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

function showFallback() {
  document.documentElement.classList.add('is-fallback');
  const stage = document.getElementById('galleryStage');
  const fallback = document.getElementById('fallbackView');
  if (stage) stage.hidden = true;
  if (fallback) fallback.hidden = false;
}

function initGallery() {
  const stageEl = document.getElementById('galleryStage');
  const canvasWrap = document.getElementById('canvasWrap');
  if (!stageEl || !canvasWrap) return;

  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get('fallback') === '1') {
    showFallback();
    return;
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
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
  renderer.setClearColor(0x0c0b0a, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.28;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.autoClear = false;
  renderer.domElement.className = 'tunnel-canvas';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  canvasWrap.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0c0b0a);
  scene.fog = new THREE.FogExp2(0x0c0b0a, 0.017);
  scene.environment = createGalleryEnvironment(renderer);

  const camera = new THREE.PerspectiveCamera(52, 1, 0.12, 130);

  // 叠加过渡场景：仅在打开/关闭单幅海报时渲染背景压暗幕布与同一张 3D 飞行海报
  const overlayScene = new THREE.Scene();
  const backdropCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  const backdropScene = new THREE.Scene();
  const backdropMat = new THREE.MeshBasicMaterial({
    color: 0x110f0d,
    transparent: true,
    opacity: 0,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const backdropQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), backdropMat);
  backdropQuad.position.z = -1;
  backdropScene.add(backdropQuad);

  // 中性偏微冷的建筑暗部间接漫反射（与 3150K 暖射灯形成真实室内摄影冷暖层次）
  const hemiLight = new THREE.HemisphereLight(0x46484c, 0x262422, 0.62);
  scene.add(hemiLight);

  // 展位角度规划（保持冻结基线）
  const slotStep = ARCH.slotSpacing / ARCH.centerRadius;
  const reservedStep = ARCH.reservedSpacing / ARCH.centerRadius;
  const slotStartRad = ARCH.slotStartDeg * DEG;

  const issueAngles = ISSUES.map((_, idx) => slotStartRad + idx * slotStep);
  const issueSides = ISSUES.map((_, idx) => (idx % 2 === 0 ? 'outer' : 'inner'));
  const lastIssueAngle = issueAngles.at(-1);

  const reservedAngles = RESERVED_SLOTS.map((_, idx) =>
    lastIssueAngle + reservedStep + idx * slotStep
  );
  const reservedSides = RESERVED_SLOTS.map((_, idx) => {
    if (ISSUES.length === 1 && idx === 0) return 'outer';
    return (ISSUES.length + idx) % 2 === 0 ? 'outer' : 'inner';
  });

  const stopAngles = issueAngles.concat(reservedAngles.slice(0, 1));
  const lastExhibitAngle = reservedAngles.at(-1) ?? lastIssueAngle;
  const thetaMax = Math.max(ARCH.thetaMax, lastExhibitAngle + 75 * DEG);

  // 两侧轨道射灯排布：宽角高柔边（penumbra 0.94–0.98）彻底消除尖锐三角锥；主海报上方采用真实美术馆双联射灯重叠洗墙
  const outerLightConfigs = [
    { theta: issueAngles[0] - slotStep, realSpot: true, dualPair: false, castShadow: false, intensity: 17, angleDeg: 48, penumbra: 0.96, color: 0xffecd6, indirectIntensity: 0.14, floorBounce: 0.30, ceilingBounce: 0.36, beamSpread: 1.08, lensGlow: 0.62, aimY: 2.25 },
    { theta: issueAngles[0],            realSpot: true, dualPair: true,  castShadow: true,  shadowSize: 1024, intensity: 28, angleDeg: 45, penumbra: 0.92, color: 0xffe9cf, indirectIntensity: 0.20, floorBounce: 0.72, ceilingBounce: 0.78, beamSpread: 1.15, lensGlow: 0.96, aimY: 2.20 },
    { theta: reservedAngles[0],         realSpot: true, dualPair: false, castShadow: true,  shadowSize: 512,  intensity: 26, angleDeg: 47, penumbra: 0.95, color: 0xffe6c8, indirectIntensity: 0.18, floorBounce: 0.46, ceilingBounce: 0.56, beamSpread: 1.02, lensGlow: 0.78, aimY: 2.24 },
    { theta: lastExhibitAngle + 1 * slotStep, realSpot: true,  dualPair: false, castShadow: false, intensity: 21, angleDeg: 49, penumbra: 0.96, color: 0xffebd3, indirectIntensity: 0.24, floorBounce: 0.40, ceilingBounce: 0.48, beamSpread: 1.08, lensGlow: 0.70, aimY: 2.30 },
    { theta: lastExhibitAngle + 2 * slotStep, realSpot: false, dualPair: false, castShadow: false, intensity: 0,  angleDeg: 46, penumbra: 0.96, color: 0xffe5c5, indirectIntensity: 0.58, floorBounce: 0.34, ceilingBounce: 0.42, beamSpread: 1.04, lensGlow: 0.62, aimY: 2.28 },
    { theta: lastExhibitAngle + 3 * slotStep, realSpot: false, dualPair: false, castShadow: false, intensity: 0,  angleDeg: 48, penumbra: 0.96, color: 0xffe8cb, indirectIntensity: 0.48, floorBounce: 0.28, ceilingBounce: 0.36, beamSpread: 1.08, lensGlow: 0.54, aimY: 2.25 },
    { theta: lastExhibitAngle + 4 * slotStep, realSpot: false, dualPair: false, castShadow: false, intensity: 0,  angleDeg: 46, penumbra: 0.96, color: 0xffe4c2, indirectIntensity: 0.38, floorBounce: 0.22, ceilingBounce: 0.28, beamSpread: 1.00, lensGlow: 0.48, aimY: 2.25 },
    { theta: lastExhibitAngle + 5 * slotStep, realSpot: false, dualPair: false, castShadow: false, intensity: 0,  angleDeg: 48, penumbra: 0.96, color: 0xffe8cb, indirectIntensity: 0.28, floorBounce: 0.16, ceilingBounce: 0.22, beamSpread: 1.05, lensGlow: 0.42, aimY: 2.25 },
    { theta: lastExhibitAngle + 6 * slotStep, realSpot: false, dualPair: false, castShadow: false, intensity: 0,  angleDeg: 46, penumbra: 0.96, color: 0xffe6c7, indirectIntensity: 0.20, floorBounce: 0.12, ceilingBounce: 0.16, beamSpread: 1.00, lensGlow: 0.36, aimY: 2.25 },
  ];

  // 内墙射灯（宽柔建筑洗墙光，柔和勾勒左侧弧形抹灰墙与精致空框）
  const innerLightConfigs = [
    { theta: slotStartRad - 1.45 * slotStep, realSpot: false, castShadow: false, intensity: 0,  angleDeg: 48, penumbra: 0.96, color: 0xffe7ca, indirectIntensity: 0.30, floorBounce: 0.24, ceilingBounce: 0.30, beamSpread: 1.12, lensGlow: 0.48, aimY: 2.25 },
    { theta: slotStartRad - 0.48 * slotStep, realSpot: true,  castShadow: false, intensity: 22, angleDeg: 50, penumbra: 0.97, color: 0xffe9cf, indirectIntensity: 0.18, floorBounce: 0.44, ceilingBounce: 0.50, beamSpread: 1.10, lensGlow: 0.72, aimY: 2.28 },
    { theta: slotStartRad + 0.56 * slotStep, realSpot: true,  castShadow: true,  shadowSize: 512, intensity: 25, angleDeg: 47, penumbra: 0.95, color: 0xffe6c7, indirectIntensity: 0.20, floorBounce: 0.46, ceilingBounce: 0.54, beamSpread: 1.02, lensGlow: 0.76, aimY: 2.24 },
    { theta: slotStartRad + 1.62 * slotStep, realSpot: true,  castShadow: false, intensity: 20, angleDeg: 49, penumbra: 0.96, color: 0xffebd3, indirectIntensity: 0.24, floorBounce: 0.36, ceilingBounce: 0.44, beamSpread: 1.06, lensGlow: 0.64, aimY: 2.26 },
    { theta: slotStartRad + 2.68 * slotStep, realSpot: false, castShadow: false, intensity: 0,  angleDeg: 47, penumbra: 0.96, color: 0xffe4c3, indirectIntensity: 0.48, floorBounce: 0.30, ceilingBounce: 0.36, beamSpread: 1.02, lensGlow: 0.56, aimY: 2.25 },
    { theta: slotStartRad + 3.72 * slotStep, realSpot: false, castShadow: false, intensity: 0,  angleDeg: 48, penumbra: 0.96, color: 0xffe7ca, indirectIntensity: 0.38, floorBounce: 0.24, ceilingBounce: 0.28, beamSpread: 1.06, lensGlow: 0.48, aimY: 2.25 },
    { theta: slotStartRad + 4.76 * slotStep, realSpot: false, castShadow: false, intensity: 0,  angleDeg: 46, penumbra: 0.96, color: 0xffe5c6, indirectIntensity: 0.28, floorBounce: 0.18, ceilingBounce: 0.22, beamSpread: 1.00, lensGlow: 0.40, aimY: 2.25 },
    { theta: slotStartRad + 5.80 * slotStep, realSpot: false, castShadow: false, intensity: 0,  angleDeg: 47, penumbra: 0.96, color: 0xffe6c7, indirectIntensity: 0.18, floorBounce: 0.12, ceilingBounce: 0.16, beamSpread: 1.00, lensGlow: 0.34, aimY: 2.25 },
  ];

  // 内墙仅在中景保留一处精致亚麻底板空展框，远处留出纯净弧形洗墙留白（绝不重复克隆黑矩形）
  const innerArchSpecs = [
    { theta: slotStartRad + 0.56 * slotStep, width: 2.08, aspect: 1.55, toneHex: 0x625d56 },
  ];

  const outerOccluders = [
    ...issueAngles.map((theta, idx) =>
      issueSides[idx] === 'outer'
        ? { theta, centerY: ARCH.frameCenterY, halfW: FRAME_W * 0.5, halfH: FRAME_H * 0.5 }
        : null
    ).filter(Boolean),
    ...reservedAngles.map((theta, idx) =>
      reservedSides[idx] === 'outer'
        ? { theta, centerY: ARCH.frameCenterY, halfW: (2.55 + 0.076) * 0.5, halfH: (2.55 * 9 / 16 + 0.076) * 0.5 }
        : null
    ).filter(Boolean),
  ];

  const innerOccluders = innerArchSpecs.map((s) => ({
    theta: s.theta,
    centerY: ARCH.frameCenterY,
    halfW: (s.width + 0.072) * 0.5,
    halfH: (s.width / s.aspect + 0.072) * 0.5,
  }));

  const maxAnisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  const textureLoader = new THREE.TextureLoader();
  let needsRender = true;
  let posterTexReady = false;

  const textures = loadGalleryTextures(textureLoader, maxAnisotropy, () => {
    needsRender = true;
  });

  // 1. 外弧墙（右墙）PBR
  const outerWallMat = createWallPBRMaterial({
    side: 'outer',
    radius: ARCH.outerRadius,
    textures,
    distantLights: outerLightConfigs,
    occluders: outerOccluders,
  });
  const outerWallMesh = new THREE.Mesh(
    buildCurvedWallGeometry(ARCH.outerRadius, ARCH.wallHeight, ARCH.thetaMin, thetaMax, ARCH.arcSegments, true, 2.35),
    outerWallMat
  );
  outerWallMesh.receiveShadow = true;
  outerWallMesh.userData = { wallSide: 'outer' };
  scene.add(outerWallMesh);

  // 2. 内弧墙（左墙）PBR
  const innerWallMat = createWallPBRMaterial({
    side: 'inner',
    radius: ARCH.innerRadius,
    textures,
    distantLights: innerLightConfigs,
    occluders: innerOccluders,
  });
  const innerWallMesh = new THREE.Mesh(
    buildCurvedWallGeometry(ARCH.innerRadius, ARCH.wallHeight, ARCH.thetaMin, thetaMax, ARCH.arcSegments, false, 2.35),
    innerWallMat
  );
  innerWallMesh.receiveShadow = true;
  innerWallMesh.userData = { wallSide: 'inner' };
  scene.add(innerWallMesh);

  // 3. 半哑光细磨混凝土地面 PBR
  const floorMat = createFloorPBRMaterial({
    textures,
    outerLights: outerLightConfigs,
    innerLights: innerLightConfigs,
  });
  const floorMesh = new THREE.Mesh(
    buildCurvedRingGeometry(ARCH.innerRadius - 0.15, ARCH.outerRadius + 0.15, 0, ARCH.thetaMin, thetaMax, ARCH.arcSegments, true, 2.65),
    floorMat
  );
  floorMesh.receiveShadow = true;
  floorMesh.userData = { wallSide: 'floor' };
  scene.add(floorMesh);

  // 4. 可辨材质与拼缝的暗色天花板 PBR
  const ceilingMat = createCeilingPBRMaterial(textures, outerLightConfigs, innerLightConfigs);
  const ceilingMesh = new THREE.Mesh(
    buildCurvedRingGeometry(ARCH.innerRadius - 0.3, ARCH.outerRadius + 0.3, ARCH.wallHeight, ARCH.thetaMin, thetaMax, ARCH.arcSegments, false, 2.8),
    ceilingMat
  );
  scene.add(ceilingMesh);

  // 5. 建筑构件：踢脚、顶棚收口、双侧轨道与实体射灯灯具
  const fixtures = buildArchitecturalFixtures(
    scene,
    ARCH.thetaMin,
    thetaMax,
    outerLightConfigs,
    innerLightConfigs
  );

  // 6. 真实物理 SpotLight（严格绑定在轨道灯具位置；主展位使用双联交叠宽柔射灯）
  function addSingleSpot(theta, side, trackR, cfg, { aimOffsetTheta = 0, castShadow = false, intensityScale = 1.0, shadowSize = 512 } = {}) {
    const spot = new THREE.SpotLight(
      cfg.color,
      cfg.intensity * intensityScale,
      14.5,
      cfg.angleDeg * DEG,
      cfg.penumbra,
      1.68
    );
    const sx = trackR * Math.cos(theta);
    const sz = -trackR * Math.sin(theta);
    spot.position.set(sx, fixtures.trackY - 0.26, sz);

    const targetR = side === 'outer' ? ARCH.outerRadius - 0.05 : ARCH.innerRadius + 0.05;
    const tTheta = theta + aimOffsetTheta;
    spot.target.position.set(
      targetR * Math.cos(tTheta),
      cfg.aimY ?? ARCH.frameCenterY,
      -targetR * Math.sin(tTheta)
    );

    if (castShadow) {
      spot.castShadow = true;
      spot.shadow.mapSize.set(shadowSize, shadowSize);
      spot.shadow.camera.near = 0.55;
      spot.shadow.camera.far = 10.5;
      spot.shadow.bias = -0.00042;
      spot.shadow.normalBias = 0.022;
      spot.shadow.radius = 3.6;
    }

    scene.add(spot);
    scene.add(spot.target);
    return spot;
  }

  function mountRealSpotLights(configs, side, trackR) {
    configs.forEach((cfg) => {
      if (!cfg.realSpot || cfg.intensity <= 0) return;
      if (cfg.dualPair) {
        // 真实美术馆双灯交叠照亮 3.4m 宽主作品：左侧主投阴影，右侧协同柔化
        addSingleSpot(cfg.theta - 0.019, side, trackR, cfg, {
          aimOffsetTheta: 0.004,
          castShadow: cfg.castShadow,
          intensityScale: 0.94,
          shadowSize: cfg.shadowSize || 1024,
        });
        addSingleSpot(cfg.theta + 0.019, side, trackR, cfg, {
          aimOffsetTheta: -0.004,
          castShadow: false,
          intensityScale: 0.88,
        });
      } else {
        addSingleSpot(cfg.theta, side, trackR, cfg, {
          castShadow: cfg.castShadow,
          intensityScale: 1.0,
          shadowSize: cfg.shadowSize || 512,
        });
      }
    });
  }

  mountRealSpotLights(outerLightConfigs, 'outer', fixtures.trackRadiusOuter);
  mountRealSpotLights(innerLightConfigs, 'inner', fixtures.trackRadiusInner);

  // 7. 挂载已刊作品、预留空位与内墙单处建筑空框
  const issueExhibits = [];
  const reservedExhibits = [];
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
      }
    );
    scene.add(exhibit.group);
    issueExhibits.push(exhibit);
    interactiveMeshes.push(exhibit.hitMesh);
    wallRayTargets.push(exhibit.hitMesh);
  });

  RESERVED_SLOTS.forEach((slot, idx) => {
    const exhibit = buildReservedExhibit(
      slot,
      reservedAngles[idx],
      reservedSides[idx],
      maxAnisotropy,
      textures
    );
    scene.add(exhibit.group);
    reservedExhibits.push(exhibit);
    wallRayTargets.push(exhibit.backplateMesh);
  });

  innerArchSpecs.forEach((spec) => {
    const bay = buildArchitecturalFrame(spec.theta, 'inner', textures, spec);
    scene.add(bay.group);
    archBays.push(bay);
    wallRayTargets.push(bay.panelMesh);
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      const compact = lastViewport.w / Math.max(1, lastViewport.h) < 0.85;
      issueExhibits.forEach((ex) => ex.redrawPlaque(compact));
      reservedExhibits.forEach((ex) => ex.redrawLabel());
      needsRender = true;
    });
  }

  // UI 引用
  const brandLink = document.getElementById('brandHome');
  const publishedCountEl = document.getElementById('publishedCount');
  const prevBtn = document.getElementById('btnPrev');
  const nextBtn = document.getElementById('btnNext');
  const hudHintEl = document.getElementById('hudHint');
  const issueA11yBtn = document.getElementById('issueA11yBtn');

  const viewerEl = document.getElementById('artworkViewer');
  const viewerBackdrop = document.getElementById('viewerScrollArea');
  const viewerCloseBtn = document.getElementById('viewerClose');
  const viewerIndexEl = document.getElementById('viewerIndex');
  const viewerPosterEl = document.getElementById('viewerPoster');
  const viewerMetaEl = document.getElementById('viewerMeta');
  const viewerTitleEl = document.getElementById('viewerTitle');
  const viewerWorkEl = document.getElementById('viewerWork');
  const viewerLedeEl = document.getElementById('viewerLede');
  const viewerCtaEl = document.getElementById('viewerCta');

  if (publishedCountEl) {
    publishedCountEl.textContent = `已刊 ${ISSUES.length} 期`;
  }
  if (issueA11yBtn && ISSUES[0]) {
    issueA11yBtn.setAttribute('aria-label', `查看第 1 期：${ISSUES[0].theme}（${ISSUES[0].posterTitle}）`);
  }

  const MAX_STOP = stopAngles.length - 1;
  const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let prefersReducedMotion = reduceMotionQuery.matches;
  reduceMotionQuery.addEventListener?.('change', (e) => {
    prefersReducedMotion = e.matches;
  });

  let initialT = 0;
  try {
    const savedRaw = sessionStorage.getItem(SESSION_STATE_KEY);
    if (savedRaw) {
      const saved = JSON.parse(savedRaw);
      if (typeof saved.currentT === 'number' && Number.isFinite(saved.currentT)) {
        initialT = clamp(saved.currentT, 0, MAX_STOP);
      }
    }
  } catch (_) {}

  let currentT = initialT;
  let targetT = initialT;
  let hoveredIssueId = null;
  let hoverBoost = 0;
  let viewerState = VIEWER_STATE.ROAMING;
  let activeIssueIndex = -1;
  let lastTriggerEl = null;
  let lastViewport = { w: window.innerWidth, h: window.innerHeight };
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

  // 单幅海报连续三维空间飞行状态
  const flight = {
    mesh: null,
    mat: null,
    exhibit: null,
    progress: 0,
    direction: 0,
    durationMs: 800,
    lastFrameTime: 0,
    startPos: new THREE.Vector3(),
    startQuat: new THREE.Quaternion(),
    startScale: new THREE.Vector3(1, 1, 1),
    controlPos: new THREE.Vector3(),
    endPos: new THREE.Vector3(),
    endQuat: new THREE.Quaternion(),
    endScale: new THREE.Vector3(1, 1, 1),
    startNormal: new THREE.Vector3(),
    targetRect: null,
    pushedHistory: false,
    token: 0,
  };

  function ensureFlyingPosterMesh(exhibit) {
    if (!flight.mesh) {
      flight.mat = createFlyingPosterMaterial(exhibit.posterTex);
      flight.mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(ARCH.posterWidth, ARCH.posterHeight),
        flight.mat
      );
      flight.mesh.visible = false;
      overlayScene.add(flight.mesh);
    } else if (flight.mat.uniforms.uMap.value !== exhibit.posterTex) {
      flight.mat.uniforms.uMap.value = exhibit.posterTex;
    }
    return flight.mesh;
  }

  function computeTargetPoseFromRect(rect, vw, vh) {
    const dist = 1.65;
    const vFovRad = camera.fov * DEG;
    const visH = 2 * dist * Math.tan(vFovRad * 0.5);
    const visW = visH * (vw / Math.max(1, vh));

    const centerX = rect.left + rect.width * 0.5;
    const centerY = rect.top + rect.height * 0.5;
    const ndcX = (centerX / vw) * 2 - 1;
    const ndcY = -(centerY / vh) * 2 + 1;

    const camSpaceX = ndcX * (visW * 0.5);
    const camSpaceY = ndcY * (visH * 0.5);

    const endPos = new THREE.Vector3(camSpaceX, camSpaceY, -dist).applyMatrix4(camera.matrixWorld);
    const endQuat = camera.quaternion.clone();
    const targetWorldW = (rect.width / vw) * visW;
    const targetWorldH = (rect.height / vh) * visH;
    const endScale = new THREE.Vector3(
      targetWorldW / ARCH.posterWidth,
      targetWorldH / ARCH.posterHeight,
      1
    );

    return { endPos, endQuat, endScale };
  }

  function computeFlightControlPoint(startPos, endPos, wallNormal) {
    const lift = wallNormal.clone().multiplyScalar(0.76);
    return startPos.clone().lerp(endPos, 0.42).add(lift);
  }

  function applyFlightPose(p) {
    if (!flight.mesh || !flight.mat) return;
    const t = clamp(p, 0, 1);

    const posT = easeInOutCubic(t);
    const inv = 1 - posT;
    const pos = flight.mesh.position;
    pos.set(
      inv * inv * flight.startPos.x + 2 * inv * posT * flight.controlPos.x + posT * posT * flight.endPos.x,
      inv * inv * flight.startPos.y + 2 * inv * posT * flight.controlPos.y + posT * posT * flight.endPos.y,
      inv * inv * flight.startPos.z + 2 * inv * posT * flight.controlPos.z + posT * posT * flight.endPos.z
    );

    const detachLift = Math.sin(clamp(t / 0.24, 0, 1) * Math.PI) * 0.16 * (1 - t);
    pos.addScaledVector(flight.startNormal, detachLift);

    const rotT = easeInOutQuart(clamp((t - 0.05) / 0.91, 0, 1));
    flight.mesh.quaternion.copy(flight.startQuat).slerp(flight.endQuat, rotT);

    const scaleT = easeInOutCubic(t);
    flight.mesh.scale.lerpVectors(flight.startScale, flight.endScale, scaleT);
    flight.mesh.updateMatrixWorld(true);

    flight.mat.uniforms.uReadMix.value = smoothstep(0.32, 0.92, t);
    backdropMat.opacity = smoothstep(0.24, 0.90, t);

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

  function updateHudControls() {
    const atStart = targetT <= 0.001;
    const atEnd = targetT >= MAX_STOP - 0.001;

    if (prevBtn) {
      prevBtn.disabled = atStart;
      prevBtn.setAttribute('aria-disabled', String(atStart));
    }
    if (nextBtn) {
      nextBtn.disabled = atEnd;
      nextBtn.setAttribute('aria-disabled', String(atEnd));
    }

    if (hudHintEl) {
      if (atEnd) {
        hudHintEl.textContent = '已到展廊尽头 · 返回已刊作品';
        hudHintEl.classList.add('is-end');
      } else {
        hudHintEl.classList.remove('is-end');
        hudHintEl.textContent = isTouchLikeViewport()
          ? '滑动漫游 · 轻触海报查看'
          : '拖动或滚轮漫游 · 点击海报查看';
      }
    }
  }

  function setTravelTarget(value, immediate = false) {
    targetT = clamp(value, 0, MAX_STOP);
    if (immediate) {
      cancelNavAnim();
      currentT = targetT;
    }
    updateHudControls();
    needsRender = true;
  }

  function goToStop(stopIdx) {
    if (isViewerActive()) return;
    const clamped = clamp(stopIdx, 0, MAX_STOP);
    targetT = clamped;
    updateHudControls();

    if (prefersReducedMotion || Math.abs(clamped - currentT) < 0.001) {
      cancelNavAnim();
      currentT = clamped;
      needsRender = true;
      return;
    }

    const dist = Math.abs(clamped - currentT);
    const durationMs = clamp(720 + dist * 460, 680, 1320);
    navAnim = {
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

  function formatTwoDigits(n) {
    return String(n).padStart(2, '0');
  }

  function persistGalleryState(isViewing) {
    try {
      sessionStorage.setItem(
        SESSION_STATE_KEY,
        JSON.stringify({
          currentT,
          issueId: activeIssueIndex >= 0 ? ISSUES[activeIssueIndex]?.id : null,
          viewerOpen: isViewing,
          ts: Date.now(),
        })
      );
    } catch (_) {}
  }

  function populateViewerContent(issueIndex) {
    const issue = ISSUES[issueIndex];
    if (!issue) return;
    if (viewerIndexEl) {
      viewerIndexEl.textContent = `${formatTwoDigits(issueIndex + 1)} / ${formatTwoDigits(ISSUES.length)}`;
    }
    if (viewerPosterEl) {
      if (viewerPosterEl.getAttribute('src') !== issue.posterFull) {
        viewerPosterEl.src = issue.posterFull;
      }
      viewerPosterEl.alt = issue.alt;
      viewerPosterEl.width = issue.width;
      viewerPosterEl.height = issue.height;
    }
    if (viewerMetaEl) {
      viewerMetaEl.textContent = `${issue.number} · ${issue.date} · ${issue.kind}`;
    }
    if (viewerTitleEl) {
      viewerTitleEl.textContent = issue.theme;
    }
    if (viewerWorkEl) {
      viewerWorkEl.textContent = issue.posterTitle;
    }
    if (viewerLedeEl) {
      viewerLedeEl.textContent = issue.lede || '';
      viewerLedeEl.hidden = !issue.lede;
    }
    if (viewerCtaEl) {
      viewerCtaEl.href = issue.href;
    }
  }

  function settleViewerOpen() {
    viewerState = VIEWER_STATE.VIEWING;
    flight.direction = 0;
    flight.progress = 1;

    if (viewerEl) {
      viewerEl.classList.remove('is-measuring', 'is-transitioning', 'is-closing', 'is-chrome-visible');
      viewerEl.classList.add('is-settled');
    }
    if (flight.mesh) flight.mesh.visible = false;
    backdropMat.opacity = 0;
    viewerCloseBtn?.focus({ preventScroll: true });
    persistGalleryState(true);
    needsRender = true;
  }

  function finishViewerClose() {
    if (flight.exhibit) {
      flight.exhibit.posterMesh.visible = true;
    }
    if (flight.mesh) {
      flight.mesh.visible = false;
    }
    backdropMat.opacity = 0;
    flight.direction = 0;
    flight.progress = 0;
    flight.exhibit = null;
    activeIssueIndex = -1;
    viewerState = VIEWER_STATE.ROAMING;

    if (viewerEl) {
      viewerEl.classList.remove('is-measuring', 'is-transitioning', 'is-settled', 'is-chrome-visible', 'is-closing');
      viewerEl.hidden = true;
    }
    stageEl.classList.remove('is-viewer-transition');
    stageEl.inert = false;
    renderer.domElement.style.cursor = 'grab';

    if (lastTriggerEl && typeof lastTriggerEl.focus === 'function' && document.contains(lastTriggerEl)) {
      lastTriggerEl.focus({ preventScroll: true });
    }
    persistGalleryState(false);
    needsRender = true;
  }

  function measureViewerPosterRect() {
    if (!viewerPosterEl) return null;
    const r = viewerPosterEl.getBoundingClientRect();
    if (r.width > 10 && r.height > 10) return r;
    return null;
  }

  async function openViewer(issueIndex, triggerEl = null) {
    const issue = ISSUES[issueIndex];
    const exhibit = issueExhibits[issueIndex];
    if (!issue || !exhibit || !viewerEl) return;

    if (viewerState === VIEWER_STATE.CLOSING && activeIssueIndex === issueIndex && flight.mesh) {
      viewerState = VIEWER_STATE.OPENING;
      flight.direction = 1;
      flight.durationMs = isTouchLikeViewport() ? 660 : 780;
      flight.lastFrameTime = performance.now();
      viewerEl.classList.remove('is-closing');
      viewerEl.classList.add('is-transitioning');
      needsRender = true;
      return;
    }

    if (viewerState !== VIEWER_STATE.ROAMING) return;

    const myToken = ++flight.token;
    lastTriggerEl = triggerEl || document.activeElement;
    activeIssueIndex = issueIndex;
    hoveredIssueId = null;
    renderer.domElement.style.cursor = 'default';
    cancelNavAnim();
    setTravelTarget(currentT, true);

    updateCameraFromCurrentT();

    exhibit.posterMesh.updateWorldMatrix(true, false);
    exhibit.posterMesh.matrixWorld.decompose(flight.startPos, flight.startQuat, flight.startScale);
    flight.startNormal.copy(exhibit.worldNormal).normalize();
    flight.exhibit = exhibit;

    populateViewerContent(issueIndex);
    viewerEl.hidden = false;
    viewerEl.classList.remove('is-settled', 'is-transitioning', 'is-chrome-visible', 'is-closing');
    viewerEl.classList.add('is-measuring');
    if (viewerBackdrop) viewerBackdrop.scrollTop = 0;

    if (viewerPosterEl && !viewerPosterEl.complete && typeof viewerPosterEl.decode === 'function') {
      try {
        await Promise.race([
          viewerPosterEl.decode(),
          new Promise((resolve) => window.setTimeout(resolve, 180)),
        ]);
      } catch (_) {}
    }
    if (flight.token !== myToken) return;

    const { w, h } = getViewportSize();
    lastViewport = { w, h };
    const rect = measureViewerPosterRect();
    if (!rect) {
      stageEl.inert = true;
      stageEl.classList.add('is-viewer-transition');
      settleViewerOpen();
      return;
    }

    flight.targetRect = rect;
    const endPose = computeTargetPoseFromRect(rect, w, h);
    flight.endPos.copy(endPose.endPos);
    flight.endQuat.copy(endPose.endQuat);
    flight.endScale.copy(endPose.endScale);
    flight.controlPos.copy(computeFlightControlPoint(flight.startPos, flight.endPos, flight.startNormal));

    try {
      if (!flight.pushedHistory) {
        window.history.pushState({ galleryViewer: true, issueIndex }, '');
        flight.pushedHistory = true;
      }
    } catch (_) {}

    stageEl.inert = true;
    stageEl.classList.add('is-viewer-transition');

    if (prefersReducedMotion) {
      exhibit.posterMesh.visible = false;
      settleViewerOpen();
      return;
    }

    ensureFlyingPosterMesh(exhibit);
    exhibit.posterMesh.visible = false;
    flight.mesh.visible = true;
    flight.progress = 0;
    flight.direction = 1;
    flight.durationMs = isTouchLikeViewport() ? 680 : 800;
    flight.lastFrameTime = performance.now();
    viewerState = VIEWER_STATE.OPENING;

    viewerEl.classList.remove('is-measuring');
    viewerEl.classList.add('is-transitioning');

    applyFlightPose(0);
    needsRender = true;
    renderAll();
  }

  function closeViewer({ fromPopState = false } = {}) {
    if (viewerState === VIEWER_STATE.ROAMING || !viewerEl) return;

    if (!fromPopState && flight.pushedHistory) {
      flight.pushedHistory = false;
      try {
        if (window.history.state && window.history.state.galleryViewer) {
          window.history.back();
        }
      } catch (_) {}
    } else if (fromPopState) {
      flight.pushedHistory = false;
    }

    if (viewerState === VIEWER_STATE.OPENING) {
      viewerState = VIEWER_STATE.CLOSING;
      flight.direction = -1;
      flight.durationMs = isTouchLikeViewport() ? 560 : 640;
      flight.lastFrameTime = performance.now();
      viewerEl.classList.remove('is-chrome-visible');
      viewerEl.classList.add('is-closing');
      needsRender = true;
      return;
    }

    if (viewerState === VIEWER_STATE.CLOSING) return;

    if (prefersReducedMotion || !flight.exhibit) {
      finishViewerClose();
      return;
    }

    updateCameraFromCurrentT();
    const { w, h } = getViewportSize();
    lastViewport = { w, h };

    flight.exhibit.posterMesh.updateWorldMatrix(true, false);
    flight.exhibit.posterMesh.matrixWorld.decompose(flight.startPos, flight.startQuat, flight.startScale);
    flight.startNormal.copy(flight.exhibit.worldNormal).normalize();

    const currentRect = measureViewerPosterRect() || flight.targetRect;
    if (currentRect) {
      const startFromPose = computeTargetPoseFromRect(currentRect, w, h);
      flight.endPos.copy(startFromPose.endPos);
      flight.endQuat.copy(startFromPose.endQuat);
      flight.endScale.copy(startFromPose.endScale);
      flight.controlPos.copy(computeFlightControlPoint(flight.startPos, flight.endPos, flight.startNormal));
    }

    ensureFlyingPosterMesh(flight.exhibit);
    flight.exhibit.posterMesh.visible = false;
    flight.mesh.visible = true;
    flight.progress = 1;
    flight.direction = -1;
    flight.durationMs = isTouchLikeViewport() ? 580 : 660;
    flight.lastFrameTime = performance.now();
    viewerState = VIEWER_STATE.CLOSING;

    viewerEl.classList.remove('is-settled', 'is-chrome-visible');
    viewerEl.classList.add('is-transitioning', 'is-closing');

    applyFlightPose(1);
    needsRender = true;
    renderAll();
  }

  window.addEventListener('popstate', () => {
    if (isViewerActive()) {
      closeViewer({ fromPopState: true });
    }
  });

  viewerCtaEl?.addEventListener('click', () => {
    persistGalleryState(true);
  });

  viewerCloseBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    closeViewer();
  });

  viewerBackdrop?.addEventListener('click', (e) => {
    if (e.target === viewerBackdrop) {
      closeViewer();
    }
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
    const hits = raycaster.intersectObjects(interactiveMeshes, false);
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
      const raw = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      const clamped = clamp(raw, -120, 120);
      if (clamped === 0) return;
      if (navAnim) {
        cancelNavAnim();
        targetT = currentT;
      }
      setTravelTarget(targetT + clamped * 0.0018, false);
    },
    { passive: false }
  );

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

  canvasWrap.addEventListener('pointermove', (e) => {
    if (isViewerActive()) return;

    if (!dragState.active || e.pointerId !== dragState.pointerId) {
      if (e.pointerType === 'mouse') {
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

    setTravelTarget(targetT + deltaStep, true);
  });

  function finishPointer(e, canceled) {
    if (!dragState.active || e.pointerId !== dragState.pointerId) return;
    const wasDrag = dragState.isDrag;
    dragState.active = false;
    dragState.pointerId = null;

    try {
      canvasWrap.releasePointerCapture(e.pointerId);
    } catch (_) {}

    if (isViewerActive()) return;

    if (wasDrag) {
      currentT = targetT;
      updateHudControls();
      renderer.domElement.style.cursor = 'grab';
      persistGalleryState(false);
      needsRender = true;
      updateScene(performance.now());
      return;
    }

    if (!canceled && dragState.pressedIssueId) {
      const idx = ISSUES.findIndex((it) => it.id === dragState.pressedIssueId);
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
    e.preventDefault();
    if (isViewerActive()) {
      closeViewer();
    } else {
      goToStop(0);
    }
  });

  prevBtn?.addEventListener('click', () => {
    stepToStop(-1);
  });

  nextBtn?.addEventListener('click', () => {
    stepToStop(1);
  });

  issueA11yBtn?.addEventListener('click', () => {
    openViewer(0, issueA11yBtn);
  });

  window.addEventListener('keydown', (e) => {
    if (isViewerActive()) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeViewer();
      }
      return;
    }

    if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepToStop(1);
    } else if (e.key === 'ArrowLeft') {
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
    camera.lookAt(pose.lookAt);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    return pose;
  }

  function syncSize() {
    const { w, h } = getViewportSize();
    lastViewport = { w, h };
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;

    const isPortrait = w / h < 0.85;
    issueExhibits.forEach((ex) => {
      if (ex.lastCompactMode !== isPortrait) {
        ex.redrawPlaque(isPortrait);
      }
    });

    if ((viewerState === VIEWER_STATE.OPENING || viewerState === VIEWER_STATE.CLOSING) && flight.exhibit) {
      updateCameraFromCurrentT();
      const rect = measureViewerPosterRect();
      if (rect) {
        flight.targetRect = rect;
        const endPose = computeTargetPoseFromRect(rect, w, h);
        flight.endPos.copy(endPose.endPos);
        flight.endQuat.copy(endPose.endQuat);
        flight.endScale.copy(endPose.endScale);
        flight.controlPos.copy(computeFlightControlPoint(flight.startPos, flight.endPos, flight.startNormal));
        applyFlightPose(flight.progress);
      }
    }

    updateHudControls();
    needsRender = true;
  }

  window.addEventListener('resize', syncSize);
  window.addEventListener('orientationchange', () => {
    window.setTimeout(syncSize, 120);
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', syncSize);
  }
  syncSize();

  function renderAll() {
    renderer.clear();
    renderer.render(scene, camera);

    if (backdropMat.opacity > 0.001) {
      renderer.clearDepth();
      renderer.render(backdropScene, backdropCam);
    }

    if (flight.mesh && flight.mesh.visible) {
      if (flight.progress > 0.08) {
        renderer.clearDepth();
      }
      renderer.render(overlayScene, camera);
    }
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
        const eased = easeInOutCubic(rawP);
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
          const smooth = 1 - Math.exp(-9.0 * dt);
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

    const pose = updateCameraFromCurrentT();
    const { w, h } = lastViewport;

    issueExhibits.forEach((ex) => {
      const isHovered = hoveredIssueId === ex.issue.id ? hoverBoost : 0;
      ex.frameMat.envMapIntensity = lerp(0.92, 1.24, isHovered);

      const pBounds = measureMeshScreenBounds(ex.plaqueMesh, camera, w, h);
      if (!pBounds.allInFront) {
        ex.plaqueMat.opacity = 0;
      } else {
        const edgeFadeLeft = smoothstep(-0.03, 0.04, pBounds.leftMarginRatio);
        const edgeFadeRight = smoothstep(-0.03, 0.04, pBounds.rightMarginRatio);
        ex.plaqueMat.opacity = clamp(edgeFadeLeft * edgeFadeRight, 0, 1);
      }
    });

    const toCam = new THREE.Vector3();
    reservedExhibits.forEach((ex) => {
      toCam.subVectors(camera.position, ex.worldCenter);
      const angleVis = smoothstep(0.16, 0.34, toCam.normalize().dot(ex.worldNormal));
      ex.labelMesh.scale.setScalar(pose.isShortLandscape ? 1.25 : pose.isPortrait ? 1.15 : 1);
      const bounds = measureMeshScreenBounds(ex.labelMesh, camera, w, h);
      const edge = Math.min(
        bounds.leftMarginRatio,
        bounds.rightMarginRatio,
        bounds.minY / h,
        1 - bounds.maxY / h
      );
      const minW = pose.isPortrait ? 24 : 52;
      const maxW = pose.isPortrait ? 40 : 80;
      const sizeVis = smoothstep(minW, maxW, bounds.width);
      ex.labelMat.opacity = bounds.allInFront ? angleVis * sizeVis * smoothstep(0.01, 0.05, edge) : 0;
    });

    if (viewerState === VIEWER_STATE.OPENING || viewerState === VIEWER_STATE.CLOSING) {
      const fDt = Math.min(50, Math.max(0, now - flight.lastFrameTime));
      flight.lastFrameTime = now;
      flight.progress = clamp(
        flight.progress + (flight.direction * fDt) / Math.max(1, flight.durationMs),
        0,
        1
      );
      applyFlightPose(flight.progress);

      if (viewerState === VIEWER_STATE.OPENING && flight.progress >= 1) {
        settleViewerOpen();
      } else if (viewerState === VIEWER_STATE.CLOSING && flight.progress <= 0) {
        finishViewerClose();
      } else {
        needsRender = true;
      }
    }

    renderAll();
  }

  function tick(now) {
    requestAnimationFrame(tick);
    if (needsRender || viewerState === VIEWER_STATE.OPENING || viewerState === VIEWER_STATE.CLOSING) {
      needsRender = false;
      updateScene(now);
    }
  }
  requestAnimationFrame(tick);

  window.__GALLERY_INSPECT__ = () => {
    const { w, h } = getViewportSize();
    const issue0 = issueExhibits[0];
    const reserved0 = reservedExhibits[0];
    const firstInnerBay = archBays.find((b) => b.side === 'inner');

    const wallPosterVisible = Boolean(issue0 && issue0.posterMesh.visible);
    const flyingPosterVisible = Boolean(flight.mesh && flight.mesh.visible);
    const htmlPosterVisible = Boolean(
      viewerEl &&
        !viewerEl.hidden &&
        viewerPosterEl &&
        window.getComputedStyle(viewerPosterEl).visibility === 'visible'
    );
    const visiblePosterCount =
      (wallPosterVisible ? 1 : 0) + (flyingPosterVisible ? 1 : 0) + (htmlPosterVisible ? 1 : 0);

    let activePosterQuad = null;
    let activeWorldPos = null;
    let activeWorldQuat = null;
    if (flyingPosterVisible) {
      activePosterQuad = measureMeshScreenBounds(flight.mesh, camera, w, h);
      activeWorldPos = flight.mesh.position.toArray().map((n) => Number(n.toFixed(4)));
      activeWorldQuat = flight.mesh.quaternion.toArray().map((n) => Number(n.toFixed(4)));
    } else if (wallPosterVisible && issue0) {
      activePosterQuad = measureMeshScreenBounds(issue0.posterMesh, camera, w, h);
      const wp = new THREE.Vector3();
      const wq = new THREE.Quaternion();
      issue0.posterMesh.getWorldPosition(wp);
      issue0.posterMesh.getWorldQuaternion(wq);
      activeWorldPos = wp.toArray().map((n) => Number(n.toFixed(4)));
      activeWorldQuat = wq.toArray().map((n) => Number(n.toFixed(4)));
    }

    const domRect =
      viewerEl && !viewerEl.hidden && viewerPosterEl
        ? viewerPosterEl.getBoundingClientRect()
        : null;

    return {
      viewport: { w, h },
      currentT,
      targetT,
      maxStop: MAX_STOP,
      viewerOpen: isViewerActive(),
      viewerState,
      transitionProgress: Number(flight.progress.toFixed(4)),
      backdropOpacity: Number(backdropMat.opacity.toFixed(4)),
      visiblePosterCount,
      posterVisibility: {
        wall: wallPosterVisible,
        flying: flyingPosterVisible,
        html: htmlPosterVisible,
      },
      allTexturesReady: textures.tracker.ready && posterTexReady,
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
      activePosterQuad,
      activeWorldPos,
      activeWorldQuat,
      viewerPosterRect: domRect
        ? {
            left: Number(domRect.left.toFixed(2)),
            top: Number(domRect.top.toFixed(2)),
            right: Number(domRect.right.toFixed(2)),
            bottom: Number(domRect.bottom.toFixed(2)),
            width: Number(domRect.width.toFixed(2)),
            height: Number(domRect.height.toFixed(2)),
          }
        : null,
      plaqueBounds: issue0 ? measureMeshScreenBounds(issue0.plaqueMesh, camera, w, h) : null,
      plaqueOpacity: issue0 ? issue0.plaqueMat.opacity : 0,
      reservedBounds: reserved0 ? measureMeshScreenBounds(reserved0.backplateMesh, camera, w, h) : null,
      reservedLabelOpacity: reserved0 && reserved0.labelMat ? reserved0.labelMat.opacity : 0,
      innerBayBounds: firstInnerBay ? measureMeshScreenBounds(firstInnerBay.panelMesh, camera, w, h) : null,
      goToStopImmediate: (idx) => {
        cancelNavAnim();
        targetT = clamp(idx, 0, MAX_STOP);
        currentT = targetT;
        updateHudControls();
        updateScene(performance.now());
      },
      openViewer: () => openViewer(0, issueA11yBtn),
      closeViewer: () => closeViewer(),
    };
  };

  renderer.domElement.style.cursor = 'grab';
  updateHudControls();
  updateScene(performance.now());
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initGallery);
} else {
  initGallery();
}
