import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BLOG_TAGS, DEMO_BLOG_POSTS } from '../data/constants';
import { useAuth } from '../context/AuthContext';
import { useSiteData } from '../context/SiteDataContext';
import { blogExcerpt, formatBlogDate } from '../lib/format';
import { blogBodyToPlainText, extractInlineImageUrls, sanitizeMediaUrl } from '../lib/sanitize';
import type { BlogPost } from '../types';
import { BlogComposer } from '../components/blog/BlogComposer';
import { LoadingBar } from '../components/common/LoadingBar';
import { BlogModal } from '../components/modals/BlogModal';

export function BlogPage({ isActive }: { isActive: boolean }) {
  const { isAdminAuthed } = useAuth();
  const { blogPosts, blogPostsLoading, ensureBlogLoaded } = useSiteData();
  const [searchParams, setSearchParams] = useSearchParams();

  const [filter, setFilter] = useState('All');
  const [editingPost, setEditingPost] = useState<BlogPost | null>(null);

  useEffect(() => {
    ensureBlogLoaded();
  }, [ensureBlogLoaded]);

  const isDemo = blogPosts.length === 0;
  const sourcePosts = isDemo ? DEMO_BLOG_POSTS : blogPosts;

  const filteredPosts = useMemo(() => {
    const sorted = sourcePosts.slice().sort((a, b) => {
      if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
    if (filter === 'All') return sorted;
    return sorted.filter((post) => (post.tags || []).includes(filter));
  }, [sourcePosts, filter]);

  const postParam = searchParams.get('post');
  const modalPostId = postParam != null && postParam !== '' ? Number(postParam) : null;
  const modalPost =
    modalPostId != null && !Number.isNaN(modalPostId)
      ? sourcePosts.find((p) => p.id === modalPostId) || null
      : null;

  const setModalPostId = (id: number | null) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (id == null) next.delete('post');
      else next.set('post', String(id));
      return next;
    });
  };

  return (
    <div className={`page${isActive ? ' active' : ''}`} id="page-blog">
      <h1 className="hero-title" style={{ fontSize: 52 }}>
        Blog
      </h1>
      <p className="tagline">Artistic &amp; semi-personal yapping, provided to you by yours truly.</p>

      <BlogComposer
        isAdminAuthed={isAdminAuthed}
        editingPost={editingPost}
        onDoneEditing={() => setEditingPost(null)}
      />

      <div className="blog-filter-row">
        <label className="field-label" htmlFor="blogFilterSelect" style={{ margin: 0 }}>
          filter by category
        </label>
        <select
          id="blogFilterSelect"
          className="blog-filter-select"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          {['All', ...BLOG_TAGS].map((tag) => (
            <option key={tag} value={tag}>
              {tag}
            </option>
          ))}
        </select>
      </div>

      <div className="blog-feed" id="blogFeed">
        {!blogPosts.length && blogPostsLoading ? (
          <LoadingBar label="Loading posts..." />
        ) : filteredPosts.length === 0 ? (
          <p className="blog-empty-note">
            {blogPosts.length ? `No posts in "${filter}" yet.` : 'No posts yet — check back soon.'}
          </p>
        ) : (
          filteredPosts.map((post) => {
            const thumbs = post.thumbnails || [];
            const inlineFallback = thumbs.length ? null : extractInlineImageUrls(post.body || '')[0];
            const firstThumb = sanitizeMediaUrl(thumbs[0] || inlineFallback, {
              allowDataImage: true,
              allowBlob: true,
            });
            return (
              <button
                key={post.id}
                type="button"
                className={`blog-post-card${post.pinned ? ' pinned' : ''}`}
                onClick={() => setModalPostId(post.id)}
              >
                {firstThumb &&
                  (thumbs.length > 1 ? (
                    <div className="blog-post-image-wrap">
                      <img
                        className="blog-post-image"
                        src={firstThumb}
                        alt=""
                        loading="lazy"
                        decoding="async"
                      />
                      <span className="blog-post-image-count">+{thumbs.length - 1}</span>
                    </div>
                  ) : (
                    <img
                      className="blog-post-image"
                      src={firstThumb}
                      alt=""
                      loading="lazy"
                      decoding="async"
                    />
                  ))}
                <div className="blog-post-body-wrap">
                  {post.pinned && <p className="blog-post-pin-label">PINNED</p>}
                  <h2 className="blog-post-title">{post.title}</h2>
                  <p className="blog-post-date">{formatBlogDate(post.created_at)}</p>
                  <p className="blog-post-text">
                    {blogExcerpt(blogBodyToPlainText(post.body), 20, 160)}
                  </p>
                </div>
              </button>
            );
          })
        )}
      </div>

      <BlogModal
        post={modalPost}
        isDemo={isDemo}
        onClose={() => setModalPostId(null)}
        onEdit={(p) => setEditingPost(p)}
      />
    </div>
  );
}
