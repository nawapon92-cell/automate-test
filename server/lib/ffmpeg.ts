import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { FONT_DIR, FONT_NAME } from './config.ts';
import type { Cue } from './tts.ts';

export const W = 1080;
export const H = 1920;
const FPS = 30;

/** ffmpeg/ffprobe processes running now (only one job runs at a time, so all are its own). */
const live = new Set<ReturnType<typeof spawn>>();

/** Kills the running ffmpeg, so a cancelled job stops at once. */
export function stopFfmpeg() {
  for (const p of live) p.kill('SIGKILL');
}

function run(cmd: string, args: string[], cwd?: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { cwd });
    live.add(p);
    p.on('close', () => live.delete(p));
    let out = '';
    let err = '';
    p.stdout.on('data', d => (out += d));
    p.stderr.on('data', d => (err += d));
    p.on('error', reject);
    p.on('close', code =>
      code === 0 ? resolve(out) : reject(new Error(`${cmd} ล้มเหลว (${code}): ${err.split('\n').slice(-6).join('\n')}`)),
    );
  });
}

/**
 * ffmpeg (and x264 above all) starts a thread per CPU core, each with its own frame buffers.
 * On a small server (Render Starter: 512 MB) that runs out of memory, so cap the threads
 * used to decode, filter and encode. Raise FFMPEG_THREADS on a bigger machine for speed.
 */
const THREADS = String(Math.max(1, Number(process.env.FFMPEG_THREADS) || 2));

function limitThreads(args: string[]) {
  const out: string[] = ['-filter_complex_threads', '1', '-filter_threads', '1'];
  for (const a of args) {
    if (a === '-i') out.push('-threads', THREADS); // decoder threads for this input
    out.push(a);
  }
  // Encoder threads + a short look-ahead, as output options just before the output file.
  const file = out.pop()!;
  // x264 ignores -threads for its look-ahead threads unless told here; those buffers are big.
  const x264 = `rc-lookahead=10:threads=${THREADS}:lookahead-threads=1:sync-lookahead=0`;
  return [...out, '-threads', THREADS, '-x264-params', x264, file];
}

const ff = (args: string[], cwd?: string) =>
  run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...limitThreads(args)], cwd);

export async function probe(file: string) {
  const out = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type', '-of', 'json', file]);
  const j = JSON.parse(out) as { format?: { duration?: string }; streams?: { codec_type: string }[] };
  return {
    duration: Number(j.format?.duration ?? 0),
    hasAudio: (j.streams ?? []).some(s => s.codec_type === 'audio'),
    hasVideo: (j.streams ?? []).some(s => s.codec_type === 'video'),
  };
}

/** Turns the picture clockwise by 90, 180 or 270 degrees (for phone clips that lost their rotation tag). */
export function rotateFilter(deg = 0) {
  const d = ((Math.round(deg / 90) * 90) % 360 + 360) % 360;
  return d === 90 ? 'transpose=1,' : d === 180 ? 'hflip,vflip,' : d === 270 ? 'transpose=2,' : '';
}

/** Fills a 9:16 frame: the clip fitted in the middle over a blurred copy of itself. */
const FILL_916 =
  `split=2[bg][fg];` +
  `[bg]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},boxblur=30:2,eq=brightness=-0.08[bgb];` +
  `[fg]scale=${W}:${H}:force_original_aspect_ratio=decrease[fgs];` +
  `[bgb][fgs]overlay=(W-w)/2:(H-h)/2,setsar=1,fps=${FPS},format=yuv420p`;

/**
 * Re-encodes one uploaded clip to 1080x1920@30 with a stereo AAC track (silent if the
 * clip had none), so clips from different phones can be joined without trouble.
 * crop=true fills the frame (cuts edges); false keeps the whole picture over a blur.
 * fitSec makes the clip exactly that long: longer clips are cut, shorter ones hold their
 * last frame, so each clip lasts as long as the voice talks about it.
 */
