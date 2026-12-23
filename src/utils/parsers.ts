import { Product } from "../services";
import {
  DEFAULT_SHOPEE_PRODUCT_KEYWORDS,
  DoubleQtyRuleMode,
  SupplierConfig,
  SupplierTextReplacement,
} from "./supplierConfigs";

export interface ParsedIncomingLineItem {
  rawName: string;
  qty: number;
  detectedUnit?: string;
  isAlreadyDoubled?: boolean;
  appliedMultiplier?: number;
}

export function parseProductName(name: string) {
  const clean = name.trim();

  // Match the power suffix at the end of the string:
  // e.g. "-10,00", "Plano", "-1.50", "+2.00", etc.
  const powerRegex = /([-+–—−]?\s*\d+(?:[.,]\d+)?|normal|plano)$/i;
  const match = clean.match(powerRegex);

  if (match) {
    const powerStr = match[1].toLowerCase().trim();
    // Strip the matched power from the end of the string
    let baseName = clean.substring(0, clean.length - match[0].length).trim();

    // Also strip any trailing separators from baseName (like space, hyphen, plus)
    baseName = baseName.replace(/[-+–—−\s]+$/, "").trim();

    let power = 0;
    if (powerStr === "normal" || powerStr === "plano") {
      power = 0;
    } else {
      const cleanPowerStr = powerStr
        .replace(/\s+/g, "")
        .replace(/[–—−]/g, "-")
        .replace(",", ".");
      power = parseFloat(cleanPowerStr);
    }
    return { baseName, power };
  }

  return { baseName: clean, power: 0 };
}

export function applyGlobalReplacements(
  name: string,
  replacements: { old: string; new: string }[]
) {
  const sortedReps = [...(replacements || [])]
    .filter((r) => r && r.old.trim() !== "")
    .sort((a, b) => b.old.length - a.old.length);

  let result = name;
  for (const rep of sortedReps) {
    if (result.toUpperCase().includes(rep.old.toUpperCase())) {
      const escapedOld = rep.old.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escapedOld, "gi");
      result = result.replace(regex, rep.new);
    }
  }
  return result.replace(/\s+/g, " ").trim();
}

