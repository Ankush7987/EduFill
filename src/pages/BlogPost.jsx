 import React, { useEffect, useMemo, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  Calendar,
  User,
  ArrowLeft,
  Tag,
  ArrowRight,
  Sparkles,
  Clock,
  CheckCircle2,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import SEO from '../components/SEO';
import Footer from '../components/Footer';
import { getApiBaseUrl } from '../utils/apiBase';

const API_BASE_URL = getApiBaseUrl();

const SITE_URL = (import.meta.env.VITE_SITE_URL || 'https://edufills.com').replace(/\/$/, '');
const fallbackImage = 'https://placehold.co/1200x700/EFF6FF/0F766E?text=Edufills+Blog';

const apiUrl = (path) => `${API_BASE_URL}${path}`;

function resolveAuthorName(author) {
  if (!author) return 'Edufills Experts';
  if (typeof author === 'object') return author.name || 'Edufills Experts';
  return String(author).trim() || 'Edufills Experts';
}

function resolveAuthorUrl(author, authorUrl) {
  if (authorUrl) return authorUrl;
  if (author && typeof author === 'object' && author.url) return author.url;
  return '';
}

function normalizeKeywordList(value) {
  if (Array.isArray(value)) return value.map((v) => String(v || '').trim()).filter(Boolean);
  if (!value) return [];
  return String(value).split(',').map((v) => v.trim()).filter(Boolean);
}

function normalizeBlog(blog = {}) {
  const authorName = resolveAuthorName(blog.author);
  const authorLink = resolveAuthorUrl(blog.author, blog.authorUrl);
  const tagsList = normalizeKeywordList(blog.tags);
  const seoKeywordsList = normalizeKeywordList(blog.seoKeywords);
  const combinedTags = tagsList.length ? tagsList : seoKeywordsList;

  return {
    ...blog,
    _id: blog._id || blog.id || blog.slug,
    title: blog.title || 'Edufills Blog',
    slug: blog.slug || blog._id || '',
    metaTitle: blog.metaTitle || '',
    metaDescription: blog.metaDescription || '',
    canonicalUrl: blog.canonicalUrl || '',
    noIndex: Boolean(blog.noIndex),
    excerpt: blog.excerpt || 'Read the latest Edufills update and helpful student guide.',
    content: blog.content || '',
    coverImage: blog.coverImage || '',
    coverImageAlt: blog.coverImageAlt || blog.title || 'Edufills Blog',
    ogImage: blog.ogImage || blog.coverImage || '',
    category: blog.category || 'Edufills Guide',
    author: authorName,
    authorBio: blog.authorBio || '',
    authorUrl: authorLink,
    tags: combinedTags,
    seoKeywords: seoKeywordsList.length ? seoKeywordsList.join(', ') : combinedTags.join(', '),
    faqItems: Array.isArray(blog.faqItems) ? blog.faqItems.filter((f) => f?.question && f?.answer) : [],
    readingTime: Number(blog.readingTime) || null,
    publishedAt: blog.publishedAt || blog.createdAt || blog.updatedAt || null,
    createdAt: blog.createdAt || blog.updatedAt || null,
    updatedAt: blog.updatedAt || blog.publishedAt || blog.createdAt || null,
  };
}

function normalizeBlogListResponse(data) {
  const rawBlogs = Array.isArray(data) ? data : data?.blogs || data?.data || data?.results || [];
  return rawBlogs.map(normalizeBlog);
}

function formatDate(dateValue) {
  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) {
    return 'Latest';
  }

  return date.toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function sanitizeBlogHtml(html = '') {
  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return String(html || '')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  const parser = new DOMParser();
  const documentHtml = parser.parseFromString(String(html), 'text/html');

  documentHtml
    .querySelectorAll(
      'script, style, object, embed, iframe, frame, frameset, form, input, button, textarea, select, option, base, meta, link, svg, math, template, noscript'
    )
    .forEach((element) => element.remove());

  const isSafeUrl = (rawVal, tagName, attrName) => {
    const trimmed = String(rawVal || '').trim();
    if (!trimmed) return false;
    // Strip control/whitespace obfuscation before checking scheme
    const normalized = trimmed.replace(/[\u0000-\u001F\u007F\s]+/g, '').toLowerCase();
    if (/^(javascript|vbscript|file):/.test(normalized)) return false;
    if (normalized.startsWith('data:')) {
      return (
        tagName === 'img' &&
        attrName === 'src' &&
        /^data:image\/(png|jpeg|jpg|gif|webp);base64,[a-z0-9+/=]+$/i.test(normalized)
      );
    }
    return (
      normalized.startsWith('http://') ||
      normalized.startsWith('https://') ||
      normalized.startsWith('/') ||
      normalized.startsWith('#') ||
      normalized.startsWith('mailto:') ||
      normalized.startsWith('tel:')
    );
  };

  documentHtml.querySelectorAll('*').forEach((element) => {
    const tagName = element.tagName.toLowerCase();
    Array.from(element.attributes).forEach((attribute) => {
      const name = attribute.name.toLowerCase();
      const value = String(attribute.value || '');

      if (name.startsWith('on') || name === 'srcdoc' || name === 'formaction' || name === 'xlink:href') {
        element.removeAttribute(attribute.name);
        return;
      }

      if (name === 'href' || name === 'src' || name === 'poster' || name === 'action') {
        if (!isSafeUrl(value, tagName, name)) {
          element.removeAttribute(attribute.name);
        }
      }

      if (name === 'style' && /expression\s*\(|javascript:|behavior\s*:|@import|-moz-binding/i.test(value)) {
        element.removeAttribute(attribute.name);
      }
    });

    if (tagName === 'a' && element.getAttribute('target') === '_blank') {
      element.setAttribute('rel', 'noopener noreferrer');
    }
  });

  return documentHtml.body.innerHTML;
}

function BlogImage({ src, alt, className }) {
  return (
    <img
      src={src || fallbackImage}
      alt={alt || 'Edufills Blog'}
      loading="lazy"
      decoding="async"
      className={className}
      onError={(event) => {
        event.currentTarget.src = fallbackImage;
      }}
    />
  );
}

export default function BlogPost() {
  const { slug } = useParams();
  const navigate = useNavigate();

  const ssrBlog = useMemo(() => {
    if (typeof document === 'undefined' || !slug) return null;
    try {
      const el = document.getElementById('__EDUFILLS_SSR_DATA__');
      if (!el?.textContent) return null;
      const parsed = JSON.parse(el.textContent);
      if (parsed?.type !== 'blog' || !parsed?.item) return null;
      if (String(parsed.slug || '').toLowerCase() === String(slug).toLowerCase()) {
        return normalizeBlog(parsed.item);
      }
      return null;
    } catch {
      return null;
    }
  }, [slug]);

  const [blog, setBlog] = useState(() => ssrBlog);
  const [recentBlogs, setRecentBlogs] = useState([]);
  const [loading, setLoading] = useState(() => !ssrBlog);
  const [errorMessage, setErrorMessage] = useState('');
  const [isExplicitNotFound, setIsExplicitNotFound] = useState(false);

  const safeContent = useMemo(() => sanitizeBlogHtml(blog?.content || ''), [blog?.content]);

  useEffect(() => {
    window.scrollTo(0, 0);

    if (!slug) {
      setBlog(null);
      setLoading(false);
      setIsExplicitNotFound(true);
      setErrorMessage('Invalid blog URL.');
      return undefined;
    }

    const controller = new AbortController();

    const fetchBlogData = async () => {
      if (!ssrBlog) setLoading(true);
      setErrorMessage('');
      setIsExplicitNotFound(false);

      try {
        const [blogRes, allBlogsRes] = await Promise.all([
          axios.get(apiUrl(`/api/blogs/${encodeURIComponent(slug)}`), {
            signal: controller.signal,
          }),
          axios.get(apiUrl('/api/blogs'), {
            signal: controller.signal,
            params: {
              page: 1,
              limit: 4,
              status: 'Published',
              sort: 'latest',
            },
          }),
        ]);

        const currentBlog = normalizeBlog(blogRes.data?.blog || blogRes.data?.data || blogRes.data);
        const allBlogs = normalizeBlogListResponse(allBlogsRes.data);

        setBlog(currentBlog);
        setRecentBlogs(
          allBlogs
            .filter((item) => item.slug && item.slug !== currentBlog.slug)
            .slice(0, 3)
        );
      } catch (error) {
        if (error.name !== 'CanceledError' && error.code !== 'ERR_CANCELED') {
          if (import.meta.env.DEV) {
            console.warn('Blog fetch error:', error);
          }

          const httpStatus = error?.response?.status;
          if (ssrBlog && httpStatus !== 404) {
            return;
          }
          setBlog(null);
          setIsExplicitNotFound(httpStatus === 404);
          setErrorMessage('Article load nahi ho paaya. Please API/server check karein.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchBlogData();

    return () => controller.abort();
  }, [slug, ssrBlog]);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 gap-4 px-4 text-center">
        <Loader2 className="h-12 w-12 animate-spin text-emerald-600" />
        <p className="text-sm font-bold text-gray-500">Loading Edufills article...</p>
      </div>
    );
  }

  if (!blog) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 px-4 text-center">
        <SEO
          title={isExplicitNotFound ? 'Article Not Found | Edufills' : 'Edufills Blog'}
          description="Read verified exam guides and student updates on Edufills."
          url={`/blog/${slug || ''}`}
          noindex={isExplicitNotFound}
        />
        <div className="w-16 h-16 rounded-full bg-red-50 text-red-500 flex items-center justify-center mb-5">
          <AlertCircle size={34} />
        </div>

        <h1 className="text-3xl font-black text-gray-800 mb-3">Article Not Found</h1>

        <p className="text-sm font-semibold text-gray-500 mb-6 max-w-md">
          {errorMessage || 'The article you are looking for does not exist or has been moved.'}
        </p>

        <Link to="/blogs" className="text-emerald-600 font-bold hover:underline">
          ← Back to Blogs
        </Link>
      </div>
    );
  }

  const seoTitle = blog.metaTitle || `${blog.title} | Edufills Insights`;
  const seoDesc = blog.metaDescription || blog.excerpt;
  const canonicalUrl = blog.canonicalUrl || `${SITE_URL}/blog/${blog.slug}`;
  const publishedIso = blog.publishedAt && !Number.isNaN(new Date(blog.publishedAt).getTime())
    ? new Date(blog.publishedAt).toISOString()
    : undefined;
  const modifiedIso = blog.updatedAt && !Number.isNaN(new Date(blog.updatedAt).getTime())
    ? new Date(blog.updatedAt).toISOString()
    : publishedIso;
  const computedReadingTime =
    blog.readingTime ||
    Math.max(1, Math.round(String(blog.content || blog.excerpt || '').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length / 200));

  const blogPostingSchema = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: blog.title,
    description: seoDesc,
    image: blog.ogImage || blog.coverImage || `${SITE_URL}/seo-banner.jpg`,
    url: canonicalUrl,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': canonicalUrl,
    },
    ...(publishedIso ? { datePublished: publishedIso } : {}),
    ...(modifiedIso ? { dateModified: modifiedIso } : {}),
    articleSection: blog.category,
    keywords: blog.seoKeywords || blog.tags.join(', '),
    author: {
      '@type': /edufill|team|editorial|staff|expert/i.test(blog.author || '') ? 'Organization' : 'Person',
      name: blog.author,
      ...(blog.authorUrl ? { url: blog.authorUrl } : {}),
    },
    publisher: {
      '@type': 'Organization',
      name: 'Edufills',
      url: SITE_URL,
      logo: {
        '@type': 'ImageObject',
        url: `${SITE_URL}/logo.png`,
      },
    },
    inLanguage: 'en-IN',
  };

  const faqSchema = blog.faqItems.length > 0
    ? {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: blog.faqItems.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.answer,
          },
        })),
      }
    : null;

  const schemas = [blogPostingSchema, ...(faqSchema ? [faqSchema] : [])];

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col font-sans selection:bg-emerald-200 overflow-x-hidden">
      <SEO
        title={seoTitle}
        description={seoDesc}
        keywords={blog.seoKeywords}
        url={`/blog/${blog.slug}`}
        canonical={canonicalUrl}
        image={blog.ogImage || blog.coverImage || `${SITE_URL}/seo-banner.jpg`}
        imageAlt={blog.coverImageAlt || blog.title}
        type="article"
        noindex={blog.noIndex}
        author={blog.author}
        publishedTime={publishedIso}
        modifiedTime={modifiedIso}
        section={blog.category}
        tags={blog.tags}
        breadcrumbs={[
          { name: 'Home', url: '/' },
          { name: 'Blogs', url: '/blogs' },
          { name: blog.title, url: `/blog/${blog.slug}` },
        ]}
        schema={schemas}
      />

      <div className="bg-white border-b border-gray-200 pt-6 pb-8 md:pt-12 md:pb-16 w-full">
        <div className="max-w-7xl mx-auto px-4 md:px-8">
          <nav aria-label="Breadcrumb" className="mb-3 sm:mb-4 text-xs font-bold text-gray-400 flex items-center flex-wrap gap-2">
            <Link to="/" className="hover:text-emerald-600 transition-colors">Home</Link>
            <span aria-hidden="true">/</span>
            <Link to="/blogs" className="hover:text-emerald-600 transition-colors">Blogs</Link>
            <span aria-hidden="true">/</span>
            <span className="text-gray-600 truncate max-w-[200px] sm:max-w-md" aria-current="page">{blog.title}</span>
          </nav>

          <Link
            to="/blogs"
            className="inline-flex items-center gap-2 text-gray-400 hover:text-emerald-600 font-bold mb-4 sm:mb-6 transition-colors text-xs sm:text-sm"
          >
            <ArrowLeft size={16} /> Back to All Articles
          </Link>

          <div className="max-w-4xl">
            <div className="inline-flex items-center gap-2 bg-emerald-50 text-emerald-700 font-bold text-[10px] md:text-xs uppercase tracking-widest px-3 py-1.5 rounded-full mb-3.5 sm:mb-6 border border-emerald-100">
              {blog.category}
            </div>

            <h1 className="text-2xl min-[380px]:text-3xl md:text-4xl lg:text-5xl font-black text-gray-900 leading-[1.2] mb-4 sm:mb-6 tracking-tight break-words">
              {blog.title}
            </h1>

            <div className="flex flex-wrap items-center gap-4 md:gap-6 text-xs md:text-sm font-bold text-gray-500">
              <time dateTime={publishedIso} className="flex items-center gap-1.5">
                <Calendar size={16} className="text-emerald-500" /> {formatDate(blog.publishedAt || blog.createdAt)}
              </time>
              <span className="flex items-center gap-1.5">
                <User size={16} className="text-emerald-500" /> {blog.author}
              </span>
              <span className="flex items-center gap-1.5">
                <Clock size={16} className="text-emerald-500" /> {computedReadingTime} min read
              </span>
            </div>
          </div>
        </div>
      </div>

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 md:px-8 py-10 md:py-16 grid grid-cols-1 lg:grid-cols-3 gap-10 lg:gap-16">
        <div className="lg:col-span-2 min-w-0 w-full overflow-hidden">
          {blog.coverImage && (
            <div className="w-full h-[250px] md:h-[400px] rounded-3xl overflow-hidden mb-10 shadow-sm border border-gray-100 bg-gray-100">
              <BlogImage src={blog.coverImage} alt={blog.coverImageAlt || blog.title} className="w-full h-full object-cover" />
            </div>
          )}

          {safeContent ? (
            <article
              className="edufill-article-prose w-full max-w-full break-words text-[16px] md:text-[17.5px] text-gray-700 leading-[1.82] font-medium
              [&_h2]:text-2xl [&_h2]:md:text-3xl [&_h2]:font-black [&_h2]:text-gray-900 [&_h2]:mt-10 [&_h2]:mb-4
              [&_h3]:text-xl [&_h3]:md:text-2xl [&_h3]:font-bold [&_h3]:text-gray-900 [&_h3]:mt-8 [&_h3]:mb-3
              [&_p]:mb-6 [&_p]:break-words
              [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:mb-6 [&_ol>li]:mb-3
              [&_ul]:list-none [&_ul]:pl-0 [&_ul]:mb-6 [&_ul>li]:mb-3 [&_ul>li]:pl-6 [&_ul>li]:relative [&_ul>li]:before:content-['•'] [&_ul>li]:before:absolute [&_ul>li]:before:left-0 [&_ul>li]:before:text-emerald-500 [&_ul>li]:before:font-bold [&_ul>li]:before:text-xl
              [&_blockquote]:border-l-4 [&_blockquote]:border-emerald-500 [&_blockquote]:pl-5 [&_blockquote]:py-2 [&_blockquote]:my-6 [&_blockquote]:bg-emerald-50 [&_blockquote]:rounded-r-xl
              [&_strong]:text-gray-900 [&_a]:text-emerald-600 [&_a]:font-bold hover:[&_a]:underline [&_a]:break-words
              [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded-xl [&_img]:my-6 [&_img]:border [&_img]:border-gray-100
              [&_table]:block [&_table]:w-full [&_table]:overflow-x-auto [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:p-4
              [&_iframe]:max-w-full [&_iframe]:w-full [&_iframe]:rounded-xl [&_iframe]:my-6"
              style={{ overflowWrap: 'anywhere' }}
              dangerouslySetInnerHTML={{ __html: safeContent }}
            />
          ) : (
            <div className="bg-white border border-gray-200 rounded-3xl p-8 text-center text-gray-500 font-bold">
              Content will be available soon.
            </div>
          )}

          {blog.faqItems.length > 0 && (
            <section className="mt-12 bg-white border border-gray-200 rounded-3xl p-6 md:p-8 shadow-sm">
              <h2 className="text-xl md:text-2xl font-black text-gray-900 mb-5">
                Frequently Asked Questions
              </h2>
              <div className="space-y-4">
                {blog.faqItems.map((item, idx) => (
                  <div key={idx} className="border border-gray-100 rounded-2xl p-4 bg-gray-50/60">
                    <h3 className="text-sm md:text-base font-black text-gray-900 mb-1.5">
                      {item.question}
                    </h3>
                    <p className="text-sm text-gray-600 font-medium leading-relaxed">
                      {item.answer}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {blog.seoKeywords && (
            <div className="mt-12 pt-8 border-t border-gray-200">
              <h4 className="text-sm font-bold text-gray-900 mb-4 flex items-center gap-2">
                <Tag size={16} /> Related Topics
              </h4>
              <div className="flex items-center gap-2 flex-wrap">
                {blog.seoKeywords
                  .split(',')
                  .map((keyword) => keyword.trim())
                  .filter(Boolean)
                  .map((keyword) => (
                    <span
                      key={keyword}
                      className="bg-white border border-gray-200 text-gray-500 text-[10px] md:text-xs font-bold px-3 py-1.5 rounded-full uppercase tracking-wider hover:border-emerald-200 hover:text-emerald-600 transition-colors cursor-default"
                    >
                      {keyword}
                    </span>
                  ))}
              </div>
            </div>
          )}
        </div>

        <aside className="lg:col-span-1 space-y-8 w-full max-w-full">
          <div className="bg-gray-900 rounded-[2rem] p-8 shadow-xl relative overflow-hidden group w-full">
            <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/20 blur-3xl rounded-full pointer-events-none group-hover:bg-emerald-500/30 transition-colors" />

            <div className="inline-flex items-center gap-1.5 bg-gray-800 text-emerald-400 font-bold text-[10px] uppercase tracking-widest px-3 py-1.5 rounded-full mb-5 border border-gray-700">
              <Sparkles size={14} /> Premium Service
            </div>

            <h3 className="text-2xl font-black text-white mb-3 leading-tight">
              Tired of long queues at the Cyber Cafe?
            </h3>
            <p className="text-gray-400 text-sm font-medium mb-6 leading-relaxed">
              Let Edufills experts fill your exam forms carefully while you focus on your studies.
            </p>

            <ul className="space-y-3 mb-8 w-full">
              <li className="flex items-center gap-2 text-sm text-gray-300 font-bold">
                <CheckCircle2 size={16} className="text-emerald-500 shrink-0" /> Careful Checking
              </li>
              <li className="flex items-center gap-2 text-sm text-gray-300 font-bold">
                <CheckCircle2 size={16} className="text-emerald-500 shrink-0" /> WhatsApp Tracking
              </li>
              <li className="flex items-center gap-2 text-sm text-gray-300 font-bold">
                <CheckCircle2 size={16} className="text-emerald-500 shrink-0" /> Secure Documents
              </li>
            </ul>

            <button
              type="button"
              onClick={() => navigate('/book-slot')}
              className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-black py-3.5 rounded-xl flex justify-center items-center gap-2 transition-all active:scale-95 shadow-[0_0_20px_rgba(16,185,129,0.3)] hover:shadow-[0_0_30px_rgba(16,185,129,0.5)]"
            >
              Book Your Slot <ArrowRight size={18} />
            </button>
          </div>

          {recentBlogs.length > 0 && (
            <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm w-full">
              <h3 className="text-lg font-black text-gray-900 mb-6 flex items-center gap-2 border-b border-gray-100 pb-4">
                <Clock size={18} className="text-emerald-600" /> Latest Reads
              </h3>

              <div className="space-y-6 w-full">
                {recentBlogs.map((recent) => (
                  <Link
                    key={recent._id || recent.slug}
                    to={`/blog/${recent.slug}`}
                    className="group flex gap-4 items-start w-full"
                  >
                    <div className="w-20 h-20 rounded-2xl overflow-hidden bg-gray-100 shrink-0 border border-gray-100">
                      <BlogImage
                        src={recent.coverImage}
                        alt={recent.title}
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider mb-1 truncate">
                        {recent.category}
                      </div>
                      <h4 className="text-sm font-bold text-gray-900 leading-snug group-hover:text-emerald-600 transition-colors line-clamp-2">
                        {recent.title}
                      </h4>
                      <div className="text-xs text-gray-400 font-medium mt-1.5">
                        {formatDate(recent.createdAt)}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </aside>
      </main>

      <Footer />
    </div>
  );
}
