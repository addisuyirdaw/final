/** @format */

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
	Users,
	Vote,
	MessageSquare,
	Award,
	Activity,
	Calendar,
	Bell,
	Clock,
	RefreshCw,
	TrendingUp,
	Sparkles,
	AlertCircle,
	FileText,
	CheckCircle,
	PenTool,
	Trash2,
	Archive,
	Image as ImageIcon,
	X,
	Upload,
	Pencil,
	ChevronDown,
	ChevronUp,
	ChevronRight,
	QrCode,
	HeartHandshake,
	MapPin,
	Send,
	ExternalLink
} from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { motion, AnimatePresence } from "framer-motion";
import { apiService, API_ORIGIN } from "../../services/api";
import { useFeatureVisibility } from "../../contexts/FeatureVisibilityContext";
import { StudentDashboard } from "./StudentDashboard";
import { canManageCarousel } from "../Auth/AdminRoute";
import toast from "react-hot-toast";
import "../../app.css";

// Animated Counter Component
const AnimatedCounter = ({ value, duration = 1000 }) => {
	const [count, setCount] = useState(0);
	const numValue = parseInt(value) || 0;

	useEffect(() => {
		if (numValue === 0) {
			setCount(0);
			return;
		}

		let start = 0;
		const increment = numValue / (duration / 16);
		const timer = setInterval(() => {
			start += increment;
			if (start >= numValue) {
				setCount(numValue);
				clearInterval(timer);
			} else {
				setCount(Math.floor(start));
			}
		}, 16);

		return () => clearInterval(timer);
	}, [numValue, duration]);

	return <span>{count}</span>;
};

// Loading Skeleton Component
const StatSkeleton = () => (
	<div className="bg-white rounded-xl p-4 sm:p-6 shadow-sm border border-gray-100 animate-pulse">
		<div className="flex items-center justify-between">
			<div className="flex-1">
				<div className="h-4 bg-gray-200 rounded w-24 mb-3"></div>
				<div className="h-8 bg-gray-200 rounded w-16 mb-2"></div>
				<div className="h-3 bg-gray-200 rounded w-20"></div>
			</div>
			<div className="w-10 h-10 sm:w-12 sm:h-12 bg-gray-200 rounded-lg"></div>
		</div>
	</div>
);

const ActivitySkeleton = () => (
	<div className="space-y-4">
		{[1, 2, 3].map((i) => (
			<div key={i} className="flex items-start space-x-3 p-3 animate-pulse">
				<div className="w-2 h-2 mt-2 rounded-full bg-gray-200"></div>
				<div className="flex-1">
					<div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
					<div className="h-3 bg-gray-200 rounded w-1/4"></div>
				</div>
			</div>
		))}
	</div>
);

