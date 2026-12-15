import * as THREE from './vendor/three.module.min.js';
import { ISSUES, RESERVED_SLOTS } from './gallery-data.js?v=3';
import { mountIssue01, runBauhausTileFlip } from './issues/issue-01-bauhaus.js?v=5';

/**
 * 「审美笔记」v6 实景建筑摄影级 3D 缓弯美术馆展廊主模块
 * - 4K 离线多反弹辐射度全局光 + 像素级近接触锐影/外扩半影（随展签淡隐同步联动）
 * - 真实高动态范围（HDR）光学轨道射灯（深防眩反光杯内壁渐变 + 高动态灯芯 + 视角相关软晕与 f/8 微弱衍射星芒 + 槽内溢光）
 * - 细磨混凝土地面（分块色差/粗糙度批次差 + 宏观找平波浪畸变反射 + 微倒角切缝跨缝反射错位 + 亮灯与画作真实平面倒影）
 * - 真实 45° 拼角倒角木框（方向性木纹与拼缝微倒角高光）、4.5cm 顶框内沿定向实影、油墨/棉纸粗糙度差、NormalBlending 光追防眩博物馆玻璃反射
 * - 左墙真实策展前言版面 + 右墙博物馆双层卡纸装裱预留框（待刊空位），彻底告别“深灰空白占位盒”
 * - 实景逛展视角平滑转向交互（画框稳固留墙，相机平滑走近并转正至 0° 垂直凝视；关闭平滑转回原机位）
 * - 24mm 全画幅移轴镜头线性 HDR 后期（4x MSAA、真实高光衍射/光学晕光、AgX Punchy、微弱 24mm 桶形/色散与真实低光全画幅暗部色噪）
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
  slotSpacing: 5.0,
  reservedSpacing: 5.0,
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
    float arc = atan(-roof.y, roof.x) * 40.0;
    float edge = abs(length(roof) - 40.0);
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
  pmrem.compileEquirectangularShader();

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

/**
 * 加载全部无缝 PBR 材质与 4K 离线烘焙辐射度全局光贴图
 */
function loadGalleryTextures(textureLoader, maxAnisotropy, onProgress) {
  const tracker = { total: 0, loaded: 0, ready: false };

  function loadTex(url, { srgb = false, repeat = true, linearOnly = false } = {}) {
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
    tex.anisotropy = linearOnly ? 1 : maxAnisotropy;
    tex.minFilter = linearOnly ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    if (linearOnly) tex.generateMipmaps = false;
    return tex;
  }

  return {
    tracker,
    wall: {
      albedo: loadTex('./assets/textures/wall_albedo_clean.jpg', { srgb: true }),
      normal: loadTex('./assets/textures/wall_normal_trowel.jpg'),
      roughness: loadTex('./assets/textures/wall_roughness.jpg'),
      ao: loadTex('./assets/textures/wall_ao.jpg'),
      macro: loadTex('./assets/textures/wall_macro_clean.jpg'),
    },
    floor: {
      albedo: loadTex('./assets/textures/floor_albedo_clean.jpg', { srgb: true }),
      normal: loadTex('./assets/textures/floor_normal_sharp.jpg'),
      roughness: loadTex('./assets/textures/floor_roughness_clean.jpg'),
      ao: loadTex('./assets/textures/floor_ao.jpg'),
      macro: loadTex('./assets/textures/floor_macro_clean.jpg'),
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
      outerDirect: loadTex('./assets/baked/outer_direct.png', { repeat: false, linearOnly: true }),
      outerIndirect: loadTex('./assets/baked/outer_indirect.png', { repeat: false, linearOnly: true }),
      innerDirect: loadTex('./assets/baked/inner_direct.png', { repeat: false, linearOnly: true }),
      innerIndirect: loadTex('./assets/baked/inner_indirect.png', { repeat: false, linearOnly: true }),
      floorDirect: loadTex('./assets/baked/floor_direct.png', { repeat: false, linearOnly: true }),
      floorIndirect: loadTex('./assets/baked/floor_indirect.png', { repeat: false, linearOnly: true }),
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

/**
 * 创建真实烘焙 GI + 手工批刀/龙骨长波起伏 + 像素级画框近接触锐影/半影的曲墙 PBR 材质
 */
function createWallPBRMaterial({ side, radius, textures, shadowCasters }) {
  const isOuter = side === 'outer';
  const directMap = isOuter ? textures.baked.outerDirect : textures.baked.innerDirect;
  const indirectMap = isOuter ? textures.baked.outerIndirect : textures.baked.innerIndirect;
  const trackR = isOuter ? TRACK_R_OUTER : TRACK_R_INNER;

  const MAX_CASTERS = 4;
  const casterRects = [];
  const casterMeta = [];
  for (let i = 0; i < MAX_CASTERS; i++) {
    const c = shadowCasters[i];
    if (c) {
      casterRects.push(new THREE.Vector4(c.theta, c.centerY, c.halfW, c.halfH));
      casterMeta.push(new THREE.Vector4(c.standoff, c.dropY, c.penumbra, c.strength));
    } else {
      casterRects.push(new THREE.Vector4(-999, 0, 0.01, 0.01));
      casterMeta.push(new THREE.Vector4(0.05, 0.05, 0.05, 0.0));
    }
  }

  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xffffff),
    map: textures.wall.albedo,
    normalMap: textures.wall.normal,
    normalScale: new THREE.Vector2(0.64, 0.64),
    roughnessMap: textures.wall.roughness,
    roughness: 1.0,
    aoMap: textures.wall.ao,
    aoMapIntensity: 0.60,
    metalness: 0.0,
    envMapIntensity: 0.24,
  });

  const uniforms = {
    uMacroMap: { value: textures.wall.macro },
    uDirectLM: { value: directMap },
    uIndirectLM: { value: indirectMap },
    uWallRadius: { value: radius },
    uOak: { value: textures.frame.albedo },
    uTrackRadius: { value: trackR },
    uTrackY: { value: TRACK_Y - 0.19 },
    uWallHeight: { value: ARCH.wallHeight },
    uThetaMin: { value: ARCH.thetaMin },
    uThetaMax: { value: ARCH.thetaMax },
    uDirectScale: { value: BAKED_DIRECT_SCALE },
    uIndirectScale: { value: BAKED_INDIRECT_SCALE },
    uDay: daylight,
    uCasterCount: { value: Math.min(shadowCasters.length, MAX_CASTERS) },
    uCasterRects: { value: casterRects },
    uCasterMeta: { value: casterMeta },
    uPlaqueShadowFade: { value: 1.0 },
  };
  mat.userData.uniforms = uniforms;

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vArchWorldPos;`)
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>\nvArchWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uMacroMap;
        uniform sampler2D uDirectLM;
        uniform sampler2D uIndirectLM;
        uniform float uWallRadius;
        uniform sampler2D uOak;
        uniform float uTrackRadius;
        uniform float uTrackY;
        uniform float uWallHeight;
        uniform float uThetaMin;
        uniform float uThetaMax;
        uniform float uDirectScale;
        uniform float uIndirectScale;
        ${skylightGLSL}
        uniform int uCasterCount;
        uniform vec4 uCasterRects[${MAX_CASTERS}];
        uniform vec4 uCasterMeta[${MAX_CASTERS}];
        uniform float uPlaqueShadowFade;
        varying vec3 vArchWorldPos;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        {
          float wTheta = atan(-vArchWorldPos.z, vArchWorldPos.x);
          float wArc = wTheta * uWallRadius;
          float wY = vArchWorldPos.y;

          // 每 5.0m 独立建筑石膏板分幅（与 signedVJ == 0 竖缝 100% 同相位对齐：跨竖缝处天然断开纹理并呈微弱分板色差！）
          float wPanelId = floor(wArc / 5.0);
          float wpHashA = fract(sin(wPanelId * 127.1 + 311.7) * 43758.5453);
          float wpHashB = fract(sin(wPanelId * 269.5 + 183.3) * 43758.5453);
          vec2 panelUv = vMapUv + vec2(wpHashA * 0.73, wpHashB * 0.41);
          vec2 uvRot = vec2(panelUv.x * 0.628 - panelUv.y * 0.376 + 0.43, panelUv.x * 0.376 + panelUv.y * 0.628 + 0.29);
          vec4 basePlaster = texture2D(map, panelUv);
          vec4 altPlaster = texture2D(map, uvRot);
          float patchSel = texture2D(uMacroMap, vec2(wArc * 0.095 + wY * 0.045 + wpHashA * 0.6, wY * 0.14 - wArc * 0.032)).r;
          diffuseColor.rgb = mix(basePlaster.rgb, altPlaster.rgb, smoothstep(0.38, 0.62, patchSel));

          float trowelSweep = texture2D(uMacroMap, vec2(wArc * 0.13 + wY * 0.055 + wpHashA * 0.3, wY * 0.30 - wArc * 0.035)).r;
          float largeCloud = texture2D(uMacroMap, vec2(wArc * 0.025 - 0.41, wY * 0.048 + 0.27)).r;

          // 当代美术馆高级中性深石膏炭灰基调（暗部偏冷静石材灰、暖射灯下呈温润象牙灰）
          float wLum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          diffuseColor.rgb = mix(vec3(wLum * 0.985, wLum * 0.992, wLum * 1.022), diffuseColor.rgb, 0.22);
          float panelTone = mix(0.975, 1.025, wpHashA);
          diffuseColor.rgb *= panelTone * mix(0.92, 1.08, mix(trowelSweep, largeCloud, 0.50));

          // 5.0m 建筑石膏暗控缝（左侧倒角面对右侧来光自然捕光，带不规则手工批灰微起伏，绝非无受光 1px 死黑线！）
          float fwWall = max(fwidth(wArc), 0.002);
          float vjWobble = (texture2D(uMacroMap, vec2(wY * 1.8 + wpHashB, wArc * 0.2)).r - 0.5) * 0.0026;
          float signedVJ = (fract((wArc + 2.5) / 5.0) - 0.5) * 5.0 + vjWobble;
          float vJoint = abs(signedVJ);
          float vjFade = smoothstep(0.034, 0.008, fwWall);
          float vjGroove = (1.0 - smoothstep(max(0.0020, fwWall * 0.5), max(0.0052, fwWall * 1.4), vJoint)) * vjFade;
          // 迎光侧批灰微倒角捕光亮边（随高度呈不均质手工抹灰微起伏！）
          float vjLipL = smoothstep(0.0030, 0.0062, -signedVJ) * (1.0 - smoothstep(0.0062, 0.015, -signedVJ)) * vjFade;
          float vjIrreg = texture2D(uMacroMap, vec2(wY * 4.2, wPanelId * 0.7)).r;
          diffuseColor.rgb *= (1.0 - vjGroove * 0.24) * (1.0 + vjLipL * (0.08 + 0.14 * vjIrreg));

          // 靠墙脚 16cm 极微弱的自然落灰与保洁微擦痕过渡
          float scuffNoise = texture2D(uMacroMap, vec2(wArc * 0.32, wY * 2.1)).r;
          float bottomWear = exp(-wY * 10.5) * (0.035 + 0.045 * scuffNoise);

          if (uWallRadius < 40.0) {
            // Rift-cut timber with recessed joints at the edges of each curved panel.
            float board = floor(wArc / 0.96);
            float seed = fract(sin(board * 71.23) * 4375.12);
            float groove = abs(mod(wArc + 0.48, 0.96) - 0.48);
            float grain = texture2D(uOak, vec2(wY / 3.2 + seed, wArc * 0.93 + seed)).r;
            float edge = (1.0 - smoothstep(0.002, 0.008 + fwWall, groove)) * min(1.0, 0.014 / fwWall);
            float rib = 0.5 + 0.5 * cos((wArc + 0.48) * 6.283185 / 0.032);
            float fluting = (1.0 - smoothstep(0.055, 0.058 + fwWall, groove)) * (1.0 - smoothstep(0.006, 0.022, fwWall));
            vec3 timber = vec3(0.148, 0.102, 0.072) * mix(0.80, 1.13, seed) * (0.24 + 32.0 * grain);
            diffuseColor.rgb = timber * (1.0 - 0.68 * edge - fluting * 0.42 * rib);
          } else {
            // Horizontal bedding and fine open joints in pale limestone.
            float vein = texture2D(uMacroMap, vec2(wArc * 0.105, wY * 1.48 + trowelSweep * 0.18)).r;
            float jointY = abs(mod(wY - 0.14, 1.38) - 0.69);
            float jointX = abs(mod(wArc + 1.25, 2.5) - 1.25);
            vec2 pixel = max(fwidth(vec2(wArc, wY)), vec2(0.002));
            vec2 seam = (1.0 - smoothstep(vec2(0.0), pixel + 0.006, vec2(jointX, jointY))) * min(vec2(1.0), 0.009 / pixel);
            diffuseColor.rgb *= vec3(1.13, 1.095, 1.025) * (0.89 + vein * 0.23) * (1.0 - max(seam.x, seam.y) * 0.41);
          }

          // Dark celadon bays mark the bend. A fine reeded surface catches the grazing light.
          float station = mod(wTheta * 40.0 - 16.755 + 2.50, 20.0);
          float deepBay = (uWallRadius > 40.0) ? station - 7.5 : station - 12.5;
          float inBay = 1.0 - smoothstep(2.494, 2.506, abs(deepBay));
          float split = abs(abs(deepBay) - 2.5);
          float joint = (1.0 - smoothstep(0.013, 0.025 + fwWall, split)) * min(1.0, 0.04/fwWall);
          float reed = 0.5 + 0.5 * cos(wArc * 6.283185 / 0.062);
          vec3 glaze = vec3(0.032,0.050,0.045) * (0.73 + 0.55 * trowelSweep);
          glaze *= 1.0 - reed * 0.32 * (1.0 - smoothstep(0.012,0.047,fwWall));
          diffuseColor.rgb = mix(diffuseColor.rgb,glaze,inBay) * (1.0 - joint * 0.84);
          diffuseColor.rgb *= (1.0 - bottomWear);
        }`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        {
          float rwArc = atan(-vArchWorldPos.z, vArchWorldPos.x) * uWallRadius;
          float rY = vArchWorldPos.y;
          // 方向性威尼斯手工铁抹子斜向压光带（在强顶光掠射下显现真实各向异性抹刀丝光起伏，打破均匀死哑！）
          float burnishA = texture2D(uMacroMap, vec2(rwArc * 0.22 + rY * 0.14, rY * 0.58 - rwArc * 0.08)).r;
          float burnishB = texture2D(uMacroMap, vec2(rwArc * 0.08 - rY * 0.06, rY * 0.24 + rwArc * 0.05)).r;
          float burnishPatch = smoothstep(0.48, 0.84, burnishA * 0.65 + burnishB * 0.35);
          roughnessFactor = clamp(mix(0.80, 0.94, roughnessFactor) - burnishPatch * 0.34, 0.46, 0.95);
        }`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        {
          float lmTheta = atan(-vArchWorldPos.z, vArchWorldPos.x);
          float lmArc = lmTheta * uWallRadius;
          float lmY = vArchWorldPos.y;
          vec2 lmUv = vec2(
            clamp((lmTheta - uThetaMin) / (uThetaMax - uThetaMin), 0.001, 0.999),
            clamp(lmY / uWallHeight, 0.002, 0.998)
          );

          vec3 bakedDir = pow(texture2D(uDirectLM, lmUv).rgb, vec3(2.2)) * uDirectScale;
          vec3 bakedInd = pow(texture2D(uIndirectLM, lmUv).rgb, vec3(2.2)) * uIndirectScale;

          // 极克制真实的弧形石膏板轻钢龙骨微折面与手工批灰平面起伏（真实建筑灰泥平面度 ~1.5°，跨竖缝同步微倾角！）
          float lmPanelId = floor(lmArc / 5.0);
          float panelPlaneTilt = (fract(sin(lmPanelId * 127.1 + 311.7) * 43758.5453) - 0.5) * 0.018;
          float studWave = (cos(lmArc * (6.28318 / 1.24) + sin(lmArc * 0.41) * 1.1) + 0.35 * sin(lmArc * 1.85)) * 0.010;
          vec2 uWaveUv = vec2(lmArc * 0.085 + lmY * 0.035, lmY * 0.16 - lmArc * 0.025);
          float hC = texture2D(uMacroMap, uWaveUv).r;
          float hX = texture2D(uMacroMap, uWaveUv + vec2(0.035, 0.0)).r;
          float hY = texture2D(uMacroMap, uWaveUv + vec2(0.0, 0.035)).r;
          float dWaveX = (hX - hC) * 0.42 + studWave + panelPlaneTilt;
          float dWaveY = (hY - hC) * 0.26;

          // 温润平滑的手工威尼斯石灰抹灰掠射微光（由精细各向异性钢抹刀纹理驱动真实微脊，彻底杜绝大尺度气泡鼓包！）
          vec3 trackPosW = vec3(uTrackRadius * cos(lmTheta), uTrackY, -uTrackRadius * sin(lmTheta));
          vec3 lDomW = normalize(trackPosW - vArchWorldPos);
          vec3 lDomV = normalize((viewMatrix * vec4(lDomW, 0.0)).xyz);
          vec3 nDiff = normal - nonPerturbedNormal;
          vec3 wavePerturbV = normalize(nonPerturbedNormal + nDiff * 0.62 + vec3(dWaveX * 0.065, dWaveY * 0.055, 0.0));
          float ndlBump = max(0.0, dot(wavePerturbV, lDomV));
          float ndlGeom = max(0.20, dot(nonPerturbedNormal, lDomV));
          float microRelief = clamp(ndlBump / ndlGeom, 0.83, 1.19);

          // 严格按 8cm 口径真实 ERCO 博物馆射灯光学公式收紧画框接触影与半影（近处 4-8mm 锐影，底边 ~18-24mm 真实半影，绝无 9cm 奶油糊影！）
          float contactShadowDir = 1.0;
          float contactShadowInd = 1.0;
          for (int i = 0; i < ${MAX_CASTERS}; i++) {
            if (i >= uCasterCount) break;
            vec4 rc = uCasterRects[i];
            vec4 mt = uCasterMeta[i];
            float cFade = (i == 1) ? uPlaqueShadowFade : 1.0;
            if (cFade <= 0.001) continue;

            float dArc = (lmTheta - rc.x) * uWallRadius;
            // 严格在画框顶边以下才生成向下投射本影，绝不向上溢出包裹右上角！
            float isBelowTop = smoothstep(rc.w - 0.004, rc.w - 0.024, lmY - rc.y);
            // 极锐利的零距离贴墙接触暗缝（仅 4-7mm）
            vec2 qTight = abs(vec2(dArc, lmY - (rc.y - mt.x * 0.30))) - vec2(rc.z * 0.996, rc.w * 0.996);
            float sdfTight = length(max(qTight, 0.0)) + min(max(qTight.x, qTight.y), 0.0);
            float tightPen = mix(0.004, mt.x * 0.18, isBelowTop);
            float tightUmbra = smoothstep(-0.002, tightPen, sdfTight);

            // 真实小口径射灯投射的清晰本影 + 克制物理半影（底部半影宽于顶侧，转角利落不糊边！）
            vec2 qDrop = abs(vec2(dArc, lmY - (rc.y - mt.y))) - vec2(rc.z * 0.998, rc.w * 0.998);
            float sdfDrop = length(max(qDrop, 0.0)) + min(max(qDrop.x, qDrop.y), 0.0);
            float downMask = smoothstep(0.15, -0.55, lmY - rc.y);
            float penWidth = mix(mt.z * 0.22, mt.z * 0.85, downMask);
            float dropShadow = smoothstep(-0.001, penWidth, sdfDrop);

            float combDir = mix(1.0 - mt.w * cFade * isBelowTop, 1.0, tightUmbra * 0.45 + dropShadow * 0.55);
            float combInd = mix(1.0 - mt.w * 0.38 * cFade * isBelowTop, 1.0, smoothstep(-0.004, mt.x * 0.85, sdfTight));
            contactShadowDir *= combDir;
            contactShadowInd *= combInd;
          }

          reflectedLight.directDiffuse = vec3(0.0);
          reflectedLight.directSpecular *= 0.14;
          reflectedLight.indirectDiffuse = diffuseColor.rgb * (
            bakedDir * 1.24 * microRelief * contactShadowDir +
            bakedInd * 1.38 * contactShadowInd
          );
          float skyView = 0.60 + 0.44 * smoothstep(0.0, 3.2, lmY);
          vec3 sky = vec3(2.48, 2.62, 2.64) * skyView * (0.96 + 0.04 * cos(lmArc * 1.9635));
          vec3 sun = vec3(5.6, 4.65, 3.42) * skylight(vArchWorldPos);
          vec3 wallLight = sky * mix(contactShadowInd, contactShadowDir, 0.35) + sun * contactShadowDir;
          reflectedLight.indirectDiffuse *= 1.0 - uDay * 0.65;
          reflectedLight.indirectDiffuse += diffuseColor.rgb * wallLight * uDay * mix(1.0, microRelief, 0.45);
          // Low grazing light above the skirting after dark.
          reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.29,0.17,0.072) * exp(-lmY * 4.0) * (1.0-uDay);

          // 批刀压光处真实掠射高光各向异性（在陡峭顶射光下呈现真实的石灰抹刀丝光起伏！）
          vec3 viewDirV = normalize(geometryViewDir);
          vec3 halfV = normalize(lDomV + viewDirV);
          float ndh = max(0.0, dot(wavePerturbV, halfV));
          float wallSpecPow = mix(34.0, 6.0, roughnessFactor);
          float wallSheen = pow(ndh, wallSpecPow) * pow(clamp(1.0 - roughnessFactor, 0.0, 1.0), 1.15) * 0.68 * contactShadowDir;
          reflectedLight.indirectSpecular = reflectedLight.indirectSpecular * 0.24 + bakedDir * wallSheen;
        }`
      );
  };

  mat.customProgramCacheKey = () => `gallery-wall-baked-v11-${side}`;
  return mat;
}

