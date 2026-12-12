import * as THREE from './vendor/three.module.min.js';
import { SITE_META, ISSUES, RESERVED_SLOTS } from './gallery-data.js';

/**
 * 「审美每日积累」3D 弧形暗厅隧道主模块
 * 严格遵循 notes/02-gpt63-plan.md 定稿方案
 */

const DEG = Math.PI / 180;

// 空间尺度（连续向左弯曲的暗色弧形展厅）
// 通过精确视线几何求解：首屏左侧露出内弧围合墙、中左顺弯道递远、右中黄金区完整展开第 1 期
const ARCH = {
  innerRadius: 7.8,
  outerRadius: 12.2,
  corridorWidth: 4.4,
  centerRadius: 10.0,
  wallHeight: 5.15,
  thetaMin: -65 * DEG,
  thetaMax: 185 * DEG,
  arcSegments: 192,
  slotStartDeg: 36,
  slotStepDeg: 27,
  reservedGapDeg: 58,
  frameCenterY: 2.34,
  posterWidth: 4.10,
  posterHeight: 4.10 * (9 / 16), // 2.30625，严格 16:9
  frameBorder: 0.062,
  frameDepth: 0.11,
  wallClearance: 0.055,
};

const FRAME_W = ARCH.posterWidth + ARCH.frameBorder * 2;
const FRAME_H = ARCH.posterHeight + ARCH.frameBorder * 2;
// 凹面外弧墙弦高补偿：保证画框四个外角与外弧墙保持 wallClearance，零穿墙
const OUTER_FRAME_CENTER_R = Math.sqrt(
  Math.pow(ARCH.outerRadius - ARCH.wallClearance, 2) - Math.pow(FRAME_W * 0.5, 2)
);

const MAX_OUTER_LIGHTS = 10;
const MAX_INNER_LIGHTS = 8;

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

/**
 * 外弧墙（右墙）自定义洗墙光着色器：锥形射灯序列 + 哑光炭灰墙面 + 顶部隐入暗黑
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

        // 细微哑光墙面质感
        vec2 pc = vec2(vTheta * uRadius * 2.6, y * 2.6);
        float grain = (noise(pc) - 0.5) * 0.012 + (noise(pc * 3.9) - 0.5) * 0.005;

        // 顶部柔和隐入暗顶，不画发光顶棚框线
        float ceilingFade = smoothstep(H, H - 0.78, y);
        // 底部墙脚线阴角层次，强化弧形透视线
        float baseboardAO = mix(0.60, 1.0, smoothstep(0.0, 0.20, y));
        float skirtHighlight = smoothstep(0.015, 0.04, y) * (1.0 - smoothstep(0.06, 0.12, y)) * 0.018;

        vec3 col = mix(abyss, wallBase, ceilingFade * 0.96);
        col += vec3(grain * ceilingFade);

        // 沿外弧墙逐级展开的锥形洗墙光束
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
          // 锥形光束：顶部聚束、向下随距离柔和展开，边缘柔化
          float halfW = 0.34 + 0.62 * drop;
          float horiz = exp(-pow(arcDist / halfW, 2.0) * 1.55);

          float topSoft = smoothstep(H + 0.02, H - 0.50, y);
          float vertDecay = exp(-drop * 0.19);
          float wash = horiz * topSoft * vertDecay;

          // 上部扇形光锥核心（清晰建立参考视频式的美术馆序列灯柱节奏）
          float apexW = 0.24 + 0.38 * drop;
          float apex = exp(-pow(arcDist / apexW, 2.0) * 1.85)
                     * smoothstep(H, H - 0.38, y)
                     * smoothstep(1.5, 3.8, y);

          washAccum += wash * intensity;
          coneApexAccum += apex * intensity;
        }

        // 受光区域层次叠加
        col += (litPlaster - wallBase) * min(washAccum, 1.5) * 1.32;
        col += warmBeam * min(coneApexAccum, 1.3) * 0.145;

        col *= baseboardAO;
        col += vec3(skirtHighlight, skirtHighlight * 0.92, skirtHighlight * 0.80) * (0.4 + min(washAccum, 1.0));

        // 远端沿弯道渐暗，配合内墙遮挡自然隐入暗处
        float ahead = vTheta - uCamTheta;
        float farDim = 1.0 - smoothstep(1.25, 2.55, ahead);
        float rearDim = 1.0 - smoothstep(0.75, 1.55, -ahead);
        col = mix(abyss, col, clamp(farDim * rearDim, 0.08, 1.0));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * 内弧墙（左墙）着色器：干净深炭灰哑光曲墙 + 少量洗墙光勾勒近景边界与转弯方向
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

        vec3 abyss = vec3(0.035, 0.031, 0.027);     // #090807
        vec3 wallBase = vec3(0.102, 0.094, 0.082);  // 深炭灰近景曲墙
        vec3 warmWash = vec3(0.240, 0.214, 0.184);

        vec2 p = vec2(vTheta * uRadius * 2.5, y * 2.5);
        float grain = (noise(p) - 0.5) * 0.011;

        float ceilingFade = smoothstep(H, H - 0.85, y);
        float baseboardAO = mix(0.58, 1.0, smoothstep(0.0, 0.22, y));

        vec3 col = mix(abyss, wallBase, ceilingFade * 0.96) + grain * ceilingFade;

        // 少量克制洗墙光体现曲率
        float washSum = 0.0;
        for (int i = 0; i < ${MAX_INNER_LIGHTS}; i++) {
          if (i >= uLightCount) break;
          float arcDist = (vTheta - uLightAngles[i]) * uRadius;
          float drop = max(0.0, H - y);
          float halfW = 0.42 + 0.56 * drop;
          float horiz = exp(-pow(arcDist / halfW, 2.0) * 1.45);
          float vert = smoothstep(H, H - 0.55, y) * exp(-drop * 0.22);
          washSum += horiz * vert * uLightIntensities[i];
        }

        // 在内弧转弯剪影边缘采用柔和压暗过渡，使其立体环抱左前景而不生硬切边
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndv = clamp(abs(dot(normalize(vNormalW), V)), 0.0, 1.0);
        float curveShade = mix(0.62, 1.0, smoothstep(0.05, 0.42, ndv));
        col += (warmWash - wallBase) * min(washSum, 1.1) * 1.42;
        col *= curveShade;

        col *= baseboardAO;

        float ahead = vTheta - uCamTheta;
        float farDim = 1.0 - smoothstep(0.95, 1.95, ahead);
        col = mix(abyss, col, clamp(farDim, 0.12, 1.0));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * 地面着色器：深暗微反光地面，接住墙灯柔和光斑与弧形墙脚透视线，无清晰镜像
 */
