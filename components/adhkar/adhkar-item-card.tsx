'use client'

import { Bookmark, Check, ChevronLeft, ChevronRight, Copy, ExternalLink, Share2 } from 'lucide-react'
import type { AdhkarItem } from '@/lib/adhkar/types'
import { stripAdhkarDiacritics } from '@/lib/adhkar/search'

export default function AdhkarItemCard({
  item,
  categoryLabel,
  index,
  total,
  active,
  showDiacritics,
  favorite,
  onFavorite,
  onNavigate,
  onNotice,
}: {
  item: AdhkarItem
  categoryLabel: string
  index: number
  total: number
  active: boolean
  showDiacritics: boolean
  favorite: boolean
  onFavorite: () => void
  onNavigate: (index: number) => void
  onNotice: (message: string) => void
}) {
  const text = showDiacritics ? item.arabicText : stripAdhkarDiacritics(item.arabicText)

  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(item.arabicText)
      onNotice('نُسخ النص إلى الحافظة')
    } catch {
      onNotice('تعذر النسخ من هذا المتصفح')
    }
  }

  const shareItem = async () => {
    const shareData = { title: item.title, text: `${item.arabicText}\n\n${item.source}`, url: window.location.href }
    try {
      if (navigator.share) await navigator.share(shareData)
      else {
        await navigator.clipboard.writeText(`${shareData.text}\n${shareData.url}`)
        onNotice('نُسخ النص والرابط للمشاركة')
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return
      onNotice('تعذرت المشاركة من هذا المتصفح')
    }
  }

  return (
    <article
      id={`adhkar-item-${item.id}`}
      tabIndex={-1}
      dir="rtl"
      className={`flex flex-col gap-5 rounded-3xl border bg-card p-5 text-card-foreground shadow-sm transition md:p-7 ${active ? 'border-primary/70 ring-1 ring-primary/30' : 'border-border'}`}
      aria-label={`${item.title}، ${index + 1} من ${total}`}
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-2">
          <span className="w-fit rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">{categoryLabel}</span>
          <h2 className="text-lg font-bold leading-relaxed text-foreground">{item.title}</h2>
        </div>
        <span className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">{index + 1} / {total}</span>
      </header>

      <p className="whitespace-pre-line text-pretty font-serif text-xl leading-[2.1] text-foreground md:text-2xl" lang="ar">
        {text}
      </p>

      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <span className="font-semibold text-foreground">المصدر:</span>
        <span>{item.source}</span>
        {item.hadithGrade && <span className="rounded-full bg-muted px-3 py-1">درجة الحديث: {item.hadithGrade}</span>}
        {item.repeatCount !== null && <span className="rounded-full bg-muted px-3 py-1">التكرار الثابت: {item.repeatCount} {item.repeatCount === 1 ? 'مرة' : 'مرات'}</span>}
        {item.sourceUrl && <a className="inline-flex items-center gap-1 font-semibold text-primary underline-offset-4 hover:underline" href={item.sourceUrl} target="_blank" rel="noopener noreferrer">المرجع <ExternalLink aria-hidden="true" size={14} /></a>}
      </div>

      {(item.explanation || item.virtue) && (
        <div className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
          {item.explanation && <p className="text-sm leading-relaxed text-muted-foreground"><strong className="text-foreground">المعنى:</strong> {item.explanation}</p>}
          {item.virtue && <p className="text-sm leading-relaxed text-muted-foreground"><strong className="text-foreground">الفضل:</strong> {item.virtue}</p>}
        </div>
      )}

      {item.audioUrl && <audio className="w-full" controls preload="none" src={item.audioUrl} aria-label={`تشغيل ${item.title}`} />}

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <div className="flex flex-wrap gap-2">
          <button type="button" className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border px-3 text-sm font-semibold hover:bg-muted" onClick={() => void copyText()} aria-label={`نسخ ${item.title}`}>
            <Copy aria-hidden="true" size={16} /> نسخ
          </button>
          <button type="button" className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border px-3 text-sm font-semibold hover:bg-muted" onClick={() => void shareItem()} aria-label={`مشاركة ${item.title}`}>
            <Share2 aria-hidden="true" size={16} /> مشاركة
          </button>
          <button type="button" className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-3 text-sm font-semibold hover:bg-muted ${favorite ? 'border-primary text-primary' : 'border-border'}`} onClick={onFavorite} aria-pressed={favorite} aria-label={`${favorite ? 'إزالة من' : 'إضافة إلى'} المفضلة: ${item.title}`}>
            {favorite ? <Check aria-hidden="true" size={16} /> : <Bookmark aria-hidden="true" size={16} />} {favorite ? 'في المفضلة' : 'إضافة للمفضلة'}
          </button>
        </div>
        <nav className="flex items-center gap-2" aria-label="التنقل بين الأذكار">
          <button type="button" className="inline-flex min-h-10 items-center gap-1 rounded-full px-3 text-sm font-semibold text-muted-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40" onClick={() => onNavigate(index - 1)} disabled={index === 0}>
            <ChevronRight aria-hidden="true" size={17} /> السابق
          </button>
          <button type="button" className="inline-flex min-h-10 items-center gap-1 rounded-full px-3 text-sm font-semibold text-muted-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40" onClick={() => onNavigate(index + 1)} disabled={index === total - 1}>
            التالي <ChevronLeft aria-hidden="true" size={17} />
          </button>
        </nav>
      </footer>
    </article>
  )
}