export async function normalizeClip(
  input: string,
  output: string,
  opts: { crop: boolean; maxSec?: number; fitSec?: number; rotate?: number; startSec?: number },
) {
  const info = await probe(input);
  const frame = opts.crop
    ? `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1,fps=${FPS},format=yuv420p`
    : FILL_916;
  const fit = opts.fitSec ? opts.fitSec.toFixed(3) : '';
  const turn = rotateFilter(opts.rotate);
  const vf = fit ? `[0:v]${turn}${frame},tpad=stop_mode=clone:stop_duration=${fit}[v]` : `[0:v]${turn}${frame}[v]`;
  const audioIn = info.hasAudio ? '[0:a:0]' : '[1:a:0]';
  const af = fit ? `;${audioIn}apad[a]` : '';
  // Seeking before -i jumps straight to the cut without decoding what comes before it.
  const args = [...(opts.startSec ? ['-ss', opts.startSec.toFixed(3)] : []), '-i', input];
  if (!info.hasAudio) args.push('-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo');
  args.push(
    '-filter_complex', vf + af,
    '-map', '[v]', '-map', fit ? '[a]' : info.hasAudio ? '0:a:0' : '1:a:0',
    ...(fit ? ['-t', fit] : [...(opts.maxSec ? ['-t', String(opts.maxSec)] : []), '-shortest']),
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20',
    '-c:a', 'aac', '-ar', '44100', '-ac', '2', '-b:a', '128k',
    output,
  );
  await ff(args);
  return output;
}

/** One still frame from the middle of a clip, as a small JPEG (for the AI to look at). */
export async function grabFrame(input: string, output: string, atSec: number, rotate = 0) {
  const vf = `${rotateFilter(rotate)}scale=512:512:force_original_aspect_ratio=decrease`;
  await ff(['-ss', atSec.toFixed(2), '-i', input, '-frames:v', '1', '-vf', vf, '-q:v', '4', output]);
  return output;
}

/** Slow zoom/pan over a still photo (used when no video-generation key is set). */
export async function imageToMotion(image: string, output: string, seconds: number, variant: number) {
  const frames = Math.round(seconds * FPS);
  const moves = [
    `z='min(zoom+0.0012,1.25)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`,
    `z='1.25-0.0012*on':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`,
    `z='1.15':x='(iw-iw/zoom)*on/${frames}':y='ih/2-(ih/zoom/2)'`,
    `z='1.15':x='(iw-iw/zoom)*(1-on/${frames})':y='ih/2-(ih/zoom/2)'`,
  ];
  const vf =
    `[0:v]scale=${W * 2}:${H * 2}:force_original_aspect_ratio=decrease,` +
    `pad=${W * 2}:${H * 2}:(ow-iw)/2:(oh-ih)/2:color=white,setsar=1,` +
    `zoompan=${moves[variant % moves.length]}:d=${frames}:s=${W}x${H}:fps=${FPS},format=yuv420p[v]`;
  await ff([
    '-loop', '1', '-i', image,
    '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo',
    '-filter_complex', vf, '-map', '[v]', '-map', '1:a',
    '-t', String(seconds),
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20',
    '-c:a', 'aac', '-ar', '44100', '-ac', '2',
    output,
  ]);
  return output;
}

/** One small JPEG every `step` seconds, into `outDir` (for the AI to see what happens when). */
export async function sampleFrames(input: string, outDir: string, step: number, rotate = 0) {
  await mkdir(outDir, { recursive: true });
  const vf = `fps=1/${step}:round=down,${rotateFilter(rotate)}scale=320:320:force_original_aspect_ratio=decrease`;
  await ff(['-i', input, '-an', '-vf', vf, '-q:v', '6', path.join(outDir, 'f%04d.jpg')]);
}

const TRANSITIONS = ['fade', 'smoothleft', 'slideup', 'circleopen', 'smoothright', 'fadeblack', 'smoothup', 'dissolve'];

