import React, { useEffect, useState } from "react";
import { Printer, X, Award, ShieldCheck } from "lucide-react";
import QRCode from "react-qr-code";
import { getPublicVerificationUrl } from "../utils/verification";
import { resolveAssetUrl } from "../services/api";

/**
 * CertificateTemplate component
 * A reusable, premium React component for rendering university club certificates.
 * Supports dynamic injection of recipient name, club, role, dates, signatures, and seals.
 * Fully optimized for screen viewing and A4 Landscape printing.
 */
export function CertificateTemplate({ data = {}, onDispose }) {
  const [leftSigError, setLeftSigError] = useState(false);
  const [rightSigError, setRightSigError] = useState(false);

  // Load official Google Fonts dynamically to guarantee authentic typography
  useEffect(() => {
    const fontLink = document.createElement("link");
    fontLink.href = "https://fonts.googleapis.com/css2?family=Cinzel:wght@500;700;800&family=EB+Garamond:ital,wght@0,400;0,600;1,400&family=Great+Vibes&family=Montserrat:wght@400;600;700&display=swap";
    fontLink.rel = "stylesheet";
    document.head.appendChild(fontLink);
    return () => {
      if (document.head.contains(fontLink)) {
        document.head.removeChild(fontLink);
      }
    };
  }, []);

  const certificateNumber = data.certificateNumber || data.certificate_id || "";
  const verification_url = data.verification_url;
  const verifyCode = data.verification_code || "";

  let verifyUrl = certificateNumber ? getPublicVerificationUrl(certificateNumber) : "";
  if (verification_url && verification_url.includes("/verify/") && !verification_url.includes("localhost") && !verification_url.includes("127.0.0.1")) {
    verifyUrl = verification_url;
  }
  const hasRegisteredCertificate = Boolean(certificateNumber && verifyCode && verifyUrl);

  const recipientEn = String(data.recipient_name_en || "").trim();
  const recipientAm = String(data.recipient_name_am || "").trim();

  // Merge default values mapping to the requested schema
  const certData = {
    certificate_id: certificateNumber || "PREVIEW — NOT REGISTERED",
    verification_code: verifyCode || "NOT ISSUED",
    verification_url: verifyUrl,
    recipient_name_en: recipientEn,
    recipient_name_am: recipientAm,
    club_name_en: String(data.club_name_en || "").trim(),
    club_name_am: String(data.club_name_am || "").trim(),
    student_role_en: String(data.student_role_en || "").trim(),
    student_role_am: String(data.student_role_am || "").trim(),
    start_date_gc: String(data.start_date_gc || "").trim(),
    end_date_gc: String(data.end_date_gc || "").trim(),
    start_date_ec: String(data.start_date_ec || "").trim(),
    end_date_ec: String(data.end_date_ec || "").trim(),
    university_logo_url: data.university_logo_url || "",
    roles: {
      left_slot: {
        title_en: data.roles?.left_slot?.title_en || "",
        title_am: data.roles?.left_slot?.title_am || "",
        current_name_en: data.roles?.left_slot?.current_name_en || "",
        current_name_am: data.roles?.left_slot?.current_name_am || "",
        signature_url: resolveAssetUrl(data.roles?.left_slot?.signature_url || "")
      },
      right_slot: {
        title_en: data.roles?.right_slot?.title_en || "",
        title_am: data.roles?.right_slot?.title_am || "",
        current_name_en: data.roles?.right_slot?.current_name_en || "",
        current_name_am: data.roles?.right_slot?.current_name_am || "",
        signature_url: resolveAssetUrl(data.roles?.right_slot?.signature_url || "")
      },
      official_seal_url: data.roles?.official_seal_url || ""
    }
  };

  const parsedIssueDate = data.issue_date ? new Date(data.issue_date) : null;
  const issueDate = parsedIssueDate && !Number.isNaN(parsedIssueDate.getTime()) ? parsedIssueDate : null;
  const issueDateGC = issueDate
    ? new Intl.DateTimeFormat("en-GB-u-ca-gregory", { day: "2-digit", month: "2-digit", year: "numeric" }).format(issueDate)
    : "";
  const issueDateEC = issueDate
    ? new Intl.DateTimeFormat("am-ET-u-ca-ethiopic", { day: "2-digit", month: "long", year: "numeric" }).format(issueDate)
    : "";
  const hasConfiguredSignatories = [
    certData.roles.left_slot,
    certData.roles.right_slot,
  ].every((signer) =>
    signer.current_name_en &&
    signer.current_name_am &&
    signer.title_en &&
    signer.title_am &&
    signer.signature_url
  );
  const isAmharicOnly = (value) =>
    /[ሀ-ፐ]/.test(String(value || "")) && !/[A-Za-z]/.test(String(value || ""));
  const hasAmharicContent = [
    certData.recipient_name_am,
    certData.club_name_am,
    certData.student_role_am,
    certData.start_date_ec,
    certData.end_date_ec,
    certData.roles.left_slot.current_name_am,
    certData.roles.left_slot.title_am,
    certData.roles.right_slot.current_name_am,
    certData.roles.right_slot.title_am,
  ].every(isAmharicOnly);
  const certificateReady =
    hasRegisteredCertificate &&
    hasConfiguredSignatories &&
    hasAmharicContent &&
    certData.recipient_name_en &&
    certData.recipient_name_am &&
    certData.club_name_en &&
    certData.club_name_am &&
    certData.student_role_en &&
    certData.student_role_am &&
    certData.start_date_gc &&
    certData.end_date_gc &&
    certData.start_date_ec &&
    certData.end_date_ec &&
    issueDate;
  const canPrint = certificateReady && !leftSigError && !rightSigError;

  const handlePrint = () => {
    window.print();
  };

  const renderSignatory = (signer, language, hasError, onError) => {
    const isAmharic = language === "am";
    const name = isAmharic
      ? signer.current_name_am
      : signer.current_name_en;
    const title = isAmharic ? signer.title_am : signer.title_en;
    const fontFamily = isAmharic
      ? "'Nyala', 'Abyssinica SIL', sans-serif"
      : "'EB Garamond', serif";

    return (
      <div className="relative flex h-full min-w-0 flex-col justify-end text-center" dir={isAmharic ? "rtl" : "ltr"}>
        <div className="flex h-10 items-center justify-center">
          {!hasError && signer.signature_url ? (
            <img
              src={signer.signature_url}
              alt={`${title} authorized signature`}
              className="h-9 max-w-full object-contain mix-blend-multiply opacity-95"
              onError={onError}
            />
          ) : null}
        </div>
        <div className="border-t border-dotted border-gray-400 bg-[#fffef9]/90 pt-1">
          <span className="block break-words text-[10px] font-bold leading-tight text-slate-800" style={{ fontFamily }}>
            {name}
          </span>
          <span className="block break-words text-[8px] leading-tight text-gray-500" style={{ fontFamily }}>
            {title}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="print-certificate-container min-h-screen bg-slate-900 text-gray-100 flex flex-col items-center justify-center p-4 sm:p-8 print:p-0 print:bg-white print:text-black">
      
      {/* Dynamic Print CSS block inserted into the page to control print margins, hide UI, and force background colors */}
      <style dangerouslySetInnerHTML={{ __html: `
        @media print {
          body {
            background-color: white !important;
            color: black !important;
            padding: 0 !important;
            margin: 0 !important;
          }
          .no-print {
            display: none !important;
          }
          .print-card-shadow {
            box-shadow: none !important;
            border: none !important;
            background: white !important;
          }
          @page {
            size: A4 landscape;
            margin: 0.8cm;
          }
        }
      `}} />

      {/* Action Bar (hidden during print) */}
      <div className="no-print w-full max-w-[1080px] mb-6 flex flex-col sm:flex-row items-center justify-between gap-4 bg-slate-800 p-4 rounded-xl border border-slate-700 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="bg-amber-500/10 p-2 rounded-lg text-amber-500">
            <Award className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-bold text-slate-100">
              {data.isSample || !hasRegisteredCertificate ? "Certificate preview — not registered" : "Official registered certificate"}
            </h3>
            <p className="text-xs text-slate-400">
              {canPrint
                ? "Bilingual certificate · DBU Student Union"
                : "Printing is disabled until all registered bilingual content and official signatures are available."}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <button
            onClick={handlePrint}
            disabled={!canPrint}
            title={!canPrint ? "Complete certificate details and authorized signatory records before printing." : undefined}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 active:scale-[0.98] transition-all text-slate-950 font-bold rounded-lg shadow-lg hover:shadow-amber-500/15 text-sm disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Printer className="w-4 h-4" />
            Print / Save PDF
          </button>
          {onDispose && (
            <button
              onClick={onDispose}
              className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 bg-slate-700 hover:bg-slate-600 active:scale-[0.98] transition-all text-slate-200 font-medium rounded-lg text-sm"
            >
              <X className="w-4 h-4" />
              Close
            </button>
          )}
        </div>
      </div>

      {/* Certificate Outer Shell */}
      <div className="print-card-shadow w-full max-w-[1080px] aspect-[1.414/1] bg-slate-950 p-[14px] rounded-xl border border-slate-800 shadow-2xl relative overflow-hidden transition-all duration-300 print:rounded-none print:border-none print:shadow-none print:p-0">
        
        {/* Certificate Border Pattern - Double Golden & Navy Blue Trim */}
        <div 
          className="w-full h-full p-2"
          style={{
            background: "repeating-linear-gradient(45deg, #c9952a 0px, #c9952a 6px, #1a3a6b 6px, #1a3a6b 12px, #c9952a 12px, #c9952a 18px, #fffef9 18px, #fffef9 24px)"
          }}
        >
          {/* Certificate Inner White/Parchment Board */}
          <div className="w-full h-full bg-[#fffef9] border-[3px] border-[#c9952a] relative p-6 sm:p-10 flex flex-col justify-between overflow-hidden">
            
            {/* Corner Decorative Ornaments (SVG Diamonds) */}
            <div className="absolute top-0 left-0 w-12 h-12">
              <svg viewBox="0 0 44 44" className="w-full h-full">
                <polygon points="0,0 22,0 0,22" fill="#1a3a6b" />
                <polygon points="4,4 26,4 4,26" fill="#c9952a" opacity="0.65" />
              </svg>
            </div>
            <div className="absolute top-0 right-0 w-12 h-12 scale-x-[-1]">
              <svg viewBox="0 0 44 44" className="w-full h-full">
                <polygon points="0,0 22,0 0,22" fill="#1a3a6b" />
                <polygon points="4,4 26,4 4,26" fill="#c9952a" opacity="0.65" />
              </svg>
            </div>
            <div className="absolute bottom-0 left-0 w-12 h-12 scale-y-[-1]">
              <svg viewBox="0 0 44 44" className="w-full h-full">
                <polygon points="0,0 22,0 0,22" fill="#1a3a6b" />
                <polygon points="4,4 26,4 4,26" fill="#c9952a" opacity="0.65" />
              </svg>
            </div>
            <div className="absolute bottom-0 right-0 w-12 h-12 scale-x-[-1] scale-y-[-1]">
              <svg viewBox="0 0 44 44" className="w-full h-full">
                <polygon points="0,0 22,0 0,22" fill="#1a3a6b" />
                <polygon points="4,4 26,4 4,26" fill="#c9952a" opacity="0.65" />
              </svg>
            </div>

            {/* Language-specific university identity and centered seal artwork */}
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
              <div className="text-left" dir="rtl">
                <h1 className="text-[#1a3a6b] font-bold text-lg sm:text-xl" style={{ fontFamily: "'Nyala', 'Abyssinica SIL', sans-serif" }}>
                  ደብረ ብርሃን ዩኒቨርሲቲ
                </h1>
                <p className="mt-1 text-sm text-slate-700" style={{ fontFamily: "'Nyala', 'Abyssinica SIL', sans-serif" }}>
                  የተማሪዎች ሕብረት
                </p>
              </div>
              <img
                src="/images/image_2a2700.png"
                alt="Debre Berhan University emblem"
                className="h-[82px] w-[82px] object-contain sm:h-[96px] sm:w-[96px]"
              />
              <div className="text-right">
                <h2 className="text-[#1a3a6b] font-extrabold text-lg sm:text-xl tracking-wide" style={{ fontFamily: "'Cinzel', serif" }}>
                  DEBRE BERHAN UNIVERSITY
                </h2>
                <p className="mt-1 text-sm font-semibold tracking-wide text-slate-700" style={{ fontFamily: "'EB Garamond', serif" }}>
                  STUDENT UNION
                </p>
              </div>
            </div>

            {/* Top Multi-Colored Rule */}
            <div className="w-full h-[4px] bg-gradient-to-r from-[#1a3a6b] via-[#c9952a] to-[#1a3a6b] mt-3 mb-2" />

            {/* TWO-COLUMN BILINGUAL BODY with strict padding protection for absolute footer placement */}
            <div className="grid grid-cols-2 gap-6 flex-1 min-h-0 mt-2 pb-[140px]">
              
              {/* Left Column (Amharic Body) */}
              <div className="min-w-0 pr-5 border-r-[1.5px] border-[#c9952a] flex flex-col justify-start text-justify">
                <h3 className="text-[#1a3a6b] font-bold text-lg mb-2 font-nyala text-left" style={{ fontFamily: "'Nyala', 'Abyssinica SIL', sans-serif" }}>
                  የምስክር ወረቀት
                </h3>
                <div className="text-xs text-gray-500 font-nyala text-left mb-1" style={{ fontFamily: "'Nyala', 'Abyssinica SIL', sans-serif" }}>ለ</div>
                <div className="text-[#1a3a6b] font-bold text-lg border-b border-gray-400 pb-0.5 mb-3 inline-block max-w-max pr-6 font-nyala text-left" style={{ fontFamily: "'Nyala', 'Abyssinica SIL', sans-serif" }}>
                  {certData.recipient_name_am}
                </div>
                <p className="break-words text-[#111111] text-[12px] leading-[1.6] font-nyala" style={{ fontFamily: "'Nyala', 'Abyssinica SIL', sans-serif" }}>
                  ይህ ምስክር ወረቀት የሚሰጠው ከ <span className="font-semibold underline decoration-[#c9952a]">{certData.start_date_ec}</span> እስከ <span className="font-semibold underline decoration-[#c9952a]">{certData.end_date_ec}</span> ድረስ በደብረ ብርሃን ዩኒቨርሲቲ የተማሪዎች ሕብረት ሥር ባለው <span className="font-semibold underline decoration-[#c9952a]">{certData.club_name_am}</span> ውስጥ <span className="font-semibold underline decoration-[#c9952a]">{certData.student_role_am}</span> ሆነው ያለ ዕረፍት ላበረከቱት ትጉህ አስተዋጽኦ፣ ለወሰዱት ኃላፊነትና በዩኒቨርሲቲው የትምህርትና ስልጠና ሂደት ሠላማዊ ዕድገት ላደረጉለት ወሳኝ ሚና ይህ የምስክር ወረቀት ከፍተኛ ምስጋና ታክሎበት ይበርከታል።
                </p>
              </div>

              {/* Right Column (English Body) */}
              <div className="min-w-0 pl-1 flex flex-col justify-start text-justify">
                <h3 className="text-[#1a3a6b] font-extrabold text-lg mb-2 tracking-wide font-cinzel text-left" style={{ fontFamily: "'Cinzel', serif" }}>
                  CERTIFICATE
                </h3>
                <div className="text-xs text-gray-500 font-garamond text-left mb-1" style={{ fontFamily: "'EB Garamond', serif" }}>This certificate awarded to</div>
                <div className="text-[#1a3a6b] font-semibold italic text-lg border-b border-gray-400 pb-0.5 mb-3 inline-block max-w-max pr-6 font-garamond text-left" style={{ fontFamily: "'EB Garamond', serif" }}>
                  {certData.recipient_name_en}
                </div>
                <p className="break-words text-[#111111] text-[12px] leading-[1.6] font-garamond" style={{ fontFamily: "'EB Garamond', serif" }}>
                  This certificate is hereby awarded to recognize the outstanding contribution rendered from <span className="font-semibold underline decoration-[#c9952a]">{certData.start_date_gc}</span> to <span className="font-semibold underline decoration-[#c9952a]">{certData.end_date_gc}</span> as <span className="font-semibold underline decoration-[#c9952a]">{certData.student_role_en}</span> of the <span className="font-semibold underline decoration-[#c9952a]">{certData.club_name_en}</span>, under the Debre Berhan University Student Union. This recognition is bestowed in appreciation of exemplary dedication, diligent service, and significant contribution to fostering a peaceful and productive teaching-learning environment within the University.
                </p>
              </div>
            </div>

            {/* Language-specific signatory groups keep names and titles separated. */}
            <div className="absolute bottom-[40px] left-10 right-10 z-10 grid h-[115px] grid-cols-[43%_14%_43%] items-end">
              <div className="grid h-full grid-cols-2 gap-2">
                {renderSignatory(certData.roles.left_slot, "am", leftSigError, () => setLeftSigError(true))}
                {renderSignatory(certData.roles.right_slot, "am", rightSigError, () => setRightSigError(true))}
              </div>
              <div className="flex justify-center">
                <div className="z-30 flex flex-col items-center rounded border border-gray-300 bg-white p-1.5 shadow-sm">
                {certData.verification_url && certData.verification_code ? (
                  <>
                    <QRCode value={certData.verification_url} size={66} level="H" />
                  </>
                ) : (
                  <span className="max-w-[80px] text-center text-[8px] font-bold text-rose-700">NOT REGISTERED</span>
                )}
                </div>
              </div>
              <div className="grid h-full grid-cols-2 gap-2">
                {renderSignatory(certData.roles.left_slot, "en", leftSigError, () => setLeftSigError(true))}
                {renderSignatory(certData.roles.right_slot, "en", rightSigError, () => setRightSigError(true))}
              </div>
            </div>

            {/* Bottom Metadata & Verification Line */}
            <div className="grid grid-cols-2 gap-6 text-[7.5px] font-sans font-semibold text-gray-600 mt-3 border-t border-gray-200/60 pt-1.5 px-2">
              <div className="text-right" dir="rtl">
                <p>
                  ቁጥር: <strong className="text-gray-800">{certData.certificate_id}</strong>
                  {" · "}
                  የማረጋገጫ ኮድ: <strong className="text-gray-800">{certData.verification_code}</strong>
                </p>
                <p className="mt-0.5">የተሰጠበት ቀን: {issueDateEC} ዓ.ም</p>
                <p className="mt-0.5 text-[6.5px] font-normal">
                  ይህ ምስክር ወረቀት በደብረ ብርሃን ዩኒቨርሲቲ የተማሪዎች ሕብረት ሥርዓት ተዘጋጅቷል። እውነተኛነቱን በማረጋገጫ ኮዱ ወይም በምስክር ወረቀቱ ቁጥር ያረጋግጡ።
                </p>
              </div>
              <div className="text-left">
                <p>
                  CERT NO: <strong className="text-gray-800">{certData.certificate_id}</strong>
                  {" · "}
                  VERIFY CODE: <strong className="text-gray-800">{certData.verification_code}</strong>
                </p>
                <p className="mt-0.5">DATE OF ISSUE: {issueDateGC} G.C</p>
                <p className="mt-0.5 text-[6.5px] font-normal">
                  This certificate was electronically generated by the Debre Berhan University Student Union system. Verify authenticity using the QR code or certificate number.
                </p>
              </div>
            </div>

          </div>
        </div>

      </div>
    </div>
  );
}

export default CertificateTemplate;
