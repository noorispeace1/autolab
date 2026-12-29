export type ZoneType = "DIVISION" | "CUSTOM";

export interface ZoneDefinition {
  _id: string;
  name: string;
  bnName: string;
  code: string;
  districts: string;
  /** Additional spelling aliases matched during auto-detection (not duplicated in UI display). */
  aliases: string[];
  deliveryCharge: number;
  type: "DIVISION";
  isDefault: boolean;
  isActive: boolean;
}

/**
 * Authoritative list of the 8 administrative divisions of Bangladesh
 * with all 64 districts and common spelling aliases for address matching.
 */
export const BANGLADESH_DIVISION_ZONES: readonly ZoneDefinition[] = [
  {
    _id: "div-dhaka",
    name: "Dhaka Division",
    bnName: "ঢাকা বিভাগ",
    code: "DIV-DHK",
    districts:
      "Dhaka, Faridpur, Gazipur, Gopalganj, Kishoreganj, Madaripur, Manikganj, Munshiganj, Narayanganj, Narsingdi, Rajbari, Shariatpur, Tangail",
    aliases: ["dhaka", "daca", "narayangonj", "narsingdhi", "gopalgunj", "munshigunj", "ঢাকা", "গাজীপুর", "নারায়ণগঞ্জ", "টাঙ্গাইল", "ফরিদপুর", "নরসিংদী", "কিশোরগঞ্জ", "মানিকগঞ্জ", "মুন্সীগঞ্জ", "গোপালগঞ্জ", "মাদারীপুর", "রাজবাড়ী", "শরীয়তপুর"],
    deliveryCharge: 60,
    type: "DIVISION",
    isDefault: true,
    isActive: true,
  },
  {
    _id: "div-chattogram",
    name: "Chattogram Division",
    bnName: "চট্টগ্রাম বিভাগ",
    code: "DIV-CTG",
    districts:
      "Chattogram, Bandarban, Brahmanbaria, Chandpur, Cox's Bazar, Cumilla, Feni, Khagrachhari, Lakshmipur, Noakhali, Rangamati",
    aliases: ["chittagong", "ctg", "comilla", "coxs bazar", "cox bazar", "khagrachari", "laxmipur", "b baria", "b.baria", "চট্টগ্রাম", "কুমিল্লা", "কক্সবাজার", "ফেনী", "নোয়াখালী", "ব্রাহ্মণবাড়িয়া", "চাঁদপুর", "লক্ষ্মীপুর", "বান্দরবান", "রাঙ্গামাটি", "খাগড়াছড়ি"],
    deliveryCharge: 120,
    type: "DIVISION",
    isDefault: false,
    isActive: true,
  },
  {
    _id: "div-rajshahi",
    name: "Rajshahi Division",
    bnName: "রাজশাহী বিভাগ",
    code: "DIV-RAJ",
    districts:
      "Rajshahi, Bogura, Chapainawabganj, Joypurhat, Naogaon, Natore, Pabna, Sirajganj",
    aliases: ["bogra", "chapai nawabganj", "nawabganj", "sirajgonj", "রাজশাহী", "বগুড়া", "পাবনা", "সিরাজগঞ্জ", "নাটোর", "নওগাঁ", "জয়পুরহাট", "চাঁপাইনবাবগঞ্জ"],
    deliveryCharge: 120,
    type: "DIVISION",
    isDefault: false,
    isActive: true,
  },
  {
    _id: "div-khulna",
    name: "Khulna Division",
    bnName: "খুলনা বিভাগ",
    code: "DIV-KHL",
    districts:
      "Khulna, Bagerhat, Chuadanga, Jashore, Jhenaidah, Kushtia, Magura, Meherpur, Narail, Satkhira",
    aliases: ["jessore", "jhenidah", "kustia", "khulna", "খুলনা", "যশোর", "সাতক্ষীরা", "কুষ্টিয়া", "ঝিনাইদহ", "বাগেরহাট", "চুয়াডাঙ্গা", "মাগুরা", "মেহেরপুর", "নড়াইল"],
    deliveryCharge: 80,
    type: "DIVISION",
    isDefault: false,
    isActive: true,
  },
  {
    _id: "div-barishal",
    name: "Barishal Division",
    bnName: "বরিশাল বিভাগ",
    code: "DIV-BAR",
    districts:
      "Barishal, Barguna, Bhola, Jhalokati, Patuakhali, Pirojpur",
    aliases: ["barisal", "jhalakati", "jhalokathi", "বরিশাল", "বরগুনা", "ভোলা", "ঝালকাঠি", "পটুয়াখালী", "পিরোজপুর"],
    deliveryCharge: 130,
    type: "DIVISION",
    isDefault: false,
    isActive: true,
  },
  {
    _id: "div-sylhet",
    name: "Sylhet Division",
    bnName: "সিলেট বিভাগ",
    code: "DIV-SYL",
    districts: "Sylhet, Habiganj, Moulvibazar, Sunamganj",
    aliases: ["moulovi bazar", "maulvibazar", "hobiganj", "sunamgonj", "সিলেট", "হবিগঞ্জ", "মৌলভীবাজার", "সুনামগঞ্জ"],
    deliveryCharge: 130,
    type: "DIVISION",
    isDefault: false,
    isActive: true,
  },
  {
    _id: "div-rangpur",
    name: "Rangpur Division",
    bnName: "রংপুর বিভাগ",
    code: "DIV-RNG",
    districts:
      "Rangpur, Dinajpur, Gaibandha, Kurigram, Lalmonirhat, Nilphamari, Panchagarh, Thakurgaon",
    aliases: ["dinajpur", "thakurgoan", "রংপুর", "দিনাজপুর", "গাইবান্ধা", "কুড়িগ্রাম", "লালমনিরহাট", "নীলফামারী", "পঞ্চগড়", "ঠাকুরগাঁও"],
    deliveryCharge: 130,
    type: "DIVISION",
    isDefault: false,
    isActive: true,
  },
  {
    _id: "div-mymensingh",
    name: "Mymensingh Division",
    bnName: "ময়মনসিংহ বিভাগ",
    code: "DIV-MYM",
    districts: "Mymensingh, Jamalpur, Netrokona, Sherpur",
    aliases: ["mymensing", "netrakona", "ময়মনসিংহ", "জামালপুর", "নেত্রকোণা", "শেরপুর"],
    deliveryCharge: 110,
    type: "DIVISION",
    isDefault: false,
    isActive: true,
  },
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchesKeyword(haystack: string, keyword: string): boolean {
  const kw = keyword.trim().toLowerCase();
  if (!kw) return false;
  // Use word boundaries for pure ASCII tokens to avoid false positives (e.g. "feni" inside another word)
  if (/^[a-z0-9.\s']+$/i.test(kw)) {
    const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegex(kw)}([^a-z0-9]|$)`, "i");
    return pattern.test(haystack);
  }
  return haystack.includes(kw);
}

export interface ResolvableZone {
  _id: string;
  name: string;
  bnName?: string;
  code: string;
  districts: string;
  aliases?: string[];
  deliveryCharge: number;
  type?: ZoneType;
  isDefault?: boolean;
  isActive: boolean;
}

const DIVISION_ALIAS_MAP = new Map<string, string[]>(
  BANGLADESH_DIVISION_ZONES.map((d) => [d.code, [...d.aliases]])
);

export function resolveZoneFromAddress<T extends ResolvableZone>(
  address: string,
  zones: readonly T[]
): T | null {
  const normalized = address.trim().toLowerCase();
  if (!normalized) return null;

  // Prefer active custom zones first (more specific), then Bangladesh divisions
  const ordered = [
    ...zones.filter((z) => z.isActive && z.type === "CUSTOM"),
    ...zones.filter((z) => z.isActive && z.type !== "CUSTOM"),
  ];

  for (const zone of ordered) {
    const districtTokens = zone.districts
      .split(",")
      .map((d) => d.trim().toLowerCase())
      .filter(Boolean);
    const aliases =
      zone.aliases && zone.aliases.length > 0
        ? zone.aliases
        : (DIVISION_ALIAS_MAP.get(zone.code) ?? []);
    const nameTokens = [zone.name, zone.bnName || ""].filter(Boolean);

    if (
      districtTokens.some((token) => matchesKeyword(normalized, token)) ||
      aliases.some((alias) => matchesKeyword(normalized, alias)) ||
      nameTokens.some((token) => matchesKeyword(normalized, token))
    ) {
      return zone;
    }
  }

  return null;
}
