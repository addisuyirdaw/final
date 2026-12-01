/** @format */
import React, { useState, useEffect, useCallback } from "react";
import { Megaphone, Plus, Pencil, Trash2, X } from "lucide-react";
import toast from "react-hot-toast";
import { apiService } from "../../../services/api";
import { ConfirmActionModal } from "./ConfirmActionModal";

const INITIAL_FORM = {
  title: "",
  content: "",
  type: "GENERAL",
  audienceType: "ALL_MEMBERS",
  relatedEvent: "",
  relatedProject: ""
};

export function ManageAnnouncementsSection({ club }) {
  const clubId = club?._id || club?.id;
  const [announcements, setAnnouncements] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [annRes, projRes] = await Promise.allSettled([
        apiService.getClubAnnouncements(clubId),
        apiService.getClubProjects(clubId)
      ]);
      if (annRes.status === "fulfilled") {
        setAnnouncements(Array.isArray(annRes.value?.announcements) ? annRes.value.announcements : []);
      }
      if (projRes.status === "fulfilled") {
        setProjects(Array.isArray(projRes.value) ? projRes.value : projRes.value?.projects || []);
      }
    } catch (err) {
      toast.error(err.message || "Failed to load announcements");
    } finally {
      setLoading(false);
    }
  }, [clubId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openForm = (item = null) => {
    if (item) {
      setEditingItem(item);
      setFormData({
        title: item.title || "",
        content: item.content || "",
        type: item.type || "GENERAL",
        audienceType: item.audienceType || "ALL_MEMBERS",
        relatedEvent: item.relatedEvent?._id || item.relatedEvent || "",
        relatedProject: item.relatedProject?._id || item.relatedProject || ""
      });
    } else {
      setEditingItem(null);
      setFormData(INITIAL_FORM);
    }
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...formData,
        relatedEvent: formData.relatedEvent || undefined,
        relatedProject: formData.relatedProject || undefined
      };
      if (editingItem) {
        await apiService.updateClubAnnouncement(clubId, editingItem._id, payload);
        toast.success("Announcement updated");
      } else {
        await apiService.createClubAnnouncement(clubId, payload);
        toast.success("Announcement published");
      }
      setShowForm(false);
      setEditingItem(null);
      setFormData(INITIAL_FORM);
      await loadData();
    } catch (err) {
      toast.error(err.message || "Failed to save announcement");
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiService.deleteClubAnnouncement(clubId, deleteTarget._id);
      toast.success("Announcement deleted");
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      toast.error(err.message || "Failed to delete announcement");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Announcements</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Publish updates to all approved members or internal club leadership.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openForm()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-sky-600 text-white hover:bg-sky-700 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>New Announcement</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900">
              {editingItem ? "Edit Announcement" : "New Announcement"}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="p-1 text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Title *
              </label>
              <input
                type="text"
                required
                value={formData.title}
                onChange={(e) => setFormData((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. Weekly Workshop Schedule Update"
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Message *
              </label>
              <textarea
                rows={3}
                required
                value={formData.content}
                onChange={(e) => setFormData((p) => ({ ...p, content: e.target.value }))}
                placeholder="Write a clear message for members..."
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Category Type
              </label>
              <select
                value={formData.type}
                onChange={(e) => setFormData((p) => ({ ...p, type: e.target.value }))}
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="GENERAL">General</option>
                <option value="ACTION_REQUIRED">Action Required</option>
                <option value="DEADLINE">Deadline</option>
                <option value="EVENT_UPDATE">Event Update</option>
                <option value="PROJECT_UPDATE">Project Update</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Audience
              </label>
              <select
                value={formData.audienceType}
                onChange={(e) =>
                  setFormData((p) => ({ ...p, audienceType: e.target.value }))
                }
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="ALL_MEMBERS">All Members</option>
                <option value="LEADERSHIP">Leadership Only</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Related Event (Optional)
              </label>
              <select
                value={formData.relatedEvent}
                onChange={(e) =>
                  setFormData((p) => ({ ...p, relatedEvent: e.target.value }))
                }
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="">-- None --</option>
                {(club?.events || []).map((ev) => (
                  <option key={ev._id} value={ev._id}>
                    {ev.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Related Project (Optional)
              </label>
              <select
                value={formData.relatedProject}
                onChange={(e) =>
                  setFormData((p) => ({ ...p, relatedProject: e.target.value }))
                }
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="">-- None --</option>
                {projects.map((proj) => (
                  <option key={proj._id} value={proj._id}>
                    {proj.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : editingItem ? "Save Changes" : "Publish Announcement"}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((s) => (
            <div
              key={s}
              className="bg-white border border-slate-200 rounded-xl p-5 animate-pulse h-24"
            />
          ))}
        </div>
      ) : announcements.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <Megaphone className="w-7 h-7 text-slate-400 mx-auto" />
          <p className="text-sm font-semibold text-slate-900">No announcements yet</p>
          <p className="text-xs text-slate-500">
            Post an announcement to inform club members about meetings, workshops, or deadlines.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {announcements.map((item) => (
            <div
              key={item._id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                    {item.type || "GENERAL"}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                      item.audienceType === "LEADERSHIP"
                        ? "bg-amber-50 text-amber-800 border-amber-200"
                        : "bg-sky-50 text-sky-700 border-sky-200"
                    }`}
                  >
                    {item.audienceType === "LEADERSHIP" ? "Leadership Only" : "All Members"}
                  </span>
                </div>
                <p className="text-sm text-slate-600 whitespace-pre-line">{item.content}</p>
                {item.createdAt && (
                  <p className="text-xs text-slate-400">
                    Posted {new Date(item.createdAt).toLocaleDateString()}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openForm(item)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(item)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border border-rose-200 text-rose-700 hover:bg-rose-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmActionModal
        open={Boolean(deleteTarget)}
        title="Delete Announcement?"
        message={`Delete "${deleteTarget?.title}"? This cannot be undone.`}
        confirmLabel="Delete Announcement"
        tone="danger"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
