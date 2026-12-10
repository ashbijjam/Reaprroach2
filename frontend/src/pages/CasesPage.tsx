import React, { useState } from "react";
import { Calendar, MapPin, RefreshCw, Search, Sparkles } from "lucide-react";
import { ITEM_CATEGORIES } from "../lib/constants";
import { useItems, useRerunMatchMutation } from "../hooks/useDetectiveData";
import { StatusBadge } from "../components/StatusBadge";

const GLASS_CARDS = ["glass-lime", "glass-gold", "glass-stone", "glass-coral"];

export const CasesPage: React.FC = () => {
  const [reportType, setReportType] = useState("all");
  const [category, setCategory] = useState("All");
  const [mine, setMine] = useState(false);
  const [search, setSearch] = useState("");

  const { data: items = [], isLoading } = useItems({
    report_type: reportType,
    category,
    mine,
    search,
  });
  const rerunMutation = useRerunMatchMutation();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#1E1C1A] tracking-tight">Case Board</h1>
        <p className="text-xs font-medium text-[#6B6257] mt-1">
          All lost &amp; found submissions indexed with 512-d CLIP embeddings.
        </p>
      </div>

      {/* Frosted Filter Bar */}
      <div className="obsidian-panel p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#6B6257] absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title, brand, or location..."
            className="w-full pl-10 pr-4 py-2 rounded-full bg-white/75 border border-white/85 text-sm text-[#1E1C1A] placeholder:text-[#7A7064] focus:outline-none focus:border-[#D4A017]"
          />
        </div>

        <select
          value={reportType}
          onChange={(e) => setReportType(e.target.value)}
          className="px-4 py-2 rounded-full border border-white/85 text-xs font-bold bg-white/75 text-[#1E1C1A]"
        >
          <option value="all">All Types</option>
          <option value="lost">Lost Only</option>
          <option value="found">Found Only</option>
        </select>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="px-4 py-2 rounded-full border border-white/85 text-xs font-bold bg-white/75 text-[#1E1C1A]"
        >
          <option value="All">All Categories</option>
          {ITEM_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-white/85 text-xs font-bold text-[#1E1C1A] cursor-pointer bg-white/75">
          <input
            type="checkbox"
            checked={mine}
            onChange={(e) => setMine(e.target.checked)}
            className="rounded accent-[#1E1C1A]"
          />
          My Cases
        </label>
      </div>

      {isLoading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((k) => (
            <div key={k} className="obsidian-panel h-64 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="obsidian-panel p-12 text-center text-sm text-[#6B6257]">
          No cases match your current filters.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((item, idx) => {
            const glassCls = GLASS_CARDS[idx % GLASS_CARDS.length];
            return (
              <div key={item.id} className={`${glassCls} rounded-[28px] overflow-hidden flex flex-col`}>
                {item.image_signed_url && (
                  <img
                    src={item.image_signed_url}
                    alt={item.title}
                    className="w-full h-40 object-cover border-b border-white/60"
                  />
                )}

                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <StatusBadge value={item.report_type} onLight />
                      <StatusBadge value={item.status} onLight />
                    </div>
                    <h3 className="text-lg font-extrabold leading-snug line-clamp-2 text-[#1E1C1A]">
                      {item.title}
                    </h3>
                    <p className="text-xs font-medium text-[#1E1C1A]/80 mt-1.5 line-clamp-2">
                      {item.description}
                    </p>
                  </div>

                  <div className="space-y-1.5 text-xs font-semibold text-[#1E1C1A]/75 pt-2 border-t border-[#1E1C1A]/10">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{item.location_name}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {new Date(item.event_timestamp).toLocaleDateString()}
                      </span>
                      {item.has_clip_embedding && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-[#1E1C1A]">
                          <Sparkles className="w-3 h-3" /> 512-d CLIP
                        </span>
                      )}
                    </div>
                  </div>

                  {item.is_owner && (
                    <button
                      type="button"
                      disabled={rerunMutation.isPending}
                      onClick={() => rerunMutation.mutate(item.id)}
                      className="w-full py-2.5 px-4 rounded-full bg-[#1E1C1A] hover:bg-black text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${rerunMutation.isPending ? "animate-spin" : ""}`} />
                      Re-run Detective Match
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
