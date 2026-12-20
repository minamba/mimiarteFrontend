import { Box3, CubeCamera, CylinderGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Raycaster, LinearMipmapLinearFilter, RepeatWrapping, TextureLoader, Vector3, WebGLCubeRenderTarget } from 'three';
import stoneUrl from './travertine-color.jpg';
import floorUrl from './honed-stone.jpg';
import floorNormalUrl from './honed-stone-normal.jpg';
import grainUrl from './mineral-grain.jpg';
import oakUrl from './bench-oak.jpg';

// Position in metres keeps the sediment layers continuous at corners and the pores
// consistent in scale across the low-resolution baked room atlases.
const wall = `
  vec2 uv = vec2(dot(sitePosition.xz, vec2(.37, .49)), sitePosition.y * 1.65);
  float sweep = texture2D(mineral, uv * .27).r - .63;
  uv.y += sweep * .24;
  float sediment = texture2D(mineral, uv).g - .60;
  float seam = texture2D(mineral, uv * vec2(.63, 2.71) + .43).g - .60;
  vec3 pore = texture2D(grain, uv * vec2(5., 1.2)).xyz * 2. - 1.;
  float relief = clamp(dot(pore.xy, vec2(-.37,.78)), -.28, .28);
  diffuseColor.rgb *= vec3(1.23,1.065,.90) * clamp(1. + 2.05*sediment + .75*seam + relief, .52, 1.48);
`;

const slab = `
  // The scan includes its own staggered joints. One repeat spans four courses.
  vec2 uv = sitePosition.xz / vec2(3.2, 2.4);
  vec3 scan = texture2D(floorStone, uv).rgb;
  float stoneTone = dot(scan, vec3(.24,.60,.16)) - .61;
  float cloud = texture2D(mineral, sitePosition.xz * .19).g - .60;
  vec2 surfaceSlope = texture2D(floorNormal, uv).rg * 2. - 1.;
  float edgeLight = clamp(dot(surfaceSlope, vec2(-.45,.82)), -.16, .16);
  vec3 ivory = vec3(.65,.49,.33);
  diffuseColor.rgb = ivory * (1. + 1.65 * stoneTone + .18 * cloud + edgeLight);

`;

const wood = `
  vec2 uv = vec2(sitePosition.y + dot(sitePosition.xz, benchAcross), dot(sitePosition.xz, benchAxis));
  vec3 oakColor = texture2D(oak, uv * vec2(1.05,.34)).rgb;
  vec3 timber = pow(oakColor, vec3(2.2)) * vec3(1.03,.86,.68);
  diffuseColor.rgb = mix(diffuseColor.rgb, timber, .82);
`;

// The imported lightmaps contain the silhouettes of two plaster backing panels.
// Rebuild the finish locally in world space so different print formats can share the wall.
const recoverWall = `
  float repairWeight = 0.;
  for (int i = 0; i < PANEL_COUNT; ++i) {
    vec3 outside = max(max(panelMin[i] - sitePosition, sitePosition - panelMax[i]), 0.);
    repairWeight = max(repairWeight, 1. - smoothstep(.10,.82,length(outside)));
  }
  float layers = clamp(1. + 2.7*sediment + .81*seam + .83*relief,.53,1.42);
  vec3 clay = max(diffuseColor.rgb * .090, vec3(.022,.014,.009) * layers);
  float floorBounce = .82 + .18*smoothstep(0.,1.4,sitePosition.y);
  vec3 accent = vec3(1.) + vec3(.74,.49,.25)*wash;
  outgoingLight = mix(outgoingLight, clay*floorBounce*accent, repairWeight);
`;

const sheen = `
  vec3 ray = reflect(normalize(sitePosition-cameraPosition), vec3(0.,1.,0.));
  vec3 safeRay = mix(vec3(.0001), ray, greaterThan(abs(ray),vec3(.0001)));
  vec3 travel = max((probeMin-sitePosition)/safeRay,(probeMax-sitePosition)/safeRay);
  float hit = max(0., min(travel.x,min(travel.y,travel.z)));
  vec3 direction = sitePosition + ray * hit - probeCentre;
  vec3 reflection = textureCubeLodEXT(roomReflection, direction, 4.3 + .8 * stoneTone).rgb;
  float fresnel = .018 + .065*pow(1.-clamp(ray.y,0.,1.),3.);
  outgoingLight = mix(outgoingLight,reflection,fresnel);
`;

