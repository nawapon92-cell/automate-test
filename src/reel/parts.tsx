import { useState, type ReactNode } from 'react';
import { Check, Copy, Download, Loader2, AlertTriangle } from 'lucide-react';
import type { JobState, PostCopy, ProductInfo } from '../../shared/presets';
import { apiUrl, fullPost, hashtagLine } from './api';
import { C, inputCls, inputStyle } from './theme';



export function Section({ n, title, right, children }: { n: number; title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl p-4" style={{ background: C.panel, border: `1px solid ${C.line}` }}>
      <div className="flex items-center gap-2 mb-3">
        <div
          className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white"
          style={{ background: `linear-gradient(135deg, ${C.accentDeep}, ${C.accent})` }}
        >
          {n}
        </div>
        <h3 className="text-sm font-semibold text-white">{title}</h3>
        <div className="flex-1" />
        {right}
      </div>
      {children}
    </section>
  );
}

export function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="px-3 py-1.5 rounded-lg text-xs transition-all"
      style={{
        background: active ? '#7c3aed33' : C.card,
        color: active ? '#d8b4fe' : '#9ca3af',
        border: `1px solid ${active ? '#7c3aed88' : C.line}`,
      }}
    >
      {children}
    </button>
  );
}

export function OptionCard({
  active,
  onClick,
  emoji,
  label,
  desc,
}: {
  active: boolean;
  onClick: () => void;
  emoji: string;
  label: string;
  desc: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-left rounded-xl p-3 transition-all"
      style={{
        background: active ? '#7c3aed22' : C.card,
        border: `1.5px solid ${active ? C.accent : C.line}`,
        boxShadow: active ? '0 0 16px #a855f733' : 'none',
      }}
    >
      <div className="text-xl mb-1">{emoji}</div>
      <div className="text-xs font-semibold text-white">{label}</div>
      <div className="text-[11px] text-gray-500 leading-snug mt-0.5">{desc}</div>
    </button>
  );
}



export function CopyButton({ text, label, big }: { text: string; label: string; big?: boolean }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback for browsers that block the async clipboard API on http.
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setDone(true);
    setTimeout(() => setDone(false), 1500);
  };
  return (
    <button
      type="button"
      onClick={copy}
      className={`flex items-center justify-center gap-1.5 rounded-lg font-semibold transition-all ${big ? 'px-4 py-2.5 text-sm' : 'px-2.5 py-1 text-xs'}`}
      style={{
        background: done ? '#16a34a33' : big ? `linear-gradient(135deg, ${C.accentDeep}, ${C.accent})` : C.card,
        color: done ? '#4ade80' : 'white',
        border: `1px solid ${done ? '#16a34a88' : big ? 'transparent' : C.line}`,
      }}
    >
      {done ? <Check size={14} /> : <Copy size={14} />}
      {done ? 'คัดลอกแล้ว' : label}
    </button>
  );
}

