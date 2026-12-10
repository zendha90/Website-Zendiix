import Papa from "papaparse";

export interface DsHppItem {
  id: string;
  namaProduk: string;
  hargaBeli: number;
  kategori?: string;
}

// Data awal diambil dari CSV Softlens & Aksesoris (kolom Nama Produk & Harga Beli)
export const DEFAULT_DS_HPP_CATALOG: DsHppItem[] = [
  // Softlens (28 item)
  { id: "ds-sl-1", namaProduk: "Avenue", hargaBeli: 75000, kategori: "Softlens" },
  { id: "ds-sl-2", namaProduk: "Cosplay", hargaBeli: 53000, kategori: "Softlens" },
  { id: "ds-sl-3", namaProduk: "Dolly Eye Glamour", hargaBeli: 91000, kategori: "Softlens" },
  { id: "ds-sl-4", namaProduk: "Dreamcolor", hargaBeli: 51000, kategori: "Softlens" },
  { id: "ds-sl-5", namaProduk: "Elamis", hargaBeli: 34000, kategori: "Softlens" },
  { id: "ds-sl-6", namaProduk: "EOS", hargaBeli: 54000, kategori: "Softlens" },
  { id: "ds-sl-7", namaProduk: "EYESM", hargaBeli: 40000, kategori: "Softlens" },
  { id: "ds-sl-8", namaProduk: "Kitty Kawaii", hargaBeli: 54000, kategori: "Softlens" },
  { id: "ds-sl-9", namaProduk: "KPOP", hargaBeli: 24000, kategori: "Softlens" },
  { id: "ds-sl-10", namaProduk: "Living Color", hargaBeli: 25000, kategori: "Softlens" },
  { id: "ds-sl-11", namaProduk: "Luxury Dubai", hargaBeli: 54000, kategori: "Softlens" },
  { id: "ds-sl-12", namaProduk: "Macaron", hargaBeli: 26000, kategori: "Softlens" },
  { id: "ds-sl-13", namaProduk: "New More Dubai", hargaBeli: 26000, kategori: "Softlens" },
  { id: "ds-sl-14", namaProduk: "Newbluk", hargaBeli: 26000, kategori: "Softlens" },
  { id: "ds-sl-15", namaProduk: "Princess", hargaBeli: 75000, kategori: "Softlens" },
  { id: "ds-sl-16", namaProduk: "Puffy", hargaBeli: 54000, kategori: "Softlens" },
  { id: "ds-sl-17", namaProduk: "Scelera", hargaBeli: 96000, kategori: "Softlens" },
  { id: "ds-sl-18", namaProduk: "Sisse Lens", hargaBeli: 30000, kategori: "Softlens" },
  { id: "ds-sl-19", namaProduk: "Spanish", hargaBeli: 23000, kategori: "Softlens" },
  { id: "ds-sl-20", namaProduk: "Super Angel", hargaBeli: 66000, kategori: "Softlens" },
  { id: "ds-sl-21", namaProduk: "Super Yogurt", hargaBeli: 71000, kategori: "Softlens" },
  { id: "ds-sl-22", namaProduk: "Top Gel", hargaBeli: 33000, kategori: "Softlens" },
  { id: "ds-sl-23", namaProduk: "Trapezium", hargaBeli: 25000, kategori: "Softlens" },
  { id: "ds-sl-24", namaProduk: "Veronica", hargaBeli: 62000, kategori: "Softlens" },
  { id: "ds-sl-25", namaProduk: "X2 Clear", hargaBeli: 50000, kategori: "Softlens" },
  { id: "ds-sl-26", namaProduk: "X2 Ice No.8", hargaBeli: 38000, kategori: "Softlens" },
  { id: "ds-sl-27", namaProduk: "X2 Russian Velvet", hargaBeli: 24000, kategori: "Softlens" },
  { id: "ds-sl-28", namaProduk: "Princess I-Reborn", hargaBeli: 90000, kategori: "Softlens" },

  // Aksesoris (27 item)
  { id: "ds-ak-1", namaProduk: "A+ 10ml", hargaBeli: 16000, kategori: "Aksesoris" },
  { id: "ds-ak-2", namaProduk: "Alat Pasang Softlens", hargaBeli: 8000, kategori: "Aksesoris" },
  { id: "ds-ak-3", namaProduk: "Alat Pasang Softlens Transparant", hargaBeli: 25000, kategori: "Aksesoris" },
  { id: "ds-ak-4", namaProduk: "Be Seen 60ml", hargaBeli: 10000, kategori: "Aksesoris" },
  { id: "ds-ak-5", namaProduk: "Bio True 300ml", hargaBeli: 44000, kategori: "Aksesoris" },
  { id: "ds-ak-6", namaProduk: "Bio True 60ml", hargaBeli: 33000, kategori: "Aksesoris" },
  { id: "ds-ak-7", namaProduk: "Fresh Comfort 15ml", hargaBeli: 21000, kategori: "Aksesoris" },
  { id: "ds-ak-8", namaProduk: "Freshkon 10ml", hargaBeli: 13000, kategori: "Aksesoris" },
  { id: "ds-ak-9", namaProduk: "Getfresh 60ml", hargaBeli: 6000, kategori: "Aksesoris" },
  { id: "ds-ak-10", namaProduk: "Lenscase 3in1", hargaBeli: 13000, kategori: "Aksesoris" },
  { id: "ds-ak-11", namaProduk: "O2 15ml", hargaBeli: 19000, kategori: "Aksesoris" },
  { id: "ds-ak-12", namaProduk: "Pencuci Softlens Manual", hargaBeli: 8000, kategori: "Aksesoris" },
  { id: "ds-ak-13", namaProduk: "Pencuci Softlens Otomatis", hargaBeli: 22500, kategori: "Aksesoris" },
  { id: "ds-ak-14", namaProduk: "Pinset", hargaBeli: 3000, kategori: "Aksesoris" },
  { id: "ds-ak-15", namaProduk: "Polylab 60ml", hargaBeli: 14000, kategori: "Aksesoris" },
  { id: "ds-ak-16", namaProduk: "Renu Fresh 355ml", hargaBeli: 45000, kategori: "Aksesoris" },
  { id: "ds-ak-17", namaProduk: "Renu Fresh 60ml", hargaBeli: 29000, kategori: "Aksesoris" },
  { id: "ds-ak-18", namaProduk: "Travel Kit Hologram", hargaBeli: 14000, kategori: "Aksesoris" },
  { id: "ds-ak-19", namaProduk: "Travel Kit Kapsul", hargaBeli: 7000, kategori: "Aksesoris" },
  { id: "ds-ak-20", namaProduk: "Travel Kit Karakter", hargaBeli: 11000, kategori: "Aksesoris" },
  { id: "ds-ak-21", namaProduk: "Travel Kit Mini 3d", hargaBeli: 8000, kategori: "Aksesoris" },
  { id: "ds-ak-22", namaProduk: "Travel Kit Mini Karakter", hargaBeli: 4000, kategori: "Aksesoris" },
  { id: "ds-ak-23", namaProduk: "Travel Kit Transparant", hargaBeli: 5000, kategori: "Aksesoris" },
  { id: "ds-ak-24", namaProduk: "Travel Kit Transparant 2in1", hargaBeli: 12000, kategori: "Aksesoris" },
  { id: "ds-ak-25", namaProduk: "X2 Comfort 60ml", hargaBeli: 8000, kategori: "Aksesoris" },
  { id: "ds-ak-26", namaProduk: "X2 Contact Drops 15ml", hargaBeli: 16500, kategori: "Aksesoris" },
  { id: "ds-ak-27", namaProduk: "X2 SOL-8 60ml", hargaBeli: 6000, kategori: "Aksesoris" },
];