function escapeRegexLiteral(val: string): string {
  return val.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function shouldSkipLineByConfig(line: string, config: SupplierConfig): boolean {
  const skipList =
    config.skipLineKeywords && config.skipLineKeywords.length > 0
      ? config.skipLineKeywords
      : ["❌"];
  const lowerLine = line.toLowerCase();
  return skipList.some((kw) => {
    const cleanKw = kw.trim();
    if (!cleanKw) return false;
    return lowerLine.includes(cleanKw.toLowerCase());
  });
}

function stripUnwantedWords(text: string, unwantedWords?: string[]): string {
  if (!unwantedWords || unwantedWords.length === 0) return text;
  let result = text;
  const sorted = [...unwantedWords]
    .map((w) => w.trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  for (const word of sorted) {
    result = result.replace(new RegExp(escapeRegexLiteral(word), "gi"), " ");
  }
  return result.replace(/\s+/g, " ").trim();
}

function cleanInputLine(rawLine: string, config: SupplierConfig): string {
  let s = rawLine.trim();
  if (!s) return "";

  if (config.stripCheckmarks !== false) {
    s = s.replace(/^[•\-\*]\s*/, "");
    s = s.replace(/✅|[\u2705\u2611\uFE0F\u2611]/g, "");
  }

  s = stripUnwantedWords(s, config.unwantedWords);
  s = s.replace(/\s+/g, " ").trim();
  return s;
}

function stripTrailingPrice(name: string, enabled?: boolean): string {
  if (!enabled) return name;
  return name
    .replace(/\s*(?:@\s*|Rp\.?\s*)[\d\.,]+(?:\s*\/\s*\w+)?$/i, "")
    .trim();
}

function applyAllReplacements(
  name: string,
  config: SupplierConfig,
  globalReplacements: SupplierTextReplacement[],
  extraSupplierReplacements?: SupplierTextReplacement[]
): string {
  let out = name;
  if (config.replacements && config.replacements.length > 0) {
    out = applyGlobalReplacements(out, config.replacements);
  }
  if (extraSupplierReplacements && extraSupplierReplacements.length > 0) {
    out = applyGlobalReplacements(out, extraSupplierReplacements);
  }
  if (globalReplacements && globalReplacements.length > 0) {
    out = applyGlobalReplacements(out, globalReplacements);
  }
  out = stripUnwantedWords(out, config.unwantedWords);
  return out.replace(/\s+/g, " ").trim();
}

function buildUnitRegexPart(config: SupplierConfig): string {
  const baseUnits = [
    "pasang",
    "psg",
    "ps",
    "pair",
    "pairs",
    "botol",
    "btl",
    "pcs",
    "pc",
    "box",
    "kotak",
    "pack",
    "pak",
    "set",
    "lusin",
    "lsn",
    "bungkus",
    "bks",
    "unit",
    "buah",
    "bh",
    "x",
    "×",
  ];
  const customUnits = (config.doubleUnits || [])
    .map((u) => u.trim().toLowerCase())
    .filter(Boolean);
  const all = Array.from(new Set([...customUnits, ...baseUnits])).sort(
    (a, b) => b.length - a.length
  );
  return all.map(escapeRegexLiteral).join("|");
}

function evaluateDoubleQtyRule(
  qty: number,
  unit: string,
  name: string,
  config: SupplierConfig,
  fallbackMode: DoubleQtyRuleMode
): { qty: number; isAlreadyDoubled: boolean; appliedMultiplier?: number } {
  const mode: DoubleQtyRuleMode = config.doubleQtyMode || fallbackMode;
  const multiplier =
    typeof config.doubleMultiplier === "number" && config.doubleMultiplier > 1
      ? config.doubleMultiplier
      : 2;

  if (mode === "off") {
    return { qty, isAlreadyDoubled: false };
  }

  const normUnit = (unit || "").toLowerCase().trim();
  const normName = (name || "").toLowerCase();

  const doubleUnits = (config.doubleUnits || [])
    .map((u) => u.toLowerCase().trim())
    .filter(Boolean);
  const doubleKeywords = (config.doubleKeywords || [])
    .map((kw) => kw.toLowerCase().trim())
    .filter(Boolean);

  const unitMatch = normUnit !== "" && doubleUnits.includes(normUnit);
  const keywordMatch = doubleKeywords.some((kw) => normName.includes(kw));

  let triggered = false;
  switch (mode) {
    case "always":
      triggered = true;
      break;
    case "unit_only":
      triggered = unitMatch;
      break;
    case "keyword_only":
      triggered = keywordMatch;
      break;
    case "unit_and_keyword":
      triggered = unitMatch && keywordMatch;
      break;
    case "unit_or_keyword":
      triggered = unitMatch || keywordMatch;
      break;
  }

  if (triggered) {
    return {
      qty: Math.max(1, Math.round(qty * multiplier)),
      isAlreadyDoubled: true,
      appliedMultiplier: multiplier,
    };
  }
  return { qty, isAlreadyDoubled: false };
}

export function parseFormatQtyUnitName(
  text: string,
  replacements: SupplierTextReplacement[],
  config: SupplierConfig,
  defaultDoubleMode: DoubleQtyRuleMode = "unit_and_keyword"
): ParsedIncomingLineItem[] {
  const lines = text.split(/\r?\n/);
  const list: ParsedIncomingLineItem[] = [];
  const unitRegexStr = buildUnitRegexPart(config);
  const lineRegex = new RegExp(`^(\\d+)\\s*(${unitRegexStr})?(?:\\s+|(?=[A-Za-z]))(.+)$`, "i");

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    if (shouldSkipLineByConfig(trimmed, config)) continue;

    const cleanLine = cleanInputLine(trimmed, config);
    if (!cleanLine) continue;

    const match = cleanLine.match(lineRegex);
    if (!match) continue;

    const rawQty = parseInt(match[1], 10);
    if (isNaN(rawQty) || rawQty <= 0) continue;

    const unit = match[2] ? match[2].toLowerCase().trim() : "";
    let name = stripTrailingPrice(match[3].trim(), config.stripPriceAtEnd);
    if (!name) continue;

    const evalRes = evaluateDoubleQtyRule(rawQty, unit, name, config, defaultDoubleMode);
    name = applyAllReplacements(name, config, replacements);
    if (!name) continue;

    list.push({
      rawName: name,
      qty: evalRes.qty,
      detectedUnit: unit,
      isAlreadyDoubled: evalRes.isAlreadyDoubled,
      appliedMultiplier: evalRes.appliedMultiplier,
    });
  }

  return list;
}

export function parseFormatNameQtyUnit(
  text: string,
  replacements: SupplierTextReplacement[],
  config: SupplierConfig,
  defaultDoubleMode: DoubleQtyRuleMode = "unit_or_keyword"
): ParsedIncomingLineItem[] {
  const lines = text.split(/\r?\n/);
  const list: ParsedIncomingLineItem[] = [];
  const unitRegexStr = buildUnitRegexPart(config);

  const parenRegex = new RegExp(
    `\\(\\s*(?:(?:x|×|qty\\s*:?)\\s*(\\d{1,4})|(\\d{1,4})\\s*(${unitRegexStr})?)\\s*\\)\\s*$`,
    "i"
  );
  const endXRegex = /(?:^|\s)(?:x|×|qty\s*:?)\s*(\d{1,4})\s*$/i;
  const endUnitRegex = new RegExp(`\\s+(\\d{1,4})\\s*(${unitRegexStr})\\s*$`, "i");
  const endDashQtyRegex = /(?:\s+[-–—:=]\s*|\s+)(\d{1,3})\s*$/;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    if (shouldSkipLineByConfig(trimmed, config)) continue;

    let cleanLine = cleanInputLine(trimmed, config);
    cleanLine = stripTrailingPrice(cleanLine, config.stripPriceAtEnd);
    if (!cleanLine) continue;

    let rawQty = 1;
    let unit = "";
    let name = cleanLine;

    const parenMatch = name.match(parenRegex);
    if (parenMatch) {
      const q = parseInt(parenMatch[1] || parenMatch[2], 10);
      if (!isNaN(q) && q > 0) {
        rawQty = q;
        unit = parenMatch[3] ? parenMatch[3].toLowerCase().trim() : "";
        name = name.slice(0, parenMatch.index).trim();
      }
    } else {
      const endXMatch = name.match(endXRegex);
      const endUnitMatch = name.match(endUnitRegex);
      if (endUnitMatch) {
        const q = parseInt(endUnitMatch[1], 10);
        if (!isNaN(q) && q > 0) {
          rawQty = q;
          unit = endUnitMatch[2] ? endUnitMatch[2].toLowerCase().trim() : "";
          name = name.slice(0, endUnitMatch.index).trim();
        }
      } else if (endXMatch) {
        const q = parseInt(endXMatch[1], 10);
        if (!isNaN(q) && q > 0) {
          rawQty = q;
          unit = "x";
          name = name.slice(0, endXMatch.index).trim();
        }
      } else {
        // Only treat bare trailing integer as qty if it is NOT a minus/decimal power like -2.00 or -3
        const tailCheck = name.match(endDashQtyRegex);
        if (tailCheck && !/[-+]\s*\d+$/.test(name) && !/\d+[.,]\d+$/.test(name)) {
          const q = parseInt(tailCheck[1], 10);
          if (!isNaN(q) && q > 0) {
            rawQty = q;
            name = name.slice(0, tailCheck.index).trim();
          }
        }
      }
    }

    if (!name) continue;
    const evalRes = evaluateDoubleQtyRule(rawQty, unit, name, config, defaultDoubleMode);
    name = applyAllReplacements(name, config, replacements);
    if (!name) continue;

    list.push({
      rawName: name,
      qty: evalRes.qty,
      detectedUnit: unit,
      isAlreadyDoubled: evalRes.isAlreadyDoubled,
      appliedMultiplier: evalRes.appliedMultiplier,
    });
  }

  return list;
}

