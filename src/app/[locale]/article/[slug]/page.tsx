import { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Home, ChevronLeft, Clock, Eye, MapPin, Calendar, Sparkles, Tag } from 'lucide-react'
import { ArticleCard } from '@/components/home/ArticleCard'
import { ArticleGallery, ReadingProgress, ShareButtons } from '@/components/article/ArticleExtras'
import { SmartImage } from '@/components/ui/SmartImage'
import { imageFallback } from '@/lib/image-fallbacks'
import { GiscusComments } from '@/components/integrations/GiscusComments'
import { ViewCounter } from '@/components/article/ViewCounter'
import { Reveal } from '@/components/ui/Reveal'
import { CuneiformDivider } from '@/components/brand/Brand'
import { getArticleBySlug, getArticles, getAuthorById, getCategories } from '@/lib/data'
import type { Locale } from '@/lib/mock-data'

/* ديناميكي: المقالة تُصنع لحظياً عند الطلب — ظهور فوري بعد النشر بلا انتظار بناء */
export const dynamic = 'force-dynamic'

const UI: Record<Locale, any> = {
  ar: {
    home: 'الرئيسية', readTime: 'دقيقة قراءة', views: 'قراءة', share: 'شارك الخبر',
    tags: 'الوسوم', related: 'أخبار ذات صلة', by: 'بقلم', notFound: 'المقال غير موجود',
    breaking: 'عاجل', sources: 'المصادر', comments: 'التعليقات',
  },
  ku: {
    home: 'سەرەکی', readTime: 'خولەک خوێندنەوە', views: 'خوێندنەوە', share: 'هاوبەشکردن',
    tags: 'تاگەکان', related: 'هەواڵی پەیوەندیدار', by: 'لەلایەن', notFound: 'وتار نەدۆزرایەوە',
    breaking: 'بەپەلە', sources: 'سەرچاوەکان', comments: 'تێبینییەکان',
  },
  en: {
    home: 'Home', readTime: 'min read', views: 'views', share: 'Share',
    tags: 'Tags', related: 'Related News', by: 'By', notFound: 'Article not found',
    breaking: 'BREAKING', sources: 'Sources', comments: 'Comments',
  },
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params
  const article = await getArticleBySlug(slug)
  if (!article) return { title: 'المقال غير موجود' }

  const tr = article.translations.find((t) => t.locale === locale) || article.translations[0]
  const cleanLocale = locale === 'en' ? 'en' : 'ar'
  return {
    title: tr?.title || '',
    description: tr?.excerpt || '',
    alternates: {
      canonical: `/article/${slug}`,
      languages: {
        ar: `/ar/article/${slug}`, en: `/en/article/${slug}`,
      },
    },
    openGraph: {
      type: 'article',
      url: `https://iraqnow.pages.dev/${cleanLocale}/article/${slug}`,
      title: tr?.title,
      description: tr?.excerpt,
      images: article.image ? [{ url: article.image, width: 1200, height: 630 }] : [],
      publishedTime: article.publishedAt,
    },
  }
}

