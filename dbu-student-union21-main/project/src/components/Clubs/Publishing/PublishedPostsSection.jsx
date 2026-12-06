import React, { useState, useEffect } from 'react';
import { AlertCircle, Calendar, MapPin } from 'lucide-react';
import { apiService, resolveAssetUrl } from '../../../services/api';

export function PublishedPostsSection({ clubId }) {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchPublishedPosts = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await apiService.getClubPosts(clubId, { page: 1, limit: 6 });
        if (response.success) {
          const published = response.posts.filter((p) => p.status === 'published');
          setPosts(published);
        }
      } catch (err) {
        setError(err?.message || 'Failed to load posts');
      } finally {
        setLoading(false);
      }
    };

    if (clubId) {
      fetchPublishedPosts();
    }
  }, [clubId]);

  if (loading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="bg-slate-50 border border-slate-200 rounded-lg p-4 animate-pulse"
          >
            <div className="h-4 bg-slate-200 rounded w-2/3 mb-2" />
            <div className="h-3 bg-slate-100 rounded w-1/2" />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-3.5 flex items-start gap-3">
        <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
        <div>
          <p className="text-xs text-red-700 font-medium">Error loading posts</p>
          <p className="text-xs text-red-600">{error}</p>
        </div>
      </div>
    );
  }

  if (posts.length === 0) {
    return (
      <p className="text-sm text-slate-500">
        No published posts yet. Check back soon for club news and updates.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {posts.map((post) => (
        <article
          key={post._id}
          className="bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-slate-300 transition-colors"
        >
          {post.image && (
            <div className="w-full h-44 bg-slate-100 overflow-hidden">
              <img
                src={resolveAssetUrl(post.image)}
                alt={post.title}
                className="w-full h-full object-cover"
                onError={(e) => {
                  e.target.style.display = 'none';
                }}
              />
            </div>
          )}
          <div className="p-4">
            <div className="flex items-start justify-between gap-2 mb-1.5">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                {post.type && (
                  <span className="inline-block px-2 py-0.5 rounded text-[11px] font-semibold bg-[#0B2240] text-white">
                    {post.type}
                  </span>
                )}
                {post.isFeaturedOnHome && (
                  <span className="inline-block px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                    Featured
                  </span>
                )}
              </div>
              <span className="text-xs text-slate-500 shrink-0">
                {post.publishedAt
                  ? new Date(post.publishedAt).toLocaleDateString()
                  : ''}
              </span>
            </div>

            <h3 className="text-base font-bold text-slate-900">{post.title}</h3>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed line-clamp-3">
              {post.description || post.content}
            </p>

            {(post.eventDate || post.location) && (
              <div className="flex flex-wrap gap-3 mt-2.5 text-xs text-slate-500">
                {post.eventDate && (
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {new Date(post.eventDate).toLocaleDateString()}
                  </span>
                )}
                {post.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {post.location}
                  </span>
                )}
              </div>
            )}

            {post.author && typeof post.author === 'object' && (
              <p className="text-xs text-slate-400 mt-2.5">
                Posted by {post.author.name || 'Club Leadership'}
              </p>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}