/**
 * 创建真实细磨浇筑混凝土地面 PBR 材质
 * - 无重复双层旋转水磨混凝土混合 + 独立分块浇筑色差/粗糙度差/高低微倾（lippage）
 * - 宏观找平波浪畸变平面反射 + 跨伸缩缝倒影真实折角偏折与微崩边倒角捕光
 * - 靠墙 38cm 自然收哑微尘衰减（彻底消除左弯脚锯齿白斑！）
 */
function createFloorPBRMaterial({ textures, reflectionTexture, reflectionMatrixUniform, litLamps = [] }) {
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xffffff),
    map: textures.floor.albedo,
    normalMap: textures.floor.normal,
    normalScale: new THREE.Vector2(0.72, 0.72),
    roughnessMap: textures.floor.roughness,
    roughness: 1.0,
    aoMap: textures.floor.ao,
    aoMapIntensity: 0.60,
    metalness: 0.0,
    envMapIntensity: 0.14,
  });

  const MAX_FL_LAMPS = 6;
  const flLampPos = [];
  const flLampDir = [];
  for (let i = 0; i < MAX_FL_LAMPS; i++) {
    const l = litLamps[i];
    if (l) {
      flLampPos.push(new THREE.Vector4(l.pos.x, l.pos.y, l.pos.z, l.glow));
      flLampDir.push(new THREE.Vector3(l.dir.x, l.dir.y, l.dir.z));
    } else {
      flLampPos.push(new THREE.Vector4(0, -999, 0, 0));
      flLampDir.push(new THREE.Vector3(0, -1, 0));
    }
  }

  const uniforms = {
    uMacroMap: { value: textures.floor.macro },
    uDirectLM: { value: textures.baked.floorDirect },
    uIndirectLM: { value: textures.baked.floorIndirect },
    uPlanarRefl: { value: reflectionTexture },
    uReflMatrix: reflectionMatrixUniform,
    uInnerRadius: { value: ARCH.innerRadius },
    uOuterRadius: { value: ARCH.outerRadius },
    uCenterRadius: { value: ARCH.centerRadius },
    uThetaMin: { value: ARCH.thetaMin },
    uThetaMax: { value: ARCH.thetaMax },
    uDirectScale: { value: BAKED_DIRECT_SCALE },
    uIndirectScale: { value: BAKED_INDIRECT_SCALE },
    uDay: daylight,
    uFloorLamps: { value: flLampPos },
    uFloorLampDirs: { value: flLampDir },
    uFloorLampCount: { value: Math.min(litLamps.length, MAX_FL_LAMPS) },
  };

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vFloorWorldPos;`)
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>\nvFloorWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uMacroMap;
        uniform sampler2D uDirectLM;
        uniform sampler2D uIndirectLM;
        uniform sampler2D uPlanarRefl;
        uniform mat4 uReflMatrix;
        uniform float uInnerRadius;
        uniform float uOuterRadius;
        uniform float uCenterRadius;
        uniform float uThetaMin;
        uniform float uThetaMax;
        uniform float uDirectScale;
        uniform float uIndirectScale;
        ${skylightGLSL}
        uniform vec4 uFloorLamps[${MAX_FL_LAMPS}];
        uniform vec3 uFloorLampDirs[${MAX_FL_LAMPS}];
        uniform int uFloorLampCount;
        varying vec3 vFloorWorldPos;

        float slabHash(float id) {
          return fract(sin(id * 127.1 + 311.7) * 43758.5453);
        }`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        {
          float fTheta = atan(-vFloorWorldPos.z, vFloorWorldPos.x);
          float fRad = length(vFloorWorldPos.xz);
          float fArc = fTheta * uCenterRadius;

          // 每 3.8m 混凝土独立浇筑分块编号（与 signedJoint == 0 真实锯切缝 100% 同相位对齐：接缝处同步产生板块色差/倾角偏折，板中绝无无缝跳变！）
          float jWobble = (texture2D(uMacroMap, vec2(fRad * 1.45, fArc * 0.18)).r - 0.5) * 0.0095
            + (texture2D(uMacroMap, vec2(fRad * 6.8, 0.31)).r - 0.5) * 0.0028;
          float fArcW = fArc + jWobble;
          float slabId = floor(fArcW / 3.8);
          float sRandA = slabHash(slabId);
          float sRandB = slabHash(slabId + 19.3);

          // 锐阈值双层大尺度无平铺水磨混凝土混合（41° 旋转 + 每板块独立偏移，100% 杜绝透视网格重复斑点！）
          vec2 slabUv = vMapUv + vec2(sRandA * 0.61, sRandB * 0.47);
          vec2 slabUvRot = vec2(
            slabUv.x * 0.755 - slabUv.y * 0.656 + 0.37,
            slabUv.x * 0.656 + slabUv.y * 0.755 + 0.19
          );
          vec4 baseSlab = texture2D(map, slabUv);
          vec4 altSlab = texture2D(map, slabUvRot);
          float slabSel = texture2D(uMacroMap, vec2(fArc * 0.072 + sRandA * 0.4, (fRad - uInnerRadius) * 0.19 + sRandB * 0.3)).r;
          diffuseColor.rgb = mix(baseSlab.rgb, altSlab.rgb, smoothstep(0.40, 0.60, slabSel));

          float fm1 = texture2D(uMacroMap, vec2(fArc * 0.055, (fRad - uInnerRadius) * 0.18)).r;
          float fm2 = texture2D(uMacroMap, vec2(fArc * 0.022 - 0.37, (fRad - uInnerRadius) * 0.08 + 0.31)).r;

          // 偏冷石炭灰细磨混凝土地坪（仅在前景可见伸缩缝两侧保留极微弱批次色差，中远景平滑过渡杜绝无缝明暗横跳！）
          float flum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          diffuseColor.rgb = mix(vec3(flum * 0.965, flum * 0.985, flum * 1.032), diffuseColor.rgb, 0.24);
          float mCamDist = length(cameraPosition - vFloorWorldPos);
          float mNearSlab = smoothstep(8.2, 4.4, mCamDist);
          float slabTone = mix(1.0, mix(0.982, 1.018, sRandA), mNearSlab);
          diffuseColor.rgb *= slabTone * mix(0.93, 1.07, mix(fm1, fm2, 0.45));

          // 真实手工锯切建筑伸缩缝（有机起伏缝宽 5–10mm、微崩骨料边、暗灰聚氨酯填缝胶；自然延续至中远廊道，绝不仅留近景一条！）
          float fwArc = max(fwidth(fArc), 0.0015);
          float signedJoint = (fract((fArcW + 1.9) / 3.8) - 0.5) * 3.8;
          float jDist = abs(signedJoint);
          float opticalFade = smoothstep(0.115, 0.014, fwArc);
          float widthVar = 0.74 + 0.56 * texture2D(uMacroMap, vec2(fRad * 4.6 + slabId * 0.4, 0.17)).r;
          float caulkHalfW = max(0.0054, fwArc * 0.85) * widthVar;
          float caulkMask = (1.0 - smoothstep(caulkHalfW * 0.38, caulkHalfW * 1.45, jDist)) * opticalFade;
          float chipEdge = (smoothstep(caulkHalfW * 0.85, caulkHalfW * 2.4, jDist) * (1.0 - smoothstep(caulkHalfW * 2.4, caulkHalfW * 5.8, jDist))) * opticalFade;
          float chipNoise = texture2D(uMacroMap, vec2(fArc * 3.8, fRad * 7.2)).r;
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.58 + vec3(0.014, 0.014, 0.015), caulkMask);
          diffuseColor.rgb *= (1.0 + chipEdge * (chipNoise - 0.38) * 0.22);

          // 靠墙 32cm 边缘微尘/收哑过渡 + 中央人行微抛光足迹路径
          float dWallEdge = min(max(0.0, uOuterRadius - fRad), max(0.0, fRad - uInnerRadius));
          // Sweeping terrazzo inlay, interrupted only by the expansion joints.
          float across = fRad - uInnerRadius;
          float turn = sin((fArc - 12.6) * 0.425);
          float channel = across - 0.83 - 0.57 * turn;
          float aa = max(fwidth(channel), 0.002);
          float green = 1.0 - smoothstep(-aa,aa,channel);
          float cream = 1.0 - smoothstep(0.060-aa,0.060+aa,abs(channel-0.115));
          float brass = (1.0 - smoothstep(0.007,0.015 + aa,abs(channel))) * min(1.0,0.025/aa);
          float outerBand = smoothstep(3.92-aa,3.92+aa,across);
          vec3 stone = mix(vec3(1.09,1.036,0.966), vec3(0.27,0.415,0.37), green);
          stone = mix(stone,vec3(0.50,0.48,0.43),outerBand);
          stone = mix(stone,vec3(1.76,1.64,1.35),cream);
          diffuseColor.rgb *= stone;
          diffuseColor.rgb = mix(diffuseColor.rgb,vec3(0.45,0.23,0.082),brass);
          vec2 chipUv = vec2(fArc,across) * 41.0;
          float flake = slabHash(dot(floor(chipUv),vec2(1.0,71.0)));
          float chips = 1.0 - smoothstep(0.13,0.28,length(fract(chipUv) - 0.5));
          diffuseColor.rgb *= 1.0 + (flake - 0.5) * chips * (1.0 - smoothstep(0.22,0.78,aa*41.0));
          float dustPattern = texture2D(uMacroMap, vec2(fArc * 0.38, fRad * 1.9)).r;
          diffuseColor.rgb *= (1.0 - exp(-dWallEdge * 6.5) * (0.04 + 0.05 * dustPattern));
        }`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        {
          float rfArc = atan(-vFloorWorldPos.z, vFloorWorldPos.x) * uCenterRadius;
          float rfRad = length(vFloorWorldPos.xz);
          float rWobble = (texture2D(uMacroMap, vec2(rfRad * 1.45, rfArc * 0.18)).r - 0.5) * 0.0095
            + (texture2D(uMacroMap, vec2(rfRad * 6.8, 0.31)).r - 0.5) * 0.0028;
          float rfArcW = rfArc + rWobble;
          float rSlabId = floor(rfArcW / 3.8);
          float rSlabOff = slabHash(rSlabId + 7.1);
          float rCamDist = length(cameraPosition - vFloorWorldPos);
          float rNearMask = smoothstep(8.0, 4.4, rCamDist);

          // 细腻连贯的细磨密封混凝土光泽分布（近中景保留真实板块光泽差，远端自然收敛杜绝跨缝明暗硬切！）
          vec2 rUvA = vRoughnessMapUv + vec2(slabHash(rSlabId) * 0.61, slabHash(rSlabId + 19.3) * 0.47);
          vec2 rUvB = vec2(rUvA.x * 0.755 - rUvA.y * 0.656 + 0.37, rUvA.x * 0.656 + rUvA.y * 0.755 + 0.19);
          float rSel = texture2D(uMacroMap, vec2(rfArc * 0.072 + slabHash(rSlabId) * 0.4, (rfRad - uInnerRadius) * 0.19)).r;
          float baseR = mix(texture2D(roughnessMap, rUvA).g, texture2D(roughnessMap, rUvB).g, smoothstep(0.40, 0.60, rSel));
          float rMacroF = texture2D(uMacroMap, vec2(rfArc * 0.055, (rfRad - uInnerRadius) * 0.18)).r;
          float walkLane = exp(-pow((rfRad - uCenterRadius) / 1.15, 2.0));
          float walkPatch = texture2D(uMacroMap, vec2(rfArc * 0.042 + 0.2, (rfRad - uInnerRadius) * 0.62)).r;
          float dWallR = min(max(0.0, uOuterRadius - rfRad), max(0.0, rfRad - uInnerRadius));

          float fwR = max(fwidth(rfArc), 0.0015);
          float jDistR = abs(fract((rfArcW + 1.9) / 3.8) - 0.5) * 3.8;
          float grooveR = (1.0 - smoothstep(max(0.0048, fwR * 0.6), max(0.013, fwR * 1.45), jDistR)) * smoothstep(0.115, 0.014, fwR);

          roughnessFactor = clamp(
            mix(0.35, 0.44, baseR)
            + (rMacroF - 0.5) * 0.028
            + (rSlabOff - 0.5) * 0.058 * rNearMask
            - walkLane * (0.028 + 0.024 * walkPatch)
            + exp(-dWallR * 7.2) * 0.14
            + grooveR * 0.44,
            0.30,
            0.88
          );
        }`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        {
          float flTheta = atan(-vFloorWorldPos.z, vFloorWorldPos.x);
          float flRad = length(vFloorWorldPos.xz);
          float flArc = flTheta * uCenterRadius;
          float flWobble = (texture2D(uMacroMap, vec2(flRad * 1.45, flArc * 0.18)).r - 0.5) * 0.0095
            + (texture2D(uMacroMap, vec2(flRad * 6.8, 0.31)).r - 0.5) * 0.0028;
          float flArcW = flArc + flWobble;
          float flSlabId = floor(flArcW / 3.8);

          vec2 lmUv = vec2(
            clamp((flTheta - uThetaMin) / (uThetaMax - uThetaMin), 0.001, 0.999),
            clamp((flRad - (uInnerRadius - 0.15)) / ((uOuterRadius + 0.15) - (uInnerRadius - 0.15)), 0.002, 0.998)
          );

          vec3 bakedDir = pow(texture2D(uDirectLM, lmUv).rgb, vec3(2.2)) * uDirectScale;
          vec3 bakedInd = pow(texture2D(uIndirectLM, lmUv).rgb, vec3(2.2)) * uIndirectScale;

          // 远端 61.5° 下一展厅自然天光门洞沿地坪连续漫洒的柔和暖光楔（自然过渡跨缝，绝无突然截止的硬线！）
          float portalSpill = smoothstep(0.76, 1.06, flTheta) * exp(-pow((flRad - (uInnerRadius + 1.55)) / 1.95, 2.0));
          vec3 portalDiffuse = vec3(0.068, 0.064, 0.058) * portalSpill;

          reflectedLight.directDiffuse = vec3(0.0);
          reflectedLight.directSpecular = vec3(0.0);
          reflectedLight.indirectDiffuse = diffuseColor.rgb * (bakedDir * 1.06 + bakedInd * 1.36 + portalDiffuse);
          float pendantX = mod(flArc - 19.2 + 4.8, 9.6) - 4.8;
          vec2 pendantOffset = vec2(pendantX, flRad - 40.0);
          reflectedLight.indirectDiffuse += (1.0-uDay) * diffuseColor.rgb * vec3(0.50,0.32,0.19)
            * exp(-dot(pendantOffset,pendantOffset) * 0.56);
          float daylightEdge = smoothstep(0.0, 0.64, min(flRad-uInnerRadius, uOuterRadius-flRad));
          vec3 floorSky = vec3(1.92,2.02,2.14) * (0.62 + 0.38 * daylightEdge);
          vec3 floorSun = vec3(6.25,5.28,3.88) * skylight(vFloorWorldPos);
          reflectedLight.indirectDiffuse += diffuseColor.rgb * uDay * (floorSky + floorSun);

          // 物理距离自适应的现浇水磨混凝土地坪微起伏（克制真实，彻底消除“液态正弦 S 波”油光假象，同时仅在前景真实伸缩缝处产生板块折角！）
          float camDist = max(1.0, length(cameraPosition - vFloorWorldPos));
          float distAtten = clamp(5.0 / camDist, 0.08, 1.0);
          float nearSlabMask = smoothstep(7.8, 4.4, camDist);
          vec2 waveUv = vec2(flArc * 0.052, (flRad - uInnerRadius) * 0.13);
          float wC = texture2D(uMacroMap, waveUv).r;
          float wU = texture2D(uMacroMap, waveUv + vec2(0.065, 0.0)).r;
          float wV = texture2D(uMacroMap, waveUv + vec2(0.0, 0.065)).r;
          // 极细腻平缓的建筑水磨混凝土地坪平整度起伏（绝不过弯成油面波浪！）
          vec2 smoothTrowel = vec2(
            sin(flArc * 0.82 + flRad * 1.30) * 0.0046 + cos(flArc * 1.72 - flRad * 1.05) * 0.0026,
            cos(flRad * 1.48 + flArc * 0.68) * 0.0054 + sin(flArc * 1.26 + flRad * 2.15) * 0.0028
          );
          vec2 floorWaveGrad = vec2(wU - wC, wV - wC) * 0.0065 + smoothTrowel;

          // 仅在前景可见伸缩缝（<7.8m）保留真实板块微倾角与光泽微差，彻底根除中远景 y=17%/y=43% 突兀横切台阶！
          vec2 slabTilt = vec2(
            (slabHash(flSlabId + 2.7) - 0.5) * 0.016,
            (slabHash(flSlabId + 11.4) - 0.5) * 0.022
          ) * nearSlabMask;
          float slabGlossShift = mix(1.0, mix(0.92, 1.08, slabHash(flSlabId + 7.1)), nearSlabMask);

          float fwFl = max(fwidth(flArc), 0.0015);
          float signedJ = (fract((flArcW + 1.9) / 3.8) - 0.5) * 3.8;
          float optFade = smoothstep(0.115, 0.014, fwFl);
          float jAbs = abs(signedJ);
          float bevelSlope = sign(signedJ) * smoothstep(0.028, 0.0068, jAbs) * smoothstep(0.0032, 0.0068, jAbs) * optFade;
          float grooveMask = (1.0 - smoothstep(max(0.0048, fwFl * 0.55), max(0.012, fwFl * 1.45), jAbs)) * optFade;

          vec4 reflClip = uReflMatrix * vec4(vFloorWorldPos, 1.0);
          vec2 reflUv = (reflClip.xy / max(reflClip.w, 0.0001)) * 0.5 + 0.5;
          vec3 nDelta = normal - nonPerturbedNormal;
          vec2 uvJitter =
            nDelta.xy * (0.0026 + roughnessFactor * 0.0020) * distAtten +
            floorWaveGrad * (0.85 + roughnessFactor * 0.30) * distAtten +
            slabTilt +
            vec2(bevelSlope * 0.016, bevelSlope * 0.044) * nearSlabMask;
          vec2 safeUv = clamp(reflUv + uvJitter, vec2(0.004), vec2(0.996));
          vec3 planarCol = texture2D(uPlanarRefl, safeUv).rgb;

          // 密封细磨水磨混凝土地坪物理电介质 Schlick 菲涅尔
          vec3 Vw = normalize(cameraPosition - vFloorWorldPos);
          float ndv = clamp(Vw.y, 0.0, 1.0);
          float schlick = 0.044 + 0.58 * pow(1.0 - ndv, 3.65);
          float glossMask = pow(clamp(1.0 - roughnessFactor, 0.0, 1.0), 0.92);
          float dOut = max(0.0, uOuterRadius - flRad);
          float dIn = max(0.0, flRad - uInnerRadius);
          float cornerMask = smoothstep(0.0, 0.14, dOut) * smoothstep(0.0, 0.78, dIn);
          float reflWeight = schlick * glossMask * slabGlossShift * (0.04 + 0.96 * cornerMask) * (1.0 - grooveMask * 0.90) * 2.08;

          // 真实双瓣密封混凝土 GGX 射灯高光（叠加大尺度镘刀法线波浪，彻底打破数学圆盘感！）
          vec3 tangArc = vec3(-sin(flTheta), 0.0, -cos(flTheta));
          vec3 radDir = vec3(cos(flTheta), 0.0, -sin(flTheta));
          vec3 Nw = normalize(
            vec3(0.0, 1.0, 0.0)
            + tangArc * (floorWaveGrad.x * 2.6 + nDelta.x * 0.22 + bevelSlope * 0.28)
            + radDir * (floorWaveGrad.y * 2.6 + nDelta.y * 0.22)
          );
          float alphaBroad = clamp(roughnessFactor * roughnessFactor * 0.50, 0.058, 0.14);
          float alphaCore = clamp(roughnessFactor * roughnessFactor * 0.20, 0.022, 0.056);
          float a2B = alphaBroad * alphaBroad;
          float a2C = alphaCore * alphaCore;
          vec3 lampSpecSum = vec3(0.0);
          for (int i = 0; i < ${MAX_FL_LAMPS}; i++) {
            if (i >= uFloorLampCount) break;
            vec3 toL = uFloorLamps[i].xyz - vFloorWorldPos;
            float d2 = dot(toL, toL) + 0.45;
            vec3 Lw = toL / sqrt(d2);
            float coneVis = smoothstep(0.18, 0.62, dot(-Lw, uFloorLampDirs[i]));
            vec3 Hw = normalize(Vw + Lw);
            float ndh = max(0.0, dot(Nw, Hw));
            float ndl = max(0.0, dot(Nw, Lw));
            float dB = a2B / (3.14159 * pow(ndh * ndh * (a2B - 1.0) + 1.0, 2.0) + 1e-5);
            float dC = a2C / (3.14159 * pow(ndh * ndh * (a2C - 1.0) + 1.0, 2.0) + 1e-5);
            float F = 0.028 + 0.62 * pow(1.0 - clamp(dot(Hw, Vw), 0.0, 1.0), 4.4);
            float specVal = (dB * 0.65 + dC * 0.35) * F * ndl * coneVis * (1.55 * uFloorLamps[i].w / d2);
            lampSpecSum += vec3(1.06, 0.96, 0.82) * min(specVal, 0.22);
          }

          // 断续不均质的真实锯切微倒角捕光（克制断续，绝不出现 1px 连续高亮金属线！）
          float lipNoise = texture2D(uMacroMap, vec2(flRad * 4.4, flArc * 1.7)).r;
          float lipBroken = smoothstep(0.36, 0.86, lipNoise);
          float lipCatch = max(0.0, bevelSlope) * (0.022 * (0.28 + 0.72 * lipBroken)) * (0.28 + dot(bakedDir + bakedInd + planarCol * 2.0, vec3(0.33)));

          reflectedLight.indirectSpecular =
            reflectedLight.indirectSpecular * 0.05
            + planarCol * reflWeight
            + lampSpecSum * (1.0 - grooveMask * 0.90) * (0.14 + 0.86 * cornerMask)
            + vec3(lipCatch);
        }`
      );
  };

  mat.customProgramCacheKey = () => 'gallery-floor-baked-planar-v11';
  return mat;
}

/**
 * 创建声学微喷灰泥暗顶 PBR 材质（细密冷静声学质感，与墙面手工批刮和地面混凝土明显区分）
 */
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
          float bArc = atan(-vBaseWPos.z, vBaseWPos.x) * 40.0;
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

  return { archGroup, updateLampGlare };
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
function drawPlaqueCanvas(canvas, issue, isCompactPortrait) {
  const W = canvas.width;
  const H = canvas.height;
  const ctx = canvas.getContext('2d');

  // 处于投影本影内的哑光深岩灰阳极铝底色（无人工反光描边！）
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, '#121315');
  bgGrad.addColorStop(1, '#191a1d');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.010)';
  for (let y = 0; y < H; y += 3) {
    ctx.fillRect(0, y, W, 1);
  }

  const sansStack =
    '"Noto Sans SC", "Noto Sans CJK SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, -apple-system, sans-serif';
  const monoStack =
    '"JetBrains Mono", "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

  const s = W / 1280;
  const padX = Math.round(74 * s);
  const metaLine = `${issue.number} · ${issue.date} · WEIMAR 1919`;
  const titleLine = issue.theme;
  const specLine = '档案级微喷 · 310g 无酸棉纸 · 340 × 191 cm';

  if (isCompactPortrait) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const mSize = Math.round(34 * s);
    const tSize = Math.round(68 * s);
    ctx.font = `500 ${mSize}px ${monoStack}`;
    ctx.fillStyle = '#5c5852';
    ctx.fillText(`${issue.number} · ${issue.date}`, padX, Math.round(92 * s));
    ctx.font = `600 ${tSize}px ${sansStack}`;
    ctx.fillStyle = '#827c75';
    ctx.fillText(titleLine, padX, Math.round(178 * s));
    return;
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const metaSize = Math.round(25 * s);
  let titleSize = Math.round(52 * s);
  const specSize = Math.round(22 * s);

  const maxTextWidth = W - padX * 2;
  ctx.font = `600 ${titleSize}px ${sansStack}`;
  while (ctx.measureText(titleLine).width > maxTextWidth && titleSize > Math.round(36 * s)) {
    titleSize -= 2;
    ctx.font = `600 ${titleSize}px ${sansStack}`;
  }

  // 严格匹配 3 档投影本影内的文字亮度（远暗于上方直射光海报白纸！）
  ctx.font = `500 ${metaSize}px ${monoStack}`;
  ctx.fillStyle = '#58544e';
  ctx.fillText(metaLine, padX, Math.round(68 * s));

  ctx.font = `600 ${titleSize}px ${sansStack}`;
  ctx.fillStyle = '#7e7972';
  ctx.fillText(titleLine, padX, Math.round(134 * s));

  ctx.fillStyle = 'rgba(140, 134, 126, 0.14)';
  ctx.fillRect(padX, Math.round(154 * s), Math.round(260 * s), Math.max(1, Math.round(1.5 * s)));

  ctx.font = `400 ${specSize}px ${sansStack}`;
  ctx.fillStyle = '#524f4a';
  ctx.fillText(specLine, padX, Math.round(192 * s));
}

/**
 * 绘制左墙真实美术馆印刷策展前言纸本（暖石灰无酸棉纸 + 炭黑活字印刷排版，彻底告别“暗黑网页 UI 屏幕”感！）
 */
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
 * 绘制右墙预留展位内衬：真实天然未漂白比利时粗亚麻布底衬 + 10mm 深 8-ply 卡纸开窗强定向落影 + 实体纸签落影（待刊空位）
 */
function drawReservedPassePartoutCanvas(canvas, labelText) {
  const W = canvas.width;
  const H = canvas.height;
  const ctx = canvas.getContext('2d');

  // 底层天然深暖棕灰亚麻织物底色（带真实经纬编织层次）
  ctx.fillStyle = '#3c3730';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = 'rgba(240, 232, 218, 0.036)';
  for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1);
  ctx.fillStyle = 'rgba(12, 10, 8, 0.055)';
  for (let x = 0; x < W; x += 5) ctx.fillRect(x, 0, 1, H);

  // 10mm 厚 3D 外卡纸开窗内沿投在深凹亚麻背板上的清晰定向顶影 + 左影（与头顶射灯角度严格吻合！）
  const mx = Math.round(W * 0.11);
  const my = Math.round(H * 0.14);
  const iw = W - mx * 2;
  const ih = H - my * 2;
  const topSh = ctx.createLinearGradient(0, my, 0, my + 68);
  topSh.addColorStop(0, 'rgba(4, 3, 2, 0.92)');
  topSh.addColorStop(0.32, 'rgba(5, 4, 3, 0.68)');
  topSh.addColorStop(1, 'rgba(6, 5, 4, 0.0)');
  ctx.fillStyle = topSh;
  ctx.fillRect(mx, my, iw, 68);

  const leftSh = ctx.createLinearGradient(mx, 0, mx + 34, 0);
  leftSh.addColorStop(0, 'rgba(4, 3, 2, 0.62)');
  leftSh.addColorStop(1, 'rgba(6, 5, 4, 0.0)');
  ctx.fillStyle = leftSh;
  ctx.fillRect(mx, my, 34, ih);

  const rightSh = ctx.createLinearGradient(mx + iw, 0, mx + iw - 28, 0);
  rightSh.addColorStop(0, 'rgba(4, 3, 2, 0.50)');
  rightSh.addColorStop(1, 'rgba(6, 5, 4, 0.0)');
  ctx.fillStyle = rightSh;
  ctx.fillRect(mx + iw - 28, my, 28, ih);

  // 居中实体美术馆布展无酸厚纸签落影（本体由独立 3D 立体厚纸板网格承托，双层阴影极具景深！）
  const cardW = Math.round(W * 0.28);
  const cardH = Math.round(H * 0.19);
  const cx = Math.round((W - cardW) * 0.5);
  const cy = Math.round((H - cardH) * 0.5);
  ctx.fillStyle = 'rgba(4, 3, 2, 0.62)';
  ctx.fillRect(cx + 4, cy + 12, cardW + 4, cardH + 6);
  ctx.fillStyle = '#928b7f';
  ctx.fillRect(cx, cy, cardW, cardH);
  ctx.strokeStyle = 'rgba(28, 26, 23, 0.24)';
  ctx.lineWidth = 2;
  ctx.strokeRect(cx + 10, cy + 10, cardW - 20, cardH - 20);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 32px "Noto Sans SC", "Noto Sans CJK SC", "PingFang SC", system-ui, sans-serif';
  ctx.fillStyle = '#1f1e1c';
  ctx.fillText(labelText, W * 0.5, cy + cardH * 0.42);

  ctx.font = '500 16px "JetBrains Mono", ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#403d38';
  ctx.fillText('NEXT ISSUE · ARCHIVAL MOUNT', W * 0.5, cy + cardH * 0.72);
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
            clamp((hR - 37.5) / 5.0, 0.002, 0.998)
          );
          vec3 cLight = pow(texture2D(uCeilLM, cUv).rgb, vec3(2.2)) * 1.2;
          reflCol = vec3(0.11, 0.115, 0.125) * cLight * 1.9;
          // 真实顶面嵌入式暗轨槽（深灰暗凹槽，绝非虚假发光白色灯带！）
          float dTrIn = abs(hR - 39.04);
          float dTrOut = abs(hR - 40.96);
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
  const posterTex = textureLoader.load(issue.posterFull, () => {
    if (onTextureReady) onTextureReady();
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
        gain: 0.46,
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
  plaqueCanvas.width = 2560;
  plaqueCanvas.height = 480;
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
    const diffCol = edgeKind === 'top' ? 'vec3(0.16, 0.155, 0.15)' : edgeKind === 'side' ? 'vec3(0.42, 0.40, 0.38)' : 'vec3(0.19, 0.185, 0.178)';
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
 * 构建真实博物馆双层无酸卡纸装裱预留展位（45° 实木拼角框 + 斜切卡纸开窗 + 顶框内投影 + 光追防眩玻璃）
 * 彻底消除“空白暗灰占位模型”，100% 诚实标注“待刊空位”
 */
function buildReservedExhibit(slot, theta, side, maxAnisotropy, textures, reflLamps = []) {
  const width = 2.55;
  const height = 2.55 * (9 / 16);
  const border = 0.040;
  const depth = 0.062;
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
    new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.92 })
  );
  mountMesh.position.z = -(depth * 0.5 + mountD * 0.5 - 0.01);
  group.add(mountMesh);

  const frameMat = enhanceWoodFrameMaterial(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x383430),
      map: textures.frame.albedo,
      normalMap: textures.frame.normal,
      normalScale: new THREE.Vector2(0.30, 0.30),
      roughnessMap: textures.frame.roughness,
      roughness: 0.60,
      metalness: 0.06,
      envMapIntensity: 0.85,
    }),
    frameWidth,
    frameHeight,
    'reserved'
  );

  const backingMesh = new THREE.Mesh(
    new THREE.BoxGeometry(frameWidth - 0.014, frameHeight - 0.014, depth - 0.014),
    new THREE.MeshStandardMaterial({ color: 0x131315, roughness: 0.92 })
  );
  backingMesh.position.z = -0.008;
  group.add(backingMesh);

  const rails = buildMiteredBeveledFrame(frameWidth, frameHeight, border, depth + 0.024, frameMat);
  rails.group.position.z = 0.012;
  group.add(rails.group);

  // 真实博物馆双层无酸卡纸预留装裱版面
  const matCanvas = document.createElement('canvas');
  matCanvas.width = 1280;
  matCanvas.height = 720;
  drawReservedPassePartoutCanvas(matCanvas, slot.labelText);
  const matTex = new THREE.CanvasTexture(matCanvas);
  matTex.colorSpace = THREE.SRGBColorSpace;
  matTex.anisotropy = maxAnisotropy;
  matTex.minFilter = THREE.LinearMipmapLinearFilter;
  matTex.magFilter = THREE.LinearFilter;

  const backplateMat = new THREE.MeshStandardMaterial({
    map: matTex,
    // The unprinted mat and the poster share a fine paper grain.
    normalMap: textures.paper.normal,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.08,
  });
  backplateMat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
      {
        // 顶框与左框内沿明显物理阴影 + 自上而下的真实射灯衰减梯度（与外框向右下方落影方向严格一致！）
        float dTop = 1.0 - vMapUv.y;
        float topUmbra = mix(0.24, 1.0, smoothstep(0.010, 0.036, dTop));
        float topPen = mix(0.66, 1.0, smoothstep(0.024, 0.088, dTop));
        float sideL = mix(0.54, 1.0, smoothstep(0.004, 0.030, vMapUv.x));
        float sideR = mix(0.84, 1.0, smoothstep(0.002, 0.012, 1.0 - vMapUv.x));
        float vertSpot = mix(0.48, 1.18, smoothstep(0.0, 0.88, vMapUv.y));
        float horizSpot = mix(0.76, 1.06, exp(-pow((vMapUv.x - 0.5) / 0.46, 2.0)));
        reflectedLight.directDiffuse = vec3(0.0);
        reflectedLight.indirectDiffuse = diffuseColor.rgb * vec3(0.76, 0.72, 0.67) * vertSpot * horizSpot * topUmbra * topPen * sideL * sideR;
      }`
    );
  };
  backplateMat.customProgramCacheKey = () => 'gallery-reserved-passepartout-v6';

  const backplateMesh = new THREE.Mesh(new THREE.PlaneGeometry(width + 0.004, height + 0.004), backplateMat);
  backplateMesh.position.z = depth * 0.5 - 0.010;
  backplateMesh.userData = { wallSide: side };
  group.add(backplateMesh);

  // 真实 10mm 厚 8-ply 博物馆无酸斜切卡纸开窗浮层（清晰可见 45° 米白无酸纸芯斜切捕光边与下沿受光立体感，彻底告别平面假卡纸！）
  const matShape = new THREE.Shape();
  const mw = width * 0.5;
  const mh = height * 0.5;
  const winW = mw * (1.0 - 0.22);
  const winH = mh * (1.0 - 0.28);
  matShape.moveTo(-mw, -mh);
  matShape.lineTo(mw, -mh);
  matShape.lineTo(mw, mh);
  matShape.lineTo(-mw, mh);
  matShape.closePath();
  const matHole = new THREE.Path();
  matHole.moveTo(-winW, -winH);
  matHole.lineTo(-winW, winH);
  matHole.lineTo(winW, winH);
  matHole.lineTo(winW, -winH);
  matHole.closePath();
  matShape.holes.push(matHole);
  const mat3dGeom = new THREE.ExtrudeGeometry(matShape, {
    depth: 0.009,
    bevelEnabled: true,
    bevelThickness: 0.0078,
    bevelSize: 0.0078,
    bevelSegments: 3,
  });
  const mat3dFaceMat = new THREE.MeshStandardMaterial({
    color: 0x615c53,
    normalMap: textures.paper.normal,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.08,
  });
  // 为外圈 3D 无酸卡纸补上突出顶框投下的真实 3.5cm 陡斜顶沿阴影 + 自上而下射灯渐变（彻底消除“顶框对内卡纸零投影”漏洞！）
  mat3dFaceMat.onBeforeCompile = (shader) => {
    shader.uniforms.uMatHalf = { value: new THREE.Vector2(mw, mh) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vMatLocalXY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMatLocalXY = position.xy;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec2 uMatHalf;\nvarying vec2 vMatLocalXY;')
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        {
          float normY = clamp(vMatLocalXY.y / max(uMatHalf.y, 0.001) * 0.5 + 0.5, 0.0, 1.0);
          float normX = clamp(vMatLocalXY.x / max(uMatHalf.x, 0.001) * 0.5 + 0.5, 0.0, 1.0);
          float dTopM = 1.0 - normY;
          float topBezelSh = mix(0.22, 1.0, smoothstep(0.012, 0.048, dTopM)) * mix(0.60, 1.0, smoothstep(0.030, 0.115, dTopM));
          float sideBezelSh = mix(0.52, 1.0, smoothstep(0.005, 0.032, normX)) * mix(0.84, 1.0, smoothstep(0.003, 0.014, 1.0 - normX));
          float vertGradM = mix(0.68, 1.12, smoothstep(0.0, 0.85, normY));
          reflectedLight.indirectDiffuse *= topBezelSh * sideBezelSh * vertGradM;
          reflectedLight.directDiffuse *= topBezelSh * sideBezelSh;
        }`
      );
  };
  mat3dFaceMat.customProgramCacheKey = () => 'gallery-reserved-mat3d-face-v11';
  // 温润柔哑的 45° 浅米灰无酸棉纸芯斜切面（无 1px 断续过亮锯齿白线！）
  const mat3dBevelMat = new THREE.MeshStandardMaterial({
    color: 0x847e74,
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.06,
  });
  const mat3dMesh = new THREE.Mesh(mat3dGeom, [mat3dFaceMat, mat3dBevelMat]);
  mat3dMesh.position.z = depth * 0.5 - 0.011;
  group.add(mat3dMesh);

  // 配备真实实时平面/光追防眩玻璃（确保斜视预留框同样具有清晰真实的斜角玻璃反射！）
  const glazingMat = createRaytracedMuseumGlazingMaterial({
    side,
    textures,
    oppositeFrameTheta: ARCH.slotStartDeg * DEG + 0.56 * (ARCH.slotSpacing / ARCH.centerRadius),
    oppositeFrameHalfW: 1.08,
    oppositeFrameHalfH: 0.71,
    reflLamps,
  });
  glazingMat.uniforms.uOpacityScale.value = 2.4;
  const glazingMesh = new THREE.Mesh(new THREE.PlaneGeometry(width + 0.004, height + 0.004), glazingMat);
  glazingMesh.position.z = depth * 0.5 + 0.010;
  glazingMesh.renderOrder = 2;
  group.add(glazingMesh);

  // 保持兼容接口（labelMesh 已直接印入卡纸窗内，不再额外悬浮发光文字）
  const dummyLabelMat = { opacity: 1 };

  return {
    type: 'reserved',
    side,
    slot,
    theta,
    group,
    backplateMesh,
    labelMesh: backplateMesh,
    labelMat: dummyLabelMat,
    frameWidth,
    frameHeight,
    worldNormal: computeWallNormal(side, theta),
    worldCenter: group.position.clone(),
    redrawLabel() {
      drawReservedPassePartoutCanvas(matCanvas, slot.labelText);
      matTex.needsUpdate = true;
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
        gain: 2.35,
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
        // 物理能量守恒 4×4 区域辐射通量积分采样（彻底解决桌面端小角径射灯在 1/4 降采样时被跳过导致“零光晕锯齿亮盘”的根因！）
        vec3 sum = vec3(0.0);
        for (int iy = 0; iy < 4; iy++) {
          for (int ix = 0; ix < 4; ix++) {
            vec2 off = vec2(float(ix) - 1.5, float(iy) - 1.5) * uSrcTexel;
            sum += extractHdr(vUv + off);
          }
        }
        gl_FragColor = vec4(sum * (1.0 / 16.0), 1.0);
      }
    `,
  });
  const brightScene = new THREE.Scene();
  brightScene.add(new THREE.Mesh(fsGeo, brightMat));

  // 独立 1/4 分辨率 8 叶片光圈波动光学衍射通道（将每像素 168 次采样从全分辨率移至 1/4 分辨率，采样量降为 1/16，画面光学等价！）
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
            float rS = texture2D(tBloomTight, clamp(vUv + dir * (dist * 1.12), vec2(0.0), vec2(1.0))).r
                     + texture2D(tBloomTight, clamp(vUv - dir * (dist * 1.12), vec2(0.0), vec2(1.0))).r;
            float gS = texture2D(tBloomTight, clamp(vUv + dir * (dist * 1.00), vec2(0.0), vec2(1.0))).g
                     + texture2D(tBloomTight, clamp(vUv - dir * (dist * 1.00), vec2(0.0), vec2(1.0))).g;
            float bS = texture2D(tBloomTight, clamp(vUv + dir * (dist * 0.86), vec2(0.0), vec2(1.0))).b
                     + texture2D(tBloomTight, clamp(vUv - dir * (dist * 0.86), vec2(0.0), vec2(1.0))).b;
            diffractionSum += vec3(rS, gS, bS) * w;
          }
        }
        gl_FragColor = vec4(diffractionSum, 1.0);
      }
    `,
  });
  const diffScene = new THREE.Scene();
  diffScene.add(new THREE.Mesh(fsGeo, diffMat));

  const compositeMat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tScene: { value: null },
      tBloomTight: { value: null },
      tBloomWide: { value: null },
      tDiffraction: { value: null },
      uExposure: { value: 1.62 },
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
      uniform sampler2D tScene;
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
          hdr = mix(hdr,mix(along,crossMean,0.27),edgeMix);
        }
        float hdrPsfMix = smoothstep(1.35,4.5,hi) * 0.68;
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

        vec3 col = hdr + bloomTight * 0.30 + bloomWide * 0.13 + diffractionSum * (0.115 * (1.0 - uFocusMix * 0.85));

        // 物理 cos⁴ 镜头边角失光
        vec2 p = centered * 2.0;
        p.x *= aspect * 0.60;
        float r2 = dot(p, p);
        float vigStrength = mix(0.16, 0.08, uFocusMix);
        col *= pow(1.0 / (1.0 + r2 * vigStrength), 2.0);

        // 曝光与 AgX Punchy 建筑摄影冲印
        col *= uExposure;
        vec3 srgb = agxTonemap(col);
        srgb = pow(max(srgb, vec3(0.0)), vec3(1.13));
        float satLuma = dot(srgb, vec3(0.2126, 0.7152, 0.0722));
        srgb = clamp(mix(vec3(satLuma), srgb, 1.14), 0.0, 1.0);

        // 严格光子散粒噪声 + 真实黑电平微抬 + 深暗吊顶专属全画幅 ISO-1600 CMOS 拜耳读出噪点
        vec2 pix = floor(vUv * uResolution);
        vec2 coarsePix = floor(pix * 0.44);
        float lum = dot(srgb, vec3(0.299, 0.587, 0.114));
        float shadowWeight = pow(smoothstep(0.30, 0.003, lum), 1.45);
        float deepShadow = pow(smoothstep(0.14, 0.002, lum), 1.15);
        float fineN = (hash12(pix + vec2(17.1, 31.7)) + hash12(pix + vec2(91.3, 13.9)) - 1.0);
        float medN = (hash12(coarsePix + vec2(53.4, 29.1)) - 0.5) * 1.05;
        float lumaGrain = (fineN * 0.56 + medN * 0.44) * (0.0002 + 0.036 * shadowWeight + 0.018 * deepShadow);
        float cR = (hash12(coarsePix + vec2(11.3, 71.9)) - 0.5) * (0.020 * shadowWeight + 0.028 * deepShadow);
        float cB = (hash12(coarsePix + vec2(83.7, 19.3)) - 0.5) * (0.022 * shadowWeight + 0.030 * deepShadow);
        srgb = srgb + vec3(0.0055 * deepShadow) + vec3(lumaGrain + cR, lumaGrain - (cR + cB) * 0.38, lumaGrain + cB);

        gl_FragColor = vec4(clamp(srgb, 0.0, 1.0), 1.0);
      }
    `,
  });
  const compositeScene = new THREE.Scene();
  compositeScene.add(new THREE.Mesh(fsGeo, compositeMat));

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
  let reflRT = null;
  let reflBlurA = null;
  let reflBlurB = null;
  let outerGlassRT = null;
  let innerGlassRT = null;
  let fullSize = { rw: 1440, rh: 900 };
  let motionSize = { mw: 1440, mh: 900 };

  function resize(w, h, dpr) {
    const rw = Math.max(1, Math.round(w * dpr));
    const rh = Math.max(1, Math.round(h * dpr));
    fullSize = { rw, rh };

    // 运动态动态分辨率上限 ~1.35M 像素（1440×900 满原生，高 DPI 2K/4K 屏在滑动/转场时锁死 60fps，停稳 95ms 后自动无缝补满血 4× MSAA 帧！）
    const motionDpr = Math.min(dpr, Math.sqrt(1350000 / Math.max(1, w * h)));
    const mw = Math.max(1, Math.round(w * motionDpr));
    const mh = Math.max(1, Math.round(h * motionDpr));
    motionSize = { mw, mh };

    const bw = Math.max(64, Math.round(mw * 0.25));
    const bh = Math.max(64, Math.round(mh * 0.25));
    const ww = Math.max(32, Math.round(mw * 0.125));
    const wh = Math.max(32, Math.round(mh * 0.125));
    // 地面经柔和模糊与混凝土粗糙扰动，512×320 足够细腻且每帧填充开销仅占原版 1/3.7
    const flW = Math.min(512, Math.max(256, Math.round(w * 0.38)));
    const flH = Math.min(320, Math.max(192, Math.round(h * 0.38)));
    // 博物馆防眩镀膜玻璃仅 1%–13% 暗反射，448px 在斜角依然清晰且填充率降 5.2×
    const glW = Math.min(448, Math.max(256, Math.round(w * 0.34)));
    const glH = Math.min(448, Math.max(256, Math.round(h * 0.34)));

    [sceneRT, motionSceneRT, bloomTightA, bloomTightB, bloomWideA, bloomWideB, diffractionRT, reflRT, reflBlurA, reflBlurB, outerGlassRT, innerGlassRT].forEach((rt) => rt?.dispose());

    sceneRT = new THREE.WebGLRenderTarget(rw, rh, {
      ...rtOpts,
      depthBuffer: true,
      stencilBuffer: false,
      samples: isWebGL2 ? 4 : 0,
    });
    motionSceneRT =
      mw < rw || mh < rh
        ? new THREE.WebGLRenderTarget(mw, mh, {
            ...rtOpts,
            depthBuffer: true,
            stencilBuffer: false,
            samples: isWebGL2 ? 2 : 0,
          })
        : sceneRT;
    bloomTightA = new THREE.WebGLRenderTarget(bw, bh, { ...rtOpts, depthBuffer: false });
    bloomTightB = new THREE.WebGLRenderTarget(bw, bh, { ...rtOpts, depthBuffer: false });
    bloomWideA = new THREE.WebGLRenderTarget(ww, wh, { ...rtOpts, depthBuffer: false });
    bloomWideB = new THREE.WebGLRenderTarget(ww, wh, { ...rtOpts, depthBuffer: false });
    diffractionRT = new THREE.WebGLRenderTarget(bw, bh, { ...rtOpts, depthBuffer: false });
    reflRT = new THREE.WebGLRenderTarget(flW, flH, { ...rtOpts, depthBuffer: true });
    reflBlurA = new THREE.WebGLRenderTarget(flW, flH, { ...rtOpts, depthBuffer: false });
    reflBlurB = new THREE.WebGLRenderTarget(flW, flH, { ...rtOpts, depthBuffer: false });
    outerGlassRT = new THREE.WebGLRenderTarget(glW, glH, { ...rtOpts, depthBuffer: true });
    innerGlassRT = new THREE.WebGLRenderTarget(glW, glH, { ...rtOpts, depthBuffer: true });

    diffMat.uniforms.uAspect.value = rw / Math.max(rh, 1);
    brightMat.uniforms.uSrcTexel.value.set(1 / rw, 1 / rh);
    return {
      reflOutputTexture: reflBlurB.texture,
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

  function renderPlanarReflection(scene, reflCamera, floorMesh, clipPlane, fastMotion = false) {
    if (!reflRT) return;
    floorMesh.visible = false;
    renderer.clippingPlanes = [clipPlane];
    renderer.setRenderTarget(reflRT);
    renderer.clear();
    renderer.render(scene, reflCamera);
    renderer.clippingPlanes = [];
    floorMesh.visible = true;

    if (fastMotion) {
      blurPass(reflRT, reflBlurA, reflBlurB, 1.38);
    } else {
      blurPass(reflRT, reflBlurA, reflBlurB, 0.84);
      blurPass(reflBlurB, reflBlurA, reflBlurB, 1.32);
    }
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

    brightMat.uniforms.tInput.value = activeRT.texture;
    brightMat.uniforms.uSrcTexel.value.set(1 / srcW, 1 / srcH);
    renderer.setRenderTarget(bloomTightA);
    renderer.render(brightScene, fsCam);
    blurPass(bloomTightA, bloomTightB, bloomTightA, 1.15);

    diffMat.uniforms.tBloomTight.value = bloomTightA.texture;
    renderer.setRenderTarget(diffractionRT);
    renderer.render(diffScene, fsCam);

    blurPass(bloomTightA, bloomWideB, bloomWideA, 1.60);
    if (!fastMotion) {
      blurPass(bloomWideA, bloomWideB, bloomWideA, 2.40);
    }

    // Offsets must follow the actual source buffer when the camera is moving.
    compositeMat.uniforms.uResolution.value.set(srcW, srcH);
    compositeMat.uniforms.tScene.value = activeRT.texture;
    compositeMat.uniforms.tBloomTight.value = bloomTightA.texture;
    compositeMat.uniforms.tBloomWide.value = bloomWideA.texture;
    compositeMat.uniforms.tDiffraction.value = diffractionRT.texture;
    compositeMat.uniforms.uFocusMix.value = focusMix;
    renderer.setRenderTarget(null);
    renderer.render(compositeScene, fsCam);
  }

  return {
    resize,
    renderPlanarReflection,
    renderGlassMirror,
    renderMainWithPost,
    getReflTexture: () => reflBlurB?.texture || null,
    getOuterGlassTexture: () => outerGlassRT?.texture || null,
    getInnerGlassTexture: () => innerGlassRT?.texture || null,
  };
}

function showFallback() {
  document.documentElement.classList.add('is-fallback');
  const stage = document.getElementById('galleryStage');
  const fallback = document.getElementById('fallbackView');
  if (stage) stage.hidden = true;
  if (fallback) fallback.hidden = false;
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
    [-0.54, 3.76, 0.256, 0.205],
    [ 0.03, 3.29, 0.360, 0.255],
    [ 0.56, 4.12, 0.185, 0.150],
  ];
  for (const arc of [19.2, 28.8, 38.4]) {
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
       vec3 lit = vec3(0.36,0.20,0.086) + vec3(1.85,1.21,0.58) * lampCore;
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
  const still = canvasWrap.querySelector('.gallery-still');
  let revealed = false;
  function revealScene() {
    if (revealed) return;
    revealed = true;
    needsRender = true;
    still?.classList.add('ready');
    setTimeout(() => still?.remove(), 500);
  }
  // 发起传输后再同步构建环境贴图与反射目标。
  const maxAnisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 16);
  const textureLoader = new THREE.TextureLoader();
  let needsRender = true;
  let posterTexReady = false;

  const textures = loadGalleryTextures(textureLoader, maxAnisotropy, () => {
    if (revealed) needsRender = true;
    scheduleWarmUpIfReady();
  });
  scene.environment = createGalleryEnvironment(renderer);

  const camera = new THREE.PerspectiveCamera(52, 1, 0.12, 130);
  const reflCamera = new THREE.PerspectiveCamera(52, 1, 0.12, 130);
  const mirrorCamera = new THREE.PerspectiveCamera(52, 1, 0.12, 130);
  const floorClipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.015);
  const reflMatrixUniform = { value: new THREE.Matrix4() };
  const outerGlassMatrixUniform = { value: new THREE.Matrix4() };
  const innerGlassMatrixUniform = { value: new THREE.Matrix4() };

  const post = createPostPipeline(renderer);
  const initSize = {
    w: Math.max(1, Math.round(stageEl.getBoundingClientRect().width || window.innerWidth)),
    h: Math.max(1, Math.round(stageEl.getBoundingClientRect().height || window.innerHeight)),
  };
  const { reflOutputTexture, outerGlassTexture, innerGlassTexture } = post.resize(
    initSize.w,
    initSize.h,
    Math.min(window.devicePixelRatio || 1, 2)
  );

  // 展位角度规划（严格冻结基线）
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

  const innerArchSpecs = [
    { theta: slotStartRad + 0.56 * slotStep, width: 2.08, aspect: 1.55 },
  ];

  // 实体天花板轨道灯具排布（严格只点亮对应真实展品的博物馆射灯；未布展深廊仅保留哑光熄灭备用灯头，彻底消灭空墙孤光斑与远端亮灯黑墙矛盾！）
  const lampPositions = [
    { side: 'outer', theta: issueAngles[0] - 1.05 * slotStep, aimY: 2.10, lensGlow: 0.48, isLit: true },
    { side: 'outer', theta: issueAngles[0] - 0.022, aimY: 2.24, aimOffsetTheta: 0.006, lensGlow: 1.00, isLit: true },
    { side: 'outer', theta: issueAngles[0] + 0.022, aimY: 2.28, aimOffsetTheta: -0.006, lensGlow: 0.95, isLit: true },
    { side: 'outer', theta: reservedAngles[0] - 0.004, aimY: 2.22, aimOffsetTheta: 0.002, lensGlow: 0.72, isLit: true },
    { side: 'outer', theta: reservedAngles[0] + 1.85 * slotStep, aimY: 2.15, isLit: false },
    { side: 'outer', theta: reservedAngles[0] + 3.45 * slotStep, aimY: 2.15, isLit: false },
    { side: 'inner', theta: slotStartRad - 0.85 * slotStep, aimY: 2.12, lensGlow: 0.45, isLit: true },
    { side: 'inner', theta: slotStartRad + 0.56 * slotStep, aimY: 2.22, lensGlow: 0.72, isLit: true },
    { side: 'inner', theta: slotStartRad + 2.15 * slotStep, aimY: 2.14, isLit: false },
    { side: 'inner', theta: slotStartRad + 3.65 * slotStep, aimY: 2.14, isLit: false },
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
  // 严格只对画面内可见的 4 盏真实展品射灯补充细微解析 GGX 高光（彻底消除镜头外上方顶灯在空黑吊顶正下方制造“孤立错位白光斑”的物理矛盾！）
  const allLitFloorLamps = lampPositions
    .filter((cfg) => cfg.isLit !== false && cfg.theta >= issueAngles[0] - 0.04)
    .slice(0, 6)
    .map(mapLampSpec);
  const outerGlassReflLamps = lampPositions.filter((cfg) => cfg.side === 'inner' && cfg.isLit !== false).slice(0, 4).map(mapLampSpec);
  const innerGlassReflLamps = lampPositions.filter((cfg) => cfg.side === 'outer' && cfg.isLit !== false).slice(0, 4).map(mapLampSpec);

  // 为 3D 实体构件提供与烘焙色温一致的精简实时光照
  const hemiLight = new THREE.HemisphereLight(0x8e98a6, 0x262628, 0.58);
  scene.add(hemiLight);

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
  addAccentSpotForObject('outer', reservedAngles[0], 20, ARCH.frameCenterY + 0.16);
  addAccentSpotForObject('inner', innerArchSpecs[0].theta, 18, ARCH.frameCenterY + 0.16);

  const plaqueW0 = 1.12;
  const plaqueH0 = plaqueW0 * (240 / 1280);
  const plaqueWorldY0 = ARCH.frameCenterY - FRAME_H * 0.5 - 0.145 - plaqueH0 * 0.5;
  // 严格按 7.6cm 口径真实 ERCO 博物馆射灯几何投影收紧半影（与重烘焙 4K 离线光贴图严格同口径！）
  const outerShadowCasters = [
    { theta: issueAngles[0], centerY: ARCH.frameCenterY, halfW: FRAME_W * 0.5, halfH: FRAME_H * 0.5, standoff: 0.042, dropY: 0.070, penumbra: 0.013, strength: 0.68 },
    { theta: issueAngles[0], centerY: plaqueWorldY0, halfW: plaqueW0 * 0.5, halfH: plaqueH0 * 0.5, standoff: 0.012, dropY: 0.018, penumbra: 0.008, strength: 0.50 },
    { theta: reservedAngles[0], centerY: ARCH.frameCenterY, halfW: (2.55 + 0.080) * 0.5, halfH: (2.55 * 9 / 16 + 0.080) * 0.5, standoff: 0.030, dropY: 0.046, penumbra: 0.011, strength: 0.64 },
  ];
  const innerShadowCasters = innerArchSpecs.map((s) => ({
    theta: s.theta,
    centerY: ARCH.frameCenterY,
    halfW: (s.width + 0.076) * 0.5,
    halfH: (s.width / s.aspect + 0.076) * 0.5,
    standoff: 0.030,
    dropY: 0.044,
    penumbra: 0.011,
    strength: 0.64,
  }));

  // 1. 外弧墙（右墙——大尺度无平铺 2.85m/tile 搭配双尺度锐阈值混合，彻底零周期重复且清晰锐利！）
  const outerWallMat = createWallPBRMaterial({
    side: 'outer',
    radius: ARCH.outerRadius,
    textures,
    shadowCasters: outerShadowCasters,
  });
  const outerWallMesh = new THREE.Mesh(
    buildCurvedWallGeometry(ARCH.outerRadius, ARCH.wallHeight, ARCH.thetaMin, thetaMax, ARCH.arcSegments, true, 2.85),
    outerWallMat
  );
  outerWallMesh.userData = { wallSide: 'outer' };
  scene.add(outerWallMesh);

  // 2. 内弧墙（左墙）
  const innerWallMat = createWallPBRMaterial({
    side: 'inner',
    radius: ARCH.innerRadius,
    textures,
    shadowCasters: innerShadowCasters,
  });
  const innerWallMesh = new THREE.Mesh(
    buildCurvedWallGeometry(ARCH.innerRadius, ARCH.wallHeight, ARCH.thetaMin, thetaMax, ARCH.arcSegments, false, 2.85),
    innerWallMat
  );
  innerWallMesh.userData = { wallSide: 'inner' };
  scene.add(innerWallMesh);

  // 3. 细磨浇筑混凝土地面（大尺度 2.25m/tile + 41° 双层无平铺混合 + 真实分块沉降折角反射！）
  const floorMat = createFloorPBRMaterial({
    textures,
    reflectionTexture: reflOutputTexture,
    reflectionMatrixUniform: reflMatrixUniform,
    litLamps: allLitFloorLamps,
  });
  const floorMesh = new THREE.Mesh(
    buildCurvedRingGeometry(ARCH.innerRadius - 0.15, ARCH.outerRadius + 0.15, 0, ARCH.thetaMin, thetaMax, ARCH.arcSegments, true, 2.25),
    floorMat
  );
  floorMesh.userData = { wallSide: 'floor' };
  scene.add(floorMesh);

  // 4. 嵌入式双灯槽声学吊顶 + HDR 光学轨道射灯 + 建筑机电细节 + 远端弯道下一展厅天光门洞（为深廊与画框玻璃提供真实建筑远景倒影！）
  addPendants(scene);
  const ceilingMat = createCeilingPBRMaterial(textures);
  const { updateLampGlare } = buildRecessedCeilingAndFixtures(
    scene,
    ARCH.thetaMin,
    thetaMax,
    ceilingMat,
    lampPositions
  );

  // 弯道深处（theta ≈ 61.5°）真实的下一展厅自然采光门洞结构（带室内暖灰墙面、深色地面与顶光渐变层次，绝非死白方块！）
  const portalCanvas = document.createElement('canvas');
  portalCanvas.width = 256;
  portalCanvas.height = 512;
  const pCtx = portalCanvas.getContext('2d');
  // 模拟相邻明亮美术馆展厅的真实上下墙地透视渐变（顶部柔和天光石膏墙 -> 中部浅灰展墙 -> 底部较深水磨石地面）
  const roomGrad = pCtx.createLinearGradient(0, 0, 0, 512);
  roomGrad.addColorStop(0.0, '#b8b0a4');
  roomGrad.addColorStop(0.18, '#cfc7ba');
  roomGrad.addColorStop(0.60, '#b5ada0');
  roomGrad.addColorStop(0.82, '#5a564f');
  roomGrad.addColorStop(1.0, '#363430');
  pCtx.fillStyle = roomGrad;
  pCtx.fillRect(0, 0, 256, 512);
  // 门洞左右墙厚度暗角渐变
  const sideGrad = pCtx.createLinearGradient(0, 0, 256, 0);
  sideGrad.addColorStop(0.0, 'rgba(18, 17, 16, 0.55)');
  sideGrad.addColorStop(0.14, 'rgba(18, 17, 16, 0.0)');
  sideGrad.addColorStop(0.86, 'rgba(18, 17, 16, 0.0)');
  sideGrad.addColorStop(1.0, 'rgba(18, 17, 16, 0.45)');
  pCtx.fillStyle = sideGrad;
  pCtx.fillRect(0, 0, 256, 512);
  // 远端展厅微弱踢脚线水平分隔线
  pCtx.fillStyle = 'rgba(32, 30, 28, 0.55)';
  pCtx.fillRect(0, 424, 256, 5);
  const portalTex = new THREE.CanvasTexture(portalCanvas);
  portalTex.colorSpace = THREE.SRGBColorSpace;

  const portalTheta = 61.5 * DEG;
  const portalGroup = new THREE.Group();
  const portalR = ARCH.centerRadius - 0.15;
  portalGroup.position.set(portalR * Math.cos(portalTheta), 2.25, -portalR * Math.sin(portalTheta));
  portalGroup.rotation.y = portalTheta;
  const portalGlowMat = new THREE.MeshBasicMaterial({
    map: portalTex,
    color: new THREE.Color(2.25, 2.18, 2.08),
    side: THREE.DoubleSide,
  });
  const portalFrameMat = new THREE.MeshStandardMaterial({
    color: 0x1a1b1f,
    roughness: 0.72,
    metalness: 0.25,
  });
  const portalLightPane = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 4.45), portalGlowMat);
  const portalJambL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.55, 0.24), portalFrameMat);
  portalJambL.position.set(-1.36, 0, 0);
  const portalJambR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.55, 0.24), portalFrameMat);
  portalJambR.position.set(1.36, 0, 0);
  const portalHeader = new THREE.Mesh(new THREE.BoxGeometry(2.88, 0.16, 0.24), portalFrameMat);
  portalHeader.position.set(0, 2.24, 0);
  portalGroup.add(portalLightPane, portalJambL, portalJambR, portalHeader);
  scene.add(portalGroup);

  // 5. 挂载已刊作品、博物馆卡纸预留展位与左墙真实策展前言版面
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

  RESERVED_SLOTS.forEach((slot, idx) => {
    const exhibit = buildReservedExhibit(
      slot,
      reservedAngles[idx],
      reservedSides[idx],
      maxAnisotropy,
      textures,
      reservedSides[idx] === 'outer' ? outerGlassReflLamps : innerGlassReflLamps
    );
    scene.add(exhibit.group);
    reservedExhibits.push(exhibit);
    wallRayTargets.push(exhibit.backplateMesh);
  });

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
      reservedExhibits.forEach((ex) => ex.redrawLabel());
      archBays.forEach((b) => b.redrawPanel?.());
      needsRender = true;
    });
  }

  // UI 引用
  const brandLink = document.getElementById('brandHome');
  const hudHintEl = document.getElementById('hudHint');
  const issueA11yBtn = document.getElementById('issueA11yBtn');

  const viewerEl = document.getElementById('artworkViewer');
  const viewerStage = document.getElementById('viewerScrollArea');
  const viewerTopbar = viewerEl?.querySelector('.viewer-topbar');
  const viewerDock = viewerEl?.querySelector('.viewer-dock');
  const viewerCloseBtn = document.getElementById('viewerClose');
  const viewerIndexEl = document.getElementById('viewerIndex');
  const viewerMetaEl = document.getElementById('viewerMeta');
  const viewerTitleEl = document.getElementById('viewerTitle');
  const viewerWorkEl = document.getElementById('viewerWork');
  const viewerLedeEl = document.getElementById('viewerLede');
  const viewerCtaEl = document.getElementById('viewerCta');
  const issueTransitionLayerEl = document.getElementById('issueTransitionLayer');
  const issueAppShellEl = document.getElementById('issueAppShell');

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
    const isPortrait = aspect < 0.85;
    const isShortLandscape = !isPortrait && vh <= 500;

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

    const maxSafeDist =
      exhibit.side === 'outer'
        ? Math.max(2.1, posterR - (ARCH.innerRadius + 0.44))
        : Math.max(2.1, ARCH.outerRadius - 0.44 - posterR);

    const reqDistW = (exhibit.frameWidth / ((availW / vw) * fillW)) / (2 * Math.tan(targetHFov * DEG * 0.5));
    const reqDistH = (exhibit.frameHeight / ((availH / vh) * fillH)) / (2 * Math.tan(targetVFov * DEG * 0.5));
    let viewDist = Math.max(reqDistW, reqDistH, 2.15);

    if (viewDist > maxSafeDist) {
      viewDist = maxSafeDist;
      const needTanV = Math.max(
        (exhibit.frameHeight / ((availH / vh) * fillH)) / (2 * viewDist),
        (exhibit.frameWidth / ((availW / vw) * fillW)) / (2 * viewDist * aspect)
      );
      targetVFov = clamp((2 * Math.atan(needTanV)) / DEG, 34, 82);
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
    if (outerWallMat.userData?.uniforms?.uPlaqueShadowFade) {
      outerWallMat.userData.uniforms.uPlaqueShadowFade.value = clamp(alpha, 0, 1);
    }
  }

  function applyGazeTransition(p) {
    if (!gaze.exhibit) return;
    const t = clamp(p, 0, 1);
    const posT = easeInOutCubic(t);
    const rotT = 0.34 * smoothstep(0, 1, t) + 0.66 * easeInOutCubic(t);
    const fovT = easeInOutCubic(t);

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
      if (stageEl.querySelector('.hud-brand:hover, .light-mode:hover, :focus-visible')) return;
      hudHintEl.classList.add('is-read');
      stageEl.classList.add('is-quiet');
    }, 5600);
  }
  function beginRoam() {
    hudHintEl.classList.add('is-read');
    wakeHud();
  }
  for (const event of ['pointermove', 'pointerdown', 'focusin', 'focusout']) {
    stageEl.addEventListener(event, wakeHud, { passive: true });
  }
  canHideHud.addEventListener('change', wakeHud);
  let showHint = initialT === 0 && !urlParams.has('issue');
  try { showHint &&= !sessionStorage.getItem('galleryHintSeen'); } catch {}
  if (showHint) {
    hudHintEl.hidden = false;
    try { sessionStorage.setItem('galleryHintSeen', '1'); } catch {}
    setTimeout(() => hudHintEl.classList.add('is-read'), 3600);
  }

  function setTravelTarget(value, immediate = false) {
    if (value !== targetT) beginRoam();
    targetT = clamp(value, 0, MAX_STOP);
    if (immediate) {
      cancelNavAnim();
      currentT = targetT;
    }
    needsRender = true;
  }

  function goToStop(stopIdx) {
    if (isViewerActive()) return;
    beginRoam();
    const clamped = clamp(stopIdx, 0, MAX_STOP);
    targetT = clamped;

    if (prefersReducedMotion || Math.abs(clamped - currentT) < 0.001) {
      cancelNavAnim();
      currentT = clamped;
      needsRender = true;
      return;
    }

    const dist = Math.abs(clamped - currentT);
    const durationMs = clamp(760 + dist * 460, 720, 1340);
    navAnim = {
      startT: currentT,
      endT: clamped,
      startTime: performance.now(),
      durationMs,
    };
    needsRender = true;
  }

  function stepToStop(direction) {
    revealScene();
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
      viewerCtaEl.textContent = issue.ctaLabel || '拆开这张画 →';
    }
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
    viewerCloseBtn?.focus({ preventScroll: true });
    persistGalleryState(true);
    needsRender = true;
  }

  function finishViewerClose() {
    if (gaze.exhibit) {
      if (gaze.exhibit.posterMat?.userData?.uniforms) {
        gaze.exhibit.posterMat.userData.uniforms.uViewFocus.value = 0;
      }
      if (gaze.exhibit.glazingMat?.uniforms) {
        gaze.exhibit.glazingMat.uniforms.uOpacityScale.value = 1;
      }
    }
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
    revealScene();
    const issue = ISSUES[issueIndex];
    const exhibit = issueExhibits[issueIndex];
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
    const endPose = computeExhibitViewPose(exhibit, w, h);
    gaze.endR = endPose.endR;
    gaze.endTheta = endPose.endTheta;
    gaze.endY = endPose.endY;
    gaze.endQuat.copy(endPose.endQuat);
    gaze.endVFov = endPose.endVFov;

    try {
      if (!gaze.pushedHistory) {
        window.history.pushState({ galleryViewer: true, issueIndex }, '');
        gaze.pushedHistory = true;
      }
    } catch (_) {}

    hudHintEl.classList.add('is-read');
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
      const endPose = computeExhibitViewPose(exhibit, vw, vh);
      gaze.endR = endPose.endR;
      gaze.endTheta = endPose.endTheta;
      gaze.endY = endPose.endY;
      gaze.endQuat.copy(endPose.endQuat);
      gaze.endVFov = endPose.endVFov;
      populateViewerContent(issueIndex);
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
    const endPose = computeExhibitViewPose(exhibit, w, h);
    gaze.exhibit = exhibit;
    gaze.endR = endPose.endR;
    gaze.endTheta = endPose.endTheta;
    gaze.endY = endPose.endY;
    gaze.endQuat.copy(endPose.endQuat);
    gaze.endVFov = endPose.endVFov;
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

  viewerCtaEl?.addEventListener('click', (e) => {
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

  viewerStage?.addEventListener('pointermove', (e) => {
    if (viewerState !== VIEWER_STATE.VIEWING) return;
    if (e.pointerType === 'mouse') {
      viewerStage.style.cursor = isPointerOverActiveArtwork(e.clientX, e.clientY) ? 'default' : 'zoom-out';
    }
  });

  viewerStage?.addEventListener('click', (e) => {
    if (e.target !== viewerStage) return;
    if (viewerState === VIEWER_STATE.VIEWING && isPointerOverActiveArtwork(e.clientX, e.clientY)) {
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
      const scale = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 240 : 1;
      const raw = (Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * scale;
      const clamped = clamp(raw, -220, 220);
      if (clamped === 0) return;
      if (navAnim) {
        cancelNavAnim();
        targetT = currentT;
      }
      revealScene();
      setTravelTarget(targetT + clamped * 0.0017, false);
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
      revealScene();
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

  issueA11yBtn?.addEventListener('click', () => openViewer(0, issueA11yBtn));

  window.addEventListener('keydown', (e) => {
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
      }
      return;
    }

    wakeHud();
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

    const { reflOutputTexture: newReflTex, outerGlassTexture: newOuterGlass, innerGlassTexture: newInnerGlass } = post.resize(w, h, dpr);
    if (floorMat.userData?.reflUniform) {
      floorMat.userData.reflUniform.value = newReflTex;
    }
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
      const endPose = computeExhibitViewPose(gaze.exhibit, w, h);
      gaze.endR = endPose.endR;
      gaze.endTheta = endPose.endTheta;
      gaze.endY = endPose.endY;
      gaze.endQuat.copy(endPose.endQuat);
      gaze.endVFov = endPose.endVFov;
      applyGazeTransition(gaze.progress);
    } else {
      updateCameraFromCurrentT();
    }

    needsRender = true;
  }

  const origFloorCompile = floorMat.onBeforeCompile;
  floorMat.onBeforeCompile = (shader) => {
    origFloorCompile(shader);
    floorMat.userData.reflUniform = shader.uniforms.uPlanarRefl;
    const latestTex = post.getReflTexture();
    if (latestTex) shader.uniforms.uPlanarRefl.value = latestTex;
  };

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

  let motionFrameCount = 0;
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

  function updateReflCamera() {
    camera.getWorldDirection(_tmpForward);
    _tmpLook.copy(camera.position).addScaledVector(_tmpForward, 10.0);

    // 反射镜像相机扩大 18% 视场角（避免前景底部倒影在边缘 clamp）
    reflCamera.fov = Math.min(118, camera.fov * 1.18);
    reflCamera.aspect = camera.aspect;
    reflCamera.near = camera.near;
    reflCamera.far = camera.far;
    reflCamera.position.set(camera.position.x, -camera.position.y, camera.position.z);
    reflCamera.up.set(0, 1, 0);
    reflCamera.lookAt(_tmpLook.x, -_tmpLook.y, _tmpLook.z);
    reflCamera.updateProjectionMatrix();
    reflCamera.updateMatrixWorld(true);

    reflMatrixUniform.value.multiplyMatrices(reflCamera.projectionMatrix, reflCamera.matrixWorldInverse);
  }

  function renderExhibitGlassMirror(exhibit, matrixUniform, which, skipFrustumCheck = false) {
    if (!exhibit?.glazingMesh || !exhibit.worldNormal) return;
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
  function scheduleWarmUpIfReady() {
    if (pipelineWarmedUp || warmUpScheduled) return;
    if (textures.tracker.ready && posterTexReady) {
      warmUpScheduled = true;
      requestAnimationFrame(() => warmUpPipeline());
    }
  }

  function warmUpPipeline() {
    if (pipelineWarmedUp) return;
    pipelineWarmedUp = true;
    requestAnimationFrame(revealScene);
    // Upload the final textures and render the reflection passes before fading the still.
    const allTex = [
      ...Object.values(textures.wall),
      ...Object.values(textures.floor),
      ...Object.values(textures.ceiling),
      ...Object.values(textures.frame),
      ...Object.values(textures.paper),
      ...Object.values(textures.baked),
    ];
    for (const t of allTex) {
      if (t && t.image) renderer.initTexture(t);
    }
    renderAll(true);
  }

  function renderAll(forceFullQuality = false) {
    const isMoving = !forceFullQuality && glassReflInitialized && isCurrentlyMoving();

    const focusMix = isViewerActive() ? smoothstep(0.35, 0.96, gaze.progress) : 0.0;

    _camProjView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _camFrustum.setFromProjectionMatrix(_camProjView);

    // 1. 地面与双画框玻璃平面反射：
    //    静止/停稳帧（forceFullQuality 或非运动帧）：全量双通精细刷新
    //    运动态（拖拽/滚轮/视角转向）：地面反射与外墙画框反射交错更新（每帧最多只加 1 次低分辨镜面通道，杜绝掉帧尖峰），停稳 95ms 后自动无缝补满血帧！
    const needFloorRefl = forceFullQuality || focusMix < 0.88;
    if (!isMoving) {
      if (needFloorRefl) {
        updateReflCamera();
        updateLampGlare(reflCamera.position);
        post.renderPlanarReflection(scene, reflCamera, floorMesh, floorClipPlane, false);
      }
      if (issueExhibits[0] && (forceFullQuality || focusMix < 0.82)) {
        renderExhibitGlassMirror(issueExhibits[0], outerGlassMatrixUniform, 'outer', forceFullQuality);
      }
      if (archBays[0] && (forceFullQuality || viewerState === VIEWER_STATE.ROAMING)) {
        renderExhibitGlassMirror(archBays[0], innerGlassMatrixUniform, 'inner', forceFullQuality);
      }
      glassReflInitialized = true;
    } else {
      // 交错调度：偶数帧刷地面，奇数帧仅在必要时刷外墙镜面，确保每帧帧时均匀丝滑
      if (needFloorRefl && motionFrameCount % 2 === 0) {
        updateReflCamera();
        updateLampGlare(reflCamera.position);
        post.renderPlanarReflection(scene, reflCamera, floorMesh, floorClipPlane, true);
      } else if (issueExhibits[0] && focusMix < 0.72 && motionFrameCount % 4 === 1) {
        renderExhibitGlassMirror(issueExhibits[0], outerGlassMatrixUniform, 'outer', false);
      }
      motionFrameCount += 1;
      scheduleHighQualitySettle();
    }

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
          // 提高滚轮追踪响应速度（tau ≈ 62ms），保留柔和减速尾段同时消除拖沓延迟感
          const smooth = 1 - Math.exp(-16.0 * dt);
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
      const fDt = Math.min(50, Math.max(0, now - gaze.lastFrameTime));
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

    issueExhibits.forEach((ex, idx) => {
      const isHovered = hoveredIssueId === ex.issue.id ? hoverBoost : 0;
      ex.frameMat.envMapIntensity = lerp(0.85, 1.15, isHovered);

      if (viewerState === VIEWER_STATE.ROAMING && idx === 0) {
        const pBounds = measureMeshScreenBounds(ex.plaqueMesh, camera, w, h);
        if (!pBounds.allInFront) {
          syncPlaqueVisibility(0);
        } else {
          const edgeFadeLeft = smoothstep(-0.03, 0.04, pBounds.leftMarginRatio);
          const edgeFadeRight = smoothstep(-0.03, 0.04, pBounds.rightMarginRatio);
          syncPlaqueVisibility(clamp(edgeFadeLeft * edgeFadeRight, 0, 1));
        }
      }
    });

    // While the matched still covers the room, only keep camera and hit targets current.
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
    hemiLight.intensity = lerp(0.58, 3.4, value);
    scene.fog.color.setRGB(0.0027 + value * 0.44, 0.003 + value * 0.47, 0.004 + value * 0.51);
    needsRender = true;
    if (t >= 1) lightTween = null;
  }
  const requestedLight = () => lightButton.getAttribute('aria-pressed') === 'true' ? 1 : 0;
  setLight(requestedLight(), false);
  lightButton.addEventListener('click', () => {
    setLight(requestedLight(), !prefersReducedMotion);
  });

  function tick(now) {
    requestAnimationFrame(tick);
    if (issueViewState === 'OPEN') return;
    if (lightTween) updateLight(now);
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
      reservedBounds: reserved0 ? measureMeshScreenBounds(reserved0.backplateMesh, camera, w, h) : null,
      reservedLabelOpacity: 1,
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
  // Submit room shaders while textures are in flight. An early interaction still renders immediately.
  scene.updateMatrixWorld(true);
  renderer.compileAsync(scene, camera);
  scheduleWarmUpIfReady();

  canvasWrap.onclick = null;
  if (canvasWrap.pendingTap && initialT === 0 && !urlParams.has('issue')) {
    const hit = hitTestInteractive(...canvasWrap.pendingTap);
    const index = ISSUES.findIndex(issue => issue.id === hit);
    if (index >= 0) openViewer(index);
  }
  delete canvasWrap.pendingTap;
  if (initialT !== 0 || urlParams.get('issue') === '01') revealScene();
  // 首图请求失败也不能永久遮挡展廊。
  if (!revealed) setTimeout(revealScene, 12000);
  if (urlParams.get('issue') === '01') {
    openIssueDetail(0, { skipAnimation: true });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initGallery);
} else {
  initGallery();
}
