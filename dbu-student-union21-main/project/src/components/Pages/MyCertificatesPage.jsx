import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  Award,
  CheckCircle,
  Clock3,
  ExternalLink,
  Loader,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "../../contexts/AuthContext";
import { apiService } from "../../services/api";
import { CertificateTemplate } from "../CertificateTemplate";
import { getPublicVerificationUrl } from "../../utils/verification";

const formatDate = (date) => {
  if (!date) return "—";
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime()) ? "—" : parsed.toLocaleDateString();
};

export function MyCertificatesPage() {
  const { user } = useAuth();
  const studentId = user?._id || user?.id;
  const [memberships, setMemberships] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [eligibility, setEligibility] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [pageError, setPageError] = useState("");
  const [issuingClubId, setIssuingClubId] = useState("");
  const [activeCertificate, setActiveCertificate] = useState(null);
  const issuanceInProgress = useRef(false);

  const approvedMemberships = useMemo(
    () => memberships.filter(({ membership }) => membership?.status === "approved"),
    [memberships]
  );

  const loadData = useCallback(async (isRefresh = false) => {
    if (!studentId) {
      setPageError("Your student account could not be identified. Please sign in again.");
      setLoading(false);
      return;
    }

    isRefresh ? setRefreshing(true) : setLoading(true);
    setPageError("");
    try {
      const [membershipResponse, certificateResponse] = await Promise.all([
        apiService.getMyClubMemberships(),
        apiService.getStudentCertificates(studentId),
      ]);
      if (!membershipResponse?.success || !certificateResponse?.success) {
        throw new Error("We couldn't load your memberships and certificates. Please try again.");
      }

      const nextMemberships = membershipResponse.memberships || [];
      setMemberships(nextMemberships);
      setCertificates(certificateResponse.certificates || []);

      const eligibleMemberships = nextMemberships.filter(
        ({ membership }) => membership?.status === "approved"
      );
      const checks = await Promise.all(
        eligibleMemberships.map(async ({ club }) => {
          const clubId = club?._id || club?.id;
          if (!clubId) return null;
          try {
            const response = await apiService.verifyCertificateEligibility(clubId);
            return [clubId, response];
          } catch (error) {
            return [clubId, { success: false, message: error.message }];
          }
        })
      );
      setEligibility(Object.fromEntries(checks.filter(Boolean)));
    } catch (error) {
      setPageError(error.message || "We couldn't load your certificates. Please try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [studentId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const getCertificateForClub = (clubId) =>
    certificates.find(
      (certificate) =>
        String(certificate.clubId) === String(clubId) &&
        certificate.role === "Active Member" &&
        certificate.status === "VALID"
    );

  const openCertificate = (certificate) => {
    if (!certificate?.certificateNumber || !certificate?.verificationCode) {
      toast.error("This certificate is missing official registry details and cannot be printed.");
      return;
    }
    if (!certificate.presentation) {
      toast.error("This certificate does not include its verified bilingual signatory snapshot and cannot be printed safely.");
      return;
    }
    setActiveCertificate({ ...certificate.presentation, isPreview: false });
  };

  const previewCertificate = async (entry) => {
    const club = entry.club;
    const clubId = club?._id || club?.id;
    if (issuanceInProgress.current) return;
    issuanceInProgress.current = true;
    setIssuingClubId(clubId);
    try {
      const response = await apiService.previewCertificate({ studentId, clubId });
      if (!response?.success || !response.data) {
        throw new Error(response?.missingRequirements?.join(" ") || response?.message || "Certificate preview could not be prepared.");
      }
      setActiveCertificate({
        ...response.data,
        isPreview: true,
        studentId,
        clubId,
        role: response.data.student_role_en,
      });
    } catch (error) {
      toast.error(error.message || "Could not prepare the certificate preview.");
    } finally {
      issuanceInProgress.current = false;
      setIssuingClubId("");
    }
  };

  const handleIssuePreview = async () => {
    if (!activeCertificate?.isPreview || issuanceInProgress.current) return;
    const clubId = activeCertificate.clubId;
    issuanceInProgress.current = true;
    setIssuingClubId(clubId);
    try {
      const result = await apiService.issueCertificate({
        studentId: activeCertificate.studentId,
        clubId,
        role: activeCertificate.role,
      });
      if (!result?.success || !result.presentation) {
        throw new Error(result?.message || "The official registry did not confirm this certificate.");
      }
      const issuedPresentation = { ...result.presentation, isPreview: false };
      setActiveCertificate(issuedPresentation);
      await loadData(true);
      toast.success(result.isExisting ? "Your registered certificate is ready." : "Your certificate is registered.");
    } catch (error) {
      toast.error(error.message || "Could not issue the certificate.");
    } finally {
      issuanceInProgress.current = false;
      setIssuingClubId("");
    }
  };

  const validCount = certificates.filter((certificate) => certificate.status === "VALID").length;

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center gap-3 text-slate-600" role="status">
        <Loader className="h-5 w-5 animate-spin" />
        Loading your certificates…
      </div>
    );
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-sky-700">Student records</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">My Certificates</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Check your club eligibility, register an official certificate, and print or verify it later.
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

      {pageError && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800" role="alert">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div className="flex-1">{pageError}</div>
          <button type="button" onClick={() => loadData(true)} className="font-semibold underline">
            Retry
          </button>
        </div>
      )}
      <section className="grid gap-4 sm:grid-cols-2" aria-label="Certificate summary">
        <div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-5">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
            <Award className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm text-slate-500">Official certificates</p>
            <p className="text-2xl font-bold text-slate-900">{validCount}</p>
          </div>
        </div>
        <div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-5">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm text-slate-500">Approved club memberships</p>
            <p className="text-2xl font-bold text-slate-900">{approvedMemberships.length}</p>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Your registered certificates</h2>
          <p className="text-sm text-slate-600">
            Your certificate records stay here even if your club membership changes.
          </p>
        </div>
        {pageError ? null : certificates.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-center">
            <Award className="mx-auto h-8 w-8 text-slate-400" />
            <h3 className="mt-3 font-semibold text-slate-900">No certificates registered yet</h3>
            <p className="mt-1 text-sm text-slate-600">
              Certificates appear here after successful issuance by a club or when you generate one after meeting its eligibility requirements.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {certificates.map((certificate) => {
              const isValid = certificate.status === "VALID";
              const club = memberships.find(
                (entry) => String(entry.club?._id || entry.club?.id) === String(certificate.clubId)
              )?.club || {};
              return (
                <article
                  key={certificate._id || certificate.certificateNumber}
                  className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <h3 className="truncate font-semibold text-slate-900">
                      {certificate.clubName || club.name || "Club certificate"}
                    </h3>
                    <p className="text-sm text-slate-600">
                      {certificate.role || "Certificate"} · Issued {formatDate(certificate.issueDate || certificate.createdAt)}
                    </p>
                    <p className="break-all font-mono text-xs text-slate-700">
                      {certificate.certificateNumber}
                    </p>
                    <span className={`inline-flex rounded-full border px-2 py-1 text-xs font-semibold ${
                      isValid
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border-rose-200 bg-rose-50 text-rose-800"
                    }`}>
                      {certificate.status}
                    </span>
                    {certificate.status === "REVOKED" && certificate.revokeReason && (
                      <p className="text-sm text-rose-700">Revocation reason: {certificate.revokeReason}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2 sm:shrink-0">
                    {isValid && (
                      <button
                        type="button"
                        onClick={() => openCertificate(certificate)}
                        className="inline-flex items-center justify-center gap-2 rounded-lg bg-sky-700 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                      >
                        <Award className="h-4 w-4" />
                        Print / Save PDF
                      </button>
                    )}
                    <a
                      href={getPublicVerificationUrl(certificate.certificateNumber)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <ExternalLink className="h-4 w-4" />
                      Verify
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Club certificates</h2>
          <p className="text-sm text-slate-600">Eligibility is checked against the club’s current records when you generate.</p>
        </div>

        {approvedMemberships.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-center">
            <Award className="mx-auto h-8 w-8 text-slate-400" />
            <h3 className="mt-3 font-semibold text-slate-900">No approved club memberships yet</h3>
            <p className="mt-1 text-sm text-slate-600">Join a club and wait for approval to see certificate eligibility here.</p>
            <Link to="/clubs" className="mt-4 inline-flex rounded-lg bg-sky-700 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-800">
              Explore clubs
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {approvedMemberships.map((entry) => {
              const club = entry.club || {};
              const clubId = club._id || club.id;
              const check = eligibility[clubId];
              const certificate = getCertificateForClub(clubId);
              const isIssuing = issuingClubId === clubId;
              const eligible = check?.success && check.eligible;

              return (
                <article key={clubId} className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <h3 className="truncate font-semibold text-slate-900">{club.name || "Club"}</h3>
                      <p className="mt-1 text-sm text-slate-500">
                        {club.category || "Club"} · {club.campus || "Main Campus"} · Member since {formatDate(entry.membership.joinedAt)}
                      </p>
                      {certificate ? (
                        <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700">
                          <CheckCircle className="h-4 w-4" />
                          Valid Active Member certificate already registered
                        </p>
                      ) : check?.success && eligible ? (
                        <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700">
                          <CheckCircle className="h-4 w-4" />
                          Eligible · {check.percentage}% attendance
                        </p>
                      ) : check?.success ? (
                        <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-amber-800">
                          <Clock3 className="h-4 w-4" />
                          {check.missingRequirements?.join(" ") ||
                            (check.certificateDownloadEnabled === false
                              ? "Certificate issuance is currently disabled by this club."
                              : `${check.percentage ?? 0}% attendance · ${check.required ?? 75}% required`)}
                        </p>
                      ) : check ? (
                        <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-rose-700">
                          <AlertCircle className="h-4 w-4" />
                          Eligibility could not be checked. Refresh to try again.
                        </p>
                      ) : (
                        <p className="mt-2 text-sm text-slate-500">Checking eligibility…</p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2 sm:shrink-0">
                      {!certificate && (
                        <button
                          type="button"
                          onClick={() => previewCertificate(entry)}
                          disabled={!eligible || isIssuing}
                          className="inline-flex items-center justify-center gap-2 rounded-lg bg-sky-700 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                        >
                          {isIssuing ? <Loader className="h-4 w-4 animate-spin" /> : <Award className="h-4 w-4" />}
                          {isIssuing ? "Preparing…" : "Preview certificate"}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {activeCertificate && (
        <div className="fixed inset-0 z-[1100] overflow-y-auto bg-slate-950/90">
          <CertificateTemplate
            data={activeCertificate}
            onIssue={activeCertificate.isPreview ? handleIssuePreview : undefined}
            issueBusy={Boolean(issuingClubId)}
            onDispose={() => setActiveCertificate(null)}
          />
        </div>
      )}
    </main>
  );
}
