import * as THREE from './vendor/three.module.min.js';
import { ISSUES, RESERVED_SLOTS } from './gallery-data.js';

/**
 * 「审美每日积累」v5 3D 缓弯暗厅展廊主模块
 * - 缓弯建筑几何：中心半径 40，内外墙 37.8 / 42.2，宽 4.4，按行走弧长布展与布光
 * - 走廊路径相机：两端共享同一缓弯空间，分别设定适合屏幕比例的机位与视野
 * - 连续自由漫游：取消松手与滚轮吸附，拖动直跟；按起手墙面决定横向跟手方向
 */

const DEG = Math.PI / 180;

// 空间尺度（缓弯向左延伸的暗色美术馆走廊）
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
  reservedSpacing: 5.0,   // 预留展位采用同等步行间距，避免大段空墙
  frameCenterY: 2.18,
  // 在 Codex 占屏目标基础上略缩小展位尺寸（原 4.10 × 2.306 → 3.40 × 1.9125，严格 16:9）
  posterWidth: 3.40,
  posterHeight: 3.40 * (9 / 16),
  frameBorder: 0.052,
  frameDepth: 0.095,
  wallClearance: 0.055,
};

const FRAME_W = ARCH.posterWidth + ARCH.frameBorder * 2;
const FRAME_H = ARCH.posterHeight + ARCH.frameBorder * 2;

const MAX_OUTER_LIGHTS = 14;
const MAX_INNER_LIGHTS = 14;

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

