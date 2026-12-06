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
import { resolveCertificateSignatories } from "../../utils/certificateSignatories";

const formatDate = (date) => {
  if (!date) return "—";
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime()) ? "—" : parsed.toLocaleDateString();
};

const formatCalendarDate = (date, calendar) => {
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "";
  const isEthiopic = calendar === "ethiopic";
  return new Intl.DateTimeFormat(isEthiopic ? "am-ET-u-ca-ethiopic" : "en-GB-u-ca-gregory", {
    day: "2-digit",
    month: isEthiopic ? "long" : "2-digit",
    year: "numeric",
  }).format(parsed);
};

export function MyCertificatesPage() {
  const { user, updateUserSession } = useAuth();
  const studentId = user?._id || user?.id;
  const [memberships, setMemberships] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [eligibility, setEligibility] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [pageError, setPageError] = useState("");
  const [issuingClubId, setIssuingClubId] = useState("");
  const [namePromptClub, setNamePromptClub] = useState(null);
  const [nameAm, setNameAm] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [activeCertificate, setActiveCertificate] = useState(null);
  const [certificateSigners, setCertificateSigners] = useState(null);
  const [signerError, setSignerError] = useState("");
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

  useEffect(() => {
    let active = true;
    Promise.all([
      apiService.getStudentUnionOfficers(),
      apiService.getStudentServiceOfficers(),
    ]).then(([unionRecords, servicesRecords]) => {
      const { signatories, missing } = resolveCertificateSignatories(
        unionRecords,
        servicesRecords
      );
      if (!signatories) {
        throw new Error(`Certificate printing is unavailable: ${missing.join("; ")}.`);
      }
      if (active) setCertificateSigners(signatories);
    }).catch((error) => {
      if (active) setSignerError(error.message || "Certificate signatories could not be loaded.");
    });
    return () => {
      active = false;
    };
  }, []);

  const getCertificateForClub = (clubId) =>
    certificates.find(
      (certificate) =>
        String(certificate.clubId) === String(clubId) &&
        certificate.role === "Active Member" &&
        certificate.status === "VALID"
    ) || certificates.find(
      (certificate) =>
        String(certificate.clubId) === String(clubId) &&
        certificate.role === "Active Member" &&
        certificate.status === "PENDING"
    );

  const openCertificate = (certificate, club = {}, recipientNameAm = user?.nameAm) => {
    if (!certificate?.certificateNumber || !certificate?.verificationCode) {
      toast.error("This certificate is missing official registry details and cannot be printed.");
      return;
    }
    const signatories = certificate.signatories;
    if (!signatories?.president || !signatories?.studentDean) {
      toast.error("This certificate has no saved signatory snapshot and cannot be printed safely.");
      return;
    }
    if (!recipientNameAm || !/[ሀ-ፐ]/.test(recipientNameAm)) {
      toast.error("Add your registered Amharic name to your profile before printing this certificate.");
      return;
    }
    const clubNameAm = certificate.clubNameAm || club.nameAm || "";
    if (!/[ሀ-ፐ]/.test(clubNameAm)) {
      toast.error("The club's official Amharic name is not configured; this certificate cannot be printed.");
      return;
    }

    const issuedAt = certificate.issueDate || certificate.createdAt;
    setActiveCertificate({
      certificate_id: certificate.certificateNumber,
      certificateNumber: certificate.certificateNumber,
      issue_date: issuedAt,
      verification_code: certificate.verificationCode,
      verification_url: getPublicVerificationUrl(certificate.certificateNumber),
      recipient_name_en: user?.name || certificate.studentName || "",
      recipient_name_am: recipientNameAm,
      club_name_en: certificate.clubName || club.name || "",
      club_name_am: clubNameAm,
      student_role_en: certificate.role,
      student_role_am: certificate.roleAm || "",
      start_date_gc: certificate.startDateGC || formatDate(certificate.joinedAt),
      end_date_gc: certificate.endDateGC || formatDate(issuedAt),
      start_date_ec: certificate.startDateEC || formatCalendarDate(certificate.joinedAt, "ethiopic"),
      end_date_ec: certificate.endDateEC || formatCalendarDate(issuedAt, "ethiopic"),
      university_logo_url: "https://api.dbu.edu/assets/logo.png",
      roles: {
        left_slot: {
          title_en: signatories.president.title,
          title_am: signatories.president.titleAm,
          current_name_en: signatories.president.name,
          current_name_am: signatories.president.nameAm,
          signature_url: signatories.president.signatureUrl,
        },
        right_slot: {
          title_en: signatories.studentDean.title,
          title_am: signatories.studentDean.titleAm,
          current_name_en: signatories.studentDean.name,
          current_name_am: signatories.studentDean.nameAm,
          signature_url: signatories.studentDean.signatureUrl,
        },
      },
    });
  };

  const issueCertificate = async (entry, suppliedNameAm = "") => {
    const club = entry.club;
    const membership = entry.membership;
    const clubId = club?._id || club?.id;
    const clubNameAm = String(club?.nameAm || "").trim();
    if (!/[ሀ-ፐ]/.test(clubNameAm)) {
      throw new Error("The club's official Amharic name is not configured; no certificate was issued.");
    }
    const eligibilityResponse = await apiService.verifyCertificateEligibility(clubId);
    if (!eligibilityResponse?.success || !eligibilityResponse.eligible) {
      throw new Error(
        eligibilityResponse?.message ||
        (eligibilityResponse?.certificateDownloadEnabled === false
          ? "Certificate requests are currently paused for this club."
          : "Your certificate request is not available yet.")
      );
    }

    const joinedAt = membership.joinedAt || new Date().toISOString();
    const issueDate = new Date();
    const result = await apiService.issueCertificate({
      studentId,
      clubId,
      role: "Active Member",
      roleAm: "ንቁ አባል",
      clubNameAm,
      joinedAt,
      startDateGC: formatDate(joinedAt),
      endDateGC: formatDate(issueDate),
      startDateEC: formatCalendarDate(joinedAt, "ethiopic"),
      endDateEC: formatCalendarDate(issueDate, "ethiopic"),
    });

    if (!result?.success || !result.certificate?.status) {
      throw new Error(result?.message || "The certificate request was not confirmed by the official registry.");
    }

    const issuedCertificate = {
      ...result.certificate,
      studentId,
      studentName: result.certificate.studentName,
      clubId,
      clubName: result.certificate.clubName || club.name,
      clubNameAm,
      role: result.certificate.role || "Active Member",
      roleAm: "ንቁ አባል",
      joinedAt,
      issueDate: result.certificate.issueDate,
    };
    setCertificates((current) => [
      issuedCertificate,
      ...current.filter(
        (certificate) =>
          !(String(certificate.clubId) === String(clubId) &&
            certificate.role === issuedCertificate.role &&
            certificate.status === issuedCertificate.status)
      ),
    ]);
    if (issuedCertificate.status === "PENDING") {
      toast.success("Certificate request submitted. It has not been released and is awaiting admin review.");
      setNamePromptClub(null);
      return;
    }

    toast.success(result.isExisting ? "Your registered certificate is ready." : "Your certificate is registered.");
    setNamePromptClub(null);
    openCertificate(issuedCertificate, club, suppliedNameAm || user?.nameAm);
    setEligibility((current) => ({
      ...current,
      [clubId]: { ...eligibilityResponse, eligible: false },
    }));
  };

  const handleIssueClick = async (entry) => {
    if (issuanceInProgress.current) return;
    if (!certificateSigners) {
      toast.error(signerError || "Official certificate signatories are not available.");
      return;
    }
    const clubId = entry.club?._id || entry.club?.id;
    if (!user?.nameAm || !/[ሀ-ፐ]/.test(user.nameAm)) {
      setNamePromptClub(entry);
      setNameAm("");
      return;
    }
    issuanceInProgress.current = true;
    setIssuingClubId(clubId);
    try {
      await issueCertificate(entry);
    } catch (error) {
      toast.error(error.message || "Could not issue the certificate.");
    } finally {
      issuanceInProgress.current = false;
      setIssuingClubId("");
    }
  };

  const handleSaveNameAndIssue = async (event) => {
    event.preventDefault();
    if (issuanceInProgress.current) return;
    if (!/[ሀ-ፐ]/.test(nameAm.trim())) {
      toast.error("Enter your name using Amharic characters.");
      return;
    }
    const clubId = namePromptClub?.club?._id || namePromptClub?.club?.id;
    issuanceInProgress.current = true;
    setSavingName(true);
    setIssuingClubId(clubId);
    try {
      const updateResponse = await apiService.updateProfile({ nameAm: nameAm.trim() });
      if (!updateResponse?.success) {
        throw new Error(updateResponse?.message || "Your Amharic name could not be saved.");
      }
      updateUserSession({ nameAm: nameAm.trim() });
      await issueCertificate(namePromptClub, nameAm.trim());
    } catch (error) {
      toast.error(error.message || "Could not issue the certificate.");
    } finally {
      issuanceInProgress.current = false;
      setSavingName(false);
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
            Request club certificates and check whether an administrator has released them.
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
      {signerError && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="status">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <p>{signerError} New certificate issuance is blocked until the official records are corrected. Certificates with saved signatory snapshots remain printable.</p>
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
          <h2 className="text-lg font-bold text-slate-900">Your certificate requests</h2>
          <p className="text-sm text-slate-600">
            Requests stay here. Certificates can be printed and verified only after an administrator releases them.
          </p>
        </div>
        {pageError ? null : certificates.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-center">
            <Award className="mx-auto h-8 w-8 text-slate-400" />
            <h3 className="mt-3 font-semibold text-slate-900">No certificate requests or releases yet</h3>
            <p className="mt-1 text-sm text-slate-600">
              Certificates appear here after an administrator reviews and releases a club certificate request.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {certificates.map((certificate) => {
              const isValid = certificate.status === "VALID";
              const hasSignatorySnapshot = Boolean(
                certificate.signatories?.president && certificate.signatories?.studentDean
              );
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
                      {certificate.role || "Certificate"} · {certificate.status === "PENDING"
                        ? `Requested ${formatDate(certificate.createdAt)}`
                        : `Issued ${formatDate(certificate.issueDate || certificate.createdAt)}`}
                    </p>
                    {isValid && (
                      <p className="break-all font-mono text-xs text-slate-700">
                        {certificate.certificateNumber}
                      </p>
                    )}
                    <span className={`inline-flex rounded-full border px-2 py-1 text-xs font-semibold ${
                      isValid
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : certificate.status === "PENDING"
                          ? "border-amber-200 bg-amber-50 text-amber-800"
                          : "border-rose-200 bg-rose-50 text-rose-800"
                    }`}>
                      {certificate.status === "PENDING" ? "NOT RELEASED" : certificate.status}
                    </span>
                    {certificate.status === "PENDING" && (
                      <p className="text-sm text-amber-800">
                        This certificate has not been released yet and is waiting for administrator review.
                      </p>
                    )}
                    {certificate.status === "REVOKED" && certificate.revokeReason && (
                      <p className="text-sm text-rose-700">Revocation reason: {certificate.revokeReason}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2 sm:shrink-0">
                    {isValid && (
                      <button
                        type="button"
                        onClick={() => openCertificate(certificate, club)}
                        disabled={!hasSignatorySnapshot}
                        title={!hasSignatorySnapshot ? "This historical certificate has no saved signatory snapshot" : undefined}
                        className="inline-flex items-center justify-center gap-2 rounded-lg bg-sky-700 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                      >
                        <Award className="h-4 w-4" />
                        Print / Save PDF
                      </button>
                    )}
                    {isValid && (
                      <a
                        href={getPublicVerificationUrl(certificate.certificateNumber)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <ExternalLink className="h-4 w-4" />
                        Verify
                      </a>
                    )}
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
          <p className="text-sm text-slate-600">Approved club members may request a certificate for administrator review.</p>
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
                        certificate.status === "PENDING" ? (
                          <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-amber-800">
                            <Clock3 className="h-4 w-4" />
                            Certificate not released yet · awaiting admin review
                          </p>
                        ) : (
                          <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700">
                            <CheckCircle className="h-4 w-4" />
                            Valid Active Member certificate already released
                          </p>
                        )
                      ) : check?.success && eligible ? (
                        <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700">
                          <CheckCircle className="h-4 w-4" />
                          Ready to request certificate review
                        </p>
                      ) : check?.success ? (
                        <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-amber-800">
                          <Clock3 className="h-4 w-4" />
                          {check.certificateDownloadEnabled === false
                            ? "Certificate requests are currently paused by this club."
                            : "Certificate is not released yet."}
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
                          onClick={() => handleIssueClick(entry)}
                          disabled={!eligible || isIssuing}
                          className="inline-flex items-center justify-center gap-2 rounded-lg bg-sky-700 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                        >
                          {isIssuing ? <Loader className="h-4 w-4 animate-spin" /> : <Award className="h-4 w-4" />}
                          {isIssuing ? "Submitting…" : "Request certificate review"}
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

      {namePromptClub && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleSaveNameAndIssue}
            role="dialog"
            aria-modal="true"
            aria-labelledby="certificate-name-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h2 id="certificate-name-title" className="text-lg font-bold text-slate-900">Add your Amharic name</h2>
            <p className="mt-2 text-sm text-slate-600">
              A bilingual certificate needs your name in Amharic. It will be saved to your student profile before the certificate is registered.
            </p>
            <label htmlFor="certificate-name-am" className="mt-4 block text-sm font-semibold text-slate-700">
              Amharic name
            </label>
            <input
              id="certificate-name-am"
              value={nameAm}
              onChange={(event) => setNameAm(event.target.value)}
              autoFocus
              required
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-100"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNamePromptClub(null)}
                disabled={savingName}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingName}
                className="inline-flex items-center gap-2 rounded-lg bg-sky-700 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-60"
              >
                {savingName && <Loader className="h-4 w-4 animate-spin" />}
                Save and generate
              </button>
            </div>
          </form>
        </div>
      )}

      {activeCertificate && (
        <div className="fixed inset-0 z-[1100] overflow-y-auto bg-slate-950/90">
          <CertificateTemplate data={activeCertificate} onDispose={() => setActiveCertificate(null)} />
        </div>
      )}
    </main>
  );
}
