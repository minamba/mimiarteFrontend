"""Build the editable pavilion and export its web decor with Blender in background mode."""
import json
import math
import random
import struct
import sys
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

OUT = Path(sys.argv[sys.argv.index("--") + 1])
OUT.mkdir(parents=True, exist_ok=True)
MATERIALS = Path(__file__).with_name("materials")
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
random.seed(31)


def export_decor(path):
    bpy.ops.export_scene.gltf(filepath=str(path), export_format="GLB",
                              export_cameras=True, export_lights=True, export_apply=True,
                              export_vertex_color="ACTIVE")
    # Lights improve the decor but its geometry and materials are still usable without them.
    glb = path.read_bytes()
    json_size = struct.unpack_from("<I", glb, 12)[0]
    model = json.loads(glb[20:20+json_size])
    required = [name for name in model.get("extensionsRequired", []) if name != "KHR_lights_punctual"]
    if required:
        model["extensionsRequired"] = required
    else:
        model.pop("extensionsRequired", None)
    chunk = json.dumps(model, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    chunk += b" " * (-len(chunk) % 4)
    binary = glb[20+json_size:]
    path.write_bytes(struct.pack("<4sIIII", b"glTF", 2, 20+len(chunk)+len(binary),
                                 len(chunk), 0x4E4F534A) + chunk + binary)


def batch_opaque_meshes():
    # Keep the source editable and preserve the object families used by web navigation.
    # Glass keeps its individual panels so transparency can be sorted from the camera.
    batches = {}
    for obj in scene.objects:
        family = obj.name.split("_", 1)[0]
        if obj.type != "MESH" or family not in {"WALL", "CEIL", "BENCH", "FLOOR", "PATIO"}:
            continue
        mat = obj.data.materials[0]
        if mat == glass:
            continue
        casts_shadow = family != "FLOOR" and not obj.name.startswith("PATIO_Gravier")
        batches.setdefault((family, mat.name, casts_shadow), []).append(obj)

    for objects in batches.values():
        if len(objects) < 2:
            continue
        bpy.ops.object.select_all(action="DESELECT")
        for obj in objects:
            obj.select_set(True)
        bpy.context.view_layer.objects.active = objects[0]
        bpy.ops.object.convert(target="MESH")
        bpy.ops.object.join()


def material(name, color, roughness=.65, alpha=1):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, alpha)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    shader = nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Alpha"].default_value = alpha
    return mat


def scanned_material(name, asset, roughness, normal_strength, mapped_roughness=False):
    mat = material(name, (.72,.65,.56), roughness)
    tree = mat.node_tree
    shader = tree.nodes.get("Principled BSDF")

    def texture(suffix, data=False):
        image = bpy.data.images.load(str(MATERIALS / f"{asset}_{suffix}.jpg"), check_existing=True)
        if data:
            image.colorspace_settings.name = "Non-Color"
        image.pack()
        tex = tree.nodes.new("ShaderNodeTexImage")
        tex.image = image
        return tex.outputs["Color"]

    tree.links.new(texture("diffuse"), shader.inputs["Base Color"])
    normal = tree.nodes.new("ShaderNodeNormalMap")
    normal.inputs["Strength"].default_value = normal_strength
    tree.links.new(texture("nor_gl", data=True), normal.inputs["Color"])
    tree.links.new(normal.outputs["Normal"], shader.inputs["Normal"])
    if mapped_roughness:
        tree.links.new(texture("rough", data=True), shader.inputs["Roughness"])
    return mat


