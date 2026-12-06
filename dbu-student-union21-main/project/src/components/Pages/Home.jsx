/** @format */

import React, { useState, useEffect, useCallback, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Vote,
  Users,
  MessageSquare,
  Building,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Calendar,
  MapPin,
  FileText,
  Landmark,
  ShieldCheck,
  GraduationCap,
  Home as HomeIcon,
  Megaphone,
  Award,
  X,
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { apiService, resolveAssetUrl } from "../../services/api";
import {
  getNextHeroSlideIndex,
  getPreviousHeroSlideIndex,
  startHeroCarouselAutoplay,
} from "./heroCarousel";
import "../../app.css";

const TECHNICAL_NAME_PATTERN =
  /^(system\s*admin|club\s*admin|president\s*admin|admin|moderator|superuser|super\s*admin|clubs\s*coordinator|academic\s*affairs|council\s*president|council\s*secretary)$/i;

const sanitizeAuthorName = (name) => {
  if (!name) return "University Leadership";
  if (TECHNICAL_NAME_PATTERN.test(String(name).trim())) return "University Leadership";
  return name;
};

const DEFAULT_CAROUSEL_SLIDES = [
  {
    id: "default-slide-1",
    imageUrl: "/images/main_campus_entrance.png",
    tag: "Debre Berhan University",
    title: "Debre Berhan University Student Union",
    description:
      "Official gateway for student governance, registered campus clubs, university directives, and essential student services.",
    ctaText: "Explore Student Clubs",
    ctaUrl: "/clubs",
  },
  {
    id: "default-slide-2",
    imageUrl: "/image.png/building..jpg",
    tag: "Student Governance",
    title: "Transparent Representation & Campus Engagement",
    description:
      "Participate in union elections, review official university directives, and connect directly with student leadership across all campuses.",
    ctaText: "View Official Updates",
    ctaUrl: "/latest",
  },
  {
    id: "default-slide-3",
    imageUrl: "/image.png/5976613440006589280.jpg",
    tag: "Campus Life",
    title: "Empowering Student Clubs & Community Impact",
    description:
      "Discover club activities, volunteer initiatives, innovation projects, and student-led events across DBU.",
    ctaText: "Browse Upcoming Events",
    ctaUrl: "/events",
  },
];

const FALLBACK_LEADERS = [
  {
    _id: "gizew",
    name: "Giziew Fetene",
    role: "Dean of Student Affairs",
    imageUrl: "/image.png/gizeww.jpg",
    fallback: "https://ui-avatars.com/api/?name=Giziew+Fetene&background=0B2240&color=FFFFFF&size=400",
    bio: "Oversees student welfare, guidance coordination, club development, complaint response systems, and branch-level service performance across Debre Berhan University.",
  },
  {
    _id: "sintayehu",
    name: "Asst. Prof. Sintayehu Ambachew Worku",
    role: "Assistant Professor in Educational Psychology",
    imageUrl: "/image.png/pr sintayew.jpg",
    fallback: "https://ui-avatars.com/api/?name=Sintayehu+Ambachew&background=0B2240&color=FFFFFF&size=400",
    bio: "Senior guidance professional leading counseling, crisis intervention, stress management, and confidential student advisory support at the Psychology & Guidance Office.",
  },
  {
    _id: "kalkidan",
    name: "Mrs. Kalkidan Desta",
    role: "Vice Dean for Character and Ethics Development",
    imageUrl: "/image.png/kalkidan.jpg",
    fallback: "https://ui-avatars.com/api/?name=Kalkidan+Desta&background=0B2240&color=FFFFFF&size=400",
    bio: "Leads character development, ethics programming, and student affairs coordination across university campuses.",
  },
];

export const Home = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  // Redirect admin users directly to dashboard — public landing showcase is for guests & students
  useEffect(() => {
    if (user && (user.role === "admin" || user.role === "system_admin" || user.isAdmin === true)) {
      navigate("/dashboard", { replace: true });
    }
  }, [user, navigate]);

  // Hero Carousel State
  const [carouselSlides, setCarouselSlides] = useState(DEFAULT_CAROUSEL_SLIDES);
  const [carouselLoading, setCarouselLoading] = useState(true);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);
  const [isHovered, setIsHovered] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const touchStartXRef = useRef(null);

  // Content State
  const [directives, setDirectives] = useState([]);
  const [selectedDirective, setSelectedDirective] = useState(null);
  const [announcements, setAnnouncements] = useState([]);
  const [selectedAnnouncement, setSelectedAnnouncement] = useState(null);
  const [featuredClubs, setFeaturedClubs] = useState([]);
  const [upcomingEvents, setUpcomingEvents] = useState([]);
  const [leadershipProfiles, setLeadershipProfiles] = useState([]);
  const [leadershipLoading, setLeadershipLoading] = useState(true);
  const [selectedProfile, setSelectedProfile] = useState(null);
  const [activeFeatureModal, setActiveFeatureModal] = useState(null);

  const [isLoadingStats, setIsLoadingStats] = useState(true);
  const [stats, setStats] = useState({
    activeStudents: "0",
    clubs: "0",
    serviceBranches: "0",
    satisfactionRate: "95%",
  });

  // Load Hero Carousel from /api/carousel/get
  const fetchCarousel = useCallback(async () => {
    try {
      setCarouselLoading(true);
      const res = await apiService.getCarouselSlides();
      const dynamicSlides = Array.isArray(res?.slides)
        ? res.slides.map((s) => ({
            id: s._id,
            imageUrl: resolveAssetUrl(s.imageUrl),
            title: s.title || s.caption || "Debre Berhan University Student Union",
            description:
              s.description ||
              (s.title && s.caption ? s.caption : "Serving students across all campuses of Debre Berhan University."),
            tag: s.tag || "Official Highlight",
            ctaText: s.ctaText || "",
            ctaUrl: s.ctaUrl || "",
          }))
        : [];
      setCarouselSlides(dynamicSlides.length > 0 ? dynamicSlides : DEFAULT_CAROUSEL_SLIDES);
      setCurrentSlide(0);
    } catch (err) {
      console.error("Failed to fetch homepage carousel:", err);
      setCarouselSlides(DEFAULT_CAROUSEL_SLIDES);
    } finally {
      setCarouselLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (user) {
      setCarouselLoading(false);
      return;
    }
    fetchCarousel();
  }, [authLoading, fetchCarousel, user]);

  useEffect(() => {
    setCurrentSlide((current) =>
      carouselSlides.length > 0 ? current % carouselSlides.length : 0
    );
  }, [carouselSlides.length]);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setPrefersReducedMotion(mediaQuery.matches);
    updatePreference();
    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener("change", updatePreference);
      return () => mediaQuery.removeEventListener("change", updatePreference);
    }
    mediaQuery.addListener(updatePreference);
    return () => mediaQuery.removeListener(updatePreference);
  }, []);

  const advanceSlide = useCallback(() => {
    setCurrentSlide((current) => getNextHeroSlideIndex(current, carouselSlides.length));
  }, [carouselSlides.length]);

  // Keep exactly one timer for the current slide set and pause state.
  useEffect(() => {
    return startHeroCarouselAutoplay({
      slideCount: user || authLoading ? 0 : carouselSlides.length,
      isAutoPlaying,
      isHovered,
      prefersReducedMotion,
      onAdvance: advanceSlide,
    });
  }, [advanceSlide, authLoading, carouselSlides.length, isAutoPlaying, isHovered, prefersReducedMotion, user]);

  const nextSlide = useCallback(() => {
    setCurrentSlide((current) => getNextHeroSlideIndex(current, carouselSlides.length));
  }, [carouselSlides.length]);

  const prevSlide = useCallback(() => {
    setCurrentSlide((current) => getPreviousHeroSlideIndex(current, carouselSlides.length));
  }, [carouselSlides.length]);

  const handleTouchStart = (e) => {
    touchStartXRef.current = e.touches?.[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e) => {
    if (touchStartXRef.current === null) return;
    const endX = e.changedTouches?.[0]?.clientX;
    if (typeof endX === "number") {
      const delta = touchStartXRef.current - endX;
      if (Math.abs(delta) > 45) {
        if (delta > 0) nextSlide();
        else prevSlide();
      }
    }
    touchStartXRef.current = null;
  };

  // Load Directives, Posts, Clubs, Upcoming Events, Leadership, Stats
  useEffect(() => {
    const loadHomeContent = async () => {
      setIsLoadingStats(true);
      try {
        const [directivesRes, postsRes, clubsRes, eventsRes] = await Promise.all([
          apiService.getPosts({ limit: 4, type: "Directive" }).catch(() => []),
          apiService.getPosts({ limit: 8 }).catch(() => []),
          apiService.getClubs({ limit: 4, status: "active" }).catch(() => ({ clubs: [] })),
          apiService.getUpcomingEvents().catch(() => ({ events: [] })),
        ]);

        const directivesList = Array.isArray(directivesRes)
          ? directivesRes
          : directivesRes?.posts || directivesRes?.data || [];
        setDirectives(directivesList.slice(0, 4));

        const postsList = Array.isArray(postsRes)
          ? postsRes
          : postsRes?.posts || postsRes?.data || [];
        setAnnouncements(postsList.filter((p) => p.type !== "Directive").slice(0, 4));

        const clubsList = Array.isArray(clubsRes)
          ? clubsRes
          : clubsRes?.clubs || clubsRes?.data || [];
        setFeaturedClubs(clubsList.slice(0, 4));

        const eventsList = Array.isArray(eventsRes)
          ? eventsRes
          : eventsRes?.events || eventsRes?.data || [];
        setUpcomingEvents(eventsList.slice(0, 4));
      } catch (err) {
        console.error("Error loading home sections:", err);
      }

      try {
        const [userStats, clubStats, branchData, complaintStats] = await Promise.all([
          apiService.getUserPublicStats().catch(() => ({ total: 0 })),
          apiService.getClubPublicStats().catch(() => ({ total: 0 })),
          apiService.getBranches().catch(() => ({ count: 0 })),
          apiService.getComplaintPublicStats().catch(() => ({ total: 0, resolved: 0 })),
        ]);

        let satisfaction = 95;
        if (complaintStats && complaintStats.total > 0) {
          satisfaction = Math.round(((complaintStats.resolved || 0) / complaintStats.total) * 100) || 100;
        }

        setStats({
          activeStudents: userStats?.total?.toLocaleString() || "0",
          clubs: clubStats?.total?.toString() || "0",
          serviceBranches: branchData?.count?.toString() || "0",
          satisfactionRate: `${satisfaction}%`,
        });
      } catch (statError) {
        console.error("Error loading stats:", statError);
      } finally {
        setIsLoadingStats(false);
      }

      try {
        setLeadershipLoading(true);
        const res = await fetch(`${resolveAssetUrl("/api/leadership/all")}`);
        const data = await res.json();
        if (data.success && Array.isArray(data.profiles)) {
          setLeadershipProfiles(data.profiles);
        }
      } catch {
        // Use fallback leaders gracefully
      } finally {
        setLeadershipLoading(false);
      }
    };

    loadHomeContent();
  }, []);

  if (user && (user.role === "admin" || user.role === "system_admin" || user.isAdmin === true)) {
    return null;
  }

  const features = [
    {
      icon: Vote,
      title: "Democratic Elections",
      description: "Participate in verified, transparent university-wide student elections.",
      link: "/elections",
      longDescription:
        "Our democratic election system empowers every DBU student to vote securely for Student Union representatives, campus officials, and council leaders with verified eligibility and real-time oversight.",
    },
    {
      icon: Users,
      title: "Student Clubs",
      description: "Join registered academic, cultural, volunteer, and innovation clubs.",
      link: "/clubs",
      longDescription:
        "Student clubs drive campus community and skill development at Debre Berhan University. Discover active societies, apply for membership, attend club sessions, and follow club announcements.",
    },
    {
      icon: MessageSquare,
      title: "Student Advocacy",
      description: "Submit formal inquiries or campus concerns and track case updates.",
      link: "/complaints",
      longDescription:
        "Report academic, facility, dining, or dormitory issues directly to the relevant Student Union branch with case tracking from submission through official resolution.",
    },
    {
      icon: Building,
      title: "Branch Services",
      description: "Access academic guidance, housing support, and student affairs desks.",
      link: "/services",
      longDescription:
        "Specialized Student Union branches oversee Academic Affairs, Housing & Dormitory Services, Guidance & Counseling, Clubs Coordination, and Campus Welfare.",
    },
  ];

  const directoryCards = [
    {
      title: "University Executives",
      description: "Senior university administration and leadership offices supporting campus affairs.",
      href: "/executives",
      icon: Landmark,
    },
    {
      title: "Student Union",
      description: "Elected student representatives, council assemblies, and union executives.",
      href: "/student-union",
      icon: ShieldCheck,
    },
    {
      title: "Student Services",
      description: "Academic support, guidance, health, dining, and campus life offices.",
      href: "/student-services",
      icon: GraduationCap,
    },
    {
      title: "Dormitory Management",
      description: "Residence hall coordination, housing allocations, and facility services.",
      href: "/dormitory-management",
      icon: HomeIcon,
    },
  ];

  const displayedLeaders =
    leadershipProfiles.length > 0 ? leadershipProfiles.slice(0, 3) : FALLBACK_LEADERS;

  const renderHeroCta = (slide) => {
    const label = slide.ctaText?.trim() || "Explore Student Clubs";
    const target = slide.ctaUrl?.trim() || "/clubs";
    if (/^https?:\/\//i.test(target)) {
      return (
        <a
          href={target}
          target="_blank"
          rel="noreferrer"
          className="inline-flex w-full min-h-12 items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#C8922B] hover:bg-[#B27E1F] text-white font-bold text-sm transition-colors shadow-md sm:w-auto"
        >
          <span>{label}</span>
          <ArrowRight className="w-4 h-4" />
        </a>
      );
    }
    return (
      <Link
        to={target}
        className="inline-flex w-full min-h-12 items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#C8922B] hover:bg-[#B27E1F] text-white font-bold text-sm transition-colors shadow-md sm:w-auto"
      >
        <span>{label}</span>
        <ArrowRight className="w-4 h-4" />
      </Link>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* 1. PUBLIC INSTITUTIONAL HERO CAROUSEL */}
      {!user && !authLoading && (
      <section
        className="relative isolate w-full max-w-[100vw] min-w-0 min-h-[720px] sm:min-h-[720px] lg:min-h-[580px] bg-[#0B2240] overflow-hidden border-b-4 border-[#C8922B]"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        aria-roledescription="carousel"
        aria-label="Featured campus highlights"
      >
        {/* Slide content stays in a two-column layout; only the image column changes. */}
        {carouselSlides.map((slide, idx) => {
          const isCurrent = idx === currentSlide;
          return (
            <div
              key={slide.id || idx}
              aria-hidden={!isCurrent}
              className={`absolute inset-0 grid grid-rows-[250px_1fr] lg:grid-rows-1 lg:grid-cols-[1.02fr_0.98fr] transition-opacity ease-in-out ${
                prefersReducedMotion ? "duration-0" : "duration-700"
              } ${
                isCurrent ? "opacity-100 z-10" : "opacity-0 z-0 pointer-events-none"
              }`}
            >
              <div className="relative order-1 min-h-[250px] overflow-hidden sm:min-h-[290px] lg:order-2 lg:min-h-full">
                <img
                  src={slide.imageUrl}
                  alt={slide.title || slide.caption || "DBU Student Union"}
                  className="absolute inset-0 h-full w-full object-cover object-center"
                  loading={idx === 0 ? "eager" : "lazy"}
                  onError={(e) => {
                    e.target.onerror = null;
                    e.target.src = "/images/main_campus_entrance.png";
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B2240]/55 via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#0B2240]/55 lg:via-[#0B2240]/10 lg:to-transparent" />
              </div>
              <div className="relative z-20 order-2 flex min-w-0 items-center px-5 pt-4 pb-20 sm:px-8 lg:order-1 lg:px-10 lg:py-16">
                <div className="w-full min-w-0 max-w-[36rem] text-white">
                  <div className="inline-flex items-center px-3 py-1.5 rounded-md bg-white/5 border border-[#C8922B]/80 text-[#E3B34C] text-xs font-semibold uppercase tracking-[0.14em] mb-5">
                    <span>{slide.tag || "Debre Berhan University"}</span>
                  </div>

                  <h1 className="max-w-[15ch] text-[clamp(2rem,4vw,3.75rem)] font-bold tracking-tight leading-[1.08] text-white mb-5 [overflow-wrap:anywhere]">
                    {slide.title || "Debre Berhan University Student Union"}
                  </h1>

                  {slide.description && (
                    <p className="text-base sm:text-lg text-slate-100 leading-relaxed max-w-xl mb-7 [overflow-wrap:anywhere]">
                      {slide.description}
                    </p>
                  )}

                  <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
                    {renderHeroCta(slide)}
                    <Link
                      to="/services"
                      className="inline-flex w-full min-h-12 items-center justify-center px-5 py-3 rounded-lg bg-white/10 hover:bg-white/15 text-white border border-white/35 font-semibold text-sm transition-colors sm:w-auto"
                    >
                      Student Services
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {/* Navigation Arrows & Restrained Indicator Controls */}
        {carouselSlides.length > 1 && (
          <>
            <button
              type="button"
              onClick={prevSlide}
              aria-label="Previous highlight"
              className="absolute left-4 top-[125px] lg:left-[calc(51%+1rem)] lg:top-1/2 -translate-y-1/2 z-30 w-10 h-10 rounded-full bg-[#0B2240]/75 hover:bg-[#0B2240] text-white border border-white/40 shadow-md flex items-center justify-center transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E3B34C]"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={nextSlide}
              aria-label="Next highlight"
              className="absolute right-4 top-[125px] lg:right-6 lg:top-1/2 -translate-y-1/2 z-30 w-10 h-10 rounded-full bg-[#0B2240]/75 hover:bg-[#0B2240] text-white border border-white/40 shadow-md flex items-center justify-center transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E3B34C]"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            <div className="absolute bottom-4 left-0 right-0 z-30 max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                {carouselSlides.slice(0, 8).map((slide, idx) => (
                  <button
                    key={slide.id || idx}
                    type="button"
                    onClick={() => setCurrentSlide(idx)}
                    aria-label={`Go to slide ${idx + 1}`}
                    className={`h-2 rounded-full transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E3B34C] ${
                      idx === currentSlide
                        ? "w-8 bg-[#E3B34C]"
                        : "w-3 bg-white/60 hover:bg-white/90"
                    }`}
                  />
                ))}
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-200 bg-[#0B2240]/75 px-2.5 py-1 rounded border border-white/15">
                  {currentSlide + 1} / {carouselSlides.length}
                </span>
                <button
                  type="button"
                  onClick={() => setIsAutoPlaying((p) => !p)}
                  aria-label={isAutoPlaying ? "Pause carousel" : "Play carousel"}
                  className="w-9 h-9 rounded-md bg-[#0B2240]/80 hover:bg-[#0B2240] text-white border border-white/25 flex items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E3B34C]"
                >
                  {isAutoPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </>
        )}

        {carouselLoading && (
          <div className="sr-only">Loading campus highlights...</div>
        )}
      </section>
      )}

      {/* 2. INSTITUTIONAL METRICS STRIP */}
      <section className="bg-[#0B2240] text-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center md:text-left">
            {[
              { number: stats.activeStudents, label: "Registered Students" },
              { number: stats.clubs, label: "Active Student Clubs" },
              { number: stats.serviceBranches, label: "Union Service Branches" },
              { number: stats.satisfactionRate, label: "Issue Resolution Rate" },
            ].map((item) => (
              <div key={item.label} className="md:border-l md:border-white/15 md:pl-5 first:border-l-0 first:pl-0">
                <div className="text-2xl sm:text-3xl font-bold text-[#E3B34C]">
                  {isLoadingStats ? "--" : item.number}
                </div>
                <div className="text-xs sm:text-sm text-slate-300 font-medium mt-0.5">{item.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. OFFICIAL DIRECTIVES */}
      <section className="py-12 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#C8922B] mb-1">
                University Communications
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0B2240]">
                Official Union Directives
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Authoritative notices, circulars, and policy directives issued by university student leadership.
              </p>
            </div>
            <Link
              to="/latest"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B2240] hover:text-[#C8922B] transition-colors shrink-0"
            >
              <span>View All Updates</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {directives.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-10 text-center">
              <FileText className="w-10 h-10 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700">No official directives published yet</p>
              <p className="text-xs text-slate-500 mt-1">
                Issued university directives and notices will appear here once published.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {directives.slice(0, 3).map((item) => (
                <article
                  key={item._id}
                  onClick={() => setSelectedDirective(item)}
                  className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md hover:border-[#0B2240]/30 transition-all cursor-pointer flex flex-col"
                >
                  <div className="aspect-[16/9] w-full bg-[#0B2240] overflow-hidden relative">
                    {item.image ? (
                      <>
                        <img
                          src={resolveAssetUrl(item.image)}
                          alt=""
                          aria-hidden="true"
                          className="absolute inset-0 w-full h-full object-cover scale-105 blur-md opacity-60"
                          onError={(e) => {
                            e.target.style.display = "none";
                          }}
                        />
                        <img
                          src={resolveAssetUrl(item.image)}
                          alt={item.title}
                          className="absolute inset-0 w-full h-full object-contain"
                          onError={(e) => {
                            e.target.style.display = "none";
                          }}
                        />
                      </>
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#0B2240] to-[#13345D]">
                        <img
                          src="/images/dblogo.png"
                          alt="DBU Crest"
                          className="w-12 h-12 object-contain rounded-full bg-white p-1 mb-2"
                        />
                        <span className="text-[11px] uppercase tracking-widest text-[#E3B34C] font-bold">
                          Official Circular
                        </span>
                      </div>
                    )}
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded bg-[#0B2240]/90 text-[#E3B34C] text-[11px] font-bold uppercase tracking-wider border border-[#C8922B]/50">
                      Directive
                    </span>
                  </div>

                  <div className="p-5 flex-1 flex flex-col">
                    <div className="text-xs text-slate-500 font-medium mb-2">
                      {new Date(item.date || item.createdAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </div>
                    <h3 className="text-lg font-bold text-[#0B2240] mb-2 line-clamp-2">
                      {item.title}
                    </h3>
                    <p className="text-sm text-slate-600 line-clamp-3 flex-1 leading-relaxed">
                      {item.content}
                    </p>
                    <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-[#0B2240]">
                      <span>{sanitizeAuthorName(item.author?.name)}</span>
                      <span className="inline-flex items-center gap-1 text-[#C8922B]">
                        Read Directive <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. ANNOUNCEMENTS & FEATURED CLUB STORIES + UPCOMING EVENTS */}
      <section className="py-12 bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Latest Announcements & Featured Club Stories */}
            <div className="lg:col-span-7 space-y-5">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-[#C8922B] mb-1">
                    Campus Feed
                  </p>
                  <h2 className="text-2xl font-bold text-[#0B2240]">
                    Announcements &amp; Featured Highlights
                  </h2>
                </div>
                <Link
                  to="/latest"
                  className="text-sm font-semibold text-[#0B2240] hover:text-[#C8922B] inline-flex items-center gap-1 shrink-0"
                >
                  All News <ArrowRight className="w-4 h-4" />
                </Link>
              </div>

              {announcements.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
                  <Megaphone className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                  <p className="text-sm text-slate-600 font-medium">No recent announcements posted.</p>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {announcements.map((post) => (
                    <article
                      key={post._id}
                      onClick={() => setSelectedAnnouncement(post)}
                      className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 hover:border-[#0B2240]/35 hover:shadow-sm transition-all cursor-pointer flex gap-4 items-start"
                    >
                      {post.image && (
                        <img
                          src={resolveAssetUrl(post.image)}
                          alt={post.title}
                          className="w-20 h-20 sm:w-24 sm:h-24 rounded-lg object-cover shrink-0 border border-slate-200"
                          onError={(e) => {
                            e.target.style.display = "none";
                          }}
                        />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1.5">
                          <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-100 text-[#0B2240]">
                            {post.type || "Announcement"}
                          </span>
                          {post.club_id && typeof post.club_id === "object" && post.club_id.name && (
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                              {post.club_id.name}
                            </span>
                          )}
                          {post.important && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-200">
                              Urgent
                            </span>
                          )}
                          <span className="text-xs text-slate-400 ml-auto">
                            {new Date(post.date || post.publishedAt || post.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-slate-900 line-clamp-1">
                          {post.title}
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-600 mt-1 line-clamp-2">
                          {post.description || post.content}
                        </p>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>

            {/* Upcoming Campus Events */}
            <div className="lg:col-span-5 space-y-5">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-[#C8922B] mb-1">
                    Calendar
                  </p>
                  <h2 className="text-2xl font-bold text-[#0B2240]">Upcoming Events</h2>
                </div>
                <Link
                  to="/events"
                  className="text-sm font-semibold text-[#0B2240] hover:text-[#C8922B] inline-flex items-center gap-1 shrink-0"
                >
                  Full Schedule <ArrowRight className="w-4 h-4" />
                </Link>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                {upcomingEvents.length === 0 ? (
                  <div className="py-8 text-center">
                    <Calendar className="w-9 h-9 text-slate-400 mx-auto mb-2" />
                    <p className="text-sm font-semibold text-slate-700">No upcoming events scheduled</p>
                    <p className="text-xs text-slate-500 mt-1 mb-4">
                      Check the campus events directory for upcoming club sessions and union programs.
                    </p>
                    <Link
                      to="/events"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B2240] text-white text-xs font-semibold hover:bg-[#13345D]"
                    >
                      Explore Events Page
                    </Link>
                  </div>
                ) : (
                  upcomingEvents.map((ev, i) => {
                    const evDate = ev.date ? new Date(ev.date) : null;
                    return (
                      <div
                        key={ev._id || i}
                        className="flex items-start gap-3.5 pb-4 border-b border-slate-100 last:border-b-0 last:pb-0"
                      >
                        <div className="w-12 h-12 rounded-lg bg-[#0B2240] text-white flex flex-col items-center justify-center shrink-0 border-b-2 border-[#C8922B]">
                          <span className="text-[10px] uppercase font-bold text-[#E3B34C]">
                            {evDate ? evDate.toLocaleDateString("en-US", { month: "short" }) : "TBA"}
                          </span>
                          <span className="text-base font-bold leading-none">
                            {evDate ? evDate.getDate() : "--"}
                          </span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="text-sm font-bold text-slate-900 line-clamp-1">{ev.title}</h3>
                          <p className="text-xs text-[#0B2240] font-medium mt-0.5">
                            {ev.clubName || ev.club?.name || "DBU Student Activity"}
                          </p>
                          {ev.location && (
                            <p className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                              <MapPin className="w-3 h-3" /> {ev.location}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. FEATURED CLUBS */}
      <section className="py-12 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#C8922B] mb-1">
                Student Life &amp; Societies
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0B2240]">Featured Student Clubs</h2>
              <p className="text-sm text-slate-600 mt-1">
                Connect with recognized academic, service, innovation, and cultural clubs across DBU campuses.
              </p>
            </div>
            <Link
              to="/clubs"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B2240] hover:text-[#C8922B] shrink-0"
            >
              <span>Browse All Clubs</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {featuredClubs.length === 0 ? (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-8 text-center">
              <Users className="w-9 h-9 text-slate-400 mx-auto mb-2" />
              <p className="text-sm text-slate-600 font-medium">Explore registered student clubs in the Clubs directory.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {featuredClubs.map((club) => (
                <Link
                  key={club._id}
                  to={`/clubs/${club._id}`}
                  className="group bg-slate-50 hover:bg-white rounded-xl border border-slate-200 hover:border-[#0B2240]/35 hover:shadow-md transition-all p-5 flex flex-col"
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-11 h-11 rounded-lg bg-[#0B2240] text-white font-bold flex items-center justify-center shrink-0 text-sm border-b-2 border-[#C8922B]">
                      {club.name?.slice(0, 2).toUpperCase() || "CL"}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-[#0B2240] truncate group-hover:text-[#C8922B] transition-colors">
                        {club.name}
                      </h3>
                      <p className="text-xs text-slate-500 truncate">{club.category || "Student Organization"}</p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed flex-1 mb-4">
                    {club.description || club.mission || "Active student club contributing to campus collaboration and growth."}
                  </p>
                  <div className="flex items-center justify-between pt-3 border-t border-slate-200/80 text-xs">
                    <span className="text-slate-500 font-medium">{club.campus || "Main Campus"}</span>
                    <span className="font-semibold text-[#0B2240] group-hover:underline">View Club</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 6. CORE SERVICES */}
      <section className="py-12 bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-9">
            <p className="text-xs font-bold uppercase tracking-widest text-[#C8922B] mb-1">
              Student Support Ecosystem
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0B2240]">
              Core Student Union Services
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Essential digital portals built for student governance, clubs, advocacy, and daily campus services.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <div
                  key={feature.title}
                  className="bg-white rounded-xl p-6 border border-slate-200 shadow-xs hover:shadow-md hover:border-[#0B2240]/30 transition-all flex flex-col"
                >
                  <div className="w-11 h-11 rounded-lg bg-[#0B2240] text-[#E3B34C] flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-[#0B2240] mb-2">{feature.title}</h3>
                  <p className="text-sm text-slate-600 mb-4 flex-1 leading-relaxed">{feature.description}</p>
                  <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setActiveFeatureModal(feature)}
                      className="text-xs font-semibold text-slate-500 hover:text-[#0B2240]"
                    >
                      Details
                    </button>
                    <Link
                      to={feature.link}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#0B2240] hover:text-[#C8922B]"
                    >
                      <span>Open</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 7. UNION & LEADERSHIP DIRECTORY */}
      <section className="py-12 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-8">
            <p className="text-xs font-bold uppercase tracking-widest text-[#C8922B] mb-1">
              Governance &amp; Administration
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0B2240]">
              Student Affairs &amp; Union Directory
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-10">
            {directoryCards.map((card) => {
              const Icon = card.icon;
              return (
                <Link
                  key={card.href}
                  to={card.href}
                  className="group bg-slate-50 hover:bg-white rounded-xl p-5 border border-slate-200 hover:border-[#0B2240]/35 hover:shadow-sm transition-all flex flex-col"
                >
                  <div className="w-10 h-10 rounded-lg bg-[#0B2240]/10 text-[#0B2240] flex items-center justify-center mb-3 group-hover:bg-[#0B2240] group-hover:text-[#E3B34C] transition-colors">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm font-bold text-[#0B2240] mb-1">{card.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed flex-1">{card.description}</p>
                </Link>
              );
            })}
          </div>

          {/* Student Affairs Leadership Profiles */}
          {!leadershipLoading && displayedLeaders.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {displayedLeaders.map((profile) => {
                const imgSrc = profile.imageUrl
                  ? profile.imageUrl.startsWith("/uploads")
                    ? resolveAssetUrl(profile.imageUrl)
                    : profile.imageUrl
                  : profile.fallback;
                return (
                  <div
                    key={profile._id || profile.name}
                    className="bg-slate-50 rounded-xl border border-slate-200 p-5 flex items-start gap-4 hover:shadow-sm transition-shadow"
                  >
                    <img
                      src={imgSrc}
                      alt={profile.name}
                      className="w-16 h-16 rounded-full object-cover border-2 border-[#C8922B] shrink-0 bg-white"
                      onError={(e) => {
                        e.target.onerror = null;
                        e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(
                          profile.name || "DBU"
                        )}&background=0B2240&color=FFFFFF&size=200`;
                      }}
                    />
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-[#0B2240]">{profile.name}</h3>
                      <p className="text-xs font-semibold text-[#C8922B] mt-0.5">
                        {profile.role || profile.title}
                      </p>
                      <p className="text-xs text-slate-600 mt-2 line-clamp-2">{profile.bio}</p>
                      <button
                        type="button"
                        onClick={() => setSelectedProfile(profile)}
                        className="mt-2 text-xs font-semibold text-[#0B2240] hover:underline"
                      >
                        Read Bio
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* 8. BOTTOM INSTITUTIONAL CALL TO ACTION */}
      <section className="py-12 bg-[#0B2240] text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <Award className="w-9 h-9 text-[#E3B34C] mx-auto mb-3" />
          <h2 className="text-2xl sm:text-3xl font-bold mb-2">
            Active Participation Across Every Campus
          </h2>
          <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto mb-6">
            Sign in with your Debre Berhan University student credentials to join student clubs, vote in elections, and access campus services.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/login"
              className="px-6 py-2.5 rounded-lg bg-[#C8922B] hover:bg-[#B27E1F] text-white text-sm font-semibold transition-colors"
            >
              Student Portal Sign In
            </Link>
            <Link
              to="/clubs"
              className="px-6 py-2.5 rounded-lg border border-white/30 hover:bg-white/10 text-white text-sm font-semibold transition-colors"
            >
              Browse Student Clubs
            </Link>
          </div>
        </div>
      </section>

      {/* MODALS */}
      {selectedDirective && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[85vh] overflow-y-auto shadow-2xl border border-slate-200">
            <div className="bg-[#0B2240] text-white px-6 py-4 flex items-center justify-between sticky top-0">
              <span className="text-xs font-bold uppercase tracking-widest text-[#E3B34C]">
                Official Union Directive
              </span>
              <button type="button" onClick={() => setSelectedDirective(null)} className="text-slate-300 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              {selectedDirective.image && (
                <img
                  src={resolveAssetUrl(selectedDirective.image)}
                  alt={selectedDirective.title}
                  className="w-full h-[min(50vh,24rem)] object-contain bg-slate-100 rounded-lg border border-slate-200"
                />
              )}
              <div className="text-xs text-slate-500">
                Issued{" "}
                {new Date(selectedDirective.date || selectedDirective.createdAt).toLocaleDateString()} &middot;{" "}
                {sanitizeAuthorName(selectedDirective.author?.name)}
              </div>
              <h3 className="text-xl font-bold text-[#0B2240]">{selectedDirective.title}</h3>
              <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                {selectedDirective.content}
              </p>
            </div>
          </div>
        </div>
      )}

      {selectedAnnouncement && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[85vh] overflow-y-auto shadow-2xl border border-slate-200">
            <div className="bg-[#0B2240] text-white px-6 py-4 flex items-center justify-between sticky top-0">
              <span className="text-xs font-bold uppercase tracking-widest text-[#E3B34C]">
                {selectedAnnouncement.type || "Announcement"}
              </span>
              <button type="button" onClick={() => setSelectedAnnouncement(null)} className="text-slate-300 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              {selectedAnnouncement.image && (
                <img
                  src={resolveAssetUrl(selectedAnnouncement.image)}
                  alt={selectedAnnouncement.title}
                  className="w-full h-[min(50vh,24rem)] object-contain bg-slate-100 rounded-lg border border-slate-200"
                />
              )}
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>
                  {new Date(
                    selectedAnnouncement.date || selectedAnnouncement.publishedAt || selectedAnnouncement.createdAt
                  ).toLocaleDateString()}
                </span>
                {selectedAnnouncement.club_id?.name && (
                  <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
                    {selectedAnnouncement.club_id.name}
                  </span>
                )}
              </div>
              <h3 className="text-xl font-bold text-[#0B2240]">{selectedAnnouncement.title}</h3>
              <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                {selectedAnnouncement.content}
              </p>
            </div>
          </div>
        </div>
      )}

      {activeFeatureModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-[#0B2240] text-white px-6 py-4 flex items-center justify-between">
              <h3 className="text-base font-bold">{activeFeatureModal.title}</h3>
              <button type="button" onClick={() => setActiveFeatureModal(null)} className="text-slate-300 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-sm text-slate-700 leading-relaxed">{activeFeatureModal.longDescription}</p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveFeatureModal(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
                >
                  Close
                </button>
                <Link
                  to={activeFeatureModal.link}
                  onClick={() => setActiveFeatureModal(null)}
                  className="px-4 py-2 rounded-lg bg-[#0B2240] text-white text-xs font-semibold hover:bg-[#13345D]"
                >
                  Go to Portal
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {selectedProfile && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-[#0B2240] text-white px-6 py-4 flex items-center justify-between">
              <h3 className="text-base font-bold">{selectedProfile.name}</h3>
              <button type="button" onClick={() => setSelectedProfile(null)} className="text-slate-300 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-[#C8922B]">
                {selectedProfile.role || selectedProfile.title}
              </p>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {selectedProfile.bio}
              </p>
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedProfile(null)}
                  className="px-4 py-2 rounded-lg bg-[#0B2240] text-white text-xs font-semibold"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
