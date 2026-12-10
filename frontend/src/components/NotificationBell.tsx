import React, { useState } from "react";
import { Bell, CheckCheck, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useNotificationActions, useNotifications } from "../hooks/useDetectiveData";

export const NotificationBell: React.FC = () => {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { data: notifications = [] } = useNotifications();
  const { markRead, markAll } = useNotificationActions();

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative w-10 h-10 rounded-full bg-white/65 backdrop-blur-xl border border-white/80 hover:bg-white/85 text-[#1E1C1A] flex items-center justify-center shadow-[0_4px_14px_rgba(68,54,36,0.08),inset_0_1px_0_rgba(255,255,255,0.9)] transition"
        aria-label="Notifications"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F15B4C] text-white text-[10px] font-bold flex items-center justify-center shadow-sm">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute right-0 mt-2 w-80 sm:w-96 max-w-[90vw] bg-[#FAF6EE]/90 backdrop-blur-2xl border border-white/85 rounded-[24px] shadow-[0_24px_60px_rgba(68,54,36,0.18),inset_0_1px_0_rgba(255,255,255,0.9)] z-40 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-[#1E1C1A]/10">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#C28D00]" />
                <span className="text-sm font-bold text-[#1E1C1A]">Detective Alerts</span>
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => markAll.mutate()}
                  className="text-xs font-bold text-[#B34337] hover:underline inline-flex items-center gap-1"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Mark all read
                </button>
              )}
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-[#1E1C1A]/10">
              {notifications.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#6B6257]">
                  No alerts yet. Create a case to trigger AI matching.
                </div>
              ) : (
                notifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      if (!n.is_read) markRead.mutate(n.id);
                      setOpen(false);
                      navigate(n.claim_id ? "/claims" : "/matches");
                    }}
                    className={`w-full text-left px-4 py-3 hover:bg-white/60 transition ${
                      !n.is_read ? "bg-[#FAD25A]/25" : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-bold text-[#1E1C1A]">{n.title}</p>
                      {!n.is_read && <span className="w-2 h-2 rounded-full bg-[#F15B4C] mt-1 shrink-0" />}
                    </div>
                    <p className="text-xs text-[#524940] mt-1 line-clamp-2">{n.message}</p>
                    <p className="text-[11px] text-[#7A7064] mt-1">
                      {new Date(n.created_at).toLocaleString()}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
