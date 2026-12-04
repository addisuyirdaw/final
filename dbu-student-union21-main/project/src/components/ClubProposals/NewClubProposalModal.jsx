import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { X, Sparkles, CheckCircle, AlertCircle, Loader, Copy, Users, BookOpen, User, Phone, Mail, FileText, Check } from "lucide-react";
import { apiService } from "../../services/api";
import { CLUB_CATEGORIES, MANAGED_CAMPUSES } from "../../utils/clubHelpers";
import toast from "react-hot-toast";

export function NewClubProposalModal({
  isOpen,
  onClose,
  user,
  authLoading = false,
  onLogin,
  onSubmitted
}) {
  const [formData, setFormData] = useState({
    // Proposer Info
    fullName: "",
    studentId: "",
    department: "",
    year: "",
    phone: "",
    email: "",

    // Proposed Club Info
    clubName: "",
    category: "Academic",
    campus: "Main Campus",
    shortDescription: "",
    rationale: "",
    objectives: "",
    activities: "",
    benefits: "",
    estimatedFoundingMembers: "10",

    // Founding Team
    foundingMembers: "",
    proposedLeader: "",
    facultyAdvisor: ""
  });

  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  const [initializedUserKey, setInitializedUserKey] = useState("");
  const editedFields = useRef(new Set());
  const userKey = String(user?._id || user?.id || user?.username || "");
  const accountPhone = String(user?.phoneNumber || user?.phone || "").trim();
  const accountEmail = String(user?.email || "").trim();
  const missingProfileDetails = [
    ["full name", user?.name],
    ["student ID", user?.username],
    ["department", user?.department],
    ["academic year", user?.year]
  ]
    .filter(([, value]) => !String(value || "").trim())
    .map(([label]) => label);

  useEffect(() => {
    if (!isOpen || authLoading || user?.role !== "student" || !userKey) return;
    if (initializedUserKey === userKey) return;

    setFormData((previous) => ({
      ...previous,
      fullName: String(user.name || ""),
      studentId: String(user.username || ""),
      department: String(user.department || ""),
      year: String(user.year || ""),
      phone: editedFields.current.has("phone") ? previous.phone : accountPhone,
      email: editedFields.current.has("email") ? previous.email : accountEmail,
      proposedLeader: editedFields.current.has("proposedLeader")
        ? previous.proposedLeader
        : previous.proposedLeader || String(user.name || "")
    }));
    setInitializedUserKey(userKey);
  }, [
    isOpen,
    authLoading,
    user,
    userKey,
    accountPhone,
    accountEmail,
    initializedUserKey
  ]);

  if (!isOpen) return null;

  const updateField = (field, value) => {
    if (["phone", "email", "proposedLeader"].includes(field)) {
      editedFields.current.add(field);
    }
    setFormData((previous) => ({ ...previous, [field]: value }));
  };

  const validate = () => {
    const errs = {};
    if (!formData.fullName.trim()) errs.fullName = "Full name is required";
    if (!formData.studentId.trim()) errs.studentId = "Student ID is required";
    if (!formData.department.trim()) errs.department = "Department is required";
    if (!formData.year.trim()) errs.year = "Academic year is required";
    if (!formData.phone.trim()) errs.phone = "Phone number is required";
    if (!formData.email.trim()) errs.email = "Email address is required";

    if (!formData.clubName.trim()) errs.clubName = "Proposed club name is required";
    if (!formData.category.trim()) errs.category = "Category is required";
    if (!formData.shortDescription.trim()) errs.shortDescription = "Short description is required";
    if (!formData.rationale.trim()) errs.rationale = "Please explain why this club should be established at DBU";
    if (!formData.objectives.trim()) errs.objectives = "Main objectives are required";
    if (!formData.activities.trim()) errs.activities = "Proposed activities and programs are required";
    if (!formData.benefits.trim()) errs.benefits = "Expected student benefits are required";

    const membersCount = Number(formData.estimatedFoundingMembers);
    if (isNaN(membersCount) || membersCount < 1) {
      errs.estimatedFoundingMembers = "Please specify at least 1 interested founding member";
    }

    if (!formData.proposedLeader.trim()) {
      errs.proposedLeader = "Proposed Club President or Coordinator is required";
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (authLoading || user?.role !== "student") {
      toast.error("Sign in with a student account to submit a club proposal.");
      return;
    }

    if (missingProfileDetails.length > 0) {
      toast.error("Complete your student profile before submitting a club proposal.");
      return;
    }

    if (!validate()) {
      toast.error("Please fill in all required fields before submitting");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        proposer: {
          fullName: formData.fullName.trim(),
          studentId: formData.studentId.trim(),
          department: formData.department.trim(),
          year: formData.year.trim(),
          phone: formData.phone.trim(),
          email: formData.email.trim()
        },
        proposedClub: {
          name: formData.clubName.trim(),
          category: formData.category,
          campus: formData.campus,
          shortDescription: formData.shortDescription.trim(),
          rationale: formData.rationale.trim(),
          objectives: formData.objectives.trim(),
          activities: formData.activities.trim(),
          benefits: formData.benefits.trim(),
          estimatedFoundingMembers: Number(formData.estimatedFoundingMembers) || 10
        },
        foundingTeam: {
          foundingMembers: formData.foundingMembers.trim(),
          proposedLeader: formData.proposedLeader.trim(),
          facultyAdvisor: formData.facultyAdvisor.trim()
        }
      };

      const response = await apiService.submitClubProposal(payload);
      toast.success("New club proposal submitted successfully!");
      if (onSubmitted) {
        onSubmitted({
          referenceId: response.referenceId,
          clubName: formData.clubName.trim(),
          message: response.message
        });
      }
      onClose();
    } catch (err) {
      console.error("Failed to submit proposal:", err);
      toast.error(err.message || "Failed to submit proposal");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-club-proposal-title"
    >
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-slate-100">
        {/* Header Banner */}
        <div className="relative bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white p-6 sm:p-8 shrink-0">
          <div className="flex items-start justify-between">
            <div className="space-y-1 pr-6">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-400 text-slate-950 uppercase tracking-wider mb-2">
                <Sparkles className="w-3.5 h-3.5" />
                DBU Student Union • New Club Proposal
              </span>
              <h2 id="new-club-proposal-title" className="text-xl sm:text-3xl font-extrabold tracking-tight">
                Propose a New Student Club
              </h2>
              <p className="text-xs sm:text-sm text-blue-100 max-w-2xl leading-relaxed">
                Have an idea for a student organization that does not exist at DBU yet? Submit your proposal for review and help create new opportunities for students.
              </p>
            </div>
            <button
              onClick={onClose}
              className="text-white/70 hover:text-white p-2 rounded-xl hover:bg-white/10 transition"
              aria-label="Close"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {authLoading ? (
          <div className="p-8 text-center" role="status" aria-live="polite">
            <Loader className="w-8 h-8 animate-spin mx-auto text-blue-600" />
            <p className="mt-3 text-sm text-slate-600">Checking your account...</p>
          </div>
        ) : !user ? (
          <div className="p-6 sm:p-8 space-y-4" role="status">
            <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-950">
              <p className="font-semibold">Sign in required</p>
              <p className="mt-1">
                Sign in with your student account before starting a club proposal. After signing in, return to Clubs and choose Propose a New Club.
              </p>
            </div>
            <div className="flex flex-col-reverse sm:flex-row justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-semibold hover:bg-slate-100"
              >
                Keep browsing
              </button>
              <button
                type="button"
                onClick={onLogin}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700"
              >
                Go to sign in
              </button>
            </div>
          </div>
        ) : user.role !== "student" ? (
          <div className="p-6 sm:p-8 space-y-4" role="alert">
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-950">
              <p className="font-semibold">Access denied</p>
              <p className="mt-1">Only authenticated student accounts can submit a new club proposal.</p>
            </div>
            <div className="text-right">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl bg-slate-800 text-white font-semibold hover:bg-slate-900"
              >
                Close
              </button>
            </div>
          </div>
        ) : !userKey ? (
          <div className="p-6 sm:p-8 space-y-4" role="alert">
            <p className="text-sm text-rose-800">
              We could not verify your student account. Please sign in again before proposing a club.
            </p>
            <button
              type="button"
              onClick={onLogin}
              className="px-5 py-2.5 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700"
            >
              Go to sign in
            </button>
          </div>
        ) : initializedUserKey !== userKey ? (
          <div className="p-8 text-center" role="status" aria-live="polite">
            <Loader className="w-8 h-8 animate-spin mx-auto text-blue-600" />
            <p className="mt-3 text-sm text-slate-600">Loading your account details...</p>
          </div>
        ) : (
        <form onSubmit={handleSubmit} className="p-6 sm:p-8 overflow-y-auto space-y-8 text-slate-800">
          {missingProfileDetails.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950" role="alert">
              <p className="font-semibold">Complete your student profile first</p>
              <p className="mt-1">
                Your account is missing {missingProfileDetails.join(", ")}. These details must come from your account before you can submit.
              </p>
              <Link
                to="/profile"
                onClick={onClose}
                className="inline-block mt-2 font-semibold underline underline-offset-2"
              >
                Update your profile
              </Link>
            </div>
          )}
          {/* Section A: Proposer Information */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
              <User className="w-5 h-5 text-blue-600" />
              <h3 className="text-base font-bold text-slate-900">
                A. Proposer Information
              </h3>
              <span className="text-xs text-slate-500 font-normal ml-auto">Lead Student Proposer</span>
            </div>

            <p id="proposal-account-identity-note" className="text-xs text-slate-600">
              The identity details below come from your signed-in account and cannot be changed in this proposal.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label htmlFor="proposal-full-name" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  id="proposal-full-name"
                  type="text"
                  required
                  value={formData.fullName}
                  readOnly
                  placeholder="Not provided in your account"
                  aria-describedby="proposal-account-identity-note"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-100 text-sm text-slate-700"
                />
                {errors.fullName && <p className="text-xs text-rose-500 mt-1">{errors.fullName}</p>}
              </div>

              <div>
                <label htmlFor="proposal-student-id" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Student ID <span className="text-rose-500">*</span>
                </label>
                <input
                  id="proposal-student-id"
                  type="text"
                  required
                  value={formData.studentId}
                  readOnly
                  placeholder="Not provided in your account"
                  aria-describedby="proposal-account-identity-note"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-100 text-sm font-mono text-slate-700"
                />
                {errors.studentId && <p className="text-xs text-rose-500 mt-1">{errors.studentId}</p>}
              </div>

              <div>
                <label htmlFor="proposal-academic-year" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Academic Year <span className="text-rose-500">*</span>
                </label>
                <input
                  id="proposal-academic-year"
                  type="text"
                  required
                  value={formData.year}
                  readOnly
                  placeholder="Not provided in your account"
                  aria-describedby="proposal-account-identity-note"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-100 text-sm text-slate-700"
                />
              </div>

              <div>
                <label htmlFor="proposal-department" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Department / Field <span className="text-rose-500">*</span>
                </label>
                <input
                  id="proposal-department"
                  type="text"
                  required
                  value={formData.department}
                  readOnly
                  placeholder="Not provided in your account"
                  aria-describedby="proposal-account-identity-note"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-100 text-sm text-slate-700"
                />
                {errors.department && <p className="text-xs text-rose-500 mt-1">{errors.department}</p>}
              </div>

              <div>
                <label htmlFor="proposal-phone" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Phone Number <span className="text-rose-500">*</span>
                  <span className="ml-1 normal-case font-normal text-slate-500">
                    {accountPhone ? "From account · read only" : "Not on your account"}
                  </span>
                </label>
                <input
                  id="proposal-phone"
                  type="tel"
                  required
                  value={formData.phone}
                  readOnly={Boolean(accountPhone)}
                  onChange={(e) => updateField("phone", e.target.value)}
                  placeholder="e.g. 0911234567"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm transition focus:ring-2 focus:outline-none ${
                    errors.phone
                      ? "border-rose-400 bg-rose-50/40"
                      : accountPhone
                        ? "border-slate-300 bg-slate-100 text-slate-700"
                        : "border-slate-300 focus:ring-blue-500"
                  }`}
                />
                {!accountPhone && (
                  <p className="text-xs text-slate-500 mt-1">
                    Enter a contact phone for this proposal; this will not update your profile.
                  </p>
                )}
                {errors.phone && <p className="text-xs text-rose-500 mt-1">{errors.phone}</p>}
              </div>

              <div>
                <label htmlFor="proposal-email" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Email Address <span className="text-rose-500">*</span>
                  <span className="ml-1 normal-case font-normal text-slate-500">
                    {accountEmail ? "From account · read only" : "Not on your account"}
                  </span>
                </label>
                <input
                  id="proposal-email"
                  type="email"
                  required
                  value={formData.email}
                  readOnly={Boolean(accountEmail)}
                  onChange={(e) => updateField("email", e.target.value)}
                  placeholder="e.g. student@dbu.edu.et"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm transition focus:ring-2 focus:outline-none ${
                    errors.email
                      ? "border-rose-400 bg-rose-50/40"
                      : accountEmail
                        ? "border-slate-300 bg-slate-100 text-slate-700"
                        : "border-slate-300 focus:ring-blue-500"
                  }`}
                />
                {!accountEmail && (
                  <p className="text-xs text-slate-500 mt-1">
                    Enter a contact email for this proposal; this will not update your profile.
                  </p>
                )}
                {errors.email && <p className="text-xs text-rose-500 mt-1">{errors.email}</p>}
              </div>
            </div>
          </div>

          {/* Section B: Proposed Club Information */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
              <BookOpen className="w-5 h-5 text-indigo-600" />
              <h3 className="text-base font-bold text-slate-900">
                B. Proposed Club Information
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Proposed Club Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.clubName}
                  onChange={(e) => setFormData({ ...formData, clubName: e.target.value })}
                  placeholder="e.g. DBU Artificial Intelligence & Robotics Club"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm transition focus:ring-2 focus:outline-none ${
                    errors.clubName ? "border-rose-400 bg-rose-50/40" : "border-slate-300 focus:ring-indigo-500"
                  }`}
                />
                {errors.clubName && <p className="text-xs text-rose-500 mt-1">{errors.clubName}</p>}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Category <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:ring-2 focus:ring-indigo-500 transition"
                >
                  {CLUB_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Campus <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={formData.campus}
                  onChange={(e) => setFormData({ ...formData, campus: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:ring-2 focus:ring-indigo-500 transition"
                >
                  {MANAGED_CAMPUSES.map((campusName) => (
                    <option key={campusName} value={campusName}>
                      {campusName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Short Description <span className="text-rose-500">*</span>
                <span className="text-xs text-slate-400 font-normal ml-2">(A concise overview of the club)</span>
              </label>
              <input
                type="text"
                required
                value={formData.shortDescription}
                onChange={(e) => setFormData({ ...formData, shortDescription: e.target.value })}
                placeholder="e.g. Fostering practical machine learning and hardware robotics skills among DBU students."
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm transition focus:ring-2 focus:outline-none ${
                  errors.shortDescription ? "border-rose-400 bg-rose-50/40" : "border-slate-300 focus:ring-indigo-500"
                }`}
              />
              {errors.shortDescription && <p className="text-xs text-rose-500 mt-1">{errors.shortDescription}</p>}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Why should this club be established at DBU? <span className="text-rose-500">*</span>
              </label>
              <textarea
                required
                rows={3}
                value={formData.rationale}
                onChange={(e) => setFormData({ ...formData, rationale: e.target.value })}
                placeholder="Explain the background need, student interest, and gap this club fills on campus..."
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm transition focus:ring-2 focus:outline-none ${
                  errors.rationale ? "border-rose-400 bg-rose-50/40" : "border-slate-300 focus:ring-indigo-500"
                }`}
              />
              {errors.rationale && <p className="text-xs text-rose-500 mt-1">{errors.rationale}</p>}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Main Objectives <span className="text-rose-500">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  value={formData.objectives}
                  onChange={(e) => setFormData({ ...formData, objectives: e.target.value })}
                  placeholder="1. Host bi-weekly hands-on workshops&#10;2. Build collaborative open-source projects&#10;3. Compete in national innovation contests"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm transition focus:ring-2 focus:outline-none ${
                    errors.objectives ? "border-rose-400 bg-rose-50/40" : "border-slate-300 focus:ring-indigo-500"
                  }`}
                />
                {errors.objectives && <p className="text-xs text-rose-500 mt-1">{errors.objectives}</p>}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Proposed Activities & Programs <span className="text-rose-500">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  value={formData.activities}
                  onChange={(e) => setFormData({ ...formData, activities: e.target.value })}
                  placeholder="Regular meetings, hackathons, guest speakers, community outreach, mentorship..."
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm transition focus:ring-2 focus:outline-none ${
                    errors.activities ? "border-rose-400 bg-rose-50/40" : "border-slate-300 focus:ring-indigo-500"
                  }`}
                />
                {errors.activities && <p className="text-xs text-rose-500 mt-1">{errors.activities}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Expected Student Benefits <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.benefits}
                  onChange={(e) => setFormData({ ...formData, benefits: e.target.value })}
                  placeholder="e.g. Practical career skills, certified co-curricular credit, peer network"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm transition focus:ring-2 focus:outline-none ${
                    errors.benefits ? "border-rose-400 bg-rose-50/40" : "border-slate-300 focus:ring-indigo-500"
                  }`}
                />
                {errors.benefits && <p className="text-xs text-rose-500 mt-1">{errors.benefits}</p>}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Interested Founding Members <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={formData.estimatedFoundingMembers}
                  onChange={(e) => setFormData({ ...formData, estimatedFoundingMembers: e.target.value })}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm transition focus:ring-2 focus:outline-none ${
                    errors.estimatedFoundingMembers ? "border-rose-400 bg-rose-50/40" : "border-slate-300 focus:ring-indigo-500"
                  }`}
                />
                {errors.estimatedFoundingMembers && (
                  <p className="text-xs text-rose-500 mt-1">{errors.estimatedFoundingMembers}</p>
                )}
              </div>
            </div>
          </div>

          {/* Section C: Founding Team */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
              <Users className="w-5 h-5 text-purple-600" />
              <h3 className="text-base font-bold text-slate-900">
                C. Founding Team
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Proposed President or Coordinator <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.proposedLeader}
                  onChange={(e) => updateField("proposedLeader", e.target.value)}
                  placeholder="e.g. Abebe Bikila"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm transition focus:ring-2 focus:outline-none ${
                    errors.proposedLeader ? "border-rose-400 bg-rose-50/40" : "border-slate-300 focus:ring-purple-500"
                  }`}
                />
                {errors.proposedLeader && (
                  <p className="text-xs text-rose-500 mt-1">{errors.proposedLeader}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Proposed Faculty Advisor <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <input
                  type="text"
                  value={formData.facultyAdvisor}
                  onChange={(e) => setFormData({ ...formData, facultyAdvisor: e.target.value })}
                  placeholder="e.g. Dr. Kassa (Dept of CS)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-purple-500 transition"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Names of Initial Founding Members <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <textarea
                  rows={2}
                  value={formData.foundingMembers}
                  onChange={(e) => setFormData({ ...formData, foundingMembers: e.target.value })}
                  placeholder="List initial interested students with their department or IDs (e.g. Tigist Alemu (CS), Yared Bekele (Law))..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-purple-500 transition"
                />
              </div>
            </div>
          </div>

          {/* Submission Notice Box */}
          <div className="bg-amber-50 border border-amber-200/80 rounded-2xl p-4 text-xs text-amber-900 flex items-start gap-3">
            <span className="text-xl">⚖️</span>
            <div className="space-y-1">
              <p className="font-bold">Important Notice regarding Club Creation Authority:</p>
              <p className="leading-relaxed text-amber-800">
                Submitting a proposal does not guarantee official recognition or immediate creation. All submissions are reviewed by the Student Union administration and Academic Affairs. Only authorized university administrators hold the authority to approve and officially charter new student organizations.
              </p>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-semibold hover:bg-slate-100 transition text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || missingProfileDetails.length > 0}
              title={
                missingProfileDetails.length > 0
                  ? "Complete your account profile before submitting"
                  : undefined
              }
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50 text-white font-bold px-8 py-2.5 rounded-xl shadow-lg transition text-sm"
            >
              {submitting ? (
                <>
                  <Loader className="w-4 h-4 animate-spin" />
                  <span>Submitting Proposal...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Submit Club Proposal</span>
                </>
              )}
            </button>
          </div>
        </form>
        )}
      </div>
    </div>
  );
}

