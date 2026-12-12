import React, { useEffect, useState } from "react";
import { Printer, X, Award, ShieldCheck } from "lucide-react";
import QRCode from "react-qr-code";
import { getPublicVerificationUrl } from "../utils/verification";

/**
 * CertificateTemplate component
 * A reusable, premium React component for rendering university club certificates.
 * Supports dynamic injection of recipient name, club, role, dates, signatures, and seals.
 * Fully optimized for screen viewing and A4 Landscape printing.
 */
export function CertificateTemplate({ data = {}, onDispose, onIssue, issueBusy = false }) {
  const [leftSigError, setLeftSigError] = useState(false);
  const [rightSigError, setRightSigError] = useState(false);
  const [logoError, setLogoError] = useState(false);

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

  const certData = {
    certificate_id: certificateNumber,
    verification_code: verifyCode,
    verification_url: verifyUrl,
    recipient_name_en: data.recipient_name_en || "",
    recipient_name_am: data.recipient_name_am || "",
    club_name_en: data.club_name_en || "",
    club_name_am: data.club_name_am || "",
    student_role_en: data.student_role_en || "",
    student_role_am: data.student_role_am || "",
    start_date_gc: data.start_date_gc || "",
    end_date_gc: data.end_date_gc || "",
    start_date_ec: data.start_date_ec || "",
    end_date_ec: data.end_date_ec || "",
    roles: {
      left_slot: {
        title_en: data.roles?.left_slot?.title_en || "",
        title_am: data.roles?.left_slot?.title_am || "",
        current_name_en: data.roles?.left_slot?.current_name_en || "",
        current_name_am: data.roles?.left_slot?.current_name_am || "",
        signature_url: data.roles?.left_slot?.signature_url || ""
      },
      right_slot: {
        title_en: data.roles?.right_slot?.title_en || "",
        title_am: data.roles?.right_slot?.title_am || "",
        current_name_en: data.roles?.right_slot?.current_name_en || "",
        current_name_am: data.roles?.right_slot?.current_name_am || "",
        signature_url: data.roles?.right_slot?.signature_url || ""
      }
    }
  };

  const missingFields = [
    ["English student name", certData.recipient_name_en],
    ["Amharic student name", certData.recipient_name_am],
    ["English club name", certData.club_name_en],
    ["Amharic club name", certData.club_name_am],
    ["English certificate role", certData.student_role_en],
    ["Amharic certificate role", certData.student_role_am],
    ["Gregorian service dates", certData.start_date_gc && certData.end_date_gc],
    ["Ethiopian service dates", certData.start_date_ec && certData.end_date_ec],
    ["Student Union President name and title in both languages", certData.roles.left_slot.current_name_en && certData.roles.left_slot.current_name_am && certData.roles.left_slot.title_en && certData.roles.left_slot.title_am],
    ["Student Union President authorized signature", certData.roles.left_slot.signature_url],
    ["Student Services Dean name and title in both languages", certData.roles.right_slot.current_name_en && certData.roles.right_slot.current_name_am && certData.roles.right_slot.title_en && certData.roles.right_slot.title_am],
    ["Student Services Dean authorized signature", certData.roles.right_slot.signature_url],
  ].filter(([, value]) => !value).map(([label]) => label);

  const issueDate = data.issue_date ? new Date(data.issue_date) : null;
  const dateString = `${issueDate.getDate()}/${String(issueDate.getMonth() + 1).padStart(2, "0")}/${issueDate.getFullYear()} G.C`;

  // Helper functions to clean honorific prefixes like "Ato" or "አቶ"
  const cleanNameEn = (name) => {
    return name || "";
  };

  const cleanNameAm = (name) => {
    return name || "";
  };

  const handlePrint = async () => {
    const images = Array.from(document.querySelectorAll(".print-certificate-container img"));
    await Promise.all(images.map((image) => (
      image.complete
        ? Promise.resolve()
        : new Promise((resolve) => {
            image.addEventListener("load", resolve, { once: true });
            image.addEventListener("error", resolve, { once: true });
          })
    )));
    if (leftSigError || rightSigError) return;
    window.print();
  };

  if (missingFields.length) {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/90 p-4 text-slate-900">
        <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl" role="alert">
          <h2 className="text-lg font-bold">Certificate cannot be previewed</h2>
          <p className="mt-2 text-sm text-slate-600">The official bilingual details below must be configured; no names or signatures are substituted.</p>
          <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-rose-800">
            {missingFields.map((field) => <li key={field}>{field}</li>)}
          </ul>
          {onDispose && <button type="button" onClick={onDispose} className="mt-5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white">Close</button>}
        </div>
      </div>
    );
  }

  return (
    <div className="print-certificate-container min-h-screen bg-slate-900 text-gray-100 flex flex-col items-center justify-start p-4 sm:p-8 print:p-0 print:bg-white print:text-black">
      
      {/* Dynamic Print CSS block inserted into the page to control print margins, hide UI, and force background colors */}
      <style dangerouslySetInnerHTML={{ __html: `
        @media print {
          body * {
            visibility: hidden !important;
          }
          .print-certificate-container,
          .print-certificate-container * {
            visibility: visible !important;
          }
          .print-certificate-container {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            overflow: visible !important;
          }
          .certificate-preview-scroll {
            width: 100% !important;
            max-width: none !important;
            overflow: visible !important;
          }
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
            width: 100% !important;
            min-width: 0 !important;
            max-width: none !important;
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
            <p className="text-xs text-slate-400">Bilingually formatted · DBU Student Union</p>
          </div>
        </div>
        <div className="flex items-center gap-3 w-full sm:w-auto">
          {data.isPreview && onIssue && (
            <button
              type="button"
              onClick={onIssue}
              disabled={issueBusy}
              className="flex-1 sm:flex-none rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {issueBusy ? "Issuing…" : "Issue Certificate"}
            </button>
          )}
          <button
            onClick={handlePrint}
            disabled={leftSigError || rightSigError}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 active:scale-[0.98] transition-all text-slate-950 font-bold rounded-lg shadow-lg hover:shadow-amber-500/15 text-sm"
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

      <div className="certificate-preview-scroll w-full max-w-[1080px] overflow-x-auto">
      {/* Certificate Outer Shell */}
      <div className="print-card-shadow w-full min-w-[1024px] max-w-[1080px] aspect-[1.414/1] bg-slate-950 p-[14px] rounded-xl border border-slate-800 shadow-2xl relative overflow-hidden transition-all duration-300 print:rounded-none print:border-none print:shadow-none print:p-0">
        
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

            {/* Header: Official Logos framing the bilingual Titles */}
            <div className="flex items-center justify-between gap-4">
              {/* Left Logo Slot - Exact widescreen logo image */}
              <div className="w-[160px] h-[110px] flex items-center justify-center overflow-hidden flex-shrink-0">
                <img
                  src="/images/image_2a2700.png"
                  alt="DBU Logo Left"
                  className="w-full h-full object-contain"
                />
              </div>

              {/* Center Bilingual University Header */}
              <div className="text-center flex-1 px-4">
                <h1 className="text-[#1a3a6b] font-bold text-xl sm:text-2xl tracking-wide" style={{ fontFamily: "'Nyala', 'Abyssinica SIL', sans-serif" }}>
                  ደብረ ብርሃን ዩኒቨርሲቲ
                </h1>
                <h2 className="text-[#1a3a6b] font-extrabold text-xl sm:text-2xl tracking-widest mt-0.5 underline decoration-[#c9952a] underline-offset-4" style={{ fontFamily: "'Cinzel', serif" }}>
                  DEBRE BERHAN UNIVERSITY
                </h2>
              </div>

              {/* Right Logo Slot - Exact widescreen logo image */}
              <div className="w-[160px] h-[110px] flex items-center justify-center overflow-hidden flex-shrink-0">
                <img
                  src="/images/image_2a2700.png"
                  alt="DBU Logo Right"
                  className="w-full h-full object-contain"
                />
              </div>
            </div>

            {/* Top Multi-Colored Rule */}
            <div className="w-full h-[4px] bg-gradient-to-r from-[#1a3a6b] via-[#c9952a] to-[#1a3a6b] mt-3 mb-2" />

            {/* TWO-COLUMN BILINGUAL BODY with strict padding protection for absolute footer placement */}
            <div className="flex flex-row gap-0 flex-1 mt-2 pb-[140px] overflow-hidden">
              
              {/* Left Column (Amharic Body) */}
              <div className="flex-1 pr-6 border-r-[1.5px] border-[#c9952a] flex flex-col justify-start text-justify">
                <h3 className="text-[#1a3a6b] font-bold text-lg mb-2 font-nyala text-left" style={{ fontFamily: "'Nyala', 'Abyssinica SIL', sans-serif" }}>
                  የምስክር ወረቀት
                </h3>
                <div className="text-xs text-gray-500 font-nyala text-left mb-1" style={{ fontFamily: "'Nyala', 'Abyssinica SIL', sans-serif" }}>ለ</div>
                <div className="text-[#1a3a6b] font-bold text-lg border-b border-gray-400 pb-0.5 mb-3 inline-block max-w-max pr-6 font-nyala text-left" style={{ fontFamily: "'Nyala', 'Abyssinica SIL', sans-serif" }}>
                  {certData.recipient_name_am}
                </div>
                <p className="text-[#111111] text-[13px] leading-[1.85] font-nyala" style={{ fontFamily: "'Nyala', 'Abyssinica SIL', sans-serif" }}>
                  ይህ ምስክር ወረቀት የሚሰጠው ከ <span className="font-semibold underline decoration-[#c9952a]">{certData.start_date_ec}</span> እስከ <span className="font-semibold underline decoration-[#c9952a]">{certData.end_date_ec}</span> ድረስ በደብረ ብርሃን ዩኒቨርሲቲ የተማሪዎች ሕብረት ሥር ባለው <span className="font-semibold underline decoration-[#c9952a]">{certData.club_name_am}</span> ውስጥ <span className="font-semibold underline decoration-[#c9952a]">{certData.student_role_am}</span> ሆነው ያለ ዕረፍት ላበረከቱት ትጉህ አስተዋጽኦ፣ ለወሰዱት ኃላፊነትና በዩኒቨርሲቲው የትምህርትና ስልጠና ሂደት ሠላማዊ ዕድገት ላደረጉለት ወሳኝ ሚና ይህ የምስክር ወረቀት ከፍተኛ ምስጋና ታክሎበት ይበርከታል።
                </p>
              </div>

              {/* Right Column (English Body) */}
              <div className="flex-1 pl-6 flex flex-col justify-start text-justify">
                <h3 className="text-[#1a3a6b] font-extrabold text-lg mb-2 tracking-wide font-cinzel text-left" style={{ fontFamily: "'Cinzel', serif" }}>
                  CERTIFICATE
                </h3>
                <div className="text-xs text-gray-500 font-garamond text-left mb-1" style={{ fontFamily: "'EB Garamond', serif" }}>This certificate awarded to</div>
                <div className="text-[#1a3a6b] font-semibold italic text-lg border-b border-gray-400 pb-0.5 mb-3 inline-block max-w-max pr-6 font-garamond text-left" style={{ fontFamily: "'EB Garamond', serif" }}>
                  {certData.recipient_name_en}
                </div>
                <p className="text-[#111111] text-[13px] leading-[1.85] font-garamond" style={{ fontFamily: "'EB Garamond', serif" }}>
                  This certificate is hereby awarded to recognize the outstanding contribution rendered from <span className="font-semibold underline decoration-[#c9952a]">{certData.start_date_gc}</span> to <span className="font-semibold underline decoration-[#c9952a]">{certData.end_date_gc}</span> as <span className="font-semibold underline decoration-[#c9952a]">{certData.student_role_en}</span> of the <span className="font-semibold underline decoration-[#c9952a]">{certData.club_name_en}</span>, under the Debre Berhan University Student Union. This recognition is bestowed in appreciation of exemplary dedication, diligent service, and significant contribution to fostering a peaceful and productive teaching-learning environment within the University.
                </p>
              </div>
            </div>

            {/* DEDICATED ABSOLUTE FOOTER CONTAINER (Placed inside the protected buffer space) */}
            <div className="absolute bottom-[40px] left-10 right-10 h-[115px] z-10 flex flex-row items-end justify-between">
              
              {/* Left Column (Student Union President Signature Slot) */}
              <div className="w-[32%] relative h-full flex flex-col justify-end">
                {/* Signature Ink: Absolutely anchored at the bottom-12 position inside this column */}
                <div className="absolute bottom-12 left-0 right-0 h-14 flex items-center justify-center pointer-events-none select-none z-20">
                  {!leftSigError ? (
                    <img
                      src={certData.roles.left_slot.signature_url}
                      alt="SU President Signature"
                      className="h-14 max-w-full object-contain mix-blend-multiply opacity-95"
                      onError={() => setLeftSigError(true)}
                    />
                  ) : (
                    <span className="text-xs font-semibold text-rose-700">Authorized signature unavailable</span>
                  )}
                </div>
                {/* Baseline divider and text labels */}
                <div className="w-full border-t border-dotted border-gray-400 pt-1 text-center bg-[#fffef9]/90">
                  <span className="block font-bold text-[10px] text-slate-800" style={{ fontFamily: "'EB Garamond', serif" }}>
                    {cleanNameEn(certData.roles.left_slot.current_name_en)}
                  </span>
                  <span className="block text-[9px] text-gray-500 leading-tight" style={{ fontFamily: "'EB Garamond', serif" }}>
                    {certData.roles.left_slot.title_en}
                  </span>
                  <span className="block font-bold text-xs text-slate-800" style={{ fontFamily: "'Nyala', 'Abyssinica SIL', sans-serif" }}>
                    {cleanNameAm(certData.roles.left_slot.current_name_am)}
                  </span>
                  <span className="block font-semibold text-[9px] text-gray-500 leading-tight" style={{ fontFamily: "'Nyala', 'Abyssinica SIL', sans-serif" }}>
                    {certData.roles.left_slot.title_am}
                  </span>
                </div>
                </div>
              </div>

              {/* Empty Space for spacing - Stamp overlays here */}
              <div className="flex-1" />

              {/* Right Column (Student Service Dean Signature Slot) */}
              <div className="w-[32%] relative h-full flex flex-col justify-end">
                {/* Signature Ink: Absolutely anchored bottom-12 inside this column */}
                <div className="absolute bottom-12 left-0 right-0 h-14 flex items-center justify-center pointer-events-none select-none z-20">
                  {!rightSigError ? (
                    <img
                      src={certData.roles.right_slot.signature_url}
                      alt="Student Service Dean Signature"
                      className="h-14 max-w-full object-contain mix-blend-multiply opacity-95"
                      onError={() => setRightSigError(true)}
                    />
                  ) : (
                    <span className="text-xs font-semibold text-rose-700">Authorized signature unavailable</span>
                  )}
                </div>
                {/* Baseline divider and text labels */}
                <div className="w-full border-t border-dotted border-gray-400 pt-1 text-center bg-[#fffef9]/90">
                  <span className="block font-bold text-xs text-slate-800" style={{ fontFamily: "'EB Garamond', serif" }}>
                    {cleanNameEn(certData.roles.right_slot.current_name_en)}
                  </span>
                  <span className="block text-[10px] text-gray-500 leading-tight" style={{ fontFamily: "'EB Garamond', serif" }}>
                    {certData.roles.right_slot.title_en}
                  </span>
                  <span className="mt-0.5 block font-bold text-[10px] text-slate-800" style={{ fontFamily: "'Nyala', 'Abyssinica SIL', sans-serif" }}>
                    {cleanNameAm(certData.roles.right_slot.current_name_am)}
                  </span>
                  <span className="block text-[9px] text-gray-500 leading-tight" style={{ fontFamily: "'Nyala', 'Abyssinica SIL', sans-serif" }}>
                    {certData.roles.right_slot.title_am}
                  </span>
                </div>
              </div>

              {/* Central Seal: Absolutely positioned overlapping the left corner of the Dean's zone */}
              <div className="absolute right-[26%] bottom-[42px] w-[88px] h-[88px] pointer-events-none select-none z-30">
                {data.official_seal_url && (
                  <img
                    src={data.official_seal_url}
                    alt="Official University Stamp"
                    className="w-full h-full object-contain mix-blend-multiply opacity-80 rotate-[12deg]"
                    onError={(event) => { event.currentTarget.hidden = true; }}
                  />
                )}
              </div>

              {/* Bottom Right QR Code Positioned in standard official corner */}
              <div className="absolute bottom-[30px] right-[10px] z-30 flex flex-col items-center p-1.5 bg-white border border-gray-300 rounded shadow-sm">
                {data.isPreview ? (
                  <span className="flex h-20 w-20 flex-col items-center justify-center bg-slate-50 text-center text-[8px] font-semibold text-slate-500">
                    QR added<br />after issuance
                  </span>
                ) : certData.verification_url && certData.verification_code ? (
                  <>
                    <QRCode value={certData.verification_url} size={80} level="H" />
                    <span className="text-[5.5px] font-sans font-bold text-gray-600 mt-0.5 tracking-tighter">SCAN TO VERIFY</span>
                  </>
                ) : (
                  <span className="max-w-[80px] text-center text-[8px] font-bold text-rose-700">NOT REGISTERED</span>
                )}
              </div>

            </div>

            {/* Bottom Metadata & Verification Line */}
            <div className="text-center text-[7.5px] font-sans tracking-[0.05em] font-semibold text-gray-500 mt-3 border-t border-gray-200/60 pt-1.5 flex flex-col gap-0.5 px-2">
              <div className="flex items-center justify-between uppercase text-gray-600">
                <span>CERT NO: <strong className="text-gray-800">{certData.certificate_id}</strong> &bull; VERIFY CODE: <strong className="text-gray-800">{certData.verification_code}</strong></span>
                <span>DATE OF ISSUE: {dateString}</span>
                <span className="pr-16">DEBRE BERHAN UNIVERSITY &bull; STUDENT UNION</span>
              </div>
              <p className="text-[6.5px] text-gray-400 font-normal tracking-normal normal-case">
                This certificate was electronically generated by the Debre Berhan University Student Union Management System. Verify authenticity using the QR Code or Certificate Number.
              </p>
            </div>

          </div>
        </div>

      </div>
    </div>
  );
}

export default CertificateTemplate;