// Place compact adjustable spots against the actual ceiling over each hanging.
function installSpots(root, anchors, ceilings) {
  const up = new Vector3(0, 1, 0);
  const ray = new Raycaster();
  const stems = [];
  const lamps = [];
  const lenses = [];
  const transform = (position, axis, radius, height) => new Matrix4().compose(position,
    new Quaternion().setFromUnitVectors(up, axis), new Vector3(radius, height, radius));
  for (const slot of anchors) {
    const target = slot.getWorldPosition(new Vector3());
    const face = new Vector3(0, 0, -1).transformDirection(slot.matrixWorld);
    ray.set(target.clone().addScaledVector(face, 1.45), up);
    const hit = ray.intersectObjects(ceilings, false)[0];
    if (!hit) continue;
    const mount = hit.point.clone().addScaledVector(up, -.04);
    const aim = target.clone().sub(mount).normalize();
    const pivot = mount.clone().addScaledVector(up, -.085);
    stems.push(transform(mount, up, .035, .10));
    lamps.push(transform(pivot.clone().addScaledVector(aim, .07), aim, .063, .17));
    lenses.push(transform(pivot.clone().addScaledVector(aim, .157), aim, .050, .006));
  }
  const cylinder = new CylinderGeometry(1, 1, 1, 20);
  const pieces = [];
  for (const [poses, color] of [[stems,'#50463a'], [lamps,'#514639'], [lenses,'#fff0ce']]) {
    if (!poses.length) continue;
    const mesh = new InstancedMesh(cylinder, new MeshBasicMaterial({ color, toneMapped:false }), poses.length);
    poses.forEach((pose,i) => mesh.setMatrixAt(i,pose));
    mesh.instanceMatrix.needsUpdate = true;
    root.add(mesh);
    pieces.push(mesh);
  }
  return () => {
    pieces.forEach(mesh => { root.remove(mesh); mesh.dispose(); mesh.material.dispose(); });
    cylinder.dispose();
  };
}