export function parseFormatTabQtyName(
  text: string,
  replacements: SupplierTextReplacement[],
  config: SupplierConfig,
  defaultDoubleMode: DoubleQtyRuleMode = "unit_or_keyword"
): ParsedIncomingLineItem[] {
  const lines = text.split(/\r?\n/);
  const list: ParsedIncomingLineItem[] = [];
  const unitRegexStr = buildUnitRegexPart(config);
  const qtyColRegex = new RegExp(`^(?:[x×]\\s*)?(\\d{1,5})\\s*(${unitRegexStr})?$`, "i");
  const pureUnitRegex = new RegExp(`^(${unitRegexStr})$`, "i");

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    if (shouldSkipLineByConfig(trimmed, config)) continue;

    // Strip bullets/checkmarks without collapsing tabs so column boundaries remain intact
    let lineForSplit = trimmed;
    if (config.stripCheckmarks !== false) {
      lineForSplit = lineForSplit
        .replace(/^[•\-\*]\s*/, "")
        .replace(/✅|[\u2705\u2611\uFE0F\u2611]/g, "");
    }
    if (!lineForSplit.trim()) continue;

    const delimiter = lineForSplit.includes("\t")
      ? "\t"
      : lineForSplit.includes(";")
        ? ";"
        : ",";
    const cols = lineForSplit
      .split(delimiter)
      .map((c) => c.trim())
      .filter(Boolean);

    if (cols.length < 2) {
      // Fallback to qty-unit-name if single column
      const fallback = parseFormatQtyUnitName(
        lineForSplit,
        replacements,
        config,
        defaultDoubleMode
      );
      list.push(...fallback);
      continue;
    }

    let rawQty = 1;
    let unit = "";
    let nameParts: string[] = [];

    const firstQty = cols[0].match(qtyColRegex);
    const lastQty = cols[cols.length - 1].match(qtyColRegex);

    if (firstQty) {
      rawQty = parseInt(firstQty[1], 10) || 1;
      unit = firstQty[2] ? firstQty[2].toLowerCase().trim() : "";
      nameParts = cols.slice(1);
      // Check if second column is purely a unit (e.g. "2 \t pasang \t Maki Gray")
      if (!unit && nameParts.length >= 2 && pureUnitRegex.test(nameParts[0])) {
        unit = nameParts[0].toLowerCase().trim();
        nameParts = nameParts.slice(1);
      }
    } else if (lastQty) {
      rawQty = parseInt(lastQty[1], 10) || 1;
      unit = lastQty[2] ? lastQty[2].toLowerCase().trim() : "";
      nameParts = cols.slice(0, -1);
      // Check if column right before qty is purely a unit (e.g. "Maki Gray \t pasang \t 2")
      if (
        !unit &&
        nameParts.length >= 2 &&
        pureUnitRegex.test(nameParts[nameParts.length - 1])
      ) {
        unit = nameParts[nameParts.length - 1].toLowerCase().trim();
        nameParts = nameParts.slice(0, -1);
      }
    } else {
      // Try finding any column matching pure qty
      const qtyColIdx = cols.findIndex((c) => qtyColRegex.test(c));
      if (qtyColIdx >= 0) {
        const m = cols[qtyColIdx].match(qtyColRegex)!;
        rawQty = parseInt(m[1], 10) || 1;
        unit = m[2] ? m[2].toLowerCase().trim() : "";
        nameParts = cols.filter((_, idx) => idx !== qtyColIdx);
        if (!unit && nameParts.length >= 2) {
          const unitIdx = nameParts.findIndex((p) => pureUnitRegex.test(p));
          if (unitIdx >= 0) {
            unit = nameParts[unitIdx].toLowerCase().trim();
            nameParts = nameParts.filter((_, idx) => idx !== unitIdx);
          }
        }
      } else {
        nameParts = cols;
      }
    }

    let name = stripUnwantedWords(nameParts.join(" ").trim(), config.unwantedWords);
    name = stripTrailingPrice(name, config.stripPriceAtEnd);
    if (!name) continue;

    const evalRes = evaluateDoubleQtyRule(rawQty, unit, name, config, defaultDoubleMode);
    name = applyAllReplacements(name, config, replacements);
    if (!name) continue;

    list.push({
      rawName: name,
      qty: evalRes.qty,
      detectedUnit: unit,
      isAlreadyDoubled: evalRes.isAlreadyDoubled,
      appliedMultiplier: evalRes.appliedMultiplier,
    });
  }

  return list;
}

