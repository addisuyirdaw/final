/** @format */
import React, { useState, useRef, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { Menu, X, User, LogOut, Bell, ChevronDown, Landmark, Settings } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { useNotifications } from "../../contexts/NotificationContext";
import { useFeatureVisibility } from "../../contexts/FeatureVisibilityContext";
import { NotificationBadge } from "./NotificationBadge";
import { NotificationDropdown } from "./NotificationDropdown";
import { TemariNetMark } from "../Common/TemariNetLogo";
import { apiService, API_ORIGIN as API_BASE } from "../../services/api";
import "../../app.css";

export function Header() {
	const [isMenuOpen, setIsMenuOpen] = useState(false);
	const [isNotifOpen, setIsNotifOpen] = useState(false);
	const { user, logout } = useAuth();
	const { notifications, markAsSeen } = useNotifications();
	const { electionVisible, leadershipVisible, clubsVisible, servicesVisible, complaintsVisible } = useFeatureVisibility();
	const navigate = useNavigate();
	const location = useLocation(); // ✅ Get current route
	const notifRef = useRef(null);
	const [selectedClub, setSelectedClub] = useState(null);
	const [departments, setDepartments] = useState([]);

	const fetchDepts = React.useCallback(async () => {
		try {
			const data = await apiService.getDepartments();
			if (data.success) {
				setDepartments(data.departments);
			}
		} catch (err) {
			console.error("Error fetching departments in header:", err);
		}
	}, []);

	useEffect(() => {
		fetchDepts();
		// Re-fetch whenever admin creates / deletes a department
		window.addEventListener("departments-updated", fetchDepts);
		return () => window.removeEventListener("departments-updated", fetchDepts);
	}, [fetchDepts]);

	const clubsData = [
		{ id: "begoadragot", name: "Begoadragot", desc: "The heart of campus volunteerism. Dedicated to blood drives, supporting low-income students, and local community service.", activities: "Charity Auctions and Humanitarian Campaigns." },
		{ id: "booking", name: "Booking Club", desc: "An academic resource network. Facilitates the exchange of rare textbooks, research journals, and peer-to-peer tutoring.", activities: "Book Swaps and Study Groups." },
		{ id: "career-dev", name: "Career Development", desc: "The bridge to the future. Specializes in professional branding and workplace readiness.", activities: "CV Building, Mock Interviews, and Job Fairs." },
		{ id: "civil-eng", name: "Civil Engineering", desc: "Professional building and design. Focuses on structural integrity and modern urban planning.", activities: "Site Visits, CAD Design Competitions, and Bridge Building." },
		{ id: "food-eng", name: "Food Engineering", desc: "Science for the future. Researches food safety, processing technology, and nutritional security.", activities: "Lab Experiments and Food Safety Seminars." },
		{ id: "hohe-tesfa", name: "Hohe Tesfa", desc: "Focused on \"Alpha Hope.\" Provides peer-to-peer mentorship for freshmen and mental health awareness.", activities: "Guidance Workshops and \"Hope\" Seminars." },
		{ id: "idea-hub", name: "Idea Hub", desc: "An innovation incubator. Helps students turn creative thoughts into viable business models.", activities: "Pitch Competitions and Entrepreneurship Bootcamps." },
		{ id: "law-club", name: "Law Club", desc: "The center for advocacy. Promotes legal literacy and student rights.", activities: "Mock Trials, Legal Debates, and Charter Education." },
		{ id: "mech-club", name: "Mechanical Club", desc: "Technical and industrial innovation. Specializes in automotive design, robotics, and machine maintenance.", activities: "Robot Wars and Workshop Training." },
		{ id: "tecktonic", name: "Tecktonic", desc: "The hub for digital transformation. Focuses on software engineering, AI research, and competitive coding.", activities: "Hackathons, Tech-Talks, and Hardware Prototyping." },
		{ id: "truth-culture", name: "Truth Culture", desc: "Preserving integrity and heritage. Focuses on ethical leadership and celebrating Ethiopia's diverse cultural history.", activities: "Cultural Festivals and Ethics Forums." }
	];

	const totalNotifications = Object.values(notifications).reduce((a, b) => a + b, 0);

	useEffect(() => {
		function handleClickOutside(event) {
			if (notifRef.current && !notifRef.current.contains(event.target)) {
				setIsNotifOpen(false);
			}
		}
		document.addEventListener("mousedown", handleClickOutside);
		return () => document.removeEventListener("mousedown", handleClickOutside);
	}, []);

	const handleLogout = () => {
		logout();
		navigate("/");
	};

	const navigation = !user
		? [
			{ name: "Home", href: "/" },
			{ name: "Clubs", href: "/clubs" },
			{ name: "Events", href: "/events" },
			{ name: "Services", href: "/services" },
			{ name: "About Us", href: "/about" },
		]
		: [];

	const leadershipPages = [
		{ name: "University Executives", href: "/executives" },
		{ name: "Student Union", href: "/student-union" },
		{ name: "Student Services", href: "/student-services" },
		{ name: "Dormitory Management", href: "/dormitory-management" },
	];

	// Filter out any departments fetched from the database that are duplicates of the core leadership pages
	const coreNames = leadershipPages.map(p => p.name.toLowerCase().trim());
	const blacklist = [
		"club",
		"ልዩ",
		"vice president",
		"vice president, administration and develo",
		"audit and finace student union",
		"executive committee",
		"clubs & associations committee",
		"housing & accommodation services",
		"office of the dean",
		"psychology & guidance department",
		"president's office"
	];
	const customDepartments = departments.filter(dept => {
		if (!dept.name) return false;
		const nameLower = dept.name.toLowerCase().trim();
		if (coreNames.includes(nameLower)) return false;

		const matchesBlacklist = blacklist.some(item =>
			nameLower === item ||
			nameLower.startsWith(item) ||
			nameLower.includes("vice president") ||
			nameLower.includes("audit and finace")
		);
		return !matchesBlacklist;
	});

	// Restrict financial management to authorized roles (admin, system_admin, clubs_coordinator, president)
	const canAccessFinance =
		user &&
		(user.isAdmin === true ||
			["admin", "system_admin", "clubs_coordinator", "president"].includes(user.role));

	const protectedNavigation = [
		...(user
			? [
				{ name: "Dashboard", href: "/dashboard" },
				...(clubsVisible ? [{ name: "Clubs", href: "/clubs" }] : []),
				{ name: "Events", href: "/events" },
				{ name: "Cross-Campus", href: "/cross-campus" },
				{ name: "Attendance", href: "/attendance" },
				{ name: "Transcript", href: "/transcript" },
				...(canAccessFinance
					? [
						{ name: "Budget", href: "/budget" },
						{ name: "Grants", href: "/grants" },
					]
					: []),
				...(electionVisible ? [{ name: "Elections", href: "/elections" }] : []),
				...(servicesVisible ? [{ name: "Services", href: "/services" }] : []),
				{ name: "Latest", href: "/latest" },
				...((!user || (user.username !== 'dbu10101040' && user.role !== 'clubs_coordinator'))
					? [
						{
							name: "Submit Proposal",
							href: "/submit-proposal",
						},
					]
					: []),
				{ name: "My Profile", href: "/profile" },
			]
			: []),
	];

	return (
		<header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200 shadow-xs">
			{/* Slim Institutional Top Bar */}
			<div className="bg-[#0B2240] text-white border-b border-[#16365F]">
				<div className="max-w-7xl 2xl:max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-1.5">
					<div className="flex items-center justify-between text-xs">
						<div className="flex items-center gap-2 text-slate-200 font-medium">
							<span className="w-2 h-2 rounded-full bg-[#C8922B]"></span>
							<span>Debre Berhan University &middot; Official Student Union Portal</span>
						</div>
						<div className="hidden sm:flex items-center gap-5 text-slate-300">
							<Link to="/latest" className="hover:text-white transition-colors">
								Latest Updates
							</Link>
							<Link to="/about" className="hover:text-white transition-colors">
								About Union
							</Link>
							<a
								href="https://www.dbu.edu.et/"
								target="_blank"
								rel="noreferrer"
								className="hover:text-[#E3B34C] transition-colors font-medium"
							>
								dbu.edu.et
							</a>
						</div>
					</div>
				</div>
			</div>

			{/* Unified Primary Navigation Bar */}
			<div className="max-w-7xl 2xl:max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8">
				<div className="flex justify-between items-center h-16 sm:h-[72px] gap-4">
					{/* Compact Brand Lockup */}
					<Link to="/" className="flex items-center gap-3 shrink-0 group">
						<div className="h-11 px-2.5 rounded-xl border border-slate-200 bg-white flex items-center gap-2 shadow-2xs">
							<TemariNetMark className="w-7 h-7 shrink-0" size={28} animated={true} />
							<div className="h-5 w-px bg-slate-200"></div>
							<img
								src="/images/dblogo.png"
								alt="Debre Berhan University Crest"
								className="w-7 h-7 object-contain rounded-full shrink-0"
							/>
						</div>
						<div>
							<div className="flex items-center text-xl sm:text-2xl font-extrabold tracking-tight leading-none">
								<span className="text-[#0B2240]">Temari</span>
								<span className="text-[#C8922B]">Net</span>
							</div>
							<p className="hidden sm:block text-[11px] text-slate-500 mt-0.5 font-medium tracking-wide">
								Student Union &amp; Service Network
							</p>
						</div>
					</Link>

					{/* Desktop Navigation */}
					<nav className={`${user ? "hidden xl:flex" : "hidden lg:flex"} items-center gap-x-5 text-sm font-semibold whitespace-nowrap`}>
						{navigation.map((item) => (
							<React.Fragment key={item.name}>
								{item.href.includes("#") ? (
									<a
										href={item.href}
										className="text-slate-700 hover:text-[#0B2240] transition-colors py-1"
									>
										{item.name}
									</a>
								) : (
									<Link
										to={item.href}
										className={`transition-colors py-1 border-b-2 ${location.pathname === item.href
											? "text-[#0B2240] border-[#C8922B]"
											: "text-slate-600 border-transparent hover:text-[#0B2240]"
											}`}
									>
										{item.name}
									</Link>
								)}
							</React.Fragment>
						))}

						{/* Union & Leadership Dropdown */}
						{leadershipVisible && (
							<div className="relative group">
								<button className="text-slate-600 hover:text-[#0B2240] font-semibold transition-colors flex items-center gap-1 py-1">
									<span>Union &amp; Leadership</span>
									<ChevronDown className="w-4 h-4 text-slate-400 group-hover:text-[#0B2240]" />
								</button>
								<div className="absolute top-full left-0 mt-1.5 w-60 bg-white border border-slate-200 rounded-xl shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50">
									<div className="py-2 max-h-80 overflow-y-auto">
										{leadershipPages.map(page => (
											<Link
												key={page.href}
												to={page.href}
												className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 hover:text-[#0B2240] font-medium transition-colors"
											>
												{page.name}
											</Link>
										))}
										{customDepartments.map(dept => (
											<Link
												key={dept._id}
												to={`/leadership/${dept._id}`}
												className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 hover:text-[#0B2240] font-medium transition-colors"
											>
												{dept.name}
											</Link>
										))}
									</div>
								</div>
							</div>
						)}

						{user &&
							protectedNavigation.map((item) => (
								<Link
									key={item.name}
									to={item.href}
									className={`text-xs 2xl:text-sm font-medium transition-colors ${location.pathname === item.href
										? "text-[#0B2240] font-semibold"
										: "text-slate-600 hover:text-[#0B2240]"
										}`}
								>
									{item.name}
								</Link>
							))}
					</nav>

					{/* User / Guest Action Controls */}
					<div className="flex items-center space-x-2 sm:space-x-3 shrink-0">
						{user ? (
							<div className="flex items-center space-x-2 sm:space-x-3 shrink-0">
								<div className="flex items-center space-x-1.5 text-slate-700">
									<User className="w-4 h-4 text-slate-600" />
									<span className="hidden xl:inline text-xs sm:text-sm font-semibold">{user.name}</span>
									{user.isAdmin && (
										<span className="bg-slate-100 text-[#0B2240] text-[10px] sm:text-xs px-2 py-0.5 rounded-full font-bold border border-slate-200">
											Admin
										</span>
									)}
								</div>
								{user &&
									(user.role === 'admin' || user.role === 'system_admin' || user.isAdmin === true || user.role === 'clubs_coordinator') &&
									user.username !== 'dbu10101020' &&
									user.role !== 'president' && (
										<Link
											to="/admin"
											className="bg-[#0B2240] text-white px-3 py-1.5 rounded-lg text-xs hover:bg-[#13345D] transition-colors whitespace-nowrap font-semibold"
										>
											Admin Panel
										</Link>
									)}
								{user &&
									(['dbu10101020', 'dbu10101030'].includes((user.studentId || user.username || '').toLowerCase().trim()) ||
										user.role === 'electoral_admin' ||
										user.role === 'asmerach_committee') &&
									!(user.role === 'club_admin' ||
										user.role === 'clubs_coordinator' ||
										user.role === 'club_coordinator' ||
										user.role === 'club_leader' ||
										user.role === 'CLUB_ADMIN' ||
										user.role === 'clubAdmin' ||
										user.role === 'CLUB_REP' ||
										user.role === 'club_rep' ||
										Boolean(user.clubId) ||
										Boolean(user.club) ||
										user.username === 'dbu10101040' ||
										((user.studentId || user.username || '').toLowerCase().trim() !== 'dbu10101020' &&
											user.role === 'president' && user.isAdmin !== true)) && (
										<Link
											to="/president"
											className="bg-[#13345D] text-white px-3 py-1.5 rounded-lg text-xs hover:bg-[#0B2240] transition-colors font-semibold shadow-xs whitespace-nowrap inline-flex items-center gap-1"
										>
											<Landmark className="w-3.5 h-3.5" />
											<span>President Page</span>
										</Link>
									)}

								{/* Notification Bell */}
								<div className="relative" ref={notifRef}>
									<button
										onClick={() => setIsNotifOpen(!isNotifOpen)}
										className="p-2 text-slate-700 hover:text-[#0B2240] rounded-full hover:bg-slate-100 transition-colors relative"
									>
										<Bell className="w-5 h-5" />
										{totalNotifications > 0 && <NotificationBadge count={totalNotifications} />}
									</button>
									<NotificationDropdown
										isOpen={isNotifOpen}
										onClose={() => setIsNotifOpen(false)}
									/>
								</div>

								<button
									onClick={handleLogout}
									className="flex items-center space-x-1.5 text-slate-600 hover:text-red-600 text-xs font-semibold"
								>
									<LogOut className="w-4 h-4" />
									<span className="hidden sm:inline">Logout</span>
								</button>
							</div>
						) : (
							location.pathname !== "/login" && (
								<div className="flex items-center gap-2.5">
									<Link
										to="/register"
										className="hidden sm:inline-flex text-sm font-semibold text-[#0B2240] hover:text-[#C8922B] px-3 py-2 transition-colors"
									>
										Register
									</Link>
									<Link
										to="/login"
										className="bg-[#0B2240] text-white px-5 py-2 rounded-lg text-sm font-semibold hover:bg-[#13345D] border-b-2 border-[#C8922B] transition-colors"
									>
										Sign In
									</Link>
								</div>
							)
						)}

						{/* Mobile menu button */}
						<button
							aria-label="Toggle menu"
							onClick={() => setIsMenuOpen(!isMenuOpen)}
							className={`${user ? "xl:hidden" : "lg:hidden"} p-2 rounded-md text-slate-700 hover:text-[#0B2240] focus:outline-none`}
						>
							{isMenuOpen ? (
								<X className="w-6 h-6" />
							) : (
								<Menu className="w-6 h-6" />
							)}
						</button>
					</div>
				</div>
			</div>

			{/* Mobile Navigation */}
			{isMenuOpen && (
				<div className={`${user ? "xl:hidden" : "lg:hidden"} bg-white border-t border-slate-200 overflow-y-auto max-h-[80vh]`}>
					<div className="px-4 py-2 space-y-1">
						{navigation.map((item) => (
							<React.Fragment key={item.name}>
								{item.href.includes("#") ? (
									<a
										href={item.href}
										className="block px-3 py-2 text-gray-700 hover:text-blue-600 hover:bg-gray-50 rounded-md"
										onClick={() => setIsMenuOpen(false)}
									>
										{item.name}
									</a>
								) : (
									<Link
										to={item.href}
										className="block px-3 py-2 text-gray-700 hover:text-blue-600 hover:bg-gray-50 rounded-md"
										onClick={() => setIsMenuOpen(false)}
									>
										{item.name}
									</Link>
								)}
								{item.name === "Leadership" && (
									<div className="pt-2 pb-1 border-t border-gray-100 mt-2">
										<p className="px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Clubs</p>
										{clubsData.map(club => (
											<button key={club.id} onClick={() => { setIsMenuOpen(false); setSelectedClub(club); }} className="w-full text-left block px-3 py-2 text-sm text-gray-700 hover:text-blue-600 hover:bg-gray-50 rounded-md">
												{club.name}
											</button>
										))}
									</div>
								)}
							</React.Fragment>
						))}

						{/* ── Mobile: Union & Leadership — Hybrid Dynamic ── */}
						{leadershipVisible && (
							<div className="pt-2 pb-1 border-t border-gray-100 mt-2">
								<p className="px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Union & Leadership Directory</p>
								{leadershipPages.map(page => (
									<Link
										key={page.href}
										to={page.href}
										onClick={() => setIsMenuOpen(false)}
										className="block px-3 py-2 text-sm text-gray-700 hover:text-blue-600 hover:bg-blue-50 rounded-md font-medium"
									>
										{page.name}
									</Link>
								))}
								{customDepartments.map(dept => (
									<Link
										key={dept._id}
										to={`/leadership/${dept._id}`}
										onClick={() => setIsMenuOpen(false)}
										className="block px-3 py-2 text-sm text-gray-700 hover:text-blue-600 hover:bg-blue-50 rounded-md font-medium"
									>
										{dept.name}
									</Link>
								))}
							</div>
						)}

						{user &&
							protectedNavigation.map((item) => (
								<Link
									key={item.name}
									to={item.href}
									className="block px-3 py-2 text-gray-700 hover:text-blue-600 hover:bg-gray-50 rounded-md relative"
									onClick={() => setIsMenuOpen(false)}
								>
									{item.name}
								</Link>
							))}
						{user &&
							(['dbu10101020', 'dbu10101030'].includes((user.studentId || user.username || '').toLowerCase().trim()) ||
								user.role === 'electoral_admin' ||
								user.role === 'asmerach_committee') &&
							!(user.role === 'club_admin' ||
								user.role === 'clubs_coordinator' ||
								user.role === 'club_coordinator' ||
								user.role === 'club_leader' ||
								user.role === 'CLUB_ADMIN' ||
								user.role === 'clubAdmin' ||
								user.role === 'CLUB_REP' ||
								user.role === 'club_rep' ||
								Boolean(user.clubId) ||
								Boolean(user.club) ||
								user.username === 'dbu10101040' ||
								((user.studentId || user.username || '').toLowerCase().trim() !== 'dbu10101020' &&
									user.role === 'president' && user.isAdmin !== true)) && (
								<Link
									to="/president"
									className="block px-3 py-2 text-[#0B2240] bg-slate-100 font-bold hover:bg-slate-200 rounded-md mt-2 flex items-center gap-1.5"
									onClick={() => setIsMenuOpen(false)}
								>
									<Landmark className="w-4 h-4" /> President Page
								</Link>
							)}
						{user &&
							(user.role === 'admin' || user.role === 'system_admin' || user.isAdmin === true || user.role === 'clubs_coordinator') &&
							user.username !== 'dbu10101020' &&
							user.role !== 'president' && (
								<Link
									to="/admin"
									className="block px-3 py-2 text-[#0B2240] bg-slate-100 font-bold hover:bg-slate-200 rounded-md mt-2 flex items-center gap-1.5"
									onClick={() => setIsMenuOpen(false)}
								>
									<Settings className="w-4 h-4" /> Admin Panel
								</Link>
							)}
						<a
							href="https://www.dbu.edu.et/"
							target="_blank"
							rel="noreferrer"
							className="block px-3 py-2 text-blue-700 font-medium hover:bg-gray-50 rounded-md"
							onClick={() => setIsMenuOpen(false)}
						>
							Main University
						</a>
					</div>
				</div>
			)}

			{/* Club Detail Modal */}
			{selectedClub && (
				<div className="fixed inset-0 bg-black bg-opacity-50 z-[100] flex items-center justify-center p-4">
					<div className="bg-white rounded-2xl w-full max-w-md p-6 relative">
						<button onClick={() => setSelectedClub(null)} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600">
							<X className="w-6 h-6" />
						</button>
						<h2 className="text-2xl font-bold text-gray-900 mb-2">{selectedClub.name}</h2>
						<p className="text-gray-700 mb-3">{selectedClub.desc}</p>
						<div className="bg-blue-50 p-3 rounded-lg mb-6">
							<p className="text-sm text-blue-800"><span className="font-bold">Activities:</span> {selectedClub.activities}</p>
						</div>
						<div className="flex gap-4">
							<button onClick={() => { setSelectedClub(null); navigate("/clubs"); }} className="bg-blue-600 text-white px-6 py-2 rounded-lg font-medium hover:bg-blue-700 transition-colors flex-1">
								Explore Club Hub
							</button>
							<button onClick={() => setSelectedClub(null)} className="bg-gray-100 text-gray-700 px-6 py-2 rounded-lg font-medium hover:bg-gray-200 transition-colors">
								Close
							</button>
						</div>
					</div>
				</div>
			)}
		</header>
	);
}
