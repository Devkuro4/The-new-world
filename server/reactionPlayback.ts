import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, writeFile, readFile, rm, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isAnimatedGif } from './animeReactions.ts';
const exec = promisify(execFile);
let busy = 0;
export const PLAYBACK_LIMIT = 300000;
export async function nativeReactionVideo(gif: Buffer): Promise<Buffer> {
  if (!isAnimatedGif(gif)) throw Error('Invalid animated reaction');
  if (busy >= 1) throw Error('Reaction encoder busy');
  busy++;
  let dir: string | undefined;
  try {
    dir = await mkdtemp(join(tmpdir(), 'pieck-reaction-'));
    const source = join(dir, 'source.gif'), output = join(dir, 'reaction.mp4');
    await writeFile(source, gif);
    const ffmpeg = process.env.FFMPEG_PATH || (existsSync('./bin/ffmpeg') ? './bin/ffmpeg' : 'ffmpeg');
    await exec(ffmpeg, ['-nostdin','-v','error','-y','-threads','1','-ignore_loop','1','-i',source,'-t','6','-an','-filter_threads','1','-vf',"fps=12,scale=w='min(320,iw)':h='min(320,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1",'-c:v','libx264','-threads','1','-preset','veryfast','-pix_fmt','yuv420p','-b:v','220k','-maxrate','280k','-bufsize','280k','-movflags','+faststart',output],{timeout:12000,maxBuffer:65536});
    const size = (await stat(output)).size;
    if (!size || size > PLAYBACK_LIMIT) throw Error('Reaction exceeds playback bandwidth budget');
    return await readFile(output);
  } finally {
    try { if(dir) await rm(dir,{recursive:true,force:true}); } finally { busy--; }
  }
}
