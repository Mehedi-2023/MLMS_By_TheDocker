import { ArrowRight } from 'lucide-react';
import { BLOG_ARTICLES, type BlogArticle } from './articles';

export function BlogSection({ onOpen }: { onOpen: (article: BlogArticle) => void }) {
  return (
    <section
      id="blog"
      className="max-w-[1320px] mx-auto px-4 sm:px-8 py-16 border-b border-slate-200 dark:border-slate-800"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
        <div>
          <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
            04. Company Journal &amp; Field Stories
          </p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Inside Meridian Operations
          </h2>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Read how our lending model, agricultural cooperatives, and security controls work.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {BLOG_ARTICLES.map((post) => (
          <article
            key={post.id}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col justify-between"
          >
            <div>
              <div className="aspect-[4/3] bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <img
                  src={post.image}
                  alt={post.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>{post.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{post.publishedAt}</span>
                  <span aria-hidden="true">·</span>
                  <span>{post.readTime}</span>
                </div>
                <h3 className="mt-2.5 text-lg font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                  {post.title}
                </h3>
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {post.excerpt}
                </p>
              </div>
            </div>
            <div className="px-6 pb-6">
              <button
                type="button"
                onClick={() => onOpen(post)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap"
              >
                Read Full Story
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