export function ProductEditor({
  product,
  onChange,
  selectable,
  selected,
  onToggleImage,
}: {
  product: ProductInfo;
  onChange: (p: ProductInfo) => void;
  selectable?: boolean;
  selected?: string[];
  onToggleImage?: (url: string) => void;
}) {
  return (
    <div className="space-y-2 mt-3">
      <input
        className={inputCls}
        style={inputStyle}
        value={product.title}
        placeholder="ชื่อสินค้า"
        onChange={e => onChange({ ...product, title: e.target.value })}
      />
      <div className="grid grid-cols-2 gap-2">
        <input
          className={inputCls}
          style={inputStyle}
          value={product.price ?? ''}
          placeholder="ราคา เช่น 199 บาท"
          onChange={e => onChange({ ...product, price: e.target.value })}
        />
        <input
          className={inputCls}
          style={inputStyle}
          value={product.brand ?? ''}
          placeholder="แบรนด์"
          onChange={e => onChange({ ...product, brand: e.target.value })}
        />
      </div>
      <textarea
        className={inputCls}
        style={inputStyle}
        rows={3}
        value={product.description ?? ''}
        placeholder="รายละเอียดสินค้า"
        onChange={e => onChange({ ...product, description: e.target.value })}
      />
      <textarea
        className={inputCls}
        style={inputStyle}
        rows={3}
        value={product.features.join('\n')}
        placeholder="จุดเด่น (บรรทัดละข้อ)"
        onChange={e => onChange({ ...product, features: e.target.value.split('\n') })}
      />
      {product.images.length > 0 && (
        <div>
          <div className="text-[11px] text-gray-500 mb-1">
            รูปสินค้า {selectable ? '— เลือกรูปที่จะใช้เจนวิดีโอ (สูงสุด 4)' : `(${product.images.length})`}
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {product.images.map(src => {
              const on = selected?.includes(src);
              return (
                <button
                  type="button"
                  key={src}
                  onClick={() => selectable && onToggleImage?.(src)}
                  className="relative aspect-square rounded-lg overflow-hidden"
                  style={{ border: `2px solid ${on ? C.accent : C.line}`, cursor: selectable ? 'pointer' : 'default' }}
                >
                  <img src={src} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  {on && (
                    <div className="absolute top-1 right-1 w-4 h-4 rounded-full flex items-center justify-center" style={{ background: C.accent }}>
                      <Check size={10} color="white" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function CopyEditor({ copy, onChange }: { copy: PostCopy; onChange: (c: PostCopy) => void }) {
  return (
    <div className="space-y-2 mt-3">
      <label className="block text-[11px] text-gray-500">ชื่อคลิป</label>
      <input className={inputCls} style={inputStyle} value={copy.title} onChange={e => onChange({ ...copy, title: e.target.value })} />
      <label className="block text-[11px] text-gray-500">รายละเอียดโพสต์</label>
      <textarea className={inputCls} style={inputStyle} rows={4} value={copy.caption} onChange={e => onChange({ ...copy, caption: e.target.value })} />
      <label className="block text-[11px] text-gray-500">แฮชแท็ก (เว้นวรรคคั่น)</label>
      <input
        className={inputCls}
        style={inputStyle}
        value={copy.hashtags.join(' ')}
        onChange={e => onChange({ ...copy, hashtags: e.target.value.split(/\s+/).map(t => t.replace(/^#/, '')).filter(Boolean) })}
      />
      <label className="block text-[11px] text-gray-500">สคริปต์ / ซับ (บรรทัดละประโยค — บรรทัดแรกคือฮุค)</label>
      <textarea
        className={inputCls}
        style={inputStyle}
        rows={7}
        value={copy.lines.join('\n')}
        onChange={e => {
          const lines = e.target.value.split('\n');
          onChange({ ...copy, lines, hook: lines[0] ?? '' });
        }}
      />
    </div>
  );
}

export function JobProgress({ job }: { job: JobState }) {
  return (
    <div className="rounded-xl p-3 space-y-2" style={{ background: C.card, border: `1px solid ${C.line}` }}>
      <div className="flex items-center gap-2 text-xs">
        {job.status === 'running' && <Loader2 size={14} className="animate-spin text-purple-400" />}
        <span className="text-white">{job.status === 'error' ? 'เกิดข้อผิดพลาด' : job.step}</span>
        <span className="flex-1" />
        <span className="text-gray-500">{job.progress}%</span>
      </div>
      <div className="h-1.5 rounded-full overflow-hidden" style={{ background: C.line }}>
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: `${job.progress}%`,
            background: job.status === 'error' ? '#ef4444' : `linear-gradient(90deg, ${C.accentDeep}, ${C.accent})`,
          }}
        />
      </div>
      {job.error && <div className="text-xs text-red-400 whitespace-pre-wrap">{job.error}</div>}
      <details className="text-[11px] text-gray-500">
        <summary className="cursor-pointer">ดูขั้นตอน</summary>
        <pre className="mt-1 whitespace-pre-wrap font-mono">{job.log.join('\n')}</pre>
      </details>
    </div>
  );
}

export function Warnings({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <div className="space-y-1">
      {items.map((w, i) => (
        <div key={i} className="flex gap-1.5 text-[11px] text-amber-300/90 rounded-lg px-2 py-1.5" style={{ background: '#f59e0b14' }}>
          <AlertTriangle size={12} className="flex-shrink-0 mt-0.5" />
          <span>{w}</span>
        </div>
      ))}
    </div>
  );
}

export function ResultPanel({ job }: { job: JobState }) {
  const copy = job.copy;
  const fileName = job.videoUrl?.split('/').pop();
  return (
    <div className="space-y-3">
      {job.videoUrl && (
        <div className="mx-auto rounded-2xl overflow-hidden" style={{ width: 270, aspectRatio: '9 / 16', background: '#000', border: `1px solid ${C.line}` }}>
          <video key={job.videoUrl} src={apiUrl(job.videoUrl)} controls playsInline className="w-full h-full object-contain" />
        </div>
      )}
      {job.videoUrl && (
        <a
          href={apiUrl(`/download/${fileName}`)}
          className="flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white"
          style={{ background: 'linear-gradient(135deg, #059669, #10b981)' }}
        >
          <Download size={16} /> ดาวน์โหลดคลิป (MP4 1080×1920)
        </a>
      )}
      {copy && (
        <>
          <CopyButton big text={fullPost(copy)} label="คัดลอกทั้งหมด (ชื่อ + รายละเอียด + แท็ก)" />
          <CopyField label="ชื่อคลิป" text={copy.title} />
          <CopyField label="รายละเอียด" text={`${copy.caption}\n\n${hashtagLine(copy.hashtags)}`} />
          <CopyField label="แฮชแท็ก" text={hashtagLine(copy.hashtags)} />
          <CopyField label="สคริปต์เสียงพากย์" text={copy.lines.join('\n')} />
        </>
      )}
      <Warnings items={job.warnings} />
    </div>
  );
}

function CopyField({ label, text }: { label: string; text: string }) {
  return (
    <div className="rounded-xl p-3" style={{ background: C.card, border: `1px solid ${C.line}` }}>
      <div className="flex items-center mb-1.5">
        <span className="text-[11px] text-gray-500">{label}</span>
        <span className="flex-1" />
        <CopyButton text={text} label="คัดลอก" />
      </div>
      <div className="text-xs text-gray-200 whitespace-pre-wrap max-h-40 overflow-auto">{text}</div>
    </div>
  );
}