// ── Leadership Branch Creator Component (Admin Only) ────────────────────────
const LeadershipBranchCreator = ({ apiService }) => {
	const [branchName, setBranchName] = useState('');
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [status, setStatus] = useState(null); // { type: 'success'|'error', message: string }
	const [recentBranches, setRecentBranches] = useState([]);

	// Load existing departments on mount
	useEffect(() => {
		apiService.getDepartments()
			.then(data => setRecentBranches(data.departments || []))
			.catch(() => {});
	}, [apiService]);

	const handleDeploy = async (e) => {
		e.preventDefault();
		const trimmed = branchName.trim();
		if (!trimmed) return;

		setIsSubmitting(true);
		setStatus(null);
		try {
			const result = await apiService.createDepartment({ name: trimmed });
			if (result?.success || result?.department) {
				const newDept = result.department;
				setRecentBranches(prev => [newDept, ...prev]);
				setBranchName('');
				setStatus({ type: 'success', message: `✅ "${newDept?.name || trimmed}" is now live in the Union & Leadership dropdown!` });
				// 🔔 Notify Header to re-fetch departments instantly — no page reload needed
				window.dispatchEvent(new CustomEvent('departments-updated'));
			} else {
				throw new Error(result?.message || 'Unknown error from server');
			}
		} catch (err) {
			setStatus({ type: 'error', message: `❌ Failed: ${err.message}` });
		} finally {
			setIsSubmitting(false);
		}
	};

	const handleDelete = async (id, name) => {
		if (!window.confirm(`Remove "${name}" from the dropdown menu?`)) return;
		try {
			await apiService.deleteDepartment(id);
			setRecentBranches(prev => prev.filter(d => d._id !== id));
			window.dispatchEvent(new CustomEvent('departments-updated'));
		} catch (err) {
			alert('Delete failed: ' + err.message);
		}
	};

	return (
		<motion.div
			initial={{ opacity: 0, y: 20 }}
			animate={{ opacity: 1, y: 0 }}
			transition={{ delay: 0.7 }}
			className="bg-white rounded-xl shadow-sm border border-indigo-100 overflow-hidden">

			{/* Card Header */}
			<div className="bg-gradient-to-r from-indigo-700 via-purple-700 to-indigo-800 p-5 sm:p-6 text-white">
				<div className="flex items-center gap-3">
					<div className="w-11 h-11 bg-white/20 rounded-xl flex items-center justify-center text-2xl shadow-inner flex-shrink-0">
						🏛️
					</div>
					<div>
						<h3 className="text-lg sm:text-xl font-bold tracking-tight">Create Top-Level Leadership Branch</h3>
						<p className="text-indigo-200 text-sm mt-0.5">Deploy a new sector directly into the Union &amp; Leadership dropdown menu</p>
					</div>
				</div>
			</div>

			{/* Input Form */}
			<form onSubmit={handleDeploy} className="p-5 sm:p-6 border-b border-gray-100 bg-gradient-to-b from-indigo-50/40 to-white">
				<label className="block text-sm font-semibold text-gray-700 mb-2">
					New Major Dropdown Branch Name
				</label>
				<div className="flex flex-col sm:flex-row gap-3">
					<input
						id="branch-name-input"
						type="text"
						value={branchName}
						onChange={e => { setBranchName(e.target.value); setStatus(null); }}
						placeholder="Enter new major dropdown branch name (e.g., University Dining Office)..."
						className="flex-1 border border-indigo-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 rounded-xl px-4 py-3 text-sm text-gray-800 outline-none transition-all duration-200 bg-white shadow-sm"
						disabled={isSubmitting}
						maxLength={80}
					/>
					<motion.button
						id="deploy-branch-btn"
						type="submit"
						disabled={isSubmitting || !branchName.trim()}
						whileHover={{ scale: isSubmitting ? 1 : 1.02 }}
						whileTap={{ scale: 0.97 }}
						className="flex items-center justify-center gap-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold px-6 py-3 rounded-xl shadow-md transition-all duration-200 text-sm whitespace-nowrap">
						{isSubmitting ? (
							<><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Deploying...</>
						) : (
							<>⚡ Deploy to Main Menu Dropdown</>
						)}
					</motion.button>
				</div>

				{/* Status feedback */}
				<AnimatePresence mode="wait">
					{status && (
						<motion.p
							key={status.message}
							initial={{ opacity: 0, y: -6 }}
							animate={{ opacity: 1, y: 0 }}
							exit={{ opacity: 0 }}
							className={`mt-3 text-sm font-medium px-3 py-2 rounded-lg ${
								status.type === 'success'
									? 'bg-green-50 text-green-700 border border-green-200'
									: 'bg-red-50 text-red-700 border border-red-200'
							}`}>
							{status.message}
						</motion.p>
					)}
				</AnimatePresence>
			</form>

			{/* Live Branches List */}
			<div className="p-5 sm:p-6 bg-white">
				<h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4 flex items-center gap-2">
					<div className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
					Live Dropdown Branches ({recentBranches.length})
				</h4>
				{recentBranches.length === 0 ? (
					<p className="text-sm text-gray-400 italic">No custom branches created yet. Add one above.</p>
				) : (
					<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
						{recentBranches.map((dept) => (
							<motion.div
								key={dept._id}
								initial={{ opacity: 0, scale: 0.95 }}
								animate={{ opacity: 1, scale: 1 }}
								className="flex items-center justify-between gap-2 bg-indigo-50 border border-indigo-100 rounded-xl px-4 py-3 group">
								<div className="flex items-center gap-2 min-w-0">
									<span className="text-lg">🏛️</span>
									<span className="text-sm font-semibold text-indigo-800 truncate">{dept.name}</span>
								</div>
								<button
									onClick={() => handleDelete(dept._id, dept.name)}
									title="Remove from dropdown"
									className="opacity-0 group-hover:opacity-100 flex-shrink-0 w-7 h-7 flex items-center justify-center rounded-lg bg-red-100 hover:bg-red-200 text-red-500 hover:text-red-700 transition-all duration-150">
									<Trash2 className="w-3.5 h-3.5" />
								</button>
							</motion.div>
						))}
					</div>
				)}
			</div>
		</motion.div>
	);
};