export function parseDsHppPrice(val: any): number {
  if (typeof val === "number") return isNaN(val) ? 0 : val;
  if (!val) return 0;
  let str = String(val).replace(/Rp/gi, "").replace(/\s+/g, "").trim();
  // Hapus desimal trailing .00 atau ,00
  str = str.replace(/[.,]00$/, "");
  // Format ribuan koma (contoh: 75,000 atau 22,500) -> hapus koma
  str = str.replace(/,(\d{3})\b/g, "$1");
  // Format ribuan titik (contoh: 75.000 atau 22.500) -> hapus titik
  str = str.replace(/\.(\d{3})\b/g, "$1");
  // Sisakan digit dan titik desimal jika masih ada
  str = str.replace(/,/g, ".").replace(/[^0-9.]/g, "");
  const num = Number(str);
  return isNaN(num) ? 0 : num;
}

export function parseDsHppCsvText(csvText: string, defaultKategori = "Lainnya"): DsHppItem[] {
  const parsed = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: true,
  });

  if (!parsed.data || parsed.data.length === 0) return [];

  const items: DsHppItem[] = [];
  parsed.data.forEach((row, idx) => {
    const keys = Object.keys(row);
    const nameKey =
      keys.find((k) => k.trim().toLowerCase() === "nama produk") ||
      keys.find((k) => k.trim().toLowerCase().includes("nama")) ||
      keys[0];
    const priceKey =
      keys.find((k) => k.trim().toLowerCase() === "harga beli") ||
      keys.find((k) => k.trim().toLowerCase().includes("harga beli")) ||
      keys.find((k) => k.trim().toLowerCase() === "hpp");

    const namaProduk = nameKey ? String(row[nameKey] || "").trim() : "";
    const hargaBeli = priceKey ? parseDsHppPrice(row[priceKey]) : 0;

    if (namaProduk && hargaBeli > 0) {
      const lower = namaProduk.toLowerCase();
      const autoKat =
        /\d+\s*ml\b|alat|pinset|pencuci|lenscase|travel kit/i.test(lower)
          ? "Aksesoris"
          : defaultKategori;
      items.push({
        id: `ds-csv-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
        namaProduk,
        hargaBeli,
        kategori: autoKat,
      });
    }
  });

  return items;
}

function normalizeDsPhrase(raw: string): string {
  if (!raw) return "";
  let s = raw
    .toLowerCase()
    .replace(/[\r\n\t]+/g, " ")
    // Normalisasi ukuran ml agar konsisten (300 ml -> 300ml)
    .replace(/(\d+)\s+ml\b/g, "$1ml")
    // Normalisasi pola umum nama produk & singkatan
    .replace(/\bi\s*[-_]?\s*reborn\b/g, "ireborn")
    .replace(/\b2\s*in\s*1\b/g, "2in1")
    .replace(/\b3\s*in\s*1\b/g, "3in1")
    .replace(/\b3\s*d\b/g, "3d")
    .replace(/\bsol\s*[-_]?\s*8\b/g, "sol8")
    .replace(/\bno\.?\s*8\b/g, "no8")
    .replace(/\bk\s*[-_]?\s*pop\b/g, "kpop")
    .replace(/\bre\s*[-_]?\s*nu\s+(?!fresh\b)(\d+\s*ml)\b/g, "renu fresh $1")
    .replace(/\bre\s*[-_]?\s*nu\b/g, "renu")
    .replace(/\bbio\s*[-_]?\s*true\b/g, "biotrue")
    .replace(/\bbe\s*[-_]?\s*seen\b/g, "beseen")
    .replace(/\bget\s*[-_]?\s*fresh\b/g, "getfresh")
    .replace(/\bpoly\s*[-_]?\s*lab\b/g, "polylab")
    .replace(/\bfresh\s*[-_]?\s*kon\b/g, "freshkon")
    .replace(/\bdream\s*[-_]?\s*color\b/g, "dreamcolor")
    .replace(/\bliving\s*[-_]?\s*color\b/g, "livingcolor")
    .replace(/\btop\s*[-_]?\s*gel\b/g, "topgel")
    .replace(/\bkitty\s*[-_]?\s*kawaii\b/g, "kitty kawaii")
    .replace(/\bnew\s*[-_]?\s*bluk\b/g, "newbluk")
    .replace(/\bnmd\b/g, "new more dubai")
    .replace(/(?<!\bprincess\s+)\bi\s*[-_]?\s*reborn\b/g, "princess ireborn")
    .replace(/\bsclera\b/g, "scelera")
    .replace(/\beyes\s*m\b/g, "eyesm")
    .replace(/\bcontacts?\b/g, "contact")
    .replace(/\bdrops?\b/g, "drops")
    .replace(/\blenses\b/g, "lens")
    .replace(/\bcolours?\b|\bcolors?\b/g, "color")
    .replace(/\btransparent\b|\btransparan\b/g, "transparant")
    .replace(/\bcharacter\b/g, "karakter")
    .replace(/\bcapsules?\b/g, "kapsul")
    .replace(/\blens\s*case\b/g, "lenscase")
    .replace(/\balat\s+pakai\s+softlens\b/g, "alat pasang softlens")
    .replace(/\bpencuci\s+manual\b/g, "pencuci softlens manual")
    .replace(/\bpencuci\s+otomatis\b/g, "pencuci softlens otomatis")
    .replace(/\bo2\s+comfort\s+drops\s+(\d+\s*ml)\b/g, "o2 $1")
    .replace(/(?<!\bx2\s+)\brussian\s+velvet\b/g, "x2 russian velvet")
    .replace(/\bsoftlen\b|\bsoflens\b|\bsoflen\b|\bsoftlenss\b/g, "softlens")
    .replace(/\ba\s*\+/g, "a+");

  // Sisakan alfanumerik dan '+' (untuk A+)
  s = s.replace(/[^a-z0-9+]+/g, " ").replace(/\s+/g, " ").trim();
  return s;
}

function getMlValues(str: string): number[] {
  const matches = [...str.toLowerCase().matchAll(/(\d+)\s*ml\b/g)];
  return matches.map((m) => parseInt(m[1], 10));
}

export interface DsHppMatchResult {
  item: DsHppItem;
  confidence: "exact" | "smart";
}

export function findSmartDsHppMatch(
  namaProduk: string,
  catalog: DsHppItem[]
): DsHppMatchResult | null {
  if (!namaProduk || !namaProduk.trim() || !catalog || catalog.length === 0) {
    return null;
  }

  const rawLower = namaProduk.toLowerCase().trim();
  const normInput = normalizeDsPhrase(namaProduk);
  if (!normInput) return null;

  const compactInput = normInput.replace(/[^a-z0-9+]/g, "");
  const inputTokens = normInput.split(" ").filter(Boolean);
  const inputTokenSet = new Set(inputTokens);
  const inputMls = getMlValues(namaProduk);

  // 1. Exact case-insensitive match
  const exactRaw = catalog.find(
    (c) => c.namaProduk.trim().toLowerCase() === rawLower
  );
  if (exactRaw) return { item: exactRaw, confidence: "exact" };

  // 2. Normalized exact / slug match
  const exactNorm = catalog.find((c) => {
    const nc = normalizeDsPhrase(c.namaProduk);
    const sc = nc.replace(/[^a-z0-9+]/g, "");
    return nc === normInput || (sc.length >= 3 && sc === compactInput);
  });
  if (exactNorm) return { item: exactNorm, confidence: "exact" };

  // 3. Smart weighted scoring across all catalog items
  let bestItem: DsHppItem | null = null;
  let bestScore = 0;

  for (const item of catalog) {
    const normCand = normalizeDsPhrase(item.namaProduk);
    if (!normCand) continue;
    const compactCand = normCand.replace(/[^a-z0-9+]/g, "");
    const candTokens = normCand.split(" ").filter(Boolean);
    const candMls = getMlValues(item.namaProduk);

    // Volume Guard: jika kedua pihak mencantumkan ml (misal 300ml vs 60ml), harus cocok
    if (inputMls.length > 0 && candMls.length > 0) {
      const mlAligned = candMls.some((m) => inputMls.includes(m));
      if (!mlAligned) continue;
    }

    // Hitung kecocokan token
    let matchedTokens = 0;
    for (const ct of candTokens) {
      if (inputTokenSet.has(ct)) {
        matchedTokens += 1;
      } else if (ct.length >= 4) {
        const partial = inputTokens.some(
          (it) => it.length >= 4 && (it.includes(ct) || ct.includes(it))
        );
        if (partial) matchedTokens += 0.85;
      }
    }

    const coverage = matchedTokens / candTokens.length;

    // Cek phrase containment (whole word boundary) atau compact containment (untuk kata >= 4 char)
    const escapedNorm = normCand.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const phraseRegex = new RegExp(`(^|\\s)${escapedNorm}(\\s|$)`, "i");
    const hasPhraseMatch = phraseRegex.test(normInput);
    const hasCompactMatch =
      compactCand.length >= 4 && compactInput.includes(compactCand);

    // Wajib cocok persis untuk token pendek (<= 3 huruf seperti EOS, O2, A+, X2) agar tidak salah tangkap,
    // sementara token panjang (>= 4 huruf) boleh memakai partial match selama coverage >= 0.75
    const shortNonMlTokens = candTokens.filter((t) => t.length <= 3 && !/^\d+ml$/.test(t));
    if (!hasPhraseMatch && !hasCompactMatch) {
      if (candTokens.length === 1) {
        if (candTokens[0].length <= 3) {
          if (!inputTokenSet.has(candTokens[0])) continue;
        } else if (coverage < 0.85) {
          continue;
        }
      } else {
        const allShortTokensMatched = shortNonMlTokens.every((t) => inputTokenSet.has(t));
        if (!allShortTokensMatched) {
          continue;
        }
        // Pengecualian untuk produk cairan dengan token pendek + ml seperti "A+ 10ml" / "O2 15ml" saat user tidak menulis ml
        const nonMlTokens = candTokens.filter((t) => !/^\d+ml$/.test(t));
        const nonMlMatched = nonMlTokens.length > 0 && nonMlTokens.every((t) => inputTokenSet.has(t));
        if (coverage < 0.75 && !(nonMlMatched && inputMls.length === 0)) {
          continue;
        }
      }
    }

    let score = 0;
    if (hasPhraseMatch) score += 1000;
    else if (hasCompactMatch) score += 900;

    score += coverage * 500;
    score += matchedTokens * 120;
    score += candTokens.length * 40;
    score += compactCand.length * 3;

    // Bonus jika ml persis cocok
    if (inputMls.length > 0 && candMls.length > 0 && candMls.some((m) => inputMls.includes(m))) {
      score += 200;
    }

    if (score > bestScore) {
      bestScore = score;
      bestItem = item;
    }
  }

  if (!bestItem || bestScore < 400) return null;

  return {
    item: bestItem,
    confidence: bestScore >= 1400 ? "exact" : "smart",
  };
}

export interface DsHppMatchedEntry {
  item: DsHppItem;
  qty: number;
  subtotal: number;
  hasExplicitQty: boolean;
  rawSegment: string;
  confidence: "exact" | "smart";
}

export interface DsHppAnalysisResult {
  items: DsHppMatchedEntry[];
  groupedItems: { item: DsHppItem; qty: number; subtotal: number }[];
  totalHpp: number;
  totalQty: number;
  unitHpp: number;
  hasMultipleItems: boolean;
  hasExplicitQty: boolean;
  unmatchedSegments: string[];
}

const X2_BRAND_FOLLOWERS = /^(clear|ice|russian|comfort|contacts?|drops?|sol\s*[-_]?\s*8|sol|macaron|sanso|bio|baby|piccadilly|glam|exoticon)\b/i;

const DS_UNIT_PATTERN =
  "pasang|psg|psng|pair|pairs|botol|btl|btol|bottle|bottles|pcs|pc|piece|pieces|box|boxes|kotak|ktk|dus|kardus|dos|pack|pak|packs|bungkus|bks|bkus|bgks|set|sets|unit|units|buah|bh|biji|bj|tube|cup|cups|sachet|sct|sch|strip|vial|ampul|lusin|lsn|kaleng|klg|jar|pouch|lembar|lbr|roll|rol|x|×";

function extractQtyAndCleanSegment(rawSeg: string): {
  cleaned: string;
  qty: number;
  hasExplicitQty: boolean;
} {
  let s = rawSeg.trim();
  // Hapus prefix bullet / numbering daftar seperti "1. ", "2) ", "- ", "• "
  s = s.replace(/^\s*(?:\d+[.)]\s+|[•\*✅☑️]\s*|-\s+)/, "").trim();

  let qty = 1;
  let hasExplicitQty = false;

  // 1. Cek suffix dalam kurung: "(x2)", "(2x)", "(2 psg)", "(2 pcs)", "(qty: 2)" (hati-hati jangan tangkap (-2.00))
  const parenQtyRegex = new RegExp(
    `\\(\\s*(?:(?:x|×|qty\\s*:?)\\s*(\\d{1,3})|(\\d{1,3})\\s*(?:${DS_UNIT_PATTERN}))\\s*\\)\\s*$`,
    "i"
  );
  const parenMatch = s.match(parenQtyRegex);
  if (parenMatch) {
    const parsed = parseInt(parenMatch[1] || parenMatch[2], 10);
    if (!isNaN(parsed) && parsed > 0) {
      qty = parsed;
      hasExplicitQty = true;
      s = s.slice(0, parenMatch.index).trim();
    }
  }

  // 2. Cek suffix di akhir teks tanpa kurung: "x2", "×2", "2x", "2 psg", "2 botol", "2 pcs", "2 set", "qty: 2"
  if (!hasExplicitQty) {
    const endXMatch = s.match(/(?:^|\s)(?:x|×|qty\s*:?)\s*(\d{1,3})\s*$/i);
    const endUnitMatch = s.match(
      new RegExp(`\\s+(\\d{1,3})\\s*(?:${DS_UNIT_PATTERN})\\s*$`, "i")
    );
    if (endXMatch) {
      const parsed = parseInt(endXMatch[1], 10);
      if (!isNaN(parsed) && parsed > 0) {
        qty = parsed;
        hasExplicitQty = true;
        s = s.slice(0, endXMatch.index).trim();
      }
    } else if (endUnitMatch) {
      const parsed = parseInt(endUnitMatch[1], 10);
      if (!isNaN(parsed) && parsed > 0) {
        qty = parsed;
        hasExplicitQty = true;
        s = s.slice(0, endUnitMatch.index).trim();
      }
    }
  }

  // 3. Cek prefix di awal teks: "2x ...", "1psg ...", "2 botol ...", "1set ...", "1pack ...", "x2 ..." (kecuali merek "X2 Clear", "X2 Contacts", dll)
  if (!hasExplicitQty) {
    const prefixQtyPrefix = s.match(
      new RegExp(
        `^qty\\s*:?\\s*(\\d{1,3})\\s*(?:${DS_UNIT_PATTERN})?(?:\\s+|[:\\-–]\\s*)(.+)$`,
        "i"
      )
    );
    const prefixNumUnit = s.match(
      new RegExp(`^(\\d{1,3})\\s*(?:${DS_UNIT_PATTERN})(?:\\s+|[:\\-–]\\s*)(.+)$`, "i")
    );
    const prefixXNum = s.match(/^[x×]\s*(\d{1,3})(?:\s+|[:\-–]\s*)(.+)$/i);
    const prefixBareNum = s.match(/^(\d{1,2})\s+(?=[a-zA-Z\[])(.+)$/);

    if (prefixQtyPrefix) {
      const parsed = parseInt(prefixQtyPrefix[1], 10);
      if (!isNaN(parsed) && parsed > 0) {
        qty = parsed;
        hasExplicitQty = true;
        s = prefixQtyPrefix[2].trim();
      }
    } else if (prefixNumUnit) {
      const parsed = parseInt(prefixNumUnit[1], 10);
      if (!isNaN(parsed) && parsed > 0) {
        qty = parsed;
        hasExplicitQty = true;
        s = prefixNumUnit[2].trim();
      }
    } else if (prefixXNum && !(prefixXNum[1] === "2" && X2_BRAND_FOLLOWERS.test(prefixXNum[2].trim()))) {
      const parsed = parseInt(prefixXNum[1], 10);
      if (!isNaN(parsed) && parsed > 0) {
        qty = parsed;
        hasExplicitQty = true;
        s = prefixXNum[2].trim();
      }
    } else if (prefixBareNum) {
      const parsed = parseInt(prefixBareNum[1], 10);
      if (!isNaN(parsed) && parsed > 0) {
        qty = parsed;
        hasExplicitQty = true;
        s = prefixBareNum[2].trim();
      }
    }
  }

  return { cleaned: s, qty, hasExplicitQty };
}

function matchSingleBlock(
  blockText: string,
  catalog: DsHppItem[],
  fallbackQty?: number,
  fallbackExplicit?: boolean
): { match: DsHppMatchResult | null; qty: number; hasExplicitQty: boolean; cleaned: string } {
  const { cleaned, qty, hasExplicitQty } = extractQtyAndCleanSegment(blockText);
  const effectiveQty = hasExplicitQty ? qty : (fallbackQty || 1);
  const effectiveExplicit = hasExplicitQty || Boolean(fallbackExplicit);

  // Jika ada label Shopee "Variasi: ...", prioritaskan match pada bagian Variasi terlebih dahulu
  // karena judul listing sering mencantumkan banyak merek (contoh: "O2 / Freshkon / A+ / Be Seen Variasi: A+ 10ml")
  const variasiIdx = cleaned.search(/\bvariasi\s*:/i);
  if (variasiIdx >= 0) {
    const beforeVar = cleaned.slice(0, variasiIdx).trim();
    const afterVar = cleaned.slice(variasiIdx).replace(/^variasi\s*:\s*/i, "").trim();

    if (afterVar) {
      const varMatch = findSmartDsHppMatch(afterVar, catalog);
      if (varMatch) {
        return { match: varMatch, qty: effectiveQty, hasExplicitQty: effectiveExplicit, cleaned };
      }
    }
    if (beforeVar) {
      const mainMatch = findSmartDsHppMatch(beforeVar, catalog);
      if (mainMatch) {
        return { match: mainMatch, qty: effectiveQty, hasExplicitQty: effectiveExplicit, cleaned };
      }
    }
  }

  const directMatch = findSmartDsHppMatch(cleaned, catalog);
  return { match: directMatch, qty: effectiveQty, hasExplicitQty: effectiveExplicit, cleaned };
}

function isPureQualifierSegment(seg: string): boolean {
  const t = seg.trim().toLowerCase();
  if (!t) return true;
  if (/^variasi\s*:/i.test(t)) return true;
  if (/^rp\s*[\d.,]+$/i.test(t)) return true;
  if (/^[+-]?\d+(?:[.,]\d+)?$/.test(t)) return true;
  if (/^(?:normal|plano|minus|min)$/i.test(t)) return true;
  if (/^[x×]\s*\d+$/i.test(t)) return true;
  if (/^(?:grey|gray|brown|black|choco|chocolate|blue|pink|green|violet|hazel|amber|ocean|charcoal|clear)$/i.test(t)) return true;
  return false;
}

export function analyzeDsHpp(
  namaProduk: string,
  catalog: DsHppItem[]
): DsHppAnalysisResult | null {
  if (!namaProduk || !namaProduk.trim() || !catalog || catalog.length === 0) {
    return null;
  }

  // 1. Pisahkan baris & gabungkan baris lanjutan Shopee ("Variasi: ...", "x2", "Rp ...") ke blok produk sebelumnya
  const rawLines = namaProduk
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const continuationUnitRegex = new RegExp(
    `^(?:variasi\\s*:|[x×]\\s*\\d+\\s*$|\\d+\\s*(?:${DS_UNIT_PATTERN})\\s*$|rp\\s*[\\d.,]+|\\[grosir\\])`,
    "i"
  );
  const mergedLines: string[] = [];
  for (const line of rawLines) {
    const isContinuation = continuationUnitRegex.test(line) && mergedLines.length > 0;
    if (isContinuation) {
      mergedLines[mergedLines.length - 1] = `${mergedLines[mergedLines.length - 1]} ${line}`;
    } else {
      mergedLines.push(line);
    }
  }

  // 2. Pecah tiap baris berdasarkan pemisah eksplisit multi-item:
  //    ';', '|', '&', ' dan ', '+' (dengan melindungi 'A+' dan '+2.00' lens power),
  //    serta batas qty inline seperti "1psg Kitty Kawaii 1btl A+ 10ml" atau "1x X2 Contacts Drops 15ml 1psg New More Dubai"
  const inlineSplitRegex = new RegExp(
    `\\s+(?<!\\bisi\\s)(?<!\\()(?=\\d{1,3}\\s*(?:${DS_UNIT_PATTERN})\\s+[a-zA-Z\\[(])`,
    "i"
  );
  const unitProtectionList = DS_UNIT_PATTERN;
  const primarySegments: string[] = [];
  for (const line of mergedLines) {
    // Lindungi A+ agar '+' tidak membelah 'A+'
    let safe = line.replace(/\b(a)\s*\+/gi, "$1__APLUS__");
    // Lindungi tanda '+' untuk power lensa (e.g. "+2.00", "+1,50")
    safe = safe.replace(
      new RegExp(`\\+(\\d+(?:[.,]\\d+)?\\b(?!\\s*(?:ml|${unitProtectionList})))`, "gi"),
      "__PWRPLUS__$1"
    );
    // Lindungi koma desimal pada minus/diameter (e.g. "-2,00", "14,50")
    safe = safe.replace(/(\d),(\d)/g, "$1.$2");

    // Pecah berdasarkan ; | + & dan kata "dan"
    const hardParts = safe
      .split(/\s*(?:;|\||\+|&|\bdan\b)\s*/i)
      .map((p) => p.trim())
      .filter(Boolean);

    for (const part of hardParts) {
      // Pecah inline bila ada pola qty berunit di tengah kalimat
      const inlineSplit = part
        .split(inlineSplitRegex)
        .map((p) =>
          p
            .replace(/__APLUS__/g, "+")
            .replace(/__PWRPLUS__/g, "+")
            .trim()
        )
        .filter(Boolean);
      primarySegments.push(...inlineSplit);
    }
  }

  const matchedEntries: DsHppMatchedEntry[] = [];
  const unmatchedSegments: string[] = [];

  for (const seg of primarySegments) {
    // Cek apakah segmen ini berisi beberapa produk yang dipisah koma (",")
    const safeForComma = seg.replace(/(\d),(\d)/g, "$1.$2");
    if (safeForComma.includes(",")) {
      const commaParts = safeForComma.split(",").map((c) => c.trim()).filter(Boolean);
      if (commaParts.length >= 2) {
        const lineQtyInfo = extractQtyAndCleanSegment(seg);
        const commaMatches: DsHppMatchedEntry[] = [];

        for (const cp of commaParts) {
          const res = matchSingleBlock(cp, catalog);
          if (res.match) {
            commaMatches.push({
              item: res.match.item,
              qty: res.qty,
              subtotal: res.match.item.hargaBeli * res.qty,
              hasExplicitQty: res.hasExplicitQty,
              rawSegment: cp,
              confidence: res.match.confidence,
            });
          }
        }

        if (commaMatches.length >= 2) {
          matchedEntries.push(...commaMatches);
          continue;
        } else if (commaMatches.length === 1) {
          // Hanya 1 produk (koma dipakai untuk variasi/minus, misal: "Kitty Kawaii, Grey, -0.00 (x2)")
          const single = commaMatches[0];
          const finalQty = single.hasExplicitQty
            ? single.qty
            : lineQtyInfo.hasExplicitQty
              ? lineQtyInfo.qty
              : 1;
          matchedEntries.push({
            ...single,
            qty: finalQty,
            subtotal: single.item.hargaBeli * finalQty,
            hasExplicitQty: single.hasExplicitQty || lineQtyInfo.hasExplicitQty,
            rawSegment: seg,
          });
          continue;
        }
      }
    }

    // Standard single-block match
    const res = matchSingleBlock(seg, catalog);
    if (res.match) {
      matchedEntries.push({
        item: res.match.item,
        qty: res.qty,
        subtotal: res.match.item.hargaBeli * res.qty,
        hasExplicitQty: res.hasExplicitQty,
        rawSegment: seg,
        confidence: res.match.confidence,
      });
    } else if (!isPureQualifierSegment(seg)) {
      unmatchedSegments.push(seg);
    }
  }

  if (matchedEntries.length === 0) {
    return null;
  }

  // Kelompokkan berdasarkan ID item untuk ringkasan tampilan yang rapi
  const groupMap = new Map<string, { item: DsHppItem; qty: number; subtotal: number }>();
  for (const entry of matchedEntries) {
    const key = entry.item.id || entry.item.namaProduk;
    const existing = groupMap.get(key);
    if (existing) {
      existing.qty += entry.qty;
      existing.subtotal += entry.subtotal;
    } else {
      groupMap.set(key, {
        item: entry.item,
        qty: entry.qty,
        subtotal: entry.subtotal,
      });
    }
  }

  const totalHpp = matchedEntries.reduce((sum, e) => sum + e.subtotal, 0);
  const totalQty = matchedEntries.reduce((sum, e) => sum + e.qty, 0);
  const hasMultipleItems = matchedEntries.length > 1;
  const hasExplicitQty = matchedEntries.some((e) => e.hasExplicitQty && e.qty > 1);

  return {
    items: matchedEntries,
    groupedItems: Array.from(groupMap.values()),
    totalHpp,
    totalQty,
    unitHpp: matchedEntries[0].item.hargaBeli,
    hasMultipleItems,
    hasExplicitQty,
    unmatchedSegments,
  };
}

/**
 * Menghitung nilai HPP input per Qty agar (HPP * Qty) selalu menghasilkan Total HPP yang akurat.
 * - Jika hanya 1 produk tanpa qty eksplisit di teks: gunakan harga satuan produk tersebut (akan dikalikan Qty form).
 * - Jika >1 produk atau teks memiliki qty eksplisit (misal "2x Produk" / multi-baris): bagi Total HPP dengan Qty form.
 */
export function computeRecommendedInputHpp(
  analysis: DsHppAnalysisResult,
  formQty: number
): number {
  const q = formQty > 0 ? formQty : 1;
  if (!analysis.hasMultipleItems && !analysis.hasExplicitQty) {
    return analysis.unitHpp;
  }
  if (q === 1) {
    return analysis.totalHpp;
  }
  const perQty = analysis.totalHpp / q;
  return Number.isInteger(perQty) ? perQty : Number(perQty.toFixed(2));
}