const ENCODE = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', String(FPS),
  '-c:a', 'aac', '-ar', '44100', '-ac', '2', '-b:a', '128k'];

/**
 * Joins clips with a short transition at each cut. `owns[i]` is how long clip i should be on
 * screen; a clip followed by a transition must be `overlap` seconds longer than that (see
 * `transitionPlan`), because its tail is blended into the start of the next clip. The result
 * lasts exactly the sum of `owns`.
 *
 * Each cut is rendered on its own from two short pieces and the pieces are then joined
 * without re-encoding: blending all clips in one ffmpeg graph buffers every clip and does
 * not fit in a small server's memory.
 */
export async function joinWithTransitions(clips: string[], owns: number[], output: string, workDir: string, overlap = 0.3) {
  const fade = transitionPlan(owns, overlap);
  const pieces: string[] = [];
  for (let i = 0; i < clips.length; i++) {
    const from = i > 0 && fade[i - 1] ? overlap : 0;
    const body = path.join(workDir, `body${i}.mp4`);
    await ff(['-ss', from.toFixed(3), '-i', clips[i], '-t', (owns[i] - from).toFixed(3), ...ENCODE, body]);
    pieces.push(body);
    if (fade[i]) {
      const kind = TRANSITIONS[i % TRANSITIONS.length];
      const cut = path.join(workDir, `cut${i}.mp4`);
      await ff([
        '-ss', owns[i].toFixed(3), '-t', overlap.toFixed(3), '-i', clips[i],
        '-t', overlap.toFixed(3), '-i', clips[i + 1],
        '-filter_complex',
        `[0:v]settb=AVTB,fps=${FPS}[x];[1:v]settb=AVTB,fps=${FPS}[y];[x][y]xfade=transition=${kind}:duration=${overlap}:offset=0[v];` +
          `[0:a][1:a]acrossfade=d=${overlap}[a]`,
        '-map', '[v]', '-map', '[a]', '-t', overlap.toFixed(3), ...ENCODE, cut,
      ]);
      pieces.push(cut);
    }
  }
  return concat(pieces, output, workDir);
}

/** Which cuts get a transition: only where both clips are long enough to give up the overlap. */
export function transitionPlan(owns: number[], overlap = 0.3) {
  return owns.map((w, i) => i < owns.length - 1 && w > overlap + 0.5 && (owns[i + 1] ?? 0) > overlap + 0.5);
}

export async function concat(clips: string[], output: string, workDir: string) {
  if (clips.length === 1) {
    await ff(['-i', clips[0], '-c', 'copy', output]);
    return output;
  }
  const list = path.join(workDir, 'concat.txt');
  await writeFile(list, clips.map(c => `file '${c.replace(/'/g, "'\\''")}'`).join('\n'));
  await ff(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', output]);
  return output;
}

function assTime(t: number) {
  const cs = Math.max(0, Math.round(t * 100));
  const h = Math.floor(cs / 360000);
  const m = Math.floor((cs % 360000) / 6000);
  const s = Math.floor((cs % 6000) / 100);
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs % 100).padStart(2, '0')}`;
}

const assText = (s: string) => s.replace(/\\/g, '＼').replace(/[{}]/g, '').replace(/\n/g, '\\N');

export async function writeAss(
  file: string,
  cues: Cue[],
  opts: { hook?: string; hookSec?: number; cover?: { top: string; main: string }; coverSec?: number },
) {
  // Colours are &HAABBGGRR. Subtitles sit above the lower UI area of TikTok/Reels.
  const header = `[Script Info]
