/** @format */
import React, { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import {
  Upload,
  Trash2,
  Eye,
  EyeOff,
  Image as ImageIcon,
  CheckCircle,
  AlertCircle,
  X,
  ArrowUp,
  ArrowDown,
  Edit3,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Plus,
  LayoutTemplate,
} from "lucide-react";
import { apiService, resolveAssetUrl } from "../../services/api";
import { canManageCarousel } from "../Auth/AdminRoute";

const EMPTY_FORM = {
  title: "",
  description: "",
  caption: "",
  tag: "",
  ctaText: "",
  ctaUrl: "",
  imageUrl: "",
  isActive: true,
};

export const CarouselAdmin = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [slides, setSlides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [toast, setToast] = useState(null);
  const [dragOver, setDragOver] = useState(false);

  // Create form state
  const [form, setForm] = useState(EMPTY_FORM);
  const [pendingFile, setPendingFile] = useState(null);
  const [pendingPreviewUrl, setPendingPreviewUrl] = useState("");
  const fileInputRef = useRef(null);

  // Edit modal state
  const [editingSlide, setEditingSlide] = useState(null);
  const [editFile, setEditFile] = useState(null);
  const [editPreviewUrl, setEditPreviewUrl] = useState("");
  const editFileInputRef = useRef(null);

  // Live hero preview state
  const [previewIndex, setPreviewIndex] = useState(0);
  const [lightboxSlide, setLightboxSlide] = useState(null);

  const showToast = useCallback((message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const isPrivileged = canManageCarousel(user);

  const fetchSlides = useCallback(async () => {
    try {
      setLoading(true);
      const data = await apiService.getAllCarouselSlides();
      if (data.success && Array.isArray(data.slides)) {
        setSlides(data.slides);
      }
    } catch (err) {
      showToast(err.message || "Failed to load carousel slides", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (!isPrivileged) {
      navigate("/");
      return;
    }
    fetchSlides();
  }, [isPrivileged, navigate, fetchSlides]);

  // Live homepage hero preview list (active slides only)
  const publishedSlides = slides.filter((s) => s.isActive);

  useEffect(() => {
    if (previewIndex >= publishedSlides.length) {
      setPreviewIndex(0);
    }
  }, [publishedSlides.length, previewIndex]);

  useEffect(() => {
    if (publishedSlides.length <= 1) return;
    const timer = setInterval(() => {
      setPreviewIndex((prev) => (prev + 1) % publishedSlides.length);
    }, 3500);
    return () => clearInterval(timer);
  }, [publishedSlides.length]);

  const handleSelectCreateFile = (files) => {
    const file = files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showToast("Only image files (JPG, PNG, GIF, WebP) are allowed.", "error");
      return;
    }
    setPendingFile(file);
    setPendingPreviewUrl(URL.createObjectURL(file));
  };

  const handleSelectEditFile = (files) => {
    const file = files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showToast("Only image files (JPG, PNG, GIF, WebP) are allowed.", "error");
      return;
    }
    setEditFile(file);
    setEditPreviewUrl(URL.createObjectURL(file));
  };

  const resetCreateForm = () => {
    setForm(EMPTY_FORM);
    setPendingFile(null);
    setPendingPreviewUrl("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleCreateSlide = async (e) => {
    e.preventDefault();
    if (!pendingFile && !form.imageUrl.trim()) {
      showToast("Please upload an image or provide an image URL.", "error");
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      if (pendingFile) {
        fd.append("image", pendingFile);
      } else {
        fd.append("imageUrl", form.imageUrl.trim());
      }
      fd.append("title", form.title.trim());
      fd.append("description", form.description.trim());
      fd.append("caption", form.caption.trim());
      fd.append("tag", form.tag.trim());
      fd.append("ctaText", form.ctaText.trim());
      fd.append("ctaUrl", form.ctaUrl.trim());
      fd.append("isActive", String(form.isActive));

      const res = await apiService.createCarouselSlide(fd);
      if (res.success) {
        showToast(form.isActive ? "Slide published to homepage carousel." : "Slide saved as hidden draft.");
        resetCreateForm();
        await fetchSlides();
      } else {
        showToast(res.message || "Failed to create slide", "error");
      }
    } catch (err) {
      showToast(err.message || "Failed to create slide", "error");
    } finally {
      setSaving(false);
    }
  };

  const openEditModal = (slide) => {
    setEditingSlide({
      _id: slide._id,
      title: slide.title || "",
      description: slide.description || "",
      caption: slide.caption || "",
      tag: slide.tag || "",
      ctaText: slide.ctaText || "",
      ctaUrl: slide.ctaUrl || "",
      imageUrl: slide.imageUrl || "",
      isActive: Boolean(slide.isActive),
    });
    setEditFile(null);
    setEditPreviewUrl(resolveAssetUrl(slide.imageUrl));
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingSlide) return;
    setSaving(true);
    try {
      const fd = new FormData();
      if (editFile) {
        fd.append("image", editFile);
      } else if (editingSlide.imageUrl) {
        fd.append("imageUrl", editingSlide.imageUrl.trim());
      }
      fd.append("title", editingSlide.title.trim());
      fd.append("description", editingSlide.description.trim());
      fd.append("caption", editingSlide.caption.trim());
      fd.append("tag", editingSlide.tag.trim());
      fd.append("ctaText", editingSlide.ctaText.trim());
      fd.append("ctaUrl", editingSlide.ctaUrl.trim());
      fd.append("isActive", String(editingSlide.isActive));

      const res = await apiService.updateCarouselSlide(editingSlide._id, fd);
      if (res.success) {
        showToast("Slide updated successfully.");
        setEditingSlide(null);
        setEditFile(null);
        setEditPreviewUrl("");
        await fetchSlides();
      } else {
        showToast(res.message || "Failed to update slide", "error");
      }
    } catch (err) {
      showToast(err.message || "Failed to update slide", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (slide) => {
    try {
      const res = await apiService.updateCarouselSlide(slide._id, {
        isActive: !slide.isActive,
      });
      if (res.success) {
        setSlides((prev) => prev.map((s) => (s._id === slide._id ? res.slide : s)));
        showToast(res.slide.isActive ? "Slide published to homepage." : "Slide hidden from homepage.");
      }
    } catch (err) {
      showToast(err.message || "Failed to update status", "error");
    }
  };

  const handleMove = async (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= slides.length || reordering) return;

    const updated = [...slides];
    const [moved] = updated.splice(index, 1);
    updated.splice(targetIndex, 0, moved);
    setSlides(updated);

    setReordering(true);
    try {
      const res = await apiService.reorderCarouselSlides(updated.map((s) => s._id));
      if (res.success && Array.isArray(res.slides)) {
        setSlides(res.slides);
        showToast("Slide order updated.");
      }
    } catch (err) {
      showToast(err.message || "Failed to save slide order", "error");
      await fetchSlides();
    } finally {
      setReordering(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Remove this carousel slide permanently?")) return;
    try {
      const res = await apiService.deleteCarouselSlide(id);
      if (res.success) {
        setSlides((prev) => prev.filter((s) => s._id !== id));
        showToast("Slide deleted.");
      }
    } catch (err) {
      showToast(err.message || "Delete failed", "error");
    }
  };

  const activePreviewSlide = publishedSlides[previewIndex] || null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Notification Toast */}
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-lg shadow-lg text-sm font-medium border ${
            toast.type === "error"
              ? "bg-red-700 text-white border-red-800"
              : "bg-[#0B2240] text-white border-[#C8922B]"
          }`}
        >
          {toast.type === "error" ? <AlertCircle className="w-4 h-4" /> : <CheckCircle className="w-4 h-4 text-[#E3B34C]" />}
          {toast.message}
        </div>
      )}

      {/* Institutional Header Banner */}
      <div className="bg-[#0B2240] text-white border-b-4 border-[#C8922B]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-[#E3B34C] font-semibold mb-1">
              <LayoutTemplate className="w-4 h-4" />
              <span>University Communications</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Homepage Hero Carousel Manager</h1>
            <p className="text-slate-300 text-sm mt-1">
              Create, preview, publish, and order official hero slides. Club promotions are submitted for review through Club Publishing Studio.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate("/")}
              className="px-4 py-2 rounded-lg text-sm font-medium border border-slate-500 text-slate-200 hover:bg-white/10 transition flex items-center gap-2"
            >
              <ExternalLink className="w-4 h-4" />
              View Live Homepage
            </button>
            <button
              onClick={() => navigate("/admin")}
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#C8922B] hover:bg-[#B27E1F] text-white transition"
            >
              Back to Admin
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Live Homepage Preview */}
        <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#0B2240]">Live Homepage Carousel Preview</h2>
              <p className="text-xs text-slate-500">
                Showing {publishedSlides.length} published slide{publishedSlides.length === 1 ? "" : "s"} in display order. Hidden drafts do not appear on the homepage.
              </p>
            </div>
            <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              {publishedSlides.length} Live on Homepage
            </span>
          </div>

          {activePreviewSlide ? (
            <div className="relative h-64 sm:h-80 w-full overflow-hidden bg-[#0B2240]">
              <img
                src={resolveAssetUrl(activePreviewSlide.imageUrl)}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 w-full h-full object-cover scale-105 blur-md opacity-60"
              />
              <img
                src={resolveAssetUrl(activePreviewSlide.imageUrl)}
                alt={activePreviewSlide.title || activePreviewSlide.caption || "Hero preview"}
                className="absolute inset-0 w-full h-full object-contain object-right"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#0B2240]/90 via-[#0B2240]/55 to-transparent" />
              <div className="absolute inset-0 flex items-center px-6 sm:px-12">
                <div className="max-w-xl text-white">
                  {activePreviewSlide.tag && (
                    <span className="inline-block px-2.5 py-1 rounded bg-[#C8922B] text-white text-xs font-semibold uppercase tracking-wider mb-3">
                      {activePreviewSlide.tag}
                    </span>
                  )}
                  <h3 className="text-2xl sm:text-3xl font-bold leading-tight mb-2">
                    {activePreviewSlide.title || activePreviewSlide.caption || "Debre Berhan University Student Union"}
                  </h3>
                  {(activePreviewSlide.description || (activePreviewSlide.title && activePreviewSlide.caption)) && (
                    <p className="text-sm sm:text-base text-slate-200 line-clamp-2 mb-4">
                      {activePreviewSlide.description || activePreviewSlide.caption}
                    </p>
                  )}
                  {activePreviewSlide.ctaText && (
                    <span className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#C8922B] text-white text-sm font-semibold">
                      {activePreviewSlide.ctaText}
                    </span>
                  )}
                </div>
              </div>

              {publishedSlides.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setPreviewIndex((p) => (p - 1 + publishedSlides.length) % publishedSlides.length)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#0B2240]/70 hover:bg-[#0B2240] text-white flex items-center justify-center border border-white/20"
                    aria-label="Previous preview slide"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewIndex((p) => (p + 1) % publishedSlides.length)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#0B2240]/70 hover:bg-[#0B2240] text-white flex items-center justify-center border border-white/20"
                    aria-label="Next preview slide"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                  <div className="absolute bottom-3 right-4 px-2.5 py-1 rounded bg-[#0B2240]/80 text-white text-xs font-medium border border-white/15">
                    {previewIndex + 1} / {publishedSlides.length}
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="py-12 text-center text-slate-500 text-sm">
              No published slides yet. Upload and publish a slide below to populate the homepage hero carousel.
            </div>
          )}
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Add New Slide Form */}
          <section className="lg:col-span-5 bg-white rounded-xl border border-slate-200 shadow-sm p-6">
            <h2 className="text-lg font-bold text-[#0B2240] flex items-center gap-2 mb-1">
              <Plus className="w-5 h-5 text-[#C8922B]" />
              Add Carousel Slide
            </h2>
            <p className="text-xs text-slate-500 mb-5">
              Recommended image ratio 16:7 or 16:9 (landscape JPG, PNG, or WebP up to 10MB).
            </p>

            <form onSubmit={handleCreateSlide} className="space-y-4">
              {/* Upload Dropzone */}
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  handleSelectCreateFile(e.dataTransfer.files);
                }}
                className={`border-2 border-dashed rounded-lg p-5 text-center cursor-pointer transition ${
                  dragOver
                    ? "border-[#C8922B] bg-amber-50/40"
                    : pendingPreviewUrl
                    ? "border-slate-300 bg-slate-50"
                    : "border-slate-300 hover:border-[#0B2240] bg-slate-50"
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleSelectCreateFile(e.target.files)}
                />
                {pendingPreviewUrl ? (
                  <div className="space-y-2">
                    <img
                      src={pendingPreviewUrl}
                      alt="Selected slide preview"
                      className="w-full h-36 object-cover rounded-md border border-slate-200"
                    />
                    <p className="text-xs text-slate-600 font-medium truncate">
                      {pendingFile?.name} (click to replace)
                    </p>
                  </div>
                ) : (
                  <div className="py-2">
                    <Upload className="w-8 h-8 mx-auto text-[#0B2240] mb-2" />
                    <p className="text-sm font-medium text-slate-700">Click or drag image here</p>
                    <p className="text-xs text-slate-500 mt-0.5">or enter an external image URL below</p>
                  </div>
                )}
              </div>

              {!pendingFile && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Image URL (optional if file selected)</label>
                  <input
                    type="text"
                    value={form.imageUrl}
                    onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                    placeholder="https://... or /uploads/..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2240]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Slide Title</label>
                <input
                  type="text"
                  maxLength={120}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g., Welcome to Debre Berhan University Student Union"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2240]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description / Subtitle</label>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Short summary shown over the hero banner"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2240]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Badge Tag</label>
                  <input
                    type="text"
                    maxLength={50}
                    value={form.tag}
                    onChange={(e) => setForm({ ...form, tag: e.target.value })}
                    placeholder="e.g., Campus Update"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2240]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Short Caption</label>
                  <input
                    type="text"
                    maxLength={200}
                    value={form.caption}
                    onChange={(e) => setForm({ ...form, caption: e.target.value })}
                    placeholder="Accessible photo caption"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2240]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Button Label (CTA)</label>
                  <input
                    type="text"
                    maxLength={60}
                    value={form.ctaText}
                    onChange={(e) => setForm({ ...form, ctaText: e.target.value })}
                    placeholder="e.g., Explore Clubs"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2240]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Button Link</label>
                  <input
                    type="text"
                    maxLength={300}
                    value={form.ctaUrl}
                    onChange={(e) => setForm({ ...form, ctaUrl: e.target.value })}
                    placeholder="e.g., /clubs or /latest"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2240]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <label className="inline-flex items-center gap-2 text-sm text-slate-700 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                    className="w-4 h-4 rounded border-slate-300 text-[#0B2240]"
                  />
                  Publish immediately on homepage
                </label>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 px-4 rounded-lg bg-[#0B2240] hover:bg-[#13345D] text-white text-sm font-semibold transition disabled:opacity-50"
                >
                  {saving ? "Saving Slide..." : form.isActive ? "Publish Slide" : "Save Draft Slide"}
                </button>
                {(pendingFile || form.title || form.description || form.imageUrl) && (
                  <button
                    type="button"
                    onClick={resetCreateForm}
                    className="px-4 py-2.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 text-sm font-medium"
                  >
                    Clear
                  </button>
                )}
              </div>
            </form>
          </section>

          {/* Managed Slides List */}
          <section className="lg:col-span-7 bg-white rounded-xl border border-slate-200 shadow-sm p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-lg font-bold text-[#0B2240]">All Carousel Slides ({slides.length})</h2>
                <p className="text-xs text-slate-500">Use the arrow controls to adjust display order on the homepage.</p>
              </div>
              {reordering && <span className="text-xs font-medium text-[#0B2240]">Saving order...</span>}
            </div>

            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-28 rounded-lg bg-slate-100 animate-pulse border border-slate-200" />
                ))}
              </div>
            ) : slides.length === 0 ? (
              <div className="text-center py-14 border-2 border-dashed border-slate-200 rounded-lg">
                <ImageIcon className="w-10 h-10 mx-auto text-slate-400 mb-2" />
                <p className="text-sm font-medium text-slate-600">No carousel slides uploaded yet.</p>
                <p className="text-xs text-slate-500 mt-1">Create your first slide on the left.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {slides.map((slide, idx) => (
                  <div
                    key={slide._id}
                    className={`rounded-lg border p-4 transition ${
                      slide.isActive
                        ? "border-slate-200 bg-white hover:border-[#0B2240]/30"
                        : "border-slate-200 bg-slate-50/75"
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row gap-4">
                      <div
                        className="w-full sm:w-44 h-28 rounded-md overflow-hidden bg-slate-100 border border-slate-200 shrink-0 cursor-pointer"
                        onClick={() => setLightboxSlide(slide)}
                      >
                        <img
                          src={resolveAssetUrl(slide.imageUrl)}
                          alt={slide.title || slide.caption || "Slide thumbnail"}
                          className={`w-full h-full object-cover ${!slide.isActive ? "opacity-65" : ""}`}
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1.5">
                          <span className="text-xs font-bold px-2 py-0.5 rounded bg-[#0B2240] text-white">
                            #{idx + 1}
                          </span>
                          <span
                            className={`text-xs font-semibold px-2 py-0.5 rounded border ${
                              slide.isActive
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-amber-50 text-amber-800 border-amber-200"
                            }`}
                          >
                            {slide.isActive ? "Published" : "Hidden Draft"}
                          </span>
                          {slide.tag && (
                            <span className="text-xs font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                              {slide.tag}
                            </span>
                          )}
                        </div>

                        <h3 className="text-base font-bold text-slate-900 truncate">
                          {slide.title || slide.caption || "Untitled Slide"}
                        </h3>
                        {(slide.description || (slide.title && slide.caption)) && (
                          <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                            {slide.description || slide.caption}
                          </p>
                        )}
                        {slide.ctaText && (
                          <p className="text-xs text-[#0B2240] font-medium mt-1.5">
                            CTA: {slide.ctaText} {slide.ctaUrl ? `-> ${slide.ctaUrl}` : ""}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-2 mt-3 pt-2 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={() => handleMove(idx, -1)}
                            disabled={idx === 0 || reordering}
                            className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                            title="Move Up"
                            aria-label="Move Up"
                          >
                            <ArrowUp className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMove(idx, 1)}
                            disabled={idx === slides.length - 1 || reordering}
                            className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                            title="Move Down"
                            aria-label="Move Down"
                          >
                            <ArrowDown className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditModal(slide)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> Edit
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleActive(slide)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-semibold border ${
                              slide.isActive
                                ? "border-amber-300 text-amber-800 bg-amber-50 hover:bg-amber-100"
                                : "border-emerald-300 text-emerald-800 bg-emerald-50 hover:bg-emerald-100"
                            }`}
                          >
                            {slide.isActive ? (
                              <>
                                <EyeOff className="w-3.5 h-3.5" /> Unpublish
                              </>
                            ) : (
                              <>
                                <Eye className="w-3.5 h-3.5" /> Publish
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDelete(slide._id)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 text-xs font-semibold ml-auto"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Edit Modal */}
      {editingSlide && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-[#0B2240] text-white rounded-t-xl">
              <h3 className="text-base font-bold">Edit Carousel Slide</h3>
              <button
                type="button"
                onClick={() => {
                  setEditingSlide(null);
                  setEditFile(null);
                }}
                className="text-slate-300 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Slide Image</label>
                {editPreviewUrl && (
                  <img
                    src={editPreviewUrl}
                    alt="Slide preview"
                    className="w-full h-40 object-cover rounded-lg border border-slate-200 mb-2"
                  />
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={editFileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleSelectEditFile(e.target.files)}
                  />
                  <button
                    type="button"
                    onClick={() => editFileInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    Replace Image File
                  </button>
                  {editFile && <span className="text-xs text-emerald-700 font-medium">{editFile.name}</span>}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Title</label>
                <input
                  type="text"
                  maxLength={120}
                  value={editingSlide.title}
                  onChange={(e) => setEditingSlide({ ...editingSlide, title: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2240]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={3}
                  maxLength={400}
                  value={editingSlide.description}
                  onChange={(e) => setEditingSlide({ ...editingSlide, description: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2240]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Badge Tag</label>
                  <input
                    type="text"
                    maxLength={50}
                    value={editingSlide.tag}
                    onChange={(e) => setEditingSlide({ ...editingSlide, tag: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2240]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Short Caption</label>
                  <input
                    type="text"
                    maxLength={200}
                    value={editingSlide.caption}
                    onChange={(e) => setEditingSlide({ ...editingSlide, caption: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2240]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">CTA Button Text</label>
                  <input
                    type="text"
                    maxLength={60}
                    value={editingSlide.ctaText}
                    onChange={(e) => setEditingSlide({ ...editingSlide, ctaText: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2240]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">CTA Link</label>
                  <input
                    type="text"
                    maxLength={300}
                    value={editingSlide.ctaUrl}
                    onChange={(e) => setEditingSlide({ ...editingSlide, ctaUrl: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2240]"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-slate-700 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingSlide.isActive}
                  onChange={(e) => setEditingSlide({ ...editingSlide, isActive: e.target.checked })}
                  className="w-4 h-4 rounded border-slate-300"
                />
                Published (visible on homepage)
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setEditingSlide(null);
                    setEditFile(null);
                  }}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-[#0B2240] hover:bg-[#13345D] text-white text-sm font-semibold disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Image Lightbox */}
      {lightboxSlide && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4"
          onClick={() => setLightboxSlide(null)}
        >
          <div className="relative max-w-4xl w-full" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLightboxSlide(null)}
              className="absolute -top-10 right-0 text-white hover:text-slate-300 flex items-center gap-1 text-sm font-medium"
            >
              <X className="w-5 h-5" /> Close
            </button>
            <img
              src={resolveAssetUrl(lightboxSlide.imageUrl)}
              alt={lightboxSlide.title || lightboxSlide.caption || "Slide preview"}
              className="w-full max-h-[80vh] object-contain rounded-lg"
            />
          </div>
        </div>
      )}
    </div>
  );
};
