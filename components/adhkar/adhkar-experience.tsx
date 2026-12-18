'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import useSWR from 'swr'
import { ArrowRight, BookHeart, Search, ShieldCheck } from 'lucide-react'
import { useSession } from '@/lib/auth-client'
import AdhkarItemCard from '@/components/adhkar/adhkar-item-card'
import type { AdhkarCategory, AdhkarResponse } from '@/lib/adhkar/types'

const groupOptions = [
  { value: 'daily', label: 'الأذكار اليومية' },
  { value: 'life', label: 'مواقف الحياة' },
  { value: 'duas', label: 'الأدعية' },
  { value: 'all', label: 'كل التصنيفات' },
  { value: 'favorites', label: 'مفضلتي' },
] as const

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url)
  if (!response.ok) throw new Error('تعذر تحميل الأذكار.')
  return response.json() as Promise<T>
}

export default function AdhkarExperience({ isAdmin }: { isAdmin: boolean }) {
  const { data: sessionData } = useSession()
  const user = sessionData?.user
  const { data: favoriteData, mutate: refreshFavorites } = useSWR<{ items: { itemType: string; itemKey: string }[] }>(user ? '/api/favorites' : null, fetchJson)
  const [guestFavorites, setGuestFavorites] = useState<string[]>([])
  const [group, setGroup] = useState<string>('daily')
  const [type, setType] = useState<'all' | 'dhikr' | 'dua'>('all')
  const [categorySlug, setCategorySlug] = useState('')
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [page, setPage] = useState(1)
  const [activeIndex, setActiveIndex] = useState(0)
  const [showDiacritics, setShowDiacritics] = useState(true)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    try {
      const value: unknown = JSON.parse(window.localStorage.getItem('basseera-adhkar-favorites') ?? '[]')
      if (Array.isArray(value)) setGuestFavorites(value.filter((id): id is string => typeof id === 'string').slice(0, 100))
    } catch {
      setGuestFavorites([])
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 220)
    return () => window.clearTimeout(timer)
  }, [search])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const requestedType = params.get('type')
    if (requestedType === 'dua') {
      setType('dua')
      setGroup('duas')
    } else if (requestedType === 'dhikr') {
      setType('dhikr')
      setGroup('daily')
    }
    const requestedCategory = params.get('category')
    if (requestedCategory) setCategorySlug(requestedCategory)
    const requestedQuery = params.get('q')
    if (requestedQuery) setSearch(requestedQuery)
  }, [])

  const favoriteIds = useMemo(() => user
    ? (favoriteData?.items ?? []).filter(item => item.itemType === 'adhkar').map(item => item.itemKey)
    : guestFavorites, [favoriteData?.items, guestFavorites, user])

  const requestUrl = useMemo(() => {
    const params = new URLSearchParams({ group, page: String(page), limit: '24' })
    if (type !== 'all') params.set('type', type)
    if (categorySlug) params.set('category', categorySlug)
    if (debouncedSearch) params.set('q', debouncedSearch)
    if (group === 'favorites') params.set('favorites', favoriteIds.join(','))
    return `/api/adhkar?${params.toString()}`
  }, [group, page, type, categorySlug, debouncedSearch, favoriteIds])

  const { data, error, isLoading, mutate } = useSWR<AdhkarResponse>(requestUrl, fetchJson)
  const categories: AdhkarCategory[] = data?.categories ?? []
  const visibleCategories = categories.filter(category => group === 'all' || group === 'favorites' || category.groupSlug === group)
  const items = data?.items ?? []
  const categoryLabels = useMemo(() => new Map(categories.map(category => [category.slug, category.label])), [categories])

  useEffect(() => setActiveIndex(0), [requestUrl])

  const notify = (message: string) => {
    setNotice(message)
    window.setTimeout(() => setNotice(''), 2600)
  }

  const changeGroup = (nextGroup: string) => {
    setGroup(nextGroup)
    setCategorySlug('')
    setPage(1)
    if (nextGroup === 'duas') setType('dua')
    else if (type === 'dua') setType('all')
  }

  const toggleFavorite = async (itemId: string) => {
    const isSaved = favoriteIds.includes(itemId)
    if (!user) {
      const next = isSaved ? guestFavorites.filter(id => id !== itemId) : [...guestFavorites, itemId].slice(-100)
      setGuestFavorites(next)
      try {
        window.localStorage.setItem('basseera-adhkar-favorites', JSON.stringify(next))
        notify(isSaved ? 'أزيل من المفضلة' : 'حُفظ في مفضلتك على هذا الجهاز')
      } catch {
        notify('تعذر حفظ المفضلة في هذا المتصفح')
      }
      return
    }

    try {
      const response = await fetch('/api/favorites', {
        method: isSaved ? 'DELETE' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemType: 'adhkar', itemKey: itemId }),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.error || 'تعذر تحديث المفضلة.')
      await Promise.all([refreshFavorites(), mutate()])
      notify(isSaved ? 'أزيل من المفضلة' : 'حُفظ في مفضلتك وتتم مزامنته مع حسابك')
    } catch (favoriteError) {
      notify(favoriteError instanceof Error ? favoriteError.message : 'تعذر تحديث المفضلة.')
    }
  }

  const navigateToItem = (index: number) => {
    setActiveIndex(index)
    document.getElementById(`adhkar-item-${items[index]?.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  return (
    <main dir="rtl" className="min-h-dvh bg-background px-4 pb-20 pt-8 text-foreground md:px-8 md:pt-12">
      <div className="mx-auto flex max-w-6xl flex-col gap-8">
        <header className="flex flex-col gap-6 border-b border-border pb-7 md:flex-row md:items-end md:justify-between">
          <div className="flex max-w-3xl flex-col gap-3">
            <Link href="/" className="inline-flex w-fit items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-primary"><ArrowRight aria-hidden="true" size={17} /> العودة إلى بصيرة</Link>
            <p className="text-sm font-bold tracking-wide text-primary">مكتبة بصيرة · القرآن والسنة</p>
            <h1 className="text-balance text-4xl font-bold leading-tight tracking-tight md:text-5xl">الأذكار والأدعية</h1>
            <p className="max-w-2xl text-pretty leading-relaxed text-muted-foreground">تصفّح التصنيفات، اعثر على النص بالبحث، وارجع إلى مصدره. لا نعرض درجة حديث أو فضلًا إلا إذا أُضيف له توثيق.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border px-4 text-sm font-semibold hover:bg-muted"><BookHeart aria-hidden="true" size={17} /> الصفحة الرئيسية</Link>
            {isAdmin && <Link href="/admin/adhkar" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-primary/50 px-4 text-sm font-semibold text-primary hover:bg-muted"><ShieldCheck aria-hidden="true" size={17} /> إدارة المحتوى</Link>}
          </div>
        </header>

        <section className="flex flex-col gap-4" aria-label="البحث والتصفية">
          <label className="relative flex min-h-14 items-center gap-3 rounded-2xl border border-border bg-card px-4 focus-within:border-primary">
            <Search aria-hidden="true" size={20} className="shrink-0 text-primary" />
            <span className="sr-only">البحث في نصوص الأذكار والأدعية والتصنيفات</span>
            <input className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground" value={search} onChange={event => { setSearch(event.target.value); setPage(1) }} placeholder="ابحث بالنص أو الاسم أو التصنيف أو المصدر" />
            {search && <button type="button" className="rounded-full px-2 py-1 text-sm text-muted-foreground hover:bg-muted" onClick={() => { setSearch(''); setPage(1) }}>مسح البحث</button>}
          </label>
          <div className="flex flex-wrap gap-2" role="group" aria-label="مجموعات المحتوى">
            {groupOptions.map(option => <button key={option.value} type="button" aria-pressed={group === option.value} className={`min-h-10 rounded-full border px-4 text-sm font-semibold transition ${group === option.value ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-muted-foreground hover:text-foreground'}`} onClick={() => changeGroup(option.value)}>{option.label}</button>)}
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-sm font-semibold text-muted-foreground">
              التصنيف
              <select className="min-h-11 min-w-60 rounded-xl border border-border bg-card px-3 text-foreground" value={categorySlug} onChange={event => { setCategorySlug(event.target.value); setPage(1) }}>
                <option value="">كل تصنيفات هذه المجموعة</option>
                {visibleCategories.map(category => <option key={category.slug} value={category.slug}>{category.label} · {category.itemCount ?? 0}</option>)}
              </select>
            </label>
            <label className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm font-semibold">
              <input type="checkbox" checked={showDiacritics} onChange={event => setShowDiacritics(event.target.checked)} /> إظهار التشكيل
            </label>
            <span className="pb-2 text-sm text-muted-foreground" aria-live="polite">{data ? `${data.total} نتيجة` : ''}</span>
          </div>
        </section>

        {isLoading && <p className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground" role="status">جارٍ تحميل المحتوى…</p>}
        {error && <p className="rounded-2xl border border-destructive/40 bg-destructive/10 p-5 text-sm text-destructive" role="alert">تعذر تحميل المحتوى. حاول تحديث الصفحة بعد قليل.</p>}
        {!isLoading && !error && items.length === 0 && (
          <section className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-border bg-card p-8 text-center md:p-12">
            <BookHeart aria-hidden="true" size={30} className="text-primary" />
            <h2 className="text-xl font-bold">لا توجد نصوص مطابقة</h2>
            <p className="max-w-lg text-sm leading-relaxed text-muted-foreground">جرّب تغيير التصنيف أو البحث. بعض التصنيفات لا تتوفر لها نصوص موثقة بعد، ولن نملأها بتكرار أو نص غير منسوب.</p>
            {group === 'favorites' && !user && <p className="text-xs text-muted-foreground">مفضلتك محفوظة على هذا الجهاز فقط حتى تسجّل الدخول.</p>}
          </section>
        )}

        {items.length > 0 && (
          <section className="flex flex-col gap-4" aria-label="نتائج الأذكار والأدعية">
            {items.map((item, index) => <AdhkarItemCard key={item.id} item={item} categoryLabel={categoryLabels.get(item.categorySlug) ?? 'ذكر مأثور'} index={index} total={items.length} active={activeIndex === index} showDiacritics={showDiacritics} favorite={favoriteIds.includes(item.id)} onFavorite={() => void toggleFavorite(item.id)} onNavigate={navigateToItem} onNotice={notify} />)}
          </section>
        )}

        {data && (data.page > 1 || data.hasMore) && <nav className="flex items-center justify-center gap-3" aria-label="صفحات النتائج">
          <button type="button" disabled={page <= 1} onClick={() => { setPage(current => Math.max(1, current - 1)); window.scrollTo({ top: 0, behavior: 'smooth' }) }} className="min-h-11 rounded-full border border-border px-5 font-semibold disabled:opacity-40">السابق</button>
          <span className="text-sm text-muted-foreground">صفحة {data.page}</span>
          <button type="button" disabled={!data.hasMore} onClick={() => { setPage(current => current + 1); window.scrollTo({ top: 0, behavior: 'smooth' }) }} className="min-h-11 rounded-full border border-border px-5 font-semibold disabled:opacity-40">التالي</button>
        </nav>}

        <footer className="flex flex-wrap items-start gap-3 border-t border-border pt-5 text-sm leading-relaxed text-muted-foreground">
          <ShieldCheck aria-hidden="true" size={18} className="mt-0.5 shrink-0 text-primary" />
          <p className="max-w-4xl">المصدر ودرجة الحديث والفضل تظهر بحسب البيانات المتاحة لكل نص. الخانات غير المتوفرة لا تعني حكمًا على الحديث؛ تُترك بلا نسبة حتى تراجعها الإدارة.</p>
        </footer>
      </div>
      {notice && <div className="fixed bottom-5 left-1/2 z-40 -translate-x-1/2 rounded-full border border-border bg-card px-5 py-3 text-sm font-semibold shadow-lg" role="status">{notice}</div>}
    </main>
  )
}