oak = scanned_material("Chêne huilé", "oak_veneer_01", .45, .55, mapped_roughness=True)
lime = scanned_material("Enduit à la chaux", "beige_wall_001", .77, .44)
soffit = material("Plafond ivoire", (.81, .76, .68))
stone = scanned_material("Pierre beige adoucie", "marble_01", .58, .48, mapped_roughness=True)
grout = material("Joints pierre", (.57,.51,.43))
gravel = scanned_material("Gravier blond", "stadium_limestone_gravel_floor", .86, .65)
glass = material("Vitrage clair", (.58,.72,.81), .18, alpha=.065)
seal = material("Joints de vitrage", (.065,.05,.037))
fixture_rim = material("Bague des spots", (.43,.40,.34), .38)
fixture_lens = material("Lentille des spots", (.9,.78,.55), .32)
baffle = material("Fond des spots", (.08,.071,.056), .56)
frosted = material("Verre dépoli des niches", (.83,.88,.90), .51)
frosted_shader = frosted.node_tree.nodes.get("Principled BSDF")
frosted_shader.inputs["Emission Color"].default_value = (.58,.72,.86,1)
frosted_shader.inputs["Emission Strength"].default_value = .62
fixture_shader = fixture_lens.node_tree.nodes.get("Principled BSDF")
fixture_shader.inputs["Emission Color"].default_value = (.86,.69,.43,1)
fixture_shader.inputs["Emission Strength"].default_value = .7
bark = material("Écorce", (.31,.24,.15))
leaves = [material("Feuillage " + str(i), c) for i,c in enumerate(
    ((.22,.25,.085),(.31,.33,.13),(.36,.37,.18)))]
grass = [material("Graminées " + str(i), c) for i,c in enumerate(
    ((.36,.32,.13),(.49,.43,.23),(.59,.51,.28)))]

# Interior rectangles of photographed slabs, excluding joints already in the image.
SLAB_SAMPLES = [(30,12,340,201),(363,12,652,201),(676,12,990,201),
                (72,226,463,443),(487,226,699,443),(724,226,997,443),
                (14,468,300,688),(326,468,593,688),(618,468,922,688),
                (82,712,308,1008),(334,712,567,1008),(593,712,824,1008)]

R_IN, R_OUT, H = 8.6, 13.1, 3.65
BAYS = 11
ENDS = [-1.12 + i*2.24/BAYS for i in range(BAYS+1)]


def radial(r, a, z=0):
    return (r*math.sin(a), r*math.cos(a), z)


def mesh(name, vertices, faces, mat, uvs=None):
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], faces)
    data.update()
    uv = data.uv_layers.new()
    for poly in data.polygons:
        for index, coord in zip(poly.loop_indices, uvs or ((0,0),(1,0),(1,1),(0,1))):
            uv.data[index].uv = coord
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.data.materials.append(mat)
    return obj


def box(name, location, size, mat, angle=0, bevel=0):
    x,y,z = [v/2 for v in size]
    verts = [(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),
             (-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)]
    obj = mesh(name, verts, [(3,2,1,0),(4,5,6,7),(0,1,5,4),
                            (1,2,6,5),(2,3,7,6),(3,0,4,7)], mat)
    obj.location = location
    obj.rotation_euler.z = angle
    if mat in (oak, lime):
        offset = (random.random(), random.random())
        axes = sorted(range(3), key=lambda index: size[index], reverse=True)
        for polygon in obj.data.polygons:
            visible_axes = [index for index in axes if abs(polygon.normal[index]) < .5]
            v, u = visible_axes
            scale = (.62, 1.8) if mat == oak else (2.3, 3.0)
            for loop_index in polygon.loop_indices:
                co = verts[obj.data.loops[loop_index].vertex_index]
                obj.data.uv_layers.active.data[loop_index].uv = (
                    offset[0]+co[u]/scale[0], offset[1]+co[v]/scale[1])
    if bevel:
        mod = obj.modifiers.new("Arêtes adoucies", "BEVEL")
        mod.width = bevel
        mod.segments = 2
        obj.modifiers.new("Normales pondérées", "WEIGHTED_NORMAL")
    return obj


def chord(name, radius, a, b, low, high, depth, mat, bevel=0):
    p, q = (Vector(radial(radius, t, (low+high)/2)) for t in (a,b))
    return box(name, (p+q)/2, ((q-p).length, depth, high-low), mat,
               math.atan2(q.y-p.y, q.x-p.x), bevel)


