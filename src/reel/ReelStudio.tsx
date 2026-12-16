import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Film, ImagePlus, Link2, Loader2, Sparkles, Upload, Wand2, X } from 'lucide-react';
import {
  DURATIONS,
  REVIEW_STYLES,
  SCENE_STYLES,
  type JobState,
  type PostCopy,
  type ProductInfo,
} from '../../shared/presets';
import { api, type Health, type Voice } from './api';
import {
  CopyEditor,
  JobProgress,
  OptionCard,
  Pill,
  ProductEditor,
  ResultPanel,
  Section,
  Warnings,
} from './parts';
import { C, inputCls, inputStyle } from './theme';

type Mode = 'edit' | 'generate';

const emptyProduct = (url = ''): ProductInfo => ({ url, title: '', features: [], images: [] });

export default function ReelStudio() {
  const [mode, setMode] = useState<Mode>('edit');
  const [health, setHealth] = useState<Health | null>(null);
  const [voices, setVoices] = useState<Voice[]>([]);

  // Step 1: product
  const [url, setUrl] = useState('');
  const [product, setProduct] = useState<ProductInfo | null>(null);
  const [fetching, setFetching] = useState(false);
  const [fetchError, setFetchError] = useState('');

  // Step 2: options
  const [styleId, setStyleId] = useState(REVIEW_STYLES[0].id);
  const [sceneId, setSceneId] = useState(SCENE_STYLES[0].id);
  const [duration, setDuration] = useState<number>(30);
  const [voiceId, setVoiceId] = useState('');
  const [crop, setCrop] = useState(true);
  const [notes, setNotes] = useState('');

  // Media
  const [videos, setVideos] = useState<File[]>([]);
  const [photos, setPhotos] = useState<File[]>([]);
  const [pickedImages, setPickedImages] = useState<string[]>([]);

  // Script preview
  const [copy, setCopy] = useState<PostCopy | null>(null);
  const [copyBusy, setCopyBusy] = useState(false);
  const [copyWarn, setCopyWarn] = useState<string[]>([]);

  // Job
  const [job, setJob] = useState<JobState | null>(null);
  const [startError, setStartError] = useState('');
  const poll = useRef<number | null>(null);

  useEffect(() => {
    api.health().then(setHealth).catch(() => setHealth(null));
    api
      .voices()
      .then(v => {
        const sorted = [...v.voices].sort((a, b) => Number(b.thai) - Number(a.thai));
        setVoices(sorted);
        setVoiceId(v.defaultVoice || sorted[0]?.id || '');
      })
      .catch(() => setVoices([]));
    return () => {
      if (poll.current) window.clearInterval(poll.current);
    };
  }, []);

  const fetchProduct = async () => {
    if (!url.trim()) return;
    setFetching(true);
    setFetchError('');
    try {
      const { product: p } = await api.product(url.trim());
      setProduct(p);
      setPickedImages(p.images.slice(0, 2));
      setCopy(null);
    } catch (err) {
      setFetchError((err as Error).message);
      setProduct(prev => prev ?? emptyProduct(url.trim()));
    } finally {
      setFetching(false);
    }
  };

  const draftCopy = async () => {
    if (!product) return;
    setCopyBusy(true);
    setCopyWarn([]);
    try {
      const r = await api.copy({ product, styleId, durationSec: duration, notes });
      setCopy(r.copy);
      if (r.warning) setCopyWarn([r.warning]);
    } catch (err) {
      setCopyWarn([(err as Error).message]);
    } finally {
      setCopyBusy(false);
    }
  };

  const start = async () => {
    if (!product) return;
    setStartError('');
    try {
      const payload =
        mode === 'edit'
          ? { product, styleId, durationSec: duration, voiceId, crop, notes, copy: copy ?? undefined }
          : {
              product,
              sceneId,
              reviewStyleId: styleId,
              durationSec: duration,
              voiceId,
              notes,
              copy: copy ?? undefined,
              images: pickedImages,
            };
      const { jobId } = await api.startJob(mode, payload, mode === 'edit' ? videos : photos);
      setJob(null);
      if (poll.current) window.clearInterval(poll.current);
      const tick = async () => {
        try {
          const j = await api.job(jobId);
          setJob(j);
          if (j.status === 'done' || j.status === 'error') {
            if (poll.current) window.clearInterval(poll.current);
            if (j.copy) setCopy(j.copy);
          }
        } catch {
          /* keep polling */
        }
      };
      await tick();
      poll.current = window.setInterval(tick, 1500);
    } catch (err) {
      setStartError((err as Error).message);
    }
  };

  const running = job?.status === 'running' || job?.status === 'queued';
  const canStart =
    !!product &&
    !running &&
    (mode === 'edit' ? videos.length > 0 : pickedImages.length + photos.length > 0) &&
    (product.title.trim().length > 0 || (product.description ?? '').length > 0);
  const style = REVIEW_STYLES.find(s => s.id === styleId)!;

  return (
    <div className="w-full h-full overflow-auto" style={{ background: C.bg }}>
      <div className="max-w-6xl mx-auto p-4 md:p-6">
        {/* Header */}
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <div>
            <h1 className="text-lg font-bold text-white flex items-center gap-2">
              <Film size={20} className="text-purple-400" /> Reel Studio
            </h1>
            <p className="text-xs text-gray-500">ทำคลิปรีวิวสั้นสำหรับ TikTok · Reels · Shorts พร้อมแคปชั่นโพสต์</p>
          </div>
          <div className="flex-1" />
          <KeyChips health={health} />
        </div>

        {/* Mode switch */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4">
          <ModeTab
            active={mode === 'edit'}
            onClick={() => setMode('edit')}
            icon={<Upload size={18} />}
            title="แบบที่ 1 · ตัดต่อจากคลิปของฉัน"
            desc="แปะลิงก์ + อัปโหลดคลิปที่ถ่ายสินค้า → ตัดต่อ 9:16 ใส่ซับ ใส่เสียงพากย์"
          />
          <ModeTab
            active={mode === 'generate'}
            onClick={() => setMode('generate')}
            icon={<Wand2 size={18} />}
            title="แบบที่ 2 · AI เจนวิดีโอจากลิงก์"
            desc="แปะลิงก์ → ดึงรูปสินค้า → AI สร้างฉากใหม่ (โกดัง, แกะกล่อง ฯลฯ) + ซับ + เสียง"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-4 items-start">
          {/* Left: steps */}
          <div className="space-y-4">
            <Section n={1} title="ลิงก์สินค้า">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Link2 size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                  <input
                    className={`${inputCls} pl-8`}
                    style={inputStyle}
                    placeholder="วางลิงก์สินค้า เช่น Shopee, Lazada, TikTok Shop, เว็บร้าน"
                    value={url}
                    onChange={e => setUrl(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && fetchProduct()}
                  />
                </div>
                <button
                  type="button"
                  onClick={fetchProduct}
                  disabled={fetching || !url.trim()}
                  className="flex items-center gap-1.5 px-4 rounded-lg text-sm font-semibold text-white disabled:opacity-40"
                  style={{ background: `linear-gradient(135deg, ${C.accentDeep}, ${C.accent})` }}
                >
                  {fetching ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                  ดึงข้อมูล
                </button>
              </div>
              {!product && (
                <button type="button" className="text-[11px] text-gray-500 underline mt-2" onClick={() => setProduct(emptyProduct(url))}>
                  หรือกรอกข้อมูลสินค้าเอง
                </button>
              )}
              {fetchError && (
                <div className="mt-2">
                  <Warnings items={[`ดึงข้อมูลไม่สำเร็จ: ${fetchError}`]} />
                </div>
              )}
              {product && (
                <ProductEditor
                  product={product}
                  onChange={setProduct}
                  selectable={mode === 'generate'}
                  selected={pickedImages}
                  onToggleImage={src =>
                    setPickedImages(prev =>
                      prev.includes(src) ? prev.filter(s => s !== src) : prev.length >= 4 ? prev : [...prev, src],
                    )
                  }
                />
              )}
            </Section>

            {mode === 'edit' ? (
              <Section n={2} title="อัปโหลดคลิปที่ถ่ายสินค้า" right={<span className="text-[11px] text-gray-500">เรียงตามลำดับที่เลือก</span>}>
                <FileDrop accept="video/*" files={videos} onChange={setVideos} hint="ลากคลิปมาวาง หรือคลิกเลือก (หลายไฟล์ได้)" />
                <div className="flex items-center gap-2 mt-3 text-xs text-gray-400">
                  <span>เฟรม 9:16:</span>
                  <Pill active={crop} onClick={() => setCrop(true)}>ครอปเต็มจอ</Pill>
                  <Pill active={!crop} onClick={() => setCrop(false)}>เห็นภาพครบ + พื้นหลังเบลอ</Pill>
                </div>
              </Section>
            ) : (
              <Section n={2} title="สไตล์ฉากที่ AI จะเจน">
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                  {SCENE_STYLES.map(s => (
                    <OptionCard key={s.id} active={sceneId === s.id} onClick={() => setSceneId(s.id)} emoji={s.emoji} label={s.label} desc={s.desc} />
                  ))}
                </div>
                <div className="mt-3">
                  <div className="text-[11px] text-gray-500 mb-1">
                    รูปที่ใช้: เลือกจากรูปที่ดึงมาด้านบน ({pickedImages.length}) หรืออัปโหลดรูปเพิ่ม
                  </div>
                  <FileDrop accept="image/*" files={photos} onChange={f => setPhotos(f.slice(0, 4))} hint="อัปโหลดรูปสินค้า (ไม่บังคับ)" icon={<ImagePlus size={18} />} />
                </div>
              </Section>
            )}

            <Section n={3} title={mode === 'edit' ? 'โหมดรีวิว' : 'โทนการเล่า'}>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {REVIEW_STYLES.map(s => (
                  <OptionCard key={s.id} active={styleId === s.id} onClick={() => setStyleId(s.id)} emoji={s.emoji} label={s.label} desc={s.desc} />
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2 mt-3 text-xs text-gray-400">
                <span>ความยาว:</span>
                {DURATIONS.map(d => (
                  <Pill key={d} active={duration === d} onClick={() => setDuration(d)}>
                    {d} วิ
                  </Pill>
                ))}
              </div>
              {style.voiceover && (
                <div className="flex items-center gap-2 mt-3 text-xs text-gray-400">
                  <span className="flex-shrink-0">เสียงพากย์:</span>
                  {voices.length ? (
                    <select className={inputCls} style={inputStyle} value={voiceId} onChange={e => setVoiceId(e.target.value)}>
                      {voices.map(v => (
                        <option key={v.id} value={v.id}>
                          {v.thai ? '🇹🇭 ' : ''}
                          {v.name}
                          {v.gender ? ` (${v.gender === 'female' ? 'หญิง' : v.gender === 'male' ? 'ชาย' : v.gender})` : ''}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-amber-300/80">ตั้ง ELEVENLABS_API_KEY เพื่อเลือกเสียง</span>
                  )}
                </div>
              )}
              <textarea
                className={`${inputCls} mt-3`}
                style={inputStyle}
                rows={2}
                placeholder="โน้ตเพิ่มเติม (ไม่บังคับ) เช่น โปรวันนี้ลด 50%, ส่งฟรี, กลุ่มเป้าหมายแม่บ้าน"
                value={notes}
                onChange={e => setNotes(e.target.value)}
              />
            </Section>

            <Section
              n={4}
              title="สคริปต์ + แคปชั่น"
              right={
                <button
                  type="button"
                  onClick={draftCopy}
                  disabled={!product || copyBusy}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs text-purple-200 disabled:opacity-40"
                  style={{ background: '#7c3aed33', border: '1px solid #7c3aed66' }}
                >
                  {copyBusy ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                  {copy ? 'เขียนใหม่' : 'ให้ AI เขียนก่อน (ดู/แก้ได้)'}
                </button>
              }
            >
              {copy ? (
                <CopyEditor copy={copy} onChange={setCopy} />
              ) : (
                <p className="text-xs text-gray-500">ข้ามได้ — ถ้าไม่เขียนก่อน AI จะเขียนให้อัตโนมัติตอนสร้างคลิป</p>
              )}
              <div className="mt-2">
                <Warnings items={copyWarn} />
              </div>
            </Section>
          </div>

          {/* Right: generate + result */}
          <div className="space-y-3 lg:sticky lg:top-4">
            <div className="rounded-2xl p-4 space-y-3" style={{ background: C.panel, border: `1px solid ${C.line}` }}>
              <button
                type="button"
                onClick={start}
                disabled={!canStart}
                className="w-full flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-white disabled:opacity-40"
                style={{ background: `linear-gradient(135deg, ${C.accentDeep}, ${C.accent})`, boxShadow: '0 8px 24px #7c3aed44' }}
              >
                {running ? <Loader2 size={16} className="animate-spin" /> : <Film size={16} />}
                {running ? 'กำลังสร้างคลิป…' : mode === 'edit' ? 'ตัดต่อคลิปให้เลย' : 'เจนวิดีโอให้เลย'}
              </button>
              {!canStart && !running && (
                <p className="text-[11px] text-gray-500 text-center">
                  {!product
                    ? 'เริ่มจากแปะลิงก์สินค้า'
                    : mode === 'edit' && !videos.length
                      ? 'อัปโหลดคลิปอย่างน้อย 1 ไฟล์'
                      : mode === 'generate' && !pickedImages.length && !photos.length
                        ? 'เลือกหรืออัปโหลดรูปสินค้าอย่างน้อย 1 รูป'
                        : 'ใส่ชื่อสินค้าก่อน'}
                </p>
              )}
              {mode === 'generate' && health && !health.fal && (
                <p className="text-[11px] text-amber-300/80">ยังไม่มี FAL_KEY: จะทำเป็นภาพเคลื่อนไหวจากรูปสินค้าแทนการเจนวิดีโอ AI</p>
              )}
              {startError && <Warnings items={[startError]} />}
              {job && <JobProgress job={job} />}
            </div>
            {job && (job.videoUrl || job.copy) && (
              <div className="rounded-2xl p-4" style={{ background: C.panel, border: `1px solid ${C.line}` }}>
                <ResultPanel job={job} />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ModeTab({ active, onClick, icon, title, desc }: { active: boolean; onClick: () => void; icon: ReactNode; title: string; desc: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-left rounded-2xl p-4 transition-all flex gap-3"
      style={{
        background: active ? 'linear-gradient(135deg, #7c3aed2a, #a855f714)' : C.panel,
        border: `1.5px solid ${active ? C.accent : C.line}`,
      }}
    >
      <div className="mt-0.5" style={{ color: active ? '#d8b4fe' : '#6b7280' }}>
        {icon}
      </div>
      <div>
        <div className="text-sm font-semibold" style={{ color: active ? 'white' : '#9ca3af' }}>
          {title}
        </div>
        <div className="text-[11px] text-gray-500 mt-0.5">{desc}</div>
      </div>
    </button>
  );
}

function KeyChips({ health }: { health: Health | null }) {
  if (!health) return <span className="text-[11px] text-red-400">เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ — รัน npm run dev:all หรือตั้ง VITE_API_URL</span>;
  const chip = (on: boolean, label: string) => (
    <span
      key={label}
      className="text-[11px] px-2 py-1 rounded-lg"
      style={{ background: on ? '#16a34a1f' : '#f59e0b14', color: on ? '#4ade80' : '#fbbf24', border: `1px solid ${on ? '#16a34a55' : '#f59e0b44'}` }}
      title={on ? 'พร้อมใช้งาน' : 'ยังไม่ได้ตั้งคีย์ใน .env — ใช้โหมดสำรอง'}
    >
      {on ? '●' : '○'} {label}
    </span>
  );
  return (
    <div className="flex gap-1.5 flex-wrap">
      {chip(health.claude, 'AI เขียนสคริปต์')}
      {chip(health.elevenlabs, 'เสียงพากย์')}
      {chip(health.fal, 'AI เจนวิดีโอ')}
    </div>
  );
}

function FileDrop({
  accept,
  files,
  onChange,
  hint,
  icon,
}: {
  accept: string;
  files: File[];
  onChange: (f: File[]) => void;
  hint: string;
  icon?: ReactNode;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const add = (list: FileList | null) => {
    if (!list) return;
    const kind = accept.split('/')[0];
    onChange([...files, ...Array.from(list).filter(f => f.type.startsWith(kind))]);
  };
  return (
    <div>
      <div
        onClick={() => input.current?.click()}
        onDragOver={e => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={e => {
          e.preventDefault();
          setOver(false);
          add(e.dataTransfer.files);
        }}
        className="rounded-xl py-6 flex flex-col items-center gap-1 cursor-pointer transition-all"
        style={{ border: `1.5px dashed ${over ? C.accent : C.line}`, background: over ? '#7c3aed14' : C.card }}
      >
        <div className="text-purple-400">{icon ?? <Upload size={18} />}</div>
        <div className="text-xs text-gray-400">{hint}</div>
        <input ref={input} type="file" accept={accept} multiple hidden onChange={e => add(e.target.files)} />
      </div>
      {files.length > 0 && (
        <div className="mt-2 space-y-1">
          {files.map((f, i) => (
            <div key={`${f.name}-${i}`} className="flex items-center gap-2 text-xs rounded-lg px-2 py-1.5" style={{ background: C.card }}>
              <span className="text-gray-500 w-4">{i + 1}.</span>
              <span className="text-gray-200 truncate flex-1">{f.name}</span>
              <span className="text-gray-600">{(f.size / 1024 / 1024).toFixed(1)} MB</span>
              <button type="button" onClick={() => onChange(files.filter((_, j) => j !== i))} className="text-gray-500 hover:text-red-400">
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