function createFloorMaterial(lightAngles, lightIntensities) {
  const angles = new Float32Array(MAX_OUTER_LIGHTS);
  const intensities = new Float32Array(MAX_OUTER_LIGHTS);
  const count = Math.min(lightAngles.length, MAX_OUTER_LIGHTS);
  for (let i = 0; i < count; i++) {
    angles[i] = lightAngles[i];
    intensities[i] = lightIntensities[i];
  }

  return new THREE.ShaderMaterial({
    side: THREE.FrontSide,
    uniforms: {
      uInnerRadius: { value: ARCH.innerRadius },
      uOuterRadius: { value: ARCH.outerRadius },
      uLightCount: { value: count },
      uLightAngles: { value: angles },
      uLightIntensities: { value: intensities },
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
      uniform int uLightCount;
      uniform float uLightAngles[${MAX_OUTER_LIGHTS}];
      uniform float uLightIntensities[${MAX_OUTER_LIGHTS}];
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
        vec3 abyss = vec3(0.035, 0.031, 0.027);     // #090807
        vec3 floorBase = vec3(0.055, 0.051, 0.043); // #0E0D0B 深暗磨石
        vec3 warmGlow = vec3(0.96, 0.86, 0.72);

        vec2 fp = vec2(vTheta * 10.0 * 2.4, vRadius * 2.4);
        float grain = (noise(fp) - 0.5) * 0.008;

        float distOuter = max(0.0, uOuterRadius - vRadius);
        float distInner = max(0.0, vRadius - uInnerRadius);
        float outerContactAO = mix(0.46, 1.0, smoothstep(0.0, 0.32, distOuter));
        float innerContactAO = mix(0.48, 1.0, smoothstep(0.0, 0.36, distInner));

        vec3 V = normalize(cameraPosition - vWorldPos);
        float grazing = pow(1.0 - clamp(V.y, 0.0, 1.0), 2.5);
        float radialMid = smoothstep(0.0, 1.15, distInner) * smoothstep(0.0, 0.95, distOuter);

        vec3 col = floorBase + vec3(grain);
        col += vec3(0.040, 0.035, 0.029) * grazing * radialMid;

        float poolSum = 0.0;
        float mainPool = 0.0;
        for (int i = 0; i < ${MAX_OUTER_LIGHTS}; i++) {
          if (i >= uLightCount) break;
          float arcDist = (vTheta - uLightAngles[i]) * vRadius;
          float intensity = uLightIntensities[i];
          if (i == uHoverLightIndex) {
            intensity *= (1.0 + uHoverBoost * 0.14);
          }

          float spreadArc = 1.45 + distOuter * 0.56;
          float along = exp(-pow(arcDist / spreadArc, 2.0) * 1.15);
          float across = exp(-distOuter * 0.42);
          float pool = along * across * intensity;
          poolSum += pool;
          if (i == uHoverLightIndex) {
            mainPool = pool;
          }
        }

        // 低亮度柔和地面光斑（无镜像轮廓）
        col += warmGlow * min(poolSum, 1.3) * (0.072 + 0.062 * grazing);
        col += vec3(0.055, 0.038, 0.025) * mainPool * 0.48;

        // 柔和弧形墙脚微亮过渡线，勾出弯道双弧透视
        float outerArcLine = exp(-pow((distOuter - 0.09) / 0.065, 2.0)) * 0.028;
        float innerArcLine = exp(-pow((distInner - 0.09) / 0.065, 2.0)) * 0.022;
        col += warmGlow * (outerArcLine * (0.40 + poolSum * 0.85) + innerArcLine * 0.55);

        col *= outerContactAO * innerContactAO;

        float ahead = vTheta - uCamTheta;
        float farDim = 1.0 - smoothstep(1.15, 2.40, ahead);
        float rearDim = 1.0 - smoothstep(0.70, 1.50, -ahead);
        col = mix(abyss, col, clamp(farDim * rearDim, 0.08, 1.0));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * 构建弧形圆柱墙面几何体（注意右手定则绕序，保证走廊内侧可见）
 * b1 - b0 沿 +T(θ)，t0 - b0 沿 +Up；(b1-b0)×(t0-b0) = +N_out（背离圆心）
 */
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
      // 外弧墙法线指向圆心 N_in（朝向走廊内部）
      indices.push(b0, t1, b1, b0, t0, t1);
    } else {
      // 内弧墙法线背离圆心 N_out（朝向走廊内部）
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
 * 构建弧形地面/顶棚圆环几何体
 */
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
 * 绘制画框下方两行高清展签（按真实字体测量，四周留足安全内边距，防首尾字及笔画截断）
 */
function drawPlaqueCanvas(canvas, issue, isCompactPortrait) {
  const W = canvas.width;
  const H = canvas.height;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, H);

  const metaLine = `${issue.number} · ${issue.date}`;
  const titleLine = issue.theme;

  const serifStack = '"Noto Serif SC", "Noto Serif CJK SC", "Source Serif 4", "Songti SC", "STSong", Georgia, serif';
  const monoStack = '"JetBrains Mono", "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

  // 紧凑画布 (1600×216)：既让桌面主标题等效 ~22-25px、手机主标题 ~18-20px，又无多余透明下边距
  let metaSize = isCompactPortrait ? 48 : 38;
  let titleSize = isCompactPortrait ? 86 : 70;

  const maxTextWidth = W * 0.82;
  ctx.font = `600 ${titleSize}px ${serifStack}`;
  let measuredTitle = ctx.measureText(titleLine);
  while (measuredTitle.width > maxTextWidth && titleSize > 44) {
    titleSize -= 2;
    ctx.font = `600 ${titleSize}px ${serifStack}`;
    measuredTitle = ctx.measureText(titleLine);
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  ctx.font = `500 ${metaSize}px ${monoStack}`;
  const metaMetrics = ctx.measureText(metaLine);
  const metaAsc = metaMetrics.actualBoundingBoxAscent || metaSize * 0.78;
  const metaDesc = metaMetrics.actualBoundingBoxDescent || metaSize * 0.22;
  const metaH = metaAsc + metaDesc;

  ctx.font = `600 ${titleSize}px ${serifStack}`;
  const titleMetrics = ctx.measureText(titleLine);
  const titleAsc = titleMetrics.actualBoundingBoxAscent || titleSize * 0.86;
  const titleDesc = titleMetrics.actualBoundingBoxDescent || titleSize * 0.18;
  const titleH = titleAsc + titleDesc;

  const gap = isCompactPortrait ? 26 : 24;
  const totalH = metaH + gap + titleH;
  const topY = Math.max(16, (H - totalH) * 0.48);

  ctx.font = `500 ${metaSize}px ${monoStack}`;
  ctx.fillStyle = '#ABA295';
  ctx.fillText(metaLine, W * 0.5, topY + metaAsc);

  ctx.font = `600 ${titleSize}px ${serifStack}`;
  ctx.fillStyle = '#FBF5EA';
  ctx.fillText(titleLine, W * 0.5, topY + metaH + gap + titleAsc);
}

/** 绘制贴在哑光背板中央的空位状态文字 */
function drawReservedLabelCanvas(canvas, labelText) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = '500 76px "Noto Sans SC", "Noto Sans CJK SC", "PingFang SC", system-ui, sans-serif';
  ctx.fillStyle = '#B5ACA0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(labelText, canvas.width * 0.5, canvas.height * 0.5);
}

/**
 * 构建已刊画框组件（16:9 完整原图零裁切 + 实体厚度暗框 + 曲墙背托 + 下方两行展签）
 */
function buildIssueExhibit(issue, theta, maxAnisotropy, textureLoader, onTextureReady) {
  const group = new THREE.Group();
  group.position.set(
    OUTER_FRAME_CENTER_R * Math.cos(theta),
    ARCH.frameCenterY,
    -OUTER_FRAME_CENTER_R * Math.sin(theta)
  );
  group.rotation.y = theta - Math.PI * 0.5;

  // 1. 曲墙背托（衔接画框与弧墙之间的弦高缝隙，避免侧面悬空或穿墙）
  const mountMat = new THREE.MeshBasicMaterial({ color: 0x0b0a09 });
  const mountMesh = new THREE.Mesh(
    new THREE.BoxGeometry(FRAME_W - 0.52, FRAME_H - 0.24, 0.34),
    mountMat
  );
  mountMesh.position.z = -0.20;
  group.add(mountMesh);

  // 2. 实体暗色细边框箱体（斜视可见立体厚度）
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

  // 3. 四条独立外框线条（严格包在 16:9 原图四边之外，不压海报哪怕 1 像素）
  const lipMat = new THREE.MeshStandardMaterial({
    color: 0x2c2722,
    roughness: 0.55,
    metalness: 0.24,
    emissive: new THREE.Color(0x16120e),
    emissiveIntensity: 0.5,
  });
  const border = ARCH.frameBorder;
  const lipDepth = 0.020;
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

  // 4. 完整原图 16:9 海报面（保持原图色彩，不受暖灯偏黄、纸边不过曝）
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
  posterMesh.userData = { issueId: issue.id, interactive: true };
  group.add(posterMesh);

  // 5. 画框下方两行高清展签（紧凑高度，紧随画框下方留出清晰间距）
  const plaqueCanvas = document.createElement('canvas');
  plaqueCanvas.width = 1600;
  plaqueCanvas.height = 216;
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
  plaqueMesh.position.set(0, -FRAME_H * 0.5 - 0.11 - plaqueH * 0.5, ARCH.frameDepth * 0.5 + 0.006);
  plaqueMesh.userData = { issueId: issue.id, interactive: true };
  group.add(plaqueMesh);

  // 6. 统一交互热区（覆盖画框与展签）
  const hitW = FRAME_W + 0.18;
  const hitH = FRAME_H + 0.14 + plaqueH;
  const hitMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(hitW, hitH),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.set(0, -(0.14 + plaqueH) * 0.5, ARCH.frameDepth * 0.5 + 0.02);
  hitMesh.userData = { issueId: issue.id, interactive: true };
  group.add(hitMesh);

  return {
    type: 'issue',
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
    worldNormal: new THREE.Vector3(-Math.cos(theta), 0, Math.sin(theta)),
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
 * 构建预留空位（暗金属极细边框 + #141210 哑光背板 + 仅近处清晰显示「待刊空位」）
 */
function buildReservedExhibit(slot, theta, maxAnisotropy) {
  const width = 3.0;
  const height = 1.58;
  const border = 0.04;
  const frameWidth = width + 2 * border;
  const frameHeight = height + 2 * border;
  const radius = Math.sqrt((ARCH.outerRadius - ARCH.wallClearance) ** 2 - (frameWidth / 2) ** 2);
  const group = new THREE.Group();
  group.position.set(
    radius * Math.cos(theta),
    ARCH.frameCenterY,
    -radius * Math.sin(theta)
  );
  group.rotation.y = theta - Math.PI * 0.5;

  const mountMesh = new THREE.Mesh(
    new THREE.BoxGeometry(frameWidth - 0.42, frameHeight - 0.24, 0.24),
    new THREE.MeshBasicMaterial({ color: 0x0a0908 })
  );
  mountMesh.position.z = -0.14;
  group.add(mountMesh);

  const frameBox = new THREE.Mesh(
    new THREE.BoxGeometry(frameWidth, frameHeight, 0.07),
    new THREE.MeshBasicMaterial({ color: 0x211d19 })
  );
  group.add(frameBox);

  const backplateMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ color: 0x141210, toneMapped: false })
  );
  backplateMesh.position.z = 0.038;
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
  const labelWidth = 1.56;
  const labelMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(labelWidth, labelWidth * labelCanvas.height / labelCanvas.width),
    labelMat
  );
  labelMesh.position.z = 0.042;
  group.add(labelMesh);

  return {
    type: 'reserved',
    slot,
    theta,
    group,
    backplateMesh,
    labelMesh,
    labelMat,
    worldNormal: new THREE.Vector3(-Math.cos(theta), 0, Math.sin(theta)),
    worldCenter: group.position.clone(),
    redrawLabel() {
      drawReservedLabelCanvas(labelCanvas, slot.labelText);
      labelTex.needsUpdate = true;
    },
  };
}

/**
 * 依据视口比例与当前停靠点夹角求解相机机位
 * - 桌面端：左侧素面内弧墙与弯道洗墙光，右侧完整展示已刊海报
 * - 手机竖屏：更正对第 1 期，横幅海报在屏中偏上完整展开 (70%-82%)，上下保留暗顶射灯与弯道地面
 * - 手机横屏：按可用高度重算构图，确保画框与展签在紧凑顶部/底部控制之间完整呈现
 */
function solveCameraPose(focusTheta, reservedApproach, vw, vh) {
  const aspect = vw / Math.max(1, vh);
  const isPortrait = aspect < 0.85;
  const isShortLandscape = !isPortrait && vh <= 500;

  let deltaThetaDeg;
  let camR;
  let targetWidthFrac;
  let targetScreenX;
  let targetScreenY;
  let minVFov;
  let maxVFov;

  if (isPortrait) {
    // 手机竖屏：更正对第 1 期，左右安全边距均衡 >= 9%，投影宽 72%-76%，上下完整呈现射灯与弯道地面
    deltaThetaDeg = 24.5;
    camR = 8.15;
    targetWidthFrac = vh < 700 ? 0.70 : 0.725;
    targetScreenX = vh < 700 ? 0.452 : 0.448;
    targetScreenY = vh < 700 ? 0.425 : 0.435;
    minVFov = 58;
    maxVFov = 85;
  } else if (isShortLandscape) {
    // 手机横屏（如 667×375）：压缩垂直占比并保持左侧弯道与内弧墙层次，与顶栏外链及底部控制均留足间距
    deltaThetaDeg = 31.0;
    camR = 8.65;
    targetWidthFrac = 0.315;
    targetScreenX = 0.61;
    targetScreenY = 0.435;
    minVFov = 50;
    maxVFov = 58;
  } else {
    // 桌面端（1280×800 / 1440×900 / 1920×1080）：
    // 相机贴近素面内弧墙，给首幅海报与前方弯道各自留出空间
    deltaThetaDeg = 34;
    camR = 8.35;
    targetWidthFrac = aspect > 1.7 ? 0.365 : 0.382;
    targetScreenX = 0.635;
    targetScreenY = 0.453;
    minVFov = 44;
    maxVFov = 54;
  }

  targetScreenX = lerp(targetScreenX, isPortrait ? 0.47 : 0.61, reservedApproach);
  targetScreenY = lerp(targetScreenY, 0.45, reservedApproach);

  const camTheta = focusTheta - deltaThetaDeg * DEG;
  const cx = camR * Math.cos(camTheta);
  const cz = -camR * Math.sin(camTheta);

  const fx = OUTER_FRAME_CENTER_R * Math.cos(focusTheta);
  const fz = -OUTER_FRAME_CENTER_R * Math.sin(focusTheta);

  const dx = fx - cx;
  const dz = fz - cz;
  const dist = Math.hypot(dx, dz);
  const ufx = dx / dist;
  const ufz = dz / dist;

  const nx = -Math.cos(focusTheta);
  const nz = Math.sin(focusTheta);
  const cosInc = clamp((-ufx) * nx + (-ufz) * nz, 0.50, 1.0);

  const apparentW = ARCH.posterWidth * cosInc;
  let tanHalfH = apparentW / (2 * dist * targetWidthFrac);
  let tanHalfV = tanHalfH / aspect;
  let vFovDeg = (2 * Math.atan(tanHalfV)) / DEG;

  vFovDeg = clamp(vFovDeg, minVFov, maxVFov);
  tanHalfV = Math.tan((vFovDeg * DEG) * 0.5);
  tanHalfH = tanHalfV * aspect;

  // 水平偏航角 α：精确控制焦点画框的横向屏幕落点，并严格维持水平视平线
  const ndcX = 2 * targetScreenX - 1;
  const alpha = Math.atan(ndcX * tanHalfH);
  const cosA = Math.cos(alpha);
  const sinA = Math.sin(alpha);
  const fwdX = ufx * cosA + ufz * sinA;
  const fwdZ = -ufx * sinA + ufz * cosA;

  const zCam = dist * cosA;
  const ndcY = 1 - 2 * targetScreenY;
  const camY = clamp(ARCH.frameCenterY - ndcY * zCam * tanHalfV, 1.40, 2.20);

  return {
    position: new THREE.Vector3(cx, camY, cz),
    lookAt: new THREE.Vector3(cx + fwdX * 10, camY, cz + fwdZ * 10),
    vFov: vFovDeg,
    camTheta,
    isPortrait,
    isShortLandscape,
  };
}

/**
 * 投影网格四个前角到 2D 屏幕像素坐标
 */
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
  const camera = new THREE.PerspectiveCamera(48, 1, 0.15, 95);

  const ambLight = new THREE.AmbientLight(0xfff1dc, 1.15);
  scene.add(ambLight);
  const rimLight = new THREE.DirectionalLight(0xffe8c8, 0.9);
  rimLight.position.set(8, 12, 6);
  scene.add(rimLight);

  const slotStep = ARCH.slotStepDeg * DEG;
  const issueAngles = ISSUES.map((_, idx) => ARCH.slotStartDeg * DEG + idx * slotStep);
  const lastIssueAngle = issueAngles.at(-1);
  const reservedAngles = RESERVED_SLOTS.map((_, idx) =>
    lastIssueAngle + ARCH.reservedGapDeg * DEG + idx * slotStep
  );
  const stopAngles = issueAngles.concat(reservedAngles.slice(0, 1));

  // 最后一幅作品与空位之间保留一盏纯建筑洗墙灯，入口先看到弯道。
  const lastExhibitAngle = reservedAngles.at(-1) ?? lastIssueAngle;
  const extraBays = [0.24, 0.17, 0.11];
  const outerLightAngles = [
    issueAngles[0] - slotStep,
    ...issueAngles,
    lastIssueAngle + slotStep,
    ...reservedAngles,
    ...extraBays.map((_, idx) => lastExhibitAngle + (idx + 1) * slotStep),
  ];
  const outerLightIntensities = [
    0.22,
    ...issueAngles.map(() => 1.0),
    0.38,
    ...reservedAngles.map(() => 0.32),
    ...extraBays,
  ];

  // 内弧墙克制建筑洗墙光（无框，勾勒左墙弯曲围合）
  const innerLightAngles = [10, 32, 60, 88, 116, 144].map((d) => d * DEG);
  const innerLightIntensities = [0.43, 0.33, 0.28, 0.22, 0.14, 0.09];

  // 1. 外弧墙（右墙）
  const outerWallMat = createOuterWallMaterial(outerLightAngles, outerLightIntensities);
  const outerWallMesh = new THREE.Mesh(
    buildCurvedWallGeometry(
      ARCH.outerRadius,
      ARCH.wallHeight,
      ARCH.thetaMin,
      ARCH.thetaMax,
      ARCH.arcSegments,
      true
    ),
    outerWallMat
  );
  scene.add(outerWallMesh);

  // 2. 内弧墙（左墙）
  const innerWallMat = createInnerWallMaterial(innerLightAngles, innerLightIntensities);
  const innerWallMesh = new THREE.Mesh(
    buildCurvedWallGeometry(
      ARCH.innerRadius,
      ARCH.wallHeight,
      ARCH.thetaMin,
      ARCH.thetaMax,
      ARCH.arcSegments,
      false
    ),
    innerWallMat
  );
  scene.add(innerWallMesh);

  // 3. 地面（微反光暗厅磨石）
  const floorMat = createFloorMaterial(outerLightAngles, outerLightIntensities);
  const floorMesh = new THREE.Mesh(
    buildCurvedRingGeometry(
      ARCH.innerRadius - 0.15,
      ARCH.outerRadius + 0.15,
      0,
      ARCH.thetaMin,
      ARCH.thetaMax,
      ARCH.arcSegments,
      true
    ),
    floorMat
  );
  scene.add(floorMesh);

  // 4. 暗顶（#090807 无缝围合）
  const ceilingMesh = new THREE.Mesh(
    buildCurvedRingGeometry(
      ARCH.innerRadius - 0.3,
      ARCH.outerRadius + 0.3,
      ARCH.wallHeight,
      ARCH.thetaMin,
      ARCH.thetaMax,
      ARCH.arcSegments,
      false
    ),
    new THREE.MeshBasicMaterial({ color: 0x090807 })
  );
  scene.add(ceilingMesh);

  // 5. 挂载已刊作品与预留空位
  const maxAnisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  const textureLoader = new THREE.TextureLoader();

  const issueExhibits = [];
  const reservedExhibits = [];
  const interactiveMeshes = [];

  ISSUES.forEach((issue, idx) => {
    const exhibit = buildIssueExhibit(issue, issueAngles[idx], maxAnisotropy, textureLoader, () => {
      needsRender = true;
    });
    scene.add(exhibit.group);
    issueExhibits.push(exhibit);
    interactiveMeshes.push(exhibit.hitMesh);
  });

  RESERVED_SLOTS.forEach((slot, idx) => {
    const exhibit = buildReservedExhibit(slot, reservedAngles[idx], maxAnisotropy);
    scene.add(exhibit.group);
    reservedExhibits.push(exhibit);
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
  let wheelSnapTimer = null;
  let needsRender = true;
  let lastViewport = { w: window.innerWidth, h: window.innerHeight };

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
    const atStart = targetT === 0;
    const atEnd = targetT === MAX_STOP;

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
          ? '滑动前进 · 轻触海报查看'
          : '滚动或拖动前进 · 点击海报查看';
      }
    }
  }

  function clearWheelSnap() {
    window.clearTimeout(wheelSnapTimer);
    wheelSnapTimer = null;
  }

  function setTravelTarget(value) {
    targetT = clamp(value, 0, MAX_STOP);
    updateHudControls();
    needsRender = true;
  }

  function snapToNearestStop(biasDirection = 0) {
    let dest;
    if (biasDirection > 0 && targetT > 0.16) {
      dest = Math.min(MAX_STOP, Math.ceil(targetT));
    } else if (biasDirection < 0 && targetT < MAX_STOP - 0.16) {
      dest = Math.max(0, Math.floor(targetT));
    } else {
      dest = Math.round(targetT);
    }
    setTravelTarget(dest);
  }

  function goToStop(stopIdx) {
    if (viewerOpen) return;
    clearWheelSnap();
    setTravelTarget(stopIdx);
  }

  function stepToStop(direction) {
    const stopIdx = direction > 0 ? Math.floor(targetT) + 1 : Math.ceil(targetT) - 1;
    goToStop(stopIdx);
  }

  function formatTwoDigits(n) {
    return String(n).padStart(2, '0');
  }

  function openViewer(issueIndex, triggerEl = null) {
    const issue = ISSUES[issueIndex];
    if (viewerOpen || !issue || !viewerEl) return;

    clearWheelSnap();
    lastTriggerEl = triggerEl || document.activeElement;
    viewerOpen = true;
    hoveredIssueId = null;
    renderer.domElement.style.cursor = 'default';
    setTravelTarget(currentT);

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

  function hitTestInteractive(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(interactiveMeshes, false);
    if (hits.length > 0 && hits[0].object.userData?.interactive) {
      return hits[0].object.userData.issueId;
    }
    return null;
  }

  canvasWrap.addEventListener(
    'wheel',
    (e) => {
      if (viewerOpen) return;
      e.preventDefault();
      if (dragState.active && dragState.isDrag) return;
      const raw = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      const clamped = clamp(raw, -120, 120);
      if (clamped === 0) return;
      const dir = Math.sign(clamped);
      setTravelTarget(targetT + clamped * 0.0028);

      clearWheelSnap();
      wheelSnapTimer = window.setTimeout(() => {
        wheelSnapTimer = null;
        snapToNearestStop(dir);
      }, 240);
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
    pressedIssueId: null,
  };

  canvasWrap.addEventListener('pointerdown', (e) => {
    if (viewerOpen || dragState.active) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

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
    dragState.pressedIssueId = hitTestInteractive(e.clientX, e.clientY);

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
      dragState.startT = targetT;
      clearWheelSnap();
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
      const span = Math.max(220, Math.min(lastViewport.w, lastViewport.h) * 0.72);
      deltaStep = dragState.lockedAxis === 'y' ? -dy / span : -dx / span;
    } else {
      const span = Math.max(300, lastViewport.w * 0.36);
      deltaStep = -dx / span;
    }

    setTravelTarget(targetT + deltaStep);
  });

  function finishPointer(e, canceled) {
    if (!dragState.active || e.pointerId !== dragState.pointerId) return;
    const wasDrag = dragState.isDrag;
    const movedT = targetT - dragState.startT;
    dragState.active = false;
    dragState.pointerId = null;

    try {
      canvasWrap.releasePointerCapture(e.pointerId);
    } catch (_) {}

    if (viewerOpen) return;

    if (wasDrag) {
      const bias = !canceled && Math.abs(movedT) > 0.12 ? Math.sign(movedT) : 0;
      snapToNearestStop(bias);
      renderer.domElement.style.cursor = 'grab';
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
      const diff = targetT - currentT;
      if (Math.abs(diff) < 0.0006 || prefersReducedMotion) {
        currentT = targetT;
      } else {
        const smooth = 1 - Math.exp(-9.5 * dt);
        currentT += diff * smooth;
        needsRender = true;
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
    const reservedApproach = clamp(currentT - (issueAngles.length - 1), 0, 1);
    const pose = solveCameraPose(focusTheta, reservedApproach, w, h);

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
      const angleVis = smoothstep(0.35, 0.55, toCam.normalize().dot(ex.worldNormal));
      ex.labelMesh.scale.setScalar(pose.isShortLandscape ? 1.35 : 1);
      const bounds = measureMeshScreenBounds(ex.labelMesh, camera, w, h);
      const edge = Math.min(bounds.leftMarginRatio, bounds.rightMarginRatio, bounds.minY / h, 1 - bounds.maxY / h);
      const sizeVis = smoothstep(68, 92, bounds.width);
      ex.labelMat.opacity = bounds.allInFront ? angleVis * sizeVis * smoothstep(0.02, 0.07, edge) : 0;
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
    return {
      viewport: { w, h },
      currentT,
      targetT,
      maxStop: MAX_STOP,
      viewerOpen,
      publishedCount: ISSUES.length,
      posterBounds: issue0 ? measureMeshScreenBounds(issue0.posterMesh, camera, w, h) : null,
      plaqueBounds: issue0 ? measureMeshScreenBounds(issue0.plaqueMesh, camera, w, h) : null,
      plaqueOpacity: issue0 ? issue0.plaqueMat.opacity : 0,
      reservedBounds: reserved0 ? measureMeshScreenBounds(reserved0.backplateMesh, camera, w, h) : null,
      reservedLabelOpacity: reserved0 && reserved0.labelMat ? reserved0.labelMat.opacity : 0,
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
