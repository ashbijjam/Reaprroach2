import React from "react";
import { NavLink, Outlet } from "react-router-dom";
import { motion } from "framer-motion";
import { Briefcase, GitCompareArrows, Home, ShieldCheck } from "lucide-react";

const DOCK_ITEMS = [
  { to: "/", label: "Overview", icon: Home },
  { to: "/matches", label: "Matches", icon: GitCompareArrows },
  { to: "/cases", label: "Cases", icon: Briefcase },
  { to: "/claims", label: "Verify", icon: ShieldCheck },
];

export const Layout: React.FC = () => {
  return (
    <div className="relative min-h-screen bg-[#F3EDE2] text-[#1E1C1A] pb-28">
      {/* Warm ambient orbs behind frosted light glass layers */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute -top-24 -left-20 w-[460px] h-[460px] rounded-full bg-[#CCE86D]/35 blur-[130px]" />
        <div className="absolute top-12 right-[-90px] w-[420px] h-[420px] rounded-full bg-[#FAD25A]/35 blur-[130px]" />
        <div className="absolute bottom-[-80px] left-1/3 w-[500px] h-[400px] rounded-full bg-[#F15B4C]/25 blur-[140px]" />
        <div className="absolute top-1/2 left-[-100px] w-[360px] h-[360px] rounded-full bg-[#D7C4A8]/45 blur-[130px]" />
      </div>

      {/* Main Content */}
      <main className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8">
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
        >
          <Outlet />
        </motion.div>
      </main>

      {/* Floating Frosted Glass Pill Dock */}
      <nav
        aria-label="Primary navigation"
        className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 bg-white/70 backdrop-blur-2xl border border-white/85 rounded-full px-3 py-2 shadow-[0_18px_45px_rgba(68,54,36,0.16),inset_0_1px_0_rgba(255,255,255,0.95)] flex items-center gap-2"
      >
        {DOCK_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) =>
              `group flex items-center gap-2 rounded-full transition-all duration-200 ${
                isActive
                  ? "bg-[#FAD25A] text-[#1E1C1A] px-4 py-2.5 font-extrabold shadow-[0_4px_14px_rgba(250,210,90,0.45),inset_0_1px_0_rgba(255,255,255,0.7)]"
                  : "bg-[#1E1C1A]/[0.06] text-[#524940] hover:text-[#1E1C1A] hover:bg-[#1E1C1A]/[0.12] px-3 py-2.5 font-semibold"
              }`
            }
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline text-xs">{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
};
