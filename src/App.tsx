import React, { useState, useEffect, useRef, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Routes, Route, Navigate, useLocation, Link } from "react-router-dom";
import {
  LayoutDashboard,
  Package,
  FileText,
  Lock,
  UploadCloud,
  Plus,
  Search,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Pencil,
  X,
  Menu,
  Settings,
  Download,
  Trash2,
  Table,
  RefreshCcw,
  Wrench,
  ShoppingBag,
  ArrowRight,
  Undo,
  Calendar,
  Megaphone,
  TrendingUp,
  Check,
  Eye,
  BookOpen,
  Sparkles,
  Type,
  Layout,
  AlertTriangle,
  Database,
  Copy,
  Save,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Percent,
  Tag,
  BarChart3
} from "lucide-react";
import {
  subscribeToProducts,
  subscribeToSales,
  subscribeToIncomingGoods,
  upsertProduct,
  deleteProduct,
  deleteProductsBatch,
  processSale,
  addSaleRecord,
  processSalesBulk,
  processSalesDSBulk,
  deleteAllProducts,
  deleteAllSales,
  deleteAllIncomingGoods,
  deleteSale,
  deleteSalesBatch,
  updateSale,
  addIncomingGood,
  updateIncomingGood,
  deleteIncomingGood,
  subscribeToSalesDS,
  addSaleDSRecord,
  deleteSaleDS,
  updateSaleDS,
  deleteAllSalesDS,
  Product,
  Sale,
  IncomingGood,
  SaleDS,
  Iklan,
  WeeklySale,
  subscribeToIklan,
  addIklanRecord,
  updateIklan,
  deleteIklan,
  deleteAllIklan,
  subscribeToWeeklySales,
  addWeeklySaleRecord,
  updateWeeklySale,
  deleteWeeklySale,
  deleteAllWeeklySales,
  StorefrontBanner,
  subscribeToBanners,
  addBanner,
  deleteBanner,
  BrandingSettings,
  subscribeToBranding,
  fetchDsHppCatalog,
  saveDsHppCatalog,
} from "./services";
import Papa from "papaparse";
import { Storefront } from "./storefront/Storefront";
import { CustomerReviews } from "./storefront/CustomerReviews";
import { AdminReviews } from "./components/AdminReviews";
import { KatalogTab } from "./components/KatalogTab";
import { BrandingTab } from "./components/BrandingTab";
import { SortableHeader } from "./components/SortableHeader";
import { SearchableProductSelect } from "./components/SearchableProductSelect";
import { BannerUploadManager } from "./components/BannerUploadManager";
import { CatalogPage } from "./components/CatalogPage";
import {
  DROPSHIP_SUPPLIERS,
  DEFAULT_SUPPLIER_CONFIGS,
  DEFAULT_SUPPLIER_EXPORT_CONFIGS,
  ExportRule,
  SupplierExportConfig,
  ExportPreset,
  SupplierConfig,
  AllSupplierConfigs,
} from "./utils/supplierConfigs";
import {
  compressImageFile,
  parseToDate,
  parseTimeString,
  getCombinedDateTime,
  exportToCsv,
  exportDSReceiptsToCSV,
  findAutoMatch,
  normalizeLensTokens,
  normalizeOrderDate,
  getRecordTimestamp,
  WEEKS_DEFINITION,
} from "./utils/helpers";
import {
  parseProductName,
  applyGlobalReplacements,
  parseFormatAkumaucantik,
  parseFormatKim,
  parseFormatShopee,
  parseFormatSisse,
  parseFormatAnna,
} from "./utils/parsers";
import { DeleteModals } from "./components/modals/DeleteModals";
import { IncomingGoodModal } from "./components/modals/IncomingGoodModal";
import { IncomingTextModal } from "./components/modals/IncomingTextModal";
import { WeeklySaleModal } from "./components/modals/WeeklySaleModal";
import { IklanModal } from "./components/modals/IklanModal";
import { ExportDSModal } from "./components/modals/ExportDSModal";
import { ExportStockModal } from "./components/modals/ExportStockModal";
import { SupplierExportModal } from "./components/modals/SupplierExportModal";
import { ProgressModals } from "./components/modals/ProgressModals";
import { DsHppModal } from "./components/modals/DsHppModal";
import {
  DsHppItem,
  DsHppAnalysisResult,
  DEFAULT_DS_HPP_CATALOG,
  analyzeDsHpp,
  computeRecommendedInputHpp,
} from "./utils/dsHppCatalog";
import { ShopeeAnalyticsApp } from "./components/shopee-analytics/ShopeeAnalyticsApp";


function AppContent({ sharedProducts, sharedBanners, sharedBranding, sharedLoadingProducts = false, dbError = null }: { sharedProducts: Product[]; sharedBanners: StorefrontBanner[]; sharedBranding: BrandingSettings; sharedLoadingProducts?: boolean; dbError?: { message: string; suggestedIp?: string } | null }) {
  const [products, setProducts] = useState<Product[]>(sharedProducts);
  const [banners, setBanners] = useState<StorefrontBanner[]>(sharedBanners || []);
  const [branding, setBranding] = useState<BrandingSettings>(sharedBranding);

  useEffect(() => {
    setProducts(sharedProducts);
  }, [sharedProducts]);

  useEffect(() => {
    if (sharedBanners) {
      setBanners(sharedBanners);
    }
  }, [sharedBanners]);

  useEffect(() => {
    if (sharedBranding) {
      setBranding(sharedBranding);
    }
  }, [sharedBranding]);

  const findSupplierForProduct = (name: string): string => {
    if (!name) return "";
    const cleanName = name.trim().toLowerCase();
    const match = products.find(p => {
      const pName = (p.namaBarang || "").trim().toLowerCase();
      const pCode = (p.kodeBarang || "").trim().toLowerCase();
      return cleanName.includes(pName) || pName.includes(cleanName) || cleanName.includes(pCode);
    });
    return match ? (match.supplier || "") : "";
  };

  const [sales, setSales] = useState<Sale[]>([]);
  const [salesDS, setSalesDS] = useState<SaleDS[]>([]);
  const [incomingGoods, setIncomingGoods] = useState<IncomingGood[]>([]);
  const [iklanList, setIklanList] = useState<Iklan[]>([]);
  const [weeklySalesList, setWeeklySalesList] = useState<WeeklySale[]>([]);
  const [loadingSales, setLoadingSales] = useState(true);
  const [loadingSalesDS, setLoadingSalesDS] = useState(true);
  const [loadingIncoming, setLoadingIncoming] = useState(true);
  const [loadingIklan, setLoadingIklan] = useState(true);
  const [loadingWeekly, setLoadingWeekly] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [loginError, setLoginError] = useState("");
  const [hasCustomPassword, setHasCustomPassword] = useState(false);

  const queryClient = useQueryClient();

  const ROW_HEIGHT = 48; // Standard row height in pixels
  const VISIBLE_ROWS_COUNT = 15; // Number of rows fully rendered simultaneously in the viewport

  useEffect(() => {
    fetch('/api/admin/check-config')
      .then(async (res) => {
        if (!res.ok) {
          const text = await res.text();
          throw new Error(text || res.statusText);
        }
        return res.json();
      })
      .then(data => {
        if (data && data.hasCustomPassword) {
          setHasCustomPassword(true);
        }
      })
      .catch(err => {
        console.error('Failed to check admin password config:', err.message);
      });
  }, []);

  const [activeTab, setActiveTab] = useState("form"); // form, stok_barang, database_penjualan
  const [pengaturanSubTab, setPengaturanSubTab] = useState<"sync" | "rules" | "maintenance">("sync");
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [databaseSubTab, setDatabaseSubTab] = useState<"regular" | "dropship">("regular");
  const [parsingMode, setParsingMode] = useState<"standard" | "shopee" | "kim">("standard");
  const [replacementGlobal, setReplacementGlobal] = useState<{ old: string; new: string }[]>(() => {
    const saved = localStorage.getItem("replacementGlobal");
    if (saved) return JSON.parse(saved);
    return [
      { old: "-0.00", new: "Normal" },
      { old: "(Min. Order 10 Btl) Cairan Air Tetes Mata Softlens X2 Contacts O2 15ml Freshkon Simi A+ Be Seen 15ml Variasi: A+ 10ml", new: "A+ 10ml" },
      { old: "[ COD ] Eye Tools Opener Alat Pakai Bantu Pasang Pakai Softlens Pemula Lensa Kontak Contact Lenses Mudah Praktis Variasi: Pink (Merah Muda)", new: "Alat Pakai Softlens PINK" },
      { old: "[ COD ] Eye Tools Opener Alat Pakai Bantu Pasang Pakai Softlens Pemula Lensa Kontak Contact Lenses Mudah Praktis Variasi: Blue (Biru)", new: "Alat Pakai Softlens TOSCA" },
      { old: "FREE BOX Eye Tools Opener Alat Bantu Pakai Softlens Pembuka Kelopak Mata Variasi: Trans Love Hijau", new: "Alat Pakai Softlens Transparant Green" },
      { old: "FREE BOX Eye Tools Opener Alat Bantu Pakai Softlens Pembuka Kelopak Mata Variasi: Trans Love Abu", new: "Alat Pakai Softlens Transparant Grey" },
      { old: "FREE BOX Eye Tools Opener Alat Bantu Pakai Softlens Pembuka Kelopak Mata Variasi: Trans Love Pink", new: "Alat Pakai Softlens Transparant Pink" },
      { old: "FREE BOX Eye Tools Opener Alat Bantu Pakai Pembuka Kelopak Mata Variasi: Trans Love Ungu", new: "Alat Pakai Softlens Transparant Violet" },
      { old: "[ COD ] Eye Tools Opener Alat Pakai Bantu Pasang Pakai Softlens Pemula Lensa Kontak Contact Lenses Mudah Praktis Variasi: White (Putih)", new: "Alat Pakai Softlens WHITE" },
      { old: "(Min. 10 Botol) Cairan Pembersih Softlens X2 Ice Simi A+ Be Seen Nicelook Sol8 60ml sd 360ml Variasi: BE SEEN 60ml", new: "Be Seen 60ml" },
      { old: "BERRYBLUE", new: "BERRY BLUE" },
      { old: "AIR BESSEN-60ML", new: "Be Seen 60ml" },
      { old: "CAIRAN SOFTLENS BIO TRUE 60ML TRAVEL SIZE EXP 2025/01 Variasi: 2025/01", new: "Bio True 60ml" },
      { old: "CAIRAN SOFTLENS BIO TRUE 60ML TRAVEL SIZE EXP 2025/01 Variasi: 2025/04", new: "Bio True 60ml" },
      { old: "CAIRAN SOFTLENS BIO TRUE 60ML TRAVEL SIZE EXP 2025/05 Variasi: 2025/05", new: "Bio True 60ml" },
      { old: "BOWN", new: "BROWN" },
      { old: "BRWN", new: "BROWN" },
      { old: "Softlens KPOP  K-POP | K POP & New KPOP Dia. 16.00 Big Eyes Minus -0.50 sd -2.75 By Exoticon Variasi: OCRE BROWN", new: "KPOP Ochre Brown" },
      { old: "Softlens KPOP  K-POP | K POP & New KPOP Dia. 16.00 Big Eyes Normal By Exoticon Variasi: OCRE BROWN", new: "KPOP Ochre Brown" },
      { old: "Softlens KPOP  K-POP | K POP & New KPOP Dia. 16.00 Big Eyes Minus -3.00 sd -6.00 By Exoticon Variasi: OCRE BROWN", new: "KPOP Ochre Brown" },
      { old: "TETES MATA FRESH-COMFORT-15ml", new: "Fresh Comfort 15ml" },
      { old: "(Min. Order 10 Btl) Cairan Air Tetes Mata Softlens X2 Contacts O2 15ml Freshkon Simi A+ Be Seen 15ml Variasi: FRESHKON 10ml", new: "FRESHKON 10ml" },
      { old: "(Min. Order 10 Btl) Cairan Air Tetes Mata Softlens X2 Contacts O2 15ml Freshkon Simi A+ Be Seen 15ml Variasi: O2 15ml", new: "O2 Comfort Drops 15ml" },
      { old: "GRAY", new: "Grey" },
      { old: "Idol Desire ", new: "I-dol Desire " },
      { old: "IDOL ROZE", new: "I-dol Roze" },
      { old: "Kotak Softlens ISI 3 PASANG Tempat Softlen Lenscase Kaida BEAR + Penjepit Variasi: LINE isi 3", new: "Lenscase 3in1 LINE" },
      { old: "Kotak Softlens ISI 3 PASANG Tempat Softlen Lenscase Kaida BEAR + Penjepit Variasi: BEAR isi 3", new: "Lenscase 3in1 We Are Bears" },
      { old: "Softlens Living Color Lily Dia. 14.40 Big Eyes Minus -0.50 sd -6.00 By Irislab Variasi:", new: "LILY" },
      { old: "Softlens Living Color Lily Dia. 14.40 Big Eyes Normal By Irislab Variasi:", new: "LILY" },
      { old: "SOFTLENS LILY GREY (-0.50 S/D -6.00) Variasi:", new: "LILY GREY" },
      { old: "Softlens Macaron Dia. 14.50mm Natural Look Minus -0.50 sd -6.00 By CTK Variasi:", new: "MACARON" },
      { old: "Softlens Macaron Dia. 14.50mm Natural Look Normal By CTK Variasi:", new: "MACARON" },
      { old: "Softlens Macaron Dia. 14.50mm Natural Look Minus -0.50 sd -6.00 By CTK Variasi: ALMOND BROWN,", new: "MACARON ALMOND " },
      { old: "Softlens Macaron Dia. 14.50mm Natural Look Normal By CTK Variasi: ALMOND BROWN,NORMAL  0.00", new: "MACARON ALMOND NORMAL" },
      { old: "MAKI BROWN DREAMCOLOR (NORMAL S/D -6.00) Variasi:", new: "MAKI" },
      { old: "MAKI GREY DREAMCOLOR (NORMAL s/d -8.00) Variasi:", new: "MAKI" },
      { old: "MATAKE GREY DREAMCOLOR (NORMAL S/D -10.00) Variasi:", new: "MATAKE" },
      { old: "MATAKE BROWN DREAMCOLOR DC1 (NORMAL S/D -10.00) 14.5MM Variasi:", new: "MATAKE BROWN" },
      { old: "MATAKE BROWN DREAMCOLOR DC1 (NORMAL S/D -10.00) 14.5MM Variasi: BROWN", new: "MATAKE BROWN" },
      { old: "Softlens Living Color Mini Circle Dia. 14.00 Minus -0.50 sd -6.00 By Irislab Variasi: CHOCO BROWN,", new: "Mini Circle Choco " },
      { old: "Softlens Living Color Mini Circle Dia. 14.00 Normal By Irislab Variasi: CHOCO BRWN,", new: "Mini Circle Choco " },
      { old: "Softlens Living Color Mini Circle Dia. 14.00 Minus -0.50 sd -6.00 By Irislab Variasi: HONEY BROWN,", new: "MINI CIRCLE HONEY " },
      { old: "(COD) SOFTLENS LIVING COLOR MINI CIRCLE - ICE GREY NORMAL & MINUS - 0.50 SD - 6.00 Variasi: ICE GREY,", new: "Mini Circle Ice " },
      { old: "Softlens Living Color Mini Circle Dia. 14.00 Normal By Irislab Variasi: ICE GREY,", new: "Mini Circle Ice " },
      { old: "Softlens Living Color Mini Circle Dia. 14.00 Minus -0.50 sd -6.00 By Irislab Variasi: OCEAN GREY,", new: "MINI CIRCLE OCEAN " },
      { old: "Softlens Living Color Mini Circle Dia. 14.00 Normal By Irislab Variasi: OCEAN GREY,", new: "MINI CIRCLE OCEAN " },
      { old: "MINI EMMA BROWN (NORMAL S/D -4.00) Variasi: ", new: "Mini Emma Brown " },
      { old: "Softlens Newbluk Dia. 15.00mm Natural Look Minus -0.50 sd -6.00 By CTK Variasi:", new: "NEWBLUK" },
      { old: "Softlens Newbluk Dia. 15.00mm Natural Look Normal By CTK Variasi:", new: "NEWBLUK" },
      { old: "(COD) SOFTLENS CTK NEW MORE DUBAI - CRYSTAL GREY 0.00 S.D - 6.00 Variasi:", new: "NMD" },
      { old: "(COD) SOFTLENS CTK NEW MORE DUBAI - GALAXY GREY 0.00 S.D - 6.00 Variasi:", new: "NMD" },
      { old: "(COD) SOFTLENS CTK NEW MORE DUBAI - HONEY BROWN 0.00 S.D - 6.00 Variasi:", new: "NMD" },
      { old: "(COD) SOFTLENS CTK NEW MORE DUBAI - MARBLE GREY 0.00 S.D - 6.00 Variasi:", new: "NMD" },
      { old: "(COD) SOFTLENS CTK NEW MORE DUBAI - OCRE ASH 0.00 S.D - 6.00 Variasi:", new: "NMD" },
      { old: "(COD) SOFTLENS CTK NEW MORE DUBAI - OCRE BROWN 0.00 S.D - 6.00 Variasi:", new: "NMD" },
      { old: "(COD) SOFTLENS CTK NEW MORE DUBAI - OCRE KAKAO 0.00 S.D - 6.00 Variasi:", new: "NMD" },
      { old: "(COD) SOFTLENS NEW MORE DUBAI - NORMAL DIA. 14.50MM BEST SELLER Variasi:", new: "NMD" },
      { old: "Softlens New More Dubai Dia. 14.50 Natural Look Minus -0.50 sd -1.75 By CTK Variasi:", new: "NMD" },
      { old: "Softlens New More Dubai Dia. 14.50 Natural Look Minus -2.00 sd -3.25 By CTK Variasi:", new: "NMD" },
      { old: "Softlens New More Dubai Dia. 14.50 Natural Look Minus -3.50 sd -4.50 By CTK Variasi:", new: "NMD" },
      { old: "Softlens New More Dubai Dia. 14.50 Natural Look Normal By CTK Variasi:", new: "NMD" },
      { old: "(COD) SOFTLENS NEW MORE DUBAI - NORMAL DIA. 14.50MM BEST SELLER Variasi: CRYSTALL GREY,", new: "NMD Crystal Grey " },
      { old: "MALT NORMAL", new: "NORMAL" },
      { old: "NORMAL ", new: "NORMAL" },
      { old: "NORMAL  0.00", new: "NORMAL" },
      { old: "(Minimal Order 10 Botol) Cairan Air Tetes Mata Softlens X2 Contacts O2 15ml Freshkon Simi A+ 10ml Be Seen 15ml Variasi: O2 15ml", new: "O2 Comfort Drops 15ml" },
      { old: "Cairan Tetes Mata Softlens O2 15ml Fresh & Comfort With Oxygen Variasi: AIR TETES MATA,O2 - 15 ML", new: "O2 Comfort Drops 15ml" },
      { old: "Alat Bantu Cuci Softlens Manual | Steamer Softlens Manual Variasi: STEAMER SOFTLENS", new: "Pencuci Manual" },
      { old: "(COD) PINSET SOFTLENS / ALAT PENJEPIT SOFTLENS Variasi: PINSET 2 IN 1", new: "Pinset" },
      { old: "HPT Tweezer Penjepit Softlens Capitan Contact Lens Jepitan Pencabut Lensa Kontak Mata Softlens Variasi: PUTIH", new: "Pinset" },
      { old: "Air softlens / CAIRAN SOFTLENS RENU FRESH 60ML TRAVEL SIZE Variasi: EXP 2025/03", new: "Renu 60ml" },
      { old: "Softlens Russian Velvet Dia. 14.50mm Minus -3.00 sd -6.00 By Exoticon Variasi: IRINA - GREY,", new: "Russian Velvet Irina Grey " },
      { old: "Softlens Russian Velvet Dia. 14.50mm Minus -0.50 sd -2.75 By Exoticon Variasi: IRINA - GREY,", new: "Russian Velvet Irina Grey " },
      { old: "Softlens Russian Velvet Dia. 14.50mm Normal By Exoticon Variasi: IRINA - GREY,", new: "Russian Velvet Irina Grey " },
      { old: "(Grosir Min. 10 Botol) Cairan Pembersih Softlens X2 Ice Simi A+ Be Seen Nicelook Sol8 60ml sd 360ml Variasi: SOL-8 60ml", new: "SOL-8 60ML" },
      { old: "(COD) SOFTLENS LIVING COLOR SPANISH - CARAMEL BROWN NORMAL S.D - 6.00 Variasi:", new: "SPANISH" },
      { old: "(COD) SOFTLENS LIVING COLOR SPANISH - MALT GREY NORMAL S.D - 6.00 Variasi:", new: "SPANISH" },
      { old: "(COD) SOFTLENS LIVING COLOR SPANISH - PASTEL GREY NORMAL S.D - 6.00 Variasi:", new: "SPANISH" },
      { old: "SOFTLENS SPANISH CARAMEL (NORMAL S/D -6.00) Variasi:", new: "Spanish Caramel Brown" },
      { old: "CRYSTALL", new: "CRYSTAL" },
      { old: "SOFTLENS SPANISH CARAMEL (NORMAL S/D -6.00) Variasi: CARAMEL", new: "Spanish Caramel Brown" },
      { old: "SOFTLENS LIVING COLOR SPANISH NORMAL S.D -6.00 14.4 MM Variasi: SPANISH CARAMEL,", new: "Spanish Caramel Brown " },
      { old: "SOFTLENS SPANISH GRANOLA (NORMAL S/D -6.00) Variasi: GRANOLA NORMAL", new: "SPANISH GRANOLA BROWN NORMAL" },
      { old: "SOFTLENS SPANISH MALT (NORMAL S/D -6.00) Variasi:", new: "SPANISH MALT GREY" },
      { old: "SOFTLENS LIVING COLOR SPANISH NORMAL S.D -6.00 14.4 MM Variasi: SPANISH MALT,", new: "Spanish Malt Grey " },
      { old: "SOFTLENS SPANISH PASTEL (NORMAL S/D -6.00) Variasi:", new: "SPANISH PASTEL GREY" },
      { old: "SOFTLENS LIVING COLOR SPANISH NORMAL S.D -6.00 14.4 MM Variasi: SPANIS PASTEL,", new: "Spanish Pastel Grey " },
      { old: "(COD) SOFTLENS CTK - TRAPEZIUM - BELLA SMOKY NORMAL S/D -6.00 Variasi:", new: "Trapezium" },
      { old: "Softlens Trapezium Betel & Bella Series Dia. 14.50mm Natural Look Normal By CTK Variasi:", new: "Trapezium" },
      { old: "Softlens Trapezium Betel & Bella Series Dia. 14.50mm Natural Look Normal By CTK Variasi: BELLA MOCHA,", new: "Trapezium Bella Mocha Brown " },
      { old: "Softlens Trapezium Betel & Bella Series Dia. 14.50mm Natural Look Minus -0.50 sd -2.75 By CTK Variasi: BELLA ONYX,", new: "Trapezium Bella Onyx Black " },
      { old: "Softlens Trapezium Betel & Bella Series Dia. 14.50mm Natural Look Minus -3.00 sd -6.00 By CTK Variasi: BELLA ONYX,", new: "Trapezium Bella Onyx Black " },
      { old: "Softlens Trapezium Betel & Bella Series Dia. 14.50mm Natural Look Normal By CTK Variasi: BELLA ONYX,NORMAL", new: "Trapezium Bella Onyx Black Normal" },
      { old: "Case BESAR Bear Cat Panda Dog Bunny Duck Pink Dora Kotak Softlens 3D Tempat Lensa Capit Tongkat Variasi: 24 - BIG Bebek Topi", new: "Travel Kit Duck Hat" },
      { old: "Case BESAR Bear Cat Panda Dog Bunny Duck Pink Dora Kotak Softlens 3D Tempat Lensa Capit Tongkat Variasi: 23 - BIG Bebek Koyo", new: "Travel Kit Duck Plester" },
      { old: "2in1 Case Lensa Mini Softlens Baby Bunny Cat Rabbit Bear Line Brown Premium / Wadah Soflens isi 2 in 1 Travel Kit Mini Cute Lucu / Tempat Softlen Kotak Soflen T Kit 09 Variasi: H", new: "Travel Kit Hologram Bear Flower" },
      { old: "2in1 Case Lensa Mini Baby Bunny Cat Rabbit Bear Line Brown Premium / Wadah Soflens isi 2 in 1 Travel Kit Mini Cute Lucu / Tempat Softlen Kotak Soflen T Kit 09 Variasi: I", new: "Travel Kit Hologram Bear Lemon" },
      { old: "2in1 Case Lensa Mini Softlens Baby Bunny Cat Rabbit Bear Line Brown Premium / Wadah Soflens isi 2 in 1 Travel Kit Mini Cute Lucu / Tempat Softlen Kotak Soflen T Kit 09 Variasi: J", new: "Travel Kit Hologram Carrot Rabbit" },
      { old: "2in1 Case Lensa Mini Softlens Baby Bunny Cat Rabbit Bear Line Brown Premium / Wadah Soflens isi 2 in 1 Travel Kit Mini Cute Lucu / Tempat Softlen Kotak Soflen T Kit 09 Variasi: G", new: "Travel Kit Hologram Stripes" },
      { old: "Case BESAR Bear Cat Panda Dog Bunny Duck Pink Dora Kotak Softlens 3D Tempat Lensa Capit Tongkat Variasi: 7 -BIG Pink Segitiga", new: "Travel Kit Kakao Apeach" },
      { old: "Case BESAR Bear Cat Panda Dog Bunny Duck Pink Dora Kotak Softlens 3D Tempat Lensa Capit Tongkat Variasi: 6 - BIG Dog Kuning", new: "Travel Kit Kakao Ryan" },
      { old: "Tempat Soflens Kapsul Premium Travel Kit Kotak Softlens Capsul Oval Bulat / Travel Kit Mini Brown Line Softlen + Capitan - T Kit 25 Variasi: Biru", new: "Travel Kit Kapsul Blue" },
      { old: "Tempat Soflens Kapsul Premium Travel Kit Kotak Softlens Capsul Oval Bulat / Travel Kit Mini Brown Line Softlen + Capitan - T Kit 25 Variasi: Cream Tua", new: "Travel Kit Kapsul Cream" },
      { old: "Tempat Soflens Kapsul Premium Travel Kit Kotak Softlens Capsul Oval Bulat / Travel Kit Mini Brown Line Softlen + Capitan - T Kit 25 Variasi: Hijau Tua", new: "Travel Kit Kapsul Green" },
      { old: "Tempat Soflens Kapsul Premium Travel Kit Kotak Softlens Capsul Oval Bulat / Travel Kit Mini Brown Line Softlen + Capitan - T Kit 25 Variasi: Orange", new: "Travel Kit Kapsul Peach" },
      { old: "Tempat Soflens Kapsul Premium Travel Kit Kotak Softlens Capsul Oval Bulat / Travel Kit Mini Brown Line Softlen + Capitan - T Kit 25 Variasi: Pink", new: "Travel Kit Kapsul Pink" },
      { old: "Tempat Soflens Kapsul Premium Travel Kit Kotak Softlens Capsul Oval Bulat / Travel Kit Mini Brown Line Softlen + Capitan - T Kit 25 Variasi: Ungu Tua", new: "Travel Kit Kapsul Violet" },
      { old: "Kotak Softlens Love Pita Transparan Premium / Travel Kit Tempat Kotak Transparant Soflens / Case Softlen Bening + Jepitan + Botol Variasi: Love Biru", new: "Travel Kit Transparant Love Tosca" },
      { old: "Kotak Softlens Love Pita Transparan Premium / Travel Kit Tempat Kotak Transparant Soflens / Case Softlen Bening + Jepitan + Botol Variasi: Love Pink", new: "Travel Kit Transparant Love Pink" },
      { old: "Kotak Softlens Love Pita Transparan Premium / Travel Kit Tempat Kotak Transparant Soflens / Case Softlen Bening + Jepitan + Botol Variasi: Love Ungu", new: "Travel Kit Transparant Love Violet" },
      { old: "Kotak Softlens L-I-N-E 3D / Travel Kit Soflens Karakter Animal Variasi: BROWN", new: "Travel Kit Line Brown" },
      { old: "Kotak Softlens L-I-N-E 3D / Travel Kit Soflens Karakter Animal Variasi: PUTIH", new: "Travel Kit Line Cony" },
      { old: "Kotak Softlens Love Pink Rose Premium / Tempat Softlens Heart Hati Merah Free Capitan Tongkat Stik Kaida / Tempat Softlens Love Cute Case Transparant Softlen / Travel Kit Mini Fashion + Stick Variasi: Maroon - Bear", new: "Travel Kit Mini 3D Bear" },
      { old: "Kotak Softlens Love Pink Rose Premium / Tempat Softlens Heart Hati Merah Free Capitan Tongkat Stik Kaida / Tempat Softlens Love Cute Case Transparant Softlen / Travel Kit Mini Fashion + Stick Variasi: Maroon - Cherry", new: "Travel Kit Mini 3D Cherry" },
      { old: "Kotak Softlens Love Pink Rose Premium / Tempat Softlens Heart Hati Merah Free Capitan Tongkat Stik Kaida / Tempat Softlens Love Cute Case Transparant Softlen / Travel Kit Mini Fashion + Stick Variasi: Maroon - Girl", new: "Travel Kit Mini 3D Girl" },
      { old: "Kotak Softlens Love Pink Rose Premium / Tempat Softlens Heart Hati Merah Free Capitan Tongkat Stik Kaida / Tempat Softlens Love Cute Case Transparant Softlen / Travel Kit Mini Fashion + Stick Variasi: Maroon - Strawberry", new: "Travel Kit Mini 3D Strawberry" },
      { old: "Tempat Softlens KARAKTER ANIMAL / Kotak Lensa + Capitan + Tongkat / Kaida Mini Lucu Kotak Softlen / Box Soflens Variasi: 29", new: "Travel Kit Mini Karakter 1" },
      { old: "Tempat Softlens KARAKTER ANIMAL / Kotak Lensa + Capitan + Tongkat / Kaida Mini Lucu Kotak Softlen / Box Soflens Variasi: 40", new: "Travel Kit Mini Karakter 2" },
      { old: "Tempat Softlens KARAKTER ANIMAL / Kotak Lensa + Capitan + Tongkat / Kaida Mini Lucu Kotak Softlen / Box Soflens Variasi: 13", new: "Travel Kit Mini Karakter 3" },
      { old: "Tempat Softlens KARAKTER ANIMAL / Kotak Lensa + Capitan + Tongkat / Kaida Mini Lucu Kotak Softlen / Box Soflens Variasi: 17", new: "Travel Kit Mini Karakter 4" },
      { old: "Tempat Softlens KARAKTER ANIMAL / Kotak Lensa + Capitan + Tongkat / Kaida Mini Lucu Kotak Softlen / Box Soflens Variasi: 15", new: "Travel Kit Mini Karakter 5" },
      { old: "Tempat Softlens KARAKTER ANIMAL / Kotak Lensa + Capitan + Tongkat / Kaida Mini Lucu Kotak Softlen / Box Soflens Variasi: 25", new: "Travel Kit Mini Karakter 6" },
      { old: "Tempat Softlens KARAKTER ANIMAL / Kotak Lensa + Capitan + Tongkat / Kaida Mini Lucu Kotak Softlen / Box Soflens Variasi: 45", new: "Travel Kit Mini Karakter 7" },
      { old: "Tempat Softlens KARAKTER ANIMAL / Kotak Lensa + Capitan + Tongkat / Kaida Mini Lucu Kotak Softlen / Box Soflens Variasi: 18", new: "Travel Kit Mini Karakter 8" },
      { old: "Case BESAR Bear Cat Panda Dog Bunny Duck Pink Dora Kotak Softlens 3D Tempat Lensa Capit Tongkat Variasi: 5 - BIG Smile White", new: "Travel Kit Moon Smile" },
      { old: "Case BESAR Bear Cat Panda Dog Bunny Duck Pink Dora Kotak Softlens 3D Tempat Lensa Capit Tongkat Variasi: 3 - BIG Laugh White", new: "Travel Kit Moon Wink Moon" },
      { old: "Case BESAR Bear Cat Panda Dog Bunny Duck Pink Dora Kotak Softlens 3D Tempat Lensa Capit Tongkat Variasi: 2 - BIG Black Cat", new: "Travel Kit Sailor Moon Black" },
      { old: "Case BESAR Bear Cat Panda Dog Bunny Duck Pink Dora Kotak 3D Tempat Lensa Capit Tongkat Variasi: 1 - BIG White Cat", new: "Travel Kit Sailor Moon White" },
      { old: "Travel Kit Transparant 2in1 Grey", new: "Travel Kit Transparant 2in1 Grey" },
      { old: "Kotak Softlens Transparan Premium 2in1 / Travel Kit Tempat Kotak Transparant Soflens 2 IN 1 / Case Softlen Bening + Jepitan + Botol Variasi: 2in1 Bunga", new: "Travel Kit Transparant 2in1 Flower" },
      { old: "Kotak Softlens Transparan Premium 2in1 / Travel Kit Tempat Kotak Transparant Soflens 2 IN 1 / Case Softlen Bening + Jepitan + Botol Variasi: 2in1 Abu", new: "Travel Kit Transparant 2in1 Grey" },
      { old: "Kotak Softlens Transparan Premium 2in1 / Travel Kit Tempat Kotak Transparant Soflens 2 IN 1 / Case Softlen Bening + Jepitan + Botol Variasi: 2in1 Pink", new: "Travel Kit Transparant 2in1 Pink" },
      { old: "Kotak Softlens Transparan Premium 2in1 / Travel Kit Tempat Kotak Transparant Soflens 2 IN 1 / Case Softlen Bening + Jepitan + Botol Variasi: 2in1 Ungu", new: "Travel Kit Transparant 2in1 Violet" },
      { old: "Kotak Softlens Transparan Premium 2in1 / Travel Kit Tempat Kotak Transparant Soflens 2 IN 1 / Case Softlen Bening + Jepitan + Botol Variasi: 2in1 Putih", new: "Travel Kit Transparant 2in1 White" },
      { old: "Kotak Softlens Transparan Premium / Travel Kit Tempat Kotak Transparant Soflens / Case Softlen Bening + Jepitan + Botol Variasi: Biru Muda", new: "Travel Kit Transparant Blue" },
      { old: "MSBS Softlens Case Bening Plastik Tempat Kontak Lensa + Penjepit + Tongkat Tempat Softlens Bening Satu Set Tempat Kontak Lensa Mata Variasi: BIRU MUDA", new: "Travel Kit Transparant Blue" },
      { old: "Kotak Softlens Transparan Premium / Travel Kit Tempat Kotak Transparant Soflens / Case Softlen Bening + Jepitan + Botol Variasi: Pink", new: "Travel Kit Transparant Pink" },
      { old: "MSBS Softlens Case Bening Plastik Tempat Kontak Lensa + Penjepit + Tongkat Tempat Softlens Bening Satu Set Tempat Kontak Lensa Mata Variasi: PINK MUDA", new: "Travel Kit Transparant Pink" },
      { old: "Kotak Softlens Transparan Premium / Travel Kit Tempat Kotak Transparant Soflens / Case Softlen Bening + Jepitan + Botol Variasi: Ungu", new: "Travel Kit Transparant Violet" },
      { old: "MSBS Softlens Case Bening Plastik Tempat Kontak Lensa + Penjepit + Tongkat Tempat Softlens Bening Satu Set Tempat Kontak Lensa Mata Variasi: LILAC", new: "Travel Kit Transparant Violet" },
      { old: "Kotak Softlens Transparan Premium / Travel Kit Tempat Kotak Transparant Soflens / Case Softlen Bening + Jepitan + Botol Variasi: Hijau", new: "Travel Kit Transparant Tosca" },
      { old: "Case BESAR Bear Cat Panda Dog Bunny Duck Pink Dora Kotak Softlens 3D Tempat Lensa Capit Tongkat Variasi: 17 - BIG Bear Brown", new: "Travel Kit We Are Bears Alaska" },
      { old: "Case BESAR Bear Cat Panda Dog Bunny Duck Pink Dora Kotak Softlens 3D Tempat Lensa Capit Tongkat Variasi: 14 - BIG Bear Choco", new: "Travel Kit We Are Bears Grizzly" },
      { old: "Case BESAR Bear Cat Panda Dog Bunny Duck Pink Dora Kotak Softlens 3D Tempat Lensa Capit Tongkat Variasi: 16 - BIG Bear White", new: "Travel Kit We Are Bears Ice Bear" },
      { old: "Case BESAR Bear Cat Panda Dog Bunny Duck Pink Dora Kotak Softlens 3D Tempat Lensa Capit Tongkat Variasi: 15 - BIG Bear Gray", new: "Travel Kit We Are Bears Panda" },
      { old: "SOFTLENS LIVIGN COLOR - TWILIGHT - ECLIPSE GREY NORMAL DAN MINUS Variasi:", new: "TWILIGHT" },
      { old: "SOFTLENS LIVIGN COLOR - TWILIGHT - LUNAR GREY NORMAL DAN MINUS Variasi:", new: "TWILIGHT" },
      { old: "SOFTLENS LIVIGN COLOR - TWILIGHT - TERRA BROWN NORMAL DAN MINUS Variasi:", new: "TWILIGHT" },
      { old: "Softlens Living Color Twilight Dia. 14.20 Natural Normal By Irislab Variasi:", new: "TWILIGHT" },
      { old: "LIVING COLOR TWILIGHT ECLIPSE ( -0.50 S/ -6.00) Variasi:", new: "Twilight Eclipse Grey" },
      { old: "Softlens Living Color Twilight Dia. 14.20 Natural Minus -0.50 sd -6.00 By Irislab Variasi: ECLIPSE GREY,", new: "Twilight Eclipse Grey " },
      { old: "Softlens Living Color Twilight Dia. 14.20 Natural Minus -0.50 sd -6.00 By Irislab Variasi: LUNAR GREY,", new: "Twilight Lunar Grey " },
      { old: "TWILIGHT TERRA BROWN ( NORMAL S/D -6.00) Variasi:", new: "TWILIGHT TERRA BROWN" },
      { old: "Softlens Living Color Twilight Dia. 14.20 Natural Minus -0.50 sd -6.00 By Irislab Variasi: TERRA BROWN,", new: "TWILIGHT TERRA BROWN " },
      { old: "LIVING COLOR TWILIGHT (NORMAL ONLY) Variasi: TERRA BROWN", new: "Twilight Terra Brown Normal" },
      { old: "Softlens X2 Clear 12 Bln & Miimoo Clear 6 Bln Minus -0.50 sd -10.00 (Harga Perbox/Botol isi 1 lensa) Variasi:", new: "X2 CLEAR" },
      { old: "SOFTLENS X2 CLEAR 12 MONTHS - 0.50 SD - 10.00 Variasi: CLEAR/BENING", new: "X2 CLEAR" },
      { old: "(Grosir Min. 10 Botol) Cairan Pembersih Softlens X2 Ice Simi A+ Be Seen Nicelook Sol8 60ml sd 360ml Variasi: X2 60ml", new: "X2 Comfort 60ml" },
      { old: "Cairan Pembersih Softlens | Air Cuci Softlens X2 60ml Extra Comfort Multi Purpose Solution - Expired Maret 2028 Variasi: X2,60 ML", new: "X2 Comfort 60ml" },
      { old: "(Min. Order 10 Btl) Cairan Air Tetes Mata Softlens X2 Contacts O2 15ml Freshkon Simi A+ Be Seen 15ml Variasi: X2 CONTACTS 15ml", new: "X2 CONTACTS DROPS 15ML" },
      { old: "Cairan Tetes Mata Softlens X2 Contacts 15ml Fresh With HA - Expired Juli 2027 Variasi: X2 CONTACT,15 ML", new: "X2 CONTACTS DROPS 15ML" },
      { old: "Softlens Ice No. 8 Baby & Dol Eyes Minus -0.50 sd -2.75 By Exoticon Variasi: N8 BABY", new: "X2 Ice No.8" },
      { old: "Softlens Ice No. 8 Baby & Doll Eyes Normal By Exoticon Variasi: N8 BABY", new: "X2 Ice No.8" },
      { old: "SOFTLENS X2 ICE N8 GREY ( NORMAL S/D -10,00 ) Variasi: N8 GREY", new: "X2 ICE NO.8 Grey" }
    ];
  });

  const [replacementKim, setReplacementKim] = useState<{ old: string; new: string }[]>(() => {
    const saved = localStorage.getItem("replacementKim");
    if (saved) return JSON.parse(saved);
    return [
      { old: "CAIRAN X2 60ML", new: "X2 Comfort 60ml" },
      { old: "CAPITAN SOFTLEN NEW EDISI CAMPUR", new: "Pinset" },
      { old: "ICE N8", new: "X2 ICE NO.8" },
      { old: "MACARON BLUE", new: "MACARON BERRY BLUE" },
      { old: "MACARON CHOCO", new: "MACARON CHOCO BROWN" },
      { old: "MACARON GREY", new: "MACARON SUGAR GREY" },
      { old: "MORE DUBAI", new: "NMD" },
      { old: "NEW MORE DUBAI", new: "NMD" },
      { old: "NORMAL  0.00", new: "NORMAL" },
      { old: "PENCUCI SOFTLENS MANUAL PASTEL", new: "Pencuci Manual" },
      { old: "PENCUCI SOFTLENS MANUAL POLOS", new: "Pencuci Manual" },
      { old: "PLANO", new: "NORMAL" },
      { old: "TETES A+ 10ML", new: "A+ 10ml" },
      { old: "TETES FRESHKON 10ML", new: "Freshkon 10ml" },
      { old: "TETES X2 15 ML", new: "X2 Contacts Drops 15ml" },
      { old: "TOP GEL UNIVERSAL", new: "UNIVERSAL" },
      { old: "TRAPZ BELLA HAZEL", new: "Trapezium Bella Hazel" },
      { old: "TRAPZ BELLA ONYX", new: "Trapezium Bella Onyx Black" },
      { old: "TRAPZ BELLA SMOKY", new: "Trapezium Bella Smoky" },
      { old: "TRAPZ BETEL SEPIA", new: "Trapezium Betel Sepia" },
      { old: "TRAPZZ BELLA ONYX", new: "Trapezium Bella Onyx Black" },
      { old: "X2 KPOP OCHRE", new: "KPOP Ochre Brown" }
    ];
  });

  useEffect(() => {
    localStorage.setItem("replacementGlobal", JSON.stringify(replacementGlobal));
  }, [replacementGlobal]);


  useEffect(() => {
    localStorage.setItem("replacementKim", JSON.stringify(replacementKim));
  }, [replacementKim]);

  const [searchIklanQuery, setSearchIklanQuery] = useState("");
  const [showFullIklan, setShowFullIklan] = useState(false);
  const [iklanDisplayLimit, setIklanDisplayLimit] = useState(5);
  const [filterDuplicateIklanOnly, setFilterDuplicateIklanOnly] = useState(false);

  // Group duplicate advertisement order numbers (No. Pesanan)
  const duplicateIklanMap = useMemo(() => {
    const map = new Map<string, Iklan[]>();
    iklanList.forEach((iklan) => {
      const np = (iklan.noPesanan || "").trim().toLowerCase();
      if (np && np !== "-") {
        const list = map.get(np) || [];
        list.push(iklan);
        map.set(np, list);
      }
    });
    const dupes = new Map<string, Iklan[]>();
    map.forEach((items, key) => {
      if (items.length > 1) {
        dupes.set(key, items);
      }
    });
    return dupes;
  }, [iklanList]);

  const totalDuplicateIklanEntries = useMemo(() => {
    let count = 0;
    duplicateIklanMap.forEach((items) => {
      count += items.length;
    });
    return count;
  }, [duplicateIklanMap]);
  const [selectedReportYear, setSelectedReportYear] = useState<number>(() => new Date().getFullYear());
  const [expandedMonths, setExpandedMonths] = useState<Record<number, boolean>>(() => {
    const currentMonthNum = new Date().getMonth() + 1;
    return { [currentMonthNum]: true };
  });
  const [isIklanModalOpen, setIsIklanModalOpen] = useState(false);
  const [editingIklan, setEditingIklan] = useState<Partial<Iklan>>({});
  const [isWeeklyModalOpen, setIsWeeklyModalOpen] = useState(false);
  const [editingWeekly, setEditingWeekly] = useState<Partial<WeeklySale>>({});

  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [isConfirmDeleteModalOpen, setIsConfirmDeleteModalOpen] =
    useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const handleDeleteAllData = async () => {
    setIsDeleting(true);
    try {
      await deleteAllProducts();
      await deleteAllSales();
      await deleteAllSalesDS();
      await deleteAllIncomingGoods();
      await deleteAllIklan();
      await deleteAllWeeklySales();
      setIsConfirmDeleteModalOpen(false);
      alert("Database berhasil dikosongkan.");
    } catch (err) {
      alert("Gagal mengosongkan database.");
    } finally {
      setIsDeleting(false);
    }
  };
  const [importProgress, setImportProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);

  const [savingProgress, setSavingProgress] = useState<{
    current: number;
    total: number;
    title?: string;
  } | null>(null);

  // Product Form state
  const [namaBarang, setNamaBarang] = useState("");
  const [kodeBarang, setKodeBarang] = useState("");
  const [supplier, setSupplier] = useState("");
  const [hargaBeli, setHargaBeli] = useState("");
  const [hargaJual, setHargaJual] = useState("");
  const [stokAwal, setStokAwal] = useState("");
  const [stokBarang, setStokBarang] = useState(""); // This is for "Stok Barang Masuk"
  const [color, setColor] = useState("");
  const [bc, setBc] = useState("");
  const [kadarAir, setKadarAir] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [durasi, setDurasi] = useState("");
  const [gDia, setGDia] = useState("");
  const [diameter, setDiameter] = useState("");
  const [rating, setRating] = useState("");
  const [reviewsCount, setReviewsCount] = useState("");
  const [allowDualPower, setAllowDualPower] = useState(true);
  const [groupName, setGroupName] = useState("");

  // Product stats and stock map precomputation to completely avoid heavy O(N^2) loops during render
  const productStats = React.useMemo(() => {
    const prodIncoming = new Map<string, number>();
    const prodSales = new Map<string, number>();

    const kodeToProduct = new Map<string, Product>();
    products.forEach(p => {
      if (p.kodeBarang) {
        kodeToProduct.set(p.kodeBarang.trim().toLowerCase(), p);
      }
    });

    incomingGoods.forEach(ig => {
      let pId: string | undefined = ig.productId;
      if (!pId && ig.kodeBarang) {
        pId = kodeToProduct.get(ig.kodeBarang.trim().toLowerCase())?.id;
      }
      if (pId) {
        prodIncoming.set(pId, (prodIncoming.get(pId) || 0) + (ig.qty || 0));
      }
    });

    sales.forEach(s => {
      let pId: string | undefined = s.productId;
      if (!pId && s.kodeBarang) {
        pId = kodeToProduct.get(s.kodeBarang.trim().toLowerCase())?.id;
      }
      if (pId) {
        prodSales.set(pId, (prodSales.get(pId) || 0) + (s.qty || 0));
      }
    });

    return {
      incoming: prodIncoming,
      sales: prodSales,
      kodeToProduct
    };
  }, [products, sales, incomingGoods]);

  const productStockMap = React.useMemo(() => {
    const stockMap: Record<string, number> = {};
    const { incoming, sales: salesMap } = productStats;
    
    products.forEach(p => {
      const tt = p.id ? (salesMap.get(p.id) || 0) : 0;
      const tm = p.id ? (incoming.get(p.id) || 0) : 0;
      const finalStock = p.stokAwal + tm - tt;
      if (p.id) {
        stockMap[p.id] = finalStock;
      }
      if (p.kodeBarang) {
        stockMap[p.kodeBarang.trim().toLowerCase()] = finalStock;
      }
    });

    return stockMap;
  }, [products, productStats]);

  interface DraftSale {
    id: string;
    tanggalOrder: string;
    channel: string;
    noPesanan: string;
    noResi: string;
    namaEkspedisi: string;
    jenisBarang: string;
    qty: number | "";
    totalPenjualan: number;
    productId?: string;
  }
  const [draftSales, setDraftSales] = useState<DraftSale[]>(() => {
    return Array.from({ length: 100 }, (_, i) => ({
      id: Date.now() + "-" + i,
      tanggalOrder: "",
      channel: "",
      noPesanan: "",
      noResi: "",
      namaEkspedisi: "",
      jenisBarang: "",
      qty: "",
      totalPenjualan: 0,
    }));
  });

  const findMatchedProduct = React.useCallback((jenisBarang: string, productId?: string) => {
    if (productId) return products.find((p) => p.id === productId);
    if (!jenisBarang) return undefined;
    const search = jenisBarang.trim().toLowerCase();

    // 1. Exact match Nama
    let match = products.find(
      (p) => p.namaBarang?.trim().toLowerCase() === search,
    );
    if (match) return match;

    // 2. Exact match Kode
    match = products.find((p) => p.kodeBarang?.trim().toLowerCase() === search);
    if (match) return match;

    // 3. Partial match
    match = products.find((p) => {
      const nama = p.namaBarang?.trim().toLowerCase();
      if (!nama || nama.length < 3) return false;
      return search.includes(nama) || nama.includes(search);
    });
    return match;
  }, [products]);

  const draftStockUsageMap = React.useMemo(() => {
    const usageMap: Record<string, number> = {};
    draftSales.forEach((draft) => {
      if (!draft.jenisBarang?.trim() && !draft.productId) return;
      const matched = findMatchedProduct(draft.jenisBarang, draft.productId);
      if (!matched) return;
      const qty = Number(draft.qty) || 1;
      if (qty <= 0) return;
      if (matched.id) {
        usageMap[matched.id] = (usageMap[matched.id] || 0) + qty;
      }
      if (matched.kodeBarang) {
        const kodeKey = matched.kodeBarang.trim().toLowerCase();
        usageMap[kodeKey] = (usageMap[kodeKey] || 0) + qty;
      }
    });
    return usageMap;
  }, [draftSales, findMatchedProduct]);

  const [searchInventory, setSearchInventory] = useState("");
  const [localSearchInventory, setLocalSearchInventory] = useState("");

  // Advanced Inventory Filters
  const [filterKondisi, setFilterKondisi] = useState<string>("all"); // "all", "in_stock", "low_stock", "out_of_stock", "best_seller"
  const [filterSuppliers, setFilterSuppliers] = useState<string[]>([]);
  const [isSupplierDropdownOpen, setIsSupplierDropdownOpen] = useState(false);
  const [supplierSearch, setSupplierSearch] = useState("");
  const [filterStockOperator, setFilterStockOperator] = useState<string>("all"); // "all", "=", "<", ">", "<=", ">="
  const [filterStockQty, setFilterStockQty] = useState<number | "">("");

  const [salesPage, setSalesPage] = useState(1);
  const [salesLimit, setSalesLimit] = useState<number | "all">(50);
  const [salesSearch, setSalesSearch] = useState("");
  const [localSalesSearch, setLocalSalesSearch] = useState("");

  const [salesDSPage, setSalesDSPage] = useState(1);
  const [salesDSLimit, setSalesDSLimit] = useState<number | "all">(50);
  const [salesDSSearch, setSalesDSSearch] = useState("");
  const [localSalesDSSearch, setLocalSalesDSSearch] = useState("");

  const [incomingPage, setIncomingPage] = useState(1);
  const [incomingLimit, setIncomingLimit] = useState<number | "all">(50);
  const [incomingSearch, setIncomingSearch] = useState("");
  const [localIncomingSearch, setLocalIncomingSearch] = useState("");

  // Debouncing handlers for search queries to prevent input lag on keystrokes
  useEffect(() => {
    const handler = setTimeout(() => {
      setSearchInventory(localSearchInventory);
    }, 200);
    return () => clearTimeout(handler);
  }, [localSearchInventory]);

  useEffect(() => {
    const handler = setTimeout(() => {
      setSalesSearch(localSalesSearch);
    }, 200);
    return () => clearTimeout(handler);
  }, [localSalesSearch]);

  useEffect(() => {
    const handler = setTimeout(() => {
      setSalesDSSearch(localSalesDSSearch);
    }, 200);
    return () => clearTimeout(handler);
  }, [localSalesDSSearch]);

  useEffect(() => {
    const handler = setTimeout(() => {
      setIncomingSearch(localIncomingSearch);
    }, 200);
    return () => clearTimeout(handler);
  }, [localIncomingSearch]);

  useEffect(() => {
    setSalesPage(1);
  }, [salesSearch, salesLimit]);

  useEffect(() => {
    setSalesDSPage(1);
  }, [salesDSSearch, salesDSLimit]);

  useEffect(() => {
    setIncomingPage(1);
  }, [incomingSearch, incomingLimit]);

  // Virtualization Scroll Start Indices
  const [salesStartIndex, setSalesStartIndex] = useState(0);
  const [salesDSStartIndex, setSalesDSStartIndex] = useState(0);
  const [incomingStartIndex, setIncomingStartIndex] = useState(0);
  const [inventoryStartIndex, setInventoryStartIndex] = useState(0);

  // Sync virtual scroll ranges to 0 when pagination, search, or limits change
  useEffect(() => {
    setSalesStartIndex(0);
  }, [salesPage, salesLimit, salesSearch]);

  useEffect(() => {
    setSalesDSStartIndex(0);
  }, [salesDSPage, salesDSLimit, salesDSSearch]);

  useEffect(() => {
    setIncomingStartIndex(0);
  }, [incomingPage, incomingLimit, incomingSearch]);



  const handleSalesScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const scrollTop = e.currentTarget.scrollTop;
    const computedIndex = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - 5);
    if (Math.abs(computedIndex - salesStartIndex) >= 3 || computedIndex === 0) {
      setSalesStartIndex(computedIndex);
    }
  };

  const handleSalesDSScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const scrollTop = e.currentTarget.scrollTop;
    const computedIndex = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - 5);
    if (Math.abs(computedIndex - salesDSStartIndex) >= 3 || computedIndex === 0) {
      setSalesDSStartIndex(computedIndex);
    }
  };

  const handleIncomingScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const scrollTop = e.currentTarget.scrollTop;
    const computedIndex = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - 5);
    if (Math.abs(computedIndex - incomingStartIndex) >= 3 || computedIndex === 0) {
      setIncomingStartIndex(computedIndex);
    }
  };

  const handleInventoryScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const scrollTop = e.currentTarget.scrollTop;
    const computedIndex = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - 5);
    if (Math.abs(computedIndex - inventoryStartIndex) >= 3 || computedIndex === 0) {
      setInventoryStartIndex(computedIndex);
    }
  };

  const [editProductId, setEditProductId] = useState<string | null>(null);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [isMultiDeleteModalOpen, setIsMultiDeleteModalOpen] = useState(false);

  const [isSaleModalOpen, setIsSaleModalOpen] = useState(false);
  const [editSaleId, setEditSaleId] = useState<string | null>(null);
  const [saleForm, setSaleForm] = useState<Partial<Sale>>({});
  const [saleToDelete, setSaleToDelete] = useState<Sale | null>(null);
  const [groupToDelete, setGroupToDelete] = useState<any | null>(null);
  const [saleDSToDelete, setSaleDSToDelete] = useState<SaleDS | null>(null);

  // Edit Sale DS states
  const [isSaleDSModalOpen, setIsSaleDSModalOpen] = useState(false);
  const [editSaleDSId, setEditSaleDSId] = useState<string | null>(null);
  const [saleDSForm, setSaleDSForm] = useState<Partial<SaleDS>>({});
  
  // Export last Dropship entry states
  const [isExportDSModalOpen, setIsExportDSModalOpen] = useState(false);
  const [exportDSText, setExportDSText] = useState("");
  const [exportDSToast, setExportDSToast] = useState(false);

  // Export Stock states
  const [isExportStockModalOpen, setIsExportStockModalOpen] = useState(false);
  const [exportStockText, setExportStockText] = useState("");
  const [exportStockToast, setExportStockToast] = useState(false);

  // Supplier custom export states
  const [isSupplierExportModalOpen, setIsSupplierExportModalOpen] = useState(false);
  const [selectedSupplierForExport, setSelectedSupplierForExport] = useState("S-KIM");
  const [supplierExportToast, setSupplierExportToast] = useState(false);
  const [exportMode, setExportMode] = useState<"single" | "preset">("preset");
  const [selectedPresetId, setSelectedPresetId] = useState<string>(() => {
    const saved = localStorage.getItem("selectedPresetId");
    if (saved === "preset-kim-combined") {
      return "preset-all-dropship";
    }
    return saved || "preset-all-dropship";
  });
  const [presetActiveSupplierEdit, setPresetActiveSupplierEdit] = useState<string>("S-KIM");
  const [separatorType, setSeparatorType] = useState<"tab" | "space">("tab");
  const [exportPresets, setExportPresets] = useState<ExportPreset[]>(() => {
    const saved = localStorage.getItem("supplierExportPresets");
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as ExportPreset[];
        const filtered = parsed.filter(p => p.id !== "preset-kim-combined" && !p.selectedSuppliers.includes("KIM"));
        if (filtered.length > 0) {
          return filtered;
        }
      } catch (e) {
        console.error("Error parsing supplierExportPresets", e);
      }
    }
    return [
      {
        id: "preset-all-dropship",
        name: "Semua Dropship",
        selectedSuppliers: ["S-KIM", "S-akumaucantik", "S-LINA"],
        supplierConfigs: JSON.parse(JSON.stringify(DEFAULT_SUPPLIER_EXPORT_CONFIGS.filter(c => ["S-KIM", "S-akumaucantik", "S-LINA"].includes(c.supplier))))
      }
    ];
  });

  const [activePresetAction, setActivePresetAction] = useState<null | "create" | "rename" | "delete">(null);
  const [presetActionValue, setPresetActionValue] = useState<string>("");

  useEffect(() => {
    localStorage.setItem("supplierExportPresets", JSON.stringify(exportPresets));
  }, [exportPresets]);

  useEffect(() => {
    localStorage.setItem("selectedPresetId", selectedPresetId);
  }, [selectedPresetId]);

  const [supplierExportConfigs, setSupplierExportConfigs] = useState<SupplierExportConfig[]>(() => {
    const saved = localStorage.getItem("supplierExportConfigs");
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as SupplierExportConfig[];
        // Merge defaults to ensure any missing default rules are populated
        const merged = DEFAULT_SUPPLIER_EXPORT_CONFIGS.map(def => {
          const userSup = parsed.find(p => p.supplier.trim().toLowerCase() === def.supplier.trim().toLowerCase());
          if (userSup) {
            const mergedRules = [...userSup.rules];
            def.rules.forEach(defRule => {
              const ruleExists = mergedRules.some(r => r.id === defRule.id || r.namePattern.toLowerCase() === defRule.namePattern.toLowerCase());
              if (!ruleExists) {
                mergedRules.push(defRule);
              }
            });
            return {
              ...userSup,
              rules: mergedRules
            };
          }
          return def;
        });

        // Also append any custom suppliers the user created that aren't in defaults
        parsed.forEach(userSup => {
          const inDefaults = DEFAULT_SUPPLIER_EXPORT_CONFIGS.some(def => def.supplier.trim().toLowerCase() === userSup.supplier.trim().toLowerCase());
          if (!inDefaults) {
            merged.push(userSup);
          }
        });
        return merged;
      } catch (e) {
        console.error("Error parsing supplierExportConfigs", e);
      }
    }
    return DEFAULT_SUPPLIER_EXPORT_CONFIGS;
  });

  useEffect(() => {
    localStorage.setItem("supplierExportConfigs", JSON.stringify(supplierExportConfigs));
  }, [supplierExportConfigs]);

  const [isIncomingModalOpen, setIsIncomingModalOpen] = useState(false);
  const [incomingForm, setIncomingForm] = useState<Partial<IncomingGood>>({
    qty: 1,
  });
  const [incomingToDelete, setIncomingToDelete] = useState<IncomingGood | null>(
    null,
  );

  const [isIncomingTextModalOpen, setIsIncomingTextModalOpen] = useState(false);
  const [rawText, setRawText] = useState("");
  const [selectedFormat, setSelectedFormat] = useState<
    "akumaucantik" | "anna" | "shopee" | "sisse" | "kim"
  >("akumaucantik");
  
  const [supplierConfigs, setSupplierConfigs] = useState<AllSupplierConfigs>(() => {
    const saved = localStorage.getItem("supplierDoubleConfigs");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return {
          ...DEFAULT_SUPPLIER_CONFIGS,
          ...parsed,
          akumaucantik: { ...DEFAULT_SUPPLIER_CONFIGS.akumaucantik, ...parsed.akumaucantik },
          anna: { ...DEFAULT_SUPPLIER_CONFIGS.anna, ...parsed.anna },
          shopee: { ...DEFAULT_SUPPLIER_CONFIGS.shopee, ...parsed.shopee },
          sisse: { ...DEFAULT_SUPPLIER_CONFIGS.sisse, ...parsed.sisse },
          kim: { ...DEFAULT_SUPPLIER_CONFIGS.kim, ...parsed.kim },
        };
      } catch (e) {
        return DEFAULT_SUPPLIER_CONFIGS;
      }
    }
    return DEFAULT_SUPPLIER_CONFIGS;
  });

  useEffect(() => {
    localStorage.setItem("supplierDoubleConfigs", JSON.stringify(supplierConfigs));
  }, [supplierConfigs]);

  const [isConfigPanelOpen, setIsConfigPanelOpen] = useState(false);

  const [parsedItems, setParsedItems] = useState<
    {
      rawName: string;
      qty: number;
      overrideProductId?: string;
      isEditingMapping?: boolean;
      isEditingProductDetails?: boolean;
      customProductDetails?: {
        kodeBarang?: string;
        namaBarang?: string;
        supplier?: string;
        hargaBeli?: number;
        hargaJual?: number;
        color?: string;
        bc?: string;
        kadarAir?: string;
      };
      detectedUnit?: string;
      isAlreadyDoubled?: boolean;
    }[]
  >([]);

  const handleEditSale = (sale: Sale) => {
    setEditSaleId(sale.id || null);
    setSaleForm({ ...sale });
    setIsSaleModalOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!saleToDelete) return;
    try {
      await deleteSale(saleToDelete);
      setSaleToDelete(null);
    } catch (err) {
      alert("Gagal menghapus transaksi");
    }
  };

  const handleDeleteGroupConfirm = async () => {
    if (!groupToDelete || !groupToDelete.items) return;
    try {
      const saleIds = groupToDelete.items.map((it: any) => it.id).filter(Boolean);
      if (saleIds.length > 0) {
        await deleteSalesBatch(saleIds);
      }
      setGroupToDelete(null);
    } catch (err) {
      console.error("Gagal menghapus seluruh grup pesanan:", err);
      alert("Gagal menghapus paket penjualan");
    }
  };

  const handleDeleteDSConfirm = async () => {
    if (!saleDSToDelete) return;
    try {
      setSalesDS((prev) => prev.filter((item) => item.id !== saleDSToDelete.id));
      await deleteSaleDS(saleDSToDelete);
      setSaleDSToDelete(null);
    } catch (err) {
      console.error("Delete error:", err);
      alert("Gagal menghapus transaksi dropship.");
    }
  };

  const handleEditSaleDS = (s: SaleDS) => {
    setEditSaleDSId(s.id || null);
    setSaleDSForm({ ...s });
    setIsSaleDSModalOpen(true);
  };

  const handleUpdateSaleDSSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editSaleDSId) return;

    setSavingProgress({ current: 0, total: 1, title: "Mengupdate Data Penjualan DS" });
    try {
      const qty = Number(saleDSForm.qty) || 1;
      const hpp = Number(saleDSForm.hpp) || 0;
      const totalPenjualan = Number(saleDSForm.totalPenjualan) || 0;
      const ongkosKirim = Number(saleDSForm.ongkosKirim) || 0;
      const laba =
        saleDSForm.laba !== undefined && !isNaN(Number(saleDSForm.laba))
          ? Number(saleDSForm.laba)
          : totalPenjualan - hpp * qty - ongkosKirim;

      const updatedRecord: SaleDS = {
        id: editSaleDSId,
        kodeSupplier: (saleDSForm.kodeSupplier || "").trim(),
        tanggalOrder: (saleDSForm.tanggalOrder || "").trim(),
        channel: (saleDSForm.channel || "").trim(),
        noPesanan: (saleDSForm.noPesanan || "").trim(),
        noResi: (saleDSForm.noResi || "").trim(),
        namaPelanggan: (saleDSForm.namaPelanggan || "").trim(),
        alamatPelanggan: (saleDSForm.alamatPelanggan || "").trim(),
        namaProduk: (saleDSForm.namaProduk || "").trim(),
        qty,
        hpp,
        totalPenjualan,
        ongkosKirim,
        laba,
        tanggal: saleDSForm.tanggal || new Date().toISOString(),
      };

      await updateSaleDS(updatedRecord);
      setSalesDS((prev) =>
        prev.map((item) => (item.id === editSaleDSId ? { ...item, ...updatedRecord } : item))
      );
      setIsSaleDSModalOpen(false);
      setEditSaleDSId(null);
      setSaleDSForm({});
    } catch (err) {
      console.error("Gagal mengupdate transaksi dropship:", err);
      alert("Gagal mengupdate transaksi dropship.");
    } finally {
      setSavingProgress(null);
    }
  };

  const handleEditIncomingClick = (g: IncomingGood) => {
    let dateFormatted = "";
    if (g.tanggal) {
      const d = parseToDate(g.tanggal);
      if (d && !isNaN(d.getTime())) {
        const pad = (n: number) => String(n).padStart(2, '0');
        dateFormatted = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
      }
    }

    setIncomingForm({
      id: g.id,
      productId: g.productId,
      kodeBarang: g.kodeBarang,
      namaBarang: g.namaBarang,
      qty: g.qty,
      supplier: g.supplier || "",
      tanggal: dateFormatted,
    });
    setIsIncomingModalOpen(true);
  };

  const handleAddIncoming = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!incomingForm.productId || !incomingForm.qty) return;
    const prod = products.find((p) => p.id === incomingForm.productId);

    const kodeBarang = prod ? prod.kodeBarang : (incomingForm.kodeBarang || "");
    const namaBarang = prod ? prod.namaBarang : (incomingForm.namaBarang || "");
    const supplier = incomingForm.supplier !== undefined && incomingForm.supplier !== ""
      ? incomingForm.supplier
      : (prod ? prod.supplier : "");

    const isEditing = !!incomingForm.id;
    setSavingProgress({
      current: 0,
      total: 1,
      title: isEditing ? "Memperbarui Data Barang Masuk" : "Menyimpan Data Barang Masuk"
    });

    try {
      let finalTanggal: any = null;
      if (incomingForm.tanggal) {
        finalTanggal = new Date(incomingForm.tanggal).toISOString();
      }

      if (isEditing) {
        await updateIncomingGood({
          id: incomingForm.id,
          productId: incomingForm.productId,
          kodeBarang,
          namaBarang,
          qty: Number(incomingForm.qty),
          supplier,
          tanggal: finalTanggal,
        });
      } else {
        await addIncomingGood({
          productId: incomingForm.productId,
          kodeBarang,
          namaBarang,
          qty: Number(incomingForm.qty),
          supplier,
          tanggal: finalTanggal,
        });
      }
      setIsIncomingModalOpen(false);
      setIncomingForm({ qty: 1 });
    } catch (err) {
      alert(isEditing ? "Gagal memperbarui barang masuk" : "Gagal menambah barang masuk");
    } finally {
      setSavingProgress(null);
    }
  };

  const handleDeleteIncoming = async () => {
    if (!incomingToDelete) return;
    try {
      await deleteIncomingGood(incomingToDelete);
      setIncomingToDelete(null);
    } catch (err) {
      alert("Gagal menghapus data barang masuk");
    }
  };

  const handleProcessText = () => {
    let newList: { rawName: string; qty: number; detectedUnit?: string; isAlreadyDoubled?: boolean }[] = [];
    if (selectedFormat === "akumaucantik") {
      newList = parseFormatAkumaucantik(rawText, replacementGlobal, supplierConfigs.akumaucantik);
    } else if (selectedFormat === "kim") {
      newList = parseFormatKim(rawText, replacementKim, replacementGlobal, supplierConfigs.kim);
    } else if (selectedFormat === "shopee") {
      newList = parseFormatShopee(rawText, replacementGlobal, supplierConfigs.shopee);
    } else if (selectedFormat === "sisse") {
      newList = parseFormatSisse(rawText, replacementGlobal, supplierConfigs.sisse);
    } else if (selectedFormat === "anna") {
      newList = parseFormatAnna(rawText, replacementGlobal, supplierConfigs.anna);
    }

    setParsedItems(newList);
  };

  const handleSaveBulkIncoming = async () => {
    let successCount = 0;
    const itemsToSave = parsedItems.filter(
      (item) => item.rawName.trim() && item.qty > 0,
    );

    if (itemsToSave.length === 0) {
      alert("Tidak ada barang valid untuk ditambahkan!");
      return;
    }

    setSavingProgress({ current: 0, total: itemsToSave.length, title: "Menyinkronkan Data Barang Masuk" });

    for (let i = 0; i < itemsToSave.length; i++) {
      const item = itemsToSave[i];
      const cleanName = item.rawName.trim();
      let matched: Product | undefined = undefined;

      if (item.overrideProductId === "new") {
        // Explicitly forced to create new
      } else if (item.overrideProductId) {
        matched = products.find((p) => p.id === item.overrideProductId);
      } else {
        matched = findAutoMatch(cleanName, products);
      }

      let prodId = "";
      let prodKode = "";
      let prodNama = "";
      let prodSupplier = "";

      if (matched) {
        prodId = matched.id!;
        prodKode = matched.kodeBarang;
        prodNama = matched.namaBarang;
        prodSupplier = matched.supplier || "";

        // If custom details are provided, update the product on-the-fly!
        if (item.customProductDetails) {
          const updatedProduct: Product = {
            ...matched,
            kodeBarang:
              item.customProductDetails.kodeBarang || matched.kodeBarang,
            namaBarang:
              item.customProductDetails.namaBarang || matched.namaBarang,
            supplier:
              item.customProductDetails.supplier !== undefined
                ? item.customProductDetails.supplier
                : matched.supplier || "",
            hargaBeli:
              item.customProductDetails.hargaBeli !== undefined
                ? Number(item.customProductDetails.hargaBeli)
                : matched.hargaBeli || 0,
            hargaJual:
              item.customProductDetails.hargaJual !== undefined
                ? Number(item.customProductDetails.hargaJual)
                : matched.hargaJual || 0,
            color:
              item.customProductDetails.color !== undefined
                ? item.customProductDetails.color
                : matched.color || "",
            bc:
              item.customProductDetails.bc !== undefined
                ? item.customProductDetails.bc
                : matched.bc || "",
            kadarAir:
              item.customProductDetails.kadarAir !== undefined
                ? item.customProductDetails.kadarAir
                : matched.kadarAir || "",
          };
          await upsertProduct(updatedProduct);
          prodKode = updatedProduct.kodeBarang;
          prodNama = updatedProduct.namaBarang;
          prodSupplier = updatedProduct.supplier || "";
        }
      } else {
        try {
          const finalKode = item.customProductDetails?.kodeBarang || cleanName;
          const finalNama = item.customProductDetails?.namaBarang || cleanName;
          const generatedId = await upsertProduct({
            kodeBarang: finalKode,
            namaBarang: finalNama,
            supplier: item.customProductDetails?.supplier || "",
            hargaBeli: Number(item.customProductDetails?.hargaBeli || 0),
            hargaJual: Number(item.customProductDetails?.hargaJual || 0),
            stokAwal: 0,
            color: item.customProductDetails?.color || "",
            bc: item.customProductDetails?.bc || "",
            kadarAir: item.customProductDetails?.kadarAir || "",
          });
          prodId = generatedId;
          prodKode = finalKode;
          prodNama = finalNama;
          prodSupplier = item.customProductDetails?.supplier || "";
        } catch (err) {
          console.error("Gagal membuat produk otomatis:", cleanName, err);
          setSavingProgress({ current: i + 1, total: itemsToSave.length, title: "Menyinkronkan Data Barang Masuk" });
          continue;
        }
      }

      try {
        await addIncomingGood({
          productId: prodId,
          kodeBarang: prodKode,
          namaBarang: prodNama,
          qty: item.qty,
          tanggal: null,
          supplier: prodSupplier,
        });
        successCount++;
      } catch (e) {
        console.error("Error adding incoming good", e);
      }
      setSavingProgress({ current: i + 1, total: itemsToSave.length, title: "Menyinkronkan Data Barang Masuk" });
    }

    setSavingProgress(null);
    alert(`Berhasil menyinkronkan ${successCount} data barang masuk!`);
    setIsIncomingTextModalOpen(false);
    setRawText("");
    setParsedItems([]);
  };

  const handleParsedItemNameChange = (index: number, val: string) => {
    setParsedItems((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], rawName: val };
      return copy;
    });
  };

  const handleParsedItemQtyChange = (index: number, val: number) => {
    setParsedItems((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], qty: val };
      return copy;
    });
  };

  const handleParsedItemOverrideChange = (index: number, val: string) => {
    setParsedItems((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], overrideProductId: val };
      return copy;
    });
  };

  const handleParsedItemToggleEditMapping = (index: number) => {
    setParsedItems((prev) => {
      const copy = [...prev];
      copy[index] = {
        ...copy[index],
        isEditingMapping: !copy[index].isEditingMapping,
      };
      return copy;
    });
  };

  const handleParsedItemToggleEditDetails = (index: number) => {
    setParsedItems((prev) => {
      const copy = [...prev];
      const item = copy[index];
      const isOpening = !item.isEditingProductDetails;

      let customProductDetails = item.customProductDetails;
      if (isOpening && !customProductDetails) {
        const cleanName = item.rawName.trim();
        let matched: Product | undefined = undefined;
        if (item.overrideProductId === "new") {
          // New
        } else if (item.overrideProductId) {
          matched = products.find((p) => p.id === item.overrideProductId);
        } else {
          matched = findAutoMatch(cleanName, products);
        }

        customProductDetails = {
          kodeBarang: matched ? matched.kodeBarang : cleanName,
          namaBarang: matched ? matched.namaBarang : cleanName,
          supplier: matched ? matched.supplier || "" : "",
          hargaBeli: matched ? matched.hargaBeli || 0 : 0,
          hargaJual: matched ? matched.hargaJual || 0 : 0,
          color: matched ? matched.color || "" : "",
          bc: matched ? matched.bc || "" : "",
          kadarAir: matched ? matched.kadarAir || "" : "",
        };
      }

      copy[index] = {
        ...item,
        isEditingProductDetails: isOpening,
        customProductDetails,
      };
      return copy;
    });
  };

  const handleCustomProductDetailsChange = (
    index: number,
    field: string,
    value: any,
  ) => {
    setParsedItems((prev) => {
      const copy = [...prev];
      const item = copy[index];
      if (item.customProductDetails) {
        copy[index] = {
          ...item,
          customProductDetails: {
            ...item.customProductDetails,
            [field]: value,
          },
        };
      }
      return copy;
    });
  };

  const handleParsedItemDelete = (index: number) => {
    setParsedItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUpdateSaleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editSaleId) return;

    setSavingProgress({ current: 0, total: 1, title: "Mengupdate Data Penjualan" });

    try {
      let hppValue = saleForm.hpp || 0;
      let totalHppValue = saleForm.totalHpp || 0;

      // Try to recover HPP if missing and we have a product match
      if (hppValue === 0) {
        const product = products.find(
          (p) => p.id === saleForm.productId || p.kodeBarang === saleForm.kodeBarang
        );
        if (product) {
          hppValue = product.hargaBeli;
          totalHppValue = hppValue * (saleForm.qty || 1);
        }
      } else if (totalHppValue === 0 && hppValue > 0) {
        totalHppValue = hppValue * (saleForm.qty || 1);
      }

      const updatedLaba = (saleForm.totalHarga || 0) - totalHppValue;
      await updateSale({
        ...saleForm,
        id: editSaleId,
        hpp: hppValue,
        totalHpp: totalHppValue,
        laba: updatedLaba,
      } as Sale);
      setIsSaleModalOpen(false);
      setEditSaleId(null);
      setSaleForm({});
    } catch (err) {
      alert("Gagal mengupdate transaksi");
    } finally {
      setSavingProgress(null);
    }
  };

  const handleEditProduct = (product: Product) => {
    setEditProductId(product.id || null);
    setNamaBarang(product.namaBarang);
    setKodeBarang(product.kodeBarang);
    setSupplier(product.supplier || "");
    setHargaBeli((product.hargaBeli || 0).toString());
    setHargaJual((product.hargaJual || 0).toString());
    setStokAwal((product.stokAwal || 0).toString());
    setStokBarang((product.stokBarang || 0).toString());
    setColor(product.color || "");
    setBc(product.bc || "");
    setKadarAir(product.kadarAir || "");
    setImageUrl(product.imageUrl || "");
    setDurasi(product.durasi || "");
    setGDia(product.gDia || "");
    setDiameter(product.diameter || "");
    setRating(product.rating !== undefined && product.rating !== null ? product.rating.toString() : "");
    setReviewsCount(product.reviewsCount !== undefined && product.reviewsCount !== null ? product.reviewsCount.toString() : "");
    setAllowDualPower(product.allowDualPower !== undefined ? product.allowDualPower : true);
    setGroupName(product.groupName || "");
    setIsProductModalOpen(true);
  };

  const handleDuplicateProduct = (product: Product) => {
    setEditProductId(null); // Create as new product
    setNamaBarang(`${product.namaBarang} (Copy)`);
    setKodeBarang(`${product.kodeBarang}-COPY`);
    setSupplier(product.supplier || "");
    setHargaBeli((product.hargaBeli || 0).toString());
    setHargaJual((product.hargaJual || 0).toString());
    setStokAwal((product.stokAwal || 0).toString());
    setStokBarang((product.stokBarang || 0).toString());
    setColor(product.color || "");
    setBc(product.bc || "");
    setKadarAir(product.kadarAir || "");
    setImageUrl(product.imageUrl || "");
    setDurasi(product.durasi || "");
    setGDia(product.gDia || "");
    setDiameter(product.diameter || "");
    setRating(product.rating !== undefined && product.rating !== null ? product.rating.toString() : "");
    setReviewsCount(product.reviewsCount !== undefined && product.reviewsCount !== null ? product.reviewsCount.toString() : "");
    setAllowDualPower(product.allowDualPower !== undefined ? product.allowDualPower : true);
    setGroupName(product.groupName || "");
    setIsProductModalOpen(true);
  };
  const [sortConfig, setSortConfig] = useState<{
    key: any;
    direction: "asc" | "desc";
  } | null>({ key: "kodeBarang", direction: "asc" });

  const handleSort = (key: any) => {
    let direction: "asc" | "desc" = "asc";
    if (
      sortConfig &&
      sortConfig.key === key &&
      sortConfig.direction === "asc"
    ) {
      direction = "desc";
    }
    setSortConfig({ key, direction });
  };

  useEffect(() => {
    setInventoryStartIndex(0);
  }, [
    searchInventory,
    sortConfig,
    filterKondisi,
    filterSuppliers,
    filterStockOperator,
    filterStockQty
  ]);

  // Unique lists computed dynamically for dynamic multi-column selects
  const uniqueSuppliers = React.useMemo(() => {
    const s = new Set<string>();
    products.forEach((p) => {
      if (p.supplier && p.supplier.trim()) s.add(p.supplier.trim());
    });
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [products]);

  const sortedAndFilteredProducts = React.useMemo(() => {
    const { incoming, sales: salesMap } = productStats;
    let baseProducts = products.map((p) => {
      const tt = p.id ? (salesMap.get(p.id) || 0) : 0;
      const tm = p.id ? (incoming.get(p.id) || 0) : 0;
      const stokDb = p.stokAwal + tm - tt;
      const stokDraft =
        (p.id ? draftStockUsageMap[p.id] : undefined) ??
        (p.kodeBarang ? draftStockUsageMap[p.kodeBarang.trim().toLowerCase()] : undefined) ??
        0;
      return {
        ...p,
        terjual: tt,
        stokBarang: tm,
        stokDb,
        stokDraft,
        stokSaatIni: stokDb - stokDraft,
      };
    });

    // 1. Text Search (spesifik nama/kode)
    if (searchInventory) {
      const q = searchInventory.toLowerCase().trim();
      baseProducts = baseProducts.filter(
        (p) =>
          (p.namaBarang && p.namaBarang.toLowerCase().includes(q)) ||
          (p.kodeBarang && p.kodeBarang.toLowerCase().includes(q)),
      );
    }

    // 2. Filter Kondisi Stok (Stok Kosong, Menipis, Aman, Terlaris)
    if (filterKondisi !== "all") {
      baseProducts = baseProducts.filter((p) => {
        if (filterKondisi === "kosong") return p.stokSaatIni <= 0;
        if (filterKondisi === "menipis") return p.stokSaatIni > 0 && p.stokSaatIni <= 2;
        if (filterKondisi === "aman") return p.stokSaatIni > 2;
        if (filterKondisi === "terlaris") return p.terjual >= 10;
        return true;
      });
    }

    // 3. Filter Supplier Spesifik (Multi-Select)
    if (filterSuppliers && filterSuppliers.length > 0) {
      const lowercasedSelected = filterSuppliers.map((s) => s.toLowerCase().trim());
      baseProducts = baseProducts.filter((p) => {
        const prodSup = (p.supplier || "").trim().toLowerCase();
        return lowercasedSelected.includes(prodSup);
      });
    }

    // 4. Filter Angka Stok (dengan perbandingan operator jumlah tertentu)
    if (filterStockOperator !== "all" && filterStockQty !== "") {
      const targetQty = Number(filterStockQty);
      if (!isNaN(targetQty)) {
        baseProducts = baseProducts.filter((p) => {
          if (filterStockOperator === "=") return p.stokSaatIni === targetQty;
          if (filterStockOperator === "<") return p.stokSaatIni < targetQty;
          if (filterStockOperator === ">") return p.stokSaatIni > targetQty;
          if (filterStockOperator === "<=") return p.stokSaatIni <= targetQty;
          if (filterStockOperator === ">=") return p.stokSaatIni >= targetQty;
          return true;
        });
      }
    }

    // 9. Sort
    if (sortConfig !== null) {
      baseProducts.sort((a: any, b: any) => {
        const aVal = a[sortConfig.key] ?? "";
        const bVal = b[sortConfig.key] ?? "";
        if (sortConfig.key === "namaBarang" || sortConfig.key === "kodeBarang") {
          const sA = String(aVal);
          const sB = String(bVal);
          const pA = parseProductName(sA);
          const pB = parseProductName(sB);
          
          const baseCompare = pA.baseName.localeCompare(pB.baseName, "id", { sensitivity: "base" });
          if (baseCompare !== 0) {
            return sortConfig.direction === "asc" ? baseCompare : -baseCompare;
          }
          
          // Natural softlens ordering (0 is Normal, then minus powers -0.50, -1.00 down to -10.00).
          // Ascending sort puts Normal first, then -0.50, then -1.00 down to -10.00 (descending numerically).
          return sortConfig.direction === "asc" ? pB.power - pA.power : pA.power - pB.power;
        }

        if (typeof aVal === "number" && typeof bVal === "number") {
          return sortConfig.direction === "asc" ? aVal - bVal : bVal - aVal;
        }
        const sA = String(aVal).toLowerCase();
        const sB = String(bVal).toLowerCase();
        if (sA < sB) return sortConfig.direction === "asc" ? -1 : 1;
        if (sA > sB) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
      });
    }
    return baseProducts;
  }, [
    products,
    productStats,
    draftStockUsageMap,
    searchInventory,
    sortConfig,
    filterKondisi,
    filterSuppliers,
    filterStockOperator,
    filterStockQty
  ]);

  const groupedSales = React.useMemo(() => {
    const groups: { [key: string]: any } = {};
    const orderedKeys: string[] = [];

    const sortedSales = [...sales].sort((a, b) => {
      return getRecordTimestamp(b) - getRecordTimestamp(a);
    });

    sortedSales.forEach((s) => {
      const resi = (s.noResi || "").trim();
      const pesanan = (s.noPesanan || "").trim();
      let key = "";
      if (resi && resi !== "-") {
        key = `resi_${resi}`;
      } else if (pesanan && pesanan !== "-") {
        key = `pesanan_${pesanan}`;
      } else {
        key = `single_${s.id || Math.random().toString()}`;
      }

      if (!groups[key]) {
        groups[key] = {
          id: s.id || key,
          groupKey: key,
          tanggalOrder: s.tanggalOrder || "",
          tanggal: s.tanggal,
          channel: s.channel || "",
          noPesanan: s.noPesanan || "",
          noResi: s.noResi || "",
          namaEkspedisi: s.namaEkspedisi || "",
          items: [],
          qty: 0,
          totalHarga: 0,
          totalHpp: 0,
          laba: 0,
        };
        orderedKeys.push(key);
      }

      const qtyVal = Number(s.qty) || 0;
      const hppVal = Number(s.hpp) || 0;
      const totalHargaVal = Number(s.totalHarga) || 0;
      const itemTotalHpp = (s.totalHpp !== undefined && s.totalHpp !== null) ? Number(s.totalHpp) : (hppVal * qtyVal);
      const itemLaba = totalHargaVal - itemTotalHpp;

      groups[key].items.push({
        id: s.id,
        namaBarang: s.namaBarang || "",
        kodeBarang: s.kodeBarang || "",
        qty: qtyVal,
        hpp: hppVal,
        totalHpp: itemTotalHpp,
        totalHarga: totalHargaVal,
        laba: itemLaba,
        productId: s.productId,
        originalSale: s,
      });

      groups[key].qty += qtyVal;
      groups[key].totalHarga += totalHargaVal;
      groups[key].totalHpp += itemTotalHpp;
      groups[key].laba += itemLaba;
      
      if (resi && resi !== "-") {
        groups[key].noResi = s.noResi;
      }
    });

    return orderedKeys.map(k => groups[k]);
  }, [sales]);

  const filteredSales = React.useMemo(() => {
    let result = [...groupedSales];
    if (salesSearch) {
      const q = salesSearch.toLowerCase().trim();
      result = result.filter(g => 
        (g.noPesanan && g.noPesanan.toLowerCase().includes(q)) ||
        (g.noResi && g.noResi.toLowerCase().includes(q)) ||
        (g.channel && g.channel.toLowerCase().includes(q)) ||
        (g.namaEkspedisi && g.namaEkspedisi.toLowerCase().includes(q)) ||
        g.items.some((item: any) => 
          (item.namaBarang && item.namaBarang.toLowerCase().includes(q)) ||
          (item.kodeBarang && item.kodeBarang.toLowerCase().includes(q))
        )
      );
    }
    return result;
  }, [groupedSales, salesSearch]);

  const paginatedSales = React.useMemo(() => {
    if (salesLimit === "all") return filteredSales;
    const startIndex = (salesPage - 1) * salesLimit;
    return filteredSales.slice(startIndex, startIndex + salesLimit);
  }, [filteredSales, salesPage, salesLimit]);

  const filteredSalesDS = React.useMemo(() => {
    let result = [...salesDS];
    if (salesDSSearch) {
      const q = salesDSSearch.toLowerCase().trim();
      result = result.filter(s => 
        (s.namaProduk && s.namaProduk.toLowerCase().includes(q)) ||
        (s.noPesanan && s.noPesanan.toLowerCase().includes(q)) ||
        (s.noResi && s.noResi.toLowerCase().includes(q)) ||
        (s.channel && s.channel.toLowerCase().includes(q)) ||
        (s.namaPelanggan && s.namaPelanggan.toLowerCase().includes(q)) ||
        (s.kodeSupplier && s.kodeSupplier.toLowerCase().includes(q))
      );
    }
    return result.sort((a, b) => getRecordTimestamp(b) - getRecordTimestamp(a));
  }, [salesDS, salesDSSearch]);

  const paginatedSalesDS = React.useMemo(() => {
    if (salesDSLimit === "all") return filteredSalesDS;
    const startIndex = (salesDSPage - 1) * salesDSLimit;
    return filteredSalesDS.slice(startIndex, startIndex + salesDSLimit);
  }, [filteredSalesDS, salesDSPage, salesDSLimit]);

  const filteredIncomingGoods = React.useMemo(() => {
    let result = [...incomingGoods];
    if (incomingSearch) {
      const q = incomingSearch.toLowerCase().trim();
      result = result.filter(g => 
        (g.namaBarang && g.namaBarang.toLowerCase().includes(q)) ||
        (g.kodeBarang && g.kodeBarang.toLowerCase().includes(q)) ||
        (g.supplier && g.supplier.toLowerCase().includes(q))
      );
    }
    return result.sort((a, b) => {
      const t1 = Math.floor(getRecordTimestamp(a) / 60000);
      const t2 = Math.floor(getRecordTimestamp(b) / 60000);

      if (t2 !== t1) {
        return t2 - t1;
      }
      
      // If same minute, sort by kodeBarang (ascending)
      const codeA = (a?.kodeBarang || "").toLowerCase();
      const codeB = (b?.kodeBarang || "").toLowerCase();
      
      return codeA.localeCompare(codeB);
    });
  }, [incomingGoods, incomingSearch]);

  const paginatedIncomingGoods = React.useMemo(() => {
    if (incomingLimit === "all") return filteredIncomingGoods;
    const startIndex = (incomingPage - 1) * incomingLimit;
    return filteredIncomingGoods.slice(startIndex, startIndex + incomingLimit);
  }, [filteredIncomingGoods, incomingPage, incomingLimit]);

  const virtualizedSales = React.useMemo(() => {
    const start = Math.min(salesStartIndex, Math.max(0, paginatedSales.length - VISIBLE_ROWS_COUNT));
    const end = Math.min(paginatedSales.length, start + VISIBLE_ROWS_COUNT + 10);
    return {
      slice: paginatedSales.slice(start, end),
      topSpacerHeight: start * ROW_HEIGHT,
      bottomSpacerHeight: Math.max(0, (paginatedSales.length - end) * ROW_HEIGHT)
    };
  }, [paginatedSales, salesStartIndex]);

  const virtualizedSalesDS = React.useMemo(() => {
    const start = Math.min(salesDSStartIndex, Math.max(0, paginatedSalesDS.length - VISIBLE_ROWS_COUNT));
    const end = Math.min(paginatedSalesDS.length, start + VISIBLE_ROWS_COUNT + 10);
    return {
      slice: paginatedSalesDS.slice(start, end),
      topSpacerHeight: start * ROW_HEIGHT,
      bottomSpacerHeight: Math.max(0, (paginatedSalesDS.length - end) * ROW_HEIGHT)
    };
  }, [paginatedSalesDS, salesDSStartIndex]);

  const virtualizedIncomingGoods = React.useMemo(() => {
    const start = Math.min(incomingStartIndex, Math.max(0, paginatedIncomingGoods.length - VISIBLE_ROWS_COUNT));
    const end = Math.min(paginatedIncomingGoods.length, start + VISIBLE_ROWS_COUNT + 10);
    return {
      slice: paginatedIncomingGoods.slice(start, end),
      topSpacerHeight: start * ROW_HEIGHT,
      bottomSpacerHeight: Math.max(0, (paginatedIncomingGoods.length - end) * ROW_HEIGHT)
    };
  }, [paginatedIncomingGoods, incomingStartIndex]);

  const virtualizedProducts = React.useMemo(() => {
    const start = Math.min(inventoryStartIndex, Math.max(0, sortedAndFilteredProducts.length - VISIBLE_ROWS_COUNT));
    const end = Math.min(sortedAndFilteredProducts.length, start + VISIBLE_ROWS_COUNT + 10);
    return {
      slice: sortedAndFilteredProducts.slice(start, end),
      topSpacerHeight: start * ROW_HEIGHT,
      bottomSpacerHeight: Math.max(0, (sortedAndFilteredProducts.length - end) * ROW_HEIGHT)
    };
  }, [sortedAndFilteredProducts, inventoryStartIndex]);

  const [history, setHistory] = useState<DraftSale[][]>([]);

  const pushToHistory = (currentData: DraftSale[]) => {
    setHistory((prev) =>
      [JSON.parse(JSON.stringify(currentData)), ...prev].slice(0, 30),
    );
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const [last, ...rest] = history;
    setDraftSales(last);
    setHistory(rest);
  };

  const handlePasteSales = (e: React.ClipboardEvent) => {
    const paste = e.clipboardData.getData("text");

    // Help clean up numeric strings
    const parseIndoNumber = (val: string) => {
      if (!val) return 0;
      // Remove Rp, space, and thousand separator (.)
      let clean = val.replace(/Rp/i, "").replace(/\s/g, "").replace(/\./g, "").replace(/,/g, ".").trim();
      const num = Number(clean);
      return isNaN(num) ? 0 : num;
    };

    // Try splitting by tabs first (standard for Excel/Sheets)
    let rows = paste.split(/\r?\n/).filter((r) => r.trim() !== "");
    let newDrafts: DraftSale[] = [];

    rows.forEach((row, idx) => {
      // Try tab split first
      let cols = row.split("\t");

      // Fallback: if only 1 column found but it's a long string, try multiple spaces
      if (cols.length < 2 && row.includes("  ")) {
        cols = row.split(/ {2,}/); // 2 or more spaces
      }
      // Last resort fallback for single space if it has many segments (risky but better than nothing)
      if (cols.length < 2 && row.split(" ").length >= 7) {
        cols = row.split(" ");
      }

      if (cols.length >= 2) {
        newDrafts.push({
          id:
            Date.now() +
            "-" +
            idx +
            "-" +
            Math.random().toString(36).substr(2, 5),
          tanggalOrder: normalizeOrderDate(cols[0]?.trim() || ""),
          channel: cols[1]?.trim() || "",
          noPesanan: cols[2]?.trim() || "",
          noResi: cols[3]?.trim() || "",
          namaEkspedisi: cols[4]?.trim() || "",
          jenisBarang: cols[5]?.trim() || "",
          qty: parseIndoNumber(cols[6]) || 1,
          totalPenjualan: parseIndoNumber(cols[7]) || 0,
        });
      }
    });

    if (newDrafts.length > 0) {
      e.preventDefault();
      pushToHistory(draftSales);
      setDraftSales((prev) => {
        const result = [...prev];
        let pasteIdx = 0;

        // Try to fill empty rows first
        for (let i = 0; i < result.length && pasteIdx < newDrafts.length; i++) {
          const isEmpty =
            !result[i].tanggalOrder &&
            !result[i].noPesanan &&
            !result[i].jenisBarang;
          if (isEmpty) {
            result[i] = { ...newDrafts[pasteIdx], id: result[i].id }; // Keep original ID if possible or just use new one
            pasteIdx++;
          }
        }

        // If there's still data left to paste, append it
        if (pasteIdx < newDrafts.length) {
          return [...result, ...newDrafts.slice(pasteIdx)];
        }

        return result;
      });

      // Hitung margin persentase laba thd HPP dari rekapan yang baru di-paste
      let batchPenjualan = 0;
      let batchHpp = 0;
      let batchDanger = 0;
      const uniqueResi = new Set<string>();

      newDrafts.forEach((draft, idx) => {
        const prod = findMatchedProduct(draft.jenisBarang, draft.productId);
        const qty = Number(draft.qty) || 1;
        const hpp = prod ? (prod.hargaBeli || 0) : 0;
        const totHpp = hpp * qty;
        const totJual = Number(draft.totalPenjualan) || 0;
        const laba = prod ? (totJual - totHpp) : totJual;
        if (prod && totHpp > 0 && laba < 0) {
          batchDanger++;
        }
        batchPenjualan += totJual;
        batchHpp += totHpp;
        const rKey = (draft.noResi || "").trim() || (draft.noPesanan || "").trim() || `baris-${idx}`;
        uniqueResi.add(rKey);
      });

      const batchLaba = batchPenjualan - batchHpp;
      const batchPct = batchHpp > 0 ? (batchLaba / batchHpp) * 100 : null;

      // Munculkan popup 3 detik secara otomatis (tanpa window atau klik tambahan)
      triggerPasteHppToast({
        pct: batchPct,
        totalLaba: batchLaba,
        totalHpp: batchHpp,
        totalPenjualan: batchPenjualan,
        totalResi: uniqueResi.size,
        dangerCount: batchDanger,
      });
    }
  };

  const handleUpdateDraft = (
    id: string,
    field: keyof DraftSale,
    value: any,
  ) => {
    pushToHistory(draftSales);
    setDraftSales((prev) =>
      prev.map((d) => (d.id === id ? { ...d, [field]: value } : d)),
    );
  };

  const handleRemoveDraftRow = (id: string) => {
    pushToHistory(draftSales);
    setDraftSales((prev) => prev.filter((d) => d.id !== id));
  };

  // Toast Popup 3 Detik: Monitor Persentase Laba terhadap HPP saat paste data rekapan (muncul 3 detik, tanpa window/modal tambahan)
  const [pasteHppToast, setPasteHppToast] = useState<{
    pct: number | null;
    totalLaba: number;
    totalHpp: number;
    totalPenjualan: number;
    totalResi: number;
    dangerCount: number;
    key: number;
  } | null>(null);

  const toastTimeoutRef = useRef<any>(null);

  const triggerPasteHppToast = (stats?: {
    pct: number | null;
    totalLaba: number;
    totalHpp: number;
    totalPenjualan: number;
    totalResi: number;
    dangerCount: number;
  }) => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    const data = stats || {
      pct: resiProfitMonitor.overallPct,
      totalLaba: resiProfitMonitor.totalAllLaba,
      totalHpp: resiProfitMonitor.totalAllHpp,
      totalPenjualan: resiProfitMonitor.totalAllPenjualan,
      totalResi: resiProfitMonitor.totalResi,
      dangerCount: resiProfitMonitor.dangerCount,
    };
    setPasteHppToast({
      ...data,
      key: Date.now(),
    });
    toastTimeoutRef.current = setTimeout(() => {
      setPasteHppToast(null);
    }, 3000);
  };

  const [resiProfitFilter, setResiProfitFilter] = useState<"all" | "danger" | "warning" | "success">("all");
  const [resiProfitSearch, setResiProfitSearch] = useState<string>("");

  const resiProfitMonitor = useMemo(() => {
    // Ambil semua baris draft yang memiliki setidaknya salah satu data (tidak kosong melompong)
    const activeRows = draftSales
      .map((draft, index) => {
        const product = findMatchedProduct(draft.jenisBarang, draft.productId);
        const qty = Number(draft.qty) || 1;
        const hpp = product ? (product.hargaBeli || 0) : 0;
        const totalHpp = hpp * qty;
        const totalPenjualan = Number(draft.totalPenjualan) || 0;
        const laba = product ? (totalPenjualan - totalHpp) : totalPenjualan;
        const resiKey = (draft.noResi || "").trim() || (draft.noPesanan || "").trim() || `(Baris #${index + 1})`;
        const hasContent = Boolean(
          draft.tanggalOrder?.trim() ||
          draft.channel?.trim() ||
          draft.noPesanan?.trim() ||
          draft.noResi?.trim() ||
          draft.jenisBarang?.trim() ||
          draft.totalPenjualan > 0
        );
        return {
          draft,
          index,
          product,
          qty,
          hpp,
          totalHpp,
          totalPenjualan,
          laba,
          resiKey,
          hasContent,
        };
      })
      .filter((r) => r.hasContent);

    // Kelompokkan data per No. Resi
    const groupMap = new Map<
      string,
      {
        key: string;
        noResi: string;
        noPesanan: string;
        channel: string;
        ekspedisi: string;
        itemCount: number;
        rows: typeof activeRows;
        totalPenjualan: number;
        totalHpp: number;
        totalLaba: number;
        persentaseLaba: number | null; // (totalLaba / totalHpp) * 100
        hasMissingProduct: boolean;
      }
    >();

    activeRows.forEach((r) => {
      let group = groupMap.get(r.resiKey);
      if (!group) {
        group = {
          key: r.resiKey,
          noResi: (r.draft.noResi || "").trim(),
          noPesanan: (r.draft.noPesanan || "").trim(),
          channel: (r.draft.channel || "").trim(),
          ekspedisi: (r.draft.namaEkspedisi || "").trim(),
          itemCount: 0,
          rows: [],
          totalPenjualan: 0,
          totalHpp: 0,
          totalLaba: 0,
          persentaseLaba: null,
          hasMissingProduct: false,
        };
        groupMap.set(r.resiKey, group);
      }
      group.itemCount += 1;
      group.rows.push(r);
      group.totalPenjualan += r.totalPenjualan;
      group.totalHpp += r.totalHpp;
      group.totalLaba += r.laba;
      if (!r.product && r.draft.jenisBarang) {
        group.hasMissingProduct = true;
      }
      if (!group.channel && r.draft.channel) group.channel = r.draft.channel.trim();
      if (!group.ekspedisi && r.draft.namaEkspedisi) group.ekspedisi = r.draft.namaEkspedisi.trim();
      if (!group.noPesanan && r.draft.noPesanan) group.noPesanan = r.draft.noPesanan.trim();
      if (!group.noResi && r.draft.noResi) group.noResi = r.draft.noResi.trim();
    });

    const groups = Array.from(groupMap.values()).map((g) => {
      // Rumus: (Total Laba ÷ Total HPP) × 100
      const persentase = g.totalHpp > 0 ? (g.totalLaba / g.totalHpp) * 100 : null;
      return {
        ...g,
        persentaseLaba: persentase,
      };
    });

    const totalAllPenjualan = groups.reduce((sum, g) => sum + g.totalPenjualan, 0);
    const totalAllHpp = groups.reduce((sum, g) => sum + g.totalHpp, 0);
    const totalAllLaba = groups.reduce((sum, g) => sum + g.totalLaba, 0);
    const overallPct = totalAllHpp > 0 ? (totalAllLaba / totalAllHpp) * 100 : null;

    // Map per draft.id untuk render langsung di tiap baris tabel spreadsheet
    const rowStatMap = new Map<
      string,
      {
        rowPct: number | null;
        resiPct: number | null;
        resiKey: string;
        isMultiItem: boolean;
      }
    >();

    groups.forEach((g) => {
      const isMulti = g.rows.length > 1;
      g.rows.forEach((r) => {
        const rowPct = r.totalHpp > 0 ? (r.laba / r.totalHpp) * 100 : null;
        rowStatMap.set(r.draft.id, {
          rowPct,
          resiPct: g.persentaseLaba,
          resiKey: g.key,
          isMultiItem: isMulti,
        });
      });
    });

    const dangerCount = groups.filter((g) => g.persentaseLaba !== null && g.persentaseLaba < 0).length;
    const warningCount = groups.filter((g) => g.persentaseLaba !== null && g.persentaseLaba >= 0 && g.persentaseLaba < 25).length;
    const successCount = groups.filter((g) => g.persentaseLaba !== null && g.persentaseLaba >= 25).length;
    const missingHppCount = groups.filter((g) => g.totalHpp === 0).length;

    return {
      groups,
      totalResi: groups.length,
      totalAllPenjualan,
      totalAllHpp,
      totalAllLaba,
      overallPct,
      rowStatMap,
      dangerCount,
      warningCount,
      successCount,
      missingHppCount,
    };
  }, [draftSales, products]);

  const filteredResiList = useMemo(() => {
    return resiProfitMonitor.groups.filter((g) => {
      // Filter status margin
      if (resiProfitFilter === "danger") {
        if (g.persentaseLaba === null || g.persentaseLaba >= 0) return false;
      } else if (resiProfitFilter === "warning") {
        if (g.persentaseLaba === null || g.persentaseLaba < 0 || g.persentaseLaba >= 25) return false;
      } else if (resiProfitFilter === "success") {
        if (g.persentaseLaba === null || g.persentaseLaba < 25) return false;
      }

      // Filter pencarian
      if (resiProfitSearch.trim()) {
        const q = resiProfitSearch.trim().toLowerCase();
        const matchesResi = g.noResi.toLowerCase().includes(q);
        const matchesPesanan = g.noPesanan.toLowerCase().includes(q);
        const matchesChannel = g.channel.toLowerCase().includes(q);
        const matchesEkspedisi = g.ekspedisi.toLowerCase().includes(q);
        const matchesItems = g.rows.some((r) => r.draft.jenisBarang?.toLowerCase().includes(q));
        if (!matchesResi && !matchesPesanan && !matchesChannel && !matchesEkspedisi && !matchesItems) {
          return false;
        }
      }

      return true;
    });
  }, [resiProfitMonitor.groups, resiProfitFilter, resiProfitSearch]);

  const handleSaveDraftSales = async () => {
    if (draftSales.length === 0) return;

    const unmatched = draftSales.filter(
      (d) => d.jenisBarang && !findMatchedProduct(d.jenisBarang, d.productId),
    );
    if (unmatched.length > 0) {
      if (
        !confirm(
          `Ada ${unmatched.length} baris yang tidak ditemukan di master data Stok (!! TIDAK ADA !!). Tetap simpan sebagai data Umum?`,
        )
      ) {
        return;
      }
    }

    const itemsToSave = draftSales.filter((d) => d.jenisBarang);
    if (itemsToSave.length === 0) {
      alert("Tidak ada baris valid untuk disimpan. Pastikan nama barang terisi.");
      return;
    }

    setSavingProgress({ current: 0, total: 1, title: "Menyimpan Transaksi Penjualan" });

    try {
      const payloads = itemsToSave.map((draft) => {
        const product = findMatchedProduct(draft.jenisBarang, draft.productId);
        const qty = Number(draft.qty) || 1;
        const totalHarga = Number(draft.totalPenjualan) || 0;
        const tanggalOrder = normalizeOrderDate(draft.tanggalOrder || new Date());
        
        if (product) {
          const hpp = product.hargaBeli || 0;
          const totalHpp = hpp * qty;
          const laba = totalHarga - totalHpp;
          return {
            productId: product.id,
            kodeBarang: product.kodeBarang,
            namaBarang: product.namaBarang,
            qty,
            totalHarga,
            hpp,
            totalHpp,
            laba,
            tanggalOrder,
            channel: draft.channel || "",
            noPesanan: draft.noPesanan || "",
            noResi: draft.noResi || "",
            namaEkspedisi: draft.namaEkspedisi || "",
          };
        } else {
          const hpp = 0;
          const totalHpp = 0;
          const laba = totalHarga;
          return {
            kodeBarang: "UNKNOWN",
            namaBarang: draft.jenisBarang,
            qty,
            totalHarga,
            hpp,
            totalHpp,
            laba,
            tanggalOrder,
            channel: draft.channel || "",
            noPesanan: draft.noPesanan || "",
            noResi: draft.noResi || "",
            namaEkspedisi: draft.namaEkspedisi || "",
          };
        }
      });

      setSavingProgress({ current: 1, total: 1, title: "Menyimpan Transaksi Penjualan" });
      await processSalesBulk(payloads);
      alert(`Berhasil menyimpan ${payloads.length} data penjualan!`);
    } catch (err) {
      console.error("Failed to bulk save sales", err);
      alert("Gagal menyimpan transaksi penjualan.");
    } finally {
      setSavingProgress(null);
    }

    setDraftSales(() => {
      return Array.from({ length: 100 }, (_, i) => ({
        id: Date.now() + "-" + i,
        tanggalOrder: "",
        channel: "",
        noPesanan: "",
        noResi: "",
        namaEkspedisi: "",
        jenisBarang: "",
        qty: 1,
        totalPenjualan: 0,
      }));
    });
  };

  const prepareExportTextForDS = (ds: any) => {
    const resi = (ds.noResi || "").trim();
    const nama = (ds.namaPelanggan || "").trim();
    const alamat = (ds.alamatPelanggan || "").trim();
    const pesanan = `${(ds.namaProduk || "").trim()}`;

    const formatted = `${resi}\nNama: ${nama}\nAlamat: ${alamat}\nPESANAN:\n${pesanan}\nPengirim: Zendiix`;

    setExportDSText(formatted);
    setIsExportDSModalOpen(true);
  };

  const handleExportLastDropship = () => {
    // 1. Get complete items in salesDS
    const completeDS = salesDS.filter((s) => (
      s.noResi && s.noResi.trim() &&
      s.namaPelanggan && s.namaPelanggan.trim() &&
      s.alamatPelanggan && s.alamatPelanggan.trim() &&
      s.namaProduk && s.namaProduk.trim()
    ));

    if (completeDS.length === 0) {
      alert("Tidak ada baris dengan data lengkap (Resi, Nama, Alamat, Pesanan) di transaksi Dropship.");
      return;
    }

    // 2. Sort complete items descending by order date or original date to get the absolute last (newest) record
    const sortedDS = [...completeDS].sort((a, b) => getRecordTimestamp(b) - getRecordTimestamp(a));

    // 3. Take the last entry
    const lastDS = sortedDS[0];

    // 4. Construct formated text:
    prepareExportTextForDS(lastDS);
  };

  // Dropship Sales states and handlers
  interface ManualHppDetectedItem {
    id: string;
    catalogId?: string;
    namaProduk: string;
    qty: number;
    hargaBeli: number;
  }

  interface DraftSaleDS {
    id: string;
    kodeSupplier: string;
    tanggalOrder: string;
    channel: string;
    noPesanan: string;
    noResi: string;
    namaPelanggan: string;
    alamatPelanggan: string;
    namaProduk: string;
    qty: number | "";
    hpp: number;
    totalPenjualan: number;
    ongkosKirim: number;
    laba: number;
    manualHppItems?: ManualHppDetectedItem[];
  }

  const [draftSalesDS, setDraftSalesDS] = useState<DraftSaleDS[]>(() => {
    return Array.from({ length: 1 }, (_, i) => ({
      id: Date.now() + "-ds-" + i,
      kodeSupplier: "",
      tanggalOrder: "",
      channel: "",
      noPesanan: "",
      noResi: "",
      namaPelanggan: "",
      alamatPelanggan: "",
      namaProduk: "",
      qty: "",
      hpp: 0,
      totalPenjualan: 0,
      ongkosKirim: 0,
      laba: 0,
    }));
  });

  const [historyDS, setHistoryDS] = useState<DraftSaleDS[][]>([]);
  const [pasteInputText, setPasteInputText] = useState("");
  const [editingDetectionDraftId, setEditingDetectionDraftId] = useState<string | null>(null);
  const [editingDetectionItems, setEditingDetectionItems] = useState<ManualHppDetectedItem[]>([]);

  // Daftar Referensi HPP DS (berdasarkan Nama Produk & Harga Beli dari CSV, bisa diupdate)
  const [dsHppCatalog, setDsHppCatalog] = useState<DsHppItem[]>(() => {
    try {
      const saved = localStorage.getItem("dsHppCatalog");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return DEFAULT_DS_HPP_CATALOG;
  });
  const [isDsHppModalOpen, setIsDsHppModalOpen] = useState(false);

  useEffect(() => {
    let active = true;
    fetchDsHppCatalog().then((serverCatalog) => {
      if (!active) return;
      if (serverCatalog && serverCatalog.length > 0) {
        setDsHppCatalog(serverCatalog);
        try {
          localStorage.setItem("dsHppCatalog", JSON.stringify(serverCatalog));
        } catch {}
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleSaveDsHppCatalog = async (
    updatedItems: DsHppItem[],
    reapplyToDrafts: boolean
  ) => {
    setDsHppCatalog(updatedItems);
    try {
      localStorage.setItem("dsHppCatalog", JSON.stringify(updatedItems));
    } catch {}
    await saveDsHppCatalog(updatedItems);

    if (reapplyToDrafts) {
      setDraftSalesDS((prev) =>
        prev.map((d) => {
          const q = Number(d.qty) || 1;
          const tp = Number(d.totalPenjualan) || 0;
          const ok = Number(d.ongkosKirim) || 0;

          if (d.manualHppItems && d.manualHppItems.length > 0) {
            const refreshedItems = d.manualHppItems.map((it) => {
              if (!it.catalogId) return it;
              const found = updatedItems.find((c) => c.id === it.catalogId);
              return found ? { ...it, namaProduk: found.namaProduk, hargaBeli: found.hargaBeli } : it;
            });
            const totalManual = refreshedItems.reduce(
              (sum, it) => sum + Math.round((Number(it.hargaBeli) || 0) * (Number(it.qty) || 1)),
              0
            );
            const rawPerQty = q === 1 ? totalManual : totalManual / q;
            const newHpp = Number.isInteger(rawPerQty) ? rawPerQty : Number(rawPerQty.toFixed(2));
            return {
              ...d,
              manualHppItems: refreshedItems,
              hpp: newHpp,
              laba: tp > 0 ? tp - Math.round(newHpp * q) - ok : d.laba,
            };
          }

          const analysis = analyzeDsHpp(d.namaProduk, updatedItems);
          if (!analysis) return d;
          const newHpp = computeRecommendedInputHpp(analysis, q);
          return {
            ...d,
            hpp: newHpp,
            laba: tp > 0 ? tp - Math.round(newHpp * q) - ok : d.laba,
          };
        })
      );
    }
  };

  const sortedDsHppCatalog = useMemo(
    () => [...dsHppCatalog].sort((a, b) => a.namaProduk.localeCompare(b.namaProduk, "id")),
    [dsHppCatalog]
  );

  const handleManualParseDS = (text: string) => {
    if (!text.trim()) return;
    
    // Parse using Papa.parse
    const result = Papa.parse<string[]>(text, { 
      header: false, 
      skipEmptyLines: true,
      delimiter: text.includes("\t") ? "\t" : ",",
    });

    if (!result.data || result.data.length === 0) return;

    const parseIndoNumber = (val: string) => {
      if (!val) return 0;
      let clean = val.toString().replace(/Rp/i, "").replace(/\s/g, "").replace(/\./g, "").replace(/,/g, ".").trim();
      const num = Number(clean);
      return isNaN(num) ? 0 : num;
    };

    let newDrafts: DraftSaleDS[] = [];
    let rowsToProcess = result.data;

    if (rowsToProcess.length > 0) {
      const firstRowStr = rowsToProcess[0].join(" ").toLowerCase();
      if (
        firstRowStr.includes("kode supplier") || 
        firstRowStr.includes("supplier") || 
        firstRowStr.includes("tgl. order") ||
        firstRowStr.includes("channel") ||
        firstRowStr.includes("no. pesanan")
      ) {
        rowsToProcess = rowsToProcess.slice(1);
      }
    }

    rowsToProcess.forEach((cols, idx) => {
      if (cols.length >= 2) {
        const parsedColQty = parseIndoNumber(cols[7]) || 0;
        let hppVal = parseIndoNumber(cols[8]) || 0;
        const totalPenjualanVal = parseIndoNumber(cols[9]) || 0;
        const okVal = parseIndoNumber(cols[10]) || 0;
        let labaVal = parseIndoNumber(cols[11]) || 0;

        const smartAnalysis = cols[6] ? analyzeDsHpp(cols[6], dsHppCatalog) : null;
        const qtyVal = parsedColQty > 0 ? parsedColQty : (smartAnalysis?.totalQty || 1);

        // Smart auto-detect HPP jika kolom HPP kosong/0 berdasarkan Nama Produk & Harga Beli (mendukung >1 produk)
        if (hppVal === 0 && smartAnalysis) {
          hppVal = computeRecommendedInputHpp(smartAnalysis, qtyVal);
        }
        
        if (labaVal === 0 && totalPenjualanVal > 0) {
          labaVal = totalPenjualanVal - Math.round(hppVal * qtyVal) - okVal;
        }

        let matchedSupplier = "";
        for (const col of cols) {
          if (col) {
            const cleanCol = col.trim().toUpperCase();
            const found = DROPSHIP_SUPPLIERS.find(s => s.toUpperCase() === cleanCol);
            if (found) {
              matchedSupplier = found;
              break;
            }
          }
        }
        if (!matchedSupplier) {
          matchedSupplier = findSupplierForProduct(cols[6] || "");
        }

        newDrafts.push({
          id: Date.now() + "-ds-paste-" + idx + "-" + Math.random().toString(36).substring(2, 7),
          kodeSupplier: matchedSupplier,
          tanggalOrder: normalizeOrderDate(cols[0]?.trim() || ""),
          channel: cols[1]?.trim() || "",
          noPesanan: cols[2]?.trim() || "",
          noResi: cols[3]?.trim() || "",
          namaPelanggan: cols[4]?.trim() || "",
          alamatPelanggan: cols[5] || "",
          namaProduk: cols[6] || "",
          qty: qtyVal,
          hpp: hppVal,
          totalPenjualan: totalPenjualanVal,
          ongkosKirim: parseIndoNumber(cols[10]) || 0,
          laba: labaVal,
        });
      }
    });

    if (newDrafts.length > 0) {
      pushToHistoryDS(draftSalesDS);
      setDraftSalesDS((prev) => {
        const res = [...prev];
        let pasteIdx = 0;

        for (let i = 0; i < res.length && pasteIdx < newDrafts.length; i++) {
          const isEmpty =
            !res[i].tanggalOrder &&
            !res[i].noPesanan &&
            !res[i].namaProduk;
          if (isEmpty) {
            const existingSupplier = res[i].kodeSupplier;
            res[i] = { 
              ...newDrafts[pasteIdx], 
              id: res[i].id, 
              kodeSupplier: existingSupplier || newDrafts[pasteIdx].kodeSupplier 
            };
            pasteIdx++;
          }
        }

        if (pasteIdx < newDrafts.length) {
          return [...res, ...newDrafts.slice(pasteIdx)];
        }
        return res;
      });
      setPasteInputText("");
    } else {
      alert("Format teks tidak dapat dideteksi. Pastikan baris data memiliki setidaknya 2 kolom atau dicopy dari tabel spreadsheet.");
    }
  };

  const pushToHistoryDS = (currentData: DraftSaleDS[]) => {
    setHistoryDS((prev) =>
      [JSON.parse(JSON.stringify(currentData)), ...prev].slice(0, 30),
    );
  };

  const handleUndoDS = () => {
    if (historyDS.length === 0) return;
    const [last, ...rest] = historyDS;
    setDraftSalesDS(last);
    setHistoryDS(rest);
  };

  const handlePasteSalesDS = (e: React.ClipboardEvent) => {
    const paste = e.clipboardData.getData("text");
    
    // Parse using Papa.parse
    const result = Papa.parse<string[]>(paste, { 
      header: false, 
      skipEmptyLines: true,
      delimiter: paste.includes("\t") ? "\t" : ",",
    });

    if (!result.data || result.data.length === 0) return;
 
    // Help clean up numeric strings
    const parseIndoNumber = (val: string) => {
      if (!val) return 0;
      // Remove Rp, space, and thousand separator (.)
      let clean = val.toString().replace(/Rp/i, "").replace(/\s/g, "").replace(/\./g, "").replace(/,/g, ".").trim();
      const num = Number(clean);
      return isNaN(num) ? 0 : num;
    };

    let newDrafts: DraftSaleDS[] = [];
    let rowsToProcess = result.data;

    if (rowsToProcess.length > 0) {
      const firstRowStr = rowsToProcess[0].join(" ").toLowerCase();
      if (
        firstRowStr.includes("kode supplier") || 
        firstRowStr.includes("supplier") || 
        firstRowStr.includes("tgl. order") ||
        firstRowStr.includes("channel") ||
        firstRowStr.includes("no. pesanan")
      ) {
        rowsToProcess = rowsToProcess.slice(1);
      }
    }

    rowsToProcess.forEach((cols, idx) => {
      if (cols.length >= 2) {
        // Shifted indices: cols[0] is Tgl Order, cols[1] is Channel, etc.
        const parsedColQty = parseIndoNumber(cols[7]) || 0;
        let hppVal = parseIndoNumber(cols[8]) || 0;
        const totalPenjualanVal = parseIndoNumber(cols[9]) || 0;
        const okVal = parseIndoNumber(cols[10]) || 0;
        let labaVal = parseIndoNumber(cols[11]) || 0;

        const smartAnalysis = cols[6] ? analyzeDsHpp(cols[6], dsHppCatalog) : null;
        const qtyVal = parsedColQty > 0 ? parsedColQty : (smartAnalysis?.totalQty || 1);

        // Smart auto-detect HPP jika kolom HPP kosong/0 berdasarkan Nama Produk & Harga Beli (mendukung >1 produk)
        if (hppVal === 0 && smartAnalysis) {
          hppVal = computeRecommendedInputHpp(smartAnalysis, qtyVal);
        }
        
        if (labaVal === 0 && totalPenjualanVal > 0) {
          labaVal = totalPenjualanVal - Math.round(hppVal * qtyVal) - okVal;
        }

        // Auto-detect supplier code
        let matchedSupplier = "";
        for (const col of cols) {
          if (col) {
            const cleanCol = col.trim().toUpperCase();
            const found = DROPSHIP_SUPPLIERS.find(s => s.toUpperCase() === cleanCol);
            if (found) {
              matchedSupplier = found;
              break;
            }
          }
        }
        if (!matchedSupplier) {
          matchedSupplier = findSupplierForProduct(cols[6] || "");
        }

        newDrafts.push({
          id: Date.now() + "-ds-paste-" + idx + "-" + Math.random().toString(36).substring(2, 7),
          kodeSupplier: matchedSupplier, // Auto-detected from columns or products catalog
          tanggalOrder: normalizeOrderDate(cols[0]?.trim() || ""),
          channel: cols[1]?.trim() || "",
          noPesanan: cols[2]?.trim() || "",
          noResi: cols[3]?.trim() || "",
          namaPelanggan: cols[4]?.trim() || "",
          alamatPelanggan: (cols[5] || ""), // Keep newlines for address
          namaProduk: (cols[6] || ""), // Keep newlines for products
          qty: qtyVal,
          hpp: hppVal,
          totalPenjualan: totalPenjualanVal,
          ongkosKirim: parseIndoNumber(cols[10]) || 0,
          laba: labaVal,
        });
      }
    });

    if (newDrafts.length > 0) {
      e.preventDefault();
      pushToHistoryDS(draftSalesDS);
      setDraftSalesDS((prev) => {
        const res = [...prev];
        let pasteIdx = 0;

        for (let i = 0; i < res.length && pasteIdx < newDrafts.length; i++) {
          const isEmpty =
            !res[i].tanggalOrder &&
            !res[i].noPesanan &&
            !res[i].namaProduk;
          if (isEmpty) {
            // Keep the pre-selected supplier if it exists
            const existingSupplier = res[i].kodeSupplier;
            res[i] = { 
              ...newDrafts[pasteIdx], 
              id: res[i].id, 
              kodeSupplier: existingSupplier || newDrafts[pasteIdx].kodeSupplier 
            };
            pasteIdx++;
          }
        }

        if (pasteIdx < newDrafts.length) {
          return [...res, ...newDrafts.slice(pasteIdx)];
        }
        return res;
      });
    }
  };

  const handleUpdateDraftDS = (
    id: string,
    field: keyof DraftSaleDS,
    value: any,
  ) => {
    pushToHistoryDS(draftSalesDS);
    setDraftSalesDS((prev) =>
      prev.map((d) => {
        if (d.id !== id) return d;
        const updated = { ...d, [field]: value };

        // Deteksi pintar HPP saat Nama Produk diubah/diketik (mendukung >1 produk, abaikan jika user sudah edit manual)
        if (field === "namaProduk" && (!d.manualHppItems || d.manualHppItems.length === 0)) {
          const analysis = analyzeDsHpp(String(value || ""), dsHppCatalog);
          if (analysis) {
            const q = Number(updated.qty) || 1;
            updated.hpp = computeRecommendedInputHpp(analysis, q);
          }
        }

        // Jika user mengubah Qty pada paket multi-produk / explicit-qty / hasil edit manual yang HPP-nya sedang mengikuti Total HPP,
        // sesuaikan HPP per-Qty agar Total HPP (HPP * Qty) tidak terkalikan ganda
        if (field === "qty") {
          const oldQ = Number(d.qty) || 1;
          const oldTotalHpp = Math.round((Number(d.hpp) || 0) * oldQ);
          const newQ = Number(value) || 1;

          if (d.manualHppItems && d.manualHppItems.length > 0) {
            const manualTotal = d.manualHppItems.reduce(
              (sum, it) => sum + Math.round((Number(it.hargaBeli) || 0) * (Number(it.qty) || 1)),
              0
            );
            if (Math.abs(oldTotalHpp - manualTotal) <= 2) {
              const rawPerQty = newQ <= 1 ? manualTotal : manualTotal / newQ;
              updated.hpp = Number.isInteger(rawPerQty) ? rawPerQty : Number(rawPerQty.toFixed(2));
            }
          } else if (d.namaProduk) {
            const analysis = analyzeDsHpp(d.namaProduk, dsHppCatalog);
            if (analysis && (analysis.hasMultipleItems || analysis.hasExplicitQty)) {
              if (Math.abs(oldTotalHpp - analysis.totalHpp) <= 2) {
                updated.hpp = computeRecommendedInputHpp(analysis, newQ);
              }
            }
          }
        }

        if (
          field === "namaProduk" ||
          field === "qty" ||
          field === "hpp" ||
          field === "totalPenjualan" ||
          field === "ongkosKirim"
        ) {
          const q = Number(updated.qty) || 1;
          const h = Number(updated.hpp) || 0;
          const tp = Number(updated.totalPenjualan) || 0;
          const ok = Number(updated.ongkosKirim) || 0;
          updated.laba = tp > 0 ? tp - Math.round(h * q) - ok : 0;
        }
        return updated;
      }),
    );
  };

  const handleOpenDetectionEditor = (
    draft: DraftSaleDS,
    autoAnalysis: DsHppAnalysisResult | null,
    qtyNum: number
  ) => {
    if (editingDetectionDraftId === draft.id) {
      setEditingDetectionDraftId(null);
      return;
    }

    if (draft.manualHppItems && draft.manualHppItems.length > 0) {
      setEditingDetectionItems(draft.manualHppItems.map((it) => ({ ...it })));
    } else if (autoAnalysis && autoAnalysis.groupedItems.length > 0) {
      setEditingDetectionItems(
        autoAnalysis.groupedItems.map((g, i) => ({
          id: `det-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
          catalogId: g.item.id,
          namaProduk: g.item.namaProduk,
          qty:
            !autoAnalysis.hasMultipleItems && !autoAnalysis.hasExplicitQty && qtyNum > 1
              ? qtyNum
              : g.qty,
          hargaBeli: g.item.hargaBeli,
        }))
      );
    } else {
      setEditingDetectionItems([
        {
          id: `det-${Date.now()}-0-${Math.random().toString(36).slice(2, 6)}`,
          catalogId: "",
          namaProduk: draft.namaProduk.trim().split(/\r?\n/)[0]?.slice(0, 60) || "",
          qty: qtyNum > 0 ? qtyNum : 1,
          hargaBeli: Number(draft.hpp) || 0,
        },
      ]);
    }
    setEditingDetectionDraftId(draft.id);
  };

  const handleApplyDetectionItems = (draftId: string) => {
    const validItems = editingDetectionItems
      .map((it) => ({
        ...it,
        namaProduk: it.namaProduk.trim(),
        qty: Math.max(1, Number(it.qty) || 1),
        hargaBeli: Math.max(0, Number(it.hargaBeli) || 0),
      }))
      .filter((it) => it.namaProduk !== "" || it.hargaBeli > 0);

    pushToHistoryDS(draftSalesDS);
    setDraftSalesDS((prev) =>
      prev.map((d) => {
        if (d.id !== draftId) return d;
        const q = Number(d.qty) || 1;
        const tp = Number(d.totalPenjualan) || 0;
        const ok = Number(d.ongkosKirim) || 0;

        if (validItems.length === 0) {
          const analysis = analyzeDsHpp(d.namaProduk, dsHppCatalog);
          const newHpp = analysis ? computeRecommendedInputHpp(analysis, q) : 0;
          return {
            ...d,
            manualHppItems: undefined,
            hpp: newHpp,
            laba: tp > 0 ? tp - Math.round(newHpp * q) - ok : 0,
          };
        }

        const totalManualHpp = validItems.reduce(
          (sum, it) => sum + Math.round(it.hargaBeli * it.qty),
          0
        );
        const rawPerQty = q <= 1 ? totalManualHpp : totalManualHpp / q;
        const newHpp = Number.isInteger(rawPerQty) ? rawPerQty : Number(rawPerQty.toFixed(2));

        return {
          ...d,
          manualHppItems: validItems,
          hpp: newHpp,
          laba: tp > 0 ? tp - Math.round(newHpp * q) - ok : 0,
        };
      })
    );
    setEditingDetectionDraftId(null);
  };

  const handleResetDetectionToAuto = (draftId: string) => {
    pushToHistoryDS(draftSalesDS);
    setDraftSalesDS((prev) =>
      prev.map((d) => {
        if (d.id !== draftId) return d;
        const q = Number(d.qty) || 1;
        const tp = Number(d.totalPenjualan) || 0;
        const ok = Number(d.ongkosKirim) || 0;
        const analysis = analyzeDsHpp(d.namaProduk, dsHppCatalog);
        const newHpp = analysis ? computeRecommendedInputHpp(analysis, q) : d.hpp;
        return {
          ...d,
          manualHppItems: undefined,
          hpp: newHpp,
          laba: tp > 0 ? tp - Math.round(newHpp * q) - ok : 0,
        };
      })
    );
    setEditingDetectionDraftId(null);
  };

  const handleAddRowDS = () => {
    pushToHistoryDS(draftSalesDS);
    setDraftSalesDS((prev) => [
      ...prev,
      {
        id: Date.now() + "-ds-manual-" + Math.random().toString(36).substring(2, 7),
        kodeSupplier: "",
        tanggalOrder: "",
        channel: "",
        noPesanan: "",
        noResi: "",
        namaPelanggan: "",
        alamatPelanggan: "",
        namaProduk: "",
        qty: "",
        hpp: 0,
        totalPenjualan: 0,
        ongkosKirim: 0,
        laba: 0,
      },
    ]);
  };

  const [showResetConfirmDS, setShowResetConfirmDS] = useState(false);

  const confirmResetDS = () => {
    pushToHistoryDS(draftSalesDS);
    const newId = Date.now() + "-ds-reset";
    setDraftSalesDS([
      {
        id: newId,
        kodeSupplier: "",
        tanggalOrder: "",
        channel: "",
        noPesanan: "",
        noResi: "",
        namaPelanggan: "",
        alamatPelanggan: "",
        namaProduk: "",
        qty: "",
        hpp: 0,
        totalPenjualan: 0,
        ongkosKirim: 0,
        laba: 0,
      },
    ]);
    setShowResetConfirmDS(false);
    setEditingDetectionDraftId(null);
  };

  const handleRemoveDraftRowDS = (id: string) => {
    pushToHistoryDS(draftSalesDS);
    setDraftSalesDS((prev) => prev.filter((d) => d.id !== id));
    if (editingDetectionDraftId === id) {
      setEditingDetectionDraftId(null);
    }
  };

  const handleSaveDraftSalesDS = async () => {
    const validDrafts = draftSalesDS.filter(
      (d) => d.namaProduk.trim() && d.totalPenjualan
    );
    if (validDrafts.length === 0) {
      alert("Tidak ada baris valid untuk disimpan. Pastikan nama produk dan total penjualan terisi.");
      return;
    }

    // Auto-detect or validate supplier codes
    for (const draft of validDrafts) {
      if (!draft.kodeSupplier) {
        const detected = findSupplierForProduct(draft.namaProduk);
        if (detected) {
          draft.kodeSupplier = detected;
        } else {
          alert(`Baris produk "${draft.namaProduk}" belum memilih Kode Supplier. Silakan tentukan supplier terlebih dahulu.`);
          return;
        }
      }
    }

    setSavingProgress({ current: 0, total: 1, title: "Menyimpan Penjualan Dropship (DS)" });

    try {
      const payloads = validDrafts.map((draft) => {
        const q = Number(draft.qty) || 1;
        const h = Number(draft.hpp) || 0;
        const tp = Number(draft.totalPenjualan) || 0;
        const ok = Number(draft.ongkosKirim) || 0;
        const computedLaba = tp > 0 ? tp - Math.round(h * q) - ok : Number(draft.laba) || 0;
        return {
          kodeSupplier: draft.kodeSupplier,
          tanggalOrder: normalizeOrderDate(draft.tanggalOrder || new Date()),
          channel: draft.channel,
          noPesanan: draft.noPesanan,
          noResi: draft.noResi,
          namaPelanggan: draft.namaPelanggan,
          alamatPelanggan: draft.alamatPelanggan,
          namaProduk: draft.namaProduk,
          qty: q,
          hpp: h,
          totalPenjualan: tp,
          ongkosKirim: ok,
          laba: computedLaba,
        };
      });

      setSavingProgress({ current: 1, total: 1, title: "Menyimpan Penjualan Dropship (DS)" });
      await processSalesDSBulk(payloads);
      alert(`Berhasil menyimpan ${payloads.length} data penjualan Dropship (DS)!`);
    } catch (err) {
      console.error("Failed to bulk save dropship sales", err);
      alert("Gagal menyimpan transaksi dropship.");
    } finally {
      setSavingProgress(null);
    }
    
    // Automatically prepare export for the last saved record
    if (validDrafts.length > 0) {
      prepareExportTextForDS(validDrafts[validDrafts.length - 1]);
    }

    setDraftSalesDS(() => {
      return Array.from({ length: 1 }, (_, i) => ({
        id: Date.now() + "-ds-" + i,
        kodeSupplier: "",
        tanggalOrder: "",
        channel: "",
        noPesanan: "",
        noResi: "",
        namaPelanggan: "",
        alamatPelanggan: "",
        namaProduk: "",
        qty: "",
        hpp: 0,
        totalPenjualan: 0,
        ongkosKirim: 0,
        laba: 0,
      }));
    });
    setHistoryDS([]);
  };

  // Advertising (Iklan) states and handlers
  interface DraftIklan {
    id: string;
    tanggal: string;
    totalPembayaran: number | "";
    noPesanan: string;
  }

  const handleOpenIklanModal = (iklan: Partial<Iklan> = {}) => {
    setEditingIklan(iklan);
    setIsIklanModalOpen(true);
  };

  const handlePasteInIklanModal = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const paste = e.clipboardData.getData("text");
    const parts = paste.split(/\t+/).map(p => p.trim()).filter(Boolean);
    
    if (parts.length >= 2) {
      const tanggal = parts[0];
      const rawPembayaran = parts[1];
      // Remove 'Rp' and thousand separator dots, and handle comma for decimal if necessary
      const pembayaranStr = rawPembayaran.replace(/Rp|\./g, "").replace(",", ".").trim();
      const pembayaran = Number(pembayaranStr);
      const noPesanan = parts[2] ? parts[2] : "";
      
      setEditingIklan(prev => ({
        ...prev,
        tanggal,
        totalPembayaran: isNaN(pembayaran) ? "" : pembayaran,
        noPesanan
      }));
    }
  };

  const handleSaveIklan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingIklan.tanggal || !editingIklan.totalPembayaran) return;

    const targetNoPesanan = (editingIklan.noPesanan || "").trim().toLowerCase();
    if (targetNoPesanan && targetNoPesanan !== "-") {
      const existingMatch = iklanList.find(
        (item) =>
          item.id !== editingIklan.id &&
          (item.noPesanan || "").trim().toLowerCase() === targetNoPesanan
      );
      if (existingMatch) {
        const confirmSave = window.confirm(
          `⚠️ PERINGATAN DOUBLE INPUT:\n\nNo. Pesanan "${editingIklan.noPesanan}" sudah pernah diinput sebelumnya pada tanggal ${existingMatch.tanggal} sebesar Rp ${Number(existingMatch.totalPembayaran).toLocaleString("id-ID")}.\n\nApakah Anda yakin ingin tetap menyimpan data ganda ini?`
        );
        if (!confirmSave) {
          return;
        }
      }
    }

    setSavingProgress({ current: 0, total: 1, title: "Menyimpan Data Pengeluaran Iklan" });

    const data = {
      tanggal: editingIklan.tanggal,
      totalPembayaran: Number(editingIklan.totalPembayaran),
      noPesanan: editingIklan.noPesanan || "",
    };

    try {
      if (editingIklan.id) {
        await updateIklan({ id: editingIklan.id, ...data });
      } else {
        await addIklanRecord(data);
      }
      setIsIklanModalOpen(false);
      setEditingIklan({});
    } catch (err) {
      console.error("Gagal menyimpan data iklan", err);
      alert("Gagal menyimpan data pengeluaran iklan.");
    } finally {
      setSavingProgress(null);
    }
  };

  const [iklanToDelete, setIklanToDelete] = useState<Iklan | null>(null);
  const handleDeleteIklanLocal = async () => {
    if (iklanToDelete) {
      await deleteIklan(iklanToDelete);
      setIklanToDelete(null);
    }
  };

  const handleOpenWeeklyModal = (weekly: Partial<WeeklySale> = {}) => {
    setEditingWeekly(weekly);
    setIsWeeklyModalOpen(true);
  };

  const handleSaveWeekly = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingWeekly.tahun === undefined || editingWeekly.bulan === undefined || editingWeekly.minggu === undefined) return;

    setSavingProgress({ current: 0, total: 1, title: "Menyimpan Perubahan Penjualan" });

    const data: Omit<WeeklySale, "id" | "createdAt"> = {
      tahun: Number(editingWeekly.tahun),
      bulan: Number(editingWeekly.bulan),
      minggu: Number(editingWeekly.minggu),
      tanggalStart: Number(editingWeekly.tanggalStart) || 0,
      tanggalEnd: Number(editingWeekly.tanggalEnd) || 0,
      profit: Number(editingWeekly.profit) || 0,
      profitDS: Number(editingWeekly.profitDS) || 0,
      totalProfit: (Number(editingWeekly.profit) || 0) + (Number(editingWeekly.profitDS) || 0) - (Number(editingWeekly.iklan) || 0),
      iklan: Number(editingWeekly.iklan) || 0,
      roi: Number(editingWeekly.roi) || 0,
      hpp: Number(editingWeekly.hpp) || 0,
    };

    try {
      if (editingWeekly.id) {
        await updateWeeklySale({ id: editingWeekly.id, ...data } as WeeklySale);
      } else {
        await addWeeklySaleRecord(data);
      }
      setIsWeeklyModalOpen(false);
      setEditingWeekly({});
    } catch (err) {
      console.error("Gagal menyimpan data mingguan", err);
      alert("Gagal menyimpan perubahan.");
    } finally {
      setSavingProgress(null);
    }
  };

  const [draftIklan, setDraftIklan] = useState<DraftIklan[]>(() => []); // Initially empty now

  const [historyIklan, setHistoryIklan] = useState<DraftIklan[][]>([]);

  const pushToHistoryIklan = (currentData: DraftIklan[]) => {
    setHistoryIklan((prev) =>
      [JSON.parse(JSON.stringify(currentData)), ...prev].slice(0, 30)
    );
  };

  const handleUndoIklan = () => {
    if (historyIklan.length === 0) return;
    const [last, ...rest] = historyIklan;
    setDraftIklan(last);
    setHistoryIklan(rest);
  };

  const handlePasteIklan = (e: React.ClipboardEvent) => {
    const paste = e.clipboardData.getData("text");
    const result = Papa.parse<string[]>(paste, {
      header: false,
      skipEmptyLines: true,
      delimiter: paste.includes("\t") ? "\t" : ",",
    });

    if (!result.data || result.data.length === 0) return;

    const parseIndoNumber = (val: string) => {
      if (!val) return 0;
      const clean = val.toString().replace(/\./g, "").replace(/,/g, ".").trim();
      const num = Number(clean);
      return isNaN(num) ? 0 : num;
    };

    let newDrafts: DraftIklan[] = [];
    let rowsToProcess = result.data;

    // Check header
    if (rowsToProcess.length > 0) {
      const firstRowStr = rowsToProcess[0].join(" ").toLowerCase();
      if (
        firstRowStr.includes("tanggal") ||
        firstRowStr.includes("tgl") ||
        firstRowStr.includes("total pembayaran") ||
        firstRowStr.includes("no.pesanan") ||
        firstRowStr.includes("pesanan")
      ) {
        rowsToProcess = rowsToProcess.slice(1);
      }
    }

    rowsToProcess.forEach((cols, idx) => {
      if (cols.length >= 2) {
        newDrafts.push({
          id: Date.now() + "-iklan-paste-" + idx + "-" + Math.random().toString(36).substring(2, 7),
          tanggal: cols[0]?.trim() || "",
          totalPembayaran: parseIndoNumber(cols[1]) || 0,
          noPesanan: cols[2]?.trim() || "",
        });
      }
    });

    if (newDrafts.length > 0) {
      e.preventDefault();
      pushToHistoryIklan(draftIklan);
      setDraftIklan((prev) => {
        const res = [...prev];
        let pasteIdx = 0;

        for (let i = 0; i < res.length && pasteIdx < newDrafts.length; i++) {
          const isEmpty = !res[i].tanggal && !res[i].totalPembayaran && !res[i].noPesanan;
          if (isEmpty) {
            res[i] = { ...newDrafts[pasteIdx], id: res[i].id };
            pasteIdx++;
          }
        }

        if (pasteIdx < newDrafts.length) {
          return [...res, ...newDrafts.slice(pasteIdx)];
        }
        return res;
      });
    }
  };

  const handleUpdateDraftIklan = (id: string, field: keyof DraftIklan, value: any) => {
    pushToHistoryIklan(draftIklan);
    setDraftIklan((prev) =>
      prev.map((d) => (d.id === id ? { ...d, [field]: value } : d))
    );
  };

  const handleRemoveDraftRowIklan = (id: string) => {
    pushToHistoryIklan(draftIklan);
    setDraftIklan((prev) => prev.filter((d) => d.id !== id));
  };

  const handleSaveDraftIklan = async () => {
    const validDrafts = draftIklan.filter((d) => d.tanggal.trim() && d.totalPembayaran);
    if (validDrafts.length === 0) {
      alert("Tidak ada baris valid untuk disimpan. Pastikan tanggal dan total pembayaran terisi.");
      return;
    }

    // Check for duplicate No. Pesanan against existing database or within the batch
    const existingOrders = new Set(
      iklanList
        .map((item) => (item.noPesanan || "").trim().toLowerCase())
        .filter((np) => np && np !== "-")
    );
    const duplicatesFound: string[] = [];
    const batchSeen = new Set<string>();

    validDrafts.forEach((d) => {
      const np = (d.noPesanan || "").trim().toLowerCase();
      if (np && np !== "-") {
        if (existingOrders.has(np) || batchSeen.has(np)) {
          duplicatesFound.push(d.noPesanan);
        }
        batchSeen.add(np);
      }
    });

    if (duplicatesFound.length > 0) {
      const uniqueDupes = Array.from(new Set(duplicatesFound));
      const proceed = window.confirm(
        `⚠️ PERINGATAN DOUBLE INPUT:\n\nDitemukan ${duplicatesFound.length} baris dengan No. Pesanan yang sudah ada di database atau ganda dalam draft:\n${uniqueDupes.slice(0, 5).join(", ")}${uniqueDupes.length > 5 ? ` ...dan ${uniqueDupes.length - 5} lainnya` : ""}\n\nApakah Anda yakin ingin tetap menyimpan seluruh data ini?`
      );
      if (!proceed) {
        return;
      }
    }

    setSavingProgress({ current: 0, total: validDrafts.length, title: "Menyimpan Pengeluaran Iklan" });

    let successCount = 0;
    for (let i = 0; i < validDrafts.length; i++) {
      const draft = validDrafts[i];
      try {
        await addIklanRecord({
          tanggal: draft.tanggal,
          totalPembayaran: Number(draft.totalPembayaran) || 0,
          noPesanan: draft.noPesanan,
        });
        successCount++;
      } catch (e) {
        console.error("Failed to add iklan record", e);
      }
      setSavingProgress({ current: i + 1, total: validDrafts.length, title: "Menyimpan Pengeluaran Iklan" });
    }

    setSavingProgress(null);
    alert(`Berhasil menyimpan ${successCount} data iklan!`);
    setDraftIklan(() => {
      return Array.from({ length: 100 }, (_, i) => ({
        id: Date.now() + "-iklan-" + i,
        tanggal: "",
        totalPembayaran: "",
        noPesanan: "",
      }));
    });
    setHistoryIklan([]);
  };



  const getWeeklyCalculations = () => {
    const parsedSales = sales.map((s) => {
      const d = s.tanggalOrder ? parseToDate(s.tanggalOrder) : parseToDate(s.tanggal);
      const qtyVal = Number(s.qty) || 0;
      const hppVal = Number(s.hpp) || 0;
      const totalHargaVal = Number(s.totalHarga) || 0;
      const totalHppVal = (s.totalHpp !== undefined && s.totalHpp !== null) ? Number(s.totalHpp) : (hppVal * qtyVal);
      const labaVal = totalHargaVal - totalHppVal;
      return {
        ...s,
        totalHpp: totalHppVal,
        laba: labaVal,
        parsedDate: d,
        year: d ? d.getFullYear() : 0,
        month: d ? d.getMonth() + 1 : 0, // 1-12
        day: d ? d.getDate() : 0,
      };
    }).filter((s) => s.year === selectedReportYear);

    const parsedSalesDS = salesDS.map((s) => {
      const d = s.tanggalOrder ? parseToDate(s.tanggalOrder) : parseToDate(s.tanggal);
      const qtyVal = Number(s.qty) || 0;
      const hppVal = Number(s.hpp) || 0;
      const totalPenjualanVal = Number(s.totalPenjualan) || 0;
      const okVal = Number(s.ongkosKirim) || 0;
      const labaVal = totalPenjualanVal - Math.round(hppVal * qtyVal) - okVal;
      return {
        ...s,
        laba: labaVal,
        parsedDate: d,
        year: d ? d.getFullYear() : 0,
        month: d ? d.getMonth() + 1 : 0, // 1-12
        day: d ? d.getDate() : 0,
      };
    }).filter((s) => s.year === selectedReportYear);

    const parsedIklanList = iklanList.map((i) => {
      const d = parseToDate(i.tanggal);
      return {
        ...i,
        parsedDate: d,
        year: d ? d.getFullYear() : 0,
        month: d ? d.getMonth() + 1 : 0, // 1-12
        day: d ? d.getDate() : 0,
      };
    }).filter((i) => i.year === selectedReportYear);

    return { parsedSales, parsedSalesDS, parsedIklanList };
  };

  // File Inputs
  const productFileInput = useRef<HTMLInputElement>(null);
  const saleFileInput = useRef<HTMLInputElement>(null);
  const incomingFileInput = useRef<HTMLInputElement>(null);
  const salesDSFileInput = useRef<HTMLInputElement>(null);
  const iklanFileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const authStat = localStorage.getItem("isAdminLoggedIn");
    if (authStat === "true") {
      setIsAuthenticated(true);
    }
  }, []);

  // Keyboard shortcut for Undo (Ctrl+Z / Cmd+Z)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        if (activeTab === "form" && history.length > 0) {
          e.preventDefault();
          handleUndo();
        } else if (activeTab === "input_penjualan_ds" && historyDS.length > 0) {
          e.preventDefault();
          handleUndoDS();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [activeTab, history, historyDS]);

  useEffect(() => {
    if (isAuthenticated) {
      setLoadingSales(true);
      setLoadingSalesDS(true);
      setLoadingIncoming(true);
      setLoadingIklan(true);
      setLoadingWeekly(true);

      const unsubSales = subscribeToSales((data) => {
        setSales(data);
        setLoadingSales(false);
      });
      const unsubSalesDS = subscribeToSalesDS((data) => {
        setSalesDS(data);
        setLoadingSalesDS(false);
      });
      const unsubIncoming = subscribeToIncomingGoods((data) => {
        setIncomingGoods(data);
        setLoadingIncoming(false);
      });
      const unsubIklan = subscribeToIklan((data) => {
        setIklanList(data);
        setLoadingIklan(false);
      });
      const unsubWeekly = subscribeToWeeklySales((data) => {
        setWeeklySalesList(data);
        setLoadingWeekly(false);
      });
      return () => {
        unsubSales();
        unsubSalesDS();
        unsubIncoming();
        unsubIklan();
        unsubWeekly();
      };
    } else {
      setSales([]);
      setIncomingGoods([]);
      setSalesDS([]);
      setIklanList([]);
      setWeeklySalesList([]);
      setLoadingSales(false);
      setLoadingSalesDS(false);
      setLoadingIncoming(false);
      setLoadingIklan(false);
      setLoadingWeekly(false);
    }
  }, [isAuthenticated]);



  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    fetch('/api/admin/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ password: passwordInput })
    })
      .then(res => res.json())
      .then(data => {
        if (data && data.success) {
          setIsAuthenticated(true);
          localStorage.setItem("isAdminLoggedIn", "true");
          setLoginError("");
        } else {
          setLoginError(data.error || "Password salah!");
        }
      })
      .catch(err => {
        console.error('Failed to login via API', err);
        setLoginError("Koneksi gagal / Server sedang sibuk.");
      });
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    localStorage.removeItem("isAdminLoggedIn");
  };

  const handleCancelEdit = () => {
    setEditProductId(null);
    setNamaBarang("");
    setKodeBarang("");
    setSupplier("");
    setHargaBeli("");
    setHargaJual("");
    setStokAwal("");
    setStokBarang("");
    setColor("");
    setBc("");
    setKadarAir("");
    setImageUrl("");
    setDurasi("");
    setGDia("");
    setDiameter("");
    setRating("");
    setReviewsCount("");
    setAllowDualPower(true);
    setGroupName("");
    setIsProductModalOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!namaBarang || !kodeBarang || !hargaBeli || !supplier || !stokAwal)
      return;
    // Note: stokBarang (Masuk) is optional, defaults to 0 if not provided

    setSavingProgress({ current: 0, total: 1, title: editProductId ? "Mengupdate Data Barang" : "Menyimpan Data Barang" });

    const existingProduct = editProductId
      ? products.find((p) => p.id === editProductId)
      : products.find(
          (p) =>
            p.kodeBarang.toLowerCase() === kodeBarang.toLowerCase() ||
            p.namaBarang.toLowerCase() === namaBarang.toLowerCase(),
        );

    try {
      const payload = {
        id: editProductId || existingProduct?.id,
        kodeBarang,
        namaBarang,
        supplier,
        hargaBeli: Number(hargaBeli),
        hargaJual: existingProduct?.hargaJual || 0,
        stokAwal: Number(stokAwal),
        color,
        bc,
        kadarAir,
        imageUrl: imageUrl || undefined,
        durasi: durasi || undefined,
        gDia: gDia || undefined,
        diameter: diameter || undefined,
        rating: rating ? Number(rating) : undefined,
        reviewsCount: reviewsCount ? Number(reviewsCount) : undefined,
        allowDualPower: allowDualPower,
        groupName: groupName || undefined,
      };

      const resultId = await upsertProduct(payload);

      // Propagate series-level metadata to all other products sharing the same series name
      const otherVariants = products.filter(
        (p) => p.namaBarang.toLowerCase() === namaBarang.toLowerCase() && p.id !== (editProductId || existingProduct?.id || resultId)
      );
      if (otherVariants.length > 0) {
        for (const variant of otherVariants) {
          if (variant.id) {
            await upsertProduct({
              ...variant,
              imageUrl: imageUrl || undefined,
              durasi: durasi || undefined,
              gDia: gDia || undefined,
              diameter: diameter || undefined,
              rating: rating ? Number(rating) : undefined,
              reviewsCount: reviewsCount ? Number(reviewsCount) : undefined,
              allowDualPower: allowDualPower,
              groupName: groupName || undefined,
            });
          }
        }
      }

      // Reset form
      handleCancelEdit();
    } catch (e) {
      console.error("Failed to save product", e);
    } finally {
      setSavingProgress(null);
    }
  };

  const handleExportProducts = () => {
    if (products.length === 0) {
      alert("Tidak ada data produk untuk diexport.");
      return;
    }
    const csv = Papa.unparse({
      fields: [
        "Nama Barang",
        "Kode Barang",
        "Supplier",
        "Harga Beli",
        "Stok Awal",
        "Stok Masuk",
        "Terjual",
        "Stok Saat ini",
        "Color",
        "BC",
        "Kadar Air",
      ],
      data: products.map((p) => {
        const productSales = sales.filter((s) => s.productId === p.id);
        const totalTerjual = productSales.reduce((sum, s) => sum + s.qty, 0);
        const productIncoming = incomingGoods.filter(
          (ig) => ig.productId === p.id,
        );
        const totalMasuk = productIncoming.reduce((sum, ig) => sum + ig.qty, 0);
        const stokSaatIni = p.stokAwal + totalMasuk - totalTerjual;

        return [
          p.namaBarang,
          p.kodeBarang,
          p.supplier || "",
          p.hargaBeli,
          p.stokAwal,
          totalMasuk,
          totalTerjual,
          stokSaatIni,
          p.color || "",
          p.bc || "",
          p.kadarAir || "",
        ];
      }),
    });
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.setAttribute("download", "Data_Stok_Barang.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getActiveConfig = (supplierName: string): SupplierExportConfig => {
    const existing = supplierExportConfigs.find(
      c => c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase()
    );
    if (existing) return existing;
    return {
      supplier: supplierName,
      formatTemplate: "qty-unit-tab-code",
      rules: [
        {
          id: `${supplierName}-default`,
          namePattern: "Default",
          isDefault: true,
          unit: "pasang",
          minusStockQtyType: "fixed",
          minusStockFixedQty: 1,
          minusStockFormulaTarget: 4,
          stockZeroQty: 1,
          stockOneQty: 0,
          stockTwoQty: 0,
        }
      ]
    };
  };

  const updateTemplate = (supplierName: string, template: any) => {
    setSupplierExportConfigs(prev => {
      const existing = prev.find(c => c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase());
      if (existing) {
        return prev.map(c => c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase() ? { ...c, formatTemplate: template } : c);
      } else {
        return [...prev, {
          supplier: supplierName,
          formatTemplate: template,
          rules: [
            {
              id: `${supplierName}-default`,
              namePattern: "Default",
              isDefault: true,
              unit: "pasang",
              minusStockQtyType: "fixed",
              minusStockFixedQty: 1,
              minusStockFormulaTarget: 4,
              stockZeroQty: 1,
              stockOneQty: 0,
              stockTwoQty: 0,
            }
          ]
        }];
      }
    });
  };

  const updateRuleField = (supplierName: string, ruleId: string, field: keyof ExportRule, value: any) => {
    setSupplierExportConfigs(prev => {
      const existing = prev.find(c => c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase());
      if (existing) {
        return prev.map(c => {
          if (c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase()) {
            return {
              ...c,
              rules: c.rules.map(r => r.id === ruleId ? { ...r, [field]: value } : r)
            };
          }
          return c;
        });
      } else {
        const defaultConfig = getActiveConfig(supplierName);
        const updatedRules = defaultConfig.rules.map(r => r.id === ruleId ? { ...r, [field]: value } : r);
        return [...prev, { ...defaultConfig, rules: updatedRules }];
      }
    });
  };

  const addCustomRule = (supplierName: string) => {
    const newRule: ExportRule = {
      id: `rule-${Math.random().toString(36).substring(2, 9)}`,
      namePattern: "CustomPattern",
      isDefault: false,
      unit: "pasang",
      minusStockQtyType: "fixed",
      minusStockFixedQty: 1,
      minusStockFormulaTarget: 4,
      stockZeroQty: 1,
      stockOneQty: 0,
      stockTwoQty: 0,
    };
    
    setSupplierExportConfigs(prev => {
      const existing = prev.find(c => c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase());
      if (existing) {
        return prev.map(c => {
          if (c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase()) {
            return {
              ...c,
              rules: [newRule, ...c.rules]
            };
          }
          return c;
        });
      } else {
        const defaultConfig = getActiveConfig(supplierName);
        return [...prev, {
          ...defaultConfig,
          rules: [newRule, ...defaultConfig.rules]
        }];
      }
    });
  };

  const deleteRule = (supplierName: string, ruleId: string) => {
    setSupplierExportConfigs(prev => {
      return prev.map(c => {
        if (c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase()) {
          return {
            ...c,
            rules: c.rules.filter(r => r.id !== ruleId)
          };
        }
        return c;
      });
    });
  };

  const resetSupplierConfig = (supplierName: string) => {
    const defaultConf = DEFAULT_SUPPLIER_EXPORT_CONFIGS.find(
      c => c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase()
    );
    const fallbackConf = defaultConf || {
      supplier: supplierName,
      formatTemplate: "qty-unit-tab-code" as const,
      rules: [
        {
          id: `${supplierName}-default`,
          namePattern: "Default",
          isDefault: true,
          unit: "pasang",
          minusStockQtyType: "fixed" as const,
          minusStockFixedQty: 1,
          minusStockFormulaTarget: 4,
          stockZeroQty: 1,
          stockOneQty: 0,
          stockTwoQty: 0,
        }
      ]
    };
    setSupplierExportConfigs(prev => {
      const filtered = prev.filter(c => c.supplier.trim().toLowerCase() !== supplierName.trim().toLowerCase());
      return [...filtered, JSON.parse(JSON.stringify(fallbackConf))];
    });
  };

  const getActiveConfigForEdit = (supplierName: string): SupplierExportConfig => {
    if (exportMode === "preset") {
      const activePreset = exportPresets.find(p => p.id === selectedPresetId);
      if (activePreset) {
        const found = activePreset.supplierConfigs.find(
          c => c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase()
        );
        if (found) return found;
      }
    }
    return getActiveConfig(supplierName);
  };

  const updateTemplatePresetOrGlobal = (supplierName: string, template: any) => {
    if (exportMode === "preset") {
      setExportPresets(prev => prev.map(preset => {
        if (preset.id === selectedPresetId) {
          const exists = preset.supplierConfigs.some(c => c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase());
          let updatedConfigs = [];
          if (exists) {
            updatedConfigs = preset.supplierConfigs.map(c => 
              c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase() 
                ? { ...c, formatTemplate: template } 
                : c
            );
          } else {
            const globalConf = getActiveConfig(supplierName);
            updatedConfigs = [...preset.supplierConfigs, { ...globalConf, formatTemplate: template }];
          }
          return { ...preset, supplierConfigs: updatedConfigs };
        }
        return preset;
      }));
    } else {
      updateTemplate(supplierName, template);
    }
  };

  const updateRuleFieldPresetOrGlobal = (supplierName: string, ruleId: string, field: keyof ExportRule, value: any) => {
    if (exportMode === "preset") {
      setExportPresets(prev => prev.map(preset => {
        if (preset.id === selectedPresetId) {
          const exists = preset.supplierConfigs.some(c => c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase());
          let updatedConfigs = [];
          if (exists) {
            updatedConfigs = preset.supplierConfigs.map(c => {
              if (c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase()) {
                return {
                  ...c,
                  rules: c.rules.map(r => r.id === ruleId ? { ...r, [field]: value } : r)
                };
              }
              return c;
            });
          } else {
            const globalConf = getActiveConfig(supplierName);
            const updatedRules = globalConf.rules.map(r => r.id === ruleId ? { ...r, [field]: value } : r);
            updatedConfigs = [...preset.supplierConfigs, { ...globalConf, rules: updatedRules }];
          }
          return { ...preset, supplierConfigs: updatedConfigs };
        }
        return preset;
      }));
    } else {
      updateRuleField(supplierName, ruleId, field, value);
    }
  };

  const addCustomRulePresetOrGlobal = (supplierName: string) => {
    const newRule: ExportRule = {
      id: `rule-${Math.random().toString(36).substring(2, 9)}`,
      namePattern: "CustomPattern",
      isDefault: false,
      unit: "pasang",
      minusStockQtyType: "fixed",
      minusStockFixedQty: 1,
      minusStockFormulaTarget: 4,
      stockZeroQty: 1,
      stockOneQty: 0,
      stockTwoQty: 0,
    };

    if (exportMode === "preset") {
      setExportPresets(prev => prev.map(preset => {
        if (preset.id === selectedPresetId) {
          const exists = preset.supplierConfigs.some(c => c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase());
          let updatedConfigs = [];
          if (exists) {
            updatedConfigs = preset.supplierConfigs.map(c => {
              if (c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase()) {
                return { ...c, rules: [newRule, ...c.rules] };
              }
              return c;
            });
          } else {
            const globalConf = getActiveConfig(supplierName);
            updatedConfigs = [...preset.supplierConfigs, { ...globalConf, rules: [newRule, ...globalConf.rules] }];
          }
          return { ...preset, supplierConfigs: updatedConfigs };
        }
        return preset;
      }));
    } else {
      addCustomRule(supplierName);
    }
  };

  const deleteRulePresetOrGlobal = (supplierName: string, ruleId: string) => {
    if (exportMode === "preset") {
      setExportPresets(prev => prev.map(preset => {
        if (preset.id === selectedPresetId) {
          const updatedConfigs = preset.supplierConfigs.map(c => {
            if (c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase()) {
              return { ...c, rules: c.rules.filter(r => r.id !== ruleId) };
            }
            return c;
          });
          return { ...preset, supplierConfigs: updatedConfigs };
        }
        return preset;
      }));
    } else {
      deleteRule(supplierName, ruleId);
    }
  };

  const resetSupplierConfigPresetOrGlobal = (supplierName: string) => {
    const defaultConf = DEFAULT_SUPPLIER_EXPORT_CONFIGS.find(
      c => c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase()
    );
    const fallbackConf = defaultConf || {
      supplier: supplierName,
      formatTemplate: "qty-unit-tab-code" as const,
      rules: [
        {
          id: `${supplierName}-default`,
          namePattern: "Default",
          isDefault: true,
          unit: "pasang",
          minusStockQtyType: "fixed" as const,
          minusStockFixedQty: 1,
          minusStockFormulaTarget: 4,
          stockZeroQty: 1,
          stockOneQty: 0,
          stockTwoQty: 0,
        }
      ]
    };

    if (exportMode === "preset") {
      setExportPresets(prev => prev.map(preset => {
        if (preset.id === selectedPresetId) {
          const filtered = preset.supplierConfigs.filter(c => c.supplier.trim().toLowerCase() !== supplierName.trim().toLowerCase());
          return {
            ...preset,
            supplierConfigs: [...filtered, JSON.parse(JSON.stringify(fallbackConf))]
          };
        }
        return preset;
      }));
    } else {
      resetSupplierConfig(supplierName);
    }
  };

  const getExportPreviewText = (supplierName: string) => {
    const { incoming, sales: salesMap } = productStats;
    
    let activeSuppliers: string[] = [];
    if (exportMode === "preset") {
      const activePreset = exportPresets.find(p => p.id === selectedPresetId);
      if (activePreset) {
        activeSuppliers = activePreset.selectedSuppliers;
      }
    } else {
      activeSuppliers = [supplierName];
    }
    
    if (activeSuppliers.length === 0) {
      return "";
    }

    const matchedProducts = products.filter(p => {
      if (!p.supplier) return false;
      const psup = p.supplier.trim().toLowerCase();
      return activeSuppliers.some(s => s.trim().toLowerCase() === psup);
    });
    
    // Sort products alphabetically A-Z by code, and then by name
    const sortedProducts = [...matchedProducts].sort((a, b) => {
      const codeA = (a.kodeBarang || "").trim().toUpperCase();
      const codeB = (b.kodeBarang || "").trim().toUpperCase();
      if (codeA !== codeB) {
        return codeA.localeCompare(codeB);
      }
      const nameA = (a.namaBarang || "").trim().toUpperCase();
      const nameB = (b.namaBarang || "").trim().toUpperCase();
      return nameA.localeCompare(nameB);
    });

    const lines = sortedProducts.map(p => {
      const pSupplier = (p.supplier || "").trim();
      
      let config: SupplierExportConfig;
      if (exportMode === "preset") {
        const activePreset = exportPresets.find(pr => pr.id === selectedPresetId);
        const presetSupConf = activePreset?.supplierConfigs.find(
          c => c.supplier.trim().toLowerCase() === pSupplier.toLowerCase()
        );
        config = presetSupConf || getActiveConfig(pSupplier);
      } else {
        config = getActiveConfig(pSupplier);
      }

      const tt = p.id ? (salesMap.get(p.id) || 0) : 0;
      const tm = p.id ? (incoming.get(p.id) || 0) : 0;
      const stokSaatIni = p.stokAwal + tm - tt;
      
      // Match rule
      let matchedRule = config.rules.find(r => {
        if (r.isDefault) return false;
        const pattern = r.namePattern.toLowerCase().trim();
        const pName = (p.namaBarang || "").toLowerCase();
        const pCode = (p.kodeBarang || "").toLowerCase();
        
        if (pattern === "normal") {
          const hasZeroPower = (str: string) => /(?:^|[^1-9])0[.,]00/.test(str);
          return pName.includes("normal") || 
                 hasZeroPower(pName) || 
                 hasZeroPower(pCode) || 
                 pName.includes("plano") || 
                 pName.includes("pln") || 
                 pCode.includes("plano") || 
                 pCode.includes("pln");
        }
        return pName.includes(pattern) || pCode.includes(pattern);
      });
      
      if (!matchedRule) {
        matchedRule = config.rules.find(r => r.isDefault);
      }
      
      let qty = 0;
      if (matchedRule) {
        if (stokSaatIni < 0) {
          if (matchedRule.minusStockQtyType === "formula") {
            qty = Math.max(0, matchedRule.minusStockFormulaTarget - stokSaatIni);
          } else {
            qty = matchedRule.minusStockFixedQty;
          }
        } else if (stokSaatIni === 0) {
          qty = matchedRule.stockZeroQty;
        } else if (stokSaatIni === 1) {
          qty = matchedRule.stockOneQty;
        } else if (stokSaatIni === 2) {
          qty = matchedRule.stockTwoQty;
        } else {
          qty = 0;
        }
      }
      
      if (qty <= 0) return null;
      
      const unitStr = matchedRule?.unit ? ` ${matchedRule.unit}` : "";
      
      const kb = p.kodeBarang || "";
      const isTab = separatorType === "tab";

      switch (config.formatTemplate) {
        case "qty-unit-tab-code": {
          const left = `${qty}${unitStr}`;
          if (isTab) {
            return `${left}\t${kb}`;
          } else {
            return `${left.padEnd(16)}${kb}`;
          }
        }
        case "qty-tab-code": {
          const left = `${qty}`;
          if (isTab) {
            return `${left}\t${kb}`;
          } else {
            return `${left.padEnd(8)}${kb}`;
          }
        }
        case "code-tab-qty": {
          if (isTab) {
            return `${kb}\t${qty}`;
          } else {
            return `${kb.padEnd(40)}${qty}`;
          }
        }
        case "code-tab-qty-unit": {
          if (isTab) {
            return `${kb}\t${qty}${unitStr}`;
          } else {
            return `${kb.padEnd(40)}${qty}${unitStr}`;
          }
        }
        case "code-x-qty": {
          if (isTab) {
            return `${kb}\tx${qty}`;
          } else {
            return `${kb.padEnd(40)}x${qty}`;
          }
        }
        default: {
          const left = `${qty}${unitStr}`;
          if (isTab) {
            return `${left}\t${kb}`;
          } else {
            return `${left.padEnd(16)}${kb}`;
          }
        }
      }
    }).filter(Boolean);
    
    return lines.join("\n");
  };

  const handleImportProducts = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        const data = results.data as any[];
        const totalItems = data.filter((item: any) => {
          const itemKode = item.kodeBarang || item["Kode Barang"] || "";
          const itemNama =
            item.namaBarang ||
            item["Nama Barang"] ||
            item["Product Name"] ||
            "";
          return itemKode && itemNama;
        }).length;

        if (totalItems === 0) {
          alert("Tidak ada data yang valid untuk diimport.");
          return;
        }

        setImportProgress({ current: 0, total: totalItems });

        const parseNum = (val: any) => {
          if (!val && val !== 0) return 0;
          if (typeof val === "number") return val;
          let str = String(val).trim();
          // Remove dots or commas followed by exactly 3 digits (e.g., thousand separators in Indonesia: 17.000 or 1.500.000)
          str = str.replace(/[.,](\d{3})\b/g, "$1");
          const clean = str.replace(/[^0-9.-]+/g, "");
          return Number(clean) || 0;
        };

        const getVal = (item: any, ...keys: string[]) => {
          for (const key of keys) {
            if (
              item[key] !== undefined &&
              item[key] !== null &&
              String(item[key]).trim() !== ""
            )
              return item[key];
            // Try case-insensitive and trimmed key
            const foundKey = Object.keys(item).find(
              (k) => k.trim().toLowerCase() === key.toLowerCase(),
            );
            if (
              foundKey &&
              item[foundKey] !== undefined &&
              item[foundKey] !== null &&
              String(item[foundKey]).trim() !== ""
            )
              return item[foundKey];
          }
          return undefined;
        };

        let count = 0;
        for (const item of data) {
          const itemKode =
            getVal(item, "kodeBarang", "Kode Barang", "ID Barang") || "";
          const itemNama =
            getVal(item, "namaBarang", "Nama Barang", "Product Name", "Nama") ||
            "";

          if (!itemKode || !itemNama) continue;

          const existingProduct = products.find(
            (p) =>
              p.kodeBarang.toLowerCase() === String(itemKode).toLowerCase() ||
              p.namaBarang.toLowerCase() === String(itemNama).toLowerCase(),
          );

          try {
            await upsertProduct({
              id: existingProduct?.id,
              kodeBarang: String(itemKode),
              namaBarang: String(itemNama),
              supplier: String(getVal(item, "supplier", "Supplier") || ""),
              hargaBeli: parseNum(
                getVal(item, "hargaBeli", "Harga Beli", "HPP"),
              ),
              hargaJual:
                parseNum(getVal(item, "hargaJual", "Harga Jual", "Price")) ||
                parseNum(getVal(item, "hargaBeli", "Harga Beli", "HPP")),
              stokAwal: parseNum(
                getVal(item, "Stok Awal", "stokAwal", "Stock"),
              ),
              color: String(getVal(item, "color", "Color", "Warna") || ""),
              bc: String(getVal(item, "bc", "BC") || ""),
              kadarAir: String(
                getVal(item, "kadarAir", "Kadar Air", "Kadar") || "",
              ),
              groupName: String(getVal(item, "groupName", "Group Name", "group_name") || ""),
            });
            count++;
            setImportProgress({ current: count, total: totalItems });
          } catch (e) {
            console.error("error row", e);
          }
        }

        setTimeout(() => {
          setImportProgress(null);
          alert(`Berhasil import ${count} produk!`);
          const el1 = document.getElementById(
            "csv-upload-products",
          ) as HTMLInputElement;
          const el2 = document.getElementById(
            "csv-upload-settings",
          ) as HTMLInputElement;
          if (el1) el1.value = "";
          if (el2) el2.value = "";
        }, 500);
      },
    });
  };

  const parseIndonesianDate = (dateStr: string): Date => {
    if (!dateStr) return new Date();
    
    let cleanStr = dateStr.trim().replace(/\s+/g, ' ');
    
    // Attempt standard parse first
    const parsed = Date.parse(cleanStr);
    if (!isNaN(parsed)) {
      return new Date(parsed);
    }
    
    const indonesianMonths: { [key: string]: number } = {
      januari: 0, jan: 0,
      februari: 1, feb: 1,
      maret: 2, mar: 2,
      april: 3, apr: 3,
      mei: 4, may: 4,
      juni: 5, jun: 5,
      juli: 6, jul: 6,
      agustus: 7, agt: 7, agst: 7, agu: 7,
      oktober: 9, okt: 9,
      september: 8, sep: 8,
      november: 10, nov: 10,
      desember: 11, des: 11
    };

    // e.g. "13 Jun 2026" or "13 Juni 2026"
    const matches = cleanStr.toLowerCase().match(/^(\d{1,2})\s+([a-z]+)\s+(\d{4})/i);
    if (matches) {
      const day = parseInt(matches[1], 10);
      const monthName = matches[2];
      const year = parseInt(matches[3], 10);
      
      if (indonesianMonths[monthName] !== undefined) {
        return new Date(year, indonesianMonths[monthName], day);
      }
    }

    // e.g. "DD/MM/YYYY" or "DD-MM-YYYY"
    const parts = cleanStr.split(/[-/.]/);
    if (parts.length === 3) {
      const d = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10);
      const y = parseInt(parts[2], 10);
      if (!isNaN(d) && !isNaN(m) && !isNaN(y)) {
        if (y > 999) {
          return new Date(y, m - 1, d);
        } else if (d > 999) { // YYYY-MM-DD
          return new Date(d, m - 1, y);
        }
      }
    }

    return new Date();
  };

  const handleImportSales = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        const data = results.data as any[];
        const totalItems = data.length;
        if (totalItems === 0) {
          alert("Tidak ada data yang valid untuk diimport.");
          return;
        }

        setImportProgress({ current: 0, total: totalItems });
        let count = 0;

        const parseNum = (val: any) => {
          if (!val && val !== 0) return 0;
          if (typeof val === "number") return val;
          let str = String(val).trim();
          str = str.replace(/[.,](\d{3})\b/g, "$1");
          const clean = str.replace(/[^0-9.-]+/g, "");
          return Number(clean) || 0;
        };

        const getVal = (item: any, ...keys: string[]) => {
          for (const key of keys) {
            if (
              item[key] !== undefined &&
              item[key] !== null &&
              String(item[key]).trim() !== ""
            )
              return item[key];
            const foundKey = Object.keys(item).find(
              (k) => k.trim().toLowerCase() === key.toLowerCase(),
            );
            if (
              foundKey &&
              item[foundKey] !== undefined &&
              item[foundKey] !== null &&
              String(item[foundKey]).trim() !== ""
            )
              return item[foundKey];
          }
          return undefined;
        };

        for (const [index, item] of data.entries()) {
          const kodeBarang = String(
            getVal(item, "Kode Barang", "ID Barang") || "UNKNOWN",
          ).trim();
          const namaBarang = String(
            getVal(item, "Jenis Barang", "Nama Barang") || "Imported Sale",
          ).trim();
          const qty = parseNum(getVal(item, "Qty", "Jumlah"));
          const totalHarga = parseNum(
            getVal(item, "Total Penjualan", "Total Harga"),
          );
          const tanggalRaw = String(getVal(item, "Tgl. Order", "Tgl Order", "Tanggal Order", "Tanggal") || "");

          try {
            const baseDate = parseIndonesianDate(tanggalRaw);
            const offsetDate = new Date(baseDate.getTime() + index * 1000);
            await addSaleRecord(kodeBarang, namaBarang, qty, totalHarga, {
              tanggalOrder: String(
                getVal(item, "Tgl. Order", "Tanggal Order") || "",
              ),
              channel: String(getVal(item, "Channel") || ""),
              noPesanan: String(
                getVal(item, "No. Pesanan / Alamat", "No Pesanan") || "",
              ),
              noResi: String(getVal(item, "No Resi") || ""),
              namaEkspedisi: String(getVal(item, "Nama Ekspedisi") || ""),
              hpp: parseNum(getVal(item, "HPP")),
              totalHpp: parseNum(getVal(item, "Total HPP")),
              laba: parseNum(getVal(item, "Laba")),
              tanggal: offsetDate.toISOString(),
            });
            count++;
          } catch (err) {
            console.error("Sale import err", err);
          }
          setImportProgress((p) => ({ ...p, current: index + 1 }));
        }
        setImportProgress(null);
        alert(`Berhasil import ${count} riwayat penjualan!`);
        if (saleFileInput.current) saleFileInput.current.value = "";
      },
    });
  };

  const handleImportIklan = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        const data = results.data as any[];
        const totalItems = data.length;
        if (totalItems === 0) {
          alert("Tidak ada data yang valid untuk diimport.");
          return;
        }

        setImportProgress({ current: 0, total: totalItems });
        let count = 0;

        const parsePrice = (val: any) => {
          if (!val && val !== 0) return 0;
          if (typeof val === "number") return val;
          let str = String(val).trim();
          str = str.replace(/[Rp\s.]/g, "");
          str = str.replace(",", ".");
          return Number(str) || 0;
        };

        for (const [index, item] of data.entries()) {
          const tanggal = String(item["Tanggal"] || item["tanggal"] || "").trim();
          const totalPembayaran = parsePrice(item["Total Pembayaran"] || item["TotalPembayaran"] || item["total_pembayaran"] || item["totalPembayaran"]);
          const noPesanan = String(item["No.Pesanan"] || item["NoPesanan"] || item["no_pesanan"] || item["noPesanan"] || "").trim();

          if (tanggal && totalPembayaran) {
            try {
              await addIklanRecord({
                tanggal,
                totalPembayaran,
                noPesanan
              });
              count++;
            } catch (err) {
              console.error("Iklan import err", err);
            }
          }
          setImportProgress({ current: index + 1, total: totalItems });
        }

        alert(`Berhasil mengimport ${count} data pengeluaran iklan!`);
        setImportProgress({ current: 0, total: 0 });
        if (iklanFileInput.current) iklanFileInput.current.value = "";
      }
    });
  };

  const handleImportSalesDS = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        const data = results.data as any[];
        const totalItems = data.length;
        if (totalItems === 0) {
          alert("Tidak ada data yang valid untuk diimport.");
          return;
        }

        setImportProgress({ current: 0, total: totalItems });
        let count = 0;

        const parseNum = (val: any) => {
          if (!val && val !== 0) return 0;
          if (typeof val === "number") return val;
          let str = String(val).trim();
          str = str.replace(/[.,](\d{3})\b/g, "$1");
          const clean = str.replace(/[^0-9.-]+/g, "");
          return Number(clean) || 0;
        };

        const getVal = (item: any, ...keys: string[]) => {
          for (const key of keys) {
            if (
              item[key] !== undefined &&
              item[key] !== null &&
              String(item[key]).trim() !== ""
            )
              return item[key];
            const foundKey = Object.keys(item).find(
              (k) => k.trim().toLowerCase() === key.toLowerCase(),
            );
            if (
              foundKey &&
              item[foundKey] !== undefined &&
              item[foundKey] !== null &&
              String(item[foundKey]).trim() !== ""
            )
              return item[foundKey];
          }
          return undefined;
        };

        for (const [index, item] of data.entries()) {
          const rawSupplier = String(getVal(item, "Kode Supplier", "ID Supplier", "kodeSupplier") || "").trim();
          const tanggalOrder = String(getVal(item, "Tgl. Order", "Tgl Order", "Tanggal Order", "Tanggal", "tanggalOrder") || "").trim();
          const channel = String(getVal(item, "Channel", "Kurir", "channel") || "").trim();
          const noPesanan = String(getVal(item, "No. Pesanan", "No Pesanan", "No. Pesanan / Alamat", "noPesanan") || "").trim();
          const noResi = String(getVal(item, "No Resi", "Resi", "No. Resi", "noResi") || "").trim();
          const namaPelanggan = String(getVal(item, "Nama Pelanggan", "Pelanggan", "Buyer", "namaPelanggan") || "").trim();
          const alamatPelanggan = String(getVal(item, "Alamat Pelanggan", "Alamat", "Address", "alamatPelanggan") || "").trim();
          const namaProduk = String(getVal(item, "Nama Produk", "Produk", "Barang", "namaProduk") || "Imported DS Sale").trim();
          
          const qty = parseNum(getVal(item, "Qty", "Jumlah", "qty")) || 1;
          const hpp = parseNum(getVal(item, "HPP", "Harga Modal", "hpp")) || 0;
          const totalPenjualan = parseNum(getVal(item, "Total Penjualan", "Omset", "Total Harga", "totalPenjualan")) || 0;
          const ongkosKirim = parseNum(getVal(item, "Ongkos Kirim", "Ongkir", "ongkosKirim")) || 0;
          
          let laba = parseNum(getVal(item, "Laba", "Profit", "laba"));
          if (!laba && laba !== 0) {
            laba = totalPenjualan - (hpp * qty) - ongkosKirim;
          }

          // Auto-detect supplier code if not provided
          let kodeSupplier = rawSupplier;
          if (!kodeSupplier) {
            kodeSupplier = findSupplierForProduct(namaProduk);
          }
          if (!kodeSupplier) {
            kodeSupplier = "S-LINA"; // Reasonable fallback default
          }

          try {
            const baseDate = parseIndonesianDate(tanggalOrder);
            const offsetDate = new Date(baseDate.getTime() + index * 1000);
            
            await addSaleDSRecord({
              kodeSupplier,
              tanggalOrder: normalizeOrderDate(tanggalOrder || offsetDate),
              channel,
              noPesanan,
              noResi,
              namaPelanggan,
              alamatPelanggan,
              namaProduk,
              qty,
              hpp,
              totalPenjualan,
              ongkosKirim,
              laba,
            });
            count++;
          } catch (err) {
            console.error("SaleDS import err", err);
          }
          setImportProgress((p) => ({ ...p, current: index + 1 }));
        }
        setImportProgress(null);
        alert(`Berhasil import ${count} riwayat penjualan DS!`);
        if (salesDSFileInput.current) salesDSFileInput.current.value = "";
      },
    });
  };

  const handleImportIncomingGoods = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        const data = results.data as any[];
        const totalItems = data.length;
        if (totalItems === 0) {
          alert("Tidak ada data yang valid untuk diimport.");
          return;
        }

        setImportProgress({ current: 0, total: totalItems });
        let count = 0;

        const parseNum = (val: any) => {
          if (!val && val !== 0) return 0;
          if (typeof val === "number") return val;
          let str = String(val).trim();
          str = str.replace(/[.,](\d{3})\b/g, "$1");
          const clean = str.replace(/[^0-9.-]+/g, "");
          return Number(clean) || 0;
        };

        const getVal = (item: any, ...keys: string[]) => {
          for (const key of keys) {
            if (
              item[key] !== undefined &&
              item[key] !== null &&
              String(item[key]).trim() !== ""
            )
              return item[key];
            const foundKey = Object.keys(item).find(
              (k) => k.trim().toLowerCase() === key.toLowerCase(),
            );
            if (
              foundKey &&
              item[foundKey] !== undefined &&
              item[foundKey] !== null &&
              String(item[foundKey]).trim() !== ""
            )
              return item[foundKey];
          }
          return undefined;
        };
        const productMap = new Map();
        for (const p of products) {
            if (p.namaBarang) productMap.set(p.namaBarang.toLowerCase(), p);
            if (p.kodeBarang) productMap.set(p.kodeBarang.toLowerCase(), p);
        }

        const preparedItems: any[] = [];
        for (const [index, item] of data.entries()) {
          const namaOrKode = String(
            getVal(item, "Jenis Barang", "Nama Barang", "namaBarang", "Kode Barang", "ID Barang") || "",
          ).trim();
          const qty = parseNum(getVal(item, "Qty", "Jumlah", "qty"));
          const tanggal = String(getVal(item, "Tgl. Order", "Tgl Order", "Tanggal") || "");

          if (!namaOrKode || !qty) {
            setImportProgress((p) => ({ ...p, current: index + 1 }));
            continue;
          }

          const product = productMap.get(namaOrKode.toLowerCase());

          if (product) {
            const parsedDate = parseIndonesianDate(tanggal);
            const offsetDate = new Date(parsedDate.getTime() + index * 1000);
            preparedItems.push({
                id: Math.random().toString(36).substring(2, 15),
                productId: product.id!,
                kodeBarang: product.kodeBarang,
                namaBarang: product.namaBarang,
                qty,
                supplier: product.supplier || null,
                tanggal: offsetDate.toISOString(),
            });
            count++;
          }
          if (index % 500 === 0) {
            setImportProgress((p) => ({ ...p, current: index + 1 }));
          }
        }

        // Send in batches of 50
        const batchSize = 50;
        const promises = [];
        for (let i = 0; i < preparedItems.length; i += batchSize) {
            const batch = preparedItems.slice(i, i + batchSize);
            promises.push(fetch('/api/incoming-goods/batch', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(batch),
            }));
        }
        await Promise.all(promises);
        
        setImportProgress(null);
        alert(`Berhasil import ${count} data barang masuk!`);
        if (incomingFileInput.current) incomingFileInput.current.value = "";
      },
    });
  };

  const totalSales = sales.reduce((acc, sale) => acc + sale.totalHarga, 0);

  if (!isAuthenticated) {
    return (
      <div className="min-h-[100dvh] w-full flex items-center justify-center bg-[#F3F4F6] p-4">
        <div className="bg-white p-6 sm:p-8 rounded-2xl shadow-sm text-center max-w-sm w-full">
          <div className="w-16 h-16 bg-indigo-600 rounded-2xl flex items-center justify-center text-white font-bold text-2xl mx-auto mb-6">
            <Lock className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-indigo-900 mb-2">
            Login Admin
          </h1>
          <p className="text-slate-500 mb-8">
            Masukkan password untuk akses sistem
          </p>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <input
                type="password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder={
                  hasCustomPassword
                    ? "Masukkan Password"
                    : "Password (admin)"
                }
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-center"
              />
              {loginError && (
                <p className="text-red-500 text-sm mt-2">{loginError}</p>
              )}
            </div>
            <button
              type="submit"
              className="w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg transition-colors shadow-lg shadow-indigo-200"
            >
              Masuk Sistem
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (activeTab === "shopee_analytics") {
    return <ShopeeAnalyticsApp onExitToAdmin={() => setActiveTab("form")} />;
  }

  return (
    <div className="flex h-[100dvh] w-full bg-[#F3F4F6] font-sans text-slate-800 overflow-hidden relative">
      {/* Dark overlay for mobile sidebar */}
      {isMobileSidebarOpen && (
        <div 
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-40 md:hidden animate-fade-in"
          onClick={() => setIsMobileSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed inset-y-0 left-0 w-72 max-w-[85vw] md:w-64 bg-white border-r-2 border-slate-900 flex flex-col pt-0 z-50 transition-transform duration-300 transform 
        ${isMobileSidebarOpen ? "translate-x-0 animate-fade-in" : "-translate-x-full"} 
        md:relative md:translate-x-0 md:flex md:z-10 h-full
      `}>
        <div className="p-4 md:p-6 border-b-2 border-slate-900 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600 border-2 border-slate-900 flex items-center justify-center text-white font-black text-xl shadow-[3px_3px_0px_0px_#0f172a]">
              Z
            </div>
            <span className="text-xl font-black tracking-tighter text-slate-900 uppercase">
              ZENDiiX
            </span>
          </div>
          {/* Close button on mobile sidebar */}
          <button
            type="button"
            onClick={() => setIsMobileSidebarOpen(false)}
            className="min-w-[44px] min-h-[44px] p-2 border-2 border-slate-900 bg-rose-50 hover:bg-rose-100 text-slate-950 md:hidden flex items-center justify-center shadow-[2px_2px_0px_0px_#0f172a] transition-all active:translate-x-[1px] active:translate-y-[1px] active:shadow-[1px_1px_0px_0px_#0f172a] cursor-pointer"
            aria-label="Tutup menu sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto scrollbar-none px-4 py-2 space-y-4">
          {/* Main Quick Links */}
          <div className="space-y-1.5">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full flex items-center gap-3 px-4 py-3 border-2 border-slate-900 bg-amber-50 text-slate-800 hover:bg-amber-100 transition-all shadow-[2px_2px_0px_0px_#0f172a]"
            >
              <Eye className="w-5 h-5 text-[#B62A53]" />
              <span className="text-xs font-black uppercase tracking-widest text-left">
                Lihat Toko Utama
              </span>
            </a>
          </div>

          {/* Group 1: Transaksi & Finansial */}
          <div className="space-y-1.5">
            <div className="px-2 pb-1 flex items-center justify-between border-b border-slate-200">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                TRANSAKSI & LAPORAN
              </span>
            </div>
            
            <button
              onClick={() => { setActiveTab("form"); setIsMobileSidebarOpen(false); }}
              className={`w-full flex items-center gap-3 px-4 py-3 md:py-2.5 min-h-[44px] border-2 transition-all ${activeTab === "form" ? "bg-indigo-600 text-white border-slate-900 shadow-[3px_3px_0px_0px_#0f172a] -translate-x-[1px] -translate-y-[1px]" : "text-slate-600 hover:bg-slate-50 border-transparent hover:border-slate-200"}`}
            >
              <LayoutDashboard className="w-4 h-4" />
              <span className="text-xs font-extrabold uppercase tracking-wide text-left">
                Input Penjualan
              </span>
            </button>

            <button
              onClick={() => { setActiveTab("input_penjualan_ds"); setIsMobileSidebarOpen(false); }}
              className={`w-full flex items-center gap-3 px-4 py-3 md:py-2.5 min-h-[44px] border-2 transition-all ${activeTab === "input_penjualan_ds" ? "bg-indigo-600 text-white border-slate-900 shadow-[3px_3px_0px_0px_#0f172a] -translate-x-[1px] -translate-y-[1px]" : "text-slate-600 hover:bg-slate-50 border-transparent hover:border-slate-200"}`}
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="text-xs font-extrabold uppercase tracking-wide text-left">
                Input Dropship (DS)
              </span>
            </button>

            <button
              onClick={() => { setActiveTab("database_penjualan"); setIsMobileSidebarOpen(false); }}
              className={`w-full flex items-center gap-3 px-4 py-3 md:py-2.5 min-h-[44px] border-2 transition-all ${activeTab === "database_penjualan" ? "bg-indigo-600 text-white border-slate-900 shadow-[3px_3px_0px_0px_#0f172a] -translate-x-[1px] -translate-y-[1px]" : "text-slate-600 hover:bg-slate-50 border-transparent hover:border-slate-200"}`}
            >
              <FileText className="w-4 h-4" />
              <span className="text-xs font-extrabold uppercase tracking-wide text-left">
                Database Penjualan
              </span>
            </button>

            <button
              onClick={() => { setActiveTab("penjualan_mingguan"); setIsMobileSidebarOpen(false); }}
              className={`w-full flex items-center gap-3 px-4 py-3 md:py-2.5 min-h-[44px] border-2 transition-all ${activeTab === "penjualan_mingguan" ? "bg-indigo-600 text-white border-slate-900 shadow-[3px_3px_0px_0px_#0f172a] -translate-x-[1px] -translate-y-[1px]" : "text-slate-600 hover:bg-slate-50 border-transparent hover:border-slate-200"}`}
            >
              <TrendingUp className="w-4 h-4" />
              <span className="text-xs font-extrabold uppercase tracking-wide text-left">
                Laporan Penjualan Mingguan
              </span>
            </button>

            <button
              onClick={() => { setActiveTab("shopee_analytics"); setIsMobileSidebarOpen(false); }}
              className={`w-full flex items-center gap-3 px-4 py-3 md:py-2.5 min-h-[44px] border-2 transition-all ${activeTab === "shopee_analytics" ? "bg-indigo-600 text-white border-slate-900 shadow-[3px_3px_0px_0px_#0f172a] -translate-x-[1px] -translate-y-[1px]" : "text-slate-600 hover:bg-slate-50 border-transparent hover:border-slate-200"}`}
            >
              <BarChart3 className="w-4 h-4" />
              <span className="text-xs font-extrabold uppercase tracking-wide text-left">
                Shopee Analytics
              </span>
            </button>
          </div>

          {/* Group 2: Inventaris & Softlens */}
          <div className="space-y-1.5">
            <div className="px-2 pb-1 flex items-center justify-between border-b border-slate-200">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                PRODUK & INVENTARIS
              </span>
            </div>

            <button
              onClick={() => { setActiveTab("stok_barang"); setIsMobileSidebarOpen(false); }}
              className={`w-full flex items-center gap-3 px-4 py-3 md:py-2.5 min-h-[44px] border-2 transition-all ${activeTab === "stok_barang" ? "bg-indigo-600 text-white border-slate-900 shadow-[3px_3px_0px_0px_#0f172a] -translate-x-[1px] -translate-y-[1px]" : "text-slate-600 hover:bg-slate-50 border-transparent hover:border-slate-200"}`}
            >
              <Package className="w-4 h-4" />
              <span className="text-xs font-extrabold uppercase tracking-wide text-left">
                Data Stok & Barang
              </span>
            </button>

            <button
              onClick={() => { setActiveTab("katalog"); setIsMobileSidebarOpen(false); }}
              className={`w-full flex items-center gap-3 px-4 py-3 md:py-2.5 min-h-[44px] border-2 transition-all ${activeTab === "katalog" ? "bg-indigo-600 text-white border-slate-900 shadow-[3px_3px_0px_0px_#0f172a] -translate-x-[1px] -translate-y-[1px]" : "text-slate-600 hover:bg-slate-50 border-transparent hover:border-slate-200"}`}
            >
              <BookOpen className="w-4 h-4" />
              <span className="text-xs font-extrabold uppercase tracking-wide text-left">
                Katalog & Spesifikasi Seri
              </span>
            </button>

            <button
              onClick={() => { setActiveTab("reviews"); setIsMobileSidebarOpen(false); }}
              className={`w-full flex items-center gap-3 px-4 py-3 md:py-2.5 min-h-[44px] border-2 transition-all ${activeTab === "reviews" ? "bg-indigo-600 text-white border-slate-900 shadow-[3px_3px_0px_0px_#0f172a] -translate-x-[1px] -translate-y-[1px]" : "text-slate-600 hover:bg-slate-50 border-transparent hover:border-slate-200"}`}
            >
              <FileText className="w-4 h-4" />
              <span className="text-xs font-extrabold uppercase tracking-wide text-left">
                Kelola Review
              </span>
            </button>

            <button
              onClick={() => { setActiveTab("barang_masuk"); setIsMobileSidebarOpen(false); }}
              className={`w-full flex items-center gap-3 px-4 py-3 md:py-2.5 min-h-[44px] border-2 transition-all ${activeTab === "barang_masuk" ? "bg-indigo-600 text-white border-slate-900 shadow-[3px_3px_0px_0px_#0f172a] -translate-x-[1px] -translate-y-[1px]" : "text-slate-600 hover:bg-slate-50 border-transparent hover:border-slate-200"}`}
            >
              <ArrowDown className="w-4 h-4" />
              <span className="text-xs font-extrabold uppercase tracking-wide text-left">
                Database Barang Masuk
              </span>
            </button>
          </div>

          {/* Group 3: Promosi & Marketing */}
          <div className="space-y-1.5">
            <div className="px-2 pb-1 flex items-center justify-between border-b border-slate-200">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                MARKETING & PROMOSI
              </span>
            </div>

            <button
              onClick={() => { setActiveTab("iklan"); setIsMobileSidebarOpen(false); }}
              className={`w-full flex items-center gap-3 px-4 py-3 md:py-2.5 min-h-[44px] border-2 transition-all ${activeTab === "iklan" ? "bg-indigo-600 text-white border-slate-900 shadow-[3px_3px_0px_0px_#0f172a] -translate-x-[1px] -translate-y-[1px]" : "text-slate-600 hover:bg-slate-50 border-transparent hover:border-slate-200"}`}
            >
              <Megaphone className="w-4 h-4" />
              <span className="text-xs font-extrabold uppercase tracking-wide text-left">
                Database Iklan
              </span>
            </button>

            <button
              onClick={() => { setActiveTab("branding"); setIsMobileSidebarOpen(false); }}
              className={`w-full flex items-center gap-3 px-4 py-3 md:py-2.5 min-h-[44px] border-2 transition-all ${activeTab === "branding" ? "bg-indigo-600 text-white border-slate-900 shadow-[3px_3px_0px_0px_#0f172a] -translate-x-[1px] -translate-y-[1px]" : "text-slate-600 hover:bg-slate-50 border-transparent hover:border-slate-200"}`}
            >
              <Layout className="w-4 h-4" />
              <span className="text-xs font-extrabold uppercase tracking-wide text-left">
                Branding & Banner
              </span>
            </button>
          </div>

          {/* Group 4: Sistem & DB */}
          <div className="space-y-1.5">
            <div className="px-2 pb-1 flex items-center justify-between border-b border-slate-200">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                SISTEM UTILITY
              </span>
            </div>

            <button
              onClick={() => { setActiveTab("pengaturan"); setIsMobileSidebarOpen(false); }}
              className={`w-full flex items-center gap-3 px-4 py-3 md:py-2.5 min-h-[44px] border-2 transition-all ${activeTab === "pengaturan" ? "bg-indigo-600 text-white border-slate-900 shadow-[3px_3px_0px_0px_#0f172a] -translate-x-[1px] -translate-y-[1px]" : "text-slate-600 hover:bg-slate-50 border-transparent hover:border-slate-200"}`}
            >
              <Settings className="w-4 h-4" />
              <span className="text-xs font-extrabold uppercase tracking-wide text-left">
                Pengaturan Database
              </span>
            </button>
          </div>
        </nav>
        <div className="p-4 border-t-2 border-slate-900">
          {sharedLoadingProducts || (isAuthenticated && (loadingSales || loadingIncoming || loadingSalesDS || loadingIklan || loadingWeekly)) ? (
            <div className="bg-amber-50 border-2 border-amber-700 p-3 flex flex-col gap-1.5 shadow-[3px_3px_0px_0px_#b45309] rounded">
              <div className="flex items-center gap-3">
                <div className="w-2.5 h-2.5 bg-amber-500 border border-slate-900 rounded-full animate-bounce"></div>
                <span className="text-[10px] font-black text-amber-700 uppercase tracking-widest leading-none">
                  MEMUAT DATABASE...
                </span>
              </div>
              <div className="text-[8px] font-medium text-amber-600 space-y-0.5 pl-5.5">
                {sharedLoadingProducts && <span className="block">• Produk & Katalog</span>}
                {isAuthenticated && loadingSales && <span className="block">• Data Penjualan</span>}
                {isAuthenticated && loadingIncoming && <span className="block">• Stok Barang Masuk</span>}
                {isAuthenticated && loadingSalesDS && <span className="block">• Penjualan Dropship</span>}
                {isAuthenticated && loadingIklan && <span className="block">• Database Iklan</span>}
                {isAuthenticated && loadingWeekly && <span className="block">• Laporan Mingguan</span>}
              </div>
            </div>
          ) : (dbError || (products.length <= 10 && products.some(p => p.id === "A+-10ML"))) ? (
            <div className="bg-amber-50 border-2 border-amber-700 p-3 flex flex-col gap-1.5 shadow-[3px_3px_0px_0px_#b45309] rounded">
              <div className="flex items-center gap-3">
                <div className="w-2.5 h-2.5 bg-amber-500 border border-slate-900 rounded-full animate-pulse"></div>
                <span className="text-[10px] font-black text-amber-800 uppercase tracking-widest leading-none">
                  {dbError ? "DATABASE OFFLINE" : "DEMO / FALLBACK AKTIF"}
                </span>
              </div>
              <div className="text-[8px] font-bold text-amber-700 pl-5.5 space-y-0.5">
                <span className="block text-amber-900 font-extrabold uppercase">• {dbError ? "Koneksi Terputus" : "10 Produk Sampel Lokal"}</span>
                <span className="block">• Data live belum termuat</span>
                <span className="block">• Cek koneksi MySQL cPanel</span>
              </div>
            </div>
          ) : (
            <div className="bg-emerald-50 border-2 border-emerald-700 p-3 flex flex-col gap-1.5 shadow-[3px_3px_0px_0px_#047857] rounded">
              <div className="flex items-center gap-3">
                <div className="w-2.5 h-2.5 bg-emerald-500 border border-slate-900 rounded-full animate-pulse"></div>
                <span className="text-[10px] font-black text-emerald-800 uppercase tracking-widest leading-none">
                  LIVE MYSQL ONLINE
                </span>
              </div>
              <div className="text-[8px] font-bold text-emerald-700 pl-5.5 space-y-0.5">
                <span className="block">• {products.length.toLocaleString('id-ID')} produk live terload</span>
                <span className="block">• {isAuthenticated ? `${sales.length.toLocaleString('id-ID')} data terjual` : "Data penjualan (login admin)"}</span>
                <span className="block">• {isAuthenticated ? `${incomingGoods.length.toLocaleString('id-ID')} data stok masuk` : "Data stok masuk (login admin)"}</span>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
        {/* Header */}
        <header className="h-16 md:h-20 bg-white border-b-2 border-slate-900 flex items-center justify-between px-3 md:px-8 shrink-0 relative z-10 gap-2">
          <div className="flex items-center gap-2.5 md:gap-3 min-w-0">
            {/* Labeled Menu button on mobile */}
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(true)}
              className="min-h-[44px] px-2.5 py-2 border-2 border-slate-900 shadow-[2px_2px_0px_0px_#0f172a] bg-indigo-50 hover:bg-indigo-100 md:hidden flex items-center justify-center gap-1.5 transition-all active:translate-x-[1px] active:translate-y-[1px] active:shadow-none shrink-0 cursor-pointer"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-4 h-4 text-slate-900 shrink-0" />
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-900">Menu</span>
            </button>
            <div className="min-w-0">
              <h1 className="text-xs sm:text-lg md:text-xl font-black text-slate-900 uppercase tracking-tight truncate">
                Sistem Manajemen Penjualan
              </h1>
              <p className="text-[10px] uppercase font-bold tracking-wider text-slate-500 truncate hidden sm:block">
                Inventory & Real-time Transaction Ledger
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 md:gap-6 shrink-0">
            <div className="text-right hidden sm:block">
              <p className="text-xs font-black text-slate-900 uppercase tracking-widest">
                Admin Utama
              </p>
              <button
                type="button"
                onClick={handleLogout}
                className="text-[10px] font-black text-indigo-600 hover:text-indigo-800 uppercase tracking-widest cursor-pointer"
              >
                Sign Out
              </button>
            </div>
            {/* Sign Out button only on mobile view with proper tap target */}
            <button
              type="button"
              onClick={handleLogout}
              className="sm:hidden min-h-[44px] px-2.5 text-[11px] font-black text-rose-600 hover:text-rose-800 uppercase tracking-wider flex items-center cursor-pointer"
            >
              Sign Out
            </button>
            <div className="w-9 h-9 md:w-12 md:h-12 border-2 border-slate-900 bg-white hidden xs:flex sm:flex items-center justify-center shadow-[2px_2px_0px_0px_#0f172a] md:shadow-[3px_3px_0px_0px_#0f172a] shrink-0">
              <span className="font-black text-slate-900 uppercase">A</span>
            </div>
          </div>
        </header>

        {/* Dashboard Content Area */}
        <div className="p-2.5 sm:p-4 md:p-5 flex flex-col md:grid md:grid-cols-12 gap-4 flex-1 overflow-y-auto overflow-x-hidden min-w-0">
          {/* Toast Popup 3 Detik: Monitor Persentase Laba terhadap HPP (muncul 3 detik saat paste rekapan di Input Penjualan & Input DS) */}
          {pasteHppToast && (
            <div
              key={pasteHppToast.key}
              className="fixed top-4 sm:top-6 left-1/2 -translate-x-1/2 z-50 pointer-events-auto transition-all w-[min(360px,92vw)]"
            >
              <div className="bg-white border-2 border-slate-900 shadow-[6px_6px_0px_0px_#0f172a] rounded-sm overflow-hidden">
                {/* Top Status Header */}
                <div className="bg-slate-900 text-white px-3 py-1.5 flex items-center justify-between text-[10px] font-black uppercase tracking-wider">
                  <div className="flex items-center gap-1.5">
                    <Percent className="w-3.5 h-3.5 text-amber-400 stroke-[3px]" />
                    <span>Persentase Laba thd HPP</span>
                  </div>
                </div>

                {/* Content Stat */}
                <div className="p-3 bg-white">
                  <div className="flex items-baseline gap-2">
                    <span
                      className={`text-2xl sm:text-3xl font-black font-mono leading-none ${
                        pasteHppToast.pct === null
                          ? "text-slate-400"
                          : pasteHppToast.pct < 0
                          ? "text-rose-600"
                          : pasteHppToast.pct < 25
                          ? "text-amber-700"
                          : "text-emerald-700"
                      }`}
                    >
                      {pasteHppToast.pct !== null
                        ? `${pasteHppToast.pct > 0 ? "+" : ""}${pasteHppToast.pct.toFixed(1)}%`
                        : "HPP 0"}
                    </span>
                    <span
                      className={`text-[9px] font-black px-1.5 py-0.5 rounded uppercase ${
                        pasteHppToast.pct === null
                          ? "bg-slate-200 text-slate-700"
                          : pasteHppToast.pct < 0
                          ? "bg-rose-600 text-white animate-pulse"
                          : pasteHppToast.pct < 25
                          ? "bg-amber-400 text-slate-950 font-black"
                          : "bg-emerald-600 text-white"
                      }`}
                    >
                      {pasteHppToast.pct === null
                        ? "Data HPP 0"
                        : pasteHppToast.pct < 0
                        ? "RUGI"
                        : pasteHppToast.pct < 25
                        ? "MARGIN TIPIS"
                        : "SEHAT"}
                    </span>
                    {pasteHppToast.dangerCount > 0 && (
                      <span className="text-[9px] font-black px-1.5 py-0.5 rounded uppercase bg-rose-100 text-rose-700 border border-rose-300">
                        ⚠️ {pasteHppToast.dangerCount} Minus
                      </span>
                    )}
                  </div>

                  <p className="text-[10px] text-slate-600 font-medium mt-1">
                    Laba:{" "}
                    <strong
                      className={
                        pasteHppToast.totalLaba >= 0
                          ? "text-emerald-700 font-mono font-black"
                          : "text-rose-600 font-mono font-black"
                      }
                    >
                      Rp {pasteHppToast.totalLaba.toLocaleString("id-ID")}
                    </strong>
                    {" • "}
                    HPP:{" "}
                    <span className="font-mono text-slate-700 font-bold">
                      Rp {pasteHppToast.totalHpp.toLocaleString("id-ID")}
                    </span>
                    {" • "}
                    Jual:{" "}
                    <span className="font-mono text-slate-700 font-bold">
                      Rp {pasteHppToast.totalPenjualan.toLocaleString("id-ID")}
                    </span>
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* SALES FORM TAB */}
          {activeTab === "form" && (
            <section className="md:col-span-12 flex flex-col pt-1 md:pt-2 min-w-0">
              <div
                className="bg-white border-2 border-slate-900 flex flex-col flex-1 overflow-hidden shadow-[4px_4px_0px_0px_#0f172a] md:shadow-[8px_8px_0px_0px_#0f172a]"
                onPaste={handlePasteSales}
              >
                {/* Header Action Bar */}
                <div className="p-3 md:p-4 border-b-2 border-slate-900 flex flex-col xl:flex-row xl:items-center justify-between bg-slate-50 gap-3 md:gap-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <h2 className="text-sm md:text-base font-black text-slate-900 flex items-center gap-2 uppercase tracking-widest leading-none">
                      <LayoutDashboard className="w-4 h-4" /> <span className="hidden sm:inline">Input Transaksi Baru</span><span className="sm:hidden">Input Transaksi</span>
                    </h2>
                    <div className="flex gap-2 items-center">
                      <button
                        type="button"
                        onClick={handleSaveDraftSales}
                        className="flex-1 sm:flex-none min-h-[44px] md:min-h-0 px-3 md:px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold uppercase tracking-wider text-xs transition-colors flex items-center justify-center gap-1.5 border-2 border-slate-900 shadow-[2px_2px_0px_0px_#0f172a] active:translate-y-[1px] active:shadow-none cursor-pointer"
                      >
                        Simpan
                      </button>
                      <button
                        type="button"
                        onClick={handleUndo}
                        disabled={history.length === 0}
                        className={`min-h-[44px] md:min-h-0 px-3.5 py-2 font-bold uppercase tracking-wider text-xs transition-colors flex items-center justify-center gap-1.5 border-2 border-slate-900 shadow-[2px_2px_0px_0px_#0f172a] ${history.length === 0 ? "bg-slate-100 text-slate-400 cursor-not-allowed shadow-none border-slate-300" : "bg-white hover:bg-slate-50 text-slate-900 active:translate-y-[1px] cursor-pointer"}`}
                      >
                         Undo
                      </button>
                    </div>
                  </div>
                  
                  <div className="flex flex-wrap items-center gap-3 md:gap-5 justify-between md:justify-end">
                    <div className="flex items-center gap-1.5 md:gap-2">
                      <span className="text-[9px] md:text-[11px] font-bold text-slate-500 uppercase tracking-widest leading-tight">
                        Paket
                      </span>
                      <span className="text-sm md:text-lg font-black text-slate-900 border-2 border-slate-900 px-2 md:px-3 py-0.5 bg-white font-mono shadow-[1.5px_1.5px_0px_0px_#0f172a]">
                        {
                          new Set(
                            draftSales
                              .filter(
                                (d) =>
                                  d.tanggalOrder.trim() ||
                                  d.noPesanan.trim() ||
                                  d.jenisBarang.trim(),
                              )
                              .map((d) => d.noResi.trim() || d.id),
                          ).size
                        }
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 md:gap-2">
                      <span className="text-[9px] md:text-[11px] font-bold text-slate-500 uppercase tracking-widest leading-tight text-right">
                        Laba
                      </span>
                      <span className="text-sm md:text-lg font-black text-green-700 border-2 border-green-700 px-2 md:px-3 py-0.5 bg-green-50 font-mono shadow-[1.5px_1.5px_0px_0px_#15803d]">
                        Rp{" "}
                        {draftSales
                          .reduce((acc, draft) => {
                            const product = findMatchedProduct(
                              draft.jenisBarang,
                              draft.productId,
                            );
                            if (!product) return acc;
                            const hpp = product.hargaBeli * (Number(draft.qty) || 1);
                            return acc + (draft.totalPenjualan - hpp);
                          }, 0)
                          .toLocaleString("id-ID")}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Drafting Area */}
                <div className="flex-1 overflow-y-auto min-h-[180px]">
                  {/* Desktop Spreadsheet View */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left whitespace-nowrap min-w-[780px] border-collapse table-auto">
                      <thead className="bg-slate-900 text-white sticky top-0 z-10 text-[9px] uppercase tracking-widest font-black">
                        <tr>
                          <th className="px-1 py-1.5 border-r border-slate-700 font-black w-[65px]">Tgl. Order</th>
                          <th className="px-1 py-1.5 border-r border-slate-700 font-black w-[55px]">Channel</th>
                          <th className="px-1 py-1.5 border-r border-slate-700 font-black w-[90px]">No Pesanan / Alamat</th>
                          <th className="px-1 py-1.5 border-r border-slate-700 font-black w-[65px]">No Resi</th>
                          <th className="px-1 py-1.5 border-r border-slate-700 font-black w-[65px]">Ekspedisi</th>
                          <th className="px-1 py-1.5 border-r border-slate-700 font-black w-[110px]">Jenis Barang</th>
                          <th className="px-1 py-1.5 border-r border-slate-700 font-black text-center w-6">Qty</th>
                          <th className="px-1 py-1.5 border-r border-slate-700 font-black text-right w-[65px]">Total Jual</th>
                          <th className="px-1 py-1.5 border-r border-slate-800 bg-slate-800 font-black w-[65px]">Kode</th>
                          <th className="px-1 py-1.5 border-r border-slate-800 bg-slate-800 font-black text-right w-[60px]">HPP</th>
                          <th className="px-1 py-1.5 border-r border-slate-800 bg-slate-800 font-black text-center w-6">Stok</th>
                          <th className="px-1 py-1.5 border-r border-slate-800 bg-slate-800 font-black text-right w-[65px]">Tot HPP</th>
                          <th className="px-1 py-1.5 bg-slate-800 font-black text-right w-[65px]">Laba</th>
                          <th className="px-1 py-1.5 font-black w-6"></th>
                        </tr>
                      </thead>
                      <tbody className="bg-white">
                        {draftSales.length === 0 ? (
                          <tr>
                            <td colSpan={14} className="p-6 text-center bg-slate-50/50">
                              <div className="flex flex-col items-center justify-center gap-1.5 py-3">
                                <Plus className="w-6 h-6 text-indigo-500 stroke-[3px]" />
                                <p className="text-xs font-black text-indigo-900 uppercase tracking-widest leading-none">Antrian Transaksi Kosong</p>
                                <p className="text-[9px] text-slate-500 font-bold uppercase tracking-wider leading-none">
                                  Silakan lakukan paste rincian pesanan untuk mengisi.
                                </p>
                              </div>
                            </td>
                          </tr>
                        ) :
                          draftSales.map((draft, idx) => {
                          const product = findMatchedProduct(draft.jenisBarang, draft.productId);
                          const hpp = product ? product.hargaBeli : 0;
                          let stokDb = 0;
                          let draftUsed = 0;
                          let stokSaatIni = 0;
                          if (product) {
                            stokDb = productStockMap[product.id || ""] ?? (product.kodeBarang ? productStockMap[product.kodeBarang.trim().toLowerCase()] : undefined) ?? product.stokAwal;
                            draftUsed = draftStockUsageMap[product.id || ""] ?? (product.kodeBarang ? draftStockUsageMap[product.kodeBarang.trim().toLowerCase()] : undefined) ?? 0;
                            stokSaatIni = stokDb - draftUsed;
                          }
                          const totalHpp = hpp * (Number(draft.qty) || 1);
                          const laba = product ? draft.totalPenjualan - totalHpp : 0;
                          const bgColor = idx % 2 === 0 ? "bg-white" : "bg-slate-50/50";
                          const computedBg = idx % 2 === 0 ? "bg-indigo-50/10" : "bg-indigo-50/30";

                          return (
                            <tr key={draft.id} className="border-b border-slate-200 group text-[10px]">
                              <td className={`${bgColor} border-r border-slate-200 p-0 relative w-[65px]`}>
                                <input type="text" className="w-full h-full px-1 py-1 bg-transparent border-none focus:outline-none focus:ring-inset focus:ring-1 focus:ring-indigo-500 text-[10px] font-medium text-slate-700" value={draft.tanggalOrder} onChange={(e) => handleUpdateDraft(draft.id, "tanggalOrder", e.target.value)} />
                              </td>
                              <td className={`${bgColor} border-r border-slate-200 p-0 relative w-[55px]`}>
                                <input type="text" className="w-full h-full px-1 py-1 bg-transparent border-none focus:outline-none focus:ring-inset focus:ring-1 focus:ring-indigo-500 text-[10px] font-medium text-slate-700" value={draft.channel} onChange={(e) => handleUpdateDraft(draft.id, "channel", e.target.value)} />
                              </td>
                              <td className={`${bgColor} border-r border-slate-200 p-0 relative w-[90px]`}>
                                <input type="text" className="w-full h-full px-1 py-1 bg-transparent border-none focus:outline-none focus:ring-inset focus:ring-1 focus:ring-indigo-500 text-[10px] font-medium text-slate-700" value={draft.noPesanan} onChange={(e) => handleUpdateDraft(draft.id, "noPesanan", e.target.value)} />
                              </td>
                              <td className={`${bgColor} border-r border-slate-200 p-0 relative w-[65px]`}>
                                <input type="text" className="w-full h-full px-1 py-1 bg-transparent border-none focus:outline-none focus:ring-inset focus:ring-1 focus:ring-indigo-500 text-[10px] font-medium text-slate-700" value={draft.noResi} onChange={(e) => handleUpdateDraft(draft.id, "noResi", e.target.value)} />
                              </td>
                              <td className={`${bgColor} border-r border-slate-200 p-0 relative w-[65px]`}>
                                <input type="text" className="w-full h-full px-1 py-1 bg-transparent border-none focus:outline-none focus:ring-inset focus:ring-1 focus:ring-indigo-500 text-[10px] font-medium text-slate-700" value={draft.namaEkspedisi} onChange={(e) => handleUpdateDraft(draft.id, "namaEkspedisi", e.target.value)} />
                              </td>
                              <td className={`${bgColor} border-r border-slate-200 p-0 relative w-[110px]`}>
                                <input type="text" className="w-full h-full px-1 py-1 bg-transparent border-none focus:outline-none focus:ring-inset focus:ring-1 focus:ring-indigo-500 text-[10px] font-bold text-slate-900" value={draft.jenisBarang} onChange={(e) => handleUpdateDraft(draft.id, "jenisBarang", e.target.value)} />
                              </td>
                              <td className={`${bgColor} border-r border-slate-200 p-0 relative w-6`}>
                                <input type="number" min="1" className="w-full h-full px-1 py-1 bg-transparent border-none focus:outline-none focus:ring-inset focus:ring-1 focus:ring-indigo-500 text-[10px] text-center font-bold text-slate-700" value={draft.qty} onChange={(e) => handleUpdateDraft(draft.id, "qty", e.target.value === "" ? "" : Number(e.target.value))} />
                              </td>
                              <td className={`${bgColor} border-r border-slate-200 p-0 relative w-[65px]`}>
                                <input type="number" min="0" step="1000" className="w-full h-full px-1 py-1 bg-transparent border-none focus:outline-none focus:ring-inset focus:ring-1 focus:ring-indigo-500 text-[10px] text-right font-bold text-indigo-700" value={draft.totalPenjualan} onChange={(e) => handleUpdateDraft(draft.id, "totalPenjualan", Number(e.target.value))} />
                              </td>
                              <td className={`${computedBg} border-r border-slate-200 px-1 py-1 text-[10px] font-mono w-[65px] truncate ${!product ? "text-red-500 font-bold bg-red-50" : "text-slate-600"}`}>
                                {product ? product.kodeBarang : draft.jenisBarang ? "!! MISSING !!" : ""}
                              </td>
                              <td className={`${computedBg} border-r border-slate-200 px-1 py-1 text-[10px] text-right font-mono text-slate-600 w-[60px]`}>
                                {product ? hpp.toLocaleString("id-ID") : "-"}
                              </td>
                              <td
                                title={product ? (draftUsed > 0 ? `Stok DB: ${stokDb} | Antrian form: -${draftUsed} | Sisa live: ${stokSaatIni}` : `Stok DB: ${stokDb}`) : undefined}
                                className={`${computedBg} border-r border-slate-200 px-1 py-1 text-[10px] w-6 text-center font-mono font-bold ${product ? (stokSaatIni < 0 ? "text-red-600 bg-red-50" : "text-indigo-600") : "text-slate-600"}`}
                              >
                                {product ? stokSaatIni : "-"}
                              </td>
                              <td className={`${computedBg} border-r border-slate-200 px-1 py-1 text-[10px] text-right font-mono text-slate-600 w-[65px]`}>
                                {product ? totalHpp.toLocaleString("id-ID") : "-"}
                              </td>
                              <td className={`${computedBg} px-1 py-1 text-[10px] text-right font-bold ${laba > 0 ? "text-emerald-600" : laba < 0 ? "text-rose-600" : "text-slate-500"} font-mono w-[65px]`}>
                                {product ? laba.toLocaleString("id-ID") : "-"}
                              </td>
                              <td className={`${bgColor} px-1 py-1 text-center w-6`}>
                                <button onClick={() => handleRemoveDraftRow(draft.id)} className="text-slate-400 hover:text-rose-600 hover:bg-rose-50 p-0.5 rounded transition-colors opacity-0 group-hover:opacity-100 leading-none">
                                  &times;
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Card View */}
                  <div className="block md:hidden p-4 space-y-4 bg-slate-50">
                    {draftSales.length === 0 && (
                      <div className="p-12 text-center border-4 border-dashed border-slate-300 rounded-xl bg-white flex flex-col items-center justify-center gap-3">
                        <Plus className="w-8 h-8 text-slate-300" />
                        <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Antrian Kosong</p>
                        <p className="text-[10px] text-slate-400 font-medium">Paste teks pesanan untuk mendeteksi otomatis</p>
                      </div>
                    )}
                    {draftSales.map((draft, idx) => {
                       const product = findMatchedProduct(draft.jenisBarang, draft.productId);
                       const hpp = product ? product.hargaBeli : 0;
                       let stokDb = 0;
                       let draftUsed = 0;
                       let stokSaatIni = 0;
                       if (product) {
                         stokDb = productStockMap[product.id || ""] ?? (product.kodeBarang ? productStockMap[product.kodeBarang.trim().toLowerCase()] : undefined) ?? product.stokAwal;
                         draftUsed = draftStockUsageMap[product.id || ""] ?? (product.kodeBarang ? draftStockUsageMap[product.kodeBarang.trim().toLowerCase()] : undefined) ?? 0;
                         stokSaatIni = stokDb - draftUsed;
                       }
                       const totalHpp = hpp * (Number(draft.qty) || 1);
                       const laba = product ? draft.totalPenjualan - totalHpp : 0;

                       return (
                         <div key={draft.id} className="bg-white border-2 border-slate-900 overflow-hidden shadow-[4px_4px_0px_0px_#0f172a] hover:translate-y-[-2px] transition-transform">
                            <div className="bg-slate-900 px-3 py-2 flex justify-between items-center">
                              <div className="flex items-center gap-2">
                                <div className="bg-indigo-500 text-white w-5 h-5 flex items-center justify-center text-[10px] font-black rounded-sm">
                                  {idx + 1}
                                </div>
                                <span className="text-[10px] font-black text-white uppercase tracking-widest">Draft Paket</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRemoveDraftRow(draft.id)}
                                aria-label={`Hapus draft paket #${idx + 1}`}
                                className="min-w-[40px] min-h-[40px] p-2 bg-rose-500 text-white border border-rose-600 rounded flex items-center justify-center active:translate-y-[1px] transition-all cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                            <div className="p-3.5 space-y-3.5">
                              <div className="grid grid-cols-2 gap-2.5">
                                <div className="space-y-1 min-w-0">
                                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-tight flex items-center gap-1">
                                    <Calendar className="w-2.5 h-2.5" /> Tanggal
                                  </label>
                                  <input type="text" className="w-full bg-slate-50 border border-slate-300 p-2.5 text-xs font-black text-slate-900 rounded focus:border-indigo-500 transition-colors outline-none" value={draft.tanggalOrder} onChange={(e) => handleUpdateDraft(draft.id, "tanggalOrder", e.target.value)} />
                                </div>
                                <div className="space-y-1 min-w-0">
                                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-tight flex items-center gap-1">
                                    <Type className="w-2.5 h-2.5" /> Channel
                                  </label>
                                  <input type="text" className="w-full bg-slate-50 border border-slate-300 p-2.5 text-xs font-black text-slate-900 rounded focus:border-indigo-500 transition-colors outline-none" value={draft.channel} onChange={(e) => handleUpdateDraft(draft.id, "channel", e.target.value)} />
                                </div>
                              </div>
                              
                              <div className="space-y-1">
                                <label className="text-[10px] font-black text-slate-500 uppercase tracking-tight flex items-center gap-1">
                                  <FileText className="w-2.5 h-2.5" /> No Resi / Ekspedisi
                                </label>
                                <div className="flex gap-2">
                                  <input type="text" placeholder="Resi" className="flex-1 min-w-0 bg-slate-50 border border-slate-300 p-2.5 text-xs font-black text-slate-900 rounded focus:border-indigo-500 transition-colors outline-none" value={draft.noResi} onChange={(e) => handleUpdateDraft(draft.id, "noResi", e.target.value)} />
                                  <input type="text" placeholder="Kurir" className="w-24 sm:w-28 shrink-0 bg-slate-50 border border-slate-300 p-2.5 text-xs font-black text-slate-900 rounded focus:border-indigo-500 transition-colors outline-none" value={draft.namaEkspedisi} onChange={(e) => handleUpdateDraft(draft.id, "namaEkspedisi", e.target.value)} />
                                </div>
                              </div>

                              <div className="space-y-1">
                                <label className="text-[10px] font-black text-slate-500 uppercase tracking-tight flex items-center gap-1">
                                  <Package className="w-2.5 h-2.5" /> Rincian Barang
                                </label>
                                <textarea className="w-full bg-indigo-50/50 border border-indigo-200 p-3 text-xs font-black text-indigo-900 rounded focus:border-indigo-500 transition-colors outline-none resize-none" rows={2} value={draft.jenisBarang} onChange={(e) => handleUpdateDraft(draft.id, "jenisBarang", e.target.value)} />
                              </div>

                              <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-1">
                                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-tight">Quantity</label>
                                  <input type="number" className="w-full bg-slate-100 border border-slate-300 p-2.5 text-xs font-black text-center text-slate-900 rounded outline-none" value={draft.qty} onChange={(e) => handleUpdateDraft(draft.id, "qty", e.target.value === "" ? "" : Number(e.target.value))} />
                                </div>
                                <div className="space-y-1">
                                  <label className="text-[10px] font-black text-indigo-500 uppercase tracking-tight">Harga Jual (Total)</label>
                                  <input type="number" className="w-full bg-indigo-50 border-2 border-indigo-200 p-2.5 text-xs font-black text-right text-indigo-700 rounded outline-none" value={draft.totalPenjualan} onChange={(e) => handleUpdateDraft(draft.id, "totalPenjualan", Number(e.target.value))} />
                                </div>
                              </div>

                              <div className="pt-3 flex flex-wrap gap-2 border-t-2 border-slate-100">
                                <div className={`flex-1 flex items-center gap-1.5 px-3 py-2 border-2 font-mono text-[10px] font-black uppercase rounded ${product ? "bg-slate-900 text-white border-slate-900" : "bg-rose-50 text-rose-600 border-rose-300 animate-pulse"}`}>
                                  <Sparkles className={`w-3 h-3 ${!product && "text-rose-500"}`} />
                                  {product ? `Matched: ${product.kodeBarang}` : "Produk Tidak Dikenali"}
                                </div>
                                {product && (
                                  <div className="flex gap-2 w-full">
                                    <div
                                      title={draftUsed > 0 ? `Stok DB: ${stokDb} | Antrian form: -${draftUsed} | Sisa live: ${stokSaatIni}` : undefined}
                                      className={`flex-1 px-3 py-2 border rounded font-mono text-[10px] font-bold flex justify-between items-center ${stokSaatIni <= 0 ? "bg-rose-50 border-rose-200 text-rose-700" : draftUsed > 0 ? "bg-amber-50 border-amber-200 text-amber-800" : "bg-slate-50 border-slate-200 text-slate-600"}`}
                                    >
                                      <span>STOK{draftUsed > 0 ? " LIVE" : ""}:</span>
                                      <span className="font-black">
                                        {stokSaatIni}
                                        {draftUsed > 0 && <span className="ml-1 text-[9px] font-normal opacity-80">(-{draftUsed})</span>}
                                      </span>
                                    </div>
                                    <div className={`flex-1 px-3 py-2 border font-mono text-[10px] font-black rounded flex justify-between ${laba >= 0 ? "bg-emerald-50 border-emerald-200 text-emerald-700" : "bg-rose-50 border-rose-200 text-rose-700"}`}>
                                      <span>LABA:</span> <span>Rp {laba.toLocaleString("id-ID")}</span>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                         </div>
                       );
                    })}
                  </div>
                </div>
              </div>

            </section>
          )}

          {activeTab === "input_penjualan_ds" && (
            <section className="md:col-span-12 flex flex-col pt-1 md:pt-4 min-w-0">
              <div
                className="bg-white border-2 border-slate-900 flex flex-col flex-1 overflow-hidden shadow-[4px_4px_0px_0px_#0f172a] md:shadow-[6px_6px_0px_0px_#0f172a]"
                onPaste={handlePasteSalesDS}
              >
                {/* Header Action Bar */}
                <div className="p-3 md:p-4 border-b-2 border-slate-900 flex flex-col lg:flex-row lg:items-center justify-between bg-slate-50 gap-3 md:gap-4">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3 w-full lg:w-auto">
                    <h2 className="text-sm md:text-base font-black text-slate-900 flex items-center gap-2 tracking-tight leading-none shrink-0">
                      <ShoppingBag className="w-4 h-4 text-indigo-600" /> 
                      <span className="hidden sm:inline">Input Penjualan Dropship (DS)</span>
                      <span className="sm:hidden">Input Penjualan DS</span>
                    </h2>
                    
                    {/* Action Buttons Group: 1 Primary CTA (Simpan DS) + Flat Secondary Controls */}
                    <div className="flex flex-wrap items-center gap-2">
                      {/* Primary CTA */}
                      <button
                        type="button"
                        onClick={handleSaveDraftSalesDS}
                        className="min-h-[44px] md:min-h-0 md:h-9 px-3.5 md:px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs transition-colors flex items-center justify-center gap-1.5 border-2 border-slate-900 shadow-[2px_2px_0px_0px_#0f172a] active:translate-y-[1px] active:shadow-none cursor-pointer"
                        title="Simpan semua data draft dropship ke database"
                      >
                        <Save className="w-3.5 h-3.5 stroke-[2.25px]" />
                        <span>Simpan DS</span>
                      </button>

                      {/* Tambah Baris Button */}
                      <button
                        type="button"
                        onClick={handleAddRowDS}
                        className="min-h-[44px] md:min-h-0 md:h-9 px-3 bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs transition-colors flex items-center justify-center gap-1.5 border-2 border-slate-900 cursor-pointer"
                        title="Tambah 1 kartu draft dropship baru"
                      >
                        <Plus className="w-3.5 h-3.5 text-slate-700 stroke-[2.25px]" />
                        <span>Tambah Baris</span>
                      </button>

                      {/* Undo Button */}
                      <button
                        type="button"
                        onClick={handleUndoDS}
                        disabled={historyDS.length === 0}
                        className={`min-h-[44px] md:min-h-0 md:h-9 px-3 font-bold text-xs transition-colors flex items-center justify-center gap-1.5 border-2 ${
                          historyDS.length === 0
                            ? "bg-slate-100 text-slate-400 cursor-not-allowed border-slate-300"
                            : "bg-white hover:bg-slate-100 text-slate-800 border-slate-300 hover:border-slate-900 cursor-pointer"
                        }`}
                        title="Batalkan perubahan draft terakhir"
                      >
                        <Undo className="w-3.5 h-3.5 stroke-[2.25px]" />
                        <span>Undo</span>
                      </button>

                      {/* Kelola Daftar HPP DS Button */}
                      <button
                        type="button"
                        onClick={() => setIsDsHppModalOpen(true)}
                        className="min-h-[44px] md:min-h-0 md:h-9 px-3 bg-white hover:bg-slate-100 text-slate-800 font-bold text-xs transition-colors flex items-center justify-center gap-1.5 border-2 border-slate-300 hover:border-slate-900 cursor-pointer"
                        title="Lihat, edit, tambah, atau update daftar HPP (Harga Beli) DS dari CSV"
                      >
                        <Tag className="w-3.5 h-3.5 text-indigo-600 stroke-[2.25px]" />
                        <span>Daftar HPP ({dsHppCatalog.length})</span>
                      </button>

                      {/* Divider */}
                      <div className="h-5 w-px bg-slate-300 mx-0.5 hidden sm:block" />

                      {/* Secured Reset Button */}
                      {showResetConfirmDS ? (
                        <div className="flex items-center gap-1.5 bg-rose-50 border border-rose-300 px-2 py-1 rounded">
                          <span className="text-[10px] font-bold text-rose-800">Kosongkan Draft?</span>
                          <button
                            type="button"
                            onClick={confirmResetDS}
                            className="min-h-[36px] md:min-h-0 md:h-7 px-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-[10px] rounded flex items-center justify-center transition-colors cursor-pointer"
                          >
                            Ya, Reset
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowResetConfirmDS(false)}
                            className="min-h-[36px] md:min-h-0 md:h-7 px-2 bg-white text-slate-700 hover:bg-slate-100 border border-slate-300 font-semibold text-[10px] rounded flex items-center justify-center transition-colors cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setShowResetConfirmDS(true)}
                          className="min-h-[44px] md:min-h-0 md:h-9 px-2.5 bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-700 font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 border-2 border-slate-300 hover:border-rose-400 cursor-pointer"
                          title="Kosongkan form draft dropship"
                        >
                          <RefreshCcw className="w-3.5 h-3.5" />
                          <span>Reset</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Drafting Area */}
                <div className="flex-1 overflow-y-auto min-h-[300px] bg-slate-100/70 p-3 sm:p-4 md:p-6">
                  {draftSalesDS.length === 0 ? (
                    <div className="p-8 sm:p-12 md:p-16 text-center border-2 border-dashed border-slate-300 bg-white flex flex-col items-center justify-center gap-3 min-h-[260px] md:min-h-[320px] rounded-sm">
                      <div className="w-12 h-12 rounded-sm bg-slate-100 border border-slate-300 flex items-center justify-center text-slate-700">
                        <ShoppingBag className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="text-sm font-black text-slate-900">Belum ada draft pesanan Dropship</p>
                        <p className="text-xs text-slate-600 font-medium mt-1.5 max-w-md text-center leading-relaxed">
                          Tempel (<kbd className="font-mono font-bold text-slate-800 bg-slate-100 px-1.5 py-0.5 rounded-sm border border-slate-300">Ctrl+V</kbd>) baris data dari spreadsheet di layar ini, atau klik <span className="font-bold text-slate-900">Tambah Baris</span> untuk mengisi manual.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className={`grid gap-4 md:gap-5 w-full ${draftSalesDS.length === 1 ? 'grid-cols-1 max-w-5xl mx-auto' : 'grid-cols-1 md:grid-cols-2 2xl:grid-cols-3'}`}>
                      {draftSalesDS.map((draft, idx) => {
                        const hppNum = draft.hpp || 0;
                        const qtyNum = Number(draft.qty) || 1;
                        const totalPenjualanNum = draft.totalPenjualan || 0;
                        const okNum = draft.ongkosKirim || 0;
                        const totalHppCard = Math.round(hppNum * qtyNum);
                        const autoLaba = totalPenjualanNum - totalHppCard - okNum;
                        const pctLabaCard = totalHppCard > 0 ? (autoLaba / totalHppCard) * 100 : null;
                        const smartHppAnalysis = analyzeDsHpp(draft.namaProduk, dsHppCatalog);
                        const hasManualOverride = Boolean(draft.manualHppItems && draft.manualHppItems.length > 0);
                        const manualTotalHpp = hasManualOverride
                          ? draft.manualHppItems!.reduce(
                              (sum, it) => sum + Math.round((Number(it.hargaBeli) || 0) * (Number(it.qty) || 1)),
                              0
                            )
                          : 0;
                        const expectedTotalHpp = hasManualOverride
                          ? manualTotalHpp
                          : smartHppAnalysis
                            ? (smartHppAnalysis.hasMultipleItems || smartHppAnalysis.hasExplicitQty
                                ? smartHppAnalysis.totalHpp
                                : smartHppAnalysis.unitHpp * qtyNum)
                            : 0;
                        const recommendedInputHpp = hasManualOverride
                          ? (() => {
                              const rawPerQty = qtyNum <= 1 ? manualTotalHpp : manualTotalHpp / qtyNum;
                              return Number.isInteger(rawPerQty) ? rawPerQty : Number(rawPerQty.toFixed(2));
                            })()
                          : smartHppAnalysis
                            ? computeRecommendedInputHpp(smartHppAnalysis, qtyNum)
                            : 0;
                        const hasUnmatchedSegments =
                          !hasManualOverride &&
                          Boolean(smartHppAnalysis && smartHppAnalysis.unmatchedSegments.length > 0);
                        const isHppSynced = (hasManualOverride || Boolean(smartHppAnalysis))
                          ? Math.abs(totalHppCard - expectedTotalHpp) <= 1
                          : false;
                        const displayGroups = hasManualOverride
                          ? draft.manualHppItems!.map((it) => ({
                              namaProduk: it.namaProduk || "Produk Custom",
                              qty: Math.max(1, Number(it.qty) || 1),
                              subtotal: Math.round((Number(it.hargaBeli) || 0) * Math.max(1, Number(it.qty) || 1)),
                            }))
                          : smartHppAnalysis
                            ? smartHppAnalysis.groupedItems.map((g) => {
                                const useCardQty =
                                  !smartHppAnalysis.hasMultipleItems &&
                                  !smartHppAnalysis.hasExplicitQty &&
                                  qtyNum > 1;
                                return {
                                  namaProduk: g.item.namaProduk,
                                  qty: useCardQty ? qtyNum : g.qty,
                                  subtotal: useCardQty ? expectedTotalHpp : g.subtotal,
                                };
                              })
                            : [];
                        const isEditingThisDetection = editingDetectionDraftId === draft.id;

                        return (
                          <div key={draft.id} className="bg-white border-2 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] flex flex-col justify-between rounded-sm w-full">
                            <div>
                              {/* Header Card */}
                              <div className="bg-slate-900 px-3 sm:px-4 py-2 flex justify-between items-center">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="bg-white text-slate-900 text-xs font-black px-2 py-0.5 rounded-sm font-mono shrink-0">
                                    #{idx + 1}
                                  </span>
                                  <span className="text-xs font-bold text-white tracking-wide truncate">
                                    Draft Dropship
                                  </span>
                                  {draft.kodeSupplier && (
                                    <span className="text-[11px] font-bold text-slate-200 bg-slate-800 px-2 py-0.5 rounded-sm border border-slate-700 font-mono shrink-0">
                                      {draft.kodeSupplier}
                                    </span>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveDraftRowDS(draft.id)}
                                  className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 p-2 md:p-1.5 text-slate-300 hover:text-white hover:bg-rose-600 rounded-sm transition-colors cursor-pointer flex items-center justify-center shrink-0"
                                  title="Hapus baris draft ini"
                                  aria-label={`Hapus draft dropship #${idx + 1}`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>

                              {/* Form Fields - Flat Inputs with Clean Borders */}
                              <div className="p-4 sm:p-5 space-y-3.5">
                                {/* Row 1: Supplier, Tgl Order, Channel */}
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                  <div className="space-y-1">
                                    <label className="text-xs font-bold text-slate-700 block">Supplier</label>
                                    <div className="relative">
                                      <select 
                                        className="w-full bg-slate-50 border-2 border-slate-300 h-10 px-3 text-xs sm:text-sm font-bold text-slate-900 rounded-sm focus:border-indigo-600 focus:bg-white outline-none appearance-none cursor-pointer transition-colors pr-8 uppercase"
                                        value={draft.kodeSupplier}
                                        onChange={(e) => handleUpdateDraftDS(draft.id, "kodeSupplier", e.target.value)}
                                      >
                                        <option value="" className="text-slate-400">Pilih supplier...</option>
                                        {DROPSHIP_SUPPLIERS.map(s => (
                                          <option key={s} value={s}>{s}</option>
                                        ))}
                                      </select>
                                      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" />
                                    </div>
                                  </div>

                                  <div className="space-y-1">
                                    <label className="text-xs font-bold text-slate-700 block">Tgl Order</label>
                                    <input 
                                      type="text" 
                                      placeholder="DD/MM/YYYY" 
                                      className="w-full bg-white border-2 border-slate-300 h-10 px-3 text-xs sm:text-sm font-semibold text-slate-900 rounded-sm focus:border-indigo-600 outline-none transition-colors" 
                                      value={draft.tanggalOrder} 
                                      onChange={(e) => handleUpdateDraftDS(draft.id, "tanggalOrder", e.target.value)} 
                                    />
                                  </div>

                                  <div className="space-y-1">
                                    <label className="text-xs font-bold text-slate-700 block">Channel</label>
                                    <input 
                                      type="text" 
                                      placeholder="Shopee / WA / IG" 
                                      className="w-full bg-white border-2 border-slate-300 h-10 px-3 text-xs sm:text-sm font-semibold text-slate-900 rounded-sm focus:border-indigo-600 outline-none transition-colors" 
                                      value={draft.channel} 
                                      onChange={(e) => handleUpdateDraftDS(draft.id, "channel", e.target.value)} 
                                    />
                                  </div>
                                </div>
                                
                                {/* Row 2: No Pesanan, No Resi */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                  <div className="space-y-1">
                                    <label className="text-xs font-bold text-slate-700 block">No Pesanan</label>
                                    <input 
                                      type="text" 
                                      placeholder="Masukkan No. Pesanan" 
                                      className="w-full bg-white border-2 border-slate-300 h-10 px-3 text-xs sm:text-sm font-mono font-semibold text-slate-900 rounded-sm focus:border-indigo-600 outline-none transition-colors" 
                                      value={draft.noPesanan} 
                                      onChange={(e) => handleUpdateDraftDS(draft.id, "noPesanan", e.target.value)} 
                                    />
                                  </div>
                                  <div className="space-y-1">
                                    <label className="text-xs font-bold text-slate-700 block">No Resi</label>
                                    <input 
                                      type="text" 
                                      placeholder="Masukkan No. Resi" 
                                      className="w-full bg-white border-2 border-slate-300 h-10 px-3 text-xs sm:text-sm font-mono font-semibold text-slate-900 rounded-sm focus:border-indigo-600 outline-none transition-colors" 
                                      value={draft.noResi} 
                                      onChange={(e) => handleUpdateDraftDS(draft.id, "noResi", e.target.value)} 
                                    />
                                  </div>
                                </div>

                                {/* Row 3: Data Pelanggan */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                  <div className="space-y-1">
                                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                                      <FileText className="w-3.5 h-3.5 text-slate-500" /> Nama Pelanggan
                                    </label>
                                    <input 
                                      type="text" 
                                      placeholder="Nama pembeli" 
                                      className="w-full bg-white border-2 border-slate-300 h-10 px-3 text-xs sm:text-sm font-semibold text-slate-900 rounded-sm focus:border-indigo-600 outline-none transition-colors" 
                                      value={draft.namaPelanggan} 
                                      onChange={(e) => handleUpdateDraftDS(draft.id, "namaPelanggan", e.target.value)} 
                                    />
                                  </div>
                                  <div className="space-y-1">
                                    <label className="text-xs font-bold text-slate-700 block">
                                      Alamat Pengiriman
                                    </label>
                                    <input 
                                      type="text" 
                                      placeholder="Alamat lengkap pengiriman" 
                                      className="w-full bg-white border-2 border-slate-300 h-10 px-3 text-xs sm:text-sm font-semibold text-slate-900 rounded-sm focus:border-indigo-600 outline-none transition-colors" 
                                      value={draft.alamatPelanggan} 
                                      onChange={(e) => handleUpdateDraftDS(draft.id, "alamatPelanggan", e.target.value)} 
                                    />
                                  </div>
                                </div>

                                {/* Row 4: Nama Produk DS + Interactive Detection Badge */}
                                <div className="space-y-1.5">
                                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                                    <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                                      <Package className="w-3.5 h-3.5 text-slate-600" /> Nama &amp; Variasi Produk DS
                                    </label>
                                    {displayGroups.length > 0 ? (
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => handleOpenDetectionEditor(draft, smartHppAnalysis, qtyNum)}
                                          className={`min-h-[36px] sm:min-h-0 text-[11px] font-bold px-2.5 py-1 sm:px-2 sm:py-0.5 rounded-sm border flex items-center gap-1 flex-wrap cursor-pointer transition-colors text-left ${
                                            isHppSynced && !hasUnmatchedSegments
                                              ? hasManualOverride
                                                ? "bg-indigo-50 text-indigo-800 border-indigo-300 hover:bg-indigo-100"
                                                : "bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100"
                                              : "bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100"
                                          }`}
                                          title={`Klik untuk edit deteksi (${displayGroups.length} produk): ${displayGroups
                                            .map((g) => `${g.namaProduk}${g.qty > 1 ? ` ×${g.qty}` : ""} (Rp ${g.subtotal.toLocaleString("id-ID")})`)
                                            .join(" + ")} = Total HPP Rp ${expectedTotalHpp.toLocaleString("id-ID")}${
                                            hasUnmatchedSegments && smartHppAnalysis
                                              ? ` | Belum ada di daftar: ${smartHppAnalysis.unmatchedSegments.join(", ")}`
                                              : ""
                                          }`}
                                        >
                                          <Tag className="w-3 h-3 shrink-0" />
                                          {displayGroups.length === 1 &&
                                          displayGroups[0].qty <= 1 &&
                                          !hasManualOverride ? (
                                            <span>
                                              {displayGroups[0].namaProduk}: Rp{" "}
                                              {expectedTotalHpp.toLocaleString("id-ID")}
                                              {hasUnmatchedSegments && smartHppAnalysis &&
                                                ` (+ ${smartHppAnalysis.unmatchedSegments.length} blm terdeteksi)`}
                                            </span>
                                          ) : (
                                            <span>
                                              {displayGroups
                                                .slice(0, 2)
                                                .map(
                                                  (g) =>
                                                    `${g.namaProduk}${g.qty > 1 ? ` ×${g.qty}` : ""} (${g.subtotal.toLocaleString("id-ID")})`
                                                )
                                                .join(" + ")}
                                              {displayGroups.length > 2 &&
                                                ` + ${displayGroups.length - 2} lainnya`}
                                              {` • Total HPP: Rp ${expectedTotalHpp.toLocaleString("id-ID")}`}
                                              {hasManualOverride && " (Manual)"}
                                              {hasUnmatchedSegments && smartHppAnalysis &&
                                                ` (${smartHppAnalysis.unmatchedSegments.length} blm ada)`}
                                            </span>
                                          )}
                                          <Pencil className="w-2.5 h-2.5 shrink-0 opacity-75 ml-0.5" />
                                        </button>
                                        {!isHppSynced && (
                                          <button
                                            type="button"
                                            onClick={() => handleUpdateDraftDS(draft.id, "hpp", recommendedInputHpp)}
                                            className="min-h-[36px] sm:min-h-0 text-[11px] font-bold px-3 py-1 sm:px-2 sm:py-0.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-sm cursor-pointer"
                                          >
                                            Pakai
                                          </button>
                                        )}
                                      </div>
                                    ) : draft.namaProduk.trim() ? (
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => handleOpenDetectionEditor(draft, null, qtyNum)}
                                          className="min-h-[36px] sm:min-h-0 text-[11px] font-bold px-2.5 py-1 sm:px-2 sm:py-0.5 rounded-sm border bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200 hover:border-slate-400 flex items-center gap-1 cursor-pointer transition-colors"
                                          title="Klik untuk pilih produk atau isi rincian HPP secara manual"
                                        >
                                          <Tag className="w-3 h-3 shrink-0 text-amber-700" />
                                          <span>Belum terdeteksi • Edit HPP</span>
                                          <Pencil className="w-2.5 h-2.5 shrink-0 opacity-75 ml-0.5" />
                                        </button>
                                      </div>
                                    ) : null}
                                  </div>
                                  {isEditingThisDetection && (
                                    <div className="p-2.5 bg-slate-50 border-2 border-slate-900 rounded-sm space-y-2">
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <span className="text-[11px] font-bold text-slate-900 flex items-center gap-1.5">
                                          <Pencil className="w-3 h-3 text-indigo-600" /> Edit Deteksi Multi-Produk
                                        </span>
                                        <div className="flex items-center gap-2">
                                          <button
                                            type="button"
                                            onClick={() => setIsDsHppModalOpen(true)}
                                            className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 underline cursor-pointer"
                                          >
                                            Kelola Daftar HPP
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setEditingDetectionDraftId(null)}
                                            className="p-0.5 text-slate-500 hover:text-slate-900 cursor-pointer"
                                            title="Tutup editor"
                                            aria-label="Tutup editor deteksi produk"
                                          >
                                            <X className="w-3.5 h-3.5" />
                                          </button>
                                        </div>
                                      </div>

                                      <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
                                        {editingDetectionItems.map((detItem, detIdx) => {
                                          const subVal = Math.round(
                                            (Number(detItem.hargaBeli) || 0) * Math.max(1, Number(detItem.qty) || 1)
                                          );
                                          return (
                                            <div
                                              key={detItem.id}
                                              className="grid grid-cols-12 gap-1.5 items-center bg-white p-1.5 border border-slate-300 rounded-sm"
                                            >
                                              <div className="col-span-12 sm:col-span-5 space-y-1">
                                                <select
                                                  className="w-full h-7 px-1.5 text-[11px] font-bold bg-slate-50 border border-slate-300 rounded-sm text-slate-900 outline-none focus:border-indigo-600"
                                                  value={detItem.catalogId || ""}
                                                  onChange={(e) => {
                                                    const selId = e.target.value;
                                                    const found = dsHppCatalog.find((c) => c.id === selId);
                                                    setEditingDetectionItems((prev) =>
                                                      prev.map((row, rIdx) =>
                                                        rIdx !== detIdx
                                                          ? row
                                                          : found
                                                            ? {
                                                                ...row,
                                                                catalogId: found.id,
                                                                namaProduk: found.namaProduk,
                                                                hargaBeli: found.hargaBeli,
                                                              }
                                                            : {
                                                                ...row,
                                                                catalogId: "",
                                                              }
                                                      )
                                                    );
                                                  }}
                                                >
                                                  <option value="">-- Custom / Ketik Manual --</option>
                                                  {sortedDsHppCatalog.map((c) => (
                                                    <option key={c.id} value={c.id}>
                                                      {c.namaProduk} (Rp {c.hargaBeli.toLocaleString("id-ID")})
                                                    </option>
                                                  ))}
                                                </select>
                                                {!detItem.catalogId && (
                                                  <input
                                                    type="text"
                                                    placeholder="Nama produk custom..."
                                                    className="w-full h-7 px-2 text-[11px] font-semibold bg-white border border-slate-300 rounded-sm text-slate-900 outline-none focus:border-indigo-600"
                                                    value={detItem.namaProduk}
                                                    onChange={(e) =>
                                                      setEditingDetectionItems((prev) =>
                                                        prev.map((row, rIdx) =>
                                                          rIdx === detIdx ? { ...row, namaProduk: e.target.value } : row
                                                        )
                                                      )
                                                    }
                                                  />
                                                )}
                                              </div>
                                              <div className="col-span-3 sm:col-span-2">
                                                <input
                                                  type="number"
                                                  min={1}
                                                  title="Qty item"
                                                  placeholder="Qty"
                                                  className="w-full h-7 px-1.5 text-[11px] font-bold text-center bg-slate-50 border border-slate-300 rounded-sm text-slate-900 outline-none focus:border-indigo-600"
                                                  value={detItem.qty || ""}
                                                  onChange={(e) =>
                                                    setEditingDetectionItems((prev) =>
                                                      prev.map((row, rIdx) =>
                                                        rIdx === detIdx
                                                          ? { ...row, qty: Math.max(1, Number(e.target.value) || 1) }
                                                          : row
                                                      )
                                                    )
                                                  }
                                                />
                                              </div>
                                              <div className="col-span-5 sm:col-span-2">
                                                <input
                                                  type="number"
                                                  min={0}
                                                  title="HPP Satuan (Rp)"
                                                  placeholder="HPP"
                                                  className="w-full h-7 px-1.5 text-[11px] font-mono tabular-nums font-bold text-right bg-white border border-slate-300 rounded-sm text-slate-900 outline-none focus:border-indigo-600"
                                                  value={detItem.hargaBeli || ""}
                                                  onChange={(e) =>
                                                    setEditingDetectionItems((prev) =>
                                                      prev.map((row, rIdx) =>
                                                        rIdx === detIdx
                                                          ? { ...row, hargaBeli: Math.max(0, Number(e.target.value) || 0) }
                                                          : row
                                                      )
                                                    )
                                                  }
                                                />
                                              </div>
                                              <div className="col-span-3 sm:col-span-2 text-right text-[11px] font-mono tabular-nums font-bold text-slate-800 truncate" title={`Rp ${subVal.toLocaleString("id-ID")}`}>
                                                Rp {subVal.toLocaleString("id-ID")}
                                              </div>
                                              <div className="col-span-1 flex justify-end">
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    setEditingDetectionItems((prev) =>
                                                      prev.filter((_, rIdx) => rIdx !== detIdx)
                                                    )
                                                  }
                                                  className="p-1 text-slate-500 hover:text-rose-600 cursor-pointer"
                                                  title="Hapus produk ini"
                                                  aria-label="Hapus produk ini"
                                                >
                                                  <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                              </div>
                                            </div>
                                          );
                                        })}
                                      </div>

                                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setEditingDetectionItems((prev) => [
                                                ...prev,
                                                {
                                                  id: `det-${Date.now()}-${prev.length}-${Math.random().toString(36).slice(2, 6)}`,
                                                  catalogId: "",
                                                  namaProduk: "",
                                                  qty: 1,
                                                  hargaBeli: 0,
                                                },
                                              ])
                                            }
                                            className="px-2 py-1 text-[11px] font-bold bg-white border border-slate-300 hover:border-slate-900 text-slate-800 rounded-sm flex items-center gap-1 cursor-pointer"
                                          >
                                            <Plus className="w-3 h-3 text-indigo-600" /> Tambah Produk
                                          </button>
                                          {hasManualOverride && (
                                            <button
                                              type="button"
                                              onClick={() => handleResetDetectionToAuto(draft.id)}
                                              className="px-2 py-1 text-[11px] font-semibold bg-white border border-slate-300 hover:border-slate-900 text-slate-700 rounded-sm flex items-center gap-1 cursor-pointer"
                                              title="Kembalikan ke deteksi otomatis dari teks Nama Produk"
                                            >
                                              <RefreshCcw className="w-3 h-3" /> Deteksi Auto
                                            </button>
                                          )}
                                        </div>
                                        <div className="flex items-center gap-2 ml-auto">
                                          <span className="text-xs font-bold text-slate-900 font-mono tabular-nums">
                                            Total: Rp{" "}
                                            {editingDetectionItems
                                              .reduce(
                                                (sum, it) =>
                                                  sum +
                                                  Math.round(
                                                    (Number(it.hargaBeli) || 0) * Math.max(1, Number(it.qty) || 1)
                                                  ),
                                                0
                                              )
                                              .toLocaleString("id-ID")}
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => handleApplyDetectionItems(draft.id)}
                                            className="px-2.5 py-1 text-[11px] font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-sm flex items-center gap-1 cursor-pointer"
                                          >
                                            <Check className="w-3 h-3" /> Terapkan
                                          </button>
                                        </div>
                                      </div>
                                    </div>
                                  )}
                                  <textarea 
                                    rows={2}
                                    placeholder="Tulis nama & variasi produk, pisahkan baris jika > 1 produk"
                                    className="w-full bg-white border-2 border-slate-300 py-2 px-3 text-xs sm:text-sm font-semibold text-slate-900 rounded-sm focus:border-indigo-600 outline-none resize-none transition-colors" 
                                    value={draft.namaProduk} 
                                    onChange={(e) => handleUpdateDraftDS(draft.id, "namaProduk", e.target.value)} 
                                  />
                                </div>

                                {/* Row 5: Financial Metrics (4 Kolom, Flat Inputs) */}
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                                  <div className="space-y-1">
                                    <label className="text-xs font-bold text-slate-700 block">Qty</label>
                                    <input 
                                      type="number" 
                                      className="w-full bg-slate-50 border-2 border-slate-300 h-10 px-3 text-xs sm:text-sm font-bold text-center text-slate-900 rounded-sm focus:border-indigo-600 focus:bg-white outline-none transition-colors tabular-nums" 
                                      value={draft.qty} 
                                      onChange={(e) => handleUpdateDraftDS(draft.id, "qty", e.target.value === "" ? "" : Number(e.target.value))} 
                                    />
                                  </div>
                                  <div className="space-y-1">
                                    <label className="text-xs font-bold text-slate-700 block">HPP / Qty (Rp)</label>
                                    <input 
                                      type="number" 
                                      className="w-full bg-white border-2 border-slate-300 h-10 px-3 text-xs sm:text-sm font-mono tabular-nums font-bold text-right text-slate-900 rounded-sm focus:border-indigo-600 outline-none transition-colors" 
                                      value={draft.hpp || ""} 
                                      placeholder="0"
                                      onChange={(e) => handleUpdateDraftDS(draft.id, "hpp", Number(e.target.value))} 
                                    />
                                  </div>
                                  <div className="space-y-1">
                                    <label className="text-xs font-bold text-slate-700 block">Ongkir Cust (Rp)</label>
                                    <input 
                                      type="number" 
                                      className="w-full bg-white border-2 border-slate-300 h-10 px-3 text-xs sm:text-sm font-mono tabular-nums font-bold text-right text-slate-900 rounded-sm focus:border-indigo-600 outline-none transition-colors" 
                                      value={draft.ongkosKirim || ""} 
                                      placeholder="0"
                                      onChange={(e) => handleUpdateDraftDS(draft.id, "ongkosKirim", Number(e.target.value))} 
                                    />
                                  </div>
                                  <div className="space-y-1">
                                    <label className="text-xs font-bold text-indigo-700 block">Total Jual (Net)</label>
                                    <input 
                                      type="number" 
                                      className="w-full bg-white border-2 border-indigo-400 h-10 px-3 text-xs sm:text-sm font-mono tabular-nums font-black text-right text-indigo-900 rounded-sm focus:border-indigo-600 outline-none transition-colors" 
                                      value={draft.totalPenjualan || ""} 
                                      placeholder="0"
                                      onChange={(e) => handleUpdateDraftDS(draft.id, "totalPenjualan", Number(e.target.value))} 
                                    />
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* Card Footer: Ringkasan Total HPP, Persentase Laba thd HPP, Estimasi Laba DS */}
                            <div className="px-4 py-3 flex flex-wrap justify-between items-center gap-2 border-t-2 border-slate-200 bg-slate-50">
                              <div className="flex flex-col gap-0.5">
                                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                                  <span className="text-xs font-bold text-slate-800">Estimasi Laba DS</span>
                                  <span className="text-[11px] font-semibold text-slate-500 font-mono tabular-nums">
                                    Total HPP: Rp {totalHppCard.toLocaleString("id-ID")}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[11px] font-semibold text-slate-600">
                                    Laba thd HPP:{" "}
                                    <span
                                      className={`font-mono tabular-nums font-black ${
                                        pctLabaCard === null
                                          ? "text-slate-400"
                                          : pctLabaCard < 0
                                          ? "text-rose-700"
                                          : pctLabaCard < 25
                                          ? "text-amber-700"
                                          : "text-emerald-700"
                                      }`}
                                    >
                                      {pctLabaCard !== null
                                        ? `${pctLabaCard > 0 ? "+" : ""}${pctLabaCard.toFixed(1)}%`
                                        : "-"}
                                    </span>
                                  </span>
                                  {pctLabaCard !== null && (
                                    <span
                                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded-sm ${
                                        pctLabaCard < 0
                                          ? "bg-rose-600 text-white"
                                          : pctLabaCard < 25
                                          ? "bg-amber-300 text-slate-950"
                                          : "bg-emerald-600 text-white"
                                      }`}
                                    >
                                      {pctLabaCard < 0 ? "Rugi" : pctLabaCard < 25 ? "Tipis" : "Sehat"}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div className={`px-3 py-1 border-2 font-mono tabular-nums text-xs sm:text-sm font-black rounded-sm ${autoLaba >= 0 ? "bg-emerald-50 border-emerald-700 text-emerald-950" : "bg-rose-50 border-rose-700 text-rose-950"}`}>
                                Rp {autoLaba.toLocaleString("id-ID")}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* PRODUCT FORM MODAL */}
          {isProductModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm overflow-y-auto">
              <div className="bg-white border-4 border-slate-900 w-full max-w-md my-8 relative shadow-[16px_16px_0px_0px_#0f172a] flex flex-col overflow-hidden max-h-[90vh]">
                <div className="p-6 border-b-4 border-slate-900 bg-slate-50 flex items-center justify-between">
                  <h2 className="text-xl font-black text-slate-900 flex items-center gap-2 uppercase tracking-widest leading-none">
                    {editProductId ? (
                      <Pencil className="w-5 h-5" />
                    ) : (
                      <Plus className="w-5 h-5" />
                    )}
                    {editProductId ? "Edit Barang" : "Tambah Barang"}
                  </h2>
                  <button
                    onClick={handleCancelEdit}
                    className="p-1 border-2 border-slate-900 hover:bg-slate-100 transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="overflow-y-auto p-6 flex flex-col gap-6">
                  <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="space-y-1">
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none">
                        Kode Barang
                      </label>
                      <input
                        type="text"
                        required
                        value={kodeBarang}
                        onChange={(e) => setKodeBarang(e.target.value)}
                        className="w-full px-4 py-3 bg-white border-2 border-slate-900 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 text-sm font-black uppercase tracking-tight"
                        placeholder="e.g. SL-IDOL-ROZE"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none">
                        Nama Barang
                      </label>
                      <input
                        type="text"
                        required
                        value={namaBarang}
                        onChange={(e) => setNamaBarang(e.target.value)}
                        className="w-full px-4 py-3 bg-white border-2 border-slate-900 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 text-sm font-black tracking-tight"
                        placeholder="e.g. Ocean Blue Series"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none">
                        Group Name (Seri Master)
                      </label>
                      <input
                        type="text"
                        value={groupName}
                        onChange={(e) => setGroupName(e.target.value)}
                        className="w-full px-4 py-3 bg-white border-2 border-slate-900 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 text-sm font-black uppercase tracking-tight"
                        placeholder="e.g. Avenue, Macaron"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-4">
                      <div className="space-y-1">
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none">
                          Warna
                        </label>
                        <input
                          type="text"
                          value={color}
                          onChange={(e) => setColor(e.target.value)}
                          className="w-full px-4 py-3 bg-white border-2 border-slate-900 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 text-sm font-bold uppercase tracking-tight"
                          placeholder="BLUE"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none">
                          BC
                        </label>
                        <input
                          type="text"
                          value={bc}
                          onChange={(e) => setBc(e.target.value)}
                          className="w-full px-4 py-3 bg-white border-2 border-slate-900 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 text-sm font-mono font-bold"
                          placeholder="8.6"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none">
                          Air %
                        </label>
                        <input
                          type="text"
                          value={kadarAir}
                          onChange={(e) => setKadarAir(e.target.value)}
                          className="w-full px-4 py-3 bg-white border-2 border-slate-900 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 text-sm font-mono font-bold"
                          placeholder="42"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none">
                          Harga Beli
                        </label>
                        <input
                          type="number"
                          required
                          min="0"
                          value={hargaBeli}
                          onChange={(e) => setHargaBeli(e.target.value)}
                          className="w-full px-4 py-3 bg-white border-2 border-slate-900 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 text-sm font-black font-mono"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none">
                          Supplier
                        </label>
                        <input
                          type="text"
                          required
                          value={supplier}
                          onChange={(e) => setSupplier(e.target.value)}
                          className="w-full px-4 py-3 bg-white border-2 border-slate-900 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 text-sm font-black uppercase tracking-tight"
                          placeholder="e.g. Supplier Utama"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-4">
                      <div className="space-y-1">
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none">
                          Stok Awal
                        </label>
                        <input
                          type="number"
                          required
                          min="0"
                          value={stokAwal}
                          onChange={(e) => setStokAwal(e.target.value)}
                          className="w-full px-4 py-3 bg-white border-2 border-slate-900 font-black font-mono shadow-[3px_3px_0px_0px_#0f172a]"
                        />
                      </div>
                    </div>

                    <div className="pt-6 border-t-2 border-slate-900 flex gap-4">
                      <button
                        type="submit"
                        className="flex-1 py-4 bg-indigo-600 text-white font-black uppercase tracking-widest text-xs border-2 border-slate-900 shadow-[6px_6px_0px_0px_#0f172a] hover:translate-y-[2px] hover:translate-x-[2px] hover:shadow-[4px_4px_0px_0px_#0f172a] active:translate-y-[4px] active:translate-x-[4px] active:shadow-none transition-all"
                      >
                        {editProductId ? "Update Barang" : "Simpan Barang"}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          )}

          {/* SALE EDIT MODAL */}
          {isSaleModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm overflow-y-auto">
              <div className="bg-white border-4 border-slate-900 w-full max-w-md my-8 relative shadow-[16px_16px_0px_0px_#0f172a] flex flex-col overflow-hidden max-h-[90vh]">
                <div className="p-6 border-b-4 border-slate-900 bg-slate-50 flex items-center justify-between">
                  <h2 className="text-xl font-black text-slate-900 flex items-center gap-2 uppercase tracking-widest leading-none">
                    <FileText className="w-5 h-5" /> Edit Transaksi
                  </h2>
                  <button
                    onClick={() => setIsSaleModalOpen(false)}
                    className="p-1 border-2 border-slate-900 hover:bg-slate-100 transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="overflow-y-auto p-6 flex flex-col gap-6">
                  <form onSubmit={handleUpdateSaleSubmit} className="space-y-6">
                    <div className="space-y-1">
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none">
                        Channel
                      </label>
                      <input
                        type="text"
                        value={saleForm.channel || ""}
                        onChange={(e) =>
                          setSaleForm({ ...saleForm, channel: e.target.value })
                        }
                        className="w-full px-4 py-3 bg-white border-2 border-slate-900 text-sm font-black uppercase"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none">
                        No Pesanan
                      </label>
                      <input
                        type="text"
                        value={saleForm.noPesanan || ""}
                        onChange={(e) =>
                          setSaleForm({
                            ...saleForm,
                            noPesanan: e.target.value,
                          })
                        }
                        className="w-full px-4 py-3 bg-white border-2 border-slate-900 text-sm font-black uppercase"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none">
                        No Resi
                      </label>
                      <input
                        type="text"
                        value={saleForm.noResi || ""}
                        onChange={(e) =>
                          setSaleForm({ ...saleForm, noResi: e.target.value })
                        }
                        className="w-full px-4 py-3 bg-white border-2 border-slate-900 text-sm font-black uppercase"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none">
                          Qty
                        </label>
                        <input
                          type="number"
                          readOnly
                          disabled
                          value={saleForm.qty || 0}
                          className="w-full px-4 py-3 bg-slate-100 border-2 border-slate-900 text-sm font-black font-mono cursor-not-allowed"
                        />
                        <p className="text-[8px] text-slate-400 mt-1 uppercase">
                          * QTY TIDAK DAPAT DIUBAH DISINI UNTUK MENJAGA
                          INTEGRITAS STOK
                        </p>
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none">
                          Total Harga
                        </label>
                        <input
                          type="number"
                          value={saleForm.totalHarga || 0}
                          onChange={(e) =>
                            setSaleForm({
                              ...saleForm,
                              totalHarga: Number(e.target.value),
                            })
                          }
                          className="w-full px-4 py-3 bg-white border-2 border-slate-900 text-sm font-black font-mono"
                        />
                      </div>
                    </div>
                    <div className="pt-6 border-t-2 border-slate-900 flex gap-4">
                      <button
                        type="submit"
                        className="flex-1 py-4 bg-indigo-600 text-white font-black uppercase tracking-widest text-xs border-2 border-slate-900 shadow-[6px_6px_0px_0px_#0f172a] hover:translate-y-[2px] hover:translate-x-[2px] transition-all"
                      >
                        Update Transaksi
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          )}

          {/* SALE DS EDIT MODAL */}
          {isSaleDSModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm overflow-y-auto">
              <div className="bg-white border-4 border-slate-900 w-full max-w-lg my-8 relative shadow-[16px_16px_0px_0px_#0f172a] flex flex-col overflow-hidden max-h-[92vh]">
                <div className="p-6 border-b-4 border-slate-900 bg-slate-50 flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-black text-slate-900 flex items-center gap-2 uppercase tracking-widest leading-none">
                      <FileText className="w-5 h-5 text-indigo-600" /> Edit Penjualan DS
                    </h2>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-1">
                      Perbarui Data Transaksi Dropship
                    </p>
                  </div>
                  <button
                    onClick={() => setIsSaleDSModalOpen(false)}
                    className="p-1 border-2 border-slate-900 hover:bg-slate-100 transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="overflow-y-auto p-6 flex flex-col gap-4">
                  <form onSubmit={handleUpdateSaleDSSubmit} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none">
                          Tgl. Order
                        </label>
                        <input
                          type="text"
                          value={saleDSForm.tanggalOrder || ""}
                          onChange={(e) =>
                            setSaleDSForm({ ...saleDSForm, tanggalOrder: e.target.value })
                          }
                          placeholder="e.g. 2026-08-17"
                          className="w-full px-3 py-2.5 bg-white border-2 border-slate-900 text-xs font-bold"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none">
                          Kode Supplier
                        </label>
                        <input
                          type="text"
                          value={saleDSForm.kodeSupplier || ""}
                          onChange={(e) =>
                            setSaleDSForm({ ...saleDSForm, kodeSupplier: e.target.value })
                          }
                          placeholder="e.g. S-KIM / S-LINA"
                          className="w-full px-3 py-2.5 bg-white border-2 border-slate-900 text-xs font-mono font-bold uppercase text-indigo-700"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none">
                          Channel
                        </label>
                        <input
                          type="text"
                          value={saleDSForm.channel || ""}
                          onChange={(e) =>
                            setSaleDSForm({ ...saleDSForm, channel: e.target.value })
                          }
                          placeholder="e.g. SHOPEE / TIKTOK"
                          className="w-full px-3 py-2.5 bg-white border-2 border-slate-900 text-xs font-bold uppercase"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none">
                          No. Pesanan
                        </label>
                        <input
                          type="text"
                          value={saleDSForm.noPesanan || ""}
                          onChange={(e) =>
                            setSaleDSForm({ ...saleDSForm, noPesanan: e.target.value })
                          }
                          className="w-full px-3 py-2.5 bg-white border-2 border-slate-900 text-xs font-mono font-bold"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none">
                          No. Resi
                        </label>
                        <input
                          type="text"
                          value={saleDSForm.noResi || ""}
                          onChange={(e) =>
                            setSaleDSForm({ ...saleDSForm, noResi: e.target.value })
                          }
                          className="w-full px-3 py-2.5 bg-white border-2 border-slate-900 text-xs font-mono font-bold"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none">
                          Nama Pelanggan
                        </label>
                        <input
                          type="text"
                          value={saleDSForm.namaPelanggan || ""}
                          onChange={(e) =>
                            setSaleDSForm({ ...saleDSForm, namaPelanggan: e.target.value })
                          }
                          className="w-full px-3 py-2.5 bg-white border-2 border-slate-900 text-xs font-bold"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none">
                        Alamat Pelanggan
                      </label>
                      <textarea
                        rows={2}
                        value={saleDSForm.alamatPelanggan || ""}
                        onChange={(e) =>
                          setSaleDSForm({ ...saleDSForm, alamatPelanggan: e.target.value })
                        }
                        className="w-full px-3 py-2 bg-white border-2 border-slate-900 text-xs font-medium resize-none leading-relaxed"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none">
                        Nama Produk
                      </label>
                      <textarea
                        rows={2}
                        value={saleDSForm.namaProduk || ""}
                        onChange={(e) =>
                          setSaleDSForm({ ...saleDSForm, namaProduk: e.target.value })
                        }
                        className="w-full px-3 py-2 bg-white border-2 border-slate-900 text-xs font-bold leading-relaxed resize-none"
                      />
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-200">
                      <div className="space-y-1">
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none">
                          Qty
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={saleDSForm.qty ?? 1}
                          onChange={(e) => {
                            const newQty = Number(e.target.value);
                            const hpp = Number(saleDSForm.hpp) || 0;
                            const tot = Number(saleDSForm.totalPenjualan) || 0;
                            const ongkir = Number(saleDSForm.ongkosKirim) || 0;
                            setSaleDSForm({
                              ...saleDSForm,
                              qty: newQty,
                              laba: tot - hpp * newQty - ongkir,
                            });
                          }}
                          className="w-full px-3 py-2 bg-white border-2 border-slate-900 text-xs font-mono font-bold"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none">
                          HPP
                        </label>
                        <input
                          type="number"
                          value={saleDSForm.hpp ?? 0}
                          onChange={(e) => {
                            const newHpp = Number(e.target.value);
                            const qty = Number(saleDSForm.qty) || 1;
                            const tot = Number(saleDSForm.totalPenjualan) || 0;
                            const ongkir = Number(saleDSForm.ongkosKirim) || 0;
                            setSaleDSForm({
                              ...saleDSForm,
                              hpp: newHpp,
                              laba: tot - newHpp * qty - ongkir,
                            });
                          }}
                          className="w-full px-3 py-2 bg-white border-2 border-slate-900 text-xs font-mono font-bold"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none">
                          Total Penjualan
                        </label>
                        <input
                          type="number"
                          value={saleDSForm.totalPenjualan ?? 0}
                          onChange={(e) => {
                            const newTot = Number(e.target.value);
                            const qty = Number(saleDSForm.qty) || 1;
                            const hpp = Number(saleDSForm.hpp) || 0;
                            const ongkir = Number(saleDSForm.ongkosKirim) || 0;
                            setSaleDSForm({
                              ...saleDSForm,
                              totalPenjualan: newTot,
                              laba: newTot - hpp * qty - ongkir,
                            });
                          }}
                          className="w-full px-3 py-2 bg-white border-2 border-slate-900 text-xs font-mono font-bold text-indigo-700"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none">
                          Ongkir
                        </label>
                        <input
                          type="number"
                          value={saleDSForm.ongkosKirim ?? 0}
                          onChange={(e) => {
                            const newOngkir = Number(e.target.value);
                            const qty = Number(saleDSForm.qty) || 1;
                            const hpp = Number(saleDSForm.hpp) || 0;
                            const tot = Number(saleDSForm.totalPenjualan) || 0;
                            setSaleDSForm({
                              ...saleDSForm,
                              ongkosKirim: newOngkir,
                              laba: tot - hpp * qty - newOngkir,
                            });
                          }}
                          className="w-full px-3 py-2 bg-white border-2 border-slate-900 text-xs font-mono font-bold"
                        />
                      </div>
                    </div>

                    <div className="p-3 bg-emerald-50 border-2 border-emerald-300 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] font-black text-emerald-800 uppercase tracking-wider block">
                          Estimasi Laba DS:
                        </span>
                        <span className="text-[9px] text-emerald-600 font-bold">
                          Rumus: Total Penjualan - (HPP × Qty) - Ongkir
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-base font-black font-mono text-emerald-700">
                          Rp {(
                            saleDSForm.laba !== undefined && !isNaN(Number(saleDSForm.laba))
                              ? Number(saleDSForm.laba)
                              : (Number(saleDSForm.totalPenjualan) || 0) -
                                (Number(saleDSForm.hpp) || 0) * (Number(saleDSForm.qty) || 1) -
                                (Number(saleDSForm.ongkosKirim) || 0)
                          ).toLocaleString("id-ID")}
                        </span>
                      </div>
                    </div>

                    <div className="pt-4 border-t-2 border-slate-900 flex gap-3">
                      <button
                        type="button"
                        onClick={() => setIsSaleDSModalOpen(false)}
                        className="flex-1 py-3 bg-white text-slate-900 font-black uppercase tracking-widest text-xs border-2 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] hover:bg-slate-50 transition-all"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        className="flex-1 py-3 bg-indigo-600 text-white font-black uppercase tracking-widest text-xs border-2 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] hover:translate-y-[1px] hover:translate-x-[1px] transition-all"
                      >
                        Update Data DS
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          )}

          {/* INVENTORY TAB */}
          {activeTab === "stok_barang" && (
            <section className="md:col-span-12 min-h-[500px] pt-1 md:pt-8 min-w-0">
              <div className="bg-white border-2 border-slate-900 flex flex-col min-h-[500px] overflow-hidden shadow-[4px_4px_0px_0px_#0f172a] md:shadow-[8px_8px_0px_0px_#0f172a]">
                <div className="p-4 md:p-6 border-b-2 border-slate-900 flex flex-col lg:flex-row lg:items-center justify-between gap-3 md:gap-4 shrink-0 bg-slate-50">
                  <h2 className="text-base sm:text-xl font-black text-slate-900 flex items-center gap-2 uppercase tracking-wider md:tracking-widest">
                    <Package className="w-6 h-6 border-2 border-slate-900 bg-indigo-100 p-0.5 shadow-[2px_2px_0px_0px_#0f172a] shrink-0" />
                    Data Stok &amp; Barang
                  </h2>
                  <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 md:gap-3 w-full lg:w-auto">
                    {selectedProductIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setIsMultiDeleteModalOpen(true)}
                        className="min-h-[44px] md:min-h-0 md:h-10 px-4 bg-rose-600 hover:bg-rose-700 text-white font-black uppercase tracking-wider text-xs border-2 border-slate-900 shadow-[3px_3px_0px_0px_#0f172a] md:shadow-[4px_4px_0px_0px_#0f172a] active:translate-y-[2px] active:shadow-none transition-all flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4 shrink-0" /> HAPUS TERPILIH ({selectedProductIds.length})
                      </button>
                    )}
                    <div className="relative w-full sm:w-64">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="CARI KODE / NAMA..."
                        value={localSearchInventory}
                        onChange={(e) => setLocalSearchInventory(e.target.value)}
                        className="pl-10 pr-10 py-2 w-full h-11 md:h-10 bg-white border-2 border-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-xs font-bold uppercase tracking-wider shadow-[2px_2px_0px_0px_#0f172a]"
                      />
                      {localSearchInventory && (
                        <button
                          type="button"
                          onClick={() => {
                            setLocalSearchInventory("");
                            setSearchInventory("");
                          }}
                          aria-label="Hapus pencarian stok"
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-slate-900 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const text = sortedAndFilteredProducts
                          .map((p) => `${p.stokSaatIni}\t${p.kodeBarang}`)
                          .join("\n");
                        setExportStockText(text);
                        setIsExportStockModalOpen(true);
                      }}
                      className="min-h-[44px] md:min-h-0 md:h-10 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase tracking-wider text-xs border-2 border-slate-900 shadow-[3px_3px_0px_0px_#0f172a] md:shadow-[4px_4px_0px_0px_#0f172a] active:translate-y-[2px] active:shadow-none transition-all flex items-center justify-center gap-2 w-full sm:w-auto cursor-pointer"
                    >
                      <Download className="w-4 h-4 shrink-0" /> EXPORT STOK TEXT
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsSupplierExportModalOpen(true);
                      }}
                      className="min-h-[44px] md:min-h-0 md:h-10 px-4 bg-violet-600 hover:bg-violet-700 text-white font-black uppercase tracking-wider text-xs border-2 border-slate-900 shadow-[3px_3px_0px_0px_#0f172a] md:shadow-[4px_4px_0px_0px_#0f172a] active:translate-y-[2px] active:shadow-none transition-all flex items-center justify-center gap-2 w-full sm:w-auto cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4 shrink-0" /> EXPORT CUSTOM SUPPLIER
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditProductId(null);
                        handleCancelEdit();
                        setIsProductModalOpen(true);
                      }}
                      className="min-h-[44px] md:min-h-0 md:h-10 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-black uppercase tracking-wider text-xs border-2 border-slate-900 shadow-[3px_3px_0px_0px_#0f172a] md:shadow-[4px_4px_0px_0px_#0f172a] active:translate-y-[2px] active:shadow-none transition-all flex items-center justify-center gap-2 w-full sm:w-auto cursor-pointer"
                    >
                      <Plus className="w-4 h-4 shrink-0" /> TAMBAH BARANG
                    </button>
                  </div>
                </div>

                {/* Advanced Filter Panel */}
                <div className="p-4 md:p-6 bg-slate-50 border-b-2 border-slate-900 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 text-xs font-bold leading-relaxed shrink-0">
                  {/* Kondisi */}
                  <div className="space-y-1">
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none mb-1">
                      Kondisi Stok
                    </label>
                    <select
                      value={filterKondisi}
                      onChange={(e) => setFilterKondisi(e.target.value)}
                      className="w-full h-10 px-3 bg-white border-2 border-slate-900 font-bold focus:outline-none focus:ring-1 focus:ring-indigo-600"
                    >
                      <option value="all">⚡ SEMUA KONDISI</option>
                      <option value="kosong">❌ STOK KOSONG (≤ 0)</option>
                      <option value="menipis">⚠️ STOK MENIPIS (1 - 2)</option>
                      <option value="aman">✅ STOK AMAN (&gt; 2)</option>
                      <option value="terlaris">🔥 TERLARIS (TERJUAL ≥ 10)</option>
                    </select>
                  </div>

                  {/* Supplier */}
                  <div className="space-y-1 relative">
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none mb-1">
                      Supplier
                    </label>
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setIsSupplierDropdownOpen(!isSupplierDropdownOpen)}
                        className="w-full h-10 px-3 bg-white border-2 border-slate-900 font-bold focus:outline-none focus:ring-1 focus:ring-indigo-600 flex items-center justify-between cursor-pointer text-left uppercase text-xs shadow-sm hover:bg-slate-50 transition-colors"
                      >
                        <span className="truncate pr-2">
                          {filterSuppliers.length === 0
                            ? "📦 SEMUA SUPPLIER"
                            : filterSuppliers.length === 1
                            ? `📦 ${filterSuppliers[0]}`
                            : `📦 TERPILIH (${filterSuppliers.length})`}
                        </span>
                        {isSupplierDropdownOpen ? (
                          <ChevronUp className="w-4 h-4 shrink-0 text-slate-500" />
                        ) : (
                          <ChevronDown className="w-4 h-4 shrink-0 text-slate-500" />
                        )}
                      </button>

                      {isSupplierDropdownOpen && (
                        <>
                          {/* Invisible backdrop to dismiss with tap outside */}
                          <div 
                            className="fixed inset-0 z-20 cursor-default" 
                            onClick={(e) => {
                              e.stopPropagation();
                              setIsSupplierDropdownOpen(false);
                              setSupplierSearch("");
                            }} 
                          />
                          
                          {/* Dropdown menu */}
                          <div className="absolute z-30 left-0 right-0 mt-1 bg-white border-2 border-slate-900 shadow-[3px_3px_0px_0px_#0f172a] rounded-none overflow-hidden max-h-72 flex flex-col">
                            {/* Search */}
                            <div className="p-2 border-b border-slate-200">
                              <div className="relative">
                                <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                                <input
                                  type="text"
                                  placeholder="Cari supplier..."
                                  value={supplierSearch}
                                  onChange={(e) => setSupplierSearch(e.target.value)}
                                  className="w-full text-[11px] font-bold pl-8 pr-2 py-1.5 bg-slate-50 border-2 border-slate-900 focus:outline-none focus:border-indigo-600 rounded-none uppercase"
                                />
                              </div>
                            </div>

                            {/* Actions Header */}
                            <div className="flex justify-between items-center px-3 py-1.5 bg-slate-100 text-[10px] font-black border-b border-slate-900 text-slate-600 shrink-0">
                              <button
                                type="button"
                                onClick={() => setFilterSuppliers([...uniqueSuppliers])}
                                className="hover:text-indigo-600 uppercase cursor-pointer"
                              >
                                Pilih Semua
                              </button>
                              <span>|</span>
                              <button
                                type="button"
                                onClick={() => setFilterSuppliers([])}
                                className="hover:text-rose-600 uppercase cursor-pointer"
                              >
                                Bersihkan
                              </button>
                            </div>

                            {/* Elements List */}
                            <div className="overflow-y-auto max-h-48 divide-y divide-slate-100">
                              {uniqueSuppliers.filter(sup => 
                                sup.toLowerCase().includes(supplierSearch.toLowerCase().trim())
                              ).length === 0 ? (
                                <div className="p-3 text-center text-[11px] text-slate-400 font-bold">
                                  Tidak ada supplier
                                </div>
                              ) : (
                                uniqueSuppliers
                                  .filter(sup => sup.toLowerCase().includes(supplierSearch.toLowerCase().trim()))
                                  .map((sup) => {
                                    const isChecked = filterSuppliers.includes(sup);
                                    return (
                                      <button
                                        key={sup}
                                        type="button"
                                        onClick={() => {
                                          if (isChecked) {
                                            setFilterSuppliers(filterSuppliers.filter((s) => s !== sup));
                                          } else {
                                            setFilterSuppliers([...filterSuppliers, sup]);
                                          }
                                        }}
                                        className="w-full flex items-center justify-between px-3 py-2 text-[11px] font-bold text-left hover:bg-slate-50 transition-colors uppercase outline-none"
                                      >
                                        <span className="truncate pr-2">{sup}</span>
                                        <div className={`w-4 h-4 border-2 border-slate-900 flex items-center justify-center shrink-0 ${isChecked ? "bg-indigo-600" : "bg-white"}`}>
                                          {isChecked && <Check className="w-3 h-3 text-white stroke-[4px]" />}
                                        </div>
                                      </button>
                                    );
                                  })
                              )}
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Stock values filter with operator */}
                  <div className="space-y-1 sm:col-span-1 md:col-span-2">
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest leading-none mb-1">
                      Filter Angka Stok Barang
                    </label>
                    <div className="flex gap-2">
                      <select
                        value={filterStockOperator}
                        onChange={(e) => {
                          setFilterStockOperator(e.target.value);
                          if (e.target.value === "all") setFilterStockQty("");
                        }}
                        className="w-1/2 h-10 px-3 bg-white border-2 border-slate-900 font-bold focus:outline-none focus:ring-1 focus:ring-indigo-600"
                      >
                        <option value="all">🔢 SEMUA JUMLAH</option>
                        <option value="=">= (SAMA DENGAN)</option>
                        <option value="<">&lt; (KURANG DARI)</option>
                        <option value=">">&gt; (LEBIH DARI)</option>
                        <option value="<=">&le; (KURANG / SAMA DENGAN)</option>
                        <option value=">=">&ge; (LEBIH / SAMA DENGAN)</option>
                      </select>
                      <input
                        type="number"
                        placeholder="Masukkan angka..."
                        disabled={filterStockOperator === "all"}
                        value={filterStockQty}
                        onChange={(e) => {
                          const val = e.target.value;
                          setFilterStockQty(val === "" ? "" : Number(val));
                        }}
                        className="w-1/2 h-10 px-3 bg-white border-2 border-slate-900 font-mono font-black focus:outline-none focus:ring-1 focus:ring-indigo-600 disabled:bg-slate-100 disabled:cursor-not-allowed"
                      />
                    </div>
                  </div>

                  {/* Reset All Filters Button */}
                  <div className="sm:col-span-2 md:col-span-4 flex justify-end pt-2 border-t border-slate-200 border-dashed">
                    <button
                      type="button"
                      onClick={() => {
                        setFilterKondisi("all");
                        setFilterSuppliers([]);
                        setFilterStockOperator("all");
                        setFilterStockQty("");
                        setLocalSearchInventory("");
                        setSearchInventory("");
                      }}
                      className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 font-black uppercase tracking-widest text-[10px] border-2 border-slate-900 shadow-[2px_2px_0px_0px_#0f172a] hover:translate-y-[1px] hover:translate-x-[1px] hover:shadow-[1px_1px_0px_0px_#0f172a] active:translate-y-[2px] active:translate-x-[2px] active:shadow-none transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCcw className="w-3 h-3" /> RESET SEMUA FILTER
                    </button>
                  </div>
                </div>

                <div 
                  className="flex-1 overflow-x-auto overflow-y-auto min-w-0 max-h-[600px] relative scrollbar-thin"
                  onScroll={handleInventoryScroll}
                >
                  {/* Desktop Table View */}
                  <table className="hidden md:table w-full text-left whitespace-nowrap min-w-[1200px] border-collapse table-auto">
                    <thead className="bg-slate-900 text-white sticky top-0 z-10 text-xs uppercase tracking-widest font-black">
                      <tr>
                        <th className="px-4 py-4 border-r border-slate-700 w-12 text-center bg-slate-850">
                          <input
                            type="checkbox"
                            checked={sortedAndFilteredProducts.length > 0 && sortedAndFilteredProducts.every(p => selectedProductIds.includes(p.id))}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedProductIds(sortedAndFilteredProducts.map(p => p.id));
                              } else {
                                setSelectedProductIds([]);
                              }
                            }}
                            className="w-4 h-4 rounded border-slate-300 accent-indigo-600 cursor-pointer"
                          />
                        </th>
                        <th className="px-6 py-4 text-xs font-black text-slate-100 uppercase tracking-widest text-center border-r border-slate-700 w-[140px]">
                          AKSI
                        </th>
                        <SortableHeader
                          label="Nama Barang"
                          sortKey="namaBarang"
                          sortConfig={sortConfig}
                          onSort={handleSort}
                        />
                        <SortableHeader
                          label="Stok Sekarang"
                          sortKey="stokSaatIni"
                          sortConfig={sortConfig}
                          onSort={handleSort}
                          align="center"
                          className="bg-indigo-900 border-r border-slate-700"
                        />
                        <SortableHeader
                          label="Kode Barang"
                          sortKey="kodeBarang"
                          sortConfig={sortConfig}
                          onSort={handleSort}
                        />
                        <SortableHeader
                          label="Supplier"
                          sortKey="supplier"
                          sortConfig={sortConfig}
                          onSort={handleSort}
                        />
                        <SortableHeader
                          label="Harga Beli"
                          sortKey="hargaBeli"
                          sortConfig={sortConfig}
                          onSort={handleSort}
                          align="right"
                        />
                        <SortableHeader
                          label="Stok Awal"
                          sortKey="stokAwal"
                          sortConfig={sortConfig}
                          onSort={handleSort}
                          align="center"
                        />
                        <SortableHeader
                          label="Stok Barang"
                          sortKey="stokBarang"
                          sortConfig={sortConfig}
                          onSort={handleSort}
                          align="center"
                        />
                        <SortableHeader
                          label="Terjual"
                          sortKey="terjual"
                          sortConfig={sortConfig}
                          onSort={handleSort}
                          align="center"
                        />
                        <SortableHeader
                          label="Group Name"
                          sortKey="groupName"
                          sortConfig={sortConfig}
                          onSort={handleSort}
                          align="center"
                        />
                        <SortableHeader
                          label="Warna"
                          sortKey="color"
                          sortConfig={sortConfig}
                          onSort={handleSort}
                          align="center"
                        />
                        <SortableHeader
                          label="BC"
                          sortKey="bc"
                          sortConfig={sortConfig}
                          onSort={handleSort}
                          align="center"
                        />
                        <SortableHeader
                          label="Kadar Air"
                          sortKey="kadarAir"
                          sortConfig={sortConfig}
                          onSort={handleSort}
                          align="center"
                        />
                      </tr>
                    </thead>
                    <tbody className="bg-white">
                      {sortedAndFilteredProducts.length === 0 ? (
                        <tr>
                          <td
                             className="px-6 py-4 pt-10 text-xs text-center text-slate-400 font-black uppercase tracking-widest"
                             colSpan={14}
                          >
                             Belum ada data barang.
                          </td>
                        </tr>
                      ) : (
                        <>
                          {virtualizedProducts.topSpacerHeight > 0 && (
                            <tr style={{ height: `${virtualizedProducts.topSpacerHeight}px` }}>
                              <td colSpan={14} className="p-0 border-0 h-[0px]" style={{ height: `${virtualizedProducts.topSpacerHeight}px` }} />
                            </tr>
                          )}
                          {virtualizedProducts.slice.map((p: any, idx) => {
                            const absoluteIdx = inventoryStartIndex + idx;
                            const isLowStock = p.stokSaatIni <= 0;
                            const bgColor =
                              absoluteIdx % 2 === 0 ? "bg-white" : "bg-slate-50/50";
                            return (
                              <tr
                                key={p.id}
                                className={`${bgColor} hover:bg-slate-100 transition-colors border-b border-slate-200 group`}
                              >
                                <td className="px-4 py-3 text-center border-r border-slate-200 w-12 bg-slate-50/50">
                                  <input
                                    type="checkbox"
                                    checked={selectedProductIds.includes(p.id)}
                                    onChange={(e) => {
                                      if (e.target.checked) {
                                        setSelectedProductIds((prev) => [...prev, p.id]);
                                      } else {
                                        setSelectedProductIds((prev) => prev.filter((id) => id !== p.id));
                                      }
                                    }}
                                    className="w-4 h-4 rounded border-slate-300 accent-indigo-600 cursor-pointer"
                                  />
                                </td>
                                <td className="px-3 py-3 text-center border-r border-slate-200 w-[140px]">
                                  <div className="flex items-center justify-center gap-1.5">
                                    <button
                                      onClick={() => handleEditProduct(p)}
                                      title="Edit"
                                      className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 border-2 border-transparent hover:border-slate-900 transition-all sm:opacity-80 group-hover:opacity-100 shadow-none hover:shadow-[2px_2px_0px_0px_#0f172a]"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      onClick={() => handleDuplicateProduct(p)}
                                      title="Duplicate"
                                      className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 border-2 border-transparent hover:border-slate-900 transition-all sm:opacity-80 group-hover:opacity-100 shadow-none hover:shadow-[2px_2px_0px_0px_#0f172a]"
                                    >
                                      <Copy className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      onClick={() => setProductToDelete(p)}
                                      title="Hapus"
                                      className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 border-2 border-transparent hover:border-slate-900 transition-all sm:opacity-80 group-hover:opacity-100 shadow-none hover:shadow-[2px_2px_0px_0px_#0f172a]"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                                <td className="px-6 py-4 text-sm font-bold text-slate-800 border-r border-slate-200">
                                  {p.namaBarang}
                                </td>
                                <td
                                  className={`px-6 py-4 text-sm text-center font-bold border-r border-slate-200 ${isLowStock ? "bg-rose-50 text-red-600" : p.stokDraft > 0 ? "bg-amber-50/60 text-amber-700" : "bg-indigo-50/30 text-indigo-600"}`}
                                  title={p.stokDraft > 0 ? `Stok DB: ${p.stokDb} | Antrian form: -${p.stokDraft} | Sisa live: ${p.stokSaatIni}` : undefined}
                                >
                                  <div>{p.stokSaatIni}</div>
                                  {p.stokDraft > 0 && (
                                    <div className="text-[10px] font-mono font-semibold text-amber-700/90 leading-tight mt-0.5">
                                      (-{p.stokDraft} draft)
                                    </div>
                                  )}
                                </td>
                                <td className="px-6 py-4 text-xs font-black text-slate-900 border-r border-slate-200">
                                  {p.kodeBarang}
                                </td>
                                <td className="px-6 py-4 text-xs font-medium text-slate-500 border-r border-slate-200">
                                  {p.supplier || "-"}
                                </td>
                                <td className="px-6 py-4 text-sm font-bold text-slate-700 text-right font-mono border-r border-slate-200">
                                  {(p.hargaBeli || 0).toLocaleString("id-ID")}
                                </td>
                                <td className="px-6 py-4 text-sm text-center font-mono text-slate-600 border-r border-slate-200">
                                  {p.stokAwal}
                                </td>
                                <td className="px-6 py-4 text-sm text-center font-mono text-slate-600 border-r border-slate-200 font-bold">
                                  {p.stokBarang}
                                </td>
                                <td className="px-6 py-4 text-sm text-center font-bold text-slate-600 border-r border-slate-200">
                                  {p.terjual}
                                </td>
                                <td className="px-6 py-4 text-xs font-bold font-mono text-slate-600 border-r border-slate-200 text-center">
                                  {p.groupName || "-"}
                                </td>
                                <td className="px-6 py-4 text-xs border-r border-slate-200 text-center">
                                  {p.color ? (
                                    <span className="px-2 py-1 bg-slate-900 text-white text-[10px] font-black uppercase tracking-widest italic">
                                      {p.color}
                                    </span>
                                  ) : (
                                    "-"
                                  )}
                                </td>
                                <td className="px-6 py-4 text-xs font-mono text-slate-600 border-r border-slate-200 text-center">
                                  {p.bc || "-"}
                                </td>
                                <td className="px-6 py-4 text-xs text-center font-mono text-slate-600">
                                  {p.kadarAir || "-"}
                                </td>
                              </tr>
                            );
                          })}
                          {virtualizedProducts.bottomSpacerHeight > 0 && (
                            <tr style={{ height: `${virtualizedProducts.bottomSpacerHeight}px` }}>
                              <td colSpan={14} className="p-0 border-0 h-[0px]" style={{ height: `${virtualizedProducts.bottomSpacerHeight}px` }} />
                            </tr>
                          )}
                        </>
                      )}
                    </tbody>
                  </table>

                  {/* Mobile Card View (Stok Barang) */}
                  <div className="block md:hidden p-3 space-y-3 bg-slate-50">
                    {sortedAndFilteredProducts.length === 0 ? (
                      <div className="p-10 text-center bg-white border-2 border-slate-200 rounded-lg text-xs font-black text-slate-400 uppercase tracking-widest">
                        Belum ada data barang.
                      </div>
                    ) : (
                      virtualizedProducts.slice.map((p: any) => {
                        const isLowStock = p.stokSaatIni <= 0;
                        const isChecked = selectedProductIds.includes(p.id);
                        return (
                          <div key={p.id} className="bg-white border-2 border-slate-900 shadow-[3px_3px_0px_0px_#0f172a] overflow-hidden">
                            <div className="px-3 py-2 bg-slate-50 border-b-2 border-slate-900 flex items-center justify-between gap-2">
                              <label className="flex items-center gap-2.5 min-h-[36px] cursor-pointer min-w-0">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setSelectedProductIds((prev) => [...prev, p.id]);
                                    } else {
                                      setSelectedProductIds((prev) => prev.filter((id) => id !== p.id));
                                    }
                                  }}
                                  className="w-4 h-4 accent-indigo-600 shrink-0"
                                />
                                <span className="text-[11px] font-black font-mono text-slate-900 truncate">
                                  {p.kodeBarang}
                                </span>
                              </label>
                              <span
                                className={`px-2 py-0.5 border border-slate-900 text-[11px] font-black font-mono shrink-0 ${
                                  isLowStock ? "bg-rose-100 text-rose-800" : p.stokDraft > 0 ? "bg-amber-100 text-amber-900" : "bg-indigo-100 text-indigo-900"
                                }`}
                              >
                                Stok: {p.stokSaatIni}{p.stokDraft > 0 ? ` (-${p.stokDraft})` : ""}
                              </span>
                            </div>

                            <div className="p-3 space-y-2.5">
                              <div className="flex items-start justify-between gap-2">
                                <h3 className="text-xs font-black text-slate-900 leading-snug">
                                  {p.namaBarang}
                                </h3>
                                {p.color && (
                                  <span className="px-1.5 py-0.5 bg-slate-900 text-white text-[10px] font-bold uppercase shrink-0">
                                    {p.color}
                                  </span>
                                )}
                              </div>

                              <div className="grid grid-cols-3 gap-2 text-[11px] bg-slate-50 p-2 border border-slate-200 font-mono">
                                <div>
                                  <span className="block text-[9px] font-bold text-slate-500 uppercase">Harga Beli</span>
                                  <span className="font-black text-slate-900">Rp {(p.hargaBeli || 0).toLocaleString("id-ID")}</span>
                                </div>
                                <div>
                                  <span className="block text-[9px] font-bold text-slate-500 uppercase">Masuk / Awal</span>
                                  <span className="font-bold text-slate-800">{p.stokBarang} / {p.stokAwal}</span>
                                </div>
                                <div>
                                  <span className="block text-[9px] font-bold text-slate-500 uppercase">Terjual</span>
                                  <span className="font-bold text-indigo-700">{p.terjual}</span>
                                </div>
                              </div>

                              <div className="flex items-center justify-between gap-2 pt-1">
                                <span className="text-[11px] font-bold text-slate-500 truncate">
                                  Supplier: <strong className="text-slate-800">{p.supplier || "-"}</strong>
                                </span>
                                <div className="flex items-center gap-2 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleEditProduct(p)}
                                    aria-label={`Edit ${p.namaBarang}`}
                                    className="min-w-[40px] min-h-[40px] p-2 bg-white border-2 border-slate-900 text-slate-800 hover:bg-indigo-50 flex items-center justify-center cursor-pointer"
                                  >
                                    <Pencil className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDuplicateProduct(p)}
                                    aria-label={`Duplikat ${p.namaBarang}`}
                                    className="min-w-[40px] min-h-[40px] p-2 bg-white border-2 border-slate-900 text-emerald-700 hover:bg-emerald-50 flex items-center justify-center cursor-pointer"
                                  >
                                    <Copy className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setProductToDelete(p)}
                                    aria-label={`Hapus ${p.namaBarang}`}
                                    className="min-w-[40px] min-h-[40px] p-2 bg-rose-50 border-2 border-slate-900 text-rose-700 hover:bg-rose-100 flex items-center justify-center cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
                <div className="p-3 sm:p-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-slate-500 shrink-0">
                  <span>
                    Menampilkan {sortedAndFilteredProducts.length} produk
                  </span>
                  <div className="flex gap-2">
                    <button type="button" className="min-h-[38px] px-3 py-1 border border-slate-300 rounded font-bold bg-white hover:bg-slate-50 text-slate-600 cursor-pointer">
                      Prev
                    </button>
                    <button type="button" className="min-h-[38px] px-3 py-1 border border-slate-300 rounded bg-white font-bold text-slate-900">
                      1
                    </button>
                    <button type="button" className="min-h-[38px] px-3 py-1 border border-slate-300 rounded font-bold bg-white hover:bg-slate-50 text-slate-600 cursor-pointer">
                      Next
                    </button>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* KATALOG TAB */}
          {activeTab === "katalog" && (
            <KatalogTab products={products} />
          )}

          {/* Database Penjualan TAB */}
          {activeTab === "database_penjualan" && (
            <section className="md:col-span-12 flex flex-col min-h-[500px] min-w-0">
              <div className="bg-white border-2 border-slate-900 flex flex-col flex-1 overflow-hidden shadow-[4px_4px_0px_0px_#0f172a] md:shadow-[8px_8px_0px_0px_#0f172a]">
                <div className="p-4 md:p-6 border-b-2 border-slate-900 flex flex-col md:flex-row md:items-center justify-between shrink-0 bg-slate-50 gap-3 md:gap-4">
                  <h2 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2 uppercase tracking-wider md:tracking-widest">
                    <ShoppingBag className="w-5 h-5" /> Database Penjualan
                  </h2>
                  <div className="flex gap-2 border-2 border-slate-900 p-1 bg-white shadow-[2px_2px_0px_0px_#0f172a] w-full md:w-auto">
                    <button
                      type="button"
                      onClick={() => setDatabaseSubTab("regular")}
                      className={`flex-1 md:flex-none min-h-[40px] px-3 sm:px-4 py-2 font-black uppercase text-[11px] sm:text-xs tracking-wider transition-colors cursor-pointer ${databaseSubTab === "regular" ? "bg-slate-900 text-white animate-none" : "text-slate-600 hover:bg-slate-100"}`}
                    >
                      Transaksi Regular
                    </button>
                    <button
                      type="button"
                      onClick={() => setDatabaseSubTab("dropship")}
                      className={`flex-1 md:flex-none min-h-[40px] px-3 sm:px-4 py-2 font-black uppercase text-[11px] sm:text-xs tracking-wider transition-colors cursor-pointer ${databaseSubTab === "dropship" ? "bg-slate-900 text-white animate-none" : "text-slate-600 hover:bg-slate-100"}`}
                    >
                      Transaksi Dropship (DS)
                    </button>
                  </div>
                </div>

                {/* Filter and Search Bar */}
                <div className="p-4 bg-slate-50 border-b-2 border-slate-900 flex flex-col md:flex-row gap-3 items-center justify-between shrink-0">
                  <div className="flex flex-col sm:flex-row gap-3 items-center w-full md:max-w-2xl">
                    <div className="relative w-full sm:max-w-md">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-slate-400">
                        <Search className="w-4 h-4" />
                      </span>
                      <input
                        type="text"
                        value={databaseSubTab === "regular" ? localSalesSearch : localSalesDSSearch}
                        onChange={(e) => {
                          if (databaseSubTab === "regular") {
                            setLocalSalesSearch(e.target.value);
                          } else {
                            setLocalSalesDSSearch(e.target.value);
                          }
                        }}
                        placeholder={
                          databaseSubTab === "regular"
                            ? "Cari No. Pesanan, Kode, Nama Barang, Resi, Kurir..."
                            : "Cari No. Pesanan, Produk, Resi, Pelanggan, Supplier..."
                        }
                        className="w-full pl-9 pr-4 py-2 bg-white border-2 border-slate-900 font-bold text-xs placeholder-slate-400 focus:outline-none focus:bg-slate-50 transition-colors"
                      />
                      {(databaseSubTab === "regular" ? localSalesSearch : localSalesDSSearch) && (
                        <button
                          onClick={() => {
                            if (databaseSubTab === "regular") {
                              setLocalSalesSearch("");
                              setSalesSearch("");
                            } else {
                              setLocalSalesDSSearch("");
                              setSalesDSSearch("");
                            }
                          }}
                          className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-900"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                  
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-black uppercase text-slate-700 tracking-wider">Tampilkan:</span>
                    <div className="flex border-2 border-slate-900 divide-x-2 divide-slate-900 bg-white shadow-[2px_2px_0px_0px_#0f172a] text-xs font-black">
                      {([50, 100, 500, "all"] as const).map((limit) => {
                        const isSelected =
                          databaseSubTab === "regular"
                            ? salesLimit === limit
                            : salesDSLimit === limit;
                        return (
                          <button
                            key={limit}
                            onClick={() => {
                              if (databaseSubTab === "regular") {
                                setSalesLimit(limit);
                              } else {
                                setSalesDSLimit(limit);
                              }
                            }}
                            className={`px-3 py-1.5 uppercase transition-colors ${
                              isSelected
                                ? "bg-slate-900 text-white"
                                : "text-slate-700 hover:bg-slate-100"
                            }`}
                          >
                            {limit === "all" ? "Semua" : limit}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {databaseSubTab === "regular" ? (
                  <div 
                    className="flex-1 overflow-x-auto overflow-y-auto min-w-0 max-h-[600px] relative scrollbar-thin"
                    onScroll={handleSalesScroll}
                  >
                    {/* Table View (Hidden on mobile) */}
                    <div className="hidden md:block overflow-x-auto overflow-y-auto">
                      <table className="w-full text-left whitespace-nowrap min-w-[1600px] border-collapse table-auto">
                        <thead className="bg-slate-900 text-white sticky top-0 z-10 text-[9px] uppercase tracking-widest font-black">
                          <tr>
                            <th className="px-3 py-4 border-r border-slate-700">Tgl. Order</th>
                            <th className="px-3 py-4 border-r border-slate-700">Channel</th>
                            <th className="px-3 py-4 border-r border-slate-700">No. Pesanan / Alamat</th>
                            <th className="px-3 py-4 border-r border-slate-700">No Resi</th>
                            <th className="px-3 py-4 border-r border-slate-700">Nama Ekspedisi</th>
                            <th className="px-3 py-4 border-r border-slate-700">Jenis Barang</th>
                            <th className="px-3 py-4 border-r border-slate-700 text-center">Qty</th>
                            <th className="px-3 py-4 border-r border-slate-700 text-right">Total Penjualan</th>
                            <th className="px-3 py-4 border-r border-slate-700">Kode Barang</th>
                            <th className="px-3 py-4 border-r border-slate-700 text-right">HPP</th>
                            <th className="px-3 py-4 border-r border-slate-700 text-center">Stok Saat ini</th>
                            <th className="px-3 py-4 border-r border-slate-700 text-right">Total HPP</th>
                            <th className="px-3 py-4 border-r border-slate-700 text-right">Laba</th>
                            <th className="px-3 py-4 text-center">Aksi</th>
                          </tr>
                        </thead>
                      <tbody className="bg-white">
                        {filteredSales.length === 0 ? (
                          <tr>
                            <td
                              className="px-6 py-4 pt-10 text-sm text-center text-slate-500"
                              colSpan={14}
                            >
                              {sales.length === 0
                                ? "Belum ada transaksi penjualan."
                                : "Tidak ada transaksi penjualan yang cocok dengan pencarian."}
                            </td>
                          </tr>
                        ) : (
                          <>
                            {virtualizedSales.topSpacerHeight > 0 && (
                              <tr style={{ height: `${virtualizedSales.topSpacerHeight}px` }}>
                                <td colSpan={14} className="p-0 border-0 h-[0px]" style={{ height: `${virtualizedSales.topSpacerHeight}px` }} />
                              </tr>
                            )}
                            {virtualizedSales.slice.map((s: any, idx) => {
                              const absoluteIdx = salesStartIndex + idx;
                              const bgColor =
                                absoluteIdx % 2 === 0 ? "bg-white" : "bg-slate-50/50";
                              return (
                                <tr
                                  key={s.id || idx}
                                  className={`${bgColor} hover:bg-slate-100 transition-colors border-b border-slate-200 group`}
                                >
                                  <td className="px-3 pt-3 text-[11px] font-medium text-slate-800 border-r border-slate-200 align-top">
                                    {s.tanggalOrder ||
                                      (s.tanggal
                                        ? new Date(
                                            s.tanggal.seconds ? s.tanggal.seconds * 1000 : s.tanggal,
                                          ).toLocaleDateString("id-ID")
                                        : "-")}
                                  </td>
                                  <td className="px-3 pt-3 text-[11px] font-medium text-slate-800 border-r border-slate-200 align-top">
                                    {s.channel || "-"}
                                  </td>
                                  <td
                                    className="px-3 pt-3 text-[11px] font-medium text-slate-800 border-r border-slate-200 truncate max-w-[150px] align-top"
                                    title={s.noPesanan}
                                  >
                                    {s.noPesanan || "-"}
                                  </td>
                                  <td className="px-3 pt-3 text-[11px] font-mono text-slate-500 border-r border-slate-200 align-top">
                                    {s.noResi || "-"}
                                  </td>
                                  <td className="px-3 pt-3 text-[11px] font-medium text-slate-800 border-r border-slate-200 align-top">
                                    {s.namaEkspedisi || "-"}
                                  </td>
                                  
                                  {/* Multi-item columns with p-0 to let them align perfectly */}
                                  <td className="p-0 border-r border-slate-200 align-top">
                                    <div className="flex flex-col w-full">
                                      {s.items.map((item: any, i: number) => (
                                        <div key={item.id || i} className="h-9 px-3 flex items-center border-b border-slate-100 last:border-0 w-full text-[11px] font-bold text-slate-900 truncate" title={item.namaBarang}>
                                          {item.namaBarang}
                                        </div>
                                      ))}
                                    </div>
                                  </td>
                                  <td className="p-0 border-r border-slate-200 align-top">
                                    <div className="flex flex-col w-full items-center">
                                      {s.items.map((item: any, i: number) => (
                                        <div key={item.id || i} className="h-9 px-2 flex items-center justify-center border-b border-slate-100 last:border-0 w-full text-[11px] font-bold text-slate-900">
                                          {item.qty}
                                        </div>
                                      ))}
                                      {s.items.length > 1 && (
                                        <div className="text-[10px] text-indigo-600 font-extrabold py-1 border-t-2 border-dashed border-slate-300 w-full text-center bg-slate-50/50">
                                          {s.qty}
                                        </div>
                                      )}
                                    </div>
                                  </td>
                                  <td className="p-0 border-r border-slate-200 align-top">
                                    <div className="flex flex-col w-full items-end">
                                      {s.items.map((item: any, i: number) => (
                                        <div key={item.id || i} className="h-9 px-3 flex items-center justify-end border-b border-slate-100 last:border-0 w-full text-[11px] font-medium text-slate-500">
                                          {item.totalHarga.toLocaleString("id-ID")}
                                        </div>
                                      ))}
                                      {s.items.length > 1 && (
                                        <div className="text-[11px] text-indigo-600 font-extrabold py-1 border-t-2 border-dashed border-slate-300 w-full text-right pr-3 bg-slate-50/50">
                                          Rp {s.totalHarga.toLocaleString("id-ID")}
                                        </div>
                                      )}
                                    </div>
                                  </td>
                                  <td className="p-0 border-r border-slate-200 align-top">
                                    <div className="flex flex-col w-full">
                                      {s.items.map((item: any, i: number) => (
                                        <div key={item.id || i} className="h-9 px-3 flex items-center border-b border-slate-100 last:border-0 w-full text-[11px] font-mono text-slate-500 truncate" title={item.kodeBarang}>
                                          {item.kodeBarang || "-"}
                                        </div>
                                      ))}
                                    </div>
                                  </td>
                                  <td className="p-0 border-r border-slate-200 align-top">
                                    <div className="flex flex-col w-full items-end">
                                      {s.items.map((item: any, i: number) => (
                                        <div key={item.id || i} className="h-9 px-3 flex items-center justify-end border-b border-slate-100 last:border-0 w-full text-[11px] font-mono text-slate-500">
                                          {item.hpp.toLocaleString("id-ID")}
                                        </div>
                                      ))}
                                    </div>
                                  </td>
                                  <td className="p-0 border-r border-slate-200 align-top">
                                    <div className="flex flex-col w-full items-center">
                                      {s.items.map((item: any, i: number) => {
                                        const prod = products.find(p => p.id === item.productId || (p.kodeBarang && p.kodeBarang === item.kodeBarang));
                                        const stock = prod ? (productStockMap[prod.id || ""] ?? (prod.kodeBarang ? productStockMap[prod.kodeBarang.trim().toLowerCase()] : undefined) ?? prod.stokAwal) : "-";
                                        return (
                                          <div key={item.id || i} className="h-9 px-2 flex items-center justify-center border-b border-slate-100 last:border-0 w-full text-[11px] text-slate-600 font-black">
                                            {stock}
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </td>
                                  <td className="p-0 border-r border-slate-200 align-top">
                                    <div className="flex flex-col w-full items-end">
                                      {s.items.map((item: any, i: number) => (
                                        <div key={item.id || i} className="h-9 px-3 flex items-center justify-end border-b border-slate-100 last:border-0 w-full text-[11px] font-mono text-slate-500">
                                          {item.totalHpp.toLocaleString("id-ID")}
                                        </div>
                                      ))}
                                      {s.items.length > 1 && (
                                        <div className="text-[11px] text-indigo-600 font-extrabold py-1 border-t-2 border-dashed border-slate-300 w-full text-right pr-3 bg-slate-50/50">
                                          Rp {s.totalHpp.toLocaleString("id-ID")}
                                        </div>
                                      )}
                                    </div>
                                  </td>
                                  <td className="p-0 border-r border-slate-200 align-top">
                                    <div className="flex flex-col w-full items-end">
                                      {s.items.map((item: any, i: number) => (
                                        <div key={item.id || i} className={`h-9 px-3 flex items-center justify-end border-b border-slate-100 last:border-0 w-full text-[11px] font-black ${item.laba > 0 ? "text-green-700" : "text-slate-900"}`}>
                                          {item.laba.toLocaleString("id-ID")}
                                        </div>
                                      ))}
                                      {s.items.length > 1 && (
                                        <div className={`text-[11px] font-black py-1 border-t-2 border-dashed border-slate-300 w-full text-right pr-3 bg-slate-50/50 ${s.laba > 0 ? "text-green-700" : "text-slate-900"}`}>
                                          Rp {s.laba.toLocaleString("id-ID")}
                                        </div>
                                      )}
                                    </div>
                                  </td>
                                  <td className="p-0 align-top">
                                    <div className="flex flex-col w-full items-center justify-center">
                                      {s.items.map((item: any, i: number) => (
                                        <div key={item.id || i} className="h-9 px-2 flex items-center justify-center border-b border-slate-100 last:border-0 w-full gap-1">
                                          <button
                                            onClick={() => handleEditSale(item.originalSale)}
                                            className="p-1 text-slate-400 hover:text-indigo-600 hover:bg-white border border-transparent hover:border-slate-900 shadow-none transition-all"
                                            title="Edit Item Ini"
                                          >
                                            <Pencil className="w-3.5 h-3.5" />
                                          </button>
                                          <button
                                            onClick={() => {
                                              console.log("Setting sale to delete:", item.originalSale);
                                              setSaleToDelete(item.originalSale);
                                            }}
                                            className="p-1 text-slate-400 hover:text-rose-600 hover:bg-white border border-transparent hover:border-slate-900 shadow-none transition-all pointer-events-auto"
                                            title="Hapus Item Ini"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </div>
                                      ))}
                                      {s.items.length > 1 ? (
                                        <div className="p-1 w-full border-t-2 border-dashed border-slate-300 bg-slate-50/50 flex flex-col items-center">
                                          <button
                                            onClick={() => setGroupToDelete(s)}
                                            className="w-full flex items-center justify-center gap-1 py-1 px-1.5 bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 hover:border-slate-900 rounded text-[9px] font-black uppercase tracking-wider transition-all shadow-none"
                                            title="Hapus Seluruh Paket/Grup Pesanan Ini (Semua Item)"
                                          >
                                            <Trash2 className="w-3 h-3" />
                                            Hapus Paket ({s.items.length})
                                          </button>
                                        </div>
                                      ) : (
                                        <div className="text-[9px] font-extrabold py-0.5 border-t border-dashed border-slate-200 w-full text-center text-slate-400 bg-slate-50/30 leading-tight">
                                          1 Item
                                        </div>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                            {virtualizedSales.bottomSpacerHeight > 0 && (
                              <tr style={{ height: `${virtualizedSales.bottomSpacerHeight}px` }}>
                                <td colSpan={14} className="p-0 border-0 h-[0px]" style={{ height: `${virtualizedSales.bottomSpacerHeight}px` }} />
                              </tr>
                            )}
                          </>
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Card View (Regular) */}
                  <div className="block md:hidden p-4 space-y-4 bg-slate-50">
                     {filteredSales.length === 0 && (
                       <div className="text-center p-12 bg-white border-2 border-slate-200 rounded-xl flex flex-col items-center justify-center gap-3">
                         <Database className="w-8 h-8 text-slate-200" />
                         <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Data Tidak Ditemukan</p>
                       </div>
                     )}
                     {virtualizedSales.slice.map((s: any, idx) => (
                       <div key={s.id || idx} className="bg-white border-2 border-slate-900 overflow-hidden shadow-[4px_4px_0px_0px_#0f172a] active:translate-y-[-1px] transition-all">
                          <div className="bg-slate-50 p-3 border-b-2 border-slate-900 flex justify-between items-center">
                             <div className="flex flex-col">
                               <span className="text-[10px] font-black uppercase tracking-widest text-indigo-600">
                                 {s.tanggalOrder || (s.tanggal ? new Date(s.tanggal.seconds ? s.tanggal.seconds * 1000 : s.tanggal).toLocaleDateString("id-ID") : "-")}
                               </span>
                               <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">{s.channel || "NO CHANNEL"}</span>
                             </div>
                             <div className="flex items-center gap-2">
                               <span className="text-[9px] font-black uppercase tracking-widest text-indigo-600 bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded">
                                 {s.items.length} Barang
                               </span>
                               <button
                                 onClick={(e) => {
                                   e.stopPropagation();
                                   setGroupToDelete(s);
                                 }}
                                 className="flex items-center gap-1 px-2 py-0.5 bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-300 hover:border-slate-900 rounded text-[9px] font-black uppercase tracking-wider transition-all shadow-none"
                                 title="Hapus Seluruh Paket Pesanan"
                               >
                                 <Trash2 className="w-3 h-3" />
                                 Hapus Paket
                               </button>
                             </div>
                          </div>
                          <div className="p-4 space-y-4">
                             <div className="space-y-3">
                               {s.items.map((item: any, itemIdx: number) => (
                                 <div key={item.id || itemIdx} className="flex justify-between items-start gap-4 pb-3 border-b border-dashed border-slate-100 last:border-0 last:pb-0">
                                   <div className="flex-1 space-y-1">
                                      <h3 className="text-xs font-bold text-slate-900 uppercase leading-snug">{item.namaBarang}</h3>
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="text-[9px] font-mono text-slate-500 uppercase tracking-tighter bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">SKU: {item.kodeBarang || "-"}</span>
                                        <span className="text-[9px] font-black text-slate-700 uppercase bg-slate-200 px-1.5 py-0.5 rounded">Qty: {item.qty}</span>
                                        <span className="text-[9px] font-medium text-slate-400">HPP: Rp {item.hpp.toLocaleString("id-ID")}</span>
                                      </div>
                                   </div>
                                   <div className="text-right shrink-0">
                                      <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Subtotal</div>
                                      <div className="text-xs font-bold text-indigo-600">Rp {item.totalHarga.toLocaleString("id-ID")}</div>
                                      <div className="text-[9px] text-emerald-600 font-bold">Laba: Rp {item.laba.toLocaleString("id-ID")}</div>
                                      <div className="flex items-center justify-end gap-2 mt-2">
                                        <button type="button" onClick={(e) => { e.stopPropagation(); handleEditSale(item.originalSale); }} className="min-w-[40px] min-h-[40px] p-2 bg-white border border-slate-300 hover:border-slate-900 rounded transition-all flex items-center justify-center cursor-pointer" title="Edit Item" aria-label={`Edit ${item.namaBarang}`}><Pencil className="w-4 h-4 text-slate-700" /></button>
                                        <button type="button" onClick={(e) => { e.stopPropagation(); setSaleToDelete(item.originalSale); }} className="min-w-[40px] min-h-[40px] p-2 bg-rose-50 border border-rose-200 hover:border-rose-900 rounded transition-all flex items-center justify-center cursor-pointer" title="Hapus Item" aria-label={`Hapus ${item.namaBarang}`}><Trash2 className="w-4 h-4 text-rose-600" /></button>
                                      </div>
                                   </div>
                                 </div>
                               ))}
                             </div>

                             <div className="grid grid-cols-2 gap-4 pt-3 border-t-2 border-slate-900">
                                <div className="space-y-1">
                                   <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">No. Resi / Paket</p>
                                   <p className="text-[11px] font-black text-slate-800 font-mono truncate">{s.noResi || "-"}</p>
                                   <p className="text-[10px] font-bold text-slate-500 uppercase">{s.namaEkspedisi || "-"}</p>
                                   <p className="text-[10px] font-medium text-slate-500">No. Pesanan: {s.noPesanan || "-"}</p>
                                </div>
                                <div className="text-right space-y-1">
                                   <p className="text-[9px] font-black text-indigo-600 uppercase tracking-widest font-display">Total Transaksi</p>
                                   <p className="text-base font-black text-indigo-600 leading-none">Rp {s.totalHarga.toLocaleString("id-ID")}</p>
                                   <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest pt-1">Total Profit (Laba)</p>
                                   <p className={`text-xs font-black font-mono ${s.laba > 0 ? "text-emerald-600" : s.laba < 0 ? "text-rose-600" : "text-slate-900"}`}>
                                     Rp {s.laba.toLocaleString("id-ID")}
                                   </p>
                                   <p className="text-[9px] font-bold text-slate-400 uppercase">Total Qty: {s.qty}</p>
                                </div>
                             </div>
                          </div>
                       </div>
                     ))}
                    </div>
                  </div>
                ) : (
                  <div 
                    className="flex-1 overflow-y-auto min-w-0 max-h-[600px] relative scrollbar-thin overflow-x-hidden"
                    onScroll={handleSalesDSScroll}
                  >
                    {/* Desktop View Dropship */}
                    <div className="hidden xl:block overflow-x-auto">
                      <table className="w-full text-left whitespace-nowrap min-w-[1600px] border-collapse table-auto text-xs font-bold text-slate-700">
                        <thead className="bg-[#0f172a] text-white sticky top-0 z-10 text-[9px] uppercase tracking-widest font-black">
                          <tr>
                            <th className="px-3 py-4 border-r border-slate-700">Tgl. Order</th>
                            <th className="px-3 py-4 border-r border-slate-700">Kode Supplier</th>
                            <th className="px-3 py-4 border-r border-slate-700">Channel</th>
                            <th className="px-3 py-4 border-r border-slate-700">No. Pesanan</th>
                            <th className="px-3 py-4 border-r border-slate-700">No Resi</th>
                            <th className="px-3 py-4 border-r border-slate-700">Pelanggan</th>
                            <th className="px-3 py-4 border-r border-slate-700">Alamat Pelanggan</th>
                            <th className="px-3 py-4 border-r border-slate-700">Nama Produk</th>
                            <th className="px-3 py-4 border-r border-slate-700 text-center w-12">Qty</th>
                            <th className="px-3 py-4 border-r border-slate-700 text-right w-24">HPP</th>
                            <th className="px-3 py-4 border-r border-slate-700 text-right w-32">Total Penjualan</th>
                            <th className="px-3 py-4 border-r border-slate-700 text-right w-24">Ongkir</th>
                            <th className="px-3 py-4 text-right w-28 bg-slate-800">Laba DS</th>
                            <th className="px-3 py-4 text-center w-24">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="bg-white">
                          {filteredSalesDS.length === 0 ? (
                            <tr>
                              <td className="px-6 py-12 text-sm text-center text-slate-500" colSpan={14}>
                                {salesDS.length === 0 ? "Belum ada transaksi penjualan dropship (DS) tersimpan." : "Tidak ada transaksi dropship yang cocok dengan pencarian."}
                              </td>
                            </tr>
                          ) : (
                            <>
                              {virtualizedSalesDS.topSpacerHeight > 0 && (
                                <tr style={{ height: `${virtualizedSalesDS.topSpacerHeight}px` }}>
                                  <td colSpan={14} className="p-0 border-0 h-[0px]" style={{ height: `${virtualizedSalesDS.topSpacerHeight}px` }} />
                                </tr>
                              )}
                              {virtualizedSalesDS.slice.map((s, idx) => {
                                const absoluteIdx = salesDSStartIndex + idx;
                                const bgColor = absoluteIdx % 2 === 0 ? "bg-white" : "bg-slate-50/50";
                                return (
                                  <tr key={s.id || idx} className={`${bgColor} hover:bg-slate-100 transition-colors border-b border-slate-200 group`}>
                                    <td className="px-3 py-4 text-[11px] font-medium text-slate-800 border-r border-slate-200">{s.tanggalOrder || "-"}</td>
                                    <td className="px-3 py-4 text-[11px] font-mono font-medium text-indigo-700 border-r border-slate-200">{s.kodeSupplier || "-"}</td>
                                    <td className="px-3 py-4 text-[11px] font-medium text-slate-800 border-r border-slate-200">{s.channel || "-"}</td>
                                    <td className="px-3 py-4 text-[11px] font-mono text-slate-700 border-r border-slate-200 truncate max-w-[150px]">{s.noPesanan || "-"}</td>
                                    <td className="px-3 py-4 text-[11px] font-mono text-slate-500 border-r border-slate-200 truncate max-w-[150px]">{s.noResi || "-"}</td>
                                    <td className="px-3 py-4 text-[11px] font-medium text-slate-800 border-r border-slate-200">{s.namaPelanggan || "-"}</td>
                                    <td className="px-3 py-4 text-[11px] font-medium text-slate-500 border-r border-slate-200 whitespace-pre-wrap max-w-[200px] leading-relaxed">{s.alamatPelanggan || "-"}</td>
                                    <td className="px-3 py-4 text-[11px] font-bold text-slate-900 border-r border-slate-200 whitespace-pre-wrap max-w-[220px] leading-relaxed">{s.namaProduk}</td>
                                    <td className="px-3 py-4 text-[11px] text-center font-bold text-slate-900 border-r border-slate-200">{s.qty}</td>
                                    <td className="px-3 py-4 text-[11px] text-right font-mono text-slate-500 border-r border-slate-200">{(s.hpp || 0).toLocaleString("id-ID")}</td>
                                    <td className="px-3 py-4 text-[11px] text-right font-bold text-indigo-600 border-r border-slate-200">{(s.totalPenjualan || 0).toLocaleString("id-ID")}</td>
                                    <td className="px-3 py-4 text-[11px] text-right font-mono text-slate-500 border-r border-slate-200">{(s.ongkosKirim || 0).toLocaleString("id-ID")}</td>
                                    <td className="px-3 py-4 text-[11px] text-right font-bold font-mono text-emerald-600 border-r border-slate-200 bg-emerald-50/25">{(s.laba || 0).toLocaleString("id-ID")}</td>
                                    <td className="px-3 py-4 text-center">
                                      <div className="flex items-center justify-center gap-1">
                                        <button
                                          onClick={() => handleEditSaleDS(s)}
                                          className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-slate-50 border border-transparent hover:border-slate-300 transition-all shadow-none"
                                          title="Edit Transaksi DS"
                                        >
                                          <Pencil className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          onClick={() => prepareExportTextForDS(s)}
                                          className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-slate-50 border border-transparent hover:border-slate-300 transition-all shadow-none"
                                          title="Export / Salin Format Order Dropship Ini"
                                        >
                                          <Copy className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          onClick={() => setSaleDSToDelete(s)}
                                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-50 border border-transparent hover:border-slate-300 transition-all shadow-none"
                                          title="Hapus Transaksi DS"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                              {virtualizedSalesDS.bottomSpacerHeight > 0 && (
                                <tr style={{ height: `${virtualizedSalesDS.bottomSpacerHeight}px` }}>
                                  <td colSpan={14} className="p-0 border-0 h-[0px]" style={{ height: `${virtualizedSalesDS.bottomSpacerHeight}px` }} />
                                </tr>
                              )}
                            </>
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile & Tablet Card View Dropship (1 col phone -> 2 col tablet/laptop) */}
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:hidden p-3 sm:p-4 gap-4 bg-slate-50">
                       {filteredSalesDS.length === 0 && (
                         <div className="md:col-span-2 text-center p-12 bg-white border-2 border-slate-200 rounded-xl flex flex-col items-center justify-center gap-3">
                           <ShoppingBag className="w-8 h-8 text-slate-200" />
                           <p className="text-xs font-black text-slate-400 uppercase tracking-widest">DS Tidak Ditemukan</p>
                         </div>
                       )}
                       {virtualizedSalesDS.slice.map((s, idx) => (
                         <div key={s.id || idx} className="bg-white border-2 border-slate-900 overflow-hidden shadow-[4px_4px_0px_0px_#0f172a] transition-all flex flex-col justify-between">
                            <div className="bg-slate-50 p-3 border-b-2 border-slate-900 flex justify-between items-center gap-2">
                               <div className="flex flex-col min-w-0">
                                 <span className="text-[11px] font-black uppercase tracking-wider text-indigo-600">{s.tanggalOrder} • DS</span>
                                 <span className="text-[10px] font-bold text-indigo-700 font-mono uppercase truncate">Supplier: {s.kodeSupplier || "-"}</span>
                               </div>
                               <div className="flex items-center gap-2 shrink-0">
                                 <button
                                   type="button"
                                   onClick={(e) => {
                                     e.stopPropagation();
                                     handleEditSaleDS(s);
                                   }}
                                   className="min-w-[40px] min-h-[40px] p-2 bg-white border-2 border-slate-900 shadow-[2px_2px_0px_0px_#000] active:shadow-none hover:bg-slate-100 transition-all flex items-center justify-center cursor-pointer"
                                   title="Edit Transaksi DS"
                                   aria-label="Edit Transaksi DS"
                                 >
                                   <Pencil className="w-4 h-4 text-slate-800" />
                                 </button>
                                 <button
                                   type="button"
                                   onClick={(e) => {
                                     e.stopPropagation();
                                     prepareExportTextForDS(s);
                                   }}
                                   className="min-w-[40px] min-h-[40px] p-2 bg-indigo-50 border-2 border-slate-900 shadow-[2px_2px_0px_0px_#000] active:shadow-none hover:bg-indigo-100 transition-all flex items-center justify-center cursor-pointer"
                                   title="Export / Salin Format Order Dropship Ini"
                                   aria-label="Salin Format Order DS"
                                 >
                                   <Copy className="w-4 h-4 text-indigo-600" />
                                 </button>
                                 <button type="button" onClick={() => setSaleDSToDelete(s)} className="min-w-[40px] min-h-[40px] p-2 bg-rose-50 border-2 border-slate-900 shadow-[2px_2px_0px_0px_#000] active:shadow-none hover:bg-rose-100 transition-all flex items-center justify-center cursor-pointer" title="Hapus Transaksi DS" aria-label="Hapus Transaksi DS"><Trash2 className="w-4 h-4 text-rose-600" /></button>
                               </div>
                            </div>
                            <div className="p-4 space-y-4">
                               <div className="space-y-1">
                                  <h3 className="text-sm font-black text-slate-900 uppercase leading-snug whitespace-pre-wrap">{s.namaProduk}</h3>
                                  <div className="flex items-center gap-2">
                                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-tight bg-slate-100 px-2 py-0.5 rounded border border-slate-200">No. Pesanan: {s.noPesanan || "-"}</span>
                                    <span className="text-[10px] font-black text-slate-700 bg-slate-200 px-2 py-0.5 rounded">Qty: {s.qty}</span>
                                  </div>
                               </div>

                               <div className="grid grid-cols-2 gap-4">
                                 <div className="space-y-1">
                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Pelanggan</p>
                                    <p className="text-[11px] font-black text-slate-800 leading-tight">{s.namaPelanggan || "-"}</p>
                                    <p className="text-[10px] text-slate-500 font-medium line-clamp-1 italic">{s.alamatPelanggan || "-"}</p>
                                 </div>
                                 <div className="text-right space-y-1">
                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">No. Resi</p>
                                    <p className="text-[11px] font-black text-slate-800 font-mono">{s.noResi || "-"}</p>
                                    <p className="text-[10px] font-bold text-slate-500 uppercase">{s.channel || "Direct"}</p>
                                 </div>
                               </div>

                               <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-100 mt-2">
                                  <div className="space-y-1">
                                     <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Keuangan</p>
                                     <div className="flex flex-col gap-0.5">
                                       <span className="text-[10px] font-bold text-slate-600">HPP: Rp {(s.hpp || 0).toLocaleString("id-ID")}</span>
                                       <span className="text-[10px] font-bold text-slate-600">Ongkir: Rp {(s.ongkosKirim || 0).toLocaleString("id-ID")}</span>
                                     </div>
                                  </div>
                                  <div className="text-right self-end">
                                     <div className="text-[10px] font-black text-emerald-600 uppercase tracking-widest leading-none mb-1">Profit DS</div>
                                     <div className="text-lg font-black text-emerald-600 leading-none">Rp {(s.laba || 0).toLocaleString("id-ID")}</div>
                                     <div className="text-[10px] font-bold text-slate-400 mt-1 uppercase">Bruto: Rp {(s.totalPenjualan || 0).toLocaleString("id-ID")}</div>
                                  </div>
                               </div>
                            </div>
                         </div>
                       ))}
                    </div>
                  </div>
                )}

                {/* Pagination Footer */}
                <div className="p-4 bg-slate-50 border-t-2 border-slate-900 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-black uppercase shrink-0">
                  <span className="text-slate-700 tracking-wider">
                    {(() => {
                      const limit = databaseSubTab === "regular" ? salesLimit : salesDSLimit;
                      const page = databaseSubTab === "regular" ? salesPage : salesDSPage;
                      const total = databaseSubTab === "regular" ? filteredSales.length : filteredSalesDS.length;
                      
                      if (total === 0) return "Tidak ada data tampil";
                      if (limit === "all") return `Menampilkan semua ${total.toLocaleString("id-ID")} data`;
                      
                      const start = (page - 1) * limit + 1;
                      const end = Math.min(page * limit, total);
                      return `Menampilkan ${start}-${end} dari ${total.toLocaleString("id-ID")} data`;
                    })()}
                  </span>
                  
                  {((databaseSubTab === "regular" ? salesLimit : salesDSLimit) !== "all") && (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          if (databaseSubTab === "regular") {
                            setSalesPage(prev => Math.max(1, prev - 1));
                          } else {
                            setSalesDSPage(prev => Math.max(1, prev - 1));
                          }
                        }}
                        disabled={
                          databaseSubTab === "regular" ? salesPage === 1 : salesDSPage === 1
                        }
                        className="px-3 py-1.5 border-2 border-slate-900 bg-white hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed shadow-[2px_2px_0px_0px_#0f172a] hover:translate-y-[1px] hover:translate-x-[1px] hover:shadow-[1px_1px_0px_0px_#0f172a] active:translate-y-[2px] active:translate-x-[2px] active:shadow-none transition-all"
                      >
                        Sebelumnya
                      </button>
                      
                      <button
                        onClick={() => {
                          if (databaseSubTab === "regular") {
                            const maxPage = Math.ceil(filteredSales.length / (salesLimit as number));
                            setSalesPage(prev => Math.min(maxPage, prev + 1));
                          } else {
                            const maxPage = Math.ceil(filteredSalesDS.length / (salesDSLimit as number));
                            setSalesDSPage(prev => Math.min(maxPage, prev + 1));
                          }
                        }}
                        disabled={
                          databaseSubTab === "regular"
                            ? salesPage >= Math.ceil(filteredSales.length / (salesLimit as number)) || filteredSales.length === 0
                            : salesDSPage >= Math.ceil(filteredSalesDS.length / (salesDSLimit as number)) || filteredSalesDS.length === 0
                        }
                        className="px-3 py-1.5 border-2 border-slate-900 bg-white hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed shadow-[2px_2px_0px_0px_#0f172a] hover:translate-y-[1px] hover:translate-x-[1px] hover:shadow-[1px_1px_0px_0px_#0f172a] active:translate-y-[2px] active:translate-x-[2px] active:shadow-none transition-all"
                      >
                        Berikutnya
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* Database Barang Masuk TAB */}
          {activeTab === "barang_masuk" && (
            <section className="md:col-span-12 flex flex-col min-h-[500px] min-w-0">
              <div className="bg-white border-2 border-slate-900 flex flex-col flex-1 overflow-hidden shadow-[4px_4px_0px_0px_#0f172a] md:shadow-[8px_8px_0px_0px_#0f172a]">
                <div className="p-4 md:p-6 border-b-2 border-slate-900 flex flex-col md:flex-row md:items-center justify-between shrink-0 bg-slate-50 gap-3 md:gap-4">
                  <h2 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2 uppercase tracking-wider md:tracking-widest">
                    <ArrowDown className="w-5 h-5" /> Database Barang Masuk
                  </h2>
                  <div className="flex flex-col sm:flex-row flex-wrap gap-2.5 md:gap-4 w-full md:w-auto">
                    <button
                      type="button"
                      onClick={() => setIsIncomingTextModalOpen(true)}
                      className="min-h-[44px] w-full sm:w-auto px-4 md:px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase tracking-wider text-xs border-2 border-slate-900 shadow-[3px_3px_0px_0px_#0f172a] md:shadow-[4px_4px_0px_0px_#0f172a] active:translate-y-[2px] active:shadow-none transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" /> TAMBAH VIA TEKS
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsIncomingModalOpen(true)}
                      className="min-h-[44px] w-full sm:w-auto px-4 md:px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-black uppercase tracking-wider text-xs border-2 border-slate-900 shadow-[3px_3px_0px_0px_#0f172a] md:shadow-[4px_4px_0px_0px_#0f172a] active:translate-y-[2px] active:shadow-none transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" /> TAMBAH DATA MASUK
                    </button>
                  </div>
                </div>

                {/* Filter and Search Bar for Incoming Goods */}
                <div className="p-4 bg-slate-50 border-b-2 border-slate-900 flex flex-col sm:flex-row gap-3 items-center justify-between shrink-0">
                  <div className="relative w-full sm:max-w-md">
                    <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-slate-400">
                      <Search className="w-4 h-4" />
                    </span>
                    <input
                      type="text"
                      value={localIncomingSearch}
                      onChange={(e) => setLocalIncomingSearch(e.target.value)}
                      placeholder="Cari Kode Barang, Nama Barang, Supplier..."
                      className="w-full pl-9 pr-4 py-2 bg-white border-2 border-slate-900 font-bold text-xs placeholder-slate-400 focus:outline-none focus:bg-slate-50 transition-colors"
                    />
                    {localIncomingSearch && (
                      <button
                        onClick={() => {
                          setLocalIncomingSearch("");
                          setIncomingSearch("");
                        }}
                        className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-900"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-black uppercase text-slate-700 tracking-wider">Tampilkan:</span>
                    <div className="flex border-2 border-slate-900 divide-x-2 divide-slate-900 bg-white shadow-[2px_2px_0px_0px_#0f172a] text-xs font-black">
                      {([50, 100, 500, "all"] as const).map((limit) => {
                        const isSelected = incomingLimit === limit;
                        return (
                          <button
                            key={limit}
                            onClick={() => setIncomingLimit(limit)}
                            className={`px-3 py-1.5 uppercase transition-colors ${
                              isSelected
                                ? "bg-slate-900 text-white"
                                : "text-slate-700 hover:bg-slate-100"
                            }`}
                          >
                            {limit === "all" ? "Semua" : limit}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div 
                  className="flex-1 overflow-x-auto overflow-y-auto min-w-0 max-h-[600px] relative scrollbar-thin"
                  onScroll={handleIncomingScroll}
                >
                  {/* Desktop Table View */}
                  <table className="hidden md:table w-full text-left whitespace-nowrap min-w-[1000px] border-collapse table-auto">
                    <thead className="bg-slate-900 text-white sticky top-0 z-10 text-[10px] uppercase tracking-widest font-black">
                      <tr>
                        <th className="px-6 py-4 border-r border-slate-700">
                          Tgl. Input
                        </th>
                        <th className="px-6 py-4 border-r border-slate-700">
                          Kode Barang
                        </th>
                        <th className="px-6 py-4 border-r border-slate-700">
                          Nama Barang
                        </th>
                        <th className="px-6 py-4 border-r border-slate-700">
                          Supplier
                        </th>
                        <th className="px-6 py-4 border-r border-slate-700 text-center">
                          Qty Masuk
                        </th>
                        <th className="px-6 py-4 text-center">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white">
                      {filteredIncomingGoods.length === 0 ? (
                        <tr>
                          <td
                            className="px-6 py-4 pt-10 text-sm text-center text-slate-500"
                            colSpan={6}
                          >
                            {incomingGoods.length === 0
                              ? "Belum ada data barang masuk."
                              : "Tidak ada data barang masuk yang cocok dengan pencarian."}
                          </td>
                        </tr>
                      ) : (
                        <>
                          {virtualizedIncomingGoods.topSpacerHeight > 0 && (
                            <tr style={{ height: `${virtualizedIncomingGoods.topSpacerHeight}px` }}>
                              <td colSpan={6} className="p-0 border-0 h-[0px]" style={{ height: `${virtualizedIncomingGoods.topSpacerHeight}px` }} />
                            </tr>
                          )}
                          {virtualizedIncomingGoods.slice.map((g, idx) => {
                            const absoluteIdx = incomingStartIndex + idx;
                            const bgColor =
                              absoluteIdx % 2 === 0 ? "bg-white" : "bg-slate-50/50";
                            return (
                              <tr
                                key={g.id || idx}
                                className={`${bgColor} hover:bg-slate-100 transition-colors border-b border-slate-200 group`}
                              >
                                <td className="px-6 py-4 text-xs font-medium text-slate-800 border-r border-slate-200">
                                  {g.tanggal
                                    ? new Date(
                                        g.tanggal.seconds ? g.tanggal.seconds * 1000 : g.tanggal,
                                      ).toLocaleDateString("id-ID", {
                                        day: "2-digit",
                                        month: "2-digit",
                                        year: "numeric",
                                        hour: "2-digit",
                                        minute: "2-digit",
                                      })
                                    : "-"}
                                </td>
                                <td className="px-6 py-4 text-xs font-mono text-slate-500 border-r border-slate-200">
                                  {g.kodeBarang}
                                </td>
                                <td className="px-6 py-4 text-sm font-bold text-slate-900 border-r border-slate-200">
                                  {g.namaBarang}
                                </td>
                                <td className="px-6 py-4 text-xs font-medium text-slate-500 border-r border-slate-200">
                                  {g.supplier || "-"}
                                </td>
                                <td className="px-6 py-4 text-sm text-center font-black text-indigo-700 border-r border-slate-200">
                                  {g.qty}
                                </td>
                                <td className="px-6 py-4 text-center">
                                  <div className="flex items-center justify-center gap-1">
                                    <button
                                      onClick={() => handleEditIncomingClick(g)}
                                      className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-white border-2 border-transparent hover:border-slate-900 shadow-none transition-all group-hover:opacity-100"
                                      title="Edit Data Barang Masuk"
                                    >
                                      <Pencil className="w-4 h-4" />
                                    </button>
                                    <button
                                      onClick={() => setIncomingToDelete(g)}
                                      className="p-2 text-slate-400 hover:text-rose-600 hover:bg-white border-2 border-transparent hover:border-slate-900 shadow-none transition-all group-hover:opacity-100"
                                      title="Hapus Data Barang Masuk"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                          {virtualizedIncomingGoods.bottomSpacerHeight > 0 && (
                            <tr style={{ height: `${virtualizedIncomingGoods.bottomSpacerHeight}px` }}>
                              <td colSpan={6} className="p-0 border-0 h-[0px]" style={{ height: `${virtualizedIncomingGoods.bottomSpacerHeight}px` }} />
                            </tr>
                          )}
                        </>
                      )}
                    </tbody>
                  </table>

                  {/* Mobile Card View (Barang Masuk) */}
                  <div className="block md:hidden p-3 space-y-3 bg-slate-50">
                    {filteredIncomingGoods.length === 0 ? (
                      <div className="p-10 text-center bg-white border-2 border-slate-200 rounded-lg text-xs font-bold text-slate-500">
                        {incomingGoods.length === 0
                          ? "Belum ada data barang masuk."
                          : "Tidak ada data barang masuk yang cocok dengan pencarian."}
                      </div>
                    ) : (
                      virtualizedIncomingGoods.slice.map((g, idx) => (
                        <div key={g.id || idx} className="bg-white border-2 border-slate-900 shadow-[3px_3px_0px_0px_#0f172a] overflow-hidden">
                          <div className="px-3 py-2 bg-slate-50 border-b-2 border-slate-900 flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-slate-600 font-mono">
                              {g.tanggal
                                ? new Date(
                                    g.tanggal.seconds ? g.tanggal.seconds * 1000 : g.tanggal,
                                  ).toLocaleDateString("id-ID", {
                                    day: "2-digit",
                                    month: "2-digit",
                                    year: "numeric",
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })
                                : "-"}
                            </span>
                            <span className="px-2 py-0.5 bg-indigo-100 border border-slate-900 text-indigo-900 font-black font-mono text-xs">
                              +{g.qty} Qty
                            </span>
                          </div>
                          <div className="p-3 flex items-center justify-between gap-3">
                            <div className="min-w-0 space-y-1">
                              <h3 className="text-xs font-black text-slate-900 leading-snug">{g.namaBarang}</h3>
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-slate-600">
                                <span className="bg-slate-100 px-1.5 py-0.5 border border-slate-300 font-bold">{g.kodeBarang}</span>
                                <span>Supplier: <strong className="text-slate-800">{g.supplier || "-"}</strong></span>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleEditIncomingClick(g)}
                                aria-label={`Edit barang masuk ${g.namaBarang}`}
                                className="min-w-[40px] min-h-[40px] p-2 bg-white border-2 border-slate-900 text-slate-800 hover:bg-indigo-50 flex items-center justify-center cursor-pointer"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setIncomingToDelete(g)}
                                aria-label={`Hapus barang masuk ${g.namaBarang}`}
                                className="min-w-[40px] min-h-[40px] p-2 bg-rose-50 border-2 border-slate-900 text-rose-700 hover:bg-rose-100 flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Pagination Footer */}
                <div className="p-4 bg-slate-50 border-t-2 border-slate-900 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-black uppercase shrink-0">
                  <span className="text-slate-700 tracking-wider">
                    {(() => {
                      const limit = incomingLimit;
                      const page = incomingPage;
                      const total = filteredIncomingGoods.length;
                      
                      if (total === 0) return "Tidak ada data tampil";
                      if (limit === "all") return `Menampilkan semua ${total.toLocaleString("id-ID")} data`;
                      
                      const start = (page - 1) * limit + 1;
                      const end = Math.min(page * limit, total);
                      return `Menampilkan ${start}-${end} dari ${total.toLocaleString("id-ID")} data`;
                    })()}
                  </span>
                  
                  {(incomingLimit !== "all") && (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setIncomingPage(prev => Math.max(1, prev - 1))}
                        disabled={incomingPage === 1}
                        className="px-3 py-1.5 border-2 border-slate-900 bg-white hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed shadow-[2px_2px_0px_0px_#0f172a] hover:translate-y-[1px] hover:translate-x-[1px] hover:shadow-[1px_1px_0px_0px_#0f172a] active:translate-y-[2px] active:translate-x-[2px] active:shadow-none transition-all"
                      >
                        Sebelumnya
                      </button>
                      
                      <button
                        onClick={() => {
                          const maxPage = Math.ceil(filteredIncomingGoods.length / (incomingLimit as number));
                          setIncomingPage(prev => Math.min(maxPage, prev + 1));
                        }}
                        disabled={
                          incomingPage >= Math.ceil(filteredIncomingGoods.length / (incomingLimit as number)) || filteredIncomingGoods.length === 0
                        }
                        className="px-3 py-1.5 border-2 border-slate-900 bg-white hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed shadow-[2px_2px_0px_0px_#0f172a] hover:translate-y-[1px] hover:translate-x-[1px] hover:shadow-[1px_1px_0px_0px_#0f172a] active:translate-y-[2px] active:translate-x-[2px] active:shadow-none transition-all"
                      >
                        Berikutnya
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* Iklan (Advertisement Expenditures) TAB */}
          {activeTab === "iklan" && (
            <section className="md:col-span-12 flex flex-col min-h-[500px] min-w-0">
              <div className="bg-white border-2 md:border-4 border-slate-900 flex flex-col flex-1 overflow-hidden shadow-[4px_4px_0px_0px_#0f172a] md:shadow-[12px_12px_0px_0px_#0f172a]">
                
                {/* Section Header */}
                <div className="p-4 md:p-6 border-b-2 md:border-b-4 border-slate-900 bg-slate-50 flex flex-col lg:flex-row lg:items-center justify-between shrink-0 gap-3 md:gap-4">
                  <div>
                    <h2 className="text-lg sm:text-xl md:text-2xl font-black text-slate-900 flex items-center gap-2 uppercase tracking-wider md:tracking-widest leading-tight font-sans">
                      <Megaphone className="w-7 h-7 md:w-8 md:h-8 border-2 border-slate-900 bg-white p-1 shadow-[2px_2px_0px_0px_#0f172a] shrink-0" />
                      Database Pengeluaran Iklan
                    </h2>
                    <p className="text-[11px] md:text-xs font-bold uppercase text-slate-500 tracking-wide mt-1 leading-relaxed">
                      Menampilkan semua data pengeluaran iklan yang tersimpan di database.
                    </p>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2.5 md:gap-3 w-full lg:w-auto">
                    <div className="relative group w-full sm:w-64">
                      <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-slate-900 transition-colors" />
                      <input
                        type="text"
                        placeholder="Cari Tanggal / No Pesanan..."
                        value={searchIklanQuery}
                        onChange={(e) => setSearchIklanQuery(e.target.value)}
                        className="pl-10 pr-4 py-2.5 min-h-[44px] bg-white border-2 border-slate-900 font-bold text-xs uppercase tracking-wider shadow-[2px_2px_0px_0px_#0f172a] md:shadow-[4px_4px_0px_0px_#0f172a] focus:outline-none transition-all w-full"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setFilterDuplicateIklanOnly((prev) => !prev)}
                      className={`min-h-[44px] px-4 py-2.5 border-2 border-slate-900 font-black uppercase tracking-wider text-xs shadow-[2px_2px_0px_0px_#0f172a] md:shadow-[4px_4px_0px_0px_#0f172a] active:translate-y-[2px] active:shadow-none transition-all flex items-center justify-center gap-2 cursor-pointer ${
                        filterDuplicateIklanOnly
                          ? "bg-amber-400 text-slate-950 ring-2 ring-amber-500"
                          : duplicateIklanMap.size > 0
                            ? "bg-amber-100 hover:bg-amber-200 text-amber-950"
                            : "bg-white hover:bg-slate-100 text-slate-700"
                      }`}
                      title={duplicateIklanMap.size > 0 ? `${duplicateIklanMap.size} No. Pesanan ganda terdeteksi` : "Tidak ada No. Pesanan ganda"}
                    >
                      <AlertTriangle className={`w-4 h-4 ${duplicateIklanMap.size > 0 ? "text-amber-700" : "text-slate-400"}`} />
                      <span>
                        {filterDuplicateIklanOnly
                          ? `HANYA DUPLIKAT (${duplicateIklanMap.size})`
                          : `CEK DUPLIKAT (${duplicateIklanMap.size})`}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenIklanModal()}
                      className="min-h-[44px] px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase tracking-wider text-xs border-2 border-slate-900 shadow-[2px_2px_0px_0px_#0f172a] md:shadow-[4px_4px_0px_0px_#0f172a] active:translate-y-[2px] active:shadow-none transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" /> TAMBAH IKLAN
                    </button>
                  </div>
                </div>

                {/* Duplicate Notification Banner */}
                {duplicateIklanMap.size > 0 && (
                  <div className="bg-amber-50 border-b-2 border-amber-300 px-6 py-3.5 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded bg-amber-200 border border-amber-400 flex items-center justify-center shrink-0">
                        <AlertTriangle className="w-4 h-4 text-amber-900" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-black text-amber-950 uppercase tracking-wide">
                            Terdeteksi {duplicateIklanMap.size} No. Pesanan Ganda ({totalDuplicateIklanEntries} Baris Data)
                          </span>
                          <span className="px-2 py-0.5 bg-amber-200 border border-amber-400 text-amber-950 text-[10px] font-black rounded">
                            POTENSI DOUBLE INPUT
                          </span>
                        </div>
                        <p className="text-amber-800 text-[11px] mt-0.5">
                          Periksa baris bertanda kuning di bawah untuk menghindari pencatatan pengeluaran iklan ganda.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setFilterDuplicateIklanOnly((prev) => !prev)}
                        className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 border-2 border-slate-900 text-slate-950 font-black text-[10px] uppercase tracking-wider shadow-[2px_2px_0px_0px_#0f172a] transition-all"
                      >
                        {filterDuplicateIklanOnly ? "TAMPILKAN SEMUA DATA" : "FILTER HANYA DUPLIKAT"}
                      </button>
                    </div>
                  </div>
                )}

                {filterDuplicateIklanOnly && duplicateIklanMap.size === 0 && (
                  <div className="bg-emerald-50 border-b-2 border-emerald-300 px-6 py-3.5 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span className="font-bold text-emerald-900">
                        Sempurna! Tidak ditemukan No. Pesanan yang sama / ganda di database iklan.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFilterDuplicateIklanOnly(false)}
                      className="px-3 py-1 bg-white border border-emerald-500 text-emerald-800 text-[10px] uppercase font-black"
                    >
                      Kembali ke Semua Data
                    </button>
                  </div>
                )}

                {/* List / Table View */}
                <div className="flex-1 overflow-auto min-h-[400px]">
                  {(() => {
                    const sortedFiltered = iklanList
                      .slice()
                      .sort((a, b) => {
                        const da = parseToDate(a.tanggal) || new Date(0);
                        const db = parseToDate(b.tanggal) || new Date(0);
                        return db.getTime() - da.getTime();
                      })
                      .filter(iklan => {
                        if (filterDuplicateIklanOnly) {
                          const np = (iklan.noPesanan || "").trim().toLowerCase();
                          if (!np || !duplicateIklanMap.has(np)) return false;
                        }
                        const q = searchIklanQuery.toLowerCase();
                        return (
                          iklan.tanggal.toLowerCase().includes(q) ||
                          (iklan.noPesanan && iklan.noPesanan.toLowerCase().includes(q))
                        );
                      });
                    
                    const displayList = (showFullIklan || filterDuplicateIklanOnly) ? sortedFiltered : sortedFiltered.slice(0, 5);

                    return (
                      <>
                        {/* Desktop Table */}
                        <table className="hidden md:table w-full text-left whitespace-nowrap min-w-[800px] border-collapse table-auto text-xs">
                          <thead className="bg-slate-900 text-white sticky top-0 z-10 font-black uppercase text-[10px] tracking-widest border-b-2 border-slate-950">
                            <tr>
                              <th className="px-6 py-4 border-r border-slate-700 text-center w-16">#</th>
                              <th className="px-6 py-4 border-r border-slate-700">Tanggal</th>
                              <th className="px-6 py-4 border-r border-slate-700 text-right">Total Pembayaran</th>
                              <th className="px-6 py-4 border-r border-slate-700">No. Pesanan</th>
                              <th className="px-6 py-4 text-center w-24">Aksi</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y-2 divide-slate-100 bg-white">
                            {displayList.map((iklan, index) => {
                              const normNoPesanan = (iklan.noPesanan || "").trim().toLowerCase();
                              const duplicateItems = normNoPesanan && normNoPesanan !== "-" ? duplicateIklanMap.get(normNoPesanan) : undefined;
                              const isDuplicate = !!duplicateItems && duplicateItems.length > 1;

                              return (
                                <tr
                                  key={iklan.id}
                                  className={`transition-colors group ${
                                    isDuplicate
                                      ? "bg-amber-50/70 hover:bg-amber-100/70"
                                      : "hover:bg-slate-50"
                                  }`}
                                >
                                  <td className={`px-6 py-4 border-r border-slate-100 text-center font-mono font-bold ${
                                    isDuplicate ? "bg-amber-100/60 text-amber-900" : "text-slate-400 bg-slate-50/50"
                                  }`}>
                                    <div className="flex items-center justify-center gap-1">
                                      {isDuplicate && <span className="text-amber-600 text-xs" title="Data Duplikat">⚠️</span>}
                                      <span>{index + 1}</span>
                                    </div>
                                  </td>
                                  <td className="px-6 py-4 border-r border-slate-100 font-bold text-slate-900">
                                    {iklan.tanggal}
                                  </td>
                                  <td className="px-6 py-4 border-r border-slate-100 text-right font-mono font-black text-emerald-700 text-sm">
                                    Rp {iklan.totalPembayaran.toLocaleString("id-ID")}
                                  </td>
                                  <td className="px-6 py-4 border-r border-slate-100 font-mono text-slate-500">
                                    {iklan.noPesanan ? (
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <span className={`font-mono ${isDuplicate ? "font-black text-amber-950" : "text-slate-700"}`}>
                                          {iklan.noPesanan}
                                        </span>
                                        {isDuplicate && (
                                          <button
                                            type="button"
                                            onClick={() => setSearchIklanQuery(iklan.noPesanan)}
                                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black bg-amber-200 hover:bg-amber-300 text-amber-950 border border-amber-400 transition-colors cursor-pointer"
                                            title={`No. Pesanan ini muncul ${duplicateItems.length} kali di database. Klik untuk memfilter No. Pesanan ini.`}
                                          >
                                            <AlertTriangle className="w-3 h-3 text-amber-700" />
                                            GANDA ({duplicateItems.length}x)
                                          </button>
                                        )}
                                      </div>
                                    ) : (
                                      <span className="text-slate-400">-</span>
                                    )}
                                  </td>
                                  <td className="px-6 py-4 text-center">
                                    <div className="flex items-center justify-center gap-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                                      <button
                                        type="button"
                                        onClick={() => handleOpenIklanModal(iklan)}
                                        className="p-2 bg-indigo-50 text-indigo-600 border-2 border-indigo-200 rounded hover:bg-indigo-600 hover:text-white hover:border-indigo-600 transition-all cursor-pointer"
                                        title="Edit"
                                        aria-label="Edit pengeluaran iklan"
                                      >
                                        <Pencil className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setIklanToDelete(iklan)}
                                        className="p-2 bg-rose-50 text-rose-600 border-2 border-rose-200 rounded hover:bg-rose-600 hover:text-white hover:border-rose-600 transition-all cursor-pointer"
                                        title="Hapus"
                                        aria-label="Hapus pengeluaran iklan"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                            {sortedFiltered.length > 5 && !filterDuplicateIklanOnly && (
                              <tr>
                                <td colSpan={5} className="p-0">
                                  <button
                                    type="button"
                                    onClick={() => setShowFullIklan(!showFullIklan)}
                                    className="w-full py-4 bg-slate-50 hover:bg-slate-100 text-slate-600 font-black uppercase text-[10px] tracking-[0.2em] flex items-center justify-center gap-3 transition-colors border-t border-slate-200 cursor-pointer"
                                  >
                                    {showFullIklan ? (
                                      <>
                                        <ChevronUp className="w-4 h-4" /> SEMBUNYIKAN DATA LAMA
                                      </>
                                    ) : (
                                      <>
                                        <ChevronDown className="w-4 h-4" /> TAMPILKAN SEMUA DATA ({sortedFiltered.length} BARIS)
                                      </>
                                    )}
                                  </button>
                                </td>
                              </tr>
                            )}
                            {iklanList.length > 0 && sortedFiltered.length === 0 && filterDuplicateIklanOnly && (
                              <tr>
                                <td colSpan={5} className="px-6 py-12 text-center">
                                  <div className="flex flex-col items-center gap-2">
                                    <CheckCircle2 className="w-10 h-10 text-emerald-500" />
                                    <p className="font-black text-slate-800 uppercase tracking-wider text-sm">
                                      Tidak Ada Data Duplikat
                                    </p>
                                    <p className="text-xs text-slate-500">
                                      Semua No. Pesanan pengeluaran iklan tercatat unik tanpa double input.
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() => setFilterDuplicateIklanOnly(false)}
                                      className="mt-2 px-4 py-2 bg-slate-900 text-white font-black uppercase text-[10px] tracking-widest border border-slate-900 cursor-pointer"
                                    >
                                      Tampilkan Semua Data
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            )}
                            {iklanList.length === 0 && (
                              <tr>
                                <td colSpan={5} className="px-6 py-20 text-center">
                                  <div className="flex flex-col items-center gap-3">
                                    <Megaphone className="w-12 h-12 text-slate-200" />
                                    <p className="font-black text-slate-400 uppercase tracking-widest text-sm">Belum Ada Data Pengeluaran Iklan</p>
                                    <button 
                                      type="button"
                                      onClick={() => handleOpenIklanModal()}
                                      className="mt-2 px-4 py-2 bg-emerald-50 text-emerald-700 border-2 border-emerald-200 font-bold uppercase text-[10px] tracking-widest hover:bg-emerald-600 hover:text-white hover:border-emerald-600 transition-all cursor-pointer"
                                    >
                                      Mulai Tambah Data
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>

                        {/* Mobile Card View (Iklan) */}
                        <div className="block md:hidden p-3 space-y-3 bg-slate-50">
                          {displayList.map((iklan, index) => {
                            const normNoPesanan = (iklan.noPesanan || "").trim().toLowerCase();
                            const duplicateItems = normNoPesanan && normNoPesanan !== "-" ? duplicateIklanMap.get(normNoPesanan) : undefined;
                            const isDuplicate = !!duplicateItems && duplicateItems.length > 1;
                            return (
                              <div
                                key={iklan.id}
                                className={`border-2 border-slate-900 shadow-[3px_3px_0px_0px_#0f172a] overflow-hidden ${
                                  isDuplicate ? "bg-amber-50" : "bg-white"
                                }`}
                              >
                                <div className="px-3 py-2 bg-slate-50 border-b-2 border-slate-900 flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className="px-1.5 py-0.5 bg-slate-900 text-white text-[10px] font-black font-mono shrink-0">
                                      #{index + 1}
                                    </span>
                                    <span className="text-xs font-black text-slate-900 truncate">{iklan.tanggal}</span>
                                  </div>
                                  {isDuplicate && (
                                    <button
                                      type="button"
                                      onClick={() => setSearchIklanQuery(iklan.noPesanan)}
                                      className="px-2 py-0.5 bg-amber-300 border border-amber-700 text-amber-950 text-[10px] font-black rounded shrink-0 cursor-pointer"
                                    >
                                      GANDA ({duplicateItems.length}x)
                                    </button>
                                  )}
                                </div>
                                <div className="p-3 flex items-center justify-between gap-3">
                                  <div className="min-w-0 space-y-1">
                                    <div className="text-base font-black font-mono text-emerald-700">
                                      Rp {iklan.totalPembayaran.toLocaleString("id-ID")}
                                    </div>
                                    <div className="text-[11px] font-mono text-slate-600 truncate">
                                      No. Pesanan: <strong className="text-slate-900">{iklan.noPesanan || "-"}</strong>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => handleOpenIklanModal(iklan)}
                                      aria-label="Edit pengeluaran iklan"
                                      className="min-w-[40px] min-h-[40px] p-2 bg-indigo-50 text-indigo-700 border-2 border-slate-900 flex items-center justify-center cursor-pointer"
                                    >
                                      <Pencil className="w-4 h-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setIklanToDelete(iklan)}
                                      aria-label="Hapus pengeluaran iklan"
                                      className="min-w-[40px] min-h-[40px] p-2 bg-rose-50 text-rose-700 border-2 border-slate-900 flex items-center justify-center cursor-pointer"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                          {sortedFiltered.length > 5 && !filterDuplicateIklanOnly && (
                            <button
                              type="button"
                              onClick={() => setShowFullIklan(!showFullIklan)}
                              className="w-full min-h-[44px] py-3 bg-white border-2 border-slate-900 text-slate-800 font-black uppercase text-xs tracking-wider flex items-center justify-center gap-2 cursor-pointer"
                            >
                              {showFullIklan ? (
                                <>
                                  <ChevronUp className="w-4 h-4" /> Sembunyikan Data Lama
                                </>
                              ) : (
                                <>
                                  <ChevronDown className="w-4 h-4" /> Tampilkan Semua ({sortedFiltered.length})
                                </>
                              )}
                            </button>
                          )}
                          {iklanList.length > 0 && sortedFiltered.length === 0 && filterDuplicateIklanOnly && (
                            <div className="p-8 bg-white border-2 border-slate-900 text-center space-y-2">
                              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                              <p className="font-black text-slate-800 text-xs uppercase">Tidak Ada Data Duplikat</p>
                              <button
                                type="button"
                                onClick={() => setFilterDuplicateIklanOnly(false)}
                                className="min-h-[40px] px-4 py-2 bg-slate-900 text-white font-black uppercase text-xs cursor-pointer"
                              >
                                Tampilkan Semua
                              </button>
                            </div>
                          )}
                          {iklanList.length === 0 && (
                            <div className="p-8 bg-white border-2 border-slate-900 text-center space-y-3">
                              <Megaphone className="w-10 h-10 text-slate-300 mx-auto" />
                              <p className="font-black text-slate-500 uppercase text-xs">Belum Ada Data Pengeluaran Iklan</p>
                              <button
                                type="button"
                                onClick={() => handleOpenIklanModal()}
                                className="min-h-[44px] px-4 py-2 bg-emerald-600 text-white font-bold uppercase text-xs border-2 border-slate-900 cursor-pointer"
                              >
                                Mulai Tambah Data
                              </button>
                            </div>
                          )}
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>
            </section>
          )}

          {/* REVIEWS TAB */}
          {activeTab === "reviews" && (
            <section className="md:col-span-12 flex flex-col pt-1 md:pt-8 min-w-0">
              <AdminReviews />
            </section>
          )}

          {/* Penjualan Mingguan TAB */}
          {activeTab === "penjualan_mingguan" && (
            <section className="md:col-span-12 flex flex-col min-h-[500px] min-w-0">
              <div className="bg-white border-2 md:border-4 border-slate-900 flex flex-col flex-1 overflow-hidden shadow-[4px_4px_0px_0px_#0f172a] md:shadow-[12px_12px_0px_0px_#0f172a]">
                
                {/* Section Header */}
                <div className="p-4 md:p-6 border-b-2 md:border-b-4 border-slate-900 bg-slate-50 flex flex-col lg:flex-row lg:items-center justify-between shrink-0 gap-3 md:gap-4">
                  <div>
                    <h2 className="text-lg sm:text-xl md:text-2xl font-black text-slate-900 flex items-center gap-2 uppercase tracking-wider md:tracking-widest leading-tight font-sans">
                      <Calendar className="w-7 h-7 md:w-8 md:h-8 border-2 border-slate-900 bg-white p-1 shadow-[2px_2px_0px_0px_#0f172a] shrink-0" />
                      LAPORAN MINGGUAN {selectedReportYear}
                    </h2>
                    <p className="text-[11px] md:text-xs font-bold uppercase text-slate-500 tracking-wide mt-1 leading-relaxed">
                      Evaluasi Mingguan: HPP, Laba Kotor, Biaya Iklan, ROI &amp; Net Profit
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 md:gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        const allExpanded: Record<number, boolean> = {};
                        for (let i = 1; i <= 12; i++) {
                          allExpanded[i] = true;
                        }
                        setExpandedMonths(allExpanded);
                      }}
                      className="min-h-[44px] md:min-h-0 px-3 py-2.5 bg-indigo-50 border-2 border-slate-900 font-black text-[11px] uppercase tracking-wider text-indigo-900 shadow-[2px_2px_0px_0px_#0f172a] md:shadow-[4px_4px_0px_0px_#0f172a] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
                    >
                      👁️ Buka Semua
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const allCollapsed: Record<number, boolean> = {};
                        for (let i = 1; i <= 12; i++) {
                          allCollapsed[i] = false;
                        }
                        setExpandedMonths(allCollapsed);
                      }}
                      className="min-h-[44px] md:min-h-0 px-3 py-2.5 bg-slate-100 border-2 border-slate-900 font-black text-[11px] uppercase tracking-wider text-slate-700 shadow-[2px_2px_0px_0px_#0f172a] md:shadow-[4px_4px_0px_0px_#0f172a] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
                    >
                      📁 Tutup Semua
                    </button>
                    <div className="h-6 w-[2px] bg-slate-300 hidden sm:block mx-1"></div>
                    <span className="text-xs font-black uppercase text-slate-500 tracking-wider whitespace-nowrap hidden sm:inline">PILIH TAHUN:</span>
                    <select
                      value={selectedReportYear}
                      onChange={(e) => setSelectedReportYear(Number(e.target.value))}
                      className="min-h-[44px] md:min-h-0 px-4 py-2.5 bg-white border-2 border-slate-900 font-black text-xs uppercase tracking-wider shadow-[2px_2px_0px_0px_#0f172a] md:shadow-[4px_4px_0px_0px_#0f172a] focus:outline-none transition-all cursor-pointer"
                    >
                      {Array.from({ length: 9 }, (_, i) => 2026 + i).map((y) => (
                        <option key={y} value={y}>
                          TAHUN {y}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>


                {/* 12 Months Weekly Tables */}
                <div className="flex-1 overflow-y-auto p-3 sm:p-5 md:p-8 space-y-5 md:space-y-12">
                  {(() => {
                    const { parsedSales, parsedSalesDS, parsedIklanList } = getWeeklyCalculations();

                    const indoMonths = [
                      "JANUARI", "FEBRUARI", "MARET", "APRIL", "MEI", "JUNI",
                      "JULI", "AGUSTUS", "SEPTEMBER", "OKTOBER", "NOVEMBER", "DESEMBER"
                    ];

                    return indoMonths.map((mName, mIdx) => {
                      const mNum = mIdx + 1; // 1-12
                      const currentMonthNum = new Date().getMonth() + 1;
                      const isExpanded = expandedMonths[mNum] ?? (mNum === currentMonthNum);
                      const monthWeeks = WEEKS_DEFINITION.filter((w) => w.month === mNum);

                      // Arrays to save values for month sub-totals calculates
                      const weekRowsData: any[] = [];

                      monthWeeks.forEach((w) => {
                        // Filter sales for month weeks
                        const wkSales = parsedSales.filter(
                          (s) => s.month === mNum && s.day >= w.startDay && s.day <= w.endDay
                        );
                        const wkSalesDS = parsedSalesDS.filter(
                          (s) => s.month === mNum && s.day >= w.startDay && s.day <= w.endDay
                        );
                        const wkIklan = parsedIklanList.filter(
                          (i) => i.month === mNum && i.day >= w.startDay && i.day <= w.endDay
                        );

                        const manualEntry = weeklySalesList.find(
                          (ms) => ms.tahun === selectedReportYear && ms.bulan === mNum && ms.minggu === w.week
                        );

                        const regularHpp = wkSales.reduce((sum, curr) => sum + (curr.totalHpp || 0), 0);
                        const dropshipHpp = wkSalesDS.reduce((sum, curr) => sum + Math.round((curr.hpp || 0) * (curr.qty || 1)), 0);

                        const profitVal = manualEntry ? manualEntry.profit : wkSales.reduce((sum, curr) => sum + (curr.laba || 0), 0);
                        const profitDSVal = manualEntry ? manualEntry.profitDS : wkSalesDS.reduce((sum, curr) => sum + (curr.laba || 0), 0);
                        const iklanVal = manualEntry ? manualEntry.iklan : wkIklan.reduce((sum, curr) => sum + (curr.totalPembayaran || 0), 0);
                        const hppVal = manualEntry ? manualEntry.hpp : (regularHpp + dropshipHpp);

                        const totalProfit = manualEntry ? manualEntry.totalProfit : (profitVal + profitDSVal - iklanVal);
                        const roi = manualEntry ? manualEntry.roi : (iklanVal ? (totalProfit / iklanVal) * 100 : 0);

                        weekRowsData.push({
                          id: manualEntry?.id,
                          week: w.week,
                          startDay: w.startDay,
                          endDay: w.endDay,
                          profit: profitVal,
                          profitDS: profitDSVal,
                          totalProfit,
                          iklan: iklanVal,
                          roi,
                          hpp: hppVal,
                        });
                      });

                      // Calculations for Monthly Aggregations
                      const sumProfit = weekRowsData.reduce((sum, r) => sum + r.profit, 0);
                      const sumProfitDS = weekRowsData.reduce((sum, r) => sum + r.profitDS, 0);
                      
                      // Monthly TOTAL PROFIT = Sum of Profit + Sum of Profit DS (before Ads reduction)
                      const monthTotalProfit = sumProfit + sumProfitDS;
                      
                      const sumIklan = weekRowsData.reduce((sum, r) => sum + r.iklan, 0);
                      const sumHpp = weekRowsData.reduce((sum, r) => sum + r.hpp, 0);
                      
                      // Monthly NETT = TOTAL PROFIT - TOTAL IKLAN
                      const monthNett = monthTotalProfit - sumIklan;
                      
                      // Monthly ROI = NETT / TOTAL IKLAN * 100%
                      const monthRoi = sumIklan > 0 ? (monthNett / sumIklan) * 100 : 0;

                      return (
                        <div key={mIdx} className="bg-white border-2 md:border-4 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] md:shadow-[8px_8px_0px_0px_#0f172a] overflow-hidden">
                          {/* Month Title Header */}
                          <div className={`px-4 py-3 md:px-6 md:py-4 bg-slate-900 text-white flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 ${isExpanded ? "border-b-2 border-slate-950" : ""}`}>
                            <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap">
                              <span className="text-lg leading-none">{isExpanded ? "📊" : "📁"}</span>
                              <h3 className="text-xs sm:text-sm font-black tracking-wider uppercase font-sans">
                                BULAN {mName} {selectedReportYear}
                              </h3>
                              <button
                                type="button"
                                onClick={() => setExpandedMonths(prev => ({ ...prev, [mNum]: !isExpanded }))}
                                className={`min-h-[36px] md:min-h-0 px-3 py-1.5 md:py-1 text-[10px] font-black uppercase tracking-wider border-2 border-slate-950 shadow-[2px_2px_0px_0px_#000] active:shadow-none transition-all cursor-pointer ${
                                  isExpanded ? "bg-rose-500 text-white" : "bg-emerald-500 text-white"
                                }`}
                              >
                                {isExpanded ? "Sembunyikan" : "Tampilkan"}
                              </button>
                            </div>
                            <div className="flex items-center gap-2 font-mono">
                              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">NET PROFIT:</span>
                              <span className={`text-xs font-bold px-3 py-1 border-2 border-slate-950 ${monthNett >= 0 ? "bg-emerald-600 text-white" : "bg-rose-600 text-white"}`}>
                                Rp {monthNett.toLocaleString("id-ID")}
                              </span>
                            </div>
                          </div>

                          {/* Table Detail (Desktop) & Cards (Mobile) */}
                          {isExpanded && (
                            <>
                            <div className="hidden md:block overflow-x-auto">
                            <table className="w-full text-left whitespace-nowrap min-w-[900px] border-collapse table-auto text-xs">
                              <thead>
                                <tr className="bg-slate-800 text-white font-black uppercase text-[10px] tracking-wider border-b-2 border-slate-900">
                                  <th className="px-4 py-3 border-r border-slate-900 text-center w-28">Minggu</th>
                                  <th className="px-4 py-3 border-r border-slate-900 text-center w-16">Tahun</th>
                                  <th className="px-4 py-3 border-r border-slate-900 text-center w-24">Bulan</th>
                                  <th className="px-4 py-3 border-r border-slate-900 text-center w-28">Tanggal</th>
                                  <th className="px-4 py-3 border-r border-slate-900 text-right">Profit</th>
                                  <th className="px-4 py-3 border-r border-slate-900 text-right">Profit DS</th>
                                  <th className="px-4 py-3 border-r border-slate-900 text-right bg-slate-700 text-white">Total Profit</th>
                                  <th className="px-4 py-3 border-r border-slate-900 text-right">Iklan</th>
                                  <th className="px-4 py-3 border-r border-slate-900 text-center w-24">ROI</th>
                                  <th className="px-4 py-3 text-right">HPP</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y-2 divide-slate-950 font-medium">
                                {weekRowsData.map((row) => {
                                  return (
                                    <tr key={row.week} className="hover:bg-slate-50 transition-colors border-b border-slate-300">
                                      <td className="px-4 py-3 font-semibold text-slate-900 border-r border-slate-900 text-center bg-slate-50">
                                        Minggu ke {row.week}
                                      </td>
                                      <td className="px-4 py-3 font-mono text-center text-slate-500 border-r border-slate-900">
                                        {selectedReportYear}
                                      </td>
                                      <td className="px-4 py-3 text-center text-slate-600 border-r border-slate-900 font-bold">
                                        {mName}
                                      </td>
                                      <td className="px-4 py-3 text-center font-mono text-slate-600 border-r border-slate-900">
                                        {row.startDay.toString().padStart(2, "0")} s/d {row.endDay.toString().padStart(2, "0")}
                                      </td>
                                      <td className="px-4 py-3 text-right border-r border-slate-900 font-mono">
                                        <div className="flex items-center justify-end gap-2 group/profit">
                                          <span>
                                            Rp {row.profit.toLocaleString("id-ID")}
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => handleOpenWeeklyModal({
                                              id: row.id,
                                              tahun: selectedReportYear,
                                              bulan: mNum,
                                              minggu: row.week,
                                              profit: row.profit,
                                              profitDS: row.profitDS,
                                              iklan: row.iklan,
                                              hpp: row.hpp,
                                              tanggalStart: row.startDay,
                                              tanggalEnd: row.endDay
                                            })}
                                            className="p-1.5 hover:bg-slate-200 rounded border border-slate-200 transition-all opacity-80 md:opacity-30 md:group-hover/profit:opacity-100 cursor-pointer"
                                            title="Edit Manual Data"
                                          >
                                            <Pencil className="w-3 h-3 text-slate-500" />
                                          </button>
                                        </div>
                                      </td>
                                      <td className="px-4 py-3 text-right border-r border-slate-900 font-mono">
                                        <div className="flex items-center justify-end gap-2 group/profitds">
                                          <span>
                                            Rp {row.profitDS.toLocaleString("id-ID")}
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => handleOpenWeeklyModal({
                                              id: row.id,
                                              tahun: selectedReportYear,
                                              bulan: mNum,
                                              minggu: row.week,
                                              profit: row.profit,
                                              profitDS: row.profitDS,
                                              iklan: row.iklan,
                                              hpp: row.hpp,
                                              tanggalStart: row.startDay,
                                              tanggalEnd: row.endDay
                                            })}
                                            className="p-1.5 hover:bg-slate-200 rounded border border-slate-200 transition-all opacity-80 md:opacity-30 md:group-hover/profitds:opacity-100 cursor-pointer"
                                            title="Edit Manual Data"
                                          >
                                            <Pencil className="w-3 h-3 text-slate-500" />
                                          </button>
                                        </div>
                                      </td>
                                      <td className="px-4 py-3 text-right border-r border-slate-900 font-mono font-black text-red-600 bg-emerald-50/50">
                                        <div className="flex items-center justify-end gap-2 group/total">
                                          <span>
                                            Rp {row.totalProfit.toLocaleString("id-ID")}
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => handleOpenWeeklyModal({
                                              id: row.id,
                                              tahun: selectedReportYear,
                                              bulan: mNum,
                                              minggu: row.week,
                                              profit: row.profit,
                                              profitDS: row.profitDS,
                                              iklan: row.iklan,
                                              hpp: row.hpp,
                                              tanggalStart: row.startDay,
                                              tanggalEnd: row.endDay
                                            })}
                                            className="p-1.5 hover:bg-slate-200 rounded border border-slate-200 transition-all opacity-80 md:opacity-30 md:group-hover/total:opacity-100 cursor-pointer"
                                            title="Edit Manual Data"
                                          >
                                            <Pencil className="w-3 h-3 text-slate-500" />
                                          </button>
                                        </div>
                                      </td>
                                      <td className="px-4 py-3 text-right border-r border-slate-900 font-mono text-slate-900">
                                        <div className="flex items-center justify-end gap-2 group/iklan">
                                          <span>
                                            Rp {row.iklan.toLocaleString("id-ID")}
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setActiveTab("iklan");
                                              setSearchIklanQuery(`${row.startDay.toString().padStart(2, '0')}/${mNum.toString().padStart(2, '0')}/${selectedReportYear}`);
                                            }}
                                            className="p-1.5 hover:bg-slate-200 rounded border border-slate-200 transition-all opacity-80 md:opacity-30 md:group-hover/iklan:opacity-100 cursor-pointer"
                                            title="Edit Records for this Week"
                                          >
                                            <Pencil className="w-3 h-3 text-slate-500" />
                                          </button>
                                        </div>
                                      </td>
                                      <td className={`px-4 py-3 text-center border-r border-slate-900 font-mono font-bold ${
                                        row.roi > 100 ? "text-emerald-600 bg-emerald-50/25" : row.roi > 0 ? "text-indigo-600" : "text-slate-400"
                                      }`}>
                                        {row.roi.toFixed(1)}%
                                      </td>
                                      <td className="px-4 py-3 text-right font-mono text-slate-500">
                                        Rp {row.hpp.toLocaleString("id-ID")}
                                      </td>
                                    </tr>
                                  );
                                })}

                                {/* Monthly Subtotals / Summary Row */}
                                <tr className="bg-slate-900 text-white font-extrabold text-[11px] uppercase tracking-wider select-none leading-none border-t-2 border-slate-950">
                                  <td colSpan={4} className="px-4 py-4 text-center tracking-widest border-r border-slate-700 bg-slate-950 text-indigo-300">
                                    TOTAL {mName}
                                  </td>
                                  <td className="px-4 py-4 text-right border-r border-slate-700 font-mono">
                                    Rp {sumProfit.toLocaleString("id-ID")}
                                  </td>
                                  <td className="px-4 py-4 text-right border-r border-slate-700 font-mono">
                                    Rp {sumProfitDS.toLocaleString("id-ID")}
                                  </td>
                                  <td className="px-4 py-4 text-right border-r border-slate-700 font-mono text-emerald-400 bg-emerald-950/40">
                                    Rp {monthTotalProfit.toLocaleString("id-ID")}
                                  </td>
                                  <td className="px-4 py-4 text-right border-r border-slate-700 font-mono text-rose-400">
                                    Rp {sumIklan.toLocaleString("id-ID")}
                                  </td>
                                  <td className="px-4 py-4 text-center border-r border-slate-700 font-mono text-amber-300 bg-slate-950">
                                    {monthRoi.toFixed(1)}%
                                  </td>
                                  <td className="px-4 py-4 text-right font-mono text-slate-400">
                                    Rp {sumHpp.toLocaleString("id-ID")}
                                  </td>
                                </tr>

                                {/* Final NETT Row */}
                                <tr className="bg-emerald-950 text-white font-black text-xs border-t-2 border-slate-950">
                                  <td colSpan={4} className="px-4 py-3 bg-emerald-900 border-r border-slate-950 text-center tracking-widest uppercase font-black text-[10px]">
                                    TOTAL NET PROFIT ({mName})
                                  </td>
                                  <td colSpan={3} className="px-4 py-3 font-mono font-black text-emerald-400 border-r border-slate-950 text-center text-sm">
                                    NETT: Rp {monthNett.toLocaleString("id-ID")}
                                  </td>
                                  <td colSpan={3} className="px-4 py-3 font-mono font-black text-amber-400 text-center text-sm">
                                    ROI: {monthRoi.toFixed(1)}%
                                  </td>
                                </tr>
                              </tbody>
                            </table>
                          </div>

                          {/* Mobile Weekly Breakdown Cards */}
                          <div className="block md:hidden p-3 space-y-3 bg-slate-50">
                            {weekRowsData.map((row) => (
                              <div key={row.week} className="bg-white border-2 border-slate-900 p-3 space-y-2.5">
                                <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
                                  <div>
                                    <span className="text-xs font-black text-slate-900 uppercase">Minggu ke {row.week}</span>
                                    <span className="block text-[11px] font-mono text-slate-500">
                                      Tgl {row.startDay.toString().padStart(2, "0")} s/d {row.endDay.toString().padStart(2, "0")} {mName}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenWeeklyModal({
                                      id: row.id,
                                      tahun: selectedReportYear,
                                      bulan: mNum,
                                      minggu: row.week,
                                      profit: row.profit,
                                      profitDS: row.profitDS,
                                      iklan: row.iklan,
                                      hpp: row.hpp,
                                      tanggalStart: row.startDay,
                                      tanggalEnd: row.endDay
                                    })}
                                    className="min-h-[38px] px-3 py-1 bg-slate-100 hover:bg-slate-200 border border-slate-900 text-slate-900 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                  >
                                    <Pencil className="w-3 h-3" /> Edit
                                  </button>
                                </div>
                                <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                                  <div className="bg-slate-50 p-2 border border-slate-200">
                                    <span className="block text-[9px] font-bold text-slate-500 uppercase">Profit Reg</span>
                                    <span className="font-bold text-slate-900">Rp {row.profit.toLocaleString("id-ID")}</span>
                                  </div>
                                  <div className="bg-slate-50 p-2 border border-slate-200">
                                    <span className="block text-[9px] font-bold text-slate-500 uppercase">Profit DS</span>
                                    <span className="font-bold text-slate-900">Rp {row.profitDS.toLocaleString("id-ID")}</span>
                                  </div>
                                  <div className="bg-slate-50 p-2 border border-slate-200">
                                    <span className="block text-[9px] font-bold text-slate-500 uppercase">Biaya Iklan</span>
                                    <span className="font-bold text-rose-700">Rp {row.iklan.toLocaleString("id-ID")}</span>
                                  </div>
                                  <div className="bg-slate-50 p-2 border border-slate-200">
                                    <span className="block text-[9px] font-bold text-slate-500 uppercase">HPP</span>
                                    <span className="font-bold text-slate-700">Rp {row.hpp.toLocaleString("id-ID")}</span>
                                  </div>
                                </div>
                                <div className="flex items-center justify-between pt-1 text-xs font-mono">
                                  <span className="font-black text-slate-900">
                                    Total Profit: <span className={row.totalProfit >= 0 ? "text-emerald-700" : "text-rose-700"}>Rp {row.totalProfit.toLocaleString("id-ID")}</span>
                                  </span>
                                  <span className={`font-black px-2 py-0.5 border border-slate-300 ${row.roi > 100 ? "bg-emerald-50 text-emerald-700" : row.roi > 0 ? "bg-indigo-50 text-indigo-700" : "bg-slate-100 text-slate-500"}`}>
                                    ROI {row.roi.toFixed(1)}%
                                  </span>
                                </div>
                              </div>
                            ))}

                            {/* Mobile Month Summary Box */}
                            <div className="bg-slate-900 text-white p-3.5 border-2 border-slate-950 space-y-2 text-xs font-mono">
                              <div className="font-black text-indigo-300 uppercase tracking-wider border-b border-slate-700 pb-1.5">
                                Rekap {mName} {selectedReportYear}
                              </div>
                              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                                <span className="text-slate-300">Profit Reg: <strong className="text-white">Rp {sumProfit.toLocaleString("id-ID")}</strong></span>
                                <span className="text-slate-300">Profit DS: <strong className="text-white">Rp {sumProfitDS.toLocaleString("id-ID")}</strong></span>
                                <span className="text-slate-300">Iklan: <strong className="text-rose-400">Rp {sumIklan.toLocaleString("id-ID")}</strong></span>
                                <span className="text-slate-300">HPP: <strong className="text-slate-200">Rp {sumHpp.toLocaleString("id-ID")}</strong></span>
                              </div>
                              <div className="pt-2 border-t border-slate-700 flex items-center justify-between font-black">
                                <span className="text-emerald-400">NETT: Rp {monthNett.toLocaleString("id-ID")}</span>
                                <span className="text-amber-300">ROI: {monthRoi.toFixed(1)}%</span>
                              </div>
                            </div>
                          </div>
                          </>
                          )}
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>
            </section>
          )}

          {/* Pengaturan TAB */}
          {activeTab === "pengaturan" && (
            <section className="md:col-span-12 max-w-6xl mx-auto w-full pt-1 md:pt-8 pb-8 md:pb-12 px-0 sm:px-4 min-w-0">
              <div className="bg-white border-2 md:border-4 border-slate-900 flex flex-col md:flex-row min-h-[500px] md:min-h-[600px] overflow-hidden shadow-[4px_4px_0px_0px_#0f172a] md:shadow-[12px_12px_0px_0px_#0f172a]">
                
                {/* SETTINGS SIDEBAR */}
                <div className="w-full md:w-64 border-b-2 md:border-b-0 md:border-r-4 border-slate-900 bg-slate-50 flex flex-col shrink-0">
                  <div className="p-4 md:p-6 border-b-2 md:border-b-4 border-slate-900 bg-white">
                    <h2 className="text-base md:text-xl font-black text-slate-900 flex items-center gap-2 uppercase tracking-widest leading-none">
                      <Settings className="w-5 h-5 md:w-6 md:h-6" />
                      BACKEND
                    </h2>
                    <p className="text-[10px] font-bold text-slate-400 mt-1.5 uppercase tracking-tighter">System &amp; Database</p>
                  </div>
                  
                  <nav className="p-3 md:p-4 grid grid-cols-1 sm:grid-cols-3 md:flex md:flex-col gap-2">
                    <button 
                      type="button"
                      onClick={() => setPengaturanSubTab("sync")}
                      className={`w-full min-h-[44px] flex items-center justify-center md:justify-start gap-2.5 px-3 md:px-4 py-2.5 md:py-3 border-2 font-black text-xs uppercase tracking-wider transition-all cursor-pointer ${
                        pengaturanSubTab === "sync" 
                        ? "bg-indigo-600 text-white border-slate-900 shadow-[3px_3px_0px_0px_#0f172a]" 
                        : "bg-white text-slate-600 border-slate-200 hover:border-slate-900 hover:text-slate-900"
                      }`}
                    >
                      <RefreshCcw className="w-4 h-4 shrink-0" /> DATA SYNC
                    </button>
                    
                    <button 
                      type="button"
                      onClick={() => setPengaturanSubTab("rules")}
                      className={`w-full min-h-[44px] flex items-center justify-center md:justify-start gap-2.5 px-3 md:px-4 py-2.5 md:py-3 border-2 font-black text-xs uppercase tracking-wider transition-all cursor-pointer ${
                        pengaturanSubTab === "rules" 
                        ? "bg-indigo-600 text-white border-slate-900 shadow-[3px_3px_0px_0px_#0f172a]" 
                        : "bg-white text-slate-600 border-slate-200 hover:border-slate-900 hover:text-slate-900"
                      }`}
                    >
                      <Table className="w-4 h-4 shrink-0" /> MAPPING RULES
                    </button>
                    
                    <button 
                      type="button"
                      onClick={() => setPengaturanSubTab("maintenance")}
                      className={`w-full min-h-[44px] flex items-center justify-center md:justify-start gap-2.5 px-3 md:px-4 py-2.5 md:py-3 border-2 font-black text-xs uppercase tracking-wider transition-all cursor-pointer ${
                        pengaturanSubTab === "maintenance" 
                        ? "bg-rose-600 text-white border-slate-900 shadow-[3px_3px_0px_0px_#0f172a]" 
                        : "bg-white text-slate-600 border-slate-200 hover:border-slate-900 hover:border-rose-900 hover:text-rose-600"
                      }`}
                    >
                      <Wrench className="w-4 h-4 shrink-0" /> MAINTENANCE
                    </button>
                  </nav>
                  
                  <div className="p-3 md:p-4 border-t-2 border-slate-200 bg-slate-50 hidden md:block mt-auto">
                    <div className="flex items-center gap-2 p-3 bg-white border-2 border-slate-200 rounded-lg">
                      <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
                      <span className="text-[10px] font-black text-slate-500 uppercase">DB Connection Stable</span>
                    </div>
                  </div>
                </div>

                {/* SETTINGS CONTENT */}
                <div className="flex-1 flex flex-col bg-slate-50/30 min-w-0">
                  <div className="p-4 md:p-8 pb-3 md:pb-4">
                    <h3 className="text-lg sm:text-xl md:text-2xl font-black text-slate-900 uppercase tracking-wider md:tracking-widest">
                      {pengaturanSubTab === "sync" && "SINKRONISASI DATA"}
                      {pengaturanSubTab === "rules" && "AUTO MAPPING RULES"}
                      {pengaturanSubTab === "maintenance" && "DATABASE MAINTENANCE"}
                    </h3>
                    <p className="text-xs font-bold text-slate-500 mt-1">
                      {pengaturanSubTab === "sync" && "Kelola perpindahan data melalui file CSV untuk stok dan penjualan."}
                      {pengaturanSubTab === "rules" && "Atur penggantian nama produk otomatis saat melakukan import data."}
                      {pengaturanSubTab === "maintenance" && "Tindakan kritis untuk pembersihan dan perbaikan database."}
                    </p>
                  </div>

                  <div className="p-4 md:p-8 pt-2 md:pt-4 flex-1">
                    {pengaturanSubTab === "sync" && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {/* STOK CARD */}
                        <div className="bg-white border-2 border-slate-900 p-6 shadow-[6px_6px_0px_0px_#0f172a]">
                          <div className="flex items-center gap-3 mb-4">
                             <div className="p-2 bg-indigo-100 border-2 border-slate-900">
                               <Package className="w-5 h-5 text-indigo-600" />
                             </div>
                             <h4 className="font-black text-sm uppercase tracking-wider">Master Stok</h4>
                          </div>
                          <div className="space-y-3">
                            <button
                              onClick={handleExportProducts}
                              className="w-full py-3 bg-slate-50 border-2 border-slate-200 text-slate-900 font-bold uppercase tracking-widest text-[10px] hover:border-slate-900 transition-all flex items-center justify-center gap-2"
                            >
                              <Download className="w-3 h-3" /> Export CSV
                            </button>
                            <div className="relative">
                              <input
                                type="file"
                                accept=".csv"
                                onChange={handleImportProducts}
                                className="hidden"
                                id="csv-upload-settings"
                              />
                              <label
                                htmlFor="csv-upload-settings"
                                className="cursor-pointer w-full py-3 bg-indigo-600 border-2 border-slate-900 text-white font-bold uppercase tracking-widest text-[10px] shadow-[3px_3px_0px_0px_#0f172a] active:shadow-none active:translate-x-[2px] active:translate-y-[2px] transition-all flex items-center justify-center gap-2"
                              >
                                <UploadCloud className="w-3 h-3" /> Import Master
                              </label>
                            </div>
                          </div>
                        </div>

                        {/* PENJUALAN CARD */}
                        <div className="bg-white border-2 border-slate-900 p-6 shadow-[6px_6px_0px_0px_#0f172a]">
                          <div className="flex items-center gap-3 mb-4">
                             <div className="p-2 bg-emerald-100 border-2 border-slate-900">
                               <ShoppingBag className="w-5 h-5 text-emerald-600" />
                             </div>
                             <h4 className="font-black text-sm uppercase tracking-wider">Data Penjualan</h4>
                          </div>
                          <div className="space-y-3">
                            <div>
                              <input
                                type="file"
                                accept=".csv"
                                ref={saleFileInput}
                                onChange={handleImportSales}
                                className="hidden"
                                id="csv-upload-sales-settings"
                              />
                              <label
                                htmlFor="csv-upload-sales-settings"
                                className="cursor-pointer w-full py-3 bg-white border-2 border-slate-900 text-slate-900 font-bold uppercase tracking-widest text-[10px] shadow-[3px_3px_0px_0px_#0f172a] active:shadow-none active:translate-x-[2px] active:translate-y-[2px] transition-all flex items-center justify-center gap-2"
                              >
                                <UploadCloud className="w-3 h-3" /> Import Regular
                              </label>
                            </div>
                            <div>
                              <input
                                type="file"
                                accept=".csv"
                                ref={salesDSFileInput}
                                onChange={handleImportSalesDS}
                                className="hidden"
                                id="csv-upload-sales-ds-settings"
                              />
                              <label
                                htmlFor="csv-upload-sales-ds-settings"
                                className="cursor-pointer w-full py-3 bg-white border-2 border-slate-900 text-slate-900 font-bold uppercase tracking-widest text-[10px] shadow-[3px_3px_0px_0px_#0f172a] active:shadow-none active:translate-x-[2px] active:translate-y-[2px] transition-all flex items-center justify-center gap-2"
                              >
                                <UploadCloud className="w-3 h-3" /> Import Dropship
                              </label>
                            </div>
                          </div>
                        </div>

                        {/* OPERATIONS CARD */}
                        <div className="bg-white border-2 border-slate-900 p-6 shadow-[6px_6px_0px_0px_#0f172a]">
                          <div className="flex items-center gap-3 mb-4">
                             <div className="p-2 bg-amber-100 border-2 border-slate-900">
                               <ArrowDown className="w-5 h-5 text-amber-600" />
                             </div>
                             <h4 className="font-black text-sm uppercase tracking-wider">Barang Masuk</h4>
                          </div>
                          <div className="space-y-3">
                            <input
                              type="file"
                              accept=".csv"
                              ref={incomingFileInput}
                              onChange={handleImportIncomingGoods}
                              className="hidden"
                              id="csv-upload-incoming-settings"
                            />
                            <label
                              htmlFor="csv-upload-incoming-settings"
                              className="cursor-pointer w-full py-3 bg-white border-2 border-slate-900 text-slate-900 font-bold uppercase tracking-widest text-[10px] shadow-[3px_3px_0px_0px_#0f172a] active:shadow-none active:translate-x-[2px] active:translate-y-[2px] transition-all flex items-center justify-center gap-2"
                            >
                              <UploadCloud className="w-3 h-3" /> Import Batch
                            </label>
                          </div>
                        </div>

                        {/* MARKETING CARD */}
                        <div className="bg-white border-2 border-slate-900 p-6 shadow-[6px_6px_0px_0px_#0f172a]">
                          <div className="flex items-center gap-3 mb-4">
                             <div className="p-2 bg-rose-100 border-2 border-slate-900">
                               <Megaphone className="w-5 h-5 text-rose-600" />
                             </div>
                             <h4 className="font-black text-sm uppercase tracking-wider">Ads Expense</h4>
                          </div>
                          <div className="space-y-3">
                            <input
                              type="file"
                              accept=".csv"
                              ref={iklanFileInput}
                              onChange={handleImportIklan}
                              className="hidden"
                              id="csv-upload-iklan-settings"
                            />
                            <label
                              htmlFor="csv-upload-iklan-settings"
                              className="cursor-pointer w-full py-3 bg-white border-2 border-slate-900 text-slate-900 font-bold uppercase tracking-widest text-[10px] shadow-[3px_3px_0px_0px_#0f172a] active:shadow-none active:translate-x-[2px] active:translate-y-[2px] transition-all flex items-center justify-center gap-2"
                            >
                              <UploadCloud className="w-3 h-3" /> Import Ads Log
                            </label>
                          </div>
                        </div>
                      </div>
                    )}

                    {pengaturanSubTab === "rules" && (
                      <div className="space-y-8">
                        {/* GLOBAL REPLACEMENT TABLE */}
                        <div className="bg-white border-2 border-slate-900 p-6 shadow-[6px_6px_0px_0px_#0f172a]">
                          <div className="mb-4 flex items-center justify-between">
                             <h4 className="font-black text-sm uppercase tracking-wider flex items-center gap-2">
                               <Sparkles className="w-4 h-4 text-emerald-600" />
                               Global Replacements
                             </h4>
                             <button 
                               onClick={() => setReplacementGlobal([...replacementGlobal, { old: "", new: "" }])}
                               className="px-3 py-1 bg-emerald-600 border-2 border-slate-900 text-white font-black text-[9px] uppercase shadow-[2px_2px_0px_0px_#0f172a] active:shadow-none active:translate-x-[1px] active:translate-y-[1px] transition-all flex items-center gap-1"
                             >
                               <Plus className="w-3 h-3" /> Add Rule
                             </button>
                          </div>
                          
                          <div className="border-2 border-slate-900 overflow-hidden bg-slate-50 max-h-[300px] overflow-y-auto">
                             <table className="w-full text-left border-collapse">
                                <thead className="sticky top-0 bg-slate-900 text-white text-[9px] uppercase tracking-widest font-black">
                                   <tr>
                                      <th className="px-3 py-2 border-r border-slate-700">Original Text</th>
                                      <th className="px-3 py-2 border-r border-slate-700">Mapped To</th>
                                      <th className="px-3 py-2 text-center w-12">Action</th>
                                   </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                   {replacementGlobal.map((rep, idx) => (
                                     <tr key={idx} className="bg-white text-[11px]">
                                        <td className="px-3 py-1.5 border-r border-slate-200">
                                           <input 
                                             type="text"
                                             value={rep.old}
                                             onChange={(e) => {
                                               const newRep = [...replacementGlobal];
                                               newRep[idx].old = e.target.value;
                                               setReplacementGlobal(newRep);
                                             }}
                                             className="w-full bg-transparent border-none focus:outline-none font-bold"
                                           />
                                        </td>
                                        <td className="px-3 py-1.5 border-r border-slate-200">
                                           <input 
                                             type="text"
                                             value={rep.new}
                                             onChange={(e) => {
                                               const newRep = [...replacementGlobal];
                                               newRep[idx].new = e.target.value;
                                               setReplacementGlobal(newRep);
                                             }}
                                             className="w-full bg-transparent border-none focus:outline-none font-black text-indigo-700"
                                           />
                                        </td>
                                        <td className="px-3 py-1.5 text-center">
                                           <button onClick={() => setReplacementGlobal(replacementGlobal.filter((_, i) => i !== idx))} className="text-rose-600 p-1">
                                             <Trash2 className="w-3 h-3" />
                                           </button>
                                        </td>
                                     </tr>
                                   ))}
                                </tbody>
                             </table>
                          </div>
                        </div>

                        {/* KIM REPLACEMENT TABLE */}
                        <div className="bg-white border-2 border-slate-900 p-6 shadow-[6px_6px_0px_0px_#0f172a]">
                          <div className="mb-4 flex items-center justify-between">
                             <h4 className="font-black text-sm uppercase tracking-wider flex items-center gap-2">
                               <Package className="w-4 h-4 text-indigo-600" />
                               KIM Format Mapping
                             </h4>
                             <button 
                               onClick={() => setReplacementKim([...replacementKim, { old: "", new: "" }])}
                               className="px-3 py-1 bg-indigo-600 border-2 border-slate-900 text-white font-black text-[9px] uppercase shadow-[2px_2px_0px_0px_#0f172a] active:shadow-none active:translate-x-[1px] active:translate-y-[1px] transition-all flex items-center gap-1"
                             >
                               <Plus className="w-3 h-3" /> Add Rule
                             </button>
                          </div>
                          
                          <div className="border-2 border-slate-900 overflow-hidden bg-slate-50 max-h-[300px] overflow-y-auto">
                             <table className="w-full text-left border-collapse">
                                <thead className="sticky top-0 bg-slate-900 text-white text-[9px] uppercase tracking-widest font-black">
                                   <tr>
                                      <th className="px-3 py-2 border-r border-slate-700">KIM Text</th>
                                      <th className="px-3 py-2 border-r border-slate-700">Catalog Name</th>
                                      <th className="px-3 py-2 text-center w-12">Action</th>
                                   </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                   {replacementKim.map((rep, idx) => (
                                     <tr key={idx} className="bg-white text-[11px]">
                                        <td className="px-3 py-1.5 border-r border-slate-200">
                                           <input 
                                             type="text"
                                             value={rep.old}
                                             onChange={(e) => {
                                               const newRep = [...replacementKim];
                                               newRep[idx].old = e.target.value;
                                               setReplacementKim(newRep);
                                             }}
                                             className="w-full bg-transparent border-none focus:outline-none font-bold"
                                           />
                                        </td>
                                        <td className="px-3 py-1.5 border-r border-slate-200">
                                           <input 
                                             type="text"
                                             value={rep.new}
                                             onChange={(e) => {
                                               const newRep = [...replacementKim];
                                               newRep[idx].new = e.target.value;
                                               setReplacementKim(newRep);
                                             }}
                                             className="w-full bg-transparent border-none focus:outline-none font-black text-indigo-700"
                                           />
                                        </td>
                                        <td className="px-3 py-1.5 text-center">
                                           <button onClick={() => setReplacementKim(replacementKim.filter((_, i) => i !== idx))} className="text-rose-600 p-1">
                                             <Trash2 className="w-3 h-3" />
                                           </button>
                                        </td>
                                     </tr>
                                   ))}
                                </tbody>
                             </table>
                          </div>
                        </div>
                      </div>
                    )}

                    {pengaturanSubTab === "maintenance" && (
                      <div className="space-y-6">
                        <div className="p-6 bg-rose-50 border-2 border-rose-200 rounded-lg">
                          <div className="flex items-start gap-4">
                            <div className="p-3 bg-rose-100 border-2 border-rose-600 rounded-full">
                               <AlertTriangle className="w-6 h-6 text-rose-600" />
                            </div>
                            <div className="flex-1">
                              <h4 className="text-lg font-black text-rose-600 uppercase tracking-widest mb-1">Pembersihan Database</h4>
                              <p className="text-xs font-bold text-slate-600 leading-relaxed">
                                Menghapus semua data stok dari database secara permanen. Pastikan Anda sudah mengeksport data sebagai backup sebelum melakukan tindakan ini.
                              </p>
                              <div className="mt-6">
                                <button
                                  onClick={() => setIsConfirmDeleteModalOpen(true)}
                                  className="px-8 py-3 bg-white border-2 border-rose-600 text-rose-600 font-black uppercase tracking-widest text-xs shadow-[4px_4px_0px_0px_#e11d48] hover:translate-y-[2px] hover:translate-x-[2px] hover:shadow-[2px_2px_0px_0px_#e11d48] active:shadow-none active:translate-x-[4px] active:translate-y-[4px] transition-all flex items-center gap-2"
                                >
                                  <Trash2 className="w-4 h-4" /> KOSONGKAN DATABASE
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="p-6 bg-slate-100 border-2 border-slate-200 rounded-lg">
                          <h4 className="text-sm font-black text-slate-900 uppercase tracking-widest mb-4">System Statistics</h4>
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <div className="bg-white border-2 border-slate-200 p-3 rounded-md">
                              <p className="text-[10px] font-black text-slate-400 uppercase">Total Products</p>
                              <p className="text-lg font-black text-slate-900">{products.length}</p>
                            </div>
                            <div className="bg-white border-2 border-slate-200 p-3 rounded-md">
                              <p className="text-[10px] font-black text-slate-400 uppercase">Regular Sales</p>
                              <p className="text-lg font-black text-slate-900">{sales.length}</p>
                            </div>
                            <div className="bg-white border-2 border-slate-200 p-3 rounded-md">
                              <p className="text-[10px] font-black text-slate-400 uppercase">Dropship Sales</p>
                              <p className="text-lg font-black text-slate-900">{salesDS.length}</p>
                            </div>
                            <div className="bg-white border-2 border-slate-200 p-3 rounded-md">
                              <p className="text-[10px] font-black text-slate-400 uppercase">Input History</p>
                              <p className="text-lg font-black text-slate-900">{incomingGoods.length}</p>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* BRANDING & IDENTITY TAB (Integrated Banner Management) */}
          {activeTab === "branding" && (
            <section className="col-span-12 max-w-7xl mx-auto w-full pt-8 pb-12">
              <BrandingTab branding={branding} banners={banners} />
            </section>
          )}
        </div>
      </main>

            <DeleteModals
        isMultiDeleteModalOpen={isMultiDeleteModalOpen}
        setIsMultiDeleteModalOpen={setIsMultiDeleteModalOpen}
        selectedProductIds={selectedProductIds}
        handleBatchDeleteProducts={async () => {
          try {
            await deleteProductsBatch(selectedProductIds);
            setSelectedProductIds([]);
            setIsMultiDeleteModalOpen(false);
          } catch (e) {
            console.error("Error deleting products batch", e);
          }
        }}
        productToDelete={productToDelete}
        setProductToDelete={setProductToDelete}
        handleDeleteProduct={async () => {
          if (productToDelete) {
            try {
              await deleteProduct(productToDelete);
              setProductToDelete(null);
            } catch (err) {
              alert("Gagal menghapus barang");
            }
          }
        }}
        saleToDelete={saleToDelete}
        setSaleToDelete={setSaleToDelete}
        handleDeleteSale={handleDeleteConfirm}
        groupToDelete={groupToDelete}
        setGroupToDelete={setGroupToDelete}
        handleDeleteGroupSale={handleDeleteGroupConfirm}
        saleDSToDelete={saleDSToDelete}
        setSaleDSToDelete={setSaleDSToDelete}
        handleDeleteSaleDS={handleDeleteDSConfirm}
        incomingToDelete={incomingToDelete}
        setIncomingToDelete={setIncomingToDelete}
        handleDeleteIncoming={handleDeleteIncoming}
        iklanToDelete={iklanToDelete}
        setIklanToDelete={setIklanToDelete}
        handleDeleteIklan={handleDeleteIklanLocal}
        isConfirmDeleteModalOpen={isConfirmDeleteModalOpen}
        setIsConfirmDeleteModalOpen={setIsConfirmDeleteModalOpen}
        isDeleting={isDeleting}
        handleDeleteAllData={handleDeleteAllData}
      />

      <IncomingGoodModal
        isOpen={isIncomingModalOpen}
        onClose={() => setIsIncomingModalOpen(false)}
        incomingForm={incomingForm}
        setIncomingForm={setIncomingForm}
        handleAddIncoming={handleAddIncoming}
        products={products}
      />

      <IncomingTextModal
        isOpen={isIncomingTextModalOpen}
        onClose={() => setIsIncomingTextModalOpen(false)}
        products={products}
        upsertProduct={upsertProduct}
        addIncomingGood={addIncomingGood}
        setSavingProgress={setSavingProgress}
      />

      <WeeklySaleModal
        isWeeklyModalOpen={isWeeklyModalOpen}
        setIsWeeklyModalOpen={setIsWeeklyModalOpen}
        editingWeekly={editingWeekly}
        setEditingWeekly={setEditingWeekly}
        handleSaveWeekly={handleSaveWeekly}
      />

      <IklanModal
        isIklanModalOpen={isIklanModalOpen}
        setIsIklanModalOpen={setIsIklanModalOpen}
        editingIklan={editingIklan}
        setEditingIklan={setEditingIklan}
        handleSaveIklan={handleSaveIklan}
        handlePasteInIklanModal={handlePasteInIklanModal}
        iklanList={iklanList}
      />

      <ExportDSModal
        isOpen={isExportDSModalOpen}
        onClose={() => setIsExportDSModalOpen(false)}
        exportDSText={exportDSText}
      />

      <ExportStockModal
        isOpen={isExportStockModalOpen}
        onClose={() => setIsExportStockModalOpen(false)}
        exportStockText={exportStockText}
      />

      <SupplierExportModal
        isOpen={isSupplierExportModalOpen}
        onClose={() => setIsSupplierExportModalOpen(false)}
        products={products}
        productStats={productStats}
        draftStockUsageMap={draftStockUsageMap}
      />

      <DsHppModal
        isOpen={isDsHppModalOpen}
        onClose={() => setIsDsHppModalOpen(false)}
        catalog={dsHppCatalog}
        onSaveCatalog={handleSaveDsHppCatalog}
      />

      <ProgressModals
        importProgress={importProgress}
        savingProgress={savingProgress}
      />
    </div>
  );
}

export default function App() {
  const [products, setProducts] = useState<Product[]>([]);
  const [banners, setBanners] = useState<StorefrontBanner[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [branding, setBranding] = useState<BrandingSettings>({
    announcementTexts: ["FLASH SALE! DISKON HINGGA 50% UNTUK SEMUA PRODUK"],
    logoText: "ZENDIIX",
    footerAboutText: "Zendiix adalah destinasi utama untuk koleksi softlens premium yang menggabungkan kenyamanan maksimal dengan estetika modern. Kami berkomitmen untuk memberikan kualitas terbaik bagi mata Anda.",
  });
  
  // Database health diagnostics
  const [dbError, setDbError] = useState<{ message: string; suggestedIp?: string } | null>(null);
  const [isCopied, setIsCopied] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const [toasts, setToasts] = useState<{ id: string; message: string; type: "success" | "error" | "info" }[]>([]);

  useEffect(() => {
    const originalAlert = window.alert;

    window.alert = (message: string) => {
      if (!message || typeof message !== "string") return;

      const id = Math.random().toString(36).substring(2, 9);
      let type: "success" | "error" | "info" = "info";
      
      const lowercaseMsg = message.toLowerCase();
      if (
        lowercaseMsg.includes("berhasil") || 
        lowercaseMsg.includes("sukses") || 
        lowercaseMsg.includes("tersimpan") || 
        lowercaseMsg.includes("saved") || 
        lowercaseMsg.includes("success") || 
        lowercaseMsg.includes("tersalin") ||
        lowercaseMsg.includes("disalin") ||
        lowercaseMsg.includes("cocok") ||
        lowercaseMsg.includes("ditambahkan")
      ) {
        type = "success";
      } else if (
        lowercaseMsg.includes("gagal") || 
        lowercaseMsg.includes("error") || 
        lowercaseMsg.includes("failed") || 
        lowercaseMsg.includes("salah") ||
        lowercaseMsg.includes("tidak") ||
        lowercaseMsg.includes("belum") ||
        lowercaseMsg.includes("wajib") ||
        lowercaseMsg.includes("pastikan")
      ) {
        type = "error";
      }

      setToasts((prev) => [...prev, { id, message, type }]);

      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5000);
    };

    return () => {
      window.alert = originalAlert;
    };
  }, []);

  useEffect(() => {
    fetch('/api/health-check')
      .then(async (res) => {
        if (!res.ok) {
          const text = await res.text();
          throw new Error(text || res.statusText);
        }
        return res.json();
      })
      .then(data => {
        if (data.status === 'error') {
          setDbError({
            message: data.details || data.message,
            suggestedIp: data.suggestedIp || '34.96.48.15'
          });
        } else {
          setDbError(null);
        }
      })
      .catch(err => {
        console.error('Failed to run database health check:', err.message);
      });
  }, []);

  const handleCopyIp = () => {
    if (dbError?.suggestedIp) {
      navigator.clipboard.writeText(dbError.suggestedIp)
        .then(() => {
          setIsCopied(true);
          setTimeout(() => setIsCopied(false), 3000);
        })
        .catch(err => {
          console.error('Could not copy IP:', err);
        });
    }
  };

  const location = useLocation();

  useEffect(() => {
    const unsub = subscribeToProducts((loadedProducts) => {
      const mapped = loadedProducts.map(p => {
        if (p.supplier && p.supplier.trim().toUpperCase() === "KIM") {
          return { ...p, supplier: "S-KIM" };
        }
        return p;
      });
      setProducts(mapped);
      setLoadingProducts(false);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsubB = subscribeToBanners(setBanners);
    return () => unsubB();
  }, []);

  useEffect(() => {
    const unsubBr = subscribeToBranding(setBranding);
    return () => unsubBr();
  }, []);

  useEffect(() => {
    if (branding) {
      if (branding.browserTitle) {
        document.title = branding.browserTitle;
      } else if (branding.logoText) {
        document.title = branding.logoText;
      }

      if (branding.faviconUrl) {
        let link: HTMLLinkElement | null = document.querySelector("link[rel*='icon']");
        if (!link) {
          link = document.createElement('link');
          link.rel = 'icon';
          document.getElementsByTagName('head')[0].appendChild(link);
        }
        link.href = branding.faviconUrl;
      }
    }
  }, [branding]);

  return (
    <div className="min-h-screen flex flex-col relative">
      {/* Toast Notifications Overlay */}
      <div className="fixed top-6 right-6 z-[9999] flex flex-col gap-3 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto w-full flex items-start gap-3 p-4 bg-white border-2 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] rounded-lg transition-all duration-300 animate-slide-in`}
          >
            <div className="shrink-0 mt-0.5">
              {t.type === "success" && (
                <div className="w-6 h-6 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 border border-emerald-300">
                  <Check className="w-3.5 h-3.5" />
                </div>
              )}
              {t.type === "error" && (
                <div className="w-6 h-6 rounded-full bg-rose-100 flex items-center justify-center text-rose-600 border border-rose-300">
                  <AlertTriangle className="w-3.5 h-3.5" />
                </div>
              )}
              {t.type === "info" && (
                <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 border border-blue-300">
                  <Sparkles className="w-3.5 h-3.5" />
                </div>
              )}
            </div>
            
            <div className="flex-1 min-w-0">
              <span className="text-[10px] font-black uppercase tracking-widest block mb-0.5 text-slate-400">
                {t.type === "success" ? "Sukses" : t.type === "error" ? "Peringatan" : "Info"}
              </span>
              <p className="text-xs font-bold text-slate-800 leading-relaxed break-words">
                {t.message}
              </p>
            </div>

            <button
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
              className="shrink-0 p-1 text-neutral-400 hover:text-slate-800 hover:bg-neutral-100 rounded transition-all cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Troubleshooting Banner for Remote cPanel MySQL */}
      {dbError && !isDismissed && (
        <div className="bg-gradient-to-r from-amber-50 to-orange-50 border-b border-amber-200 text-amber-900 p-4 md:p-6 shadow-sm z-50">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start gap-4 justify-between">
            <div className="flex gap-4 items-start">
              <div className="p-2.5 bg-amber-100 rounded-xl text-amber-700 font-bold shrink-0 self-start md:self-auto">
                <AlertTriangle className="w-6 h-6 animate-pulse" />
              </div>
              <div className="space-y-1">
                <h3 className="font-extrabold text-base tracking-tight flex items-center gap-2">
                  <Database className="w-5 h-5 text-amber-600 inline" />
                  Masalah Koneksi Database MySQL cPanel Terdeteksi
                </h3>
                <p className="text-sm text-amber-800 leading-relaxed max-w-4xl">
                  Aplikasi gagal menghubungi server MySQL Anda karena <span className="font-semibold text-red-700">Akses Ditolak (Remote Access Blocked)</span>. 
                  Hosting cPanel Anda membutuhkan izin agar server Cloud Run ini dapat membaca dan menulis data.
                </p>
                <div className="mt-3 bg-white/70 border border-amber-200/50 rounded-lg p-3 text-xs text-amber-900 font-mono space-y-2">
                  <p className="font-semibold text-amber-950 flex items-center gap-1.5">
                    💡 Cara Mengatasi dalam 1 Menit:
                  </p>
                  <ol className="list-decimal pl-5 space-y-1 text-amber-900 leading-normal">
                    <li>Masuk ke akun <strong>cPanel</strong> Anda.</li>
                    <li>Cari dan pilih menu <strong>Remote MySQL</strong> (atau <strong>Basis Data MySQL Klien Jauh</strong>).</li>
                    <li>Masukkan IP berikut ke kolom <strong>Host</strong>: <code className="bg-amber-100 px-1 py-0.5 rounded text-amber-950 font-bold">{dbError.suggestedIp}</code> (atau gunakan tanda persen <code className="bg-amber-100 px-1 py-0.5 rounded text-amber-950 font-bold">%</code> agar aman dari IP dinamis).</li>
                    <li>Klik <strong>Add Host</strong> / <strong>Tambah Host</strong>. Segarkan kembali halaman ini!</li>
                  </ol>
                </div>
              </div>
            </div>
            
            <div className="flex flex-col sm:flex-row md:flex-col lg:flex-row gap-2 self-stretch md:self-center shrink-0 items-stretch md:items-end lg:items-center">
              <button
                onClick={handleCopyIp}
                className="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-amber-600 hover:bg-amber-700 active:scale-95 text-white text-xs font-bold rounded-lg shadow-sm transition-all cursor-pointer select-none"
              >
                {isCopied ? (
                  <>
                    <Check className="w-4 h-4 text-white" />
                    Tersalin!
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    Salin IP Server ({dbError.suggestedIp})
                  </>
                )}
              </button>
              
              <button
                onClick={() => setIsDismissed(true)}
                className="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-amber-100 hover:bg-amber-200 active:scale-95 text-amber-800 text-xs font-semibold rounded-lg transition-all cursor-pointer select-none"
                title="Sembunyikan peringatan sementara"
              >
                <X className="w-4 h-4" />
                Sembunyikan
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col">
        <Routes>
          <Route path="/" element={<Storefront products={products} banners={banners} branding={branding} isLoading={loadingProducts} />} />
          <Route path="/customer/reviews" element={<CustomerReviews branding={branding} dbError={dbError} products={products} />} />
          <Route path="/admin/*" element={<AppContent sharedProducts={products} sharedBanners={banners} sharedBranding={branding} sharedLoadingProducts={loadingProducts} dbError={dbError} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </div>
  );
}
