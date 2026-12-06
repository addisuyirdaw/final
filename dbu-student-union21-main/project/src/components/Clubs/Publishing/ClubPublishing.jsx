import React, { useState, useEffect, useRef } from 'react';
import {
  Plus,
  Edit,
  Trash2,
  Eye,
  Send,
  Calendar,
  MapPin,
  FileText,
  Loader,
  CheckCircle,
  Upload,
  Star,
  X,
} from 'lucide-react';
import { apiService, resolveAssetUrl } from '../../../services/api';
import toast from 'react-hot-toast';

const EMPTY_FORM = {
  title: '',
  content: '',
  type: 'Announcement',
  description: '',
  imageUrl: '',
  eventDate: '',
  location: '',
  requestHomepageFeature: false,
};

export const ClubPublishing = ({ clubId }) => {
  const [activeTab, setActiveTab] = useState('drafts');
  const [posts, setPosts] = useState({ drafts: [], published: [] });
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [previewPost, setPreviewPost] = useState(null);
  const [editingPost, setEditingPost] = useState(null);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [totalPages, setTotalPages] = useState(1);

  const [formData, setFormData] = useState(EMPTY_FORM);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState('');
  const [removeExistingImage, setRemoveExistingImage] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    fetchPosts();
  }, [clubId, page]);

  const fetchPosts = async () => {
    setLoading(true);
    try {
      const response = await apiService.getClubPosts(clubId, { page, limit: pageSize });
      if (response.success) {
        const drafts = response.posts.filter((p) => p.status === 'draft');
        const published = response.posts.filter((p) => p.status === 'published');
        setPosts({ drafts, published });
        setTotalPages(response.pages || 1);
      }
    } catch (error) {
      console.error('Error fetching posts:', error);
      toast.error(error.message || 'Failed to fetch club posts');
    } finally {
      setLoading(false);
    }
  };

  const resetFormState = () => {
    setFormData(EMPTY_FORM);
    setImageFile(null);
    setImagePreviewUrl('');
    setRemoveExistingImage(false);
    setEditingPost(null);
    setShowCreateForm(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleImageSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please select a valid image file (JPG, PNG, GIF, or WebP).');
      return;
    }
    setImageFile(file);
    setRemoveExistingImage(false);
    setImagePreviewUrl(URL.createObjectURL(file));
  };

  const buildSubmissionPayload = (targetStatus) => {
    const fd = new FormData();
    fd.append('title', formData.title.trim());
    fd.append('content', formData.content.trim());
    fd.append('type', formData.type);
    fd.append('description', formData.description.trim());
    if (formData.eventDate) fd.append('eventDate', formData.eventDate);
    if (formData.location) fd.append('location', formData.location.trim());

    if (imageFile) {
      fd.append('image', imageFile);
    } else if (removeExistingImage) {
      fd.append('removeImage', 'true');
    } else if (formData.imageUrl.trim()) {
      fd.append('imageUrl', formData.imageUrl.trim());
    }

    if (targetStatus) {
      fd.append('status', targetStatus);
      if (targetStatus === 'published' && formData.requestHomepageFeature) {
        fd.append('requestHomepageFeature', 'true');
      }
    }
    return fd;
  };

  const handleCreatePost = async (targetStatus = 'draft') => {
    if (!formData.title.trim() || !formData.content.trim()) {
      toast.error('Title and content are required.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = buildSubmissionPayload(targetStatus);
      const response = await apiService.createClubPost(clubId, payload);
      if (response.success) {
        toast.success(targetStatus === 'published' ? 'Post published to club page!' : 'Post saved as draft.');
        resetFormState();
        setPage(1);
        setActiveTab(targetStatus === 'published' ? 'published' : 'drafts');
        await fetchPosts();
      }
    } catch (error) {
      console.error('Error creating post:', error);
      toast.error(error.message || 'Failed to create post');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditPost = async (e) => {
    e.preventDefault();
    if (!formData.title.trim() || !formData.content.trim()) {
      toast.error('Title and content are required.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = buildSubmissionPayload(null);
      const response = await apiService.editClubPost(clubId, editingPost._id, payload);
      if (response.success) {
        toast.success('Post updated successfully.');
        resetFormState();
        await fetchPosts();
      }
    } catch (error) {
      console.error('Error updating post:', error);
      toast.error(error.message || 'Failed to update post');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePublish = async (postId) => {
    try {
      const response = await apiService.publishClubPost(clubId, postId);
      if (response.success) {
        toast.success('Post published.');
        await fetchPosts();
      }
    } catch (error) {
      toast.error(error.message || 'Failed to publish post');
    }
  };

  const handleUnpublish = async (postId) => {
    try {
      const response = await apiService.unpublishClubPost(clubId, postId);
      if (response.success) {
        toast.success('Post moved back to drafts.');
        await fetchPosts();
      }
    } catch (error) {
      toast.error(error.message || 'Failed to unpublish post');
    }
  };

  const handleRequestFeature = async (postId) => {
    try {
      const response = await apiService.requestClubPostFeature(clubId, postId);
      if (response.success) {
        toast.success('Submitted for university homepage review.');
        await fetchPosts();
      }
    } catch (error) {
      toast.error(error.message || 'Failed to submit feature request');
    }
  };

  const handleDelete = async (postId) => {
    if (!window.confirm('Are you sure you want to delete this post?')) return;
    try {
      await apiService.deleteClubPost(clubId, postId);
      toast.success('Post deleted.');
      await fetchPosts();
    } catch (error) {
      toast.error(error.message || 'Failed to delete post');
    }
  };

  const handleEditClick = (post) => {
    setFormData({
      title: post.title || '',
      content: post.content || '',
      type: post.type || 'Announcement',
      description: post.description || '',
      imageUrl: post.image || '',
      eventDate: post.eventDate ? String(post.eventDate).split('T')[0] : '',
      location: post.location || '',
      requestHomepageFeature: false,
    });
    setImageFile(null);
    setRemoveExistingImage(false);
    setImagePreviewUrl(post.image ? resolveAssetUrl(post.image) : '');
    setEditingPost(post);
    setShowCreateForm(true);
  };

  const handlePreview = (post) => {
    setPreviewPost(post);
    setShowPreview(true);
  };

  const renderModerationBadge = (post) => {
    if (post.isFeaturedOnHome && post.moderationStatus === 'approved') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
          <Star size={12} /> Featured on Homepage
        </span>
      );
    }
    if (post.moderationStatus === 'pending') {
      return (
        <span className="inline-flex items-center text-xs font-semibold px-2 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200">
          Pending Homepage Review
        </span>
      );
    }
    if (post.moderationStatus === 'rejected') {
      return (
        <span
          className="inline-flex items-center text-xs font-semibold px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-200"
          title={post.moderationNote || 'Declined by university moderators'}
        >
          Feature Declined
        </span>
      );
    }
    return null;
  };

  const PostCard = ({ post, isPublished = false }) => (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden hover:shadow-md transition-shadow flex flex-col">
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

      <div className="p-4 flex-1 flex flex-col">
        <div className="flex flex-wrap items-center gap-1.5 mb-2">
          <span className="text-xs font-semibold bg-[#0B2240] text-white px-2 py-0.5 rounded">
            {post.type}
          </span>
          <span
            className={`text-xs font-semibold px-2 py-0.5 rounded border ${
              isPublished
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-slate-100 text-slate-700 border-slate-200'
            }`}
          >
            {isPublished ? 'Published' : 'Draft'}
          </span>
          {renderModerationBadge(post)}
        </div>

        <h3 className="font-bold text-base text-slate-900 mb-1.5 line-clamp-2">{post.title}</h3>
        <p className="text-sm text-slate-600 line-clamp-3 mb-3 flex-1">
          {post.description || post.content}
        </p>

        {(post.eventDate || post.location || (isPublished && post.publishedAt)) && (
          <div className="text-xs text-slate-500 space-y-1 mb-3 pt-2 border-t border-slate-100">
            {isPublished && post.publishedAt && (
              <div>Published {new Date(post.publishedAt).toLocaleDateString()}</div>
            )}
            {post.eventDate && (
              <div className="flex items-center gap-1">
                <Calendar size={12} /> Event: {new Date(post.eventDate).toLocaleDateString()}
              </div>
            )}
            {post.location && (
              <div className="flex items-center gap-1">
                <MapPin size={12} /> {post.location}
              </div>
            )}
          </div>
        )}

        {post.moderationStatus === 'rejected' && post.moderationNote && (
          <div className="mb-3 px-2.5 py-2 rounded bg-red-50 border border-red-200 text-xs text-red-700">
            Moderator note: {post.moderationNote}
          </div>
        )}

        <div className="flex gap-1.5 flex-wrap pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={() => handlePreview(post)}
            className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition"
          >
            <Eye size={14} /> Preview
          </button>

          <button
            type="button"
            onClick={() => handleEditClick(post)}
            className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 rounded-lg transition"
          >
            <Edit size={14} /> Edit
          </button>

          {!isPublished && (
            <button
              type="button"
              onClick={() => handlePublish(post._id)}
              disabled={loading}
              className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition disabled:opacity-50"
            >
              <Send size={14} /> Publish
            </button>
          )}

          {isPublished && (
            <>
              <button
                type="button"
                onClick={() => handleUnpublish(post._id)}
                disabled={loading}
                className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg transition disabled:opacity-50"
              >
                Unpublish
              </button>
              {!post.isFeaturedOnHome && post.moderationStatus !== 'pending' && (
                <button
                  type="button"
                  onClick={() => handleRequestFeature(post._id)}
                  className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 bg-[#0B2240] hover:bg-[#13345D] text-white rounded-lg transition"
                >
                  <Star size={13} /> Request Feature
                </button>
              )}
            </>
          )}

          <button
            type="button"
            onClick={() => handleDelete(post._id)}
            disabled={loading}
            className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg transition disabled:opacity-50 ml-auto"
          >
            <Trash2 size={14} /> Delete
          </button>
        </div>
      </div>
    </div>
  );

  const currentPosts = activeTab === 'drafts' ? posts.drafts : posts.published;

  return (
    <div className="bg-slate-50 rounded-xl p-5 sm:p-6 border border-slate-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div>
          <h2 className="text-xl font-bold text-[#0B2240]">Club Publishing Studio</h2>
          <p className="text-sm text-slate-600">
            Publish club posts with promotional images, then request university review to feature them on the homepage. Club posts cannot be published directly to the official hero carousel.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (showCreateForm) {
              resetFormState();
            } else {
              resetFormState();
              setShowCreateForm(true);
            }
          }}
          className="flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0B2240] text-white text-sm font-semibold rounded-lg hover:bg-[#13345D] transition shrink-0"
        >
          <Plus size={18} />
          {showCreateForm ? 'Close Editor' : 'New Post'}
        </button>
      </div>

      {/* Create / Edit Form */}
      {showCreateForm && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 sm:p-6 mb-6">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
            <h3 className="text-lg font-bold text-[#0B2240]">
              {editingPost ? `Edit Post (${editingPost.status === 'published' ? 'Published' : 'Draft'})` : 'Compose Club Post'}
            </h3>
            <button
              type="button"
              onClick={resetFormState}
              className="text-slate-400 hover:text-slate-700"
              aria-label="Close form"
            >
              <X size={20} />
            </button>
          </div>

          <form onSubmit={editingPost ? handleEditPost : (e) => { e.preventDefault(); handleCreatePost('draft'); }} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="title"
                  value={formData.title}
                  onChange={handleInputChange}
                  placeholder="Enter a clear headline for students"
                  maxLength={200}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2240]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Post Type
                </label>
                <select
                  name="type"
                  value={formData.type}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2240]"
                >
                  <option value="Announcement">Announcement</option>
                  <option value="News">News</option>
                  <option value="Event">Event</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Short Summary (shown on cards)
              </label>
              <input
                type="text"
                name="description"
                value={formData.description}
                onChange={handleInputChange}
                placeholder="One-sentence summary of the update (optional)"
                maxLength={400}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2240]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Full Content <span className="text-red-500">*</span>
              </label>
              <textarea
                name="content"
                value={formData.content}
                onChange={handleInputChange}
                placeholder="Write the complete club announcement, article, or event overview..."
                rows={5}
                maxLength={5000}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2240]"
                required
              />
            </div>

            {/* Image Upload & Fallback URL */}
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
              <label className="block text-xs font-semibold text-slate-700">
                Cover Image (upload from device or paste URL)
              </label>

              {imagePreviewUrl && !removeExistingImage && (
                <div className="relative w-full max-w-sm">
                  <img
                    src={imagePreviewUrl}
                    alt="Post cover preview"
                    className="w-full h-36 object-cover rounded-lg border border-slate-200"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setImageFile(null);
                      setImagePreviewUrl('');
                      setRemoveExistingImage(true);
                      setFormData((p) => ({ ...p, imageUrl: '' }));
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="mt-1.5 text-xs font-semibold text-red-600 hover:text-red-700"
                  >
                    Remove image
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImageSelect}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full flex items-center justify-center gap-2 px-3 py-2 border border-slate-300 bg-white hover:bg-slate-100 rounded-lg text-xs font-semibold text-slate-700 transition"
                  >
                    <Upload size={15} />
                    {imageFile ? imageFile.name : 'Upload Image File (JPG/PNG/WebP)'}
                  </button>
                </div>

                <input
                  type="text"
                  name="imageUrl"
                  value={formData.imageUrl}
                  onChange={(e) => {
                    setImageFile(null);
                    setRemoveExistingImage(false);
                    setImagePreviewUrl(e.target.value ? resolveAssetUrl(e.target.value) : '');
                    handleInputChange(e);
                  }}
                  placeholder="Or paste https:// image URL"
                  className="w-full px-3 py-2 text-sm border border-slate-300 bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2240]"
                />
              </div>
            </div>

            {formData.type === 'Event' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    <Calendar size={14} className="inline mr-1" /> Event Date
                  </label>
                  <input
                    type="date"
                    name="eventDate"
                    value={formData.eventDate}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2240]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    <MapPin size={14} className="inline mr-1" /> Location
                  </label>
                  <input
                    type="text"
                    name="location"
                    value={formData.location}
                    onChange={handleInputChange}
                    placeholder="Hall / Campus venue"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2240]"
                  />
                </div>
              </div>
            )}

            {!editingPost && (
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  name="requestHomepageFeature"
                  checked={formData.requestHomepageFeature}
                  onChange={handleInputChange}
                  className="w-4 h-4 rounded border-slate-300"
                />
                Request university review to feature on public homepage (when publishing immediately)
              </label>
            )}

            <div className="flex flex-wrap gap-3 pt-2">
              {editingPost ? (
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 bg-[#0B2240] text-white text-sm font-semibold rounded-lg hover:bg-[#13345D] transition disabled:opacity-50 flex items-center gap-2"
                >
                  {submitting ? <Loader size={16} className="animate-spin" /> : <CheckCircle size={16} />}
                  Save Post Changes
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleCreatePost('published')}
                    className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg transition disabled:opacity-50 flex items-center gap-2"
                  >
                    {submitting ? <Loader size={16} className="animate-spin" /> : <Send size={16} />}
                    Publish Now
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleCreatePost('draft')}
                    className="px-5 py-2.5 bg-[#0B2240] hover:bg-[#13345D] text-white text-sm font-semibold rounded-lg transition disabled:opacity-50 flex items-center gap-2"
                  >
                    {submitting ? <Loader size={16} className="animate-spin" /> : <FileText size={16} />}
                    Save as Draft
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={resetFormState}
                className="px-4 py-2.5 bg-slate-200 text-slate-700 text-sm font-semibold rounded-lg hover:bg-slate-300 transition"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-4 mb-6 border-b border-slate-200">
        <button
          type="button"
          onClick={() => { setActiveTab('drafts'); setPage(1); }}
          className={`pb-3 px-4 text-sm font-bold transition ${
            activeTab === 'drafts'
              ? 'text-[#0B2240] border-b-2 border-[#C8922B]'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          Drafts ({posts.drafts.length})
        </button>
        <button
          type="button"
          onClick={() => { setActiveTab('published'); setPage(1); }}
          className={`pb-3 px-4 text-sm font-bold transition ${
            activeTab === 'published'
              ? 'text-[#0B2240] border-b-2 border-[#C8922B]'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          Published ({posts.published.length})
        </button>
      </div>

      {/* Loading State */}
      {loading && currentPosts.length === 0 && (
        <div className="text-center py-12">
          <Loader size={36} className="animate-spin mx-auto text-[#0B2240] mb-2" />
          <p className="text-sm text-slate-600">Loading posts...</p>
        </div>
      )}

      {/* Posts Grid */}
      {!loading && currentPosts.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
          {currentPosts.map((post) => (
            <PostCard key={post._id} post={post} isPublished={activeTab === 'published'} />
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && currentPosts.length === 0 && (
        <div className="text-center py-12 bg-white rounded-xl border border-dashed border-slate-300">
          <FileText size={40} className="mx-auto text-slate-400 mb-2" />
          <p className="text-sm font-medium text-slate-600">
            {activeTab === 'drafts'
              ? 'No draft posts yet. Create one to get started.'
              : 'No published posts yet. Draft a post or publish an update now.'}
          </p>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex justify-center gap-2 mt-6">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="px-4 py-2 bg-slate-200 text-slate-700 text-sm rounded disabled:opacity-50"
          >
            Previous
          </button>
          <span className="px-4 py-2 text-sm text-slate-700">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="px-4 py-2 bg-slate-200 text-slate-700 text-sm rounded disabled:opacity-50"
          >
            Next
          </button>
        </div>
      )}

      {/* Preview Modal */}
      {showPreview && previewPost && (
        <div className="fixed inset-0 bg-slate-950/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200">
            <div className="sticky top-0 bg-[#0B2240] text-white px-6 py-4 flex justify-between items-center">
              <h2 className="text-base font-bold">Post Preview</h2>
              <button
                type="button"
                onClick={() => setShowPreview(false)}
                className="text-slate-300 hover:text-white"
              >
                <X size={20} />
              </button>
            </div>
            <div className="p-6">
              {previewPost.image && (
                <img
                  src={resolveAssetUrl(previewPost.image)}
                  alt={previewPost.title}
                  className="w-full h-64 object-cover rounded-lg mb-4 border border-slate-200"
                  onError={(e) => { e.target.style.display = 'none'; }}
                />
              )}
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <span className="text-xs font-semibold bg-[#0B2240] text-white px-2.5 py-1 rounded">
                  {previewPost.type}
                </span>
                {renderModerationBadge(previewPost)}
                {previewPost.publishedAt && (
                  <span className="text-xs text-slate-500">
                    {new Date(previewPost.publishedAt).toLocaleDateString()}
                  </span>
                )}
              </div>
              <h3 className="text-2xl font-bold text-slate-900 mb-2">{previewPost.title}</h3>
              {previewPost.description && (
                <p className="text-sm font-medium text-slate-600 mb-3">{previewPost.description}</p>
              )}
              {previewPost.author && (
                <p className="text-xs text-slate-500 mb-4">
                  By {previewPost.author.name || 'Club Leadership'}
                </p>
              )}
              <div className="space-y-2 text-sm text-slate-700 leading-relaxed">
                {previewPost.content.split('\n').map((line, idx) => (
                  <p key={idx}>{line}</p>
                ))}
              </div>
              {previewPost.location && (
                <div className="mt-4 flex items-center gap-2 text-sm text-slate-600">
                  <MapPin size={16} /> {previewPost.location}
                </div>
              )}
              {previewPost.eventDate && (
                <div className="mt-2 flex items-center gap-2 text-sm text-slate-600">
                  <Calendar size={16} /> {new Date(previewPost.eventDate).toLocaleDateString()}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ClubPublishing;