def ring(name, inner, outer, a, b, z, mat, *, down=False, steps=1):
    verts = [radial(r, a+(b-a)*i/steps, z)
             for i in range(steps+1) for r in (inner,outer)]
    faces = [(2*i,2*i+1,2*i+3,2*i+2) for i in range(steps)]
    ordered = [f[::-1] for f in faces] if not down else faces
    if mat != stone:
        return mesh(name, verts, ordered, mat)
    left, top, right, bottom = random.choice(SLAB_SAMPLES)
    if random.random() < .5:
        left, right, top, bottom = right, left, bottom, top
    obj = mesh(name, verts, ordered, mat)
    for loop in obj.data.loops:
        along, across = divmod(loop.vertex_index, 2)
        obj.data.uv_layers.active.data[loop.index].uv = (
            (left+(right-left)*along/steps)/1024, 1-(top+(bottom-top)*across)/1024)
    return obj


def aim(obj, point):
    obj.rotation_euler = (Vector(point)-obj.location).to_track_quat("-Z","Y").to_euler()


def fixture(radius, angle):
    for diameter, height, elevation, mat in (
        (.105,.012,H-.006,fixture_rim),
        (.078,.008,H-.013,baffle),
        (.046,.006,H-.016,fixture_lens),
    ):
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=diameter/2, depth=height,
                                            location=radial(radius, angle, elevation))
        obj = bpy.context.object
        obj.name = "CEIL_Spot"
        obj.data.materials.append(mat)


def bake_contact_shadows():
    opaque = [obj for obj in scene.objects if obj.type == "MESH" and obj.name != "NAV_FLOOR"
              and obj.data.materials[0] != glass]
    points, faces = [], []
    depsgraph = bpy.context.evaluated_depsgraph_get()
    for obj in opaque:
        if obj.name.startswith(("PATIO_Feuille", "PATIO_Graminees")):
            continue
        evaluated = obj.evaluated_get(depsgraph)
        geometry = evaluated.to_mesh()
        start = len(points)
        points.extend(obj.matrix_world @ vertex.co for vertex in geometry.vertices)
        faces.extend(tuple(start + i for i in face.vertices) for face in geometry.polygons)
        evaluated.to_mesh_clear()
    bvh = BVHTree.FromPolygons(points, faces)
    samples = 14
    directions = []
    for i in range(samples):
        radius = math.sqrt((i+.5)/samples)
        angle = i*2.39996323
        directions.append(Vector((radius*math.cos(angle),radius*math.sin(angle),math.sqrt(1-radius*radius))))
    for obj in opaque:
        geometry = obj.data
        if obj.name.startswith(("WALL_Enduit", "WALL_Fond_niche", "WALL_Pilastre",
                                "WALL_Tableau_niche", "CEIL_Plafond", "FLOOR_Dalle")):
            bm = bmesh.new()
            bm.from_mesh(geometry)
            cuts = 1 if obj.name.startswith("FLOOR_") else 5
            bmesh.ops.subdivide_edges(bm, edges=list(bm.edges), cuts=cuts, use_grid_fill=True)
            bm.to_mesh(geometry)
            bm.free()
        colors = geometry.color_attributes.new(name="Contact", type="BYTE_COLOR", domain="CORNER")
        geometry.color_attributes.active_color = colors
        cached = {}
        for polygon in geometry.polygons:
            for index in polygon.loop_indices:
                vertex = geometry.vertices[geometry.loops[index].vertex_index]
                local_normal = vertex.normal if polygon.use_smooth else polygon.normal
                normal = (obj.matrix_world.to_3x3() @ local_normal).normalized()
                key = (vertex.index, tuple(round(v,3) for v in normal))
                if key not in cached:
                    origin = obj.matrix_world @ vertex.co + normal*.012
                    rotation = Vector((0,0,1)).rotation_difference(normal)
                    shade = 0.0
                    for direction in directions:
                        _, _, _, distance = bvh.ray_cast(origin, rotation @ direction, .77)
                        if distance is not None:
                            shade += (1-distance/.77)**1.4
                    cached[key] = 1-.48*shade/samples
                value = cached[key]
                colors.data[index].color = (value,value,value,1)


def empty(name, loc, rotation=0):
    obj = bpy.data.objects.new(name, None)
    scene.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler.z = rotation
    return obj


