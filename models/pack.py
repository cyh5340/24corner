"""Write the cast images as WebP and the TripoSR mesh buffers into cast.js."""
import base64, io, json, struct
from pathlib import Path
from PIL import Image
root = Path(__file__).parent

def webp(data, name):
    """Save PNG bytes as quality-85 WebP next to this script and return its URL from index.html."""
    im = Image.open(io.BytesIO(data))
    alpha = im.mode in ('RGBA', 'LA', 'P')
    # exact keeps the colour under transparent pixels, so cut-out edges do not pick up halos when filtered
    im.save(root/(name+'.webp'), 'WEBP', quality=85, method=6, exact=alpha)
    return 'models/'+name+'.webp'

def encode(data):
    return base64.b64encode(data).decode('ascii')

def pack(name):
    glb=(root/(name+'.glb')).read_bytes()
    length=struct.unpack_from('<I',glb,12)[0]
    info=json.loads(glb[20:20+length])
    def view(i):
        data=info['bufferViews'][i]
        start=28+length+data.get('byteOffset',0)
        return glb[start:start+data['byteLength']]
    def field(i):
        return encode(view(info['accessors'][i]['bufferView']))
    m=info['meshes'][0]['primitives'][0]
    return dict(index=field(m['indices']),position=field(m['attributes']['POSITION']),
                uv=field(m['attributes']['TEXCOORD_0']),
                texture=webp(view(info['images'][0]['bufferView']),name+'-skin'),
                front=webp((root/(name+'.png')).read_bytes(),name+'-front'))

data={name:pack(name) for name in ('shopper','denim') if (root/(name+'.glb')).exists()}
for key in ('angles','locals','regulars','grasp','point','packages','noodles','late','lateBack','evening','officer','wrist','glove'):
    data[key]=webp((root/(key+'.png')).read_bytes(),key)
(root/'cast.js').write_text('const storeCast='+json.dumps(data)+';\n',encoding='ascii')