export function parseFormatAkumaucantik(
  text: string,
  replacements: SupplierTextReplacement[],
  config: SupplierConfig
): ParsedIncomingLineItem[] {
  return parseFormatQtyUnitName(text, replacements, config, "unit_and_keyword");
}

export function parseFormatKim(
  text: string,
  replacementsKim: SupplierTextReplacement[],
  replacementsGlobal: SupplierTextReplacement[],
  config: SupplierConfig
): ParsedIncomingLineItem[] {
  const lines = text.split(/\r?\n/);
  const list: ParsedIncomingLineItem[] = [];
  let currentProductName = "";

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    if (shouldSkipLineByConfig(trimmed, config)) continue;

    const row = cleanInputLine(trimmed, config);
    if (!row) continue;

    // Check if row is a quantity line (e.g. "1 X Rp50000")
    if (/^\d+\s*[X×]\s*Rp/i.test(row)) {
      let rawQty = parseInt(row.split(/\s*[X×]\s*/i)[0], 10);
      if (isNaN(rawQty) || rawQty <= 0) rawQty = 1;

      if (currentProductName !== "") {
        let finalName = currentProductName.trim();
        const evalRes = evaluateDoubleQtyRule(
          rawQty,
          "",
          finalName,
          config,
          "keyword_only"
        );

        finalName = applyAllReplacements(
          finalName,
          config,
          replacementsGlobal,
          replacementsKim
        );

        if (finalName) {
          list.push({
            rawName: finalName,
            qty: evalRes.qty,
            isAlreadyDoubled: evalRes.isAlreadyDoubled,
            appliedMultiplier: evalRes.appliedMultiplier,
          });
        }
        currentProductName = "";
      }
    } else {
      currentProductName = currentProductName
        ? `${currentProductName} ${row}`
        : row;
    }
  }

  // Add the last product if exists
  if (currentProductName !== "") {
    const finalName = applyAllReplacements(
      currentProductName,
      config,
      replacementsGlobal,
      replacementsKim
    );
    if (finalName) {
      const evalRes = evaluateDoubleQtyRule(1, "", finalName, config, "keyword_only");
      list.push({
        rawName: finalName,
        qty: evalRes.qty,
        isAlreadyDoubled: evalRes.isAlreadyDoubled,
        appliedMultiplier: evalRes.appliedMultiplier,
      });
    }
  }

  return list;
}

