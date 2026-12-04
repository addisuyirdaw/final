/** @format */

import React, { useState, useEffect, useCallback, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Vote, Users, MessageSquare, Building, ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { motion } from "framer-motion";
import { apiService, API_ORIGIN as CAROUSEL_API_BASE } from "../../services/api";
import "../../app.css";

export const Home = () => {
	const { user } = useAuth();
	const navigate = useNavigate();

	// Redirect admin users directly to dashboard via effect — carousel is for public guests only
	useEffect(() => {
		if (user && (user.role === 'admin' || user.role === 'system_admin' || user.isAdmin === true)) {
			navigate('/dashboard', { replace: true });
		}
	}, [user, navigate]);

	const scrollToSection = (id) => {
		const el = document.getElementById(id);
		if (el) {
			const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
			el.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
		}
	};
	const [announcements, setAnnouncements] = useState([]);
	const [directives, setDirectives] = useState([]);
	const [upcomingEvents, setUpcomingEvents] = useState([]);
	const [eventsLoading, setEventsLoading] = useState(true);
	const [eventsError, setEventsError] = useState(false);
	const [isLoadingStats, setIsLoadingStats] = useState(true);
	const [statsError, setStatsError] = useState(false);
	const [stats, setStats] = useState({
		activeStudents: null,
		clubs: null,
		serviceBranches: null
	});
	const [showElectionModal, setShowElectionModal] = useState(false);
	const [showClubModal, setShowClubModal] = useState(false);
	const [showConcernsModal, setShowConcernsModal] = useState(false);
	const [showServicesModal, setShowServicesModal] = useState(false);
	const [leadershipProfiles, setLeadershipProfiles] = useState([]);
	const [leadershipLoading, setLeadershipLoading] = useState(true);
	const [showDeanMore, setShowDeanMore] = useState(false);
	const [showSintayewMore, setShowSintayewMore] = useState(false);
	const [selectedProfile, setSelectedProfile] = useState(null);

	// Static fallback leader profiles
	const leaderProfiles = {
		gizew: {
			name: "Giziew Fetene",
			title: "Dean of Student Affairs",
			image: "/image.png/gizeww.jpg",
			fallback: "https://ui-avatars.com/api/?name=Giziew+Fetene&background=EBF5FF&color=1E3A8A&size=400",
			bio: [
				{ label: "Background", text: "DBU graduate and long-serving student affairs leader with a strong focus on student wellbeing, inclusion, and campus service quality." },
				{ label: "Function", text: "Oversees student welfare, guidance coordination, club development, complaint response systems, and branch-level service performance across the university." },
				{ label: "Office Responsibility", text: "Ensures services are fair, timely, and student-centered; coordinates with departments to resolve urgent student issues and improve policy implementation." },
				{ label: "If a student needs help", text: "Students can report concerns through Student Affairs channels for academic support, personal guidance referrals, accommodation issues, and service follow-up." },
			]
		},
		sintayehu: {
			name: "Asst. Prof. Sintayehu Ambachew Worku",
			title: "Assistant Professor in Educational Psychology",
			image: "/image.png/pr sintayew.jpg",
			fallback: "https://ui-avatars.com/api/?name=Sintayehu+Ambachew&background=EBF5FF&color=1E3A8A&size=400",
			bio: [
				{ label: "Background", text: "Senior guidance professional focused on student mental wellness and personal development support." },
				{ label: "Location", text: "Psychology & Guidance Office, 3rd Floor Bureau." },
				{ label: "Function", text: "Provides counseling, crisis intervention, and student advisory services." },
				{ label: "Key Support Areas", text: "Stress management, academic pressure, conflict mediation, and personal guidance referrals." },
				{ label: "How students can get help", text: "Visit the office directly or request support through Student Affairs for confidential follow-up." },
			]
		},
		kalkidan: {
			name: "Mrs. Kalkidan Desta",
			title: "Vice Dean for Character and Ethics Development",
			image: "/image.png/kalkidan.jpg",
			fallback: "https://ui-avatars.com/api/?name=Kalkidan+Desta&background=EBF5FF&color=1E3A8A&size=400",
			bio: [
				{ label: "Role", text: "Vice Dean overseeing character development, ethics programs, and student values across campus life." },
				{ label: "Function", text: "Administrative and operational support for the Guidance department." },
			]
		}
	};

const DEFAULT_CAROUSEL_SLIDES = [
	{
		id: "default-slide-1",
		image: "/images/main_campus_entrance.png",
		caption: "",
		isDynamic: false,
	},
	{
		id: "default-slide-2",
		image: "/image.png/building..jpg",
		caption: "",
		isDynamic: false,
	},
	{
		id: "default-slide-3",
		image: "/image.png/5976613440006589280.jpg",
		caption: "",
		isDynamic: false,
	},
];

	// Carousel State
	const [currentSlide, setCurrentSlide] = useState(0);
	const [carouselSlides, setCarouselSlides] = useState(DEFAULT_CAROUSEL_SLIDES);
	const [carouselLoading, setCarouselLoading] = useState(true);
	const [isCarouselPaused, setIsCarouselPaused] = useState(false);
	const [isCarouselHovered, setIsCarouselHovered] = useState(false);
	const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
	const touchStartX = useRef(null);

	const loadUpcomingEvents = useCallback(async () => {
		setEventsLoading(true);
		setEventsError(false);
		try {
			const response = await apiService.getUpcomingEvents();
			setUpcomingEvents(
				response?.success && Array.isArray(response.events) ? response.events : []
			);
		} catch (error) {
			console.error("Error loading upcoming events:", error);
			setEventsError(true);
		} finally {
			setEventsLoading(false);
		}
	}, []);

	const fetchCarousel = useCallback(async () => {
		try {
			setCarouselLoading(true);
			const posts = await apiService.getPosts({ type: 'Directive' });
			const directivesArray = Array.isArray(posts) ? posts : (posts?.posts || posts?.data || []);
			
			const slidesWithImages = directivesArray.filter((directive) => directive.image);
			if (slidesWithImages.length > 0) {
				const mappedSlides = slidesWithImages.map((d, i) => {
					let imageUrl = d.image;
					if (imageUrl) {
						if (!imageUrl.startsWith('http') && !imageUrl.startsWith('https')) {
							const normalizedPath = imageUrl.startsWith('/') ? imageUrl : `/${imageUrl}`;
							imageUrl = `${CAROUSEL_API_BASE}${normalizedPath}`;
						}
					}
					return {
						id: d._id || `slide-${i}`,
						dbId: d._id,
						image: imageUrl,
						caption: d.title?.trim() || '',
						isDynamic: true
					};
				});
				setCarouselSlides(mappedSlides);
			} else {
				setCarouselSlides(DEFAULT_CAROUSEL_SLIDES);
			}
		} catch (err) {
			console.error('Error fetching carousel directives:', err);
			setCarouselSlides(DEFAULT_CAROUSEL_SLIDES);
		} finally {
			setCarouselLoading(false);
		}
	}, []);

	// Fetch dynamic carousel slides from API
	useEffect(() => {
		window.__refreshCarousel = fetchCarousel;

		const fetchLeadership = async () => {
			try {
				const API_BASE = CAROUSEL_API_BASE;
				const res = await fetch(`${API_BASE}/api/leadership/all`);
				const data = await res.json();
				if (data.success && data.profiles) {
					setLeadershipProfiles(data.profiles);
				}
			} catch {
				// Network error
			} finally {
				setLeadershipLoading(false);
			}
		};

		fetchCarousel();
		fetchLeadership();
	}, [fetchCarousel]);


	useEffect(() => {
		const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
		const updateReducedMotion = () => setPrefersReducedMotion(mediaQuery.matches);
		updateReducedMotion();
		mediaQuery.addEventListener("change", updateReducedMotion);
		return () => mediaQuery.removeEventListener("change", updateReducedMotion);
	}, []);

	useEffect(() => {
		setCurrentSlide((current) => carouselSlides.length ? current % carouselSlides.length : 0);
	}, [carouselSlides.length]);

	useEffect(() => {
		if (carouselSlides.length < 2 || isCarouselPaused || isCarouselHovered || prefersReducedMotion) return;
		const timer = window.setTimeout(() => {
			setCurrentSlide((prev) => (prev + 1) % carouselSlides.length);
		}, 4500);
		return () => window.clearTimeout(timer);
	}, [carouselSlides.length, currentSlide, isCarouselPaused, isCarouselHovered, prefersReducedMotion]);

	const nextSlide = () => {
		setCurrentSlide((prev) => (prev + 1) % (carouselSlides.length || 1));
	};
	const prevSlide = () => {
		setCurrentSlide((prev) => (prev === 0 ? (carouselSlides.length || 1) - 1 : prev - 1));
	};
	const selectSlide = (index) => {
		setCurrentSlide(index);
	};

	const handleCarouselKeyDown = (event) => {
		if (event.key === "ArrowRight") {
			event.preventDefault();
			nextSlide();
		} else if (event.key === "ArrowLeft") {
			event.preventDefault();
			prevSlide();
		}
	};

	const handleTouchStart = (event) => {
		touchStartX.current = event.changedTouches[0].clientX;
	};

	const handleTouchEnd = (event) => {
		if (touchStartX.current === null) return;
		const touchDistance = event.changedTouches[0].clientX - touchStartX.current;
		touchStartX.current = null;
		if (Math.abs(touchDistance) < 50) return;
		if (touchDistance < 0) nextSlide();
		else prevSlide();
	};

	useEffect(() => {
		loadData();
	}, []);

	useEffect(() => {
		loadUpcomingEvents();
	}, [loadUpcomingEvents]);

	const loadData = async () => {
		try {
			setIsLoadingStats(true);
			// Fetch announcements
			const posts = await apiService.getPosts({ limit: 3, type: 'Announcement' });
			setAnnouncements(posts.map(post => ({
				id: post._id,
				title: post.title,
				date: post.date,
				urgent: post.important
			})));

			// Fetch directives
			try {
				const directivePosts = await apiService.getPosts({ limit: 4, type: 'Directive' });
				const directivesArray = Array.isArray(directivePosts) ? directivePosts : (directivePosts?.posts || directivePosts?.data || []);
				setDirectives(directivesArray);
			} catch (dirError) {
				console.error('Error loading directives:', dirError);
			}

			// Fetch dynamic stats
			try {
				const [userStats, clubStats, branchData] = await Promise.all([
					apiService.getUserPublicStats(),
					apiService.getClubPublicStats(),
					apiService.getBranches()
				]);

				setStats({
					activeStudents: userStats?.total == null ? null : userStats.total.toLocaleString(),
					clubs: clubStats?.total == null ? null : clubStats.total.toString(),
					serviceBranches: branchData?.count == null ? null : branchData.count.toString()
				});
				setStatsError(false);
			} catch (statError) {
				console.error('Error loading stats:', statError);
				setStatsError(true);
			}
		} catch (error) {
			console.error('Error loading general data:', error);
			setStatsError(true);
		} finally {
			setIsLoadingStats(false);
		}
	};

	const features = [
		{
			icon: Vote,
			title: "Democratic Elections",
			description: "View elections and participate when voting is open",
			link: "/elections",
			onLearnMore: () => setShowElectionModal(true),
			longDescription: "View election information and participate when voting is open. Sign in to access election features available to your account."
		},
		{
			icon: Users,
			title: "Student Clubs",
			description: "Browse student clubs and membership information",
			link: "/clubs",
			onLearnMore: () => setShowClubModal(true),
			longDescription: "Browse student clubs, review their information, and apply to join an organization."
		},
		{
			icon: MessageSquare,
			title: "Voice Your Concerns",
			description: "Submit complaints and track their resolution",
			link: "/complaints",
			onLearnMore: () => setShowConcernsModal(true),
			longDescription: "Submit a complaint about a university or campus issue and check the available updates on its status."
		},
		{
			icon: Building,
			title: "Branch Services",
			description: "Access specialized services from different branches",
			link: "/services",
			onLearnMore: () => setShowServicesModal(true),
			longDescription: "Find the service branches and support information listed in the directory."
		},
	];

	const statsArray = [
		{ number: stats.activeStudents, label: "Active Students" },
		{ number: stats.clubs, label: "Student Clubs" },
		{ number: stats.serviceBranches, label: "Service Branches" },
	];

	if (user && (user.role === 'admin' || user.role === 'system_admin' || user.isAdmin === true)) {
		return null;
	}

	return (
		<div className="min-h-screen bg-gray-50">
			{/* Hero Carousel Section — only for guests */}
			{!user && (
				<section 
					className="relative h-[62vh] min-h-[360px] max-h-[760px] w-full overflow-hidden bg-slate-950 sm:h-[68vh]"
					aria-label="Campus Highlights Carousel"
					aria-roledescription="carousel"
					onPointerEnter={() => setIsCarouselHovered(true)}
					onPointerLeave={() => setIsCarouselHovered(false)}
					onKeyDown={handleCarouselKeyDown}
					onTouchStart={handleTouchStart}
					onTouchEnd={handleTouchEnd}
				>
					{carouselLoading && (
						<div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-900 text-sm text-white/80" role="status">
							Loading campus images
						</div>
					)}

					{carouselSlides[currentSlide] && (
						<motion.div
							key={carouselSlides[currentSlide].id}
							initial={{ opacity: 0 }}
							animate={{ opacity: 1 }}
							transition={{ duration: prefersReducedMotion ? 0 : 0.35 }}
							className="absolute inset-0"
							role="group"
							aria-roledescription="slide"
							aria-label={`${currentSlide + 1} of ${carouselSlides.length}`}
						>
							<img
								src={carouselSlides[currentSlide].image}
								alt=""
								aria-hidden="true"
								className="absolute inset-0 h-full w-full scale-105 object-cover blur-md brightness-50 opacity-70"
								onError={(event) => {
									event.currentTarget.style.opacity = "0";
								}}
							/>
							<img
								src={carouselSlides[currentSlide].image}
								alt=""
								width="1920"
								height="1080"
								loading="eager"
								fetchPriority={currentSlide === 0 ? "high" : "auto"}
								decoding="async"
								onError={(event) => {
									event.currentTarget.onerror = null;
									event.currentTarget.src = "/images/main_campus_entrance.png";
								}}
								className="absolute inset-0 z-10 h-full w-full object-contain"
							/>
							<div
								className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-t from-slate-950/80 via-transparent to-slate-950/10"
								aria-hidden="true"
							/>
							{carouselSlides[currentSlide].caption && (
								<div className="absolute inset-x-0 bottom-20 z-20 px-14 text-center text-white sm:bottom-24">
									<p className="mx-auto max-w-5xl text-lg font-semibold leading-snug drop-shadow sm:text-2xl lg:text-3xl line-clamp-2">
										{carouselSlides[currentSlide].caption}
									</p>
								</div>
							)}
						</motion.div>
					)}

					<button
						type="button"
						onClick={prevSlide}
						className="absolute left-3 top-1/2 z-30 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-slate-950/70 text-white hover:bg-slate-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
						aria-label="Previous slide"
					>
						<ChevronLeft className="h-6 w-6" />
					</button>
					<button
						type="button"
						onClick={nextSlide}
						className="absolute right-3 top-1/2 z-30 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-slate-950/70 text-white hover:bg-slate-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
						aria-label="Next slide"
					>
						<ChevronRight className="h-6 w-6" />
					</button>

					<div className="absolute bottom-3 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2">
						{carouselSlides.map((_, index) => (
							<button
								key={index}
								onClick={() => selectSlide(index)}
								className="flex h-11 w-11 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
								aria-label={`Go to slide ${index + 1}`}
								aria-current={currentSlide === index ? "true" : undefined}
							>
								<span className={`h-3 w-3 rounded-full border border-white ${
									currentSlide === index ? "bg-white" : "bg-slate-900/50 hover:bg-white/70"
								}`} />
							</button>
						))}
						<button
							type="button"
							onClick={() => setIsCarouselPaused((paused) => !paused)}
							disabled={prefersReducedMotion || carouselSlides.length < 2}
							className="ml-1 flex h-11 w-11 items-center justify-center rounded-full bg-slate-950/70 text-white hover:bg-slate-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-not-allowed disabled:opacity-60"
							aria-label={prefersReducedMotion
								? "Automatic rotation disabled by reduced motion preference"
								: isCarouselPaused
									? "Start automatic slide rotation"
									: "Pause automatic slide rotation"}
						>
							{isCarouselPaused || prefersReducedMotion
								? <Play className="h-4 w-4" />
								: <Pause className="h-4 w-4" />}
						</button>
					</div>
				</section>
			)}

			{/* Hero Action Bar — Buttons below carousel, guests only */}
			{!user && (
				<div className="bg-blue-900 py-5 px-4">
					<div className="max-w-7xl 2xl:max-w-screen-2xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
						<div className="text-white text-center sm:text-left">
							<h3 className="font-bold text-lg text-white">TemariNet Student Union Portal</h3>
							<p className="mx-auto max-w-[16rem] text-sm text-blue-100 sm:mx-0">Browse student clubs, events, services and official updates.</p>
						</div>
						<div className="flex w-full max-w-[16rem] flex-col gap-3 sm:w-auto sm:max-w-none sm:flex-row">
							<Link
								to="/register"
								className="bg-white text-blue-800 px-6 py-3 rounded-lg font-semibold cursor-pointer whitespace-nowrap hover:bg-blue-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-blue-900">
								Create Student Account
							</Link>
							<button
								onClick={() => scrollToSection('leadership')}
								className="border border-white px-6 py-3 rounded-lg font-semibold text-white cursor-pointer whitespace-nowrap hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white">
								Learn More
							</button>
						</div>
					</div>
				</div>
			)}

			{/* Official Directives Section — only for guests before login */}
			{!user && (
				<section className="py-12 bg-white border-b border-gray-200">
					<div className="max-w-7xl 2xl:max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8">
						<div className="flex flex-col md:flex-row items-center justify-between mb-8">
							<div>
								<h2 className="text-3xl font-bold text-red-700 flex items-center gap-2">
									<span className="w-2 h-8 bg-red-700 rounded-full inline-block"></span>
									Official Directives
								</h2>
								<p className="text-gray-600 mt-1">Official notices and updates.</p>
							</div>
							{user && (user.role === 'admin' || user.role === 'system_admin' || user.isAdmin === true) && (
								<button className="mt-4 md:mt-0 bg-red-700 text-white px-6 py-2 rounded-lg font-medium hover:bg-red-800 transition-colors">
									+ Post Directive
								</button>
							)}
						</div>
						
						<div className="grid grid-cols-1 md:grid-cols-2 gap-6">
							{directives.length > 0 ? (
								directives.map((dir) => {
									let postImage = dir.image || '';
									if (postImage && !postImage.startsWith('http') && !postImage.startsWith('https')) {
										const normalizedPath = postImage.startsWith('/') ? postImage : `/${postImage}`;
										postImage = `${CAROUSEL_API_BASE}${normalizedPath}`;
									}
									
									return (
										<div key={dir._id} className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col h-full">
											<p className="mb-3 text-xs font-semibold uppercase tracking-wide text-red-700">Official Announcement</p>
											{postImage && (
												<div className="mb-4 overflow-hidden rounded-lg border border-slate-100 bg-slate-50">
													<img src={postImage} alt="" loading="lazy" className="max-h-60 w-full object-contain" />
												</div>
											)}
											<h3 className="text-xl font-bold text-gray-900 mb-2">{dir.title}</h3>
											<p className="text-gray-600 mb-6 flex-grow whitespace-pre-line">{dir.content}</p>
											<div className="flex items-center justify-between pt-4 border-t border-gray-50">
												<button onClick={() => navigate('/latest')} className="text-red-700 font-medium text-sm hover:underline flex items-center gap-1">Read More <ArrowRight className="w-4 h-4" /></button>
												<button onClick={() => user ? navigate('/latest') : navigate('/login')} className="text-gray-500 hover:text-blue-600 text-sm flex items-center gap-1">
													<MessageSquare className="w-4 h-4" /> Save / Acknowledge
												</button>
											</div>
											{dir.date && (
												<p className="mt-3 text-xs text-slate-500">
													Published {new Date(dir.date).toLocaleDateString(undefined, { dateStyle: "medium" })}
												</p>
											)}
										</div>
									);
								})
							) : (
								<div className="col-span-full rounded-xl border border-slate-200 bg-slate-50 p-8 text-center">
									<p className="text-sm text-slate-600">No current official directives have been published.</p>
									<Link to="/latest" className="mt-3 inline-flex text-sm font-semibold text-sky-700 hover:text-sky-800">
										View all announcements
									</Link>
								</div>
							)}
						</div>
					</div>
				</section>
			)}

			{/* Stats Section */}
			{isLoadingStats || (!statsError && statsArray.some((stat) => stat.number !== null)) ? (
			<section className="py-16 bg-white">
				<div className="max-w-7xl 2xl:max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8">
					<div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
						{statsArray.map((stat, index) => (
							<motion.div
								key={index}
								initial={{ opacity: 0, y: 20 }}
								animate={{ opacity: 1, y: 0 }}
								transition={{ delay: index * 0.1 }}
								className="text-center">
								<div className="text-3xl md:text-4xl font-bold text-blue-600 mb-2">
									{isLoadingStats ? "..." : stat.number}
								</div>
								<div className="text-gray-600">{stat.label}</div>
							</motion.div>
						))}
					</div>
				</div>
			</section>
			) : null}

			{/* Features Section */}
			<section id="services-section" className="py-20 bg-gray-50">
				<div className="max-w-7xl 2xl:max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8">
					<div className="text-center mb-16">
						<h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
							Our Services
						</h2>
						<p className="text-base text-gray-600 max-w-3xl mx-auto">
						Explore the main services available through the student union portal.
						</p>
					</div>

					<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
						{features.map((feature, index) => (
							<motion.div
								key={index}
								initial={{ opacity: 0, y: 20 }}
								animate={{ opacity: 1, y: 0 }}
								transition={{ delay: index * 0.1 }}
								className="bg-white rounded-2xl p-6 shadow-sm hover:shadow-lg transition-shadow group">
								<div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center mb-4 group-hover:bg-blue-600 transition-colors">
									<feature.icon className="w-6 h-6 text-blue-600 group-hover:text-white transition-colors" />
								</div>
								<h3 className="text-xl font-semibold text-gray-900 mb-3">
									{feature.title}
								</h3>
								<p className="text-gray-600 mb-4">{feature.description}</p>
								<button
									onClick={feature.onLearnMore}
									className="inline-flex items-center text-blue-600 hover:text-blue-700 font-medium">
									Learn More
									<ArrowRight className="w-4 h-4 ml-1" />
								</button>
							</motion.div>
						))}
					</div>
				</div>
			</section>

			{/* Upcoming Club Events Hub */}
			<section className="py-16 bg-blue-50">
				<div className="max-w-7xl 2xl:max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8">
					<div className="flex flex-col md:flex-row items-center justify-between mb-8">
						<div>
							<h2 className="text-3xl font-bold text-gray-900 mb-2">Upcoming Club Events</h2>
							<p className="text-gray-600">See upcoming events published by student clubs.</p>
						</div>
						<Link to="/events" className="mt-4 md:mt-0 inline-flex items-center justify-center rounded-lg border border-blue-600 px-4 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50">
							Explore all events
						</Link>
					</div>

					<div className="grid grid-cols-1 md:grid-cols-3 gap-6">
						{eventsLoading ? (
							<p className="col-span-full text-sm text-slate-600">Loading upcoming events…</p>
						) : eventsError ? (
							<div className="col-span-full rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
								<p>Upcoming events could not be loaded.</p>
								<button type="button" onClick={loadUpcomingEvents} className="mt-2 font-semibold underline">
									Try again
								</button>
							</div>
						) : upcomingEvents.length > 0 ? (
							upcomingEvents.slice(0, 3).map((event) => (
								<article key={event._id || event.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
									<p className="text-xs font-semibold uppercase tracking-wide text-blue-700">{event.club?.name || "Campus event"}</p>
									<h3 className="mt-2 text-lg font-bold text-slate-900">{event.title}</h3>
									{(event.date || event.location) && (
										<p className="mt-2 text-sm text-slate-600">
											{event.date ? new Date(event.date).toLocaleDateString(undefined, { dateStyle: "medium" }) : ""}
											{event.date && event.location ? " · " : ""}
											{event.location || ""}
										</p>
									)}
									{event.description && <p className="mt-3 text-sm text-slate-600 line-clamp-3">{event.description}</p>}
								</article>
							))
						) : (
							<p className="col-span-full rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
								No upcoming events have been published yet. Check back soon or browse the events page.
							</p>
						)}
					</div>
				</div>
			</section>

			{/* Leadership Hub Section */}
			<section id="leadership" className="py-20 bg-white scroll-mt-24">
				<div className="max-w-7xl 2xl:max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8">
					<div className="text-center mb-14">
						<h2 className="text-3xl md:text-4xl font-black text-gray-900 mb-4 tracking-tight">
							Leadership &amp; Administration
						</h2>
						<p className="text-lg text-gray-600 max-w-2xl mx-auto">
							View the university's leadership and student service directories.
						</p>
					</div>

					<div className={`grid grid-cols-1 sm:grid-cols-2 ${user ? "lg:grid-cols-3" : "lg:grid-cols-4"} gap-6`}>
						{/* University Executives */}
						{!user && (
							<Link
								to="/executives"
								className="group flex flex-col items-start gap-4 rounded-xl border border-slate-200 bg-white p-6 transition-colors hover:border-sky-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
							>
								<div className="flex h-12 w-12 items-center justify-center rounded-xl bg-sky-100 text-sky-800"><Building className="h-6 w-6" aria-hidden="true" /></div>
								<div>
									<h3 className="mb-1 text-lg font-bold text-slate-900">University Executives</h3>
									<p className="text-sm text-slate-600">View university executives and their published profiles.</p>
								</div>
								<span className="mt-auto flex items-center gap-1 text-sm font-semibold text-sky-700 group-hover:gap-2">
									View Directory <ArrowRight className="w-4 h-4" />
								</span>
							</Link>
						)}

						{/* Student Union */}
						<Link
							to="/student-union"
							className="group flex flex-col items-start gap-4 rounded-xl border border-slate-200 bg-white p-6 transition-colors hover:border-blue-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
						>
							<div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100 text-blue-700"><Vote className="h-6 w-6" aria-hidden="true" /></div>
							<div>
								<h3 className="mb-1 text-lg font-bold text-slate-900">Student Union</h3>
								<p className="text-sm text-slate-600">Browse student union representatives and leadership information.</p>
							</div>
							<span className="mt-auto flex items-center gap-1 text-sm font-semibold text-blue-700 group-hover:gap-2">
								View Directory <ArrowRight className="w-4 h-4" />
							</span>
						</Link>

						{/* Student Services */}
						<Link
							to="/student-services"
							className="group flex flex-col items-start gap-4 rounded-xl border border-slate-200 bg-white p-6 transition-colors hover:border-rose-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
						>
							<div className="flex h-12 w-12 items-center justify-center rounded-xl bg-rose-100 text-rose-700"><MessageSquare className="h-6 w-6" aria-hidden="true" /></div>
							<div>
								<h3 className="mb-1 text-lg font-bold text-slate-900">Student Services</h3>
								<p className="text-sm text-slate-600">Find student support contacts listed by the university.</p>
							</div>
							<span className="mt-auto flex items-center gap-1 text-sm font-semibold text-rose-700 group-hover:gap-2">
								View Directory <ArrowRight className="w-4 h-4" />
							</span>
						</Link>

						{/* Dormitory Management */}
						<Link
							to="/dormitory-management"
							className="group flex flex-col items-start gap-4 rounded-xl border border-slate-200 bg-white p-6 transition-colors hover:border-emerald-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
						>
							<div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700"><Building className="h-6 w-6" aria-hidden="true" /></div>
							<div>
								<h3 className="mb-1 text-lg font-bold text-slate-900">Dormitory Management</h3>
								<p className="text-sm text-slate-600">Browse accommodation support contacts.</p>
							</div>
							<span className="mt-auto flex items-center gap-1 text-sm font-semibold text-emerald-700 group-hover:gap-2">
								View Directory <ArrowRight className="w-4 h-4" />
							</span>
						</Link>
					</div>
				</div>
			</section>

			{/* The four gateway cards above route to dedicated directory pages — no profile listing here */}
			{/* Announcements Section */}
			<section className="py-20 bg-white">
				<div className="max-w-7xl 2xl:max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8">
					<div className="text-center mb-16">
						<h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
							Latest Announcements
						</h2>
						<p className="text-base text-gray-600 max-w-3xl mx-auto">
						Read recent news and announcements published on the portal.
						</p>
					</div>

					<div className="grid grid-cols-1 md:grid-cols-3 gap-6">

						{announcements.length > 0 ? (
							announcements.map((announcement, index) => (
								<motion.div
									key={announcement.id}
									initial={{ opacity: 0, y: 20 }}
									animate={{ opacity: 1, y: 0 }}
									transition={{ delay: index * 0.1 }}
									className={`bg-gray-50 rounded-xl p-6 hover:shadow-md transition-shadow ${announcement.urgent ? "border-l-4 border-red-500" : ""}`}>
									{announcement.urgent && (
										<span className="inline-block bg-red-100 text-red-800 text-xs px-2 py-1 rounded-full mb-3">Urgent</span>
									)}
									<h3 className="text-lg font-semibold text-gray-900 mb-2">{announcement.title}</h3>
									<p className="text-sm text-gray-500">{new Date(announcement.date).toLocaleDateString()}</p>
								</motion.div>
							))
						) : (
							<div className="col-span-3 text-center py-12">
								<p className="text-gray-500">No announcements available at the moment</p>
							</div>
						)}
					</div>
				</div>
			</section>


			<section className="py-16 bg-blue-900 text-white">
				<div className="max-w-7xl 2xl:max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
					<h2 className="text-3xl md:text-4xl font-bold mb-4">
						Access your student account
					</h2>
					<p className="text-base text-blue-100 mb-8 max-w-3xl mx-auto">
						Sign in to access student services and account features.
					</p>
					{!user && (
						<Link
							to="/login"
							className="bg-white text-blue-700 px-8 py-4 rounded-xl font-semibold hover:bg-blue-50 transition-colors inline-flex items-center">
							Get Started Today
							<ArrowRight className="w-5 h-5 ml-2" />
						</Link>
					)}
				</div>
			</section>

			{/* Modals */}
			{showElectionModal && (
				<div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4" onClick={() => setShowElectionModal(false)}>
					<motion.div
						initial={{ opacity: 0, scale: 0.9 }}
						animate={{ opacity: 1, scale: 1 }}
						className="bg-white rounded-xl p-8 max-w-2xl w-full"
						onClick={(e) => e.stopPropagation()}>
						<h3 className="text-2xl font-bold text-gray-900 mb-4">Democratic Elections</h3>
						<p className="text-gray-700 mb-6">{features[0].longDescription}</p>
						<div className="flex gap-4">
							<Link to="/elections" className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors">Go to Elections</Link>
							<button onClick={() => setShowElectionModal(false)} className="bg-gray-200 text-gray-800 px-6 py-2 rounded-lg hover:bg-gray-300 transition-colors">Close</button>
						</div>
					</motion.div>
				</div>
			)}

			{showClubModal && (
				<div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4" onClick={() => setShowClubModal(false)}>
					<motion.div
						initial={{ opacity: 0, scale: 0.9 }}
						animate={{ opacity: 1, scale: 1 }}
						className="bg-white rounded-xl p-8 max-w-2xl w-full"
						onClick={(e) => e.stopPropagation()}>
						<h3 className="text-2xl font-bold text-gray-900 mb-4">Student Clubs</h3>
						<p className="text-gray-700 mb-6">{features[1].longDescription}</p>
						<div className="flex gap-4">
							<Link to="/clubs" className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors">Explore Clubs</Link>
							<button onClick={() => setShowClubModal(false)} className="bg-gray-200 text-gray-800 px-6 py-2 rounded-lg hover:bg-gray-300 transition-colors">Close</button>
						</div>
					</motion.div>
				</div>
			)}

			{showConcernsModal && (
				<div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4" onClick={() => setShowConcernsModal(false)}>
					<motion.div
						initial={{ opacity: 0, scale: 0.9 }}
						animate={{ opacity: 1, scale: 1 }}
						className="bg-white rounded-xl p-8 max-w-2xl w-full"
						onClick={(e) => e.stopPropagation()}>
						<h3 className="text-2xl font-bold text-gray-900 mb-4">Voice Your Concerns</h3>
						<p className="text-gray-700 mb-6">{features[2].longDescription}</p>
						<div className="flex gap-4">
							<Link to="/complaints" className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors">Submit Complaint</Link>
							<button onClick={() => setShowConcernsModal(false)} className="bg-gray-200 text-gray-800 px-6 py-2 rounded-lg hover:bg-gray-300 transition-colors">Close</button>
						</div>
					</motion.div>
				</div>
			)}

			{showServicesModal && (
				<div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4" onClick={() => setShowServicesModal(false)}>
					<motion.div
						initial={{ opacity: 0, scale: 0.9 }}
						animate={{ opacity: 1, scale: 1 }}
						className="bg-white rounded-xl p-8 max-w-2xl w-full"
						onClick={(e) => e.stopPropagation()}>
						<h3 className="text-2xl font-bold text-gray-900 mb-4">Branch Services</h3>
						<p className="text-gray-700 mb-6">{features[3].longDescription}</p>
						<div className="flex gap-4">
							<Link to="/services" className="bg-white text-blue-600 px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors">View Services</Link>
							<button onClick={() => setShowServicesModal(false)} className="bg-gray-200 text-gray-800 px-6 py-2 rounded-lg hover:bg-gray-300 transition-colors">Close</button>
						</div>
					</motion.div>
				</div>
			)}


			{/* Presidential Profile Modal — for static fallback cards */}
			{selectedProfile && (
				<div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setSelectedProfile(null)}>
					<motion.div
						initial={{ opacity: 0, scale: 0.85, y: 30 }}
						animate={{ opacity: 1, scale: 1, y: 0 }}
						transition={{ duration: 0.3, ease: "easeOut" }}
						className="bg-white rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden"
						onClick={(e) => e.stopPropagation()}
					>
						<div className="relative h-72 overflow-hidden bg-gradient-to-br from-blue-800 to-blue-600">
							<img src={selectedProfile.image} alt={selectedProfile.name} className="w-full h-full object-cover object-top scale-110" onError={(e) => { e.target.src = selectedProfile.fallback; }} />
							<div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
							<div className="absolute bottom-5 left-6 right-16 text-white">
								<h2 className="text-2xl font-bold drop-shadow-lg leading-tight">{selectedProfile.name}</h2>
								<p className="text-blue-300 font-semibold text-sm mt-1">{selectedProfile.title}</p>
							</div>
							<button onClick={() => setSelectedProfile(null)} className="absolute top-4 right-4 w-9 h-9 bg-white/20 hover:bg-white/50 text-white rounded-full flex items-center justify-center text-2xl font-bold transition-colors backdrop-blur-sm" aria-label="Close">&times;</button>
						</div>
						<div className="p-6 space-y-3 max-h-60 overflow-y-auto">
							{selectedProfile.bio.map((item, i) => (
								<div key={i} className="bg-blue-50 border border-blue-100 rounded-xl p-4">
									<p className="text-xs font-bold text-blue-700 uppercase tracking-wider mb-1">{item.label}</p>
									<p className="text-gray-700 text-sm leading-relaxed">{item.text}</p>
								</div>
							))}
						</div>
						<div className="px-6 pb-6 pt-2">
							<button onClick={() => setSelectedProfile(null)} className="w-full bg-gradient-to-r from-blue-600 to-blue-700 text-white py-3 rounded-xl font-bold hover:from-blue-700 hover:to-blue-800 transition-all duration-200 shadow-md">Close</button>
						</div>
					</motion.div>
				</div>
			)}

		</div>
	);
};
