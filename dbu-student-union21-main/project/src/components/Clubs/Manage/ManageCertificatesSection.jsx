import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Award,
  CheckCircle,
  PauseCircle,
  PlayCircle,
  ExternalLink,
  Loader,
  RefreshCw,
} from "lucide-react";
import toast from "react-hot-toast";
import { apiService } from "../../../services/api";
import { getPublicVerificationUrl } from "../../../utils/verification";

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
};

const getMemberUserId = (member) => {
  const user = member?.user;
  return user ? String(user._id || user.id || user) : "";
};

const getMemberName = (member) =>
  member?.user?.name || member?.fullName || member?.name || "Unknown member";

const getMemberStudentId = (member) =>
  member?.studentId || member?.user?.studentId || member?.user?.username || "Not recorded";

const getCertificateRole = (eligibility) =>
  eligibility?.isRepresentative ? "Club Representative" : "Active Member";

const statusClassName = (status) => {
  if (status === "VALID") return "bg-emerald-50 text-emerald-800 border-emerald-200";
  if (status === "PENDING") return "bg-amber-50 text-amber-800 border-amber-200";
  if (status === "REVOKED") return "bg-rose-50 text-rose-800 border-rose-200";
  return "bg-slate-100 text-slate-700 border-slate-200";
};

export function ManageCertificatesSection({ club, onClubUpdated }) {
  const clubId = String(club?._id || club?.id || "");
  const approvedMembers = useMemo(
    () => (Array.isArray(club?.members) ? club.members.filter((member) => member?.status === "approved") : []),
    [club]
  );
  const [certificates, setCertificates] = useState([]);
  const [eligibility, setEligibility] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [issuingMembers, setIssuingMembers] = useState({});
  const [updatingIssuance, setUpdatingIssuance] = useState(false);
  const issuanceLocks = useRef(new Set());
  const issuanceEnabled = club?.certificateDownloadEnabled !== false;

  const loadData = useCallback(async (isRefresh = false) => {
    if (!clubId) {
      setError("This club could not be identified.");
      setLoading(false);
      return;
    }

    isRefresh ? setRefreshing(true) : setLoading(true);
    setError("");
    try {
      const certificateResponse = await apiService.getClubCertificates(clubId);
      if (!certificateResponse?.success || !Array.isArray(certificateResponse.certificates)) {
        throw new Error(certificateResponse?.message || "Club certificates could not be loaded.");
      }

      const eligibilityEntries = await Promise.all(
        approvedMembers.map(async (member) => {
          const memberId = getMemberUserId(member);
          if (!memberId) {
            return [String(member._id), {
              success: false,
              message: "This membership is not linked to a student account.",
            }];
          }
          try {
            return [
              memberId,
              await apiService.verifyCertificateEligibility(clubId, memberId),
            ];
          } catch (requestError) {
            return [memberId, { success: false, message: requestError.message }];
          }
        })
      );

      setCertificates(certificateResponse.certificates);
      setEligibility(Object.fromEntries(eligibilityEntries));
    } catch (loadError) {
      setError(loadError.message || "Club certificates could not be loaded.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [approvedMembers, clubId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const issueCertificate = async (member) => {
    const memberId = getMemberUserId(member);
    if (!memberId) {
      toast.error("This membership is not linked to a student account.");
      return;
    }
    if (issuanceLocks.current.has(memberId)) return;

    issuanceLocks.current.add(memberId);
    setIssuingMembers((current) => ({ ...current, [memberId]: true }));
    try {
      const eligibilityResponse = await apiService.verifyCertificateEligibility(clubId, memberId);
      if (!eligibilityResponse?.success || !eligibilityResponse.eligible) {
        throw new Error(eligibilityResponse?.message || "This member is not currently eligible.");
      }

      const role = getCertificateRole(eligibilityResponse);
      const existingCertificate = certificates.find(
        (certificate) =>
          String(certificate.studentId) === memberId &&
          certificate.role === role &&
          certificate.status === "VALID"
      );
      if (existingCertificate) {
        toast.success("A valid certificate is already registered for this member.");
        return;
      }
      const pendingCertificate = certificates.find(
        (certificate) =>
          String(certificate.studentId) === memberId &&
          certificate.role === role &&
          certificate.status === "PENDING"
      );
      if (pendingCertificate) {
        toast("This certificate request is not released yet and is awaiting administrator review.");
        return;
      }

      const joinedAt = member.joinedAt || member.createdAt || new Date().toISOString();
      const issuedAt = new Date();
      const formatServiceDate = (value) => {
        const date = new Date(value);
        return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en-GB");
      };
      const roleAm = role === "Club Representative" ? "የክለብ ተወካይ" : "ንቁ አባል";
      const result = await apiService.issueCertificate({
        studentId: memberId,
        clubId,
        role,
        roleAm,
        clubNameAm: club.nameAm || club.name,
        joinedAt,
        startDateGC: formatServiceDate(joinedAt),
        endDateGC: formatServiceDate(issuedAt),
      });

      if (result?.success && result.certificate?.status === "PENDING") {
        toast.success("Certificate request submitted for administrator review.");
        await loadData(true);
        return;
      }

      const certificateNumber =
        typeof result?.certificate?.certificateNumber === "string"
          ? result.certificate.certificateNumber.trim()
          : "";
      const verificationCode =
        typeof result?.certificate?.verificationCode === "string"
          ? result.certificate.verificationCode.trim()
          : "";
      if (!result?.success || !certificateNumber || !verificationCode) {
        throw new Error(result?.message || "The official registry did not confirm this certificate.");
      }

      const newCertificate = {
        ...result.certificate,
        certificateNumber,
        verificationCode,
        studentId: memberId,
        studentName: result.certificate.studentName || getMemberName(member),
        studentUsername: result.certificate.studentUsername || getMemberStudentId(member),
        clubId,
        clubName: result.certificate.clubName || club.name,
        role: result.certificate.role || role,
        status: result.certificate.status || "VALID",
        issueDate: result.certificate.issueDate || issuedAt.toISOString(),
      };
      setCertificates((current) => [
        newCertificate,
        ...current.filter(
          (certificate) => certificate.certificateNumber !== certificateNumber
        ),
      ]);
      setEligibility((current) => ({
        ...current,
        [memberId]: { ...eligibilityResponse, eligible: false },
      }));
      toast.success(
        result.isExisting
          ? "Existing certificate retrieved from the registry."
          : "Certificate issued and registered."
      );
    } catch (issueError) {
      toast.error(issueError.message || "Certificate issuance failed.");
    } finally {
      issuanceLocks.current.delete(memberId);
      setIssuingMembers((current) => {
        const next = { ...current };
        delete next[memberId];
        return next;
      });
    }
  };

  const latestCertificateForMember = (memberId) =>
    certificates.find((certificate) => String(certificate.studentId) === memberId);

  const updateIssuanceState = async () => {
    const nextEnabled = !issuanceEnabled;
    const confirmation = nextEnabled
      ? `Activate certificate issuance for ${club.name}? It will remain active until an authorized administrator pauses it.`
      : `Pause certificate issuance for ${club.name}? No new certificates can be issued while paused. Previously issued certificates will remain unchanged, accessible, and verifiable.`;

    if (!window.confirm(confirmation)) return;

    setUpdatingIssuance(true);
    try {
      const response = await apiService.setClubCertificateIssuanceEnabled(clubId, nextEnabled);
      if (!response?.success || response.certificateDownloadEnabled !== nextEnabled) {
        throw new Error(response?.message || "Certificate issuance setting could not be updated.");
      }
      toast.success(nextEnabled ? "Certificate issuance activated." : "Certificate issuance paused.");
      await onClubUpdated?.();
    } catch (updateError) {
      toast.error(updateError.message || "Certificate issuance setting could not be updated.");
    } finally {
      setUpdatingIssuance(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center gap-3 text-slate-600" role="status">
        <Loader className="h-5 w-5 animate-spin" />
        Loading club certificates…
      </div>
    );
  }

  return (
    <section className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Certificates</h2>
          <p className="mt-1 text-sm text-slate-600">
            Review approved members, check their current eligibility, and manage this club’s certificate records.
          </p>
        </div>
        <button
          type="button"
          onClick={() => loadData(true)}
          disabled={refreshing}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </header>

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800" role="alert">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <p className="flex-1">{error}</p>
          <button type="button" onClick={() => loadData(true)} className="font-semibold underline">
            Retry
          </button>
        </div>
      )}

      <div className={`flex flex-col gap-4 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
        issuanceEnabled
          ? "border-emerald-200 bg-emerald-50"
          : "border-amber-200 bg-amber-50"
      }`}>
        <div className="flex items-start gap-3">
          {issuanceEnabled
            ? <PlayCircle className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            : <PauseCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-800" />}
          <div>
            <h3 className={`text-sm font-semibold ${issuanceEnabled ? "text-emerald-950" : "text-amber-950"}`}>
              Certificate issuance is {issuanceEnabled ? "active" : "paused"}
            </h3>
            <p className={`mt-1 text-sm ${issuanceEnabled ? "text-emerald-900" : "text-amber-900"}`}>
              {issuanceEnabled
                ? "Eligible club members may request certificates; administrators review each one before release."
                : "No new certificates can be issued while paused. Existing certificates remain accessible and verifiable."}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={updateIssuanceState}
          disabled={updatingIssuance}
          className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60 ${
            issuanceEnabled
              ? "bg-amber-700 hover:bg-amber-800"
              : "bg-emerald-700 hover:bg-emerald-800"
          }`}
        >
          {updatingIssuance
            ? "Updating…"
            : issuanceEnabled
              ? "Pause certificate issuance"
              : "Activate certificate issuance"}
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-3">
          <h3 className="font-semibold text-slate-900">Approved members</h3>
        </div>
        {approvedMembers.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-600">
            There are no approved members to check for certificate eligibility.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Student ID</th>
                  <th className="px-4 py-3">Membership role</th>
                  <th className="px-4 py-3">Certificate status</th>
                  <th className="px-4 py-3">Eligibility / action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {approvedMembers.map((member) => {
                  const memberId = getMemberUserId(member);
                  const check = eligibility[memberId || String(member._id)];
                  const memberCertificate = latestCertificateForMember(memberId);
                  const role = getCertificateRole(check);
                  const hasValidCertificate = certificates.some(
                    (certificate) =>
                      String(certificate.studentId) === memberId &&
                      certificate.role === role &&
                      certificate.status === "VALID"
                  );
                  const hasPendingCertificate = certificates.some(
                    (certificate) =>
                      String(certificate.studentId) === memberId &&
                      certificate.role === role &&
                      certificate.status === "PENDING"
                  );
                  const isIssuing = Boolean(issuingMembers[memberId]);

                  return (
                    <tr key={member._id || memberId}>
                      <td className="px-4 py-3 font-medium text-slate-900">{getMemberName(member)}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-700">{getMemberStudentId(member)}</td>
                      <td className="px-4 py-3 capitalize text-slate-700">{member.role || "Member"}</td>
                      <td className="px-4 py-3">
                        {memberCertificate ? (
                          <span className={`inline-flex rounded-full border px-2 py-1 text-xs font-semibold ${statusClassName(memberCertificate.status)}`}>
                            {memberCertificate.status === "PENDING" ? "NOT RELEASED" : memberCertificate.status} · {memberCertificate.role}
                          </span>
                        ) : (
                          <span className="text-slate-500">No certificate</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          {!check ? (
                            <span className="text-slate-500">Checking…</span>
                          ) : !check.success ? (
                            <span className="text-rose-700" title={check.message}>
                              Eligibility unavailable
                            </span>
                          ) : hasPendingCertificate ? (
                            <span className="text-amber-800">Not released · awaiting admin review</span>
                          ) : check.eligible && !hasValidCertificate ? (
                            <>
                              <span className="inline-flex items-center gap-1 text-emerald-700">
                                <CheckCircle className="h-4 w-4" />
                                Eligible
                              </span>
                              <button
                                type="button"
                                onClick={() => issueCertificate(member)}
                                disabled={isIssuing || !memberId || !issuanceEnabled}
                                className="rounded-lg bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                              >
                                {isIssuing ? "Submitting…" : `Request ${role === "Club Representative" ? "representative " : ""}certificate review`}
                              </button>
                            </>
                          ) : hasValidCertificate ? (
                            <span className="text-emerald-700">Already issued</span>
                          ) : (
                            <span className="text-amber-800" title={check.message}>
                              Certificate request is not available yet
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-3">
          <h3 className="font-semibold text-slate-900">Certificate registry for {club.name}</h3>
        </div>
        {certificates.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-600">
            No certificate records are registered for this club yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Certificate number</th>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Issue date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Verification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {certificates.map((certificate) => (
                  <tr key={certificate._id || certificate.certificateNumber}>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                      {certificate.certificateNumber}
                    </td>
                    <td className="px-4 py-3 text-slate-800">
                      <span className="block font-medium">{certificate.studentName}</span>
                      <span className="font-mono text-xs text-slate-500">{certificate.studentUsername || "—"}</span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{certificate.role || "—"}</td>
                    <td className="px-4 py-3 text-slate-600">{formatDate(certificate.issueDate || certificate.createdAt)}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full border px-2 py-1 text-xs font-semibold ${statusClassName(certificate.status)}`}>
                        {certificate.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {certificate.status === "VALID" ? (
                        <a
                          href={getPublicVerificationUrl(certificate.certificateNumber)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-sky-700 hover:text-sky-900"
                        >
                          Verify <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      ) : (
                        <span className="text-amber-800">Not released</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