export function parseFormatShopee(
  text: string,
  replacements: SupplierTextReplacement[],
  config: SupplierConfig
): ParsedIncomingLineItem[] {
  const lines = text.split(/\r?\n/);
  const list: ParsedIncomingLineItem[] = [];

  let productName = "";
  let variation = "";
  let quantity = "";

  const productKeywords =
    config.productLineKeywords && config.productLineKeywords.length > 0
      ? config.productLineKeywords
      : DEFAULT_SHOPEE_PRODUCT_KEYWORDS;

  function isProductLine(line: string) {
    const upper = line.toUpperCase();
    return productKeywords.some((k) => k.trim() && upper.includes(k.trim().toUpperCase()));
  }

  function flushCurrentEntry() {
    if (productName && (variation || quantity)) {
      let rawQty = parseInt(quantity, 10);
      if (isNaN(rawQty) || rawQty <= 0) rawQty = 1;

      let combinedName = variation
        ? `${productName} Variasi: ${variation}`
        : productName;

      const evalRes = evaluateDoubleQtyRule(
        rawQty,
        "",
        combinedName,
        config,
        "keyword_only"
      );

      combinedName = applyAllReplacements(combinedName, config, replacements);
      if (combinedName) {
        list.push({
          rawName: combinedName,
          qty: evalRes.qty,
          isAlreadyDoubled: evalRes.isAlreadyDoubled,
          appliedMultiplier: evalRes.appliedMultiplier,
        });
      }

      productName = "";
      variation = "";
      quantity = "";
    }
  }

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    if (shouldSkipLineByConfig(trimmed, config)) continue;

    const cleanLine = cleanInputLine(trimmed, config);
    if (!cleanLine) continue;

    if (/^\[Grosir\]/i.test(cleanLine)) {
      flushCurrentEntry();
      continue;
    }

    if (isProductLine(cleanLine)) {
      flushCurrentEntry();
      productName = cleanLine;
      variation = "";
      quantity = "";
      continue;
    }

    if (/^Variasi\s*:/i.test(cleanLine)) {
      variation = cleanLine.replace(/^Variasi\s*:/i, "").trim();
      continue;
    }

    if (/^[x×]\s*\d+/i.test(cleanLine)) {
      quantity = cleanLine.replace(/[x×]/i, "").trim();
      continue;
    }

    if (/^Rp[\d\.,]+/i.test(cleanLine.replace(/\s+/g, ""))) {
      flushCurrentEntry();
      continue;
    }
  }

  flushCurrentEntry();
  return list;
}

