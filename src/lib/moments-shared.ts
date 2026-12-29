export type MomentSender = "201" | "202";
export type MomentFilterId = "vintage" | "gold" | "flash90s" | "bw" | "original";

export type MomentPhoto = {
  id: string;
  sender: MomentSender;
  guestName: string;
  filter: MomentFilterId;
  caption?: string;
  src: string;
  downloadUrl: string;
  storage: "cloudinary" | "db";
  publicId?: string;
  size?: number;
  width?: number;
  height?: number;
  createdAt: string;
};

export type MomentFilterPreset = {
  id: MomentFilterId;
  label: string;
  css: string;
  grain: number;
  vignette: number;
  lightLeak?: boolean;
};

export const MOMENT_FILTERS: MomentFilterPreset[] = [
  {
    id: "vintage",
    label: "Warm Film",
    css: "contrast(1.06) saturate(1.12) sepia(0.22) brightness(1.03)",
    grain: 0.08,
    vignette: 0.36,
    lightLeak: true,
  },
  {
    id: "gold",
    label: "Museum Gold",
    css: "contrast(1.1) saturate(0.96) sepia(0.32) brightness(0.98)",
    grain: 0.07,
    vignette: 0.44,
  },
  {
    id: "flash90s",
    label: "90s Flash",
    css: "contrast(1.18) saturate(1.22) sepia(0.08) brightness(1.05)",
    grain: 0.1,
    vignette: 0.28,
    lightLeak: true,
  },
  {
    id: "bw",
    label: "Classic B&W",
    css: "grayscale(1) contrast(1.16) brightness(1.02)",
    grain: 0.09,
    vignette: 0.4,
  },
  {
    id: "original",
    label: "Original",
    css: "none",
    grain: 0,
    vignette: 0,
  },
];

export const MOMENT_FILTER_MAP = new Map<MomentFilterId, MomentFilterPreset>(
  MOMENT_FILTERS.map((f) => [f.id, f]),
);

export const SENDER_EVENT_INFO: Record<
  MomentSender,
  { code: MomentSender; label: string; venue: string; dateStamp: string; dateLabel: string }
> = {
  "201": {
    code: "201",
    label: "Burni Bius",
    venue: "Ngunduh Mantu · Angga & Isra",
    dateStamp: "30 • 01 • 2027",
    dateLabel: "Sabtu, 30 Januari 2027",
  },
  "202": {
    code: "202",
    label: "Lhokseumawe",
    venue: "Akad & Resepsi · Isra & Angga",
    dateStamp: "23 • 01 • 2027",
    dateLabel: "Sabtu, 23 Januari 2027",
  },
};