def light(name, kind, loc, target, power, color):
    data = bpy.data.lights.new(name, kind)
    data.energy = power
    data.color = color
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.location = loc
    aim(obj,target)
    return data


empty("RENDER_PAVILLON", (0,0,0))
mesh("NAV_FLOOR", [(-13,-3,0),(13,-3,0),(13,14,0),(-13,14,0)], [(0,1,2,3)], grout)
ring("FLOOR_Sous_couche", R_IN-.35,R_OUT+.65,*[ENDS[0],ENDS[-1]],-.008,grout,steps=BAYS)
court = box("PATIO_Gravier", (0,2,-.18), (42,42,.27), gravel)
for loop in court.data.uv_layers.active.data:
    loop.uv *= 30
for i in range(9):
    box("PATIO_Pas_calcaire", (0,2.1+i*.73,-.037), (1.43,.57,.077), stone, bevel=.009)

for row in range(8):
    inner = R_IN-.21 + row*.68
    cuts = [ENDS[0],*(ENDS[0]+(i+(.5 if row%2 else 1))*2.24/26
                     for i in range(26) if i+(.5 if row%2 else 1)<26), ENDS[-1]]
    for a,b in zip(cuts,cuts[1:]):
        ring("FLOOR_Dalle",inner+.0015,inner+(.48 if row == 7 else .6785),
             a+.00013,b-.00013,0,stone,steps=4)

ring("CEIL_Plafond", R_IN-.96,R_OUT+.55,ENDS[0],ENDS[-1],H,soffit,down=True,steps=66)
ring("CEIL_Toiture", R_IN-.96,R_OUT+.55,ENDS[0],ENDS[-1],H+.22,soffit,steps=66)
for i in range(66):
    a=ENDS[0]+2.24*i/66
    chord("CEIL_Bandeau",R_IN-.96,a,a+2.24/66,H-.035,H+.22,.11,soffit)

for i in range(23):
    a=ENDS[0]+2.24*i/22
    box("CEIL_Solive", radial((R_IN+R_OUT-.9)/2,a,H-.095),
        (R_OUT-R_IN+.96,.115,.22),oak,math.pi/2-a,.007)

for i,a in enumerate(ENDS):
    box("WALL_Pilastre",radial(R_OUT-.11,a,H/2),(.18,.34,H),lime,-a,.008)
    box("WALL_Montant",radial(R_IN,a,H/2),(.095,.14,H),oak,-a,.005)
    box("WALL_Parclose",radial(R_IN+.064,a,H/2),(.119,.041,H),oak,-a,.003)
    box("WALL_Joint_vertical",radial(R_IN+.043,a,H/2),(.133,.015,H),seal,-a,.002)

