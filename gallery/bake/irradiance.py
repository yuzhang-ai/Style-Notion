"""Bake world-locked lighting for all 70 bays. Run from repository root.

node gallery/bake/export.mjs <scratch-prefix>
python gallery/bake/irradiance.py <scratch-prefix> [--draft]
Python dependencies: embreex 4.4, numpy, scipy, Pillow. Output stores square
roots of linear irradiance in R/B, unoccluded hemisphere fraction in G.
"""
from pathlib import Path
import sys
import json
import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image
from embreex.rtcore_scene import EmbreeScene
from embreex.mesh_construction import TriangleMesh

prefix = sys.argv[1]
layout = json.loads(Path(prefix + '.json').read_text())
R = layout['R']
draft = '--draft' in sys.argv
w, h = (4096, 80) if draft else (8192, 160)
scene = EmbreeScene()
tri = np.fromfile(prefix + '.bin', dtype='f').reshape(-1, 3, 3)
mesh = TriangleMesh(scene, tri)
print(len(tri), 'triangles', flush=True)
lights = np.asarray(layout['lights'], dtype='f')
out = Path('assets/baked')
rng = np.random.default_rng(824)

def distance(o, d):
    return scene.run(o, np.ascontiguousarray(d, dtype='f'), query='DISTANCE')

def illuminate(name, start, stop):
    x, v = np.meshgrid((np.arange(start, stop, dtype='f')+.5)*300/w-12,
                       (np.arange(h, dtype='f')+.5)/h)
    x = x.ravel()
    v = v.ravel()
    side = {'outer':1, 'inner':-1, 'floor':0}[name]
    u = np.full_like(x, side*2.194) if side else (v-.5)*4.4
    y = v*5.15 if side else np.full_like(x, .005)
    c, s = np.cos(x/R), np.sin(x/R)
    radial = np.column_stack((c, np.zeros_like(c), -s))
    tangent = np.column_stack((-s, np.zeros_like(c), -c))
    up = np.array([0, 1, 0], dtype='f')
    o = radial*(R+u[:,None]) + y[:,None]*up
    normal, across = (-side*radial, up) if side else (up, radial)
    ao = np.zeros_like(x)
    count = 10 if draft else 40
    spin = rng.random(len(x), dtype='f')*6.283185
    for i in range(count):
        phi = spin+i*2.39996323
        b = (i+.5)/count
        a = np.float32(np.sqrt(b))
        d = a*np.cos(phi[:,None])*across + a*np.sin(phi[:,None])*tangent + np.float32(np.sqrt(1-b))*normal
        t = distance(o, d)
        ao += np.minimum(t/(t+.35), 1.) / count
    # Integrate the nearest pair of track lights and the diffusing skylight.
    spots = np.zeros_like(x)
    daylight = np.zeros_like(x)
    j = np.searchsorted(sorted_lights[:,0], x)
    for slot in (-2,-1,0,1):
        q, sign = sorted_lights[np.clip(j+slot,0,len(lights)-1)].T
        a = q/R
        dx = x-q
        dy = 4.9-y
        du = u-sign*.96
        d2 = dx*dx+dy*dy+du*du
        # Beam profile of a wall washer with a broad spill outside its cone.
        cos = (.422*du*sign+.906*dy) / np.sqrt(d2)
        incident = (2.2-side*sign*.96 if side else dy)/np.sqrt(d2)
        strength = incident*(17*np.maximum(cos,0)**7+1.55)/np.maximum(d2,1.7)
        light = np.column_stack(((R+sign*.96)*np.cos(a),np.full_like(a,4.9),-(R+sign*.96)*np.sin(a)))
        for k in range(2 if draft else 5):
            jitter = (rng.random(o.shape, dtype='f')-.5)*.23
            spots += strength*(distance(o, light+jitter-o)>.999)/(2 if draft else 5)
    for i in range(4 if draft else 16):
        q = (x + (rng.random(len(x),dtype='f')-.5)*3.85)/R
        r = R + (rng.random(len(x),dtype='f')-.5)*1.48
        skylight = np.column_stack((np.cos(q)*r, np.full_like(r,5.12), -np.sin(q)*r))
        daylight += (distance(o, skylight-o)>.999)/(4 if draft else 16)
    return np.stack((np.sqrt(spots/3.4), ao, daylight),axis=-1).reshape(h,stop-start,3)

sorted_lights = lights[lights[:,0].argsort()]
for name in ['floor','outer','inner']:
    image = np.concatenate([illuminate(name,i,i+512) for i in range(0,w,512)],axis=1)
    for k, radius in enumerate([.84,1.02,2.25]):
        image[:,:,k] = gaussian_filter(image[:,:,k],radius)
    data = (image[::-1].clip(0,1)*255+.5).astype(np.uint8)
    Image.fromarray(data).save(out/('gallery_'+name+'.png'),compress_level=8)
    print(name, w, h, flush=True)
