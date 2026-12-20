// Offline delivery copies. Never overwrite a previous batch or the source maps.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const destination = process.argv[2];
if (!destination) throw new Error('Pass a new directory for the WebP maps.');
const assets = fileURLToPath(new URL('../../assets/', import.meta.url));
const surfaces = {
  american_walnut_veneer_diff_1k:87, plastered_wall_02_diff_1k:87, concrete_floor_02_diff_1k:82,
  wall_albedo_clean:82, floor_albedo_clean:82, wall_normal_trowel:75, floor_normal_sharp:75,
  wall_ao:82, floor_ao:82, wall_macro_clean:82, floor_macro_clean:82,
};
mkdirSync(destination);
function encode(name, quality, lossless) {
  const source = lossless ? join(assets, 'baked', name + '.png') : join(assets, 'textures', name + '.jpg');
  execFileSync('ffmpeg', ['-loglevel','error','-nostdin','-n','-i',source,'-frames:v','1',
    '-pix_fmt','bgra','-c:v','libwebp','-compression_level','5','-lossless',lossless ? '1' : '0',
    '-quality',String(quality),join(destination,name + '.webp')], {stdio:'inherit',windowsHide:true});
}
for (const [name, quality] of Object.entries(surfaces)) encode(name,quality,false);
// Irradiance and visibility are independent numeric channels. Preserve every byte.
for (const side of ['floor','outer','inner']) encode('gallery_' + side,86,true);