ScriptType: v4.00+
PlayResX: ${W}
PlayResY: ${H}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Sub,${FONT_NAME},78,&H00FFFFFF,&H00FFFFFF,&H00000000,&H64000000,-1,0,0,0,100,100,0,0,1,6,2,2,70,70,520,1
Style: Hook,${FONT_NAME},92,&H0000E5FF,&H0000E5FF,&H00000000,&H96000000,-1,0,0,0,100,100,0,0,1,7,3,8,60,60,260,1
Style: Cover,${FONT_NAME},92,&H00FFFFFF,&H00FFFFFF,&H00000000,&H96000000,-1,0,0,0,100,100,0,0,1,7,3,8,50,50,360,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
  const events = cues.map(
    c => `Dialogue: 0,${assTime(c.start)},${assTime(c.end)},Sub,,0,0,0,,{\\fad(80,60)}${assText(c.text)}`,
  );
  if (opts.cover && (opts.cover.top || opts.cover.main)) {
    // TikTok-style title for the whole clip: white setup line over a big yellow punch line,
    // in the upper part of the frame (below the app's top bar, above the product).
    const top = opts.cover.top ? `${assText(opts.cover.top)}\\N` : '';
    const main = `{\\fs150\\c&H0000E5FF&\\bord10}${assText(opts.cover.main)}`;
    events.unshift(
      `Dialogue: 1,${assTime(0)},${assTime(opts.coverSec ?? 3)},Cover,,0,0,0,,{\\fad(120,0)\\t(0,180,\\fscx110\\fscy110)\\t(180,340,\\fscx100\\fscy100)}${top}${main}`,
    );
  } else if (opts.hook) {
    events.unshift(
      `Dialogue: 1,${assTime(0)},${assTime(opts.hookSec ?? 2.5)},Hook,,0,0,0,,{\\fad(0,200)\\t(0,180,\\fscx112\\fscy112)\\t(180,320,\\fscx100\\fscy100)}${assText(opts.hook)}`,
    );
  }
  await writeFile(file, header + events.join('\n') + '\n');
  return file;
}

/**
 * Final render: loops/trims the footage to the target length, burns the subtitles,
 * and mixes the voiceover over the clip's own sound (turned down while the voice plays).
 */
export async function finalize(o: {
  video: string;
  voice?: string;
  ass: string;
  output: string;
  seconds: number;
  originalVolume: number;
  workDir: string;
}) {
  const fontsDir = path.relative(o.workDir, FONT_DIR) || '.';
  const assRel = path.relative(o.workDir, o.ass);
  const args = ['-stream_loop', '-1', '-i', o.video];
  if (o.voice) args.push('-i', o.voice);
  const vf = `[0:v]subtitles=${assRel}:fontsdir=${fontsDir}[v]`;
  const af = o.voice
    ? `[0:a]volume=${o.originalVolume}[bed];[1:a]volume=1.6,apad[vo];[bed][vo]amix=inputs=2:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0.95[a]`
    : `[0:a]volume=${o.originalVolume}[a]`;
  args.push(
    '-filter_complex', `${vf};${af}`,
    '-map', '[v]', '-map', '[a]',
    '-t', o.seconds.toFixed(2),
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '160k', '-ar', '44100',
    '-movflags', '+faststart',
    o.output,
  );
  await ff(args, o.workDir);
  return o.output;
}

/** Mono 44.1 kHz WAV with the silence at both ends cut off. */
export async function toTrimmedWav(input: string, output: string) {
  const trim = 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05';
  await run('ffmpeg', ['-y', '-i', input, '-af', `${trim},areverse,${trim},areverse`, '-ac', '1', '-ar', '44100', output]);
}

/** Joins WAV pieces with `gap` seconds of silence between them into an MP3. */
export async function joinWithGaps(pieces: string[], gap: number, output: string, workDir: string) {
  const silence = path.join(workDir, 'gap.wav');
  await run('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono', '-t', String(gap), silence]);
  const list = pieces.flatMap((p, i) => (i ? [silence, p] : [p]));
  const listFile = path.join(workDir, 'voice-list.txt');
  await writeFile(listFile, list.map(f => `file '${f.replace(/'/g, "'\\''")}'`).join('\n'));
  await run('ffmpeg', ['-y', '-f', 'concat', '-safe', '0', '-i', listFile, '-c:a', 'libmp3lame', '-b:a', '160k', output]);
}