export function parseFormatSisse(
  text: string,
  replacements: SupplierTextReplacement[],
  config: SupplierConfig
): ParsedIncomingLineItem[] {
  const lines = text.split(/\r?\n/);
  const list: ParsedIncomingLineItem[] = [];
  const unitRegexStr = buildUnitRegexPart(config);
  const directRegex = new RegExp(`^(\\d+)\\s*(${unitRegexStr})?(?:\\s+|(?=[A-Za-z]))(.+)$`, "i");

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    if (shouldSkipLineByConfig(trimmed, config)) continue;

    const cleanLine = cleanInputLine(trimmed, config);
    if (!cleanLine) continue;

    // A. Format MINUS Legacy: MINUS [name] [power] [qty] [Rp...]
    if (/^MINUS\b/i.test(cleanLine)) {
      const match = cleanLine.match(
        /^MINUS\s+([\s\S]*?)\s+(\d+(?:\.\d+)?)\s+(\d+)(?:\s*Rp.*)?$/i
      );
      if (match) {
        const name = match[1].trim();
        const powerNum = parseFloat(match[2]);
        let minusValue = "";
        if (match[2].includes(".")) {
          minusValue = "-" + powerNum.toFixed(2);
        } else if (powerNum >= 50) {
          minusValue = "-" + (powerNum / 100).toFixed(2);
        } else {
          minusValue = "-" + powerNum.toFixed(2);
        }
        const rawQty = parseInt(match[3], 10);
        let finalName = `${name} ${minusValue}`.trim();
        finalName = applyAllReplacements(finalName, config, replacements);

        const defaultMode: DoubleQtyRuleMode =
          (config.doubleKeywords || []).length > 0 ? "keyword_only" : "off";
        const evalRes = evaluateDoubleQtyRule(
          rawQty,
          "btl",
          finalName,
          config,
          defaultMode
        );

        list.push({
          rawName: finalName,
          qty: evalRes.qty,
          detectedUnit: "btl",
          isAlreadyDoubled: evalRes.isAlreadyDoubled,
          appliedMultiplier: evalRes.appliedMultiplier,
        });
        continue;
      }
    }

    // B. Format NORMAL Legacy: NORMAL [name] [qty] [Rp...]
    if (/^NORMAL\b/i.test(cleanLine)) {
      const match = cleanLine.match(/^NORMAL\s+([\s\S]*?)\s+(\d+)(?:\s*Rp.*)?$/i);
      if (match) {
        const name = match[1].trim();
        const rawQty = parseInt(match[2], 10);
        let finalName = `${name} -0.00`.trim();
        finalName = applyAllReplacements(finalName, config, replacements);

        const defaultMode: DoubleQtyRuleMode =
          (config.doubleKeywords || []).length > 0 ? "keyword_only" : "off";
        const evalRes = evaluateDoubleQtyRule(
          rawQty,
          "btl",
          finalName,
          config,
          defaultMode
        );

        list.push({
          rawName: finalName,
          qty: evalRes.qty,
          detectedUnit: "btl",
          isAlreadyDoubled: evalRes.isAlreadyDoubled,
          appliedMultiplier: evalRes.appliedMultiplier,
        });
        continue;
      }
    }

    // C. Format Langsung / Direct: [qty][unit] [Nama Produk...]
    const directMatch = cleanLine.match(directRegex);
    if (directMatch) {
      const rawQty = parseInt(directMatch[1], 10);
      const unit = directMatch[2] ? directMatch[2].toLowerCase().trim() : "";
      let name = stripTrailingPrice(
        directMatch[3].trim(),
        config.stripPriceAtEnd !== false
      );

      const fallbackMode: DoubleQtyRuleMode =
        (config.doubleKeywords || []).length === 0 ? "unit_only" : "unit_and_keyword";
      const evalRes = evaluateDoubleQtyRule(rawQty, unit, name, config, fallbackMode);

      name = applyAllReplacements(name, config, replacements);
      if (name) {
        list.push({
          rawName: name,
          qty: evalRes.qty,
          detectedUnit: unit,
          isAlreadyDoubled: evalRes.isAlreadyDoubled,
          appliedMultiplier: evalRes.appliedMultiplier,
        });
      }
      continue;
    }

    // D. Fallback jika hanya nama produk tanpa awalan angka
    const fallbackName = applyAllReplacements(
      stripTrailingPrice(cleanLine, config.stripPriceAtEnd !== false),
      config,
      replacements
    );
    if (fallbackName) {
      const evalRes = evaluateDoubleQtyRule(1, "", fallbackName, config, "off");
      list.push({
        rawName: fallbackName,
        qty: evalRes.qty,
        isAlreadyDoubled: evalRes.isAlreadyDoubled,
        appliedMultiplier: evalRes.appliedMultiplier,
      });
    }
  }

  return list;
}

export function parseFormatAnna(
  text: string,
  replacements: SupplierTextReplacement[],
  config: SupplierConfig
): ParsedIncomingLineItem[] {
  return parseFormatQtyUnitName(text, replacements, config, "unit_only");
}