/** 计算画框在凹面外墙或凸面内墙上的无穿墙安装半径 */
function computeFrameMountRadius(side, frameWidth, frameDepth) {
  if (side === 'inner') {
    // 凸面内墙：画框中心离内墙最近，两侧自然略向外展开，零穿墙
    return ARCH.innerRadius + ARCH.wallClearance + frameDepth * 0.5;
  }
  // 凹面外墙：按弦高补偿，保证四角与外弧墙保持 wallClearance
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
 * 外弧墙（右墙）洗墙光着色器：序列锥形射灯 + 哑光炭灰墙面 + 按真实行走距离衰减
 */
function createOuterWallMaterial(lightAngles, lightBaseIntensities) {
  const angles = new Float32Array(MAX_OUTER_LIGHTS);
  const intensities = new Float32Array(MAX_OUTER_LIGHTS);
  const count = Math.min(lightAngles.length, MAX_OUTER_LIGHTS);
  for (let i = 0; i < count; i++) {
    angles[i] = lightAngles[i];
    intensities[i] = lightBaseIntensities[i];
  }

  return new THREE.ShaderMaterial({
    side: THREE.FrontSide,
    uniforms: {
      uRadius: { value: ARCH.outerRadius },
      uCenterRadius: { value: ARCH.centerRadius },
      uWallHeight: { value: ARCH.wallHeight },
      uLightCount: { value: count },
      uLightAngles: { value: angles },
      uLightIntensities: { value: intensities },
      uHoverBoost: { value: 0.0 },
      uHoverLightIndex: { value: 1 },
      uCamTheta: { value: 0.1 },
    },
    vertexShader: /* glsl */ `
      varying float vTheta;
      varying float vHeight;
      varying vec3 vWorldPos;
      void main() {
        vTheta = uv.x;
        vHeight = uv.y;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uRadius;
      uniform float uCenterRadius;
      uniform float uWallHeight;
      uniform int uLightCount;
      uniform float uLightAngles[${MAX_OUTER_LIGHTS}];
      uniform float uLightIntensities[${MAX_OUTER_LIGHTS}];
      uniform float uHoverBoost;
      uniform int uHoverLightIndex;
      uniform float uCamTheta;

      varying float vTheta;
      varying float vHeight;
      varying vec3 vWorldPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        float y = vHeight;
        float H = uWallHeight;

        vec3 abyss = vec3(0.035, 0.031, 0.027);     // #090807 暗顶与深远
        vec3 wallBase = vec3(0.098, 0.090, 0.078);  // #191714 哑光炭灰底色
        vec3 litPlaster = vec3(0.255, 0.228, 0.196);// #332E28 暖色洗墙过渡
        vec3 warmBeam = vec3(1.000, 0.910, 0.784);  // #FFE8C8 柔和暖白射灯

        vec2 pc = vec2(vTheta * uRadius * 2.6, y * 2.6);
        float grain = (noise(pc) - 0.5) * 0.012 + (noise(pc * 3.9) - 0.5) * 0.005;

        float ceilingFade = smoothstep(H, H - 0.78, y);
        float baseboardAO = mix(0.60, 1.0, smoothstep(0.0, 0.20, y));
        float skirtHighlight = smoothstep(0.015, 0.04, y) * (1.0 - smoothstep(0.06, 0.12, y)) * 0.020;

        vec3 col = mix(abyss, wallBase, ceilingFade * 0.96);
        col += vec3(grain * ceilingFade);

        float washAccum = 0.0;
        float coneApexAccum = 0.0;

        for (int i = 0; i < ${MAX_OUTER_LIGHTS}; i++) {
          if (i >= uLightCount) break;
          float arcDist = (vTheta - uLightAngles[i]) * uRadius;
          float intensity = uLightIntensities[i];
          if (i == uHoverLightIndex) {
            intensity *= (1.0 + uHoverBoost * 0.15);
          }

          float drop = max(0.0, H - y);
          float halfW = 0.34 + 0.56 * drop;
          float horiz = exp(-pow(arcDist / halfW, 2.0) * 1.65);

          float topSoft = smoothstep(H + 0.02, H - 0.48, y);
          float vertDecay = exp(-drop * 0.20);
          float wash = horiz * topSoft * vertDecay;

          float apexW = 0.22 + 0.34 * drop;
          float apex = exp(-pow(arcDist / apexW, 2.0) * 1.90)
                     * smoothstep(H, H - 0.36, y)
                     * smoothstep(1.5, 3.8, y);

          washAccum += wash * intensity;
          coneApexAccum += apex * intensity;
        }

        col += (litPlaster - wallBase) * min(washAccum, 1.65) * 1.48;
        col += warmBeam * min(coneApexAccum, 1.45) * 0.195;

        col *= baseboardAO;
        col += vec3(skirtHighlight, skirtHighlight * 0.92, skirtHighlight * 0.80) * (0.45 + min(washAccum, 1.0));

        // 改为基于实际场景行走距离衰减（适配 R=40）
        float aheadDist = (vTheta - uCamTheta) * uCenterRadius;
        float farDim = 1.0 - smoothstep(18.0, 38.0, aheadDist);
        float rearDim = 1.0 - smoothstep(8.0, 18.0, -aheadDist);
        col = mix(abyss, col, clamp(farDim * rearDim, 0.06, 1.0));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * 内弧墙（左墙）着色器：哑光深炭灰曲墙 + 连续暖色锥形洗墙光，与右墙共同围合纵深通道
 */
function createInnerWallMaterial(lightAngles, lightIntensities) {
  const angles = new Float32Array(MAX_INNER_LIGHTS);
  const intensities = new Float32Array(MAX_INNER_LIGHTS);
  const count = Math.min(lightAngles.length, MAX_INNER_LIGHTS);
  for (let i = 0; i < count; i++) {
    angles[i] = lightAngles[i];
    intensities[i] = lightIntensities[i];
  }

  return new THREE.ShaderMaterial({
    side: THREE.FrontSide,
    uniforms: {
      uRadius: { value: ARCH.innerRadius },
      uCenterRadius: { value: ARCH.centerRadius },
      uWallHeight: { value: ARCH.wallHeight },
      uLightCount: { value: count },
      uLightAngles: { value: angles },
      uLightIntensities: { value: intensities },
      uCamTheta: { value: 0.1 },
    },
    vertexShader: /* glsl */ `
      varying float vTheta;
      varying float vHeight;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vTheta = uv.x;
        vHeight = uv.y;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uRadius;
      uniform float uCenterRadius;
      uniform float uWallHeight;
      uniform int uLightCount;
      uniform float uLightAngles[${MAX_INNER_LIGHTS}];
      uniform float uLightIntensities[${MAX_INNER_LIGHTS}];
      uniform float uCamTheta;

      varying float vTheta;
      varying float vHeight;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        float y = vHeight;
        float H = uWallHeight;

        vec3 abyss = vec3(0.035, 0.031, 0.027);
        vec3 wallBase = vec3(0.104, 0.095, 0.082);
        vec3 warmWash = vec3(0.255, 0.226, 0.194);
        vec3 warmBeam = vec3(1.000, 0.910, 0.784);

        vec2 p = vec2(vTheta * uRadius * 2.5, y * 2.5);
        float grain = (noise(p) - 0.5) * 0.011;

        float ceilingFade = smoothstep(H, H - 0.82, y);
        float baseboardAO = mix(0.58, 1.0, smoothstep(0.0, 0.22, y));
        float skirtHighlight = smoothstep(0.015, 0.04, y) * (1.0 - smoothstep(0.06, 0.12, y)) * 0.022;

        vec3 col = mix(abyss, wallBase, ceilingFade * 0.96) + grain * ceilingFade;

        float washSum = 0.0;
        float coneApex = 0.0;
        for (int i = 0; i < ${MAX_INNER_LIGHTS}; i++) {
          if (i >= uLightCount) break;
          float arcDist = (vTheta - uLightAngles[i]) * uRadius;
          float drop = max(0.0, H - y);
          float halfW = 0.36 + 0.54 * drop;
          float horiz = exp(-pow(arcDist / halfW, 2.0) * 1.55);
          float vert = smoothstep(H + 0.02, H - 0.50, y) * exp(-drop * 0.21);
          washSum += horiz * vert * uLightIntensities[i];

          float apexW = 0.24 + 0.34 * drop;
          float apex = exp(-pow(arcDist / apexW, 2.0) * 1.85)
                     * smoothstep(H, H - 0.36, y)
                     * smoothstep(1.5, 3.8, y);
          coneApex += apex * uLightIntensities[i];
        }

        // 内弧转弯剪影保留立体明暗层次
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndv = clamp(abs(dot(normalize(vNormalW), V)), 0.0, 1.0);
        float curveShade = mix(0.68, 1.0, smoothstep(0.04, 0.36, ndv));
        col += (warmWash - wallBase) * min(washSum, 1.45) * 1.60;
        col += warmBeam * min(coneApex, 1.25) * 0.165;
        col *= curveShade;

        col *= baseboardAO;
        col += vec3(skirtHighlight, skirtHighlight * 0.92, skirtHighlight * 0.80) * (0.45 + min(washSum, 1.0));

        float aheadDist = (vTheta - uCamTheta) * uCenterRadius;
        float farDim = 1.0 - smoothstep(15.0, 34.0, aheadDist);
        float rearDim = 1.0 - smoothstep(8.0, 18.0, -aheadDist);
        col = mix(abyss, col, clamp(farDim * rearDim, 0.08, 1.0));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * 地面着色器：深暗磨石地面，同时承接左右两墙射灯的柔和光斑与双侧墙脚透视线
 */
function createFloorMaterial(outerLightAngles, outerLightIntensities, innerLightAngles, innerLightIntensities) {
  const oAngles = new Float32Array(MAX_OUTER_LIGHTS);
  const oIntensities = new Float32Array(MAX_OUTER_LIGHTS);
  const oCount = Math.min(outerLightAngles.length, MAX_OUTER_LIGHTS);
  for (let i = 0; i < oCount; i++) {
    oAngles[i] = outerLightAngles[i];
    oIntensities[i] = outerLightIntensities[i];
  }

  const iAngles = new Float32Array(MAX_INNER_LIGHTS);
  const iIntensities = new Float32Array(MAX_INNER_LIGHTS);
  const iCount = Math.min(innerLightAngles.length, MAX_INNER_LIGHTS);
  for (let i = 0; i < iCount; i++) {
    iAngles[i] = innerLightAngles[i];
    iIntensities[i] = innerLightIntensities[i];
  }

  return new THREE.ShaderMaterial({
    side: THREE.FrontSide,
    uniforms: {
      uInnerRadius: { value: ARCH.innerRadius },
      uOuterRadius: { value: ARCH.outerRadius },
      uCenterRadius: { value: ARCH.centerRadius },
      uOuterLightCount: { value: oCount },
      uOuterLightAngles: { value: oAngles },
      uOuterLightIntensities: { value: oIntensities },
      uInnerLightCount: { value: iCount },
      uInnerLightAngles: { value: iAngles },
      uInnerLightIntensities: { value: iIntensities },
      uHoverBoost: { value: 0.0 },
      uHoverLightIndex: { value: 1 },
      uCamTheta: { value: 0.1 },
    },
    vertexShader: /* glsl */ `
      varying float vTheta;
      varying float vRadius;
      varying vec3 vWorldPos;
      void main() {
        vTheta = uv.x;
        vRadius = uv.y;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uInnerRadius;
      uniform float uOuterRadius;
      uniform float uCenterRadius;
      uniform int uOuterLightCount;
      uniform float uOuterLightAngles[${MAX_OUTER_LIGHTS}];
      uniform float uOuterLightIntensities[${MAX_OUTER_LIGHTS}];
      uniform int uInnerLightCount;
      uniform float uInnerLightAngles[${MAX_INNER_LIGHTS}];
      uniform float uInnerLightIntensities[${MAX_INNER_LIGHTS}];
      uniform float uHoverBoost;
      uniform int uHoverLightIndex;
      uniform float uCamTheta;

      varying float vTheta;
      varying float vRadius;
      varying vec3 vWorldPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec3 abyss = vec3(0.035, 0.031, 0.027);
        vec3 floorBase = vec3(0.056, 0.052, 0.044);
        vec3 warmGlow = vec3(0.96, 0.86, 0.72);

        // 使用真实中心半径缩放地面颗粒纹理，避免放大半径后纹理拉长
        vec2 fp = vec2(vTheta * uCenterRadius * 2.4, vRadius * 2.4);
        float grain = (noise(fp) - 0.5) * 0.008;

        float distOuter = max(0.0, uOuterRadius - vRadius);
        float distInner = max(0.0, vRadius - uInnerRadius);
        float outerContactAO = mix(0.46, 1.0, smoothstep(0.0, 0.30, distOuter));
        float innerContactAO = mix(0.48, 1.0, smoothstep(0.0, 0.32, distInner));

        vec3 V = normalize(cameraPosition - vWorldPos);
        float grazing = pow(1.0 - clamp(V.y, 0.0, 1.0), 2.4);
        float radialMid = smoothstep(0.0, 1.15, distInner) * smoothstep(0.0, 0.95, distOuter);

        vec3 col = floorBase + vec3(grain);
        col += vec3(0.044, 0.038, 0.032) * grazing * radialMid;

        float outerPoolSum = 0.0;
        float mainPool = 0.0;
        for (int i = 0; i < ${MAX_OUTER_LIGHTS}; i++) {
          if (i >= uOuterLightCount) break;
          float arcDist = (vTheta - uOuterLightAngles[i]) * vRadius;
          float intensity = uOuterLightIntensities[i];
          if (i == uHoverLightIndex) {
            intensity *= (1.0 + uHoverBoost * 0.14);
          }
          float spreadArc = 1.45 + distOuter * 0.56;
          float along = exp(-pow(arcDist / spreadArc, 2.0) * 1.15);
          float across = exp(-distOuter * 0.44);
          float pool = along * across * intensity;
          outerPoolSum += pool;
          if (i == uHoverLightIndex) {
            mainPool = pool;
          }
        }

        float innerPoolSum = 0.0;
        for (int i = 0; i < ${MAX_INNER_LIGHTS}; i++) {
          if (i >= uInnerLightCount) break;
          float arcDist = (vTheta - uInnerLightAngles[i]) * vRadius;
          float intensity = uInnerLightIntensities[i];
          float spreadArc = 1.35 + distInner * 0.54;
          float along = exp(-pow(arcDist / spreadArc, 2.0) * 1.20);
          float across = exp(-distInner * 0.46);
          innerPoolSum += along * across * intensity;
        }

        float poolTotal = outerPoolSum + innerPoolSum * 0.85;
        col += warmGlow * min(poolTotal, 1.45) * (0.072 + 0.064 * grazing);
        col += vec3(0.052, 0.036, 0.024) * mainPool * 0.44;

        // 双侧弧形墙脚微亮引导线，强化左右通道透视
        float outerArcLine = exp(-pow((distOuter - 0.09) / 0.065, 2.0)) * 0.030;
        float innerArcLine = exp(-pow((distInner - 0.09) / 0.065, 2.0)) * 0.028;
        col += warmGlow * (
          outerArcLine * (0.42 + outerPoolSum * 0.85) +
          innerArcLine * (0.45 + innerPoolSum * 0.95)
        );

        col *= outerContactAO * innerContactAO;

        float aheadDist = (vTheta - uCamTheta) * uCenterRadius;
        float farDim = 1.0 - smoothstep(16.0, 36.0, aheadDist);
        float rearDim = 1.0 - smoothstep(8.0, 18.0, -aheadDist);
        col = mix(abyss, col, clamp(farDim * rearDim, 0.06, 1.0));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function buildCurvedWallGeometry(radius, height, thetaMin, thetaMax, segments, faceInward) {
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

    const bIdx = i * 2;
    positions[bIdx * 3] = x;
    positions[bIdx * 3 + 1] = 0;
    positions[bIdx * 3 + 2] = z;
    uvs[bIdx * 2] = theta;
    uvs[bIdx * 2 + 1] = 0;

    const tIdx = bIdx + 1;
    positions[tIdx * 3] = x;
    positions[tIdx * 3 + 1] = height;
    positions[tIdx * 3 + 2] = z;
    uvs[tIdx * 2] = theta;
    uvs[tIdx * 2 + 1] = height;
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

function buildCurvedRingGeometry(rInner, rOuter, y, thetaMin, thetaMax, segments, faceUp) {
  const geom = new THREE.BufferGeometry();
  const cols = segments + 1;
  const positions = new Float32Array(cols * 2 * 3);
  const uvs = new Float32Array(cols * 2 * 2);
  const indices = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const theta = lerp(thetaMin, thetaMax, t);
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    const iIdx = i * 2;
    positions[iIdx * 3] = rInner * cosT;
    positions[iIdx * 3 + 1] = y;
    positions[iIdx * 3 + 2] = -rInner * sinT;
    uvs[iIdx * 2] = theta;
    uvs[iIdx * 2 + 1] = rInner;

    const oIdx = iIdx + 1;
    positions[oIdx * 3] = rOuter * cosT;
    positions[oIdx * 3 + 1] = y;
    positions[oIdx * 3 + 2] = -rOuter * sinT;
    uvs[oIdx * 2] = theta;
    uvs[oIdx * 2 + 1] = rOuter;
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
 * 绘制画框下方两行高清展签（统一现代无衬线体，斜视与远景下笔画清晰不细碎）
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
  let titleSize = isCompactPortrait ? 92 : 76;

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
  ctx.fillStyle = '#ABA295';
  ctx.fillText(metaLine, W * 0.5, topY + metaAsc);

  ctx.font = `600 ${titleSize}px ${sansStack}`;
  ctx.fillStyle = '#FBF5EA';
  ctx.fillText(titleLine, W * 0.5, topY + metaH + gap + titleAsc);
}

/** 绘制哑光背板中央的空位状态文字（无衬线体） */
function drawReservedLabelCanvas(canvas, labelText) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = '500 72px "Noto Sans SC", "Noto Sans CJK SC", "PingFang SC", system-ui, sans-serif';
  ctx.fillStyle = '#B5ACA0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(labelText, canvas.width * 0.5, canvas.height * 0.5);
}

/**
 * 构建已刊画框组件（支持 outer 外墙 / inner 内墙双侧布展，16:9 原图零裁切 + 无衬线展签）
 */
function buildIssueExhibit(issue, theta, side, maxAnisotropy, textureLoader, onTextureReady) {
  const mountR = computeFrameMountRadius(side, FRAME_W, ARCH.frameDepth);
  const group = new THREE.Group();
  group.position.set(
    mountR * Math.cos(theta),
    ARCH.frameCenterY,
    -mountR * Math.sin(theta)
  );
  group.rotation.y = computeWallRotationY(side, theta);

  // 1. 曲墙背托
  const mountMat = new THREE.MeshBasicMaterial({ color: 0x0b0a09 });
  const mountW = side === 'inner' ? FRAME_W * 0.60 : FRAME_W - 0.36;
  const mountD = side === 'inner' ? 0.08 : 0.14;
  const mountMesh = new THREE.Mesh(
    new THREE.BoxGeometry(mountW, FRAME_H - 0.22, mountD),
    mountMat
  );
  mountMesh.position.z = -(ARCH.frameDepth * 0.5 + mountD * 0.5 - 0.01);
  group.add(mountMesh);

  // 2. 实体暗色细边框箱体
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1e1b18,
    roughness: 0.72,
    metalness: 0.18,
    emissive: new THREE.Color(0x0d0b09),
    emissiveIntensity: 0.55,
  });
  const chassisMesh = new THREE.Mesh(
    new THREE.BoxGeometry(FRAME_W, FRAME_H, ARCH.frameDepth),
    frameMat
  );
  group.add(chassisMesh);

  // 3. 四条外框线条（严格包在 16:9 原图之外，不压海报）
  const lipMat = new THREE.MeshStandardMaterial({
    color: 0x2c2722,
    roughness: 0.55,
    metalness: 0.24,
    emissive: new THREE.Color(0x16120e),
    emissiveIntensity: 0.5,
  });
  const border = ARCH.frameBorder;
  const lipDepth = 0.018;
  const lipZ = ARCH.frameDepth * 0.5 + lipDepth * 0.5;

  const topRail = new THREE.Mesh(new THREE.BoxGeometry(FRAME_W, border, lipDepth), lipMat);
  topRail.position.set(0, (ARCH.posterHeight + border) * 0.5, lipZ);
  group.add(topRail);

  const botRail = new THREE.Mesh(new THREE.BoxGeometry(FRAME_W, border, lipDepth), lipMat);
  botRail.position.set(0, -(ARCH.posterHeight + border) * 0.5, lipZ);
  group.add(botRail);

  const leftRail = new THREE.Mesh(new THREE.BoxGeometry(border, ARCH.posterHeight, lipDepth), lipMat);
  leftRail.position.set(-(ARCH.posterWidth + border) * 0.5, 0, lipZ);
  group.add(leftRail);

  const rightRail = new THREE.Mesh(new THREE.BoxGeometry(border, ARCH.posterHeight, lipDepth), lipMat);
  rightRail.position.set((ARCH.posterWidth + border) * 0.5, 0, lipZ);
  group.add(rightRail);

  // 4. 完整原图 16:9 海报面
  const posterTex = textureLoader.load(issue.posterFull, () => {
    if (onTextureReady) onTextureReady();
  });
  posterTex.colorSpace = THREE.SRGBColorSpace;
  posterTex.anisotropy = maxAnisotropy;
  posterTex.minFilter = THREE.LinearMipmapLinearFilter;
  posterTex.magFilter = THREE.LinearFilter;

  const posterMat = new THREE.MeshBasicMaterial({
    map: posterTex,
    color: new THREE.Color(0xf5f5f5),
    toneMapped: false,
  });
  const posterMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(ARCH.posterWidth, ARCH.posterHeight),
    posterMat
  );
  posterMesh.position.z = ARCH.frameDepth * 0.5 + 0.004;
  posterMesh.userData = { issueId: issue.id, interactive: true, wallSide: side };
  group.add(posterMesh);

  // 5. 画框下方两行高清无衬线展签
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
  const plaqueMat = new THREE.MeshBasicMaterial({
    map: plaqueTex,
    transparent: true,
    opacity: 1.0,
    depthWrite: false,
    depthTest: true,
    toneMapped: false,
  });
  const plaqueMesh = new THREE.Mesh(new THREE.PlaneGeometry(plaqueW, plaqueH), plaqueMat);
  plaqueMesh.position.set(0, -FRAME_H * 0.5 - 0.10 - plaqueH * 0.5, ARCH.frameDepth * 0.5 + 0.006);
  plaqueMesh.userData = { issueId: issue.id, interactive: true, wallSide: side };
  group.add(plaqueMesh);

  // 6. 统一交互热区
  const hitW = FRAME_W + 0.16;
  const hitH = FRAME_H + 0.12 + plaqueH;
  const hitMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(hitW, hitH),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.set(0, -(0.12 + plaqueH) * 0.5, ARCH.frameDepth * 0.5 + 0.02);
  hitMesh.userData = { issueId: issue.id, interactive: true, wallSide: side };
  group.add(hitMesh);

  return {
    type: 'issue',
    side,
    issue,
    theta,
    group,
    posterMesh,
    plaqueMesh,
    plaqueCanvas,
    plaqueTex,
    plaqueMat,
    posterMat,
    lipMat,
    frameMat,
    hitMesh,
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
 * 构建预留空位（略缩尺寸，无期号、无日期、无链接）
 */
function buildReservedExhibit(slot, theta, side, maxAnisotropy) {
  const width = 2.55;
  const height = 2.55 * (9 / 16); // 1.434
  const border = 0.036;
  const depth = 0.065;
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

  const mountD = side === 'inner' ? 0.07 : 0.12;
  const mountMesh = new THREE.Mesh(
    new THREE.BoxGeometry(frameWidth * 0.65, frameHeight - 0.18, mountD),
    new THREE.MeshBasicMaterial({ color: 0x0a0908 })
  );
  mountMesh.position.z = -(depth * 0.5 + mountD * 0.5 - 0.01);
  group.add(mountMesh);

  const frameBox = new THREE.Mesh(
    new THREE.BoxGeometry(frameWidth, frameHeight, depth),
    new THREE.MeshBasicMaterial({ color: 0x24201b })
  );
  frameBox.userData = { wallSide: side };
  group.add(frameBox);

  const backplateMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ color: 0x151311, toneMapped: false })
  );
  backplateMesh.position.z = depth * 0.5 + 0.004;
  backplateMesh.userData = { wallSide: side };
  group.add(backplateMesh);

  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = 512;
  labelCanvas.height = 144;
  drawReservedLabelCanvas(labelCanvas, slot.labelText);
  const labelTex = new THREE.CanvasTexture(labelCanvas);
  labelTex.colorSpace = THREE.SRGBColorSpace;
  labelTex.anisotropy = maxAnisotropy;

  const labelMat = new THREE.MeshBasicMaterial({
    map: labelTex,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const labelWidth = 1.38;
  const labelMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(labelWidth, (labelWidth * labelCanvas.height) / labelCanvas.width),
    labelMat
  );
  labelMesh.position.z = depth * 0.5 + 0.008;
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
    worldNormal: computeWallNormal(side, theta),
    worldCenter: group.position.clone(),
    redrawLabel() {
      drawReservedLabelCanvas(labelCanvas, slot.labelText);
      labelTex.needsUpdate = true;
    },
  };
}

/**
 * 构建贴合弧墙的低亮度建筑展框（沿壁面弧度贴合绘制，零转角穿出；无文字、无虚构期号）
 */
function buildArchitecturalBay(theta, side, opacityScale = 1.0) {
  const width = 2.18;
  const height = 2.18 * (9 / 16); // 1.226
  const border = 0.042;
  const frameWidth = width + 2 * border;
  const frameHeight = height + 2 * border;

  const baseR = side === 'inner' ? ARCH.innerRadius + 0.012 : ARCH.outerRadius - 0.012;
  const panelR = side === 'inner' ? ARCH.innerRadius + 0.020 : ARCH.outerRadius - 0.020;
  const faceInward = side !== 'inner';

  const halfFrameAng = (frameWidth * 0.5) / baseR;
  const halfPanelAng = (width * 0.5) / panelR;

  const group = new THREE.Group();

  const rimColor = new THREE.Color(0x2d2721).multiplyScalar(0.68 + 0.32 * opacityScale);
  const panelColor = new THREE.Color(0x141210).multiplyScalar(0.75 + 0.25 * opacityScale);

  const frameGeom = buildCurvedWallGeometry(
    baseR,
    frameHeight,
    theta - halfFrameAng,
    theta + halfFrameAng,
    12,
    faceInward
  );
  const frameMesh = new THREE.Mesh(
    frameGeom,
    new THREE.MeshBasicMaterial({ color: rimColor })
  );
  frameMesh.position.y = ARCH.frameCenterY - frameHeight * 0.5;
  frameMesh.userData = { wallSide: side };
  group.add(frameMesh);

  const panelGeom = buildCurvedWallGeometry(
    panelR,
    height,
    theta - halfPanelAng,
    theta + halfPanelAng,
    12,
    faceInward
  );
  const panelMesh = new THREE.Mesh(
    panelGeom,
    new THREE.MeshBasicMaterial({ color: panelColor, toneMapped: false })
  );
  panelMesh.position.y = ARCH.frameCenterY - height * 0.5;
  panelMesh.userData = { wallSide: side };
  group.add(panelMesh);

  return {
    type: 'arch-bay',
    side,
    theta,
    group,
    frameMesh,
    panelMesh,
    worldCenter: new THREE.Vector3(
      panelR * Math.cos(theta),
      ARCH.frameCenterY,
      -panelR * Math.sin(theta)
    ),
  };
}

/**
 * 基于走廊几何路径求解相机机位（Codex 方案 + 渲染实测微调）
 * - 手机竖屏：camR ≈ 40.55，camY ≈ 1.76，左偏 4.5°，轻俯 2°，HFOV ≈ 54°（两侧墙与前方通道均衡）
 * - 电脑端：camR ≈ 40.0，camY ≈ 1.80，左偏 6°，HFOV ≈ 76°（走廊纵深居中展开，右侧呈现作品）
 * - 手机短横屏：camR ≈ 40.0，camY ≈ 1.80，左偏 5°，HFOV ≈ 76°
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

  // 沿走廊前进（+theta）单位切线与指向右侧外墙的径向单位向量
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
  const corners = [
    new THREE.Vector3(box.min.x, box.min.y, box.max.z),
    new THREE.Vector3(box.max.x, box.min.y, box.max.z),
    new THREE.Vector3(box.min.x, box.max.y, box.max.z),
    new THREE.Vector3(box.max.x, box.max.y, box.max.z),
  ];

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let allInFront = true;

  mesh.updateWorldMatrix(true, false);
  for (const p of corners) {
    p.applyMatrix4(mesh.matrixWorld);
    p.project(camera);
    if (p.z < -1 || p.z > 1) allInFront = false;
    const sx = (p.x * 0.5 + 0.5) * vw;
    const sy = (-p.y * 0.5 + 0.5) * vh;
    minX = Math.min(minX, sx);
    maxX = Math.max(maxX, sx);
    minY = Math.min(minY, sy);
    maxY = Math.max(maxY, sy);
  }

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
  };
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
  renderer.setClearColor(0x090807, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.className = 'tunnel-canvas';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  canvasWrap.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(52, 1, 0.15, 130);

  const ambLight = new THREE.AmbientLight(0xfff1dc, 1.15);
  scene.add(ambLight);
  const rimLight = new THREE.DirectionalLight(0xffe8c8, 0.9);
  rimLight.position.set(16, 18, 12);
  scene.add(rimLight);

  // 按中心线行走距离换算角度（R=40 时 5.0 单位 ≈ 7.16°）
  const slotStep = ARCH.slotSpacing / ARCH.centerRadius;
  const reservedStep = ARCH.reservedSpacing / ARCH.centerRadius;
  const slotStartRad = ARCH.slotStartDeg * DEG;

  const issueAngles = ISSUES.map((_, idx) => slotStartRad + idx * slotStep);
  const issueSides = ISSUES.map((_, idx) => (idx % 2 === 0 ? 'outer' : 'inner'));
  const lastIssueAngle = issueAngles.at(-1);

  const reservedAngles = RESERVED_SLOTS.map((_, idx) =>
    lastIssueAngle + reservedStep + idx * slotStep
  );
  // 只有 1 期时将唯一预留空位放在外墙（前进一格可见且两端不裁切），左侧以建筑展框与洗墙光建立双侧层次
  const reservedSides = RESERVED_SLOTS.map((_, idx) => {
    if (ISSUES.length === 1 && idx === 0) return 'outer';
    return (ISSUES.length + idx) % 2 === 0 ? 'outer' : 'inner';
  });

  const stopAngles = issueAngles.concat(reservedAngles.slice(0, 1));
  const lastExhibitAngle = reservedAngles.at(-1) ?? lastIssueAngle;
  const thetaMax = Math.max(ARCH.thetaMax, lastExhibitAngle + 75 * DEG);

  // 外墙射灯序列（按行走距离 slotStep 等距排布，无重复叠灯）
  const outerFarDecays = [0.40, 0.31, 0.23, 0.17, 0.12, 0.08];
  const outerLightAngles = [
    issueAngles[0] - slotStep,
    ...issueAngles,
    ...reservedAngles,
    ...outerFarDecays.map((_, idx) => lastExhibitAngle + (idx + 1) * slotStep),
  ];
  const outerLightIntensities = [
    0.24,
    ...issueAngles.map((_, idx) => (issueSides[idx] === 'outer' ? 1.0 : 0.44)),
    ...reservedAngles.map(() => 0.48),
    ...outerFarDecays,
  ];

  // 内墙射灯序列（按行走距离 slotStep 与外墙错开半个展位，构建双侧连续纵深）
  const innerBayOffsets = [-1.5, -0.5, 0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5];
  const innerLightAngles = innerBayOffsets.map((k) => slotStartRad + k * slotStep);
  const innerLightIntensities = [0.24, 0.56, 0.52, 0.44, 0.35, 0.27, 0.20, 0.14, 0.09];

  // 1. 外弧墙（右墙）
  const outerWallMat = createOuterWallMaterial(outerLightAngles, outerLightIntensities);
  const outerWallMesh = new THREE.Mesh(
    buildCurvedWallGeometry(
      ARCH.outerRadius,
      ARCH.wallHeight,
      ARCH.thetaMin,
      thetaMax,
      ARCH.arcSegments,
      true
    ),
    outerWallMat
  );
  outerWallMesh.userData = { wallSide: 'outer' };
  scene.add(outerWallMesh);

  // 2. 内弧墙（左墙）
  const innerWallMat = createInnerWallMaterial(innerLightAngles, innerLightIntensities);
  const innerWallMesh = new THREE.Mesh(
    buildCurvedWallGeometry(
      ARCH.innerRadius,
      ARCH.wallHeight,
      ARCH.thetaMin,
      thetaMax,
      ARCH.arcSegments,
      false
    ),
    innerWallMat
  );
  innerWallMesh.userData = { wallSide: 'inner' };
  scene.add(innerWallMesh);

  // 3. 地面（双侧灯光光斑 + 墙脚透视引导线）
  const floorMat = createFloorMaterial(
    outerLightAngles,
    outerLightIntensities,
    innerLightAngles,
    innerLightIntensities
  );
  const floorMesh = new THREE.Mesh(
    buildCurvedRingGeometry(
      ARCH.innerRadius - 0.15,
      ARCH.outerRadius + 0.15,
      0,
      ARCH.thetaMin,
      thetaMax,
      ARCH.arcSegments,
      true
    ),
    floorMat
  );
  floorMesh.userData = { wallSide: 'floor' };
  scene.add(floorMesh);

  // 4. 暗顶
  const ceilingMesh = new THREE.Mesh(
    buildCurvedRingGeometry(
      ARCH.innerRadius - 0.3,
      ARCH.outerRadius + 0.3,
      ARCH.wallHeight,
      ARCH.thetaMin,
      thetaMax,
      ARCH.arcSegments,
      false
    ),
    new THREE.MeshBasicMaterial({ color: 0x090807 })
  );
  scene.add(ceilingMesh);

  // 5. 挂载已刊作品、预留空位与低亮度建筑展框
  const maxAnisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  const textureLoader = new THREE.TextureLoader();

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
      () => {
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
      maxAnisotropy
    );
    scene.add(exhibit.group);
    reservedExhibits.push(exhibit);
    wallRayTargets.push(exhibit.backplateMesh);
  });

  // 左侧内墙中景设置两处贴弧低亮度建筑展框（无文字、无虚构内容），右侧远景以连续锥形射灯延伸纵深
  const innerArchOffsets = [0.6, 1.7];
  innerArchOffsets.forEach((k, idx) => {
    const theta = slotStartRad + k * slotStep;
    const bay = buildArchitecturalBay(theta, 'inner', Math.max(0.45, 0.92 - idx * 0.22));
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

  let currentT = 0;
  let targetT = 0;
  let hoveredIssueId = null;
  let hoverBoost = 0;
  let viewerOpen = false;
  let lastTriggerEl = null;
  let needsRender = true;
  let lastViewport = { w: window.innerWidth, h: window.innerHeight };
  let lastPose = null;
  let lastDragMeta = {
    mode: 'start-wall-follow',
    startWallSide: 'outer',
    horizontalSign: 1,
  };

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
      currentT = targetT;
    }
    updateHudControls();
    needsRender = true;
  }

  function goToStop(stopIdx) {
    if (viewerOpen) return;
    setTravelTarget(stopIdx, false);
  }

  function stepToStop(direction) {
    const eps = 0.02;
    const stopIdx =
      direction > 0
        ? Math.floor(targetT + eps) + 1
        : Math.ceil(targetT - eps) - 1;
    goToStop(stopIdx);
  }

  function formatTwoDigits(n) {
    return String(n).padStart(2, '0');
  }

  function openViewer(issueIndex, triggerEl = null) {
    const issue = ISSUES[issueIndex];
    if (viewerOpen || !issue || !viewerEl) return;

    lastTriggerEl = triggerEl || document.activeElement;
    viewerOpen = true;
    hoveredIssueId = null;
    renderer.domElement.style.cursor = 'default';
    setTravelTarget(currentT, true);

    if (viewerIndexEl) {
      viewerIndexEl.textContent = `${formatTwoDigits(issueIndex + 1)} / ${formatTwoDigits(ISSUES.length)}`;
    }
    if (viewerPosterEl) {
      viewerPosterEl.src = issue.posterFull;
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

    viewerEl.hidden = false;
    stageEl.inert = true;
    if (viewerBackdrop) viewerBackdrop.scrollTop = 0;
    viewerCloseBtn?.focus({ preventScroll: true });
    requestAnimationFrame(() => {
      if (viewerOpen) viewerEl.classList.add('is-open');
    });
  }

  function closeViewer() {
    if (!viewerOpen || !viewerEl) return;
    viewerOpen = false;
    viewerEl.classList.remove('is-open');
    stageEl.inert = false;
    renderer.domElement.style.cursor = 'grab';

    const finishHide = () => {
      if (!viewerOpen) viewerEl.hidden = true;
    };
    if (prefersReducedMotion) {
      finishHide();
    } else {
      window.setTimeout(finishHide, 220);
    }

    if (lastTriggerEl && typeof lastTriggerEl.focus === 'function' && document.contains(lastTriggerEl)) {
      lastTriggerEl.focus({ preventScroll: true });
    }
    needsRender = true;
  }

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

  /**
   * 判定起手触碰的是哪一侧墙面：
   * - 右侧外墙/右侧海报（含默认中性地面区）：horizontalSign = +1（deltaStep = +dx / span）
   *   → 手指左拖，右侧海报向左移；手指右拖，右侧海报向右移（严格跟手）
   * - 左侧内墙/左侧展框：horizontalSign = -1（deltaStep = -dx / span）
   *   → 手指左拖，左侧墙面向左移并前进；手指右拖，左侧墙面向右移并后退（左侧同样跟手）
   */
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
    // 未直接点到墙面（如地面/暗顶），默认保住右侧主海报跟手方向
    return { startWallSide: 'neutral-outer', horizontalSign: 1 };
  }

  // 滚轮连续漫游：取消停止后的自动吸附，停在任意位置
  canvasWrap.addEventListener(
    'wheel',
    (e) => {
      if (viewerOpen) return;
      e.preventDefault();
      if (dragState.active && dragState.isDrag) return;
      const raw = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      const clamped = clamp(raw, -120, 120);
      if (clamped === 0) return;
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
    if (viewerOpen || dragState.active) return;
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
    if (viewerOpen) return;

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
      // 纵向：上滑前进(-dy)，下滑后退；横向：按起手墙面锁定的跟手方向
      deltaStep =
        dragState.lockedAxis === 'y'
          ? -dy / span
          : (dragState.horizontalSign * dx) / span;
    } else {
      const span = Math.max(360, lastViewport.w * 0.45);
      deltaStep = (dragState.horizontalSign * dx) / span;
    }

    // 拖动时 currentT 直接同步 targetT，消除跟手延迟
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

    if (viewerOpen) return;

    if (wasDrag) {
      // 取消松手吸附：停在当前松手位置并立即刷新画面
      currentT = targetT;
      updateHudControls();
      renderer.domElement.style.cursor = 'grab';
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
    if (viewerOpen) closeViewer();
    goToStop(0);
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
    if (viewerOpen) {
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

  let lastTime = performance.now();

  function updateScene(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    if (!viewerOpen) {
      if (dragState.active && dragState.isDrag) {
        currentT = targetT;
      } else {
        const diff = targetT - currentT;
        if (Math.abs(diff) < 0.0006 || prefersReducedMotion) {
          currentT = targetT;
        } else {
          const smooth = 1 - Math.exp(-9.5 * dt);
          currentT += diff * smooth;
          needsRender = true;
        }
      }
    }

    const targetHover = hoveredIssueId && !viewerOpen ? 1.0 : 0.0;
    const hDiff = targetHover - hoverBoost;
    if (Math.abs(hDiff) > 0.002) {
      hoverBoost += hDiff * (1 - Math.exp(-12 * dt));
      needsRender = true;
    } else {
      hoverBoost = targetHover;
    }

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

    outerWallMat.uniforms.uCamTheta.value = pose.camTheta;
    outerWallMat.uniforms.uHoverBoost.value = hoverBoost;
    innerWallMat.uniforms.uCamTheta.value = pose.camTheta;
    floorMat.uniforms.uCamTheta.value = pose.camTheta;
    floorMat.uniforms.uHoverBoost.value = hoverBoost;

    issueExhibits.forEach((ex) => {
      const isHovered = hoveredIssueId === ex.issue.id ? hoverBoost : 0;
      ex.lipMat.emissive.setRGB(
        lerp(0.086, 0.24, isHovered),
        lerp(0.070, 0.165, isHovered),
        lerp(0.055, 0.095, isHovered)
      );
      const bright = lerp(0.96, 1.0, isHovered);
      ex.posterMat.color.setRGB(bright, bright, bright);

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

    renderer.render(scene, camera);
  }

  function tick(now) {
    requestAnimationFrame(tick);
    if (needsRender) {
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
    return {
      viewport: { w, h },
      currentT,
      targetT,
      maxStop: MAX_STOP,
      viewerOpen,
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
      plaqueBounds: issue0 ? measureMeshScreenBounds(issue0.plaqueMesh, camera, w, h) : null,
      plaqueOpacity: issue0 ? issue0.plaqueMat.opacity : 0,
      reservedBounds: reserved0 ? measureMeshScreenBounds(reserved0.backplateMesh, camera, w, h) : null,
      reservedLabelOpacity: reserved0 && reserved0.labelMat ? reserved0.labelMat.opacity : 0,
      innerBayBounds: firstInnerBay ? measureMeshScreenBounds(firstInnerBay.panelMesh, camera, w, h) : null,
      goToStopImmediate: (idx) => {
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