for i,(a,b) in enumerate(zip(ENDS,ENDS[1:])):
    mid=(a+b)/2
    chord("CEIL_Imposte", R_IN,a,b,3.38,H,.19,oak)
    chord("WALL_Traverse", R_IN,a,b,2.28,2.36,.115,oak,.004)
    chord("WALL_Verre_haut", R_IN,a+.004,b-.004,2.36,3.38,.009,glass)
    chord("WALL_Joint_imposte",R_IN+.023,a,b,2.355,2.371,.024,seal)
    if i != 5:
        chord("WALL_Seuil", R_IN,a,b,.005,.044,.11,oak)
        chord("WALL_Verre_bas",R_IN,a+.005,b-.005,.044,2.28,.009,glass)
        chord("WALL_Joint_seuil",R_IN+.023,a,b,.042,.054,.024,seal)
    else:
        hinge=Vector(radial(R_IN,b)); hinge.z=0
        # The hinged leaf sits at the right jamb, open toward the courtyard.
        x,y,_=hinge
        box("WALL_Porte_vitre",(x,y-.77,1.15),(.021,1.50,2.15),glass)
        for y_edge in (y-.022,y-1.54):
            box("WALL_Porte_chant",(x,y_edge,1.15),(.074,.073,2.29),oak,bevel=.004)
        for z in (.055,2.245):
            box("WALL_Porte_traverse",(x,y-.77,z),(.074,1.54,.09),oak,bevel=.004)
        box("WALL_Poignee",(x-.049,y-1.39,1.03),(.13,.22,.025),seal,bevel=.008)

    if i in (0, 5, 10):
        back = R_OUT+.44
        chord("WALL_Fond_niche",back,a,b,.0,H,.15,lime,.008)
        chord("WALL_Linteau",R_OUT,a,b,H-.13 if i==5 else 2.26,H,.24,lime,.008)
        for edge in (a,b):
            box("WALL_Tableau_niche",radial((R_OUT+back)/2,edge,H/2),(.15,.55,H),lime,-edge)
    else:
        back=R_OUT
        chord("WALL_Enduit",back,a,b,0,H,.23,lime,.008)
    if i in (0,10):
        box("BENCH_Assise",radial(R_OUT+.04,mid,.46),(2.36,.55,.09),oak,-mid,.021)
        box("BENCH_Dossier",radial(R_OUT+.25,mid,.65),(2.36,.075,.36),oak,-mid,.013)
        box("WALL_Joint_fente",radial(R_OUT+.29,mid,1.52),(.19,.012,1.42),seal,-mid)
        box("WALL_Fente",radial(R_OUT+.281,mid,1.52),(.168,.009,1.4),frosted,-mid)
    else:
        radius=back*math.cos((b-a)/2)-(.14 if i!=5 else .10)
        loc=radial(radius,mid,1.57)
        slot = "SIGNATURE" if i==5 else f"{i:02d}"
        empty("ART_"+slot,loc,math.pi-mid)
        fixture_angle = mid + .018
        lamp_radius = back - (.82 if i==5 else 1.22)
        fixture(lamp_radius,fixture_angle)
        target = (loc[0], loc[1], loc[2]+.32)
        spot=light("L_Accrochage_"+slot,"SPOT",radial(lamp_radius,fixture_angle,H-.028),target,106,(1,.85,.66))
        spot.spot_size=math.radians(65)
        spot.spot_blend=.77
        spot.shadow_soft_size=.18

for a in (ENDS[0],ENDS[-1]):
    box("WALL_Pignon",radial((R_IN+R_OUT)/2,a,H/2),(.24,R_OUT-R_IN+.5,H),lime,-a,.009)

# Carved oak bench with a flatter seat and an inset footprint.
profiles = [(.012,.72),(.025,.83),(.07,.92),(.15,.98),(.25,1),(.34,.98),
            (.402,.90),(.429,.79),(.435,.62),(.438,.30)]
segments = 64
vertices = []
for z, scale in profiles:
    for i in range(segments):
        a = i*math.tau/segments
        x = math.copysign(abs(math.cos(a))**.64, math.cos(a))
        y = math.copysign(abs(math.sin(a))**.78, math.sin(a))
        vertices.append((.87*x*scale,.35*y*scale*(1+.11*x)+.025*x*x,z))
faces = [tuple(reversed(range(segments)))]
for row in range(len(profiles)-1):
    for i in range(segments):
        j = (i+1)%segments
        faces.append((row*segments+i,row*segments+j,(row+1)*segments+j,(row+1)*segments+i))
faces.append(tuple(range((len(profiles)-1)*segments,len(vertices))))
bench=mesh("BENCH_Galet",vertices,faces,oak)
bench.location=(1.87,10.06,0)
bench.rotation_euler.z=-.20
for face in bench.data.polygons:
    face.use_smooth=True
    for index in face.loop_indices:
        x,y,z = vertices[bench.data.loops[index].vertex_index]
        bench.data.uv_layers.active.data[index].uv = (.46+(y+.16*z)/.75,.5+x/1.82)

