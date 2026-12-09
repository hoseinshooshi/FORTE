import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  ComputedOrthosis,
  OrthosisDesignState,
  Point2D,
  RegionKey,
} from '../types/orthosis';

interface Props {
  state: OrthosisDesignState;
  computed: ComputedOrthosis;
}

type ShellForm = 'formed' | 'flat';
type CameraPreset = 'iso' | 'top' | 'side';

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createProceduralSurfaceTexture(isSoftwareGl: boolean): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Subtle 3D-printed layer-line micro-texture (procedural, zero external URLs)
  for (let y = 0; y < size; y += 2) {
    const shade = 118 + Math.round(Math.sin(y * 0.7) * 10);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, size, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 12);
  if (!isSoftwareGl) {
    tex.anisotropy = 4;
  }
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.5
  );
  grad.addColorStop(0, 'rgba(27,43,41,0.34)');
  grad.addColorStop(0.6, 'rgba(27,43,41,0.12)');
  grad.addColorStop(1, 'rgba(27,43,41,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function polyToPath(poly: Point2D[], reverse = false): THREE.Path {
  const path = new THREE.Path();
  const pts = reverse ? [...poly].reverse() : poly;
  if (pts.length === 0) return path;
  path.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    path.lineTo(pts[i].x, pts[i].y);
  }
  path.closePath();
  return path;
}

function signedArea(poly: Point2D[]): number {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    s += a.x * b.y - b.x * a.y;
  }
  return s * 0.5;
}

function subdivideLongEdges(
  nonIndexedGeo: THREE.BufferGeometry,
  maxEdgeLen = 7.5,
  maxPasses = 4
): THREE.BufferGeometry {
  let src = nonIndexedGeo.attributes.position.array as Float32Array;
  const maxLenSq = maxEdgeLen * maxEdgeLen;

  for (let pass = 0; pass < maxPasses; pass++) {
    const out: number[] = [];
    let splitAny = false;

    for (let i = 0; i < src.length; i += 9) {
      const ax = src[i], ay = src[i + 1], az = src[i + 2];
      const bx = src[i + 3], by = src[i + 4], bz = src[i + 5];
      const cx = src[i + 6], cy = src[i + 7], cz = src[i + 8];

      const ab2 = (bx - ax) ** 2 + (by - ay) ** 2 + (bz - az) ** 2;
      const bc2 = (cx - bx) ** 2 + (cy - by) ** 2 + (cz - bz) ** 2;
      const ca2 = (ax - cx) ** 2 + (ay - cy) ** 2 + (az - cz) ** 2;

      const longest = Math.max(ab2, bc2, ca2);
      if (longest <= maxLenSq) {
        out.push(ax, ay, az, bx, by, bz, cx, cy, cz);
        continue;
      }

      splitAny = true;
      if (longest === ab2) {
        const mx = (ax + bx) * 0.5, my = (ay + by) * 0.5, mz = (az + bz) * 0.5;
        out.push(ax, ay, az, mx, my, mz, cx, cy, cz);
        out.push(mx, my, mz, bx, by, bz, cx, cy, cz);
      } else if (longest === bc2) {
        const mx = (bx + cx) * 0.5, my = (by + cy) * 0.5, mz = (bz + cz) * 0.5;
        out.push(ax, ay, az, bx, by, bz, mx, my, mz);
        out.push(ax, ay, az, mx, my, mz, cx, cy, cz);
      } else {
        const mx = (cx + ax) * 0.5, my = (cy + ay) * 0.5, mz = (cz + az) * 0.5;
        out.push(ax, ay, az, bx, by, bz, mx, my, mz);
        out.push(mx, my, mz, bx, by, bz, cx, cy, cz);
      }
    }

    src = new Float32Array(out);
    if (!splitAny) break;
  }

  const res = new THREE.BufferGeometry();
  res.setAttribute('position', new THREE.BufferAttribute(src, 3));
  return res;
}

