import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useAuth } from "../../contexts/AuthContext";
import { useNotifications } from "../../contexts/NotificationContext";
import {
  Plus,
  Calendar,
  MapPin,
  Clock,
  Eye,
  Heart,
  MessageCircle,
  Newspaper,
  Megaphone,
  Inbox,
  AlertTriangle,
  ShieldCheck,
  Star,
  CheckCircle,
  XCircle,
  EyeOff,
} from "lucide-react";
import { apiService, resolveAssetUrl } from "../../services/api";
import toast from "react-hot-toast";

// Strip technical system account names from public display
const TECHNICAL_NAME_PATTERN = /^(system\s*admin|club\s*admin|president\s*admin|admin|moderator|superuser|super\s*admin|clubs\s*coordinator|academic\s*affairs|council\s*president|council\s*secretary)$/i;
const sanitizeAuthorName = (name) => {
  if (!name) return null;
  if (TECHNICAL_NAME_PATTERN.test(typeof name === 'string' ? name.trim() : '')) return 'University Leadership';
  return typeof name === 'string' ? name : null;
};

export function Latest() {
  const { user } = useAuth();
  const isClubAdmin = user?.role === 'admin' || user?.role === 'club_admin' || user?.role === 'clubs_coordinator';
  const isAcademicAdmin = user?.role === 'academic_affairs';
  const isSpecialAdmin = isClubAdmin || isAcademicAdmin;
  const canManagePostsArr = (user?.isAdmin || user?.role === 'president' || isSpecialAdmin);
  const canModerateClubPosts = Boolean(
    user?.isAdmin ||
      ['admin', 'system_admin', 'council_president', 'council_secretary', 'clubs_coordinator', 'academic_affairs'].includes(
        user?.role
      )
  );
  const { markAsSeen } = useNotifications();
  const [activeTab, setActiveTab] = useState("News");
  const [posts, setPosts] = useState([]);
  const [moderationQueue, setModerationQueue] = useState([]);
  const [moderationLoading, setModerationLoading] = useState(false);
  const [moderationFilter, setModerationFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingPost, setEditingPost] = useState(null);

  const [newPost, setNewPost] = useState({
    title: "",
    content: "",
    type: "News",
    category: isAcademicAdmin ? "Academic" : (isClubAdmin ? "Club Related" : "General"),
    date: new Date().toISOString().split("T")[0],
    image: "",
    location: "",
    time: "",
    eventDate: "",
    important: false,
  });

  useEffect(() => {
    fetchPosts();
    markAsSeen('posts');
    if (canModerateClubPosts) {
      fetchModerationQueue();
    }
  }, [canModerateClubPosts]);

  const fetchModerationQueue = async () => {
    try {
      setModerationLoading(true);
      const res = await apiService.getPostModerationQueue("all");
      if (res.success && Array.isArray(res.posts)) {
        setModerationQueue(res.posts);
      }
    } catch (error) {
      console.error("Failed to fetch moderation queue:", error);
    } finally {
      setModerationLoading(false);
    }
  };

  const handleModeratePost = async (postId, action) => {
    let note = "";
    if (action === "reject_feature" || action === "unpublish") {
      const promptValue = window.prompt("Optional moderation note for the club admin:", "");
      if (promptValue === null) return;
      note = promptValue;
    }
    try {
      const res = await apiService.moderatePost(postId, action, note);
      if (res.success) {
        toast.success(res.message || "Moderation decision applied");
        await Promise.all([fetchModerationQueue(), fetchPosts()]);
      }
    } catch (error) {
      toast.error(error.message || "Failed to moderate post");
    }
  };

  const fetchPosts = async () => {
    try {
      setLoading(true);
      const response = await apiService.getPosts();
      console.log('Posts API response:', response);

      // Handle different response structures
      let postsData = [];
      if (Array.isArray(response)) {
        postsData = response;
      } else if (response.posts && Array.isArray(response.posts)) {
        postsData = response.posts;
      } else if (response.data && Array.isArray(response.data)) {
        postsData = response.data;
      } else if (response.success && response.posts) {
        postsData = response.posts;
      }

      setPosts(postsData);
    } catch (error) {
      console.error("Failed to fetch posts:", error);
      toast.error("Failed to load posts");
      setPosts([]);
    } finally {
      setLoading(false);
    }
  };

  const filteredPosts = posts.filter((post) => post.type === activeTab);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!user?.isAdmin && user?.role !== 'president' && !isSpecialAdmin) {
      toast.error("You do not have permission to create posts");
      return;
    }

    if (!newPost.title.trim() || !newPost.content.trim()) {
      toast.error("Title and content are required");
      return;
    }

    try {
      const postData = {
        title: newPost.title.trim(),
        content: newPost.content.trim(),
        type: newPost.type,
        category: newPost.category,
        date: newPost.date,
        image: newPost.image || null,
      };

      // Add event-specific fields
      if (newPost.type === "Event") {
        postData.location = newPost.location.trim();
        postData.time = newPost.time.trim();
        postData.eventDate = newPost.eventDate || newPost.date;
      }

      // Add announcement-specific fields
      if (newPost.type === "Announcement") {
        postData.important = newPost.important;
      }

      console.log('Creating post with data:', postData);

      const response = await apiService.createPost(postData);
      console.log('Create post response:', response);

      await fetchPosts(); // Refresh the posts list
      toast.success("Post created successfully!");

      // Reset form
      setNewPost({
        title: "",
        content: "",
        type: "News",
        category: isAcademicAdmin ? "Academic" : (isClubAdmin ? "Club Related" : "General"),
        date: new Date().toISOString().split("T")[0],
        image: "",
        location: "",
        time: "",
        eventDate: "",
        important: false,
      });
      setShowCreateForm(false);
    } catch (error) {
      console.error("Failed to create post:", error);
      toast.error(error.message || "Failed to create post");
    }
  };

  const handleDeletePost = async (postId) => {
    if (!user?.isAdmin && user?.role !== 'president' && !isSpecialAdmin) {
      toast.error("You do not have permission to delete posts");
      return;
    }

    if (!confirm("Are you sure you want to delete this post?")) {
      return;
    }

    try {
      await apiService.deletePost(postId);
      await fetchPosts();
      toast.success("Post deleted successfully!");
    } catch (error) {
      console.error("Failed to delete post:", error);
      toast.error("Failed to delete post");
    }
  };

  const handleUpdatePost = async (e) => {
    e.preventDefault();
    if (!editingPost) return;

    try {
      const response = await apiService.updatePost(editingPost._id || editingPost.id, editingPost);
      toast.success("Post updated successfully!");
      setEditingPost(null);
      fetchPosts();
    } catch (error) {
      console.error("Failed to update post:", error);
      toast.error(error.message || "Failed to update post");
    }
  };

  const startEditing = (post) => {
    setEditingPost({ ...post });
    setShowCreateForm(false);
  };

  const handleLikePost = async (postId) => {
    if (!user) {
      toast.error("Please login to like posts");
      return;
    }

    try {
      await apiService.likePost(postId);
      await fetchPosts(); // Refresh to show updated likes
    } catch (error) {
      console.error("Failed to like post:", error);
      toast.error("Failed to like post");
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-gray-100">
      {/* Header */}
      <section className="bg-[#0B2240] text-white py-14 border-b-4 border-[#C8922B]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#E3B34C] mb-2">
              Debre Berhan University Student Union
            </p>
            <h1 className="text-3xl md:text-5xl font-bold mb-3">Latest Updates & Events</h1>
            <p className="text-base md:text-lg text-slate-300 max-w-3xl mx-auto">
              Official campus news, upcoming events, announcements, and featured club highlights.
            </p>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          {/* Tabs Navigation */}
          <div className="flex flex-wrap border-b border-slate-200">
            {["News", "Event", "Announcement"].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-6 py-4 font-semibold text-sm sm:text-base flex-1 flex items-center justify-center gap-2 transition-colors ${activeTab === tab
                  ? "text-[#0B2240] border-b-2 border-[#C8922B] bg-slate-50"
                  : "text-slate-600 hover:bg-slate-50"
                  }`}>
                {tab === "News" && <Newspaper className="w-4 h-4" />}
                {tab === "Event" && <Calendar className="w-4 h-4" />}
                {tab === "Announcement" && <Megaphone className="w-4 h-4" />}
                <span>{tab}</span>
              </button>
            ))}
            {canModerateClubPosts && (
              <button
                onClick={() => setActiveTab("Moderation")}
                className={`px-6 py-4 font-semibold text-sm sm:text-base flex-1 flex items-center justify-center gap-2 transition-colors ${activeTab === "Moderation"
                  ? "text-[#0B2240] border-b-2 border-[#C8922B] bg-slate-50"
                  : "text-slate-600 hover:bg-slate-50"
                  }`}>
                <ShieldCheck className="w-4 h-4" />
                <span>Club Moderation</span>
                {moderationQueue.filter((p) => p.moderationStatus === "pending").length > 0 && (
                  <span className="px-2 py-0.5 text-xs rounded-full bg-[#C8922B] text-white">
                    {moderationQueue.filter((p) => p.moderationStatus === "pending").length}
                  </span>
                )}
              </button>
            )}
          </div>

          <div className="p-6">
            {activeTab === "Moderation" && canModerateClubPosts ? (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold text-[#0B2240]">Club Post Moderation Queue</h2>
                    <p className="text-sm text-slate-600">
                      Approve featured club stories for the public homepage, reject requests, or unpublish policy violations.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { id: "all", label: "All Club Posts" },
                      { id: "pending", label: "Pending Requests" },
                      { id: "approved", label: "Featured" },
                      { id: "rejected", label: "Rejected" },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setModerationFilter(f.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                          moderationFilter === f.id
                            ? "bg-[#0B2240] text-white border-[#0B2240]"
                            : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {moderationLoading ? (
                  <div className="py-10 text-center text-sm text-slate-500">Loading moderation queue...</div>
                ) : (
                  <div className="space-y-4">
                    {moderationQueue
                      .filter((p) => moderationFilter === "all" || p.moderationStatus === moderationFilter)
                      .map((post) => (
                        <div
                          key={post._id}
                          className="border border-slate-200 rounded-xl p-5 bg-white flex flex-col md:flex-row gap-4 justify-between"
                        >
                          <div className="space-y-2 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2.5 py-0.5 rounded bg-[#0B2240] text-white text-xs font-semibold">
                                {post.club_id?.name || "Club"}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-medium">
                                {post.type}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded text-xs font-semibold border ${
                                  post.status === "published"
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : "bg-slate-100 text-slate-600 border-slate-200"
                                }`}
                              >
                                {post.status}
                              </span>
                              {post.isFeaturedOnHome && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold">
                                  <Star className="w-3 h-3" /> Featured on Homepage
                                </span>
                              )}
                              {post.moderationStatus === "pending" && (
                                <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 text-xs font-semibold">
                                  Pending Review
                                </span>
                              )}
                            </div>
                            <h3 className="text-lg font-bold text-slate-900">{post.title}</h3>
                            <p className="text-sm text-slate-600 line-clamp-2">{post.description || post.content}</p>
                            <p className="text-xs text-slate-400">
                              Author: {post.author?.name || "Club Admin"} ({post.author?.username || ""})
                            </p>
                          </div>

                          <div className="flex flex-wrap md:flex-col gap-2 shrink-0 justify-start">
                            {!post.isFeaturedOnHome && (
                              <button
                                type="button"
                                onClick={() => handleModeratePost(post._id, "approve_feature")}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                              >
                                <CheckCircle className="w-3.5 h-3.5" /> Feature on Home
                              </button>
                            )}
                            {post.isFeaturedOnHome && (
                              <button
                                type="button"
                                onClick={() => handleModeratePost(post._id, "unfeature")}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold"
                              >
                                <EyeOff className="w-3.5 h-3.5" /> Remove Feature
                              </button>
                            )}
                            {post.moderationStatus === "pending" && (
                              <button
                                type="button"
                                onClick={() => handleModeratePost(post._id, "reject_feature")}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-semibold"
                              >
                                <XCircle className="w-3.5 h-3.5" /> Reject Feature
                              </button>
                            )}
                            {post.status === "published" ? (
                              <button
                                type="button"
                                onClick={() => handleModeratePost(post._id, "unpublish")}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-semibold"
                              >
                                Unpublish
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleModeratePost(post._id, "restore_publish")}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-semibold"
                              >
                                Restore Published
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    {moderationQueue.filter((p) => moderationFilter === "all" || p.moderationStatus === moderationFilter).length === 0 && (
                      <div className="py-12 text-center border border-dashed border-slate-300 rounded-xl text-sm text-slate-500">
                        No club posts match this moderation filter.
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
            <>
            {/* Admin Create/Edit Post Section */}
            {canManagePostsArr && (
              <div className="mb-8 bg-gray-50 rounded-xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-gray-900">
                    {editingPost ? `Edit ${editingPost.type}` : `Create New ${activeTab}`}
                  </h3>
                  {!editingPost && (
                    <button
                      onClick={() => setShowCreateForm(!showCreateForm)}
                      className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center">
                      <Plus className="w-4 h-4 mr-2" />
                      {showCreateForm ? "Cancel" : "Create Post"}
                    </button>
                  )}
                  {editingPost && (
                    <button
                      onClick={() => setEditingPost(null)}
                      className="bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700 transition-colors flex items-center">
                      Cancel Edit
                    </button>
                  )}
                </div>

                {(showCreateForm || editingPost) && (
                  <form onSubmit={editingPost ? handleUpdatePost : handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Title *
                        </label>
                        <input
                          type="text"
                          value={editingPost ? editingPost.title : newPost.title}
                          onChange={(e) =>
                            editingPost
                              ? setEditingPost({ ...editingPost, title: e.target.value })
                              : setNewPost({ ...newPost, title: e.target.value })
                          }
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                          placeholder="Enter post title"
                          required
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Type
                        </label>
                        <select
                          value={editingPost ? editingPost.type : newPost.type}
                          onChange={(e) =>
                            editingPost
                              ? setEditingPost({ ...editingPost, type: e.target.value })
                              : setNewPost({ ...newPost, type: e.target.value })
                          }
                          disabled={!!editingPost}
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500">
                          <option value="News">News</option>
                          <option value="Event">Event</option>
                          <option value="Announcement">Announcement</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Content *
                      </label>
                      <textarea
                        value={editingPost ? editingPost.content : newPost.content}
                        onChange={(e) =>
                          editingPost
                            ? setEditingPost({ ...editingPost, content: e.target.value })
                            : setNewPost({ ...newPost, content: e.target.value })
                        }
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                        rows="4"
                        placeholder="Enter post content"
                        required
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Category
                        </label>
                        <select
                          value={editingPost ? editingPost.category : newPost.category}
                          onChange={(e) =>
                            editingPost
                              ? setEditingPost({ ...editingPost, category: e.target.value })
                              : setNewPost({ ...newPost, category: e.target.value })
                          }
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500">
                          {isAcademicAdmin ? (
                            <option value="Academic">Academic</option>
                          ) : isClubAdmin ? (
                            <option value="Club Related">Club Related</option>
                          ) : (
                            <>
                              <option value="General">General</option>
                              <option value="Campus">Campus</option>
                              <option value="Academic">Academic</option>
                              <option value="Sports">Sports</option>
                              <option value="Research">Research</option>
                              <option value="Cultural">Cultural</option>
                              <option value="Club Related">Club Related</option>
                            </>
                          )}
                        </select>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Date
                        </label>
                        <input
                          type="date"
                          value={editingPost ? (editingPost.date ? editingPost.date.split('T')[0] : '') : newPost.date}
                          onChange={(e) =>
                            editingPost
                              ? setEditingPost({ ...editingPost, date: e.target.value })
                              : setNewPost({ ...newPost, date: e.target.value })
                          }
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                          required
                        />
                      </div>
                    </div>

                    {/* Event-specific fields */}
                    {(editingPost ? editingPost.type === "Event" : newPost.type === "Event") && (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Location
                          </label>
                          <input
                            type="text"
                            value={editingPost ? editingPost.location || '' : newPost.location}
                            onChange={(e) =>
                              editingPost
                                ? setEditingPost({ ...editingPost, location: e.target.value })
                                : setNewPost({ ...newPost, location: e.target.value })
                            }
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                            placeholder="Event location"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Time
                          </label>
                          <input
                            type="time"
                            value={editingPost ? editingPost.time || '' : newPost.time}
                            onChange={(e) =>
                              editingPost
                                ? setEditingPost({ ...editingPost, time: e.target.value })
                                : setNewPost({ ...newPost, time: e.target.value })
                            }
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Event Date
                          </label>
                          <input
                            type="date"
                            value={editingPost ? (editingPost.eventDate ? editingPost.eventDate.split('T')[0] : '') : newPost.eventDate}
                            onChange={(e) =>
                              editingPost
                                ? setEditingPost({ ...editingPost, eventDate: e.target.value })
                                : setNewPost({ ...newPost, eventDate: e.target.value })
                            }
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                          />
                        </div>
                      </div>
                    )}

                    {/* Announcement-specific fields */}
                    {(editingPost ? editingPost.type === "Announcement" : newPost.type === "Announcement") && (
                      <div className="flex items-center">
                        <input
                          type="checkbox"
                          id="important"
                          checked={editingPost ? editingPost.important : newPost.important}
                          onChange={(e) =>
                            editingPost
                              ? setEditingPost({ ...editingPost, important: e.target.checked })
                              : setNewPost({ ...newPost, important: e.target.checked })
                          }
                          className="h-4 w-4 text-blue-600 rounded focus:ring-blue-500"
                        />
                        <label htmlFor="important" className="ml-2 text-sm text-gray-700">
                          Mark as Important
                        </label>
                      </div>
                    )}

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Image URL (optional)
                      </label>
                      <input
                        type="url"
                        value={editingPost ? editingPost.image || '' : newPost.image}
                        onChange={(e) =>
                          editingPost
                            ? setEditingPost({ ...editingPost, image: e.target.value })
                            : setNewPost({ ...newPost, image: e.target.value })
                        }
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                        placeholder="https://example.com/image.jpg"
                      />
                    </div>

                    <div className="flex gap-4">
                      <button
                        type="submit"
                        className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors">
                        {editingPost ? 'Update Post' : `Create ${newPost.type}`}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPost(null);
                          setShowCreateForm(false);
                        }}
                        className="bg-gray-600 text-white px-6 py-2 rounded-lg hover:bg-gray-700 transition-colors">
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* Posts List */}
            {loading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
                <p className="mt-4 text-gray-600">Loading posts...</p>
              </div>
            ) : (
              <div className="space-y-6">
                {filteredPosts.length > 0 ? (
                  filteredPosts.map((post, index) => (
                    <PostCard
                      key={post._id || post.id || index}
                      post={post}
                      onEdit={() => startEditing(post)}
                      onDelete={handleDeletePost}
                      onLike={handleLikePost}
                      canEdit={(user?.isAdmin || user?.role === 'president') && (
                        !isSpecialAdmin ||
                        (isAcademicAdmin && post.category === 'Academic') ||
                        (isClubAdmin && post.category === 'Club Related')
                      )}
                      canDelete={(user?.isAdmin || user?.role === 'president') && (
                        !isSpecialAdmin ||
                        (isAcademicAdmin && post.category === 'Academic') ||
                        (isClubAdmin && post.category === 'Club Related')
                      )}
                      user={user}
                    />
                  ))
                ) : (
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-10 text-center">
                    <Inbox className="w-10 h-10 text-slate-400 mx-auto mb-3" />
                    <h3 className="text-lg font-semibold text-slate-800">
                      No {activeTab.toLowerCase()} posts yet
                    </h3>
                    <p className="text-sm text-slate-600 mt-1">
                      {activeTab === "News" && "Check back soon for campus news updates."}
                      {activeTab === "Event" && "No upcoming events scheduled yet."}
                      {activeTab === "Announcement" && "No announcements at this time."}
                    </p>
                  </div>
                )}
              </div>
            )}
            </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Post Card Component
function PostCard({ post, onEdit, onDelete, onLike, canEdit, canDelete, user }) {
  const formatDate = (dateString) => {
    try {
      return new Date(dateString).toLocaleDateString();
    } catch {
      return "Invalid Date";
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className={`bg-white rounded-xl shadow-md overflow-hidden border transition-all hover:shadow-lg ${post.important ? "border-l-4 border-red-500" : "border-gray-200"
        }`}>

      {post.image && (
        <div className="w-full h-48 overflow-hidden bg-slate-100">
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

      <div className="p-6">
        <div className="flex flex-wrap justify-between items-start gap-2 mb-4">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${post.type === "News"
                ? "bg-sky-100 text-[#0B2240]"
                : post.type === "Event"
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-amber-100 text-amber-800"
                }`}>
              {post.type === "News" && <Newspaper className="w-3.5 h-3.5" />}
              {post.type === "Event" && <Calendar className="w-3.5 h-3.5" />}
              {post.type === "Announcement" && <Megaphone className="w-3.5 h-3.5" />}
              <span>{post.type}</span>
            </span>

            {post.club_id && typeof post.club_id === 'object' && post.club_id.name && (
              <span className="inline-flex items-center px-2.5 py-1 bg-[#0B2240] text-white rounded-full text-xs font-semibold">
                {post.club_id.name}
              </span>
            )}

            {post.category && (
              <span className="inline-flex items-center px-2 py-1 bg-slate-100 text-slate-700 rounded-full text-xs">
                {post.category}
              </span>
            )}

            {post.important && (
              <span className="inline-flex items-center gap-1 px-2 py-1 bg-red-100 text-red-800 rounded-full text-xs font-medium">
                <AlertTriangle className="w-3 h-3" /> Important
              </span>
            )}
          </div>

          <div className="flex items-center space-x-2">
            <span className="text-gray-500 text-sm">
              {formatDate(post.date || post.createdAt)}
            </span>
            <div className="flex items-center space-x-1">
              {canEdit && (
                <button
                  onClick={() => onEdit(post)}
                  className="bg-amber-500 text-white px-3 py-1 rounded-lg hover:bg-amber-600 transition-colors text-sm font-medium shadow-sm">
                  Edit
                </button>
              )}
              {canDelete && (
                <button
                  onClick={() => onDelete(post._id || post.id)}
                  className="bg-red-600 text-white px-3 py-1 rounded-lg hover:bg-red-700 transition-colors text-sm font-medium shadow-sm">
                  Delete
                </button>
              )}
            </div>
          </div>
        </div>

        <h3 className="text-xl font-bold text-gray-900 mb-3">{post.title}</h3>
        <p className="text-gray-600 mb-4 leading-relaxed">{post.content}</p>

        {/* Event Details */}
        {post.type === "Event" && (post.location || post.time || post.eventDate) && (
          <div className="bg-blue-50 rounded-lg p-4 mb-4">
            <h4 className="font-medium text-blue-900 mb-2">Event Details</h4>
            <div className="space-y-2">
              {post.location && (
                <div className="flex items-center text-sm text-blue-800">
                  <MapPin className="w-4 h-4 mr-2" />
                  <span>{post.location}</span>
                </div>
              )}
              {post.time && (
                <div className="flex items-center text-sm text-blue-800">
                  <Clock className="w-4 h-4 mr-2" />
                  <span>{post.time}</span>
                </div>
              )}
              {post.eventDate && (
                <div className="flex items-center text-sm text-blue-800">
                  <Calendar className="w-4 h-4 mr-2" />
                  <span>{formatDate(post.eventDate)}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Post Stats */}
        <div className="flex items-center justify-between pt-4 border-t border-gray-100">
          <div className="flex items-center space-x-4">
            <button
              onClick={() => onLike && onLike(post._id || post.id)}
              className="flex items-center space-x-1 text-gray-500 hover:text-red-500 transition-colors">
              <Heart className="w-4 h-4" />
              <span className="text-sm">{post.likeCount || post.likes?.length || 0}</span>
            </button>

            <div className="flex items-center space-x-1 text-gray-500">
              <MessageCircle className="w-4 h-4" />
              <span className="text-sm">{post.commentCount || post.comments?.length || 0}</span>
            </div>

            <div className="flex items-center space-x-1 text-gray-500">
              <Eye className="w-4 h-4" />
              <span className="text-sm">{post.views || 0}</span>
            </div>
          </div>

          {(() => {
            const rawName = post.author?.name || (typeof post.author === 'string' ? post.author : null);
            const displayName = sanitizeAuthorName(rawName);
            return displayName ? (
              <div className="text-sm text-gray-500">
                By {displayName}
              </div>
            ) : null;
          })()}
        </div>
      </div>
    </motion.div>
  );
}