/**
 * Unified dispatcher: parses raw text according to the supplier profile's configured pasteFormat & rules.
 */
export function parseIncomingTextByConfig(
  text: string,
  config: SupplierConfig,
  globalReplacements: SupplierTextReplacement[],
  legacyExtraReplacements?: SupplierTextReplacement[]
): ParsedIncomingLineItem[] {
  const format = config.pasteFormat || "qty-unit-name";
  switch (format) {
    case "qty-unit-name":
      return parseFormatQtyUnitName(
        text,
        globalReplacements,
        config,
        config.doubleQtyMode || "unit_and_keyword"
      );
    case "name-qty-unit":
      return parseFormatNameQtyUnit(
        text,
        globalReplacements,
        config,
        config.doubleQtyMode || "unit_or_keyword"
      );
    case "tab-qty-name":
      return parseFormatTabQtyName(
        text,
        globalReplacements,
        config,
        config.doubleQtyMode || "unit_or_keyword"
      );
    case "normal-minus-sisse":
      return parseFormatSisse(text, globalReplacements, config);
    case "kim-multiline":
      return parseFormatKim(
        text,
        legacyExtraReplacements || [],
        globalReplacements,
        config
      );
    case "shopee-invoice":
      return parseFormatShopee(text, globalReplacements, config);
    default:
      return parseFormatQtyUnitName(
        text,
        globalReplacements,
        config,
        config.doubleQtyMode || "unit_and_keyword"
      );
  }
}

export const GENERIC_MATCH_WORDS = new Set([
  "softlens", "softlen", "soflens", "lens", "lensa", "kontak", "contact", "sl",
  "warna", "color", "minus", "min", "plus",
  "btl", "botol", "box", "kotak", "psg", "pasang", "pcs", "pc", "item",
  "barang", "diskon", "original", "ori", "cod", "natural", "series",
  "by", "ctk", "irislab", "exoticon", "dreamcolor", "jisseo"
]);

export function normalizeLensTokens(str: string): string[] {
  if (!str) return [];
  let s = str.toLowerCase();
  
  // 1. Power normalizations (0.00, 0,00, 00, plano, normal)
  s = s.replace(/[-–—]?0[\.,]00\b|[-–—]?000\b|\b0\s+00\b|\bplano\b/g, " normal ");
  
  // 2. Minus power standardization (e.g. -3.50, -3,50, 3.50 -> min350)
  s = s.replace(/[-–—](\d+)[\.,](\d{2})\b/g, " min$1$2 ");
  s = s.replace(/(\d+)[\.,](\d{2})\b/g, " min$1$2 ");
  s = s.replace(/[-–—](\d+)\b/g, " min$1 ");

  // 3. Standardize acronyms, variants, and synonyms
  s = s.replace(/\bgrey\b/g, "gray");
  s = s.replace(/\bchoco\b/g, "chocolate");
  s = s.replace(/\bi\s*[-_]?\s*dol\b/g, "idol");
  s = s.replace(/\bsoftlen\b|\bsoflens\b|\blenses\b|\bcontact\s*lens\b/g, "softlens");
  s = s.replace(/\bblak\b/g, "black");
  s = s.replace(/\bcharcol\b/g, "charcoal");
  s = s.replace(/\bocen\b/g, "ocean");
  s = s.replace(/\bambur\b/g, "amber");
  
  // 4. Clean separators
  s = s.replace(/[^a-z0-9]+/g, " ");
  
  return s.trim().split(/\s+/).filter(w => w.length > 0);
}

