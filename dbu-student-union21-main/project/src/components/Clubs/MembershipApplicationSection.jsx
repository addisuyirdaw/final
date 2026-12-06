import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, AlertCircle, Send, LogIn, Lock } from "lucide-react";
import { apiService } from "../../services/api";
import { isRotaractClub, isClubOpenForApplications } from "../../utils/clubHelpers";
import {
  ROTARACT_INTEREST_AREAS,
  ROTARACT_TIME_COMMITMENTS,
  ROTARACT_MEETING_OPTIONS,
} from "../Pages/RotaractRecruitmentModal";

export function MembershipApplicationSection({
  club,
  user,
  membershipStatus,
  onSubmitted,
  onCancel,
}) {
  const clubId = club?._id || club?.id;
  const rotaract = isRotaractClub(club);
  const isOpen = isClubOpenForApplications(club);

  const [fullName, setFullName] = useState(user?.name || "");
  const [studentId, setStudentId] = useState(user?.username || "");
  const [department, setDepartment] = useState(user?.department || "");
  const [year, setYear] = useState(user?.year || "1st Year");
  const [contact, setContact] = useState(user?.phoneNumber || user?.phone || user?.email || "");
  const [background, setBackground] = useState("");

  // Rotaract-specific structured fields when applicable
  const [gender, setGender] = useState("");
  const [age, setAge] = useState("");
  const [telegram, setTelegram] = useState("");
  const [institution, setInstitution] = useState("Debre Berhan University");
  const [knowledge, setKnowledge] = useState("");
  const [expectations, setExpectations] = useState("");
  const [volunteerExperience, setVolunteerExperience] = useState("No");
  const [volunteerDetails, setVolunteerDetails] = useState("");
  const [interestedAreas, setInterestedAreas] = useState([]);
  const [contribution, setContribution] = useState("");
  const [willingToParticipate, setWillingToParticipate] = useState("Yes");
  const [timeCommitment, setTimeCommitment] = useState(ROTARACT_TIME_COMMITMENTS[0]);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [submittedResult, setSubmittedResult] = useState(null);

  useEffect(() => {
    if (user) {
      setFullName((prev) => prev || user.name || "");
      setStudentId((prev) => prev || user.username || "");
      setDepartment((prev) => prev || user.department || "");
      setYear((prev) => prev || user.year || "1st Year");
      setContact((prev) => prev || user.phoneNumber || user.phone || user.email || "");
    }
  }, [user]);

  if (!isOpen) {
    return (
      <section
        id="apply-section"
        className="bg-slate-50 border border-slate-200 rounded-xl p-6 text-center"
      >
        <Lock className="w-6 h-6 text-slate-400 mx-auto mb-2" />
        <h3 className="text-base font-semibold text-slate-900">
          Applications are currently closed
        </h3>
        <p className="text-sm text-slate-600 mt-1">
          {club?.name} is not accepting new membership applications right now.
        </p>
      </section>
    );
  }

  if (membershipStatus === "approved" || membershipStatus === "pending") {
    return null;
  }

  if (!user) {
    return (
      <section
        id="apply-section"
        className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Sign in to apply for membership
          </h3>
          <p className="text-sm text-slate-600 mt-1">
            Use your Debre Berhan University student account so your student ID and profile details are verified automatically.
          </p>
        </div>
        <Link
          to="/login"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-sky-600 text-white hover:bg-sky-700 transition-colors shrink-0"
        >
          <LogIn className="w-4 h-4" />
          Sign in to Apply
        </Link>
      </section>
    );
  }

  if (submittedResult) {
    return (
      <section
        id="apply-section"
        className="bg-emerald-50 border border-emerald-200 rounded-xl p-6 space-y-2"
      >
        <div className="flex items-center gap-2 text-emerald-800 font-semibold text-base">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>
            {submittedResult.autoApproved
              ? `Welcome to ${club.name}`
              : "Application submitted"}
          </span>
        </div>
        <p className="text-sm text-emerald-900 leading-relaxed">
          {submittedResult.message}
        </p>
      </section>
    );
  }

  const toggleArea = (area) => {
    setInterestedAreas((prev) =>
      prev.includes(area) ? prev.filter((a) => a !== area) : [...prev, area]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    if (!fullName.trim() || !studentId.trim() || !department.trim() || !year.trim()) {
      setErrorMsg("Full name, Student ID, department, and academic year are required.");
      return;
    }
    if (!contact.trim()) {
      setErrorMsg("Please provide a phone number or email address.");
      return;
    }
    if (!background.trim()) {
      setErrorMsg("Please share a short statement of interest for joining this club.");
      return;
    }

    const payload = {
      fullName: fullName.trim(),
      studentId: studentId.trim(),
      department: department.trim(),
      year: year.trim(),
      contact: contact.trim(),
      phone: !contact.includes("@") ? contact.trim() : user?.phoneNumber || "",
      email: contact.includes("@") ? contact.trim().toLowerCase() : user?.email || "",
      background: background.trim(),
    };

    if (rotaract) {
      if (
        !gender ||
        !age ||
        !telegram.trim() ||
        !knowledge.trim() ||
        !expectations.trim() ||
        !contribution.trim() ||
        interestedAreas.length === 0 ||
        (volunteerExperience === "Yes" && !volunteerDetails.trim())
      ) {
        setErrorMsg("Please complete all required Rotaract application questions.");
        return;
      }
      payload.applicationData = {
        fullName: payload.fullName,
        studentId: payload.studentId,
        gender,
        age,
        phone: payload.phone || contact.trim(),
        email: payload.email || user?.email || "",
        telegram: telegram.trim(),
        institution: institution.trim() || "Debre Berhan University",
        department: payload.department,
        year: payload.year,
        knowledge: knowledge.trim(),
        motivation: background.trim(),
        expectations: expectations.trim(),
        volunteerExperience,
        volunteerDetails: volunteerDetails.trim(),
        interestedAreas,
        contribution: contribution.trim(),
        willingToParticipate,
        timeCommitment,
      };
    }

    try {
      setSubmitting(true);
      const res = await apiService.joinClub(clubId, payload);
      setSubmittedResult({
        autoApproved: Boolean(res?.autoApproved),
        message:
          res?.message ||
          `Your membership application to ${club.name} has been submitted and is awaiting leadership review.`,
      });
      if (onSubmitted) {
        await onSubmitted(res);
      }
    } catch (err) {
      setErrorMsg(err?.message || "Unable to submit membership application. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="apply-section"
      className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
    >
      <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h3 className="text-lg font-semibold text-slate-900">
            Membership Application — {club?.name}
          </h3>
          <p className="text-sm text-slate-600 mt-0.5">
            Your university profile details are prefilled below. Review them and explain why you would like to join.
          </p>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="text-xs font-medium text-slate-500 hover:text-slate-800 px-2.5 py-1.5 rounded-lg hover:bg-slate-100"
          >
            Cancel
          </button>
        )}
      </div>

      {club?.requirements && (
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs text-slate-700">
          <span className="font-semibold text-slate-900">Club requirements: </span>
          {club.requirements}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-lg p-3.5 flex items-start gap-2.5 text-sm text-red-700"
        >
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Full Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              readOnly={Boolean(user?.name)}
              className={`w-full px-3 py-2 text-sm border border-slate-200 rounded-lg ${
                user?.name ? "bg-slate-50 text-slate-700" : "bg-white text-slate-900"
              }`}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Student ID <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              readOnly={Boolean(user?.username)}
              className={`w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono ${
                user?.username ? "bg-slate-50 text-slate-700" : "bg-white text-slate-900"
              }`}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Department <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="e.g. Computer Science"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Academic Year <span className="text-red-500">*</span>
            </label>
            <select
              required
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
            >
              <option value="1st Year">1st Year</option>
              <option value="2nd Year">2nd Year</option>
              <option value="3rd Year">3rd Year</option>
              <option value="4th Year">4th Year</option>
              <option value="5th Year">5th Year</option>
              <option value="Postgraduate">Postgraduate</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Phone Number or Email <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="Phone number or @dbu.edu.et email"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Statement of Interest <span className="text-red-500">*</span>
          </label>
          <textarea
            required
            rows={3}
            value={background}
            onChange={(e) => setBackground(e.target.value)}
            placeholder="Briefly describe why you want to join and what activities interest you..."
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
          />
        </div>

        {rotaract && (
          <div className="border-t border-slate-200 pt-4 space-y-4">
            <p className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
              Club-Specific Recruitment Questions
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Gender <span className="text-red-500">*</span>
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="">Select</option>
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Age <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  min={15}
                  max={60}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Telegram Username <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={telegram}
                  onChange={(e) => setTelegram(e.target.value)}
                  placeholder="@username"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  What do you know about Rotaract? <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={2}
                  value={knowledge}
                  onChange={(e) => setKnowledge(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  What do you hope to gain? <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={2}
                  value={expectations}
                  onChange={(e) => setExpectations(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                How can you contribute? <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={2}
                value={contribution}
                onChange={(e) => setContribution(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Areas of Interest <span className="text-red-500">*</span>
              </label>
              <div className="flex flex-wrap gap-2">
                {ROTARACT_INTEREST_AREAS.map((area) => {
                  const checked = interestedAreas.includes(area);
                  return (
                    <button
                      key={area}
                      type="button"
                      onClick={() => toggleArea(area)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        checked
                          ? "bg-sky-600 text-white border-sky-600"
                          : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {area}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Institution
                </label>
                <input
                  type="text"
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Willing to attend meetings?
                </label>
                <select
                  value={willingToParticipate}
                  onChange={(e) => setWillingToParticipate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  {ROTARACT_MEETING_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Weekly Time Commitment
                </label>
                <select
                  value={timeCommitment}
                  onChange={(e) => setTimeCommitment(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  {ROTARACT_TIME_COMMITMENTS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Prior Volunteer Experience
                </label>
                <select
                  value={volunteerExperience}
                  onChange={(e) => setVolunteerExperience(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="No">No</option>
                  <option value="Yes">Yes</option>
                </select>
              </div>
              {volunteerExperience === "Yes" && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Brief Experience Details
                  </label>
                  <input
                    type="text"
                    value={volunteerDetails}
                    onChange={(e) => setVolunteerDetails(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        <div className="pt-2 flex items-center justify-end gap-3">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-60 transition-colors"
          >
            <Send className="w-4 h-4" />
            <span>{submitting ? "Submitting..." : "Submit Application"}</span>
          </button>
        </div>
      </form>
    </section>
  );
}
