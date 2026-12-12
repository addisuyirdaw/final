/** @format */
import React from "react";
import { Link, useLocation } from "react-router-dom";
import { Home, Compass, Layers, Calendar, Bell } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { useNotifications } from "../../contexts/NotificationContext";

export function MobileBottomNav() {
  const location = useLocation();
  const { user } = useAuth();
  const { notifications } = useNotifications();
  const normalizedRole = String(user?.role || "").toLowerCase().replace(/[\s-]+/g, "_");
  const userIdentifier = String(user?.studentId || user?.username || "").toLowerCase().trim();
  const isClubAdminOnly =
    ["club_admin", "clubadmin", "club_administrator"].includes(normalizedRole) ||
    userIdentifier === "dbu10101040";
  const totalNotifications = Object.values(notifications || {}).reduce(
    (sum, val) => sum + (Number(val) || 0),
    0
  );

  const navItems = [
    { name: "Home", href: "/dashboard", icon: Home, matchExact: true },
    { name: "Discover", href: "/clubs", icon: Compass },
    ...(!isClubAdminOnly ? [{ name: "My Clubs", href: "/my-clubs", icon: Layers }] : []),
    { name: "Events", href: "/events", icon: Calendar },
    {
      name: "Alerts",
      href: "/notifications",
      icon: Bell,
      badge: totalNotifications
    }
  ];

  const isActive = (item) => {
    if (item.matchExact) {
      return location.pathname === item.href;
    }
    return (
      location.pathname === item.href ||
      location.pathname.startsWith(`${item.href}/`)
    );
  };

  return (
    <nav
      aria-label="Mobile Navigation"
      className="xl:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-[0_-4px_18px_-6px_rgba(15,23,42,0.1)]"
    >
      <div
        className="max-w-lg mx-auto grid h-16 px-1"
        style={{ gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))` }}
      >
        {navItems.map((item) => {
          const active = isActive(item);
          const IconComponent = item.icon;
          return (
            <Link
              key={item.href}
              to={item.href}
              className={`relative flex flex-col items-center justify-center gap-1 rounded-xl mx-0.5 my-1 text-[11px] font-medium transition-colors ${
                active
                  ? "text-sky-700 bg-sky-50/90 font-semibold"
                  : "text-slate-500 hover:text-slate-900 hover:bg-slate-50"
              }`}
            >
              <div className="relative">
                <IconComponent
                  className={`w-5 h-5 ${active ? "text-sky-600" : "text-slate-500"}`}
                />
                {item.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center leading-none">
                    {item.badge > 99 ? "99+" : item.badge}
                  </span>
                )}
              </div>
              <span className="truncate max-w-full px-0.5">{item.name}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