# Courtyard planting, grouped by material to keep the web export light.
for cluster in range(3):
    cx,cy=((-3.9,6.6),(4.5,6.6),(-2.2,3.0))[cluster]
    for i in range(4):
        angle=i*1.5
        stone_obj=box("PATIO_Bloc",(cx+.85*math.cos(angle),cy+.48*math.sin(angle),.10),
            (random.uniform(.39,.73),.39,random.uniform(.25,.37)),stone,angle,.064)
        stone_obj.rotation_euler.x=random.uniform(-.13,.13)
    for k, mat in enumerate(grass):
        verts, faces=[],[]
        for i in range(112):
            x,y=cx+random.gauss(0,.52),cy+random.gauss(0,.29)
            a=random.uniform(0,math.tau)
            h=random.uniform(.25,.64)
            dx,dy=math.cos(a),math.sin(a)
            j=len(verts)
            verts.extend([(x-.009*dy,y+.009*dx,-.02),(x+.009*dy,y-.009*dx,-.02),
                          (x+.12*dx,y+.12*dy,h*.77),(x+.27*dx,y+.27*dy,h)])
            faces.append((j,j+1,j+2,j+3))
        mesh("PATIO_Graminees",verts,faces,mat)

def branch(p,q,width):
    direction=Vector(q)-Vector(p)
    bpy.ops.mesh.primitive_cone_add(vertices=8,radius1=width,radius2=width*.32,
                                   depth=direction.length,location=(Vector(p)+Vector(q))/2)
    obj=bpy.context.object
    obj.name="PATIO_Branche"
    obj.rotation_euler=direction.to_track_quat("Z","Y").to_euler()
    obj.data.materials.append(bark)

branch((4.55,6.5,-.05),(4.7,6.47,3.05),.10)
for k,mat in enumerate(leaves):
    verts,faces=[],[]
    for i in range(5):
        a=(i*3+k)*2.399
        end=(4.70+1.11*math.cos(a),6.47+.96*math.sin(a),2.88+random.random()*1.25)
        branch((4.65,6.5,1.2+i*.27),end,.04)
        for j in range(95):
            x,y,z=(v+random.gauss(0,.30) for v in end)
            az=random.random()*math.tau
            dx,dy=math.cos(az)*.068,math.sin(az)*.068
            n=len(verts)
            verts.extend([(x-dx,y-dy,z-.052),(x-dy,y+dx,z),
                          (x+dx,y+dy,z+.046),(x+dy,y-dx,z)])
            faces.append((n,n+1,n+2,n+3))
    mesh("PATIO_Feuille",verts,faces,mat)

def camera(name, loc, target, fov):
    data=bpy.data.cameras.new(name)
    data.sensor_fit="VERTICAL"
    data.lens=data.sensor_height/(2*math.tan(math.radians(fov)/2))
    obj=bpy.data.objects.new(name,data)
    scene.collection.objects.link(obj)
    obj.location=loc
    aim(obj,target)
    return obj


scene.camera=camera("CAM_ARRIVEE",(0,1.82,1.65),(0,9.5,1.91),47)
camera("CAM_GALERIE",radial(10.3,-.89,1.65),radial(11.9,-.05,1.62),50)
camera("CAM_SIGNATURE",(0,8.48,1.67),(0,13.3,1.67),55)
sun=light("L_Soleil","SUN",(-6,1,10),(0,11,0),3.12,(1,.90,.76))
sun.angle=math.radians(1.6)
world=bpy.data.worlds.new("Ciel clair")
scene.world=world
world.use_nodes=True
world.node_tree.nodes["Background"].inputs[0].default_value=(.43,.60,.82,1)
world.node_tree.nodes["Background"].inputs[1].default_value=.82
scene.view_settings.view_transform="AgX"
scene.view_settings.exposure=.5
scene.render.engine="CYCLES"
scene.cycles.samples=24
scene.cycles.use_denoising=True
scene.render.resolution_x=1200
scene.render.resolution_y=800
scene.render.resolution_percentage=100

nav=bpy.data.objects["NAV_FLOOR"]
nav.hide_render=True
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/"pavillon-chene.blend"))
bake_contact_shadows()
batch_opaque_meshes()
export_decor(OUT/"pavillon-chene.glb")
if "--preview" in sys.argv:
    scene.render.resolution_percentage=70
    for name in ("ARRIVEE","GALERIE","SIGNATURE"):
        scene.camera=bpy.data.objects["CAM_"+name]
        scene.render.filepath=str(OUT/(name.lower()+".png"))
        bpy.ops.render.render(write_still=True)