function buildRegionExtrudedGeometry(
  regionPoly: Point2D[],
  holePolys: Point2D[][],
  thicknessMm: number,
  computed: ComputedOrthosis,
  state: OrthosisDesignState,
  shellForm: ShellForm
): THREE.BufferGeometry {
  if (regionPoly.length < 3) {
    return new THREE.BufferGeometry();
  }

  // Ensure CCW outer boundary for Three.js Shape
  const outer = signedArea(regionPoly) < 0 ? [...regionPoly].reverse() : regionPoly;
  const shape = new THREE.Shape();
  shape.moveTo(outer[0].x, outer[0].y);
  for (let i = 1; i < outer.length; i++) {
    shape.lineTo(outer[i].x, outer[i].y);
  }
  shape.closePath();

  // Add CW holes
  for (const hp of holePolys) {
    if (hp.length < 3) continue;
    const needReverse = signedArea(hp) > 0;
    shape.holes.push(polyToPath(hp, needReverse));
  }

  const rawExtrude = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.5, thicknessMm),
    steps: 1,
    bevelEnabled: true,
    bevelThickness: Math.min(0.28, thicknessMm * 0.12),
    bevelSize: 0.22,
    bevelSegments: 1,
    curveSegments: 14,
  });

  // Subdivide wide cap triangles before bending so formed shell curves smoothly without chord webs
  const nonIndexed = rawExtrude.index ? rawExtrude.toNonIndexed() : rawExtrude;
  if (nonIndexed !== rawExtrude) rawExtrude.dispose();
  const geo =
    shellForm === 'formed' ? subdivideLongEdges(nonIndexed, 7.5, 4) : nonIndexed;
  if (geo !== nonIndexed) nonIndexed.dispose();

  const pos = geo.attributes.position;
  const midY = (computed.bounds.minY + computed.bounds.maxY) * 0.5;
  const { yWrist, yForearmEnd } = computed.landmarks;
  const { wristCircumference, forearmCircumference } = state.measurements;
  const rWrist = wristCircumference / (2 * Math.PI);
  const rForearm = forearmCircumference / (2 * Math.PI);

  for (let i = 0; i < pos.count; i++) {
    const x2d = pos.getX(i);
    const y2d = pos.getY(i);
    const z2d = pos.getZ(i); // 0 .. thicknessMm

    if (shellForm === 'flat') {
      // Lay flat on drafting mat: X = x2d, Y = z2d (upward thickness), Z = y2d - midY
      pos.setXYZ(i, x2d, z2d, y2d - midY);
    } else {
      // Bend around dorsal/volar anatomical cylinder of local radius R(y)
      const t =
        y2d <= yWrist
          ? 0
          : Math.min(1, (y2d - yWrist) / Math.max(1, yForearmEnd - yWrist));
      const rLocal = rWrist + (rForearm - rWrist) * t;
      const theta = x2d / Math.max(18, rLocal);
      const rEff = rLocal + z2d;
      const wx = rEff * Math.sin(theta);
      const wy = rLocal * (1 - Math.cos(theta)) + z2d * Math.cos(theta) + 4;
      const wz = y2d - midY;
      pos.setXYZ(i, wx, wy, wz);
    }
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function pointInPolyLocal(x: number, y: number, poly: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x,
      yi = poly[i].y;
    const xj = poly[j].x,
      yj = poly[j].y;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

export function Orthosis3DView({ state, computed }: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [shellForm, setShellForm] = useState<ShellForm>('formed');
  const [preset, setPreset] = useState<CameraPreset>('iso');
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const stateRef = useRef({ state, computed, shellForm });
  stateRef.current = { state, computed, shellForm };

  const sceneCtxRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    orthosisGroup: THREE.Group;
    requestRender: () => void;
    cameraAnim: {
      active: boolean;
      targetPos: THREE.Vector3;
      targetLook: THREE.Vector3;
    };
    bumpTex: THREE.CanvasTexture;
  } | null>(null);

  // Initialize Three.js WebGLRenderer & studio scene ONCE
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(280, container.clientHeight);
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xe3e9e5);
    scene.fog = new THREE.Fog(0xe3e9e5, 580, 1250);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(38, width / height, 1, 2200);
    camera.position.set(345, 310, 395);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 80;
    controls.maxDistance = 1000;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.target.set(0, 12, 0);

    // Warm directional key light + cool Hemisphere fill + subtle rim light
    const hemi = new THREE.HemisphereLight(0xdff2ec, 0x8da099, 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff5e6, 1.55);
    keyLight.position.set(160, 260, 140);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -220;
      keyLight.shadow.camera.right = 220;
      keyLight.shadow.camera.top = 220;
      keyLight.shadow.camera.bottom = -220;
      keyLight.shadow.camera.near = 40;
      keyLight.shadow.camera.far = 700;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xc8dcf0, 0.6);
    rimLight.position.set(-180, 120, -160);
    scene.add(rimLight);

    // Drafting-mat studio surface + grid + soft contact shadow
    const tableGeo = new THREE.PlaneGeometry(1400, 1400);
    tableGeo.rotateX(-Math.PI / 2);
    const tableMat = new THREE.MeshStandardMaterial({
      color: 0xdde5e0,
      roughness: 0.92,
      metalness: 0.0,
    });
    const tableMesh = new THREE.Mesh(tableGeo, tableMat);
    tableMesh.position.y = -0.1;
    tableMesh.receiveShadow = !isSoftwareGl;
    scene.add(tableMesh);

    const grid = new THREE.GridHelper(600, 30, 0xb2c0b9, 0xcad4cf);
    grid.position.y = 0.05;
    scene.add(grid);

    const shadowTex = createContactShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(180, 380);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    });
    const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
    shadowDisc.position.y = 0.08;
    scene.add(shadowDisc);

    const orthosisGroup = new THREE.Group();
    scene.add(orthosisGroup);

    const bumpTex = createProceduralSurfaceTexture(isSoftwareGl);

    // On-demand render scheduler with software-WebGL afterDraw pacing
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;

    const cameraAnim = {
      active: false,
      targetPos: new THREE.Vector3().copy(camera.position),
      targetLook: new THREE.Vector3().copy(controls.target),
    };

    let lastTimeMs = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl.fenceSync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTimeMs) / 1000));
        lastTimeMs = now;

        if (cameraAnim.active) {
          if (isSoftwareGl) {
            camera.position.copy(cameraAnim.targetPos);
            controls.target.copy(cameraAnim.targetLook);
            cameraAnim.active = false;
          } else {
            const alpha = 1 - Math.exp(-8 * dt);
            camera.position.lerp(cameraAnim.targetPos, alpha);
            controls.target.lerp(cameraAnim.targetLook, alpha);
            if (
              camera.position.distanceTo(cameraAnim.targetPos) < 0.4 &&
              controls.target.distanceTo(cameraAnim.targetLook) < 0.4
            ) {
              camera.position.copy(cameraAnim.targetPos);
              controls.target.copy(cameraAnim.targetLook);
              cameraAnim.active = false;
            } else {
              renderDirty = true;
            }
          }
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    controls.addEventListener('start', () => {
      cameraAnim.active = false;
    });
    controls.addEventListener('change', requestRender);

    const resizeObserver = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect || rect.width < 10 || rect.height < 10) return;
      camera.aspect = rect.width / rect.height;
      camera.updateProjectionMatrix();
      renderer.setSize(rect.width, rect.height);
      requestRender();
    });
    resizeObserver.observe(container);

    sceneCtxRef.current = {
      scene,
      camera,
      controls,
      orthosisGroup,
      requestRender,
      cameraAnim,
      bumpTex,
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.dispose();
      tableGeo.dispose();
      tableMat.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      shadowTex.dispose();
      bumpTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneCtxRef.current = null;
    };
  }, []);

  // Rebuild 3D composite orthosis mesh whenever geometry, thicknesses, material, or shellForm changes
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;

    const { orthosisGroup, requestRender, bumpTex } = ctx;

    // Dispose previous children cleanly
    while (orthosisGroup.children.length > 0) {
      const child = orthosisGroup.children.pop()!;
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material?.dispose();
        }
      });
    }

    const baseColor = state.material === 'PLA' ? 0x6a4fb8 : 0x2e9a67;
    const regionColors: Record<RegionKey, number> = {
      forearm: baseColor,
      wrist: state.material === 'PLA' ? 0x5c42a6 : 0x27885a,
      palm: state.material === 'PLA' ? 0x7a5fc7 : 0x35ab73,
    };
    const regionRoughness: Record<RegionKey, number> = {
      forearm: state.material === 'PLA' ? 0.34 : 0.62,
      wrist: state.material === 'PLA' ? 0.28 : 0.52,
      palm: state.material === 'PLA' ? 0.36 : 0.68,
    };

    // Build all 3 anatomical region solids with true holes and true regional thicknesses
    (['forearm', 'wrist', 'palm'] as RegionKey[]).forEach((rk) => {
      const reg = computed.regions[rk];
      if (reg.polygon.length < 3) return;

      const regionHoles: Point2D[][] = [];
      // 1. This region's ventilation cutouts
      for (const h of reg.holes) {
        regionHoles.push(h.polygon);
      }
      // 2. Strap slots intersecting this region
      for (const s of computed.strapSlots) {
        if (s.cy >= reg.yStart - s.length * 0.5 && s.cy <= reg.yEnd + s.length * 0.5) {
          if (pointInPolyLocal(s.cx, s.cy, reg.polygon) || s.region === rk) {
            regionHoles.push(s.polygon);
          }
        }
      }
      // 3. Independent t-ellipse cutout if in palm or overlapping wrist
      if (
        computed.tEllipse.cy >= reg.yStart - computed.tEllipse.majorAxis * 0.5 &&
        computed.tEllipse.cy <= reg.yEnd + computed.tEllipse.majorAxis * 0.5
      ) {
        if (rk === 'palm' || rk === 'wrist') {
          regionHoles.push(computed.tEllipse.polygon);
        }
      }

      const geo = buildRegionExtrudedGeometry(
        reg.polygon,
        regionHoles,
        reg.thickness,
        computed,
        state,
        shellForm
      );

      const mat = new THREE.MeshPhysicalMaterial({
        color: regionColors[rk],
        roughness: regionRoughness[rk],
        metalness: 0.04,
        clearcoat: state.material === 'PLA' ? 0.45 : 0.12,
        clearcoatRoughness: 0.35,
        bumpMap: bumpTex,
        bumpScale: 0.18,
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.name = `region-${rk}`;
      orthosisGroup.add(mesh);
    });

    // Optional PLA wrist reinforcement layer
    if (state.plaInsertAtWrist && computed.regions.wrist.polygon.length >= 3) {
      const wristReg = computed.regions.wrist;
      const wristHoles: Point2D[][] = wristReg.holes.map((h) => h.polygon);
      for (const s of computed.strapSlots) {
        if (s.region === 'wrist') wristHoles.push(s.polygon);
      }
      const insertGeo = buildRegionExtrudedGeometry(
        wristReg.polygon,
        wristHoles,
        state.plaInsertThickness,
        computed,
        state,
        shellForm
      );
      // Offset insert slightly outward along +Y so it sits cleanly on top of wrist shell
      insertGeo.translate(0, wristReg.thickness + 0.15, 0);
      const insertMat = new THREE.MeshPhysicalMaterial({
        color: 0x6a4fb8,
        roughness: 0.25,
        metalness: 0.08,
        clearcoat: 0.55,
      });
      const insertMesh = new THREE.Mesh(insertGeo, insertMat);
      insertMesh.castShadow = true;
      insertMesh.name = 'pla-wrist-insert';
      orthosisGroup.add(insertMesh);
    }

    // Secondary detail: woven strap anchor loops wrapping the outer side of each slot
    const midY = (computed.bounds.minY + computed.bounds.maxY) * 0.5;
    const { yWrist, yForearmEnd } = computed.landmarks;
    const rWrist = state.measurements.wristCircumference / (2 * Math.PI);
    const rForearm = state.measurements.forearmCircumference / (2 * Math.PI);

    const strapMat = new THREE.MeshStandardMaterial({
      color: 0x3b315e,
      roughness: 0.78,
      metalness: 0.05,
    });

    computed.strapSlots.forEach((slot) => {
      const sy = slot.cy;
      const regThick = state.thickness[slot.region];
      const sign = slot.cx < 0 ? -1 : 1;
      const xStart = slot.cx - sign * 3;
      const xEnd = slot.cx + sign * 9;
      const pts: THREE.Vector3[] = [];
      const steps = 8;
      for (let i = 0; i <= steps; i++) {
        const x2d = xStart + (i / steps) * (xEnd - xStart);
        const zArch = Math.sin((i / steps) * Math.PI) * (regThick + 2.4);
        if (shellForm === 'flat') {
          pts.push(new THREE.Vector3(x2d, zArch + 0.3, sy - midY));
        } else {
          const t =
            sy <= yWrist
              ? 0
              : Math.min(1, (sy - yWrist) / Math.max(1, yForearmEnd - yWrist));
          const rLocal = rWrist + (rForearm - rWrist) * t;
          const theta = x2d / Math.max(18, rLocal);
          const rEff = rLocal + zArch;
          pts.push(
            new THREE.Vector3(
              rEff * Math.sin(theta),
              rLocal * (1 - Math.cos(theta)) + zArch * Math.cos(theta) + 4,
              sy - midY
            )
          );
        }
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const strapGeo = new THREE.TubeGeometry(curve, 10, 1.1, 6, false);
      const strapMesh = new THREE.Mesh(strapGeo, strapMat.clone());
      strapMesh.name = `strap-loop-${slot.strapIndex}-${slot.side}`;
      orthosisGroup.add(strapMesh);
    });
    strapMat.dispose();

    requestRender();
  }, [state, computed, shellForm]);

  const applyCameraPreset = (next: CameraPreset) => {
    setPreset(next);
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    if (next === 'iso') {
      ctx.cameraAnim.targetPos.set(345, 310, 395);
      ctx.cameraAnim.targetLook.set(0, 12, 0);
    } else if (next === 'top') {
      ctx.cameraAnim.targetPos.set(0, 560, 6);
      ctx.cameraAnim.targetLook.set(0, 10, 0);
    } else {
      ctx.cameraAnim.targetPos.set(420, 80, 0);
      ctx.cameraAnim.targetLook.set(0, 12, 0);
    }
    ctx.cameraAnim.active = true;
    ctx.requestRender();
  };

  return (
    <div className="cad-3d-wrap" data-testid="orthosis-3d-container">
      <div ref={mountRef} className="cad-3d-canvas" />
      <div className="cad-3d-badge">
        3D CAD · {state.material} · {shellForm === 'formed' ? 'Formed Shell' : 'Flat 3D'}
      </div>

      <div className="cad-3d-dock-wrap">
        <button
          type="button"
          className="cad-dock-toggle"
          onClick={() => setDockCollapsed((c) => !c)}
        >
          {dockCollapsed ? '▴ Show 3D controls' : '▾ Hide 3D controls'}
        </button>
        {!dockCollapsed && (
          <div className="cad-3d-dock" role="toolbar" aria-label="3D viewport controls">
            <div className="cad-dock-group">
              <button
                type="button"
                aria-pressed={shellForm === 'formed'}
                onClick={() => setShellForm('formed')}
              >
                Formed
              </button>
              <button
                type="button"
                aria-pressed={shellForm === 'flat'}
                onClick={() => setShellForm('flat')}
              >
                Flat 3D
              </button>
            </div>
            <div className="cad-dock-group">
              <button
                type="button"
                aria-pressed={preset === 'iso'}
                onClick={() => applyCameraPreset('iso')}
              >
                Iso
              </button>
              <button
                type="button"
                aria-pressed={preset === 'top'}
                onClick={() => applyCameraPreset('top')}
              >
                Top
              </button>
              <button
                type="button"
                aria-pressed={preset === 'side'}
                onClick={() => applyCameraPreset('side')}
              >
                Side
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