export function Dashboard() {

	const { user } = useAuth();
	const {
		electionVisible,
		leadershipVisible,
		clubsVisible,
		servicesVisible,
		complaintsVisible,
		refresh: refreshVisibility
	} = useFeatureVisibility();
	const [togglingKeys, setTogglingKeys] = useState({});
	const isElectionToggler = user && (
		user.role === 'admin' ||
		user.role === 'CLUB_ADMIN' ||
		user.role === 'clubAdmin' ||
		user.role === 'club_admin'
	);
	const [isLoading, setIsLoading] = useState(true);
	const [isRefreshing, setIsRefreshing] = useState(false);
	const [error, setError] = useState(null);
	const [lastUpdated, setLastUpdated] = useState(null);
	
	// Posting Form States
	const [showDirectiveForm, setShowDirectiveForm] = useState(false);
	const [showEventForm, setShowEventForm] = useState(false);
	const [directiveForm, setDirectiveForm] = useState({ title: '', category: 'Academic', priority: 'Normal', message: '' });
	const [eventForm, setEventForm] = useState({ name: '', club: 'Tecktonic', date: '', location: '', description: '' });

	// Image upload state for Executive Posting Tool
	const [directiveImage, setDirectiveImage] = useState(null);       // File object
	const [directiveImagePreview, setDirectiveImagePreview] = useState(null); // data-URL preview
	const [directiveUploading, setDirectiveUploading] = useState(false);
	const directiveFileRef = useRef(null);

	// DB-backed directives state
	const [dbDirectives, setDbDirectives] = useState([]);
	const [directivesLoading, setDirectivesLoading] = useState(true);

	// Edit directive state
	const [editingDirectiveId, setEditingDirectiveId] = useState(null);
	const [editDirectiveForm, setEditDirectiveForm] = useState({ title: '', category: 'Academic', priority: 'Normal', message: '' });
	const [editDirectiveUploading, setEditDirectiveUploading] = useState(false);
	const [showPublishedDropdown, setShowPublishedDropdown] = useState(false);

	// Edit club event state
	const [clubEvents, setClubEvents] = useState(() => {
		try {
			return JSON.parse(localStorage.getItem('club_events') || '[]');
		} catch {
			return [];
		}
	});
	const [editingEventId, setEditingEventId] = useState(null);
	const [editEventForm, setEditEventForm] = useState({ name: '', club: 'Tecktonic', date: '', location: '', description: '' });
	const [showEventsDropdown, setShowEventsDropdown] = useState(false);

	const [stats, setStats] = useState([
		{
			title: "Active Students",
			value: "0",
			change: "Loading...",
			icon: Users,
			href: "/admin/users",
			iconBg: "bg-sky-50 text-sky-700 border-sky-100",
		},
		{
			title: "Active Clubs",
			value: "0",
			change: "Loading...",
			icon: Award,
			href: "/clubs",
			iconBg: "bg-indigo-50 text-indigo-700 border-indigo-100",
		},
		{
			title: "Pending Reports",
			value: "0",
			change: "Loading...",
			icon: FileText,
			href: "/reports-inbox",
			iconBg: "bg-amber-50 text-amber-700 border-amber-100",
		},
		{
			title: "Pending Complaints",
			value: "0",
			change: "Loading...",
			icon: MessageSquare,
			href: "/complaints",
			iconBg: "bg-rose-50 text-rose-700 border-rose-100",
		},
	]);

	const [recentActivities, setRecentActivities] = useState([]);
	const [upcomingEvents, setUpcomingEvents] = useState([]);
	const [myEvents, setMyEvents] = useState([]);
	const [myEventsLoading, setMyEventsLoading] = useState(false);
	const [myClubs, setMyClubs] = useState([]);
	const [myClubsLoading, setMyClubsLoading] = useState(false);

	const isInstitutionalUser = Boolean(
		user?.isAdmin ||
		[
			'admin',
			'system_admin',
			'clubs_coordinator',
			'campus_admin',
			'academic_affairs',
			'council_president',
			'council_secretary',
			'audit_finance',
			'electoral_admin',
			'asmerach_committee'
		].includes(user?.role) ||
		['dbu10101020', 'dbu10101030', 'dbu10101040', 'dbu10101021', 'dbu10101011'].includes(
			(user?.studentId || user?.username || '').toLowerCase().trim()
		)
	);

	const loadDashboardStats = useCallback(async (showRefreshState = false) => {
		try {
			if (showRefreshState) {
				setIsRefreshing(true);
			}
			setError(null);

			const [electionsStats, clubsStats, complaintsStats, usersStats, pendingReportsList] = await Promise.allSettled([
				apiService.getElectionPublicStats().catch(() => null),
				apiService.getClubPublicStats().catch(() => null),
				apiService.getComplaintPublicStats().catch(() => null),
				apiService.getUserPublicStats().catch(() => null),
				isInstitutionalUser ? apiService.getPendingReports().catch(() => []) : Promise.resolve([]),
			]);

			// Helper function to safely extract values from the response
			const getStatValue = (result, key) => {
				if (result.status !== 'fulfilled' || !result.value) return 0;
				return result.value?.[key] ?? 0;
			};

			// Active elections
			const electionsActive = getStatValue(electionsStats, 'active');

			// Clubs
			const clubsActive = getStatValue(clubsStats, 'active');
			const clubsTotal = getStatValue(clubsStats, 'total');

			// Pending Reports
			const pendingReportsCount =
				pendingReportsList.status === 'fulfilled' && Array.isArray(pendingReportsList.value)
					? pendingReportsList.value.length
					: 0;

			// Complaints
			const complaintsPending = getStatValue(complaintsStats, 'pending');
			const complaintsTotal = getStatValue(complaintsStats, 'total');

			// Students
			const studentsActive = getStatValue(usersStats, 'active');
			const studentsTotal = getStatValue(usersStats, 'total');

			setStats([
				{
					title: "Active Students",
					value: String(studentsActive),
					change: `${studentsActive} active of ${studentsTotal} accounts`,
					icon: Users,
					href: user?.isAdmin ? "/admin/users" : "/union",
					iconBg: "bg-sky-50 text-sky-700 border-sky-100",
				},
				{
					title: "Active Clubs",
					value: String(clubsActive),
					change: `${clubsActive} active of ${clubsTotal} clubs`,
					icon: Award,
					href: "/clubs",
					iconBg: "bg-indigo-50 text-indigo-700 border-indigo-100",
				},
				{
					title: "Pending Reports",
					value: String(pendingReportsCount),
					change: pendingReportsCount === 1 ? "1 report awaiting review" : "Awaiting coordinator review",
					icon: FileText,
					href: "/reports-inbox",
					iconBg: "bg-amber-50 text-amber-700 border-amber-100",
				},
				{
					title: "Pending Complaints",
					value: String(complaintsPending),
					change: `${complaintsPending} pending of ${complaintsTotal} total`,
					icon: MessageSquare,
					href: "/complaints",
					iconBg: "bg-rose-50 text-rose-700 border-rose-100",
				},
			]);

			// Set real-time activities (dynamic based on current data)
			setRecentActivities([
				{
					id: 1,
					title: "Welcome to DBU Student Portal",
					time: "Just now",
					type: "info",
				},
				{
					id: 2,
					title: `${electionsActive} elections currently active`,
					time: "Live",
					type: "election",
				},
				{
					id: 3,
					title: `${clubsTotal} clubs active to join`,
					time: "Updated",
					type: "club",
				},
			]);

			// Real upcoming campus events (Priority #9)
			try {
				const eventsRes = await apiService.getUpcomingEvents();
				if (eventsRes && eventsRes.success) {
					setUpcomingEvents(eventsRes.events || []);
				} else {
					setUpcomingEvents([]);
				}
			} catch (eventErr) {
				console.error('Error fetching upcoming events in dashboard:', eventErr);
				setUpcomingEvents([]);
			}

			// Student-only: My joined clubs upcoming events & memberships
			if (!isInstitutionalUser) {
				try {
					setMyEventsLoading(true);
					const myRes = await apiService.getMyUpcomingEvents();
					if (myRes && myRes.success) {
						setMyEvents(myRes.events || []);
					} else {
						setMyEvents([]);
					}
				} catch (myErr) {
					console.error('Error fetching my upcoming events in dashboard:', myErr);
					setMyEvents([]);
				} finally {
					setMyEventsLoading(false);
				}

				if (user) {
					try {
						setMyClubsLoading(true);
						const clubsData = await apiService.getClubs({ limit: 100 });
						const clubsList = Array.isArray(clubsData) ? clubsData : (clubsData?.clubs || clubsData?.data || []);
						const currentUserId = String(user._id || user.id);
						const userClubs = clubsList.filter(c => {
							if (c.userMembershipStatus) return true;
							if (Array.isArray(c.members)) {
								return c.members.some(m => 
									String(m?.user?._id || m?.user) === currentUserId ||
									(user.username && m?.studentId && m.studentId.trim().toUpperCase() === user.username.trim().toUpperCase()) ||
									(user.email && m?.email && m.email.trim().toLowerCase() === user.email.trim().toLowerCase())
								);
							}
							return false;
						}).map(c => {
							let status = c.userMembershipStatus;
							if (!status && Array.isArray(c.members)) {
								const m = c.members.find(m => 
									String(m?.user?._id || m?.user) === currentUserId ||
									(user.username && m?.studentId && m.studentId.trim().toUpperCase() === user.username.trim().toUpperCase()) ||
									(user.email && m?.email && m.email.trim().toLowerCase() === user.email.trim().toLowerCase())
								);
								if (m) status = m.status;
							}
							return { ...c, calculatedStatus: status || 'pending' };
						});
						setMyClubs(userClubs);
					} catch (cErr) {
						console.error('Error fetching student clubs in dashboard:', cErr);
						setMyClubs([]);
					} finally {
						setMyClubsLoading(false);
					}
				}
			}

			setLastUpdated(new Date());
		} catch (err) {
			console.error('Error loading dashboard stats:', err);
			setError('Failed to load dashboard data. Please try again.');
		} finally {
			setIsLoading(false);
			setIsRefreshing(false);
		}
	}, [user]);

	// Load directives from the database
	const loadDirectives = async () => {
		try {
			setDirectivesLoading(true);
			const posts = await apiService.getPosts({ type: 'Directive', limit: 10 });
			const directivesArray = Array.isArray(posts) ? posts : (posts?.posts || posts?.data || []);
			setDbDirectives(directivesArray);
		} catch (err) {
			console.error('Error loading directives:', err);
			setDbDirectives([]);
		} finally {
			setDirectivesLoading(false);
		}
	};

	useEffect(() => {
		loadDashboardStats();
		loadDirectives();
		// Auto-refresh every 5 minutes
		const interval = setInterval(() => loadDashboardStats(), 5 * 60 * 1000);
		const handleClubDeleted = () => {
			loadDashboardStats();
		};
		window.addEventListener("club-deleted", handleClubDeleted);
		return () => { clearInterval(interval); window.removeEventListener("club-deleted", handleClubDeleted); };
	}, [loadDashboardStats]);

	const handleToggleFeature = async (key, displayName) => {
		try {
			setTogglingKeys(prev => ({ ...prev, [key]: true }));
			const result = await apiService.toggleFeatureVisibility(key);
			await refreshVisibility();
			toast.success(result.message || `${displayName} visibility updated`);
		} catch (error) {
			console.error(`Toggle ${key} error:`, error);
			toast.error(error.message || `Failed to update ${displayName} visibility`);
		} finally {
			setTogglingKeys(prev => ({ ...prev, [key]: false }));
		}
	};

	const getGreeting = () => {
		const hour = new Date().getHours();
		if (hour < 12) return "Good morning";
		if (hour < 17) return "Good afternoon";
		return "Good evening";
	};

	const getActivityIcon = (type) => {
		switch (type) {
			case "election": return <Vote className="w-4 h-4 text-green-500" />;
			case "club": return <Award className="w-4 h-4 text-purple-500" />;
			case "complaint": return <MessageSquare className="w-4 h-4 text-orange-500" />;
			default: return <Sparkles className="w-4 h-4 text-blue-500" />;
		}
	};

	const formatLastUpdated = () => {
		if (!lastUpdated) return "";
		const now = new Date();
		const diff = Math.floor((now - lastUpdated) / 1000);
		if (diff < 60) return "Just now";
		if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
		return lastUpdated.toLocaleTimeString();
	};

	const handleDirectiveFileChange = (e) => {
		const file = e.target.files?.[0];
		if (!file) return;
		if (!file.type.startsWith('image/')) {
			alert('Only image files are allowed.');
			return;
		}
		setDirectiveImage(file);
		const reader = new FileReader();
		reader.onload = (ev) => setDirectiveImagePreview(ev.target.result);
		reader.readAsDataURL(file);
	};

	const handlePostDirective = async (e) => {
		e.preventDefault();
		setDirectiveUploading(true);
		try {
			let imageUrl = null;

			// If an image was selected, upload it to the carousel endpoint
			if (directiveImage) {
				const API_BASE = API_ORIGIN;
				const token = localStorage.getItem('token') ||
					(() => { try { return JSON.parse(localStorage.getItem('user') || '{}').token; } catch { return ''; } })();

				const fd = new FormData();
				fd.append('image', directiveImage);
				fd.append('caption', directiveForm.title);
				fd.append('order', 0);

				const res = await fetch(`${API_BASE}/api/carousel/upload`, {
					method: 'POST',
					headers: { Authorization: `Bearer ${token}` },
					body: fd,
				});
				const data = await res.json();
				if (data.success) {
					imageUrl = data.slide?.imageUrl || null;
				} else {
					alert('Image upload failed: ' + (data.message || 'Unknown error'));
					return;
				}
			}

			// Build category for the post (map priority to important flag)
			const categoryMap = { 'Academic': 'Academic', 'Housing': 'Housing', 'Guidance': 'Guidance' };
			const postCategory = categoryMap[directiveForm.category] || 'General';

			// Save directive to database via API
			const postData = {
				title: directiveForm.title,
				content: directiveForm.message,
				type: 'Directive',
				category: postCategory,
				important: directiveForm.priority === 'Urgent',
				targetAudience: 'all',
				status: 'published',
				...(imageUrl && { image: imageUrl }),
			};

			const result = await apiService.createPost(postData);
			if (result?.success || result?.post) {
				// Reload directives from DB
				await loadDirectives();
				setShowPublishedDropdown(true);
				setShowDirectiveForm(false);
				setDirectiveForm({ title: '', category: 'Academic', priority: 'Normal', message: '' });
				setDirectiveImage(null);
				setDirectiveImagePreview(null);
				if (directiveFileRef.current) directiveFileRef.current.value = '';
				alert(imageUrl
					? '✅ Directive published and photo added to the homepage carousel!'
					: '✅ Directive published successfully to the main feed.');
			} else {
				throw new Error(result?.message || 'Failed to save directive to database');
			}
		} catch (err) {
			console.error('Directive post error:', err);
			alert('Failed to publish directive: ' + (err.message || 'Unknown error'));
		} finally {
			setDirectiveUploading(false);
		}
	};

	const handleDeleteDirective = async (id) => {
		if (!window.confirm('Delete this directive permanently?')) return;
		try {
			await apiService.deleteDirective(id);
			setDbDirectives(prev => prev.filter(d => d._id !== id));
			if (editingDirectiveId === id) setEditingDirectiveId(null);
		} catch (err) {
			alert('Failed to delete directive: ' + (err.message || 'Unknown error'));
		}
	};

	const handleStartEditDirective = (dir) => {
		setEditingDirectiveId(dir._id);
		setEditDirectiveForm({
			title: dir.title || '',
			category: dir.category || 'Academic',
			priority: dir.important ? 'Urgent' : 'Normal',
			message: dir.content || '',
		});
	};

	const handleCancelEditDirective = () => {
		setEditingDirectiveId(null);
		setEditDirectiveForm({ title: '', category: 'Academic', priority: 'Normal', message: '' });
	};

	const handleUpdateDirective = async (e, id) => {
		e.preventDefault();
		setEditDirectiveUploading(true);
		try {
			const categoryMap = { 'Academic': 'Academic', 'Housing': 'Housing', 'Guidance': 'Guidance' };
			const postCategory = categoryMap[editDirectiveForm.category] || 'General';
			const result = await apiService.updatePost(id, {
				title: editDirectiveForm.title,
				content: editDirectiveForm.message,
				category: postCategory,
				important: editDirectiveForm.priority === 'Urgent',
				type: 'Directive',
				status: 'published',
			});
			if (result?.success || result?.post) {
				await loadDirectives();
				setEditingDirectiveId(null);
				setEditDirectiveForm({ title: '', category: 'Academic', priority: 'Normal', message: '' });
				alert('✅ Directive updated successfully!');
			} else {
				throw new Error(result?.message || 'Failed to update directive');
			}
		} catch (err) {
			alert('Failed to update directive: ' + (err.message || 'Unknown error'));
		} finally {
			setEditDirectiveUploading(false);
		}
	};

	const handlePostEvent = (e) => {
		e.preventDefault();
		const current = JSON.parse(localStorage.getItem('club_events') || '[]');
		const newEvent = { ...eventForm, id: Date.now(), author: user?.name || 'Club Leader', timestamp: new Date().toISOString() };
		current.unshift(newEvent);
		localStorage.setItem('club_events', JSON.stringify(current));
		setClubEvents(current);
		setShowEventForm(false);
		setEventForm({ name: '', club: 'Tecktonic', date: '', location: '', description: '' });
		setShowEventsDropdown(true);
		alert("Club Event published successfully.");
	};

	const handleDeleteEvent = (id) => {
		if (!window.confirm('Delete this event permanently?')) return;
		const current = JSON.parse(localStorage.getItem('club_events') || '[]');
		const filtered = current.filter(evt => evt.id !== id);
		localStorage.setItem('club_events', JSON.stringify(filtered));
		setClubEvents(filtered);
		if (editingEventId === id) setEditingEventId(null);
	};

	const handleStartEditEvent = (evt) => {
		setEditingEventId(evt.id);
		setEditEventForm({
			name: evt.name || '',
			club: evt.club || 'Tecktonic',
			date: evt.date || '',
			location: evt.location || '',
			description: evt.description || '',
		});
	};

	const handleCancelEditEvent = () => {
		setEditingEventId(null);
		setEditEventForm({ name: '', club: 'Tecktonic', date: '', location: '', description: '' });
	};

	const handleUpdateEvent = (e, id) => {
		e.preventDefault();
		const current = JSON.parse(localStorage.getItem('club_events') || '[]');
		const updated = current.map(evt => {
			if (evt.id === id) {
				return {
					...evt,
					name: editEventForm.name,
					club: editEventForm.club,
					date: editEventForm.date,
					location: editEventForm.location,
					description: editEventForm.description,
					timestamp: new Date().toISOString(),
				};
			}
			return evt;
		});
		localStorage.setItem('club_events', JSON.stringify(updated));
		setClubEvents(updated);
		setEditingEventId(null);
		setEditEventForm({ name: '', club: 'Tecktonic', date: '', location: '', description: '' });
		alert("Club Event updated successfully.");
	};

	// Use database directives

	const rotaractClub = myClubs.find(c => {
		const name = String(c.name || '').toLowerCase();
		const desc = String(c.description || '').toLowerCase();
		return name.includes('rotaract') || desc.includes('rotaract');
	});
	const isRotaractApproved = Boolean(
		rotaractClub && (rotaractClub.userMembershipStatus === 'approved' || rotaractClub.calculatedStatus === 'approved')
	);
	const isRotaractPending = Boolean(
		rotaractClub && !isRotaractApproved && (rotaractClub.userMembershipStatus === 'pending' || rotaractClub.calculatedStatus === 'pending')
	);

	if (!isInstitutionalUser) {
		return <StudentDashboard />;
	}

	const userIdentifier = (user?.studentId || user?.username || '').toLowerCase().trim();
	const showCarouselManagerLink = canManageCarousel(user);
	const showPresidentPortalLink = Boolean(
		user &&
		(['dbu10101020', 'dbu10101030'].includes(userIdentifier) ||
			user.role === 'electoral_admin' ||
			user.role === 'asmerach_committee') &&
		userIdentifier !== 'dbu10101040' &&
		!user.clubId &&
		!['club_admin', 'clubs_coordinator', 'club_coordinator', 'club_leader', 'CLUB_ADMIN', 'clubAdmin', 'CLUB_REP', 'club_rep'].includes(user.role)
	);

	return (
		<div className="w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
			{/* Institutional White-Surface Header */}
			<section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
				<div>
					<h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
						{getGreeting()}, {user?.name || 'Administrator'}
					</h1>
					<p className="text-sm text-slate-600 mt-1">
						Debre Berhan University Student Union — Institutional Overview
					</p>
					{lastUpdated && (
						<p className="text-xs text-slate-400 mt-2 flex items-center gap-1.5">
							<Clock className="w-3.5 h-3.5" />
							<span>Last updated: {formatLastUpdated()}</span>
						</p>
					)}
				</div>

				<button
					type="button"
					onClick={() => loadDashboardStats(true)}
					disabled={isRefreshing}
					className="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50"
				>
					<RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
					<span>Refresh</span>
				</button>
			</section>

			{error && (
				<div className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-center justify-between gap-3">
					<div className="flex items-center gap-2.5 text-sm text-rose-800">
						<AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
						<span>{error}</span>
					</div>
					<button
						type="button"
						onClick={() => loadDashboardStats(true)}
						className="text-xs font-semibold text-rose-700 underline shrink-0"
					>
						Retry
					</button>
				</div>
			)}

			{showPresidentPortalLink && (
				<div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
					<div>
						<h2 className="text-base font-bold text-slate-900">
							President Office &amp; Proposal Management
						</h2>
						<p className="text-sm text-slate-600 mt-0.5">
							Review Executive Committee candidate proposals and election oversight tools.
						</p>
					</div>
					<Link
						to="/president"
						className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-slate-900 text-white hover:bg-slate-800 shrink-0 transition-colors"
					>
						<span>Open President Page</span>
						<ChevronRight className="w-4 h-4" />
					</Link>
				</div>
			)}

			{showCarouselManagerLink && (
				<div className="bg-white border border-indigo-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
					<div>
						<h2 className="text-base font-bold text-slate-900">Homepage Carousel</h2>
						<p className="text-sm text-slate-600 mt-0.5">
							Manage official homepage slides. Club promotions are submitted separately for university review.
						</p>
					</div>
					<Link
						to="/admin/carousel"
						className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-indigo-700 text-white hover:bg-indigo-800 shrink-0 transition-colors"
					>
						<span>Manage Homepage Slides</span>
						<ChevronRight className="w-4 h-4" />
					</Link>
				</div>
			)}

			{/* Real Live Institutional Stat Cards */}
			<section aria-label="Institutional Statistics">
				<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
					{isLoading ? (
						<>
							<StatSkeleton />
							<StatSkeleton />
							<StatSkeleton />
							<StatSkeleton />
						</>
					) : (
						stats.map((stat) => (
							<Link
								key={stat.title}
								to={stat.href || '/dashboard'}
								className="bg-white border border-slate-200 rounded-xl p-5 hover:border-sky-300 transition-colors flex items-start justify-between gap-3"
							>
								<div className="min-w-0">
									<p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
										{stat.title}
									</p>
									<p className="text-3xl font-bold text-slate-900 mt-1.5">
										<AnimatedCounter value={stat.value} />
									</p>
									<p className="text-xs text-slate-500 mt-1 truncate">{stat.change}</p>
								</div>
								<div className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${stat.iconBg || 'bg-slate-50 text-slate-700 border-slate-200'}`}>
									<stat.icon className="w-5 h-5" />
								</div>
							</Link>
						))
					)}
				</div>
			</section>

			{/* Quick Actions */}
			<section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
				<h2 className="text-base font-bold text-slate-900">Quick Actions</h2>
				<div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
					<Link
						to="/clubs"
						className="flex items-center gap-3.5 p-4 border border-slate-200 rounded-xl hover:border-sky-300 hover:bg-slate-50/70 transition-colors"
					>
						<div className="w-10 h-10 rounded-lg bg-sky-50 text-sky-700 border border-sky-100 flex items-center justify-center shrink-0">
							<Users className="w-5 h-5" />
						</div>
						<div className="min-w-0">
							<p className="text-sm font-semibold text-slate-900">Manage Clubs</p>
							<p className="text-xs text-slate-500 truncate">Review clubs, proposals, and leadership</p>
						</div>
					</Link>

					<Link
						to="/reports-inbox"
						className="flex items-center gap-3.5 p-4 border border-slate-200 rounded-xl hover:border-sky-300 hover:bg-slate-50/70 transition-colors"
					>
						<div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-700 border border-amber-100 flex items-center justify-center shrink-0">
							<FileText className="w-5 h-5" />
						</div>
						<div className="min-w-0">
							<p className="text-sm font-semibold text-slate-900">Review Reports</p>
							<p className="text-xs text-slate-500 truncate">Approve or return club submissions</p>
						</div>
					</Link>

					<Link
						to="/elections"
						className="flex items-center gap-3.5 p-4 border border-slate-200 rounded-xl hover:border-sky-300 hover:bg-slate-50/70 transition-colors"
					>
						<div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-100 flex items-center justify-center shrink-0">
							<Vote className="w-5 h-5" />
						</div>
						<div className="min-w-0">
							<p className="text-sm font-semibold text-slate-900">Elections</p>
							<p className="text-xs text-slate-500 truncate">Monitor campus election schedules</p>
						</div>
					</Link>
				</div>
			</section>

			{/* Live Upcoming Events & System Summary */}
			<div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
				<section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
					<div className="flex items-center justify-between">
						<h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
							<Calendar className="w-4 h-4 text-sky-600" />
							<span>Upcoming Events</span>
						</h2>
						<Link to="/events" className="text-xs font-semibold text-sky-700 hover:text-sky-800 flex items-center gap-1">
							<span>View All</span>
							<ChevronRight className="w-3.5 h-3.5" />
						</Link>
					</div>

					{isLoading ? (
						<ActivitySkeleton />
					) : upcomingEvents.length === 0 ? (
						<div className="text-center py-8 text-slate-500">
							<Calendar className="w-7 h-7 text-slate-300 mx-auto mb-2" />
							<p className="text-sm font-medium text-slate-700">No upcoming events scheduled</p>
							<p className="text-xs text-slate-400 mt-1">Approved club and campus events appear here automatically.</p>
						</div>
					) : (
						<div className="space-y-3">
							{upcomingEvents.slice(0, 5).map((event, index) => {
								const dateStr = event.date ? new Date(event.date).toLocaleDateString() : 'Date TBD';
								const timeStr = event.startTime
									? new Date(event.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
									: event.time || null;
								return (
									<div key={event._id || event.id || index} className="border border-slate-200 rounded-lg p-3.5 hover:border-slate-300 transition-colors">
										<div className="flex items-start justify-between gap-2">
											<h3 className="text-sm font-semibold text-slate-900 truncate">{event.title}</h3>
											{event.club?.name && (
												<Link
													to={event.club?._id ? `/clubs/${event.club._id}` : '/clubs'}
													className="text-xs font-medium text-sky-700 hover:underline shrink-0"
												>
													{event.club.name}
												</Link>
											)}
										</div>
										<div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-1.5">
											<span>{dateStr}</span>
											{timeStr && <span>{timeStr}</span>}
											{event.location && (
												<span className="inline-flex items-center gap-1">
													<MapPin className="w-3 h-3" />
													<span>{event.location}</span>
												</span>
											)}
										</div>
									</div>
								);
							})}
						</div>
					)}
				</section>

				<section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
					<div className="flex items-center justify-between">
						<h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
							<Activity className="w-4 h-4 text-sky-600" />
							<span>Recent Activity</span>
						</h2>
						<Bell className="w-4 h-4 text-slate-400" />
					</div>

					{isLoading ? (
						<ActivitySkeleton />
					) : (
						<div className="space-y-3">
							{recentActivities.map((activity) => (
								<div key={activity.id} className="flex items-start gap-3 p-2.5 rounded-lg hover:bg-slate-50 transition-colors">
									<div className="mt-0.5">{getActivityIcon(activity.type)}</div>
									<div className="min-w-0 flex-1">
										<p className="text-sm font-medium text-slate-900 truncate">{activity.title}</p>
										<p className="text-xs text-slate-400 mt-0.5">{activity.time}</p>
									</div>
								</div>
							))}
						</div>
					)}
				</section>
			</div>
		</div>
	);
}
