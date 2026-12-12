/** @format */
import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Save, ShieldCheck, Zap, Users, MapPin, Calendar } from "lucide-react";
import toast from "react-hot-toast";
import { apiService } from "../../../services/api";
import { CLUB_CATEGORIES, CLUB_CAMPUSES, getClubCampus, isCampusAdminUser } from "../../../utils/clubHelpers";

export function ManageOverviewSection({ club, currentUser, onClubUpdated }) {
  const clubId = club?._id || club?.id;
  const isCampusScopedAdmin = isCampusAdminUser(currentUser);

  const [formData, setFormData] = useState({
    name: club?.name || "",
    nameAm: club?.nameAm || "",
    category: club?.category || "Academic",
    campus: getClubCampus(club),
    image: club?.image || "",
    coverImage: club?.coverImage || "",
    galleryText: Array.isArray(club?.gallery) ? club.gallery.join("\n") : "",
    description: club?.description || "",
    meetingSchedule: club?.meetingSchedule || "",
    contactEmail: club?.contactEmail || "",
    requirements: club?.requirements || ""
  });
  const [saving, setSaving] = useState(false);
  const [togglingApproval, setTogglingApproval] = useState(false);

  useEffect(() => {
    setFormData({
      name: club?.name || "",
      nameAm: club?.nameAm || "",
      category: club?.category || "Academic",
      campus: getClubCampus(club),
      image: club?.image || "",
      coverImage: club?.coverImage || "",
      galleryText: Array.isArray(club?.gallery) ? club.gallery.join("\n") : "",
      description: club?.description || "",
      meetingSchedule: club?.meetingSchedule || "",
      contactEmail: club?.contactEmail || "",
      requirements: club?.requirements || ""
    });
  }, [club]);

  const approvedCount = Array.isArray(club?.members)
    ? club.members.filter((m) => m?.status === "approved").length
    : 0;
  const pendingCount = Array.isArray(club?.members)
    ? club.members.filter((m) => m?.status === "pending").length
    : 0;
  const eventsCount = Array.isArray(club?.events) ? club.events.length : 0;

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error("Club name is required");
      return;
    }
    setSaving(true);
    try {
      const { galleryText, ...profileData } = formData;
      const gallery = galleryText
        .split(/\r?\n/)
        .map((imageUrl) => imageUrl.trim())
        .filter(Boolean);
      const res = await apiService.updateClub(clubId, { ...profileData, gallery });
      toast.success("Club settings updated");
      await onClubUpdated?.(res?.club);
    } catch (err) {
      toast.error(err.message || "Failed to update club settings");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleApproval = async () => {
    setTogglingApproval(true);
    try {
      const nextRequireApproval = club?.requireApproval === false;
      const res = await apiService.toggleClubApproval(clubId, nextRequireApproval);
      toast.success(res?.message || "Join approval policy updated");
      await onClubUpdated?.();
    } catch (err) {
      toast.error(err.message || "Failed to update join approval policy");
    } finally {
      setTogglingApproval(false);
    }
  };

  const isAutoApprove = club?.requireApproval === false;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-slate-900">Overview &amp; Settings</h2>
        <p className="text-sm text-slate-600 mt-0.5">
          Update official club details, campus assignment, and membership approval behavior.
        </p>
      </div>

      {pendingCount > 0 && (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-bold text-amber-950">
              {pendingCount} membership {pendingCount === 1 ? "application needs" : "applications need"} review
            </h3>
            <p className="mt-1 text-sm text-amber-900">
              Review requests so students know whether they can join.
            </p>
          </div>
          <Link
            to={`/clubs/${clubId}/manage/members`}
            className="inline-flex shrink-0 items-center justify-center rounded-lg bg-amber-800 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-900"
          >
            Review applications
          </Link>
        </div>
      )}

      {/* Key Indicators */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Approved Members
            </p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{approvedCount}</p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-sky-50 text-sky-700 border border-sky-100 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Pending Requests
            </p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{pendingCount}</p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-700 border border-amber-100 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Recorded Events
            </p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{eventsCount}</p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-100 flex items-center justify-center">
            <Calendar className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Join Approval Policy Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-slate-900">Membership Join Policy</h3>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                isAutoApprove
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-amber-50 text-amber-800 border-amber-200"
              }`}
            >
              {isAutoApprove ? (
                <>
                  <Zap className="w-3 h-3" />
                  <span>Auto-Approved</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-3 h-3" />
                  <span>Manual Review Required</span>
                </>
              )}
            </span>
          </div>
          <p className="text-xs text-slate-600">
            {isAutoApprove
              ? "Verified students join immediately upon applying without waiting for approval."
              : "Applications enter Pending Review until approved or rejected by club leadership."}
          </p>
        </div>

        <button
          type="button"
          onClick={handleToggleApproval}
          disabled={togglingApproval}
          className="px-4 py-2 rounded-lg text-sm font-semibold bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50 shrink-0 transition-colors"
        >
          {togglingApproval
            ? "Updating..."
            : isAutoApprove
            ? "Require Manual Approval"
            : "Enable Auto-Approval"}
        </button>
      </div>

      {/* Club Profile & Campus Form */}
      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5"
      >
        <div className="border-b border-slate-100 pb-3">
          <h3 className="text-sm font-bold text-slate-900">Club Profile Details</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Store approved English and Amharic names separately. Existing club names are not automatically changed.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Club Name (English) *
            </label>
            <input
              type="text"
              required
              maxLength={100}
              lang="en"
              value={formData.name}
              onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
              placeholder="Enter the official English club name"
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div>
            <label htmlFor="club-name-am" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Official Club Name (Amharic)
            </label>
            <input
              id="club-name-am"
              type="text"
              maxLength={150}
              lang="am"
              value={formData.nameAm}
              onChange={(e) => setFormData((p) => ({ ...p, nameAm: e.target.value }))}
              placeholder="Enter the approved Amharic club name"
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-sky-500"
            />
            <p className="mt-1 text-xs text-slate-500">Required for bilingual certificate preview and issuance. Saving this field does not replace the English name.</p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Category
            </label>
            <select
              value={formData.category}
              onChange={(e) => setFormData((p) => ({ ...p, category: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-hidden focus:ring-2 focus:ring-sky-500"
            >
              {CLUB_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="club-logo-url" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Club Logo Image URL
            </label>
            <input
              id="club-logo-url"
              type="text"
              value={formData.image}
              onChange={(e) => setFormData((p) => ({ ...p, image: e.target.value }))}
              placeholder="Paste an existing image URL or upload path"
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div>
            <label htmlFor="club-cover-url" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Cover Image URL
            </label>
            <input
              id="club-cover-url"
              type="text"
              value={formData.coverImage}
              onChange={(e) => setFormData((p) => ({ ...p, coverImage: e.target.value }))}
              placeholder="Optional image URL or upload path"
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="club-gallery-urls" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Gallery Image URLs
            </label>
            <textarea
              id="club-gallery-urls"
              rows={3}
              value={formData.galleryText}
              onChange={(e) => setFormData((p) => ({ ...p, galleryText: e.target.value }))}
              placeholder="Add one existing image URL or upload path per line"
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-sky-500"
            />
            <p className="mt-1 text-xs text-slate-500">
              Leave this empty when the club has no verified gallery images.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                <span>Campus</span>
              </span>
            </label>
            <select
              value={formData.campus}
              disabled={isCampusScopedAdmin}
              onChange={(e) => setFormData((p) => ({ ...p, campus: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-hidden focus:ring-2 focus:ring-sky-500 disabled:bg-slate-100 disabled:text-slate-600"
            >
              {CLUB_CAMPUSES.map((campus) => (
                <option key={campus} value={campus}>
                  {campus}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Meeting Schedule
            </label>
            <input
              type="text"
              value={formData.meetingSchedule}
              onChange={(e) =>
                setFormData((p) => ({ ...p, meetingSchedule: e.target.value }))
              }
              placeholder="e.g. Thursdays at 4:00 PM, Student Center"
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Contact Email
            </label>
            <input
              type="email"
              value={formData.contactEmail}
              onChange={(e) =>
                setFormData((p) => ({ ...p, contactEmail: e.target.value }))
              }
              placeholder="club@dbu.edu.et"
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Description
            </label>
            <textarea
              rows={4}
              value={formData.description}
              onChange={(e) =>
                setFormData((p) => ({ ...p, description: e.target.value }))
              }
              placeholder="Describe the club mission, focus areas, and typical student activities..."
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Membership Expectations / Requirements
            </label>
            <textarea
              rows={2}
              value={formData.requirements}
              onChange={(e) =>
                setFormData((p) => ({ ...p, requirements: e.target.value }))
              }
              placeholder="Any participation guidelines or expectations for applicants..."
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-sky-500"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-100">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-50 transition-colors"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? "Saving..." : "Save Settings"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
