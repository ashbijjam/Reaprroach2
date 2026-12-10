import React, { useState } from "react";
import { FileText, ImagePlus, Plus, X } from "lucide-react";
import { CAMPUS_LOCATIONS, ITEM_CATEGORIES } from "../lib/constants";
import { uploadItemImage } from "../lib/api";
import { useSubmitReportMutation } from "../hooks/useDetectiveData";
import type { ReportType } from "../types";

interface CreateCaseFormCardProps {
  onClose?: () => void;
  onCreated?: (matchesFound: number) => void;
  compact?: boolean;
}

export const CreateCaseFormCard: React.FC<CreateCaseFormCardProps> = ({
  onClose,
  onCreated,
  compact = false,
}) => {
  const submitMutation = useSubmitReportMutation();
  const [reportType, setReportType] = useState<ReportType>("lost");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<string>("Electronics");
  const [brand, setBrand] = useState("");
  const [color, setColor] = useState("");
  const [locationName, setLocationName] = useState(CAMPUS_LOCATIONS[0].name);
  const [building, setBuilding] = useState(CAMPUS_LOCATIONS[0].building);
  const [selectedDayOffset, setSelectedDayOffset] = useState<number>(0);
  const [privateFact, setPrivateFact] = useState("");
  const [imagePath, setImagePath] = useState<string | undefined>();
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const dayChips = [
    { offset: -2, label: "2d ago" },
    { offset: -1, label: "Yesterday" },
    { offset: 0, label: "Today" },
    { offset: 1, label: "Custom" },
  ];

  const handleUpload = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const res = await uploadItemImage(file);
      setImagePath(res.image_path);
      setImagePreviewUrl(res.signed_url ?? URL.createObjectURL(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handleLocationChange = (name: string) => {
    setLocationName(name);
    const preset = CAMPUS_LOCATIONS.find((l) => l.name === name);
    if (preset) setBuilding(preset.building);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    const ts = new Date(Date.now() + Math.min(0, selectedDayOffset) * 24 * 3600 * 1000).toISOString();

    try {
      const res = await submitMutation.mutateAsync({
        payload: {
          report_type: reportType,
          title,
          description,
          category,
          brand: brand.trim() || undefined,
          color: color.trim() || undefined,
          distinguishing_features: privateFact.trim() ? [privateFact.trim()] : [],
          location_name: locationName,
          building,
          event_timestamp: ts,
          image_path: imagePath,
          private_verification_facts: privateFact.trim() ? [privateFact.trim()] : [],
        },
        localPreviewUrl: imagePreviewUrl,
      });

      setTitle("");
      setDescription("");
      setBrand("");
      setColor("");
      setPrivateFact("");
      setImagePath(undefined);
      setImagePreviewUrl(null);
      setSuccessMsg(`Case created! Found ${res.matches_found} match(es).`);
      onCreated?.(res.matches_found);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create case.");
    }
  };

  return (
    <div
      className={`bg-gradient-to-br from-[#F15B4C]/85 via-[#F15B4C]/70 to-[#E04B3D]/80 backdrop-blur-3xl border border-white/65 text-[#1E1C1A] rounded-[32px] shadow-[0_24px_70px_rgba(241,91,76,0.22),inset_0_1px_0_rgba(255,255,255,0.65)] ${
        compact ? "p-5 sm:p-6" : "p-6 sm:p-7"
      }`}
    >
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-extrabold tracking-tight text-[#141414]">
          Hey, Create new case
        </h2>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#141414]/85 text-white flex items-center justify-center hover:bg-[#141414] transition"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="inline-flex rounded-full bg-[#141414]/90 p-1">
          {(["lost", "found"] as const).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setReportType(type)}
              className={`px-4 py-1.5 rounded-full text-xs font-bold capitalize transition ${
                reportType === type ? "bg-[#FAD25A] text-[#141414]" : "text-white/80"
              }`}
            >
              {type === "lost" ? "Lost Item" : "Found Item"}
            </button>
          ))}
        </div>

        <div>
          <label className="block text-xs font-bold text-[#141414] mb-1">Case Title</label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Space Gray MacBook Air 13"
            className="w-full px-4 py-2.5 rounded-full bg-white/30 backdrop-blur-md border border-[#141414]/20 text-[#141414] placeholder:text-[#141414]/55 text-sm font-semibold focus:outline-none focus:border-[#141414]"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[#141414] mb-1">Case Details</label>
          <textarea
            required
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe stickers, scratches, sleeve, and exact area..."
            className="w-full px-4 py-2.5 rounded-2xl bg-white/30 backdrop-blur-md border border-[#141414]/20 text-[#141414] placeholder:text-[#141414]/55 text-sm font-medium focus:outline-none focus:border-[#141414]"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[#141414] mb-1">Event Date</label>
          <div className="bg-[#141414]/90 rounded-full p-1 flex items-center justify-between gap-1">
            {dayChips.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => setSelectedDayOffset(chip.offset)}
                className={`flex-1 py-1.5 rounded-full text-[11px] font-bold transition ${
                  selectedDayOffset === chip.offset
                    ? "bg-[#F15B4C] text-[#141414]"
                    : "bg-white/10 text-white/80 hover:text-white"
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#141414] mb-1">Category</label>
          <div className="flex flex-wrap gap-1.5">
            {ITEM_CATEGORIES.slice(0, 5).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1 rounded-full text-[11px] font-bold transition ${
                  category === cat
                    ? "bg-[#141414] text-[#FAD25A]"
                    : "bg-[#141414]/75 text-white hover:bg-[#141414]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <input
            type="text"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            placeholder="Brand (Apple...)"
            className="px-3.5 py-2 rounded-full bg-white/30 backdrop-blur-md border border-[#141414]/20 text-[#141414] placeholder:text-[#141414]/55 text-xs font-semibold focus:outline-none focus:border-[#141414]"
          />
          <input
            type="text"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            placeholder="Color (Gray...)"
            className="px-3.5 py-2 rounded-full bg-white/30 backdrop-blur-md border border-[#141414]/20 text-[#141414] placeholder:text-[#141414]/55 text-xs font-semibold focus:outline-none focus:border-[#141414]"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <select
            value={locationName}
            onChange={(e) => handleLocationChange(e.target.value)}
            className="px-3.5 py-2 rounded-full bg-white/35 border border-[#141414]/20 text-[#141414] text-xs font-semibold focus:outline-none"
          >
            {CAMPUS_LOCATIONS.map((l) => (
              <option key={l.name} value={l.name}>
                {l.building}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={privateFact}
            onChange={(e) => setPrivateFact(e.target.value)}
            placeholder="Private fact (wallpaper)"
            className="px-3.5 py-2 rounded-full bg-white/30 backdrop-blur-md border border-[#141414]/20 text-[#141414] placeholder:text-[#141414]/55 text-xs font-semibold focus:outline-none focus:border-[#141414]"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[#141414] mb-1">Attachment</label>
          <div className="grid grid-cols-3 gap-2">
            <div className="h-14 rounded-2xl border border-[#141414]/20 bg-white/35 backdrop-blur-md flex flex-col items-center justify-center p-1.5">
              <FileText className="w-4 h-4 text-[#141414]" />
              <span className="text-[10px] font-bold mt-0.5 truncate max-w-full">{category}</span>
            </div>
            {imagePreviewUrl ? (
              <div className="h-14 rounded-2xl border border-white/60 overflow-hidden">
                <img src={imagePreviewUrl} alt="Upload" className="w-full h-full object-cover" />
              </div>
            ) : (
              <div className="h-14 rounded-2xl border border-[#141414]/20 bg-white/25 backdrop-blur-md flex items-center justify-center text-[10px] font-bold text-[#141414]/80">
                CLIP 512-d
              </div>
            )}
            <label className="h-14 rounded-2xl border border-dashed border-[#141414]/35 bg-white/25 hover:bg-white/40 backdrop-blur-md flex flex-col items-center justify-center cursor-pointer transition">
              {uploading ? (
                <span className="text-[10px] font-bold">Uploading...</span>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5 text-[#141414]" />
                  <span className="text-[10px] font-bold flex items-center gap-1">
                    <ImagePlus className="w-3 h-3" /> Photo
                  </span>
                </>
              )}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handleUpload(e.target.files?.[0] ?? null)}
              />
            </label>
          </div>
        </div>

        {error && (
          <div className="px-4 py-2 rounded-2xl bg-[#141414] text-[#FAD25A] text-xs font-semibold">
            {error}
          </div>
        )}
        {successMsg && (
          <div className="px-4 py-2 rounded-2xl bg-[#CCE86D] text-[#141414] text-xs font-bold">
            {successMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={submitMutation.isPending || uploading}
          className="w-full py-3.5 rounded-full bg-[#141414] hover:bg-black text-white text-sm font-bold shadow-lg transition disabled:opacity-60"
        >
          {submitMutation.isPending ? "Running Detective AI..." : "Create case report"}
        </button>
      </form>
    </div>
  );
};