export default async function ArticlePage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale: rawLocale, slug } = await params
  const locale = (['ar', 'ku', 'en'].includes(rawLocale) ? rawLocale : 'ar') as Locale
  const t = UI[locale]
  const dir = locale === 'en' ? 'ltr' : 'rtl'

  const article = await getArticleBySlug(slug)
  if (!article) notFound()

  const [author, allCategories, { articles: related }] = await Promise.all([
    getAuthorById(article.authorId),
    getCategories(),
    getArticles({ categorySlug: article.categorySlug, excludeId: article.id, limit: 3 }),
  ])

  const tr = article.translations.find((x) => x.locale === locale) || article.translations[0]
  const category = allCategories.find((c) => c.slug === article.categorySlug)
  const catName = category?.translations.find((x) => x.locale === locale)?.name || category?.translations[0]?.name || ''
  const govName = article.governorateSlug

  const title = tr?.title || ''
  const paragraphs = (tr?.content || '').split('\n').filter((p) => p.trim())

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: title,
    description: tr?.excerpt,
    image: article.gallery?.length ? article.gallery : article.image ? [article.image] : [],
    datePublished: article.publishedAt,
    dateModified: article.updatedAt,
    inLanguage: locale === 'ku' ? 'ckb' : locale,
    author: author ? { '@type': 'Person', name: author.name, url: `https://iraqnow.pages.dev/${locale}/author/${author.slug}` } : { '@type': 'Organization', name: 'Iraq Now' },
    publisher: {
      '@type': 'NewsMediaOrganization',
      name: 'العراق الآن — Iraq Now',
      logo: { '@type': 'ImageObject', url: 'https://iraqnow.pages.dev/icon.png' },
    },
    mainEntityOfPage: `https://iraqnow.pages.dev/${locale}/article/${slug}`,
    isAccessibleForFree: true,
    keywords: ((article as any).tags || []).join(', '),
  }

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'الرئيسية', item: `https://iraqnow.pages.dev/${locale}` },
      ...(category ? [{ '@type': 'ListItem', position: 2, name: catName, item: `https://iraqnow.pages.dev/${locale}/category/${category.slug}` }] : []),
      { '@type': 'ListItem', position: category ? 3 : 2, name: title },
    ],
  }

  return (
    <div dir={dir} className="min-h-screen bg-[var(--background)]">
      <ReadingProgress />
      <ViewCounter slug={slug} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd).replace(/</g, '\\u003c') }} />

      <article className="container-main max-w-4xl py-8 lg:py-12">
        {/* Breadcrumbs */}
        <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
          <Link href={`/${locale}`} className="flex items-center gap-1.5 transition-colors hover:text-[var(--foreground)]">
            <Home className="h-3.5 w-3.5" />
            {t.home}
          </Link>
          <ChevronLeft className="h-3.5 w-3.5 ltr:rotate-180" />
          {category && (
            <>
              <Link href={`/${locale}/category/${category.slug}`} className="transition-colors hover:text-[var(--foreground)]">
                {catName}
              </Link>
              <ChevronLeft className="h-3.5 w-3.5 ltr:rotate-180" />
            </>
          )}
          <span className="line-clamp-1 max-w-48 font-medium text-[var(--muted)]">{title}</span>
        </nav>

        {/* الشارات والعنوان */}
        <Reveal>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {article.breaking && (
              <span className="badge badge-live font-kufi text-[11px] font-bold">
                <Sparkles className="h-3.5 w-3.5" />
                {t.breaking}
              </span>
            )}
            {category && (
              <Link href={`/${locale}/category/${category.slug}`} className="badge badge-gold text-[11px]">
                {catName}
              </Link>
            )}
            {govName && (
              <span className="badge badge-lapis text-[11px]">
                <MapPin className="h-3 w-3" />
                {govName}
              </span>
            )}
          </div>

          <h1 className="font-kufi text-2xl font-bold leading-[1.3] text-[var(--foreground)] text-balance sm:text-3xl lg:text-4xl">
            {title}
          </h1>

          <p className="mt-4 text-base leading-relaxed text-[var(--muted)] sm:text-lg">
            {tr?.excerpt}
          </p>
        </Reveal>

        {/* الميتا */}
        <Reveal delay={100}>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-y border-[var(--border)] py-4">
            <div className="flex items-center gap-3">
              {author?.avatar ? (
                <img src={author.avatar} alt="" className="h-11 w-11 rounded-xl object-cover ring-2 ring-[var(--border-strong)]" />
              ) : (
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-lapis-600 to-lapis-900 font-kufi text-sm font-bold text-white/70">
                  {author?.name?.charAt(0) || 'IQ'}
                </span>
              )}
              <div>
                {author ? (
                  <Link href={`/${locale}/author/${author.slug}`} className="font-kufi text-sm font-bold text-[var(--foreground)] transition-colors hover:text-[var(--foreground)]">
                    {t.by} {author.name}
                  </Link>
                ) : (
                  <p className="font-kufi text-sm font-bold text-[var(--foreground)]">{t.by} العراق الآن</p>
                )}
                <div className="mt-0.5 flex items-center gap-3 text-[11px] text-[var(--muted)]">
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    {article.publishedAt ? new Date(article.publishedAt).toLocaleDateString(locale === 'ar' ? 'ar-IQ' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : '—'}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {article.readingTime} {t.readTime}
                  </span>
                  <span className="flex items-center gap-1">
                    <Eye className="h-3 w-3" />
                    {article.viewCount.toLocaleString(locale === 'ar' ? 'ar-IQ' : 'en-US')} {t.views}
                  </span>
                </div>
              </div>
            </div>

            <ShareButtons url={`https://iraqnow.pages.dev/${locale}/article/${slug}`} title={title} />
          </div>
        </Reveal>

        {/* شارة رأي/تحليل + تنبيه التصحيح */}
        {article.isOpinion && (
          <Reveal delay={60}>
            <div className="mt-6 flex items-center gap-2 rounded-xl border border-gold-500/40 bg-gold-500/10 px-4 py-3 text-xs font-bold text-gold-700" role="note">
              <Sparkles className="h-4 w-4" />
              {locale === 'en'
                ? 'This article is opinion / analysis — it does not represent straight news reporting.'
                : 'هذا المحتوى رأي أو تحليل — لا يمثل تغطية إخبارية مباشرة.'}
            </div>
          </Reveal>
        )}

        {/* الصورة الرئيسية */}
        {article.image && (
          <Reveal delay={150}>
            <figure className="mt-8">
              <SmartImage
                src={article.image}
                fallback={imageFallback(article.categorySlug)}
                alt={title}
                eager
                className="aspect-[16/9] w-full rounded-3xl border border-[var(--border)] object-cover shadow-2xl shadow-lapis-900/15"
              />
              <figcaption className="mt-3 text-center text-xs text-[var(--muted)]">
                {tr?.excerpt?.slice(0, 80)}...
              </figcaption>
            </figure>
          </Reveal>
        )}

        {/* المحتوى */}
        <Reveal delay={200}>
          <div className="mt-8">
            {paragraphs.map((para, i) => (
              <p
                key={i}
                className="mb-6 text-base leading-[2.1] text-[var(--foreground)] sm:text-[17px]"
              >
                {para}
              </p>
            ))}
          </div>
        </Reveal>

        {/* معرض الصور المتعدد */}
        {article.gallery && article.gallery.length > 1 && (
          <ArticleGallery images={article.gallery} alt={title} />
        )}

        {/* الوسوم */}
        {article.tagSlugs?.length > 0 && (
          <div className="mt-8 flex flex-wrap items-center gap-2">
            <Tag className="h-4 w-4 text-[var(--muted)]" />
            {article.tagSlugs.map((tag) => (
              <span key={tag} className="badge badge-gold">{tag}</span>
            ))}
          </div>
        )}

        {/* نظام التعليقات — Giscus (يظهر عند تفعيله) */}
        <GiscusComments locale={locale} title={title} />

        <CuneiformDivider variant="star" className="my-10 opacity-40" />

        {/* بطاقة الكاتب */}
        {author && (
          <Reveal>
            <Link
              href={`/${locale}/author/${author.slug}`}
              className="group flex flex-col items-center gap-4 rounded-3xl border border-line bg-gradient-to-b from-gold-500/[0.06] to-transparent p-6 text-center transition-all duration-300 hover:border-line-strong sm:flex-row sm:text-start"
            >
              <img src={author.avatar || ''} alt="" className="h-20 w-20 rounded-2xl object-cover ring-2 ring-[var(--border-strong)]" />
              <div className="flex-1">
                <p className="font-kufi text-lg font-bold text-[var(--foreground)] transition-colors group-hover:opacity-70">{author.name}</p>
                <p className="mt-0.5 text-xs text-[var(--muted)]">{author.jobTitle[locale] || author.jobTitle.ar}</p>
                <p className="mt-2 text-sm leading-relaxed text-[var(--muted)] line-clamp-2">
                  {author.bio[locale] || author.bio.ar}
                </p>
              </div>
            </Link>
          </Reveal>
        )}

        {/* المصدر الأصلي */}
        {article.sourceUrl && (
          <div className="mt-6 rounded-2xl border border-line bg-cream p-4">
            <p className="text-xs text-[var(--muted)]">
              {locale === 'en' ? 'Original source: ' : 'المصدر الأصلي: '}
              <a
                href={article.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-lapis-700 underline decoration-gold-500/50 underline-offset-4 hover:text-lapis-900"
              >
                {article.source || article.sourceUrl.replace(/^https?:\/\//, '').slice(0, 60)}
              </a>
            </p>
          </div>
        )}

        {/* ملاحظة التصحيح */}
        {article.correctionNote && (
          <div className="mt-4 rounded-2xl border-2 border-dashed border-gold-500/40 bg-gold-500/5 p-4" role="note">
            <p className="mb-1 text-xs font-bold text-gold-700">
              {locale === 'en' ? 'Correction' : 'تصحيح'}
            </p>
            <p className="text-xs leading-relaxed text-[var(--muted)]">{article.correctionNote}</p>
          </div>
        )}

        {/* الإبلاغ عن خطأ */}
        <div className="mt-6 flex items-center justify-between rounded-2xl border border-line bg-cream px-5 py-3.5">
          <p className="text-xs text-[var(--muted)]">
            {locale === 'en' ? 'Spot an error in this article?' : 'وجدت خطأ في هذا المقال؟'}
          </p>
          <a
            href={`mailto:info@iraqnow.iq?subject=${encodeURIComponent('تصحيح: ' + (tr?.title || '').slice(0, 60))}`}
            className="text-xs font-bold text-lapis-700 underline decoration-gold-500/50 underline-offset-4 hover:text-lapis-900"
          >
            {locale === 'en' ? 'Report it' : 'أبلغ عن الخطأ'}
          </a>
        </div>
      </article>

      {/* أخبار ذات صلة */}
      {related.length > 0 && (
        <section className="border-t border-[var(--border)] bg-[var(--card-bg)]/50 py-12">
          <div className="container-main">
            <Reveal>
              <h2 className="section-title mb-8 font-kufi text-xl font-bold lg:text-2xl">{t.related}</h2>
            </Reveal>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((rel, i) => {
                const cat = allCategories.find((c) => c.slug === rel.categorySlug)
                const cardArticle = {
                  ...rel,
                  media: rel.image ? [{ media: { url: rel.image, alt: '' } }] : [],
                  category: cat ? { slug: cat.slug, translations: cat.translations } : undefined,
                  author: author ? { name: author.name } : undefined,
                }
                return (
                  <Reveal key={rel.id} delay={i * 80}>
                    <ArticleCard article={cardArticle as any} locale={locale} />
                  </Reveal>
                )
              })}
            </div>
          </div>
        </section>
      )}
    </div>
  )
}


