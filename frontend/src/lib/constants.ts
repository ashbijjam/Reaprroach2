export const ITEM_CATEGORIES = [
  "Electronics",
  "ID & Cards",
  "Wallets & Bags",
  "Books & Notes",
  "Keys",
  "Accessories",
  "Clothing",
  "Other",
] as const;

export interface CampusLocationPreset {
  name: string;
  building: string;
  latitude: number;
  longitude: number;
}

export const CAMPUS_LOCATIONS: CampusLocationPreset[] = [
  {
    name: "Central Library — Main Lobby & Security Desk",
    building: "Central Library",
    latitude: 37.4275,
    longitude: -122.1697,
  },
  {
    name: "Student Union — Dining Hall & Study Lounge",
    building: "Student Union",
    latitude: 37.4241,
    longitude: -122.1704,
  },
  {
    name: "Engineering Quad — Gates Hall Atrium",
    building: "Gates Hall",
    latitude: 37.4301,
    longitude: -122.1733,
  },
  {
    name: "Science & Lecture Complex — Room 101 Corridor",
    building: "Science Complex",
    latitude: 37.4284,
    longitude: -122.1719,
  },
  {
    name: "Recreation & Wellness Center — Front Desk",
    building: "Recreation Center",
    latitude: 37.4229,
    longitude: -122.1665,
  },
  {
    name: "Campus Transit Hub — Shuttle Stop B",
    building: "Transit Hub",
    latitude: 37.4256,
    longitude: -122.1649,
  },
];