export function finishMineralGallery(root, gl, scene, invalidate) {
  const finishes = new Map();
  const hangings = [];
  const anchors = [];
  const ceilings = [];
  const panels = [];
  const panelBounds = [];
  let hallFloor;
  root.updateMatrixWorld(true);
  root.traverse(node => {
    if (node.name.startsWith('WALL_CIMAISE_')) {
      panels.push(node);
      panelBounds.push(new Box3().setFromObject(node));
    }
    if (node.name.startsWith('CEIL_') && node.isMesh) ceilings.push(node);
    if (node.name.startsWith('ART_')) {
      hangings.push(node.getWorldPosition(new Vector3()));
      anchors.push(node);
    }
    for (const m of [node.material].flat()) {
      if (!m) continue;
      if (/_PISE_/.test(m.name)) {
        finishes.set(m,{ body:wall });
      }
      if (m.name.includes('_SOL_TERRAZZO_ALLUVIAL')) {
        finishes.set(m,{ body:slab });
        if (m.name.includes('_HALL_')) hallFloor = node;
      }
      if (m.name.includes('_OAK_VENEER_')) {
        const size = new Box3().setFromObject(node).getSize(new Vector3());
        const alongX = size.x >= size.z;
        finishes.set(m,{ body:wood, axis:alongX ? [1,0] : [0,1], across:alongX ? [0,1] : [1,0] });
      }
    }
  });
  const removeSpots = installSpots(root, anchors, ceilings);
  let active = true;
  let probe;
  const loader = new TextureLoader();
  const textures = [];
  function load(url) {
    return new Promise((resolve,reject) => {
      const t = loader.load(url, resolve, undefined, reject);
      t.wrapS = t.wrapT = RepeatWrapping;
      t.anisotropy = Math.min(8,gl.capabilities.getMaxAnisotropy());
      textures.push(t);
    });
  }
  Promise.all([load(stoneUrl),load(grainUrl),load(oakUrl),load(floorUrl),load(floorNormalUrl)]).then(([mineral,grain,oak,floorStone,floorNormal]) => {
    if (!active) return;
    panels.forEach(panel => { panel.visible = false; });
    let bounds, centre;
    if (hallFloor) {
      bounds = new Box3().setFromObject(hallFloor);
      const ceiling = root.getObjectByName('CEIL_R1_HALL_PLAFOND_CHAUX');
      if (ceiling) bounds.expandByObject(ceiling);
      centre = bounds.getCenter(new Vector3());
      centre.y = bounds.min.y + 1.25;
      probe = new WebGLCubeRenderTarget(128,{ generateMipmaps:true,minFilter:LinearMipmapLinearFilter });
      const camera = new CubeCamera(.1,75,probe);
      camera.position.copy(centre);
      camera.update(gl,scene);
    }
    for (const [material,{ body,axis,across }] of finishes) {
      const reflection = Boolean(probe && material === hallFloor.material);
      const litWall = body === wall && hangings.length > 0;
      const repair = litWall && panelBounds.length && /_HALL_|_LAISSES_/.test(material.name);
      const wallFinish = repair ? recoverWall.replace('PANEL_COUNT', panelBounds.length) : '';
      material.customProgramCacheKey = () => ['gallery',material.name,hangings.length,reflection].join('-');
      material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms,{
          panelMin:{value:panelBounds.map(b => b.min)}, panelMax:{value:panelBounds.map(b => b.max)},
          floorNormal:{ value:floorNormal }, floorStone:{ value:floorStone }, mineral:{ value:mineral }, grain:{ value:grain }, oak:{ value:oak },
          benchAxis:{ value:axis }, benchAcross:{ value:across }, hangings:{ value:hangings },
        });
        if (reflection) Object.assign(shader.uniforms,{
          roomReflection:{ value:probe.texture },probeCentre:{ value:centre },
          probeMin:{ value:bounds.min },probeMax:{ value:bounds.max },
        });
        shader.vertexShader = 'varying vec3 sitePosition;\n' + shader.vertexShader.replace(
          '#include <begin_vertex>','#include <begin_vertex>\n sitePosition=(modelMatrix*vec4(transformed,1.)).xyz;');
        const wash = litWall ? `
          float wash=0.;
          for(int i=0;i<${hangings.length};++i){
            vec3 delta=sitePosition-hangings[i]-vec3(0.,.65,0.);
            wash=max(wash,exp(-dot(delta.xz,delta.xz)*1.95-delta.y*delta.y*1.12));
          }
          diffuseColor.rgb *= 1. + vec3(.55,.38,.20)*wash;
        ` : '';
        shader.fragmentShader = `
          varying vec3 sitePosition;
          uniform sampler2D mineral,grain,oak,floorStone,floorNormal;
          uniform vec2 benchAxis,benchAcross;
          ${repair ? 'uniform vec3 panelMin['+panelBounds.length+'],panelMax['+panelBounds.length+'];' : ''}
          ${litWall ? 'uniform vec3 hangings['+hangings.length+'];' : ''}
          ${reflection ? 'uniform samplerCube roomReflection; uniform vec3 probeMin,probeMax,probeCentre;' : ''}
        ` + shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n'+body+wash)
          .replace('#include <opaque_fragment>',(reflection ? sheen : wallFinish)+'\n#include <opaque_fragment>');
      };
      material.needsUpdate = true;
    }
    invalidate();
  }).catch(error => {
    if (active) console.warn('[exposition] Finition minérale indisponible',error);
  });
  return () => { active=false; removeSpots(); panels.forEach(panel => { panel.visible = true; }); textures.forEach(texture=>texture.dispose()); probe?.dispose(); };
}
