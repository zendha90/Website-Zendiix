import React, { useState, useEffect, useRef } from "react";
import { BrandingSettings, StorefrontBanner, updateBranding, addBanner, deleteBanner } from "../services";
import { Type, Info, Megaphone, Save, CheckCircle2, RotateCcw, Image as ImageIcon, UploadCloud, Link as LinkIcon, Trash2, Sparkles, X, Layout, Globe } from "lucide-react";

interface BrandingTabProps {
  branding: BrandingSettings;
  banners: StorefrontBanner[];
}

const compressImageFile = (file: File, maxWidth = 800, maxHeight = 800, quality = 0.7): Promise<string> => {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
          resolve(compressedDataUrl);
        } else {
          resolve(e.target?.result as string || "");
        }
      };
      img.onerror = () => {
        resolve(e.target?.result as string || "");
      };
      img.src = e.target?.result as string;
    };
    reader.onerror = () => resolve("");
    reader.readAsDataURL(file);
  });
};

export const BrandingTab: React.FC<BrandingTabProps> = ({ branding, banners }) => {
  const [formData, setFormData] = useState<BrandingSettings>(branding);
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "success" | "error">("idle");
  const [message, setMessage] = useState("");
  const logoFileInputRef = useRef<HTMLInputElement>(null);
  const faviconFileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setFormData(branding);
  }, [branding]);

  const handleSave = async () => {
    setIsSaving(true);
    setSaveStatus("idle");
    setMessage("");

    try {
      await updateBranding(formData);
      setSaveStatus("success");
      setMessage("Pengaturan brand berhasil diperbarui!");
      setTimeout(() => setSaveStatus("idle"), 3000);
    } catch (error) {
      console.error("Error updating branding:", error);
      setSaveStatus("error");
      setMessage("Gagal memperbarui pengaturan brand. Silakan coba lagi.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = () => {
    if (confirm("Reset perubahan? Semua input akan kembali ke data terakhir yang tersimpan.")) {
      setFormData(branding);
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      compressImageFile(file).then(compressedUrl => {
        setFormData({ ...formData, logoUrl: compressedUrl });
      });
    }
  };

  const handleFaviconUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      compressImageFile(file, 128, 128, 0.8).then(compressedUrl => {
        setFormData({ ...formData, faviconUrl: compressedUrl });
      });
    }
  };

  return (
    <div className="md:col-span-12 flex flex-col pt-1 md:pt-8 animate-fade-in font-sans pb-10 md:pb-20 min-w-0">
      <div className="bg-white border-2 md:border-4 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] md:shadow-[12px_12px_0px_0px_#0f172a] overflow-hidden">
        {/* Header */}
        <div className="p-4 md:p-8 border-b-2 md:border-b-4 border-slate-900 bg-slate-50">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 md:gap-6">
            <div>
              <h2 className="text-xl sm:text-2xl md:text-3xl font-black text-slate-900 uppercase tracking-tighter flex items-center gap-2.5 md:gap-3">
                <Layout className="w-8 h-8 md:w-10 md:h-10 border-2 md:border-4 border-slate-900 bg-white p-1 md:p-1.5 shadow-[2px_2px_0px_0px_#0f172a] md:shadow-[4px_4px_0px_0px_#0f172a] shrink-0" />
                Branding & Banner
              </h2>
              <p className="text-xs md:text-sm font-bold text-slate-500 uppercase tracking-wider md:tracking-widest mt-1.5 md:mt-2">
                Kustomisasi identitas visual, banner promosi, dan profil toko Anda.
              </p>
            </div>
            
            <div className="flex flex-wrap gap-2.5 md:gap-4 w-full md:w-auto">
              <button
                onClick={handleReset}
                className="flex-1 md:flex-none justify-center px-4 md:px-6 py-2.5 md:py-3 min-h-[44px] border-2 md:border-4 border-slate-900 bg-white text-slate-900 font-black uppercase tracking-widest text-xs shadow-[3px_3px_0px_0px_#0f172a] md:shadow-[6px_6px_0px_0px_#0f172a] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[4px_4px_0px_0px_#0f172a] active:translate-x-[4px] active:translate-y-[4px] active:shadow-none transition-all flex items-center gap-2"
              >
                <RotateCcw className="w-4 h-4" /> Reset
              </button>
              <button
                onClick={handleSave}
                disabled={isSaving}
                className={`flex-1 md:flex-none justify-center px-4 md:px-8 py-2.5 md:py-3 min-h-[44px] border-2 md:border-4 border-slate-900 bg-indigo-600 text-white font-black uppercase tracking-widest text-xs shadow-[3px_3px_0px_0px_#0f172a] md:shadow-[6px_6px_0px_0px_#0f172a] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[4px_4px_0px_0px_#0f172a] active:translate-x-[4px] active:translate-y-[4px] active:shadow-none transition-all flex items-center gap-2 ${isSaving ? "opacity-30 cursor-not-allowed shadow-none" : ""}`}
              >
                {isSaving ? "Menyimpan..." : (
                  <>
                    <Save className="w-4 h-4" /> Simpan Branding
                  </>
                )}
              </button>
            </div>
          </div>

          {saveStatus !== "idle" && (
            <div className={`mt-4 md:mt-6 p-3.5 md:p-4 border-2 md:border-4 flex items-center gap-3 animate-bounce ${saveStatus === "success" ? "bg-emerald-50 border-emerald-900 text-emerald-900" : "bg-rose-50 border-rose-900 text-rose-900"}`}>
              {saveStatus === "success" ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : <Info className="w-5 h-5 shrink-0" />}
              <span className="font-black uppercase tracking-wider text-xs">{message}</span>
            </div>
          )}
        </div>

        {/* Branding Form */}
        <div className="grid grid-cols-1 lg:grid-cols-2">
          {/* Logo & Identity Section */}
          <div className="p-4 md:p-8 space-y-8 md:space-y-10 border-b-4 lg:border-b-0 lg:border-r-4 border-slate-900">
            <div className="space-y-6">
               <div className="flex items-center gap-2 text-indigo-600">
                 <ImageIcon className="w-6 h-6" />
                 <h3 className="text-xl font-black uppercase tracking-tight">Logo & Identitas Utama</h3>
               </div>
               
               <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                 <div className="space-y-4">
                    <label className="block text-xs font-black uppercase tracking-widest text-slate-500">Logo Frontend (Image)</label>
                    <div 
                      className="aspect-video border-4 border-dashed border-slate-300 bg-slate-50 relative flex flex-col items-center justify-center overflow-hidden cursor-pointer hover:border-indigo-600 transition-all group"
                      onClick={() => logoFileInputRef.current?.click()}
                    >
                      {formData.logoUrl ? (
                        <>
                          <img src={formData.logoUrl} alt="Logo Preview" className="w-full h-full object-contain p-4" />
                          <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all">
                            <UploadCloud className="text-white w-8 h-8" />
                          </div>
                        </>
                      ) : (
                        <>
                          <UploadCloud className="text-slate-300 w-10 h-10 mb-2" />
                          <span className="text-[10px] font-black uppercase text-slate-400">Pilih File Logo</span>
                        </>
                      )}
                    </div>
                    <input 
                      type="file" 
                      ref={logoFileInputRef} 
                      onChange={handleLogoUpload} 
                      className="hidden" 
                      accept="image/*" 
                    />
                     {formData.logoUrl && (
                      <button 
                        onClick={() => setFormData({ ...formData, logoUrl: "" })}
                        className="text-[10px] font-black uppercase text-rose-600 hover:underline flex items-center gap-1.5 py-2 min-h-[36px]"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Hapus Logo & Pakai Teks
                      </button>
                    )}
                 </div>

                 <div className="space-y-4">
                    <label className="block text-xs font-black uppercase tracking-widest text-slate-500">Logo Text (Fallback)</label>
                    <input 
                      type="text"
                      value={formData.logoText}
                      onChange={(e) => setFormData({ ...formData, logoText: e.target.value })}
                      className="w-full px-4 md:px-5 py-3 border-2 md:border-4 border-slate-900 bg-white font-black text-lg md:text-xl uppercase tracking-tighter shadow-[3px_3px_0px_0px_#0f172a] md:shadow-[6px_6px_0px_0px_#0f172a] focus:outline-none focus:translate-x-[2px] focus:translate-y-[2px] focus:shadow-[4px_4px_0px_0px_#0f172a] transition-all"
                      placeholder="e.g. ZENDIIX"
                    />
                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-tight">Teks ini muncul jika gambar logo tidak diatur.</p>
                 </div>
               </div>
            </div>

            <div className="space-y-6 pt-10 border-t-2 border-slate-100">
               <div className="flex items-center gap-2 text-indigo-600">
                 <Globe className="w-6 h-6" />
                 <h3 className="text-xl font-black uppercase tracking-tight">Judul Browser & Favicon (SEO)</h3>
               </div>

               <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  {/* Favicon Upload */}
                  <div className="space-y-4">
                     <label className="block text-xs font-black uppercase tracking-widest text-slate-500">Favicon Website (.ico / .png / .jpg)</label>
                     <div 
                       className="w-16 h-16 border-4 border-dashed border-slate-300 bg-slate-50 relative flex flex-col items-center justify-center overflow-hidden cursor-pointer hover:border-indigo-600 transition-all group shadow-[4px_4px_0px_0px_#0f172a]"
                       onClick={() => faviconFileInputRef.current?.click()}
                     >
                       {formData.faviconUrl ? (
                         <>
                           <img src={formData.faviconUrl} alt="Favicon Preview" className="w-8 h-8 object-contain" />
                           <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all">
                             <UploadCloud className="text-white w-4 h-4" />
                           </div>
                         </>
                       ) : (
                         <>
                           <UploadCloud className="text-slate-300 w-6 h-6" />
                         </>
                       )}
                     </div>
                     <input 
                       type="file" 
                       ref={faviconFileInputRef} 
                       onChange={handleFaviconUpload} 
                       className="hidden" 
                       accept="image/*" 
                     />
                     <div className="flex flex-col gap-1.5">
                       <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tight">Ikon tab browser (Disarankan gambar persegi format PNG/ICO).</span>
                       {formData.faviconUrl && (
                         <button 
                           onClick={() => setFormData({ ...formData, faviconUrl: "" })}
                           className="text-[10px] font-black uppercase text-rose-600 hover:underline flex items-center gap-1 self-start"
                         >
                           <Trash2 className="w-3 h-3" /> Hapus Favicon
                         </button>
                       )}
                     </div>
                  </div>

                  {/* Browser Title */}
                  <div className="space-y-4">
                     <label className="block text-xs font-black uppercase tracking-widest text-slate-500">Judul Browser (Meta Title)</label>
                     <input 
                       type="text"
                       value={formData.browserTitle || ""}
                       onChange={(e) => setFormData({ ...formData, browserTitle: e.target.value })}
                       className="w-full px-5 py-3 border-4 border-slate-900 bg-white font-black text-sm uppercase tracking-tight shadow-[6px_6px_0px_0px_#0f172a] focus:outline-none focus:translate-x-[2px] focus:translate-y-[2px] focus:shadow-[4px_4px_0px_0px_#0f172a] transition-all"
                       placeholder="e.g. ZENDIIX SOFTLENS - PREMIUM QUALITY"
                     />
                     <p className="text-[9px] font-bold text-slate-400 uppercase tracking-tight">Judul tab browser & nama utama yang terindeks pencarian.</p>
                  </div>
               </div>

               {/* Browser Tab Preview */}
               <div className="border-4 border-slate-900 bg-slate-100 p-3 shadow-[6px_6px_0px_0px_#0f172a] rounded">
                 <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-2">Simulasi Tampilan Tab Browser:</p>
                 <div className="flex items-center bg-white border-2 border-slate-900 rounded px-3 py-1.5 max-w-xs gap-2 shadow-[2px_2px_0px_0px_#0f172a]">
                   <div className="w-4 h-4 rounded-sm bg-slate-100 overflow-hidden flex items-center justify-center shrink-0">
                     {formData.faviconUrl ? (
                       <img src={formData.faviconUrl} alt="Favicon preview" className="w-3.5 h-3.5 object-contain" />
                     ) : (
                       <span className="text-[9px] font-black text-indigo-600 font-mono">Z</span>
                     )}
                   </div>
                   <span className="text-xs font-bold text-slate-800 truncate max-w-[180px]">
                     {formData.browserTitle || formData.logoText || "ZENDIIX"}
                   </span>
                   <span className="text-[9px] text-slate-400 font-bold ml-auto shrink-0 select-none">✕</span>
                 </div>
               </div>
            </div>

            <div className="space-y-6 pt-10 border-t-2 border-slate-100">
               <div className="flex items-center gap-2 text-indigo-600">
                 <Info className="w-6 h-6" />
                 <h3 className="text-xl font-black uppercase tracking-tight">Tentang Brand (Footer)</h3>
               </div>
               
               <div className="space-y-2">
                  <label className="block text-xs font-black uppercase tracking-widest text-slate-500">Profil Singkat / Slogan</label>
                  <textarea 
                    rows={4}
                    value={formData.footerAboutText}
                    onChange={(e) => setFormData({ ...formData, footerAboutText: e.target.value })}
                    className="w-full px-5 py-4 border-4 border-slate-900 bg-white font-bold text-sm tracking-wide shadow-[6px_6px_0px_0px_#0f172a] focus:outline-none focus:translate-x-[2px] focus:translate-y-[2px] focus:shadow-[4px_4px_0px_0px_#0f172a] transition-all resize-none font-sans"
                    placeholder="e.g. Destinasi terbaik untuk koleksi softlens premium yang nyaman dan estetik..."
                  />
                  <p className="text-[10px] font-bold text-slate-400 mt-2 uppercase tracking-wide">Deskripsi ini ditampilkan pada bagian 'Tentang' di footer website.</p>
               </div>
            </div>
          </div>

          {/* Announcement Banner Section */}
          <div className="p-8 space-y-10 bg-slate-50/50">
            <div className="space-y-6">
               <div className="flex items-center gap-2 text-indigo-600">
                 <Megaphone className="w-6 h-6" />
                 <h3 className="text-xl font-black uppercase tracking-tight">Pengumuman Ticker</h3>
               </div>

               <div className="space-y-6">
                 {formData.announcementTexts.map((text, idx) => (
                   <div key={idx} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="block text-xs font-black uppercase tracking-widest text-slate-500">Slide Pengumuman #{idx + 1}</label>
                        {formData.announcementTexts.length > 1 && (
                          <button 
                            onClick={() => {
                              const newTexts = formData.announcementTexts.filter((_, i) => i !== idx);
                              setFormData({ ...formData, announcementTexts: newTexts });
                            }}
                            className="text-[10px] font-black uppercase text-rose-600 hover:underline"
                          >
                            Hapus Baris
                          </button>
                        )}
                      </div>
                      <input 
                        type="text"
                        value={text}
                        onChange={(e) => {
                          const newTexts = [...formData.announcementTexts];
                          newTexts[idx] = e.target.value;
                          setFormData({ ...formData, announcementTexts: newTexts });
                        }}
                        className="w-full px-4 md:px-5 py-3 md:py-4 border-2 md:border-4 border-slate-900 bg-white font-bold text-sm tracking-wide shadow-[3px_3px_0px_0px_#0f172a] md:shadow-[6px_6px_0px_0px_#0f172a] focus:outline-none focus:translate-x-[2px] focus:translate-y-[2px] focus:shadow-[4px_4px_0px_0px_#0f172a] transition-all"
                        placeholder="e.g. FLASH SALE! DISKON HINGGA 50% UNTUK SEMUA PRODUK"
                      />
                   </div>
                 ))}

                 <button 
                  onClick={() => setFormData({ ...formData, announcementTexts: [...formData.announcementTexts, ""] })}
                  className="w-full py-3.5 md:py-4 min-h-[44px] border-2 md:border-4 border-dashed border-slate-400 text-slate-500 hover:border-indigo-600 hover:text-indigo-600 font-black uppercase tracking-widest text-[10px] transition-all"
                 >
                   + Tambah Slide Pengumuman
                 </button>
               </div>
            </div>
          </div>
        </div>
      </div>

      {/* BANNER PROMOTION SECTION */}
      <div className="mt-8 md:mt-16 bg-white border-2 md:border-4 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] md:shadow-[12px_12px_0px_0px_#0f172a] overflow-hidden">
        <div className="p-4 md:p-8 border-b-2 md:border-b-4 border-slate-900 flex items-center justify-between bg-slate-50">
          <h2 className="text-lg md:text-2xl font-black text-slate-900 flex items-center gap-2 uppercase tracking-wider md:tracking-widest leading-tight">
            <UploadCloud className="w-7 h-7 md:w-8 md:h-8 border-2 border-slate-900 bg-indigo-100 p-1 shadow-[2px_2px_0px_0px_#0f172a] shrink-0" />
            Manajemen Banner Promosi (Sliding)
          </h2>
        </div>

        <div className="p-4 md:p-8 space-y-8 md:space-y-12">
          {/* Banner Upload Manager Integrated */}
          <BannerUploadSection />

          {/* List of active banners */}
          <div className="border-t-2 border-slate-100 pt-8 md:pt-10">
            <h3 className="text-lg md:text-xl font-black text-slate-900 mb-4 md:mb-6 uppercase tracking-tight flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-indigo-600" />
              Banner Aktif Saat Ini ({banners.length})
            </h3>

            {banners.length === 0 ? (
              <div className="p-8 md:p-12 border-2 md:border-4 border-dashed border-slate-300 bg-slate-50 text-center flex flex-col items-center justify-center">
                <UploadCloud className="w-10 h-10 md:w-12 md:h-12 text-slate-300 mb-3 md:mb-4" />
                <p className="text-sm font-black text-slate-500 uppercase tracking-widest">
                  Belum Ada Banner Kustom
                </p>
                <p className="text-xs font-bold text-slate-400 mt-1 uppercase tracking-widest leading-relaxed">
                  Sistem akan menampilkan banner fallback default. Silakan tambahkan banner baru di atas!
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 md:gap-6">
                {banners.map((item, idx) => (
                  <div 
                    key={item.id || idx} 
                    className="bg-white border-2 md:border-4 border-slate-900 shadow-[3px_3px_0px_0px_#0f172a] md:shadow-[6px_6px_0px_0px_#0f172a] overflow-hidden flex flex-col group"
                  >
                    <div className="relative aspect-[4/5] bg-slate-100 border-b-2 border-slate-900 overflow-hidden">
                      <img 
                        src={item.imageUrl} 
                        alt={`Banner ${idx + 1}`} 
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                      <button 
                        onClick={async () => {
                          if (confirm("Hapus banner ini?")) {
                            await deleteBanner(item.id!);
                          }
                        }}
                        aria-label={`Hapus Banner ${idx + 1}`}
                        className="absolute top-2 right-2 min-w-[38px] min-h-[38px] flex items-center justify-center bg-rose-600 text-white rounded border-2 border-slate-900 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-all hover:bg-rose-700 shadow-sm"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="p-2 bg-slate-50">
                       <p className="text-[9px] font-black uppercase text-slate-400 tracking-wider">Slide {idx + 1}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* Helper Sub-component for Banner Upload within Branding Tab */
const BannerUploadSection = () => {
  const [imageUrl, setImageUrl] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      compressImageFile(file, 1200, 600, 0.7).then(compressedUrl => {
        setPreviewUrl(compressedUrl);
        setImageUrl(compressedUrl);
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageUrl) return;
    setIsUploading(true);
    try {
      await addBanner({ imageUrl, linkUrl });
      setImageUrl("");
      setLinkUrl("");
      setPreviewUrl(null);
      alert("Banner ditambahkan!");
    } catch (err) {
      alert("Gagal tambah banner.");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="bg-slate-50 border-2 md:border-4 border-slate-900 p-4 md:p-8 shadow-[4px_4px_0px_0px_#0f172a] md:shadow-[8px_8px_0px_0px_#0f172a]">
       <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-10">
         <div className="space-y-4 md:space-y-6">
            <h4 className="text-base md:text-lg font-black uppercase tracking-tight flex items-center gap-2">
               <UploadCloud className="w-5 h-5 text-indigo-600" />
               Upload Banner Baru
            </h4>
            
            <div 
               className="aspect-[4/5] border-2 md:border-4 border-dashed border-slate-300 bg-white relative flex flex-col items-center justify-center cursor-pointer hover:border-indigo-600 transition-all overflow-hidden"
               onClick={() => fileInputRef.current?.click()}
            >
               {previewUrl ? (
                 <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
               ) : (
                 <div className="text-center p-6">
                    <UploadCloud className="w-10 h-10 md:w-12 md:h-12 text-slate-300 mx-auto mb-3 md:mb-4" />
                    <p className="text-xs font-black uppercase text-slate-400 tracking-widest">Pilih Gambar (Ratio 4:5)</p>
                 </div>
               )}
            </div>
            <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/*" />
         </div>

         <div className="space-y-5 md:space-y-8 flex flex-col justify-center">
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="block text-xs font-black uppercase tracking-widest text-slate-500">Target Link (URL - Opsional)</label>
                <div className="relative">
                   <LinkIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                   <input 
                     type="text"
                     value={linkUrl}
                     onChange={(e) => setLinkUrl(e.target.value)}
                     className="w-full pl-11 pr-4 py-3 md:py-4 border-2 md:border-4 border-slate-900 font-bold text-xs shadow-[3px_3px_0px_0px_#0f172a] md:shadow-[4px_4px_0px_0px_#0f172a] focus:outline-none"
                     placeholder="https://iklan.com"
                   />
                </div>
              </div>
            </div>

            <button
               onClick={handleSubmit}
               disabled={!imageUrl || isUploading}
               className={`w-full py-4 md:py-5 min-h-[48px] bg-indigo-600 border-2 md:border-4 border-slate-900 text-white font-black uppercase tracking-widest text-xs shadow-[4px_4px_0px_0px_#0f172a] md:shadow-[6px_6px_0px_0px_#0f172a] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all ${(!imageUrl || isUploading) ? "opacity-50 grayscale cursor-not-allowed" : ""}`}
            >
               {isUploading ? "SEDANG MENGUPLOAD..." : "TAMBAHKAN KE SLIDE"}
            </button>

            <div className="p-3.5 md:p-4 bg-amber-50 border-2 md:border-4 border-amber-900">
               <p className="text-[10px] font-bold text-amber-900 leading-relaxed uppercase tracking-wider">
                  ⚠️ Gunakan gambar dengan rasio 4:5 (Portrait) agar pas dengan tampilan mobile storefront.
               </p>
            </div>
         </div>
       </div>
    </div>
  );
};