export function findAutoMatch(
  rawName: string,
  productList: Product[],
): Product | undefined {
  if (!rawName) return undefined;
  
  const cleanRaw = rawName.toLowerCase().trim();
  const slugRaw = cleanRaw.replace(/[^a-z0-9]/g, "");

  // Helper to extract ml volumes
  const getMlValues = (str: string): number[] => {
    const matches = [...str.matchAll(/(\d+)\s*ml\b/gi)];
    return matches.map(m => parseInt(m[1], 10));
  };

  // 1. Priority: Exact match Code
  const exactCodeMatch = productList.find(p => p.kodeBarang && p.kodeBarang.toLowerCase().trim() === cleanRaw);
  if (exactCodeMatch) return exactCodeMatch;

  // 2. Priority: Exact match Name
  const exactNameMatch = productList.find(p => p.namaBarang && p.namaBarang.toLowerCase().trim() === cleanRaw);
  if (exactNameMatch) return exactNameMatch;

  // 3. Priority: Slug match
  const slugMatch = productList.find(p => {
    const pSlugCode = (p.kodeBarang || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const pSlugName = (p.namaBarang || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    return (pSlugCode && pSlugCode === slugRaw) || (pSlugName && pSlugName === slugRaw);
  });
  if (slugMatch) return slugMatch;

  // 4. Normalized Token Matching with Power Verification & Volume Checking
  const inputTokens = normalizeLensTokens(rawName);
  if (inputTokens.length === 0) return undefined;

  const inputDistinctive = inputTokens.filter(w => !GENERIC_MATCH_WORDS.has(w));
  const inputPowerTokens = inputTokens.filter(w => w === "normal" || w.startsWith("min") || /^\d+$/.test(w));
  const inputHasMl = /\d+ml\b|\bml\b/i.test(cleanRaw);
  const inputMls = getMlValues(cleanRaw);

  let bestMatch: Product | undefined = undefined;
  let bestScore = 0;
  let minLengthDiff = 999;

  for (const p of productList) {
    const pName = p.namaBarang || "";
    const pCode = p.kodeBarang || "";
    const pFullName = pCode + " " + pName;
    const pTokens = normalizeLensTokens(pFullName);
    const pTokenSet = new Set(pTokens);
    const pDistinctive = pTokens.filter(w => !GENERIC_MATCH_WORDS.has(w));
    const pPowerTokens = pTokens.filter(w => w === "normal" || w.startsWith("min") || /^\d+$/.test(w));
    const productHasMl = /\d+ml\b|\bml\b/i.test(pFullName);
    const productMls = getMlValues(pFullName);

    // Liquid volume constraint: Keep liquids with liquids, lenses with lenses
    if (inputHasMl && !productHasMl) continue;
    if (!inputHasMl && productHasMl) continue;
    if (inputMls.length > 0 && productMls.length > 0) {
      if (!productMls.some(m => inputMls.includes(m))) continue;
    }

    // Distinctive keywords check (e.g. idol, roze, charcoal, neverland, desire)
    let matchedDistinctive = 0;
    for (const idw of inputDistinctive) {
      if (pTokenSet.has(idw)) {
        matchedDistinctive++;
      } else {
        if (idw.length >= 3 && pDistinctive.some(pw => pw.includes(idw) || idw.includes(pw))) {
          matchedDistinctive += 0.8;
        }
      }
    }

    // Must match at least 1 distinctive keyword if present
    if (inputDistinctive.length > 0 && matchedDistinctive < 1) {
      continue;
    }

    // Power verification (Normal vs Normal, -3.50 vs -3.50)
    let powerBonus = 0;
    let powerMismatch = false;
    if (inputPowerTokens.length > 0 && pPowerTokens.length > 0) {
      const hasPowerMatch = inputPowerTokens.some(ip => pPowerTokens.includes(ip));
      if (hasPowerMatch) {
        powerBonus += 5; // Strong bonus for power alignment
      } else {
        powerMismatch = true;
      }
    }

    // Prevent matching different powers (e.g. Normal must not match -3.50)
    if (powerMismatch) {
      continue;
    }

    let score = matchedDistinctive * 4 + powerBonus;

    // Penalty for extra unmatched distinctive words in candidate
    for (const pdw of pDistinctive) {
      if (!inputDistinctive.includes(pdw)) {
        const isPartial = inputDistinctive.some(idw => idw.length >= 3 && (pdw.includes(idw) || idw.includes(pdw)));
        if (!isPartial) {
          score -= 3;
        }
      }
    }

    // Penalty for unmatched distinctive words from input
    for (const idw of inputDistinctive) {
      if (!pTokenSet.has(idw)) {
        const isPartial = pDistinctive.some(pdw => pdw.length >= 3 && (pdw.includes(idw) || idw.includes(pdw)));
        if (!isPartial) {
          score -= 3;
        }
      }
    }

    const currentLen = pFullName.length;
    const lengthDiff = Math.abs(cleanRaw.length - currentLen);

    if (score > bestScore) {
      bestScore = score;
      bestMatch = p;
      minLengthDiff = lengthDiff;
    } else if (score > 0 && score === bestScore) {
      if (lengthDiff < minLengthDiff) {
        bestMatch = p;
        minLengthDiff = lengthDiff;
      }
    }
  }

  if (bestScore >= 3) {
    return bestMatch;
  }

  return undefined;
}
