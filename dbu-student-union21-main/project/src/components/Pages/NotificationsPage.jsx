/** @format */
import React, { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Bell,
  CheckCircle2,
  Clock,
  XCircle,
  Megaphone,
  Calendar,
  ArrowRight,
  RefreshCw,
  AlertCircle,
  Layers
} from "lucide-react";
import { apiService } from "../../services/api";
import { useNotifications } from "../../contexts/NotificationContext";
import { useAuth } from "../../contexts/AuthContext";

export function NotificationsPage() {
  const { user } = useAuth();
  const { notifications, markAsSeen, refreshNotifications } = useNotifications();
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [items, setItems] = useState([]);

  const loadFeed = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [membershipsRes, eventsRes, postsRes] = await Promise.allSettled([
        user ? apiService.getMyClubMemberships() : Promise.resolve({ memberships: [] }),
        user ? apiService.getMyUpcomingEvents() : Promise.resolve({ events: [] }),
        apiService.getPosts({ limit: 8 })
      ]);

      const feed = [];

      if (membershipsRes.status === "fulfilled") {
        const list = membershipsRes.value?.memberships || [];
        for (const entry of list) {
          const club = entry.club || {};
          const m = entry.membership || {};
          const clubId = club._id || club.id;

          if (m.status === "approved") {
            feed.push({
              id: `status-${clubId}-approved`,
              category: "clubs",
              title: `Membership approved: ${club.name}`,
              description: "You are an approved member. View club updates, announcements, and activities in My Clubs.",
              timestamp: m.approvedAt || m.joinedAt || club.updatedAt,
              href: `/clubs/${clubId}`,
              linkLabel: "Open Club",
              tone: "emerald",
              icon: "approved"
            });
          } else if (m.status === "pending") {
            feed.push({
              id: `status-${clubId}-pending`,
              category: "clubs",
              title: `Application pending review: ${club.name}`,
              description: "Club leadership has received your application and will review it soon.",
              timestamp: m.joinedAt,
              href: "/my-clubs",
              linkLabel: "Track Application",
              tone: "amber",
              icon: "pending"
            });
          } else if (m.status === "rejected") {
            feed.push({
              id: `status-${clubId}-rejected`,
              category: "clubs",
              title: `Application update: ${club.name}`,
              description: m.rejectionReason
                ? `Feedback from club leadership: ${m.rejectionReason}`
                : "Your recent application was not approved. You can review club requirements and apply again.",
              timestamp: m.rejectedAt || m.joinedAt,
              href: `/clubs/${clubId}`,
              linkLabel: "View Club",
              tone: "rose",
              icon: "rejected"
            });
          }

          for (const ann of club.recentAnnouncements || []) {
            feed.push({
              id: `ann-${ann._id}`,
              category: "announcements",
              title: `${club.name}: ${ann.title}`,
              description: ann.content || "",
              timestamp: ann.createdAt,
              href: `/clubs/${clubId}`,
              linkLabel: "View Club",
              tone: "sky",
              icon: "announcement"
            });
          }
        }
      }

      if (eventsRes.status === "fulfilled") {
        const upcoming = eventsRes.value?.events || [];
        for (const ev of upcoming.slice(0, 6)) {
          const eventClubId = ev.club?._id || ev.clubId;
          const eventClubName = ev.club?.name || ev.clubName;
          feed.push({
            id: `event-${ev._id || ev.title}-${ev.date}`,
            category: "events",
            title: `Upcoming event: ${ev.title}`,
            description: `${eventClubName ? `${eventClubName} · ` : ""}${
              ev.location || "Campus"
            }`,
            timestamp: ev.date,
            href: eventClubId ? `/clubs/${eventClubId}` : "/events",
            linkLabel: "Event Details",
            tone: "indigo",
            icon: "event"
          });
        }
      }

      if (postsRes.status === "fulfilled") {
        const posts = postsRes.value?.posts || postsRes.value?.data || (Array.isArray(postsRes.value) ? postsRes.value : []);
        for (const post of posts.slice(0, 5)) {
          feed.push({
            id: `post-${post._id || post.id}`,
            category: "announcements",
            title: post.title || "Campus Announcement",
            description: post.content || post.excerpt || "",
            timestamp: post.createdAt || post.date,
            href: "/latest",
            linkLabel: "Read Update",
            tone: "slate",
            icon: "announcement"
          });
        }
      }

      feed.sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));
      setItems(feed);

      if (
        membershipsRes.status === "rejected" &&
        eventsRes.status === "rejected" &&
        postsRes.status === "rejected"
      ) {
        setError("Unable to load notifications right now. Please try again.");
      }
    } catch (err) {
      setError(err.message || "Unable to load notifications.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  const handleMarkAllSeen = () => {
    markAsSeen("clubs");
    markAsSeen("posts");
    markAsSeen("complaints");
    markAsSeen("elections");
    refreshNotifications();
  };

  const unreadCount = Object.values(notifications || {}).reduce(
    (sum, val) => sum + (Number(val) || 0),
    0
  );

  const visibleItems = items.filter((item) =>
    filter === "all" ? true : item.category === filter
  );

  const renderIcon = (iconType, tone) => {
    const toneClasses = {
      emerald: "bg-emerald-50 text-emerald-700 border-emerald-200",
      amber: "bg-amber-50 text-amber-700 border-amber-200",
      rose: "bg-rose-50 text-rose-700 border-rose-200",
      sky: "bg-sky-50 text-sky-700 border-sky-200",
      indigo: "bg-indigo-50 text-indigo-700 border-indigo-200",
      slate: "bg-slate-100 text-slate-700 border-slate-200"
    }[tone || "slate"];

    const IconComp =
      iconType === "approved"
        ? CheckCircle2
        : iconType === "pending"
        ? Clock
        : iconType === "rejected"
        ? XCircle
        : iconType === "event"
        ? Calendar
        : Megaphone;

    return (
      <div
        className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${toneClasses}`}
      >
        <IconComp className="w-5 h-5" />
      </div>
    );
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Notifications
            </h1>
            {unreadCount > 0 && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-100 text-sky-800">
                {unreadCount} new
              </span>
            )}
          </div>
          <p className="text-sm text-slate-600 mt-1">
            Membership application updates, club announcements, and upcoming campus activities.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadFeed}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllSeen}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold bg-sky-600 text-white hover:bg-sky-700 transition-colors"
            >
              <span>Mark as Read</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: "all", label: "All Updates" },
          { id: "clubs", label: "Membership Status" },
          { id: "announcements", label: "Announcements" },
          { id: "events", label: "Events" }
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`px-3.5 py-1.5 rounded-lg text-sm font-medium border transition-colors ${
              filter === tab.id
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-rose-800">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={loadFeed}
            className="text-xs font-semibold text-rose-700 underline shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((skeleton) => (
            <div
              key={skeleton}
              className="bg-white border border-slate-200 rounded-xl p-4 animate-pulse flex items-start gap-4"
            >
              <div className="w-10 h-10 rounded-xl bg-slate-200 shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 bg-slate-200 rounded w-1/3" />
                <div className="h-3 bg-slate-100 rounded w-3/4" />
              </div>
            </div>
          ))}
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
            <Bell className="w-6 h-6" />
          </div>
          <h2 className="text-base font-semibold text-slate-900">
            No notifications yet
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Apply to a student club or check upcoming campus activities to start receiving updates here.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/clubs"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-sky-600 text-white hover:bg-sky-700"
            >
              <span>Discover Clubs</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/my-clubs"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              <Layers className="w-4 h-4" />
              <span>My Clubs</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleItems.map((item) => (
            <div
              key={item.id}
              className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-slate-300 transition-colors"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                {renderIcon(item.icon, item.tone)}
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-slate-900">
                    {item.title}
                  </h3>
                  {item.description && (
                    <p className="text-sm text-slate-600 mt-1 line-clamp-2">
                      {item.description}
                    </p>
                  )}
                  {item.timestamp && (
                    <p className="text-xs text-slate-400 mt-1.5">
                      {new Date(item.timestamp).toLocaleDateString(undefined, {
                        year: "numeric",
                        month: "short",
                        day: "numeric"
                      })}
                    </p>
                  )}
                </div>
              </div>

              {item.href && (
                <Link
                  to={item.href}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200/80 shrink-0 self-start sm:self-center transition-colors"
                >
                  <span>{item.linkLabel || "View"}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
