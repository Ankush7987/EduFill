import React, { useState, useEffect, useRef } from 'react';
import {
  Image as ImageIcon,
  Upload,
  Trash2,
  Edit3,
  Eye,
  EyeOff,
  ArrowUp,
  ArrowDown,
  Link as LinkIcon,
  Smartphone,
  ExternalLink,
  Plus,
  X,
  Loader2,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import imageCompression from 'browser-image-compression';
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../../../firebase';

const QUICK_APP_ROUTES = [
  { label: 'Exams Tab', value: '/(tabs)/exams' },
  { label: 'Scan Vault', value: '/(tabs)/scan-vault' },
  { label: 'Blogs Tab', value: '/(tabs)/blogs' },
  { label: 'Support Tab', value: '/(tabs)/support' },
];

export default function AppBannersTab() {
  const fileInputRef = useRef(null);

  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reorderingId, setReorderingId] = useState(null);
  const [statusMessage, setStatusMessage] = useState({ type: '', text: '' });

  // Form State (Create + Edit)
  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [directImageUrl, setDirectImageUrl] = useState('');
  const [actionType, setActionType] = useState('none'); // 'none' | 'screen' | 'url'
  const [actionTarget, setActionTarget] = useState('');
  const [order, setOrder] = useState(1);
  const [active, setActive] = useState(true);

  // Real-time Firestore listener (same collection mobile app reads)
  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, 'home_banners'),
      (snapshot) => {
        const list = snapshot.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (Number(a.order) || 999) - (Number(b.order) || 999));

        setBanners(list);
        setLoading(false);
      },
      (err) => {
        console.error('Failed to load home_banners:', err);
        setLoading(false);
        showNotice('error', 'Banners load nahi ho paaye. Firestore rules check karein.');
      }
    );

    return () => unsubscribe();
  }, []);

  // Auto-set next order when adding a new banner
  useEffect(() => {
    if (!editingId) {
      const maxOrder = banners.reduce((max, b) => Math.max(max, Number(b.order) || 0), 0);
      setOrder(maxOrder + 1);
    }
  }, [banners, editingId]);

  const showNotice = (type, text) => {
    setStatusMessage({ type, text });
    setTimeout(() => setStatusMessage({ type: '', text: '' }), 4000);
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setSelectedFile(null);
    setPreviewUrl('');
    setDirectImageUrl('');
    setActionType('none');
    setActionTarget('');
    setActive(true);
    const maxOrder = banners.reduce((max, b) => Math.max(max, Number(b.order) || 0), 0);
    setOrder(maxOrder + 1);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showNotice('error', 'Sirf image files (JPG, PNG, WebP) upload karein.');
      return;
    }

    setSelectedFile(file);
    setDirectImageUrl('');
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
  };

  const uploadBannerImage = async (file) => {
    // Compress for crisp yet super-fast mobile loading
    let fileToUpload = file;
    try {
      fileToUpload = await imageCompression(file, {
        maxSizeMB: 0.6,
        maxWidthOrHeight: 1400,
        useWebWorker: true,
      });
    } catch (compressionErr) {
      console.warn('Compression skipped, uploading original file:', compressionErr);
    }

    // 1. Primary: Existing Cloudinary setup (fast CDN, zero CORS issues)
    try {
      const formData = new FormData();
      formData.append('file', fileToUpload);
      formData.append('upload_preset', 'edufill_docs');

      const res = await fetch('https://api.cloudinary.com/v1_1/dvocl6wvq/image/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (res.ok && data.secure_url) {
        return data.secure_url;
      }
      throw new Error(data?.error?.message || 'Cloudinary upload failed');
    } catch (cloudErr) {
      console.warn('Cloudinary fallback to Firebase Storage:', cloudErr);
      // 2. Fallback: Firebase Storage
      const storageRef = ref(storage, `home_banners/banner_${Date.now()}_${file.name}`);
      await uploadBytes(storageRef, fileToUpload);
      return await getDownloadURL(storageRef);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const finalPreview = selectedFile ? previewUrl : directImageUrl.trim() || previewUrl;
    if (!finalPreview) {
      showNotice('error', 'Banner image upload karein ya Direct Image URL paste karein.');
      return;
    }

    if (actionType !== 'none' && !actionTarget.trim()) {
      showNotice('error', 'Selected click action ke liye target route ya URL enter karein.');
      return;
    }

    if (actionType === 'url' && !/^https?:\/\//i.test(actionTarget.trim())) {
      showNotice('error', 'Website URL https:// ya http:// se start hona chahiye.');
      return;
    }

    setSaving(true);
    try {
      let imageUrl = directImageUrl.trim() || previewUrl;

      if (selectedFile) {
        imageUrl = await uploadBannerImage(selectedFile);
      }

      const payload = {
        title: title.trim() || 'Edufills App Banner',
        imageUrl,
        actionType,
        actionTarget: actionType === 'none' ? '' : actionTarget.trim(),
        order: Number(order) || 1,
        active,
        updatedAt: serverTimestamp(),
      };

      if (editingId) {
        await updateDoc(doc(db, 'home_banners', editingId), payload);
        showNotice('success', 'Banner update ho gaya — mobile app par turant sync ho raha hai!');
      } else {
        await addDoc(collection(db, 'home_banners'), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        showNotice('success', 'Naya banner live ho gaya — mobile app par abhi dikh raha hoga!');
      }

      resetForm();
    } catch (err) {
      console.error('Banner save failed:', err);
      showNotice('error', `Save fail ho gaya: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (banner) => {
    setEditingId(banner.id);
    setTitle(banner.title || '');
    setSelectedFile(null);
    setPreviewUrl(banner.imageUrl || '');
    setDirectImageUrl(banner.imageUrl || '');
    setActionType(banner.actionType || 'none');
    setActionTarget(banner.actionTarget || '');
    setOrder(banner.order ?? 1);
    setActive(banner.active !== false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleActive = async (banner) => {
    try {
      await updateDoc(doc(db, 'home_banners', banner.id), {
        active: !banner.active,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.error('Toggle active failed:', err);
      showNotice('error', 'Status change nahi ho paya.');
    }
  };

  const handleMove = async (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= banners.length) return;

    const current = banners[index];
    const swapWith = banners[targetIndex];
    setReorderingId(current.id);

    try {
      const currentOrder = Number(current.order) || index + 1;
      const swapOrder = Number(swapWith.order) || targetIndex + 1;

      // Ensure orders actually differ if two items had same order number
      const newCurrentOrder = currentOrder === swapOrder ? targetIndex + 1 : swapOrder;
      const newSwapOrder = currentOrder === swapOrder ? index + 1 : currentOrder;

      await Promise.all([
        updateDoc(doc(db, 'home_banners', current.id), {
          order: newCurrentOrder,
          updatedAt: serverTimestamp(),
        }),
        updateDoc(doc(db, 'home_banners', swapWith.id), {
          order: newSwapOrder,
          updatedAt: serverTimestamp(),
        }),
      ]);
    } catch (err) {
      console.error('Reorder failed:', err);
      showNotice('error', 'Order update nahi ho paya.');
    } finally {
      setReorderingId(null);
    }
  };

  const handleDelete = async (banner) => {
    if (!window.confirm(`"${banner.title || 'This banner'}" ko permanently delete karein?`)) {
      return;
    }

    try {
      await deleteDoc(doc(db, 'home_banners', banner.id));
      if (editingId === banner.id) resetForm();
      showNotice('success', 'Banner delete ho gaya.');
    } catch (err) {
      console.error('Delete failed:', err);
      showNotice('error', 'Banner delete nahi ho paya.');
    }
  };

  const activeCount = banners.filter((b) => b.active).length;
  const hiddenCount = banners.length - activeCount;
  const currentPreviewImage = selectedFile ? previewUrl : directImageUrl.trim() || previewUrl;

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* HEADER + STATS */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-lg shadow-emerald-500/20">
            <Smartphone size={28} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-black text-gray-900 tracking-tight">
                App Home Banners
              </h1>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                REAL-TIME SYNC
              </span>
            </div>
            <p className="text-sm text-gray-500 font-medium mt-0.5">
              Yahan se publish kiye gaye banners seedhe Edufills mobile app ke Home Slider me live update hote hain.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="bg-slate-50 border border-slate-100 px-4 py-2.5 rounded-2xl text-center">
            <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">Total</p>
            <p className="text-xl font-black text-slate-800">{banners.length}</p>
          </div>
          <div className="bg-emerald-50 border border-emerald-100 px-4 py-2.5 rounded-2xl text-center">
            <p className="text-[11px] font-black uppercase tracking-wider text-emerald-600">Live</p>
            <p className="text-xl font-black text-emerald-700">{activeCount}</p>
          </div>
          <div className="bg-amber-50 border border-amber-100 px-4 py-2.5 rounded-2xl text-center">
            <p className="text-[11px] font-black uppercase tracking-wider text-amber-600">Hidden</p>
            <p className="text-xl font-black text-amber-700">{hiddenCount}</p>
          </div>
        </div>
      </div>

      {/* NOTIFICATION BAR */}
      {statusMessage.text && (
        <div
          className={`p-4 rounded-2xl border font-bold text-sm flex items-center justify-between shadow-sm animate-in slide-in-from-top-2 ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 size={18} />
            <span>{statusMessage.text}</span>
          </div>
          <button
            onClick={() => setStatusMessage({ type: '', text: '' })}
            className="p-1 hover:bg-black/5 rounded-lg"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* MAIN GRID: FORM (LEFT) + LIVE LIST (RIGHT) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT: ADD / EDIT FORM */}
        <div className="xl:col-span-5 bg-white rounded-3xl border border-gray-100 shadow-sm p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-gray-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gray-900 text-white flex items-center justify-center">
                {editingId ? <Edit3 size={17} /> : <Plus size={18} />}
              </div>
              <div>
                <h2 className="text-lg font-black text-gray-900">
                  {editingId ? 'Edit Banner Card' : 'Add New Banner Card'}
                </h2>
                <p className="text-xs font-semibold text-gray-400">
                  Recommended size: 1080 × 470 px (16:7 landscape)
                </p>
              </div>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-bold text-gray-500 hover:text-gray-900 bg-gray-100 px-3 py-1.5 rounded-xl flex items-center gap-1"
              >
                <X size={14} /> Cancel
              </button>
            )}
          </div>

          {/* LIVE MOBILE HEADER PREVIEW */}
          <div className="rounded-2xl bg-gradient-to-br from-[#085A56] to-[#0B6B65] p-4 shadow-inner">
            <div className="flex items-center justify-between mb-2.5 px-1">
              <span className="text-[10px] font-black tracking-widest uppercase text-emerald-200/90 flex items-center gap-1.5">
                <Sparkles size={12} /> Mobile App Preview
              </span>
              <span className="text-[10px] font-bold text-white/70">16:7 Ratio</span>
            </div>
            <div className="w-full aspect-[16/7] rounded-2xl overflow-hidden border border-white/25 bg-white/10 flex items-center justify-center shadow-lg">
              {currentPreviewImage ? (
                <img
                  src={currentPreviewImage}
                  alt="Banner Preview"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="text-center text-white/75 px-4">
                  <ImageIcon size={28} className="mx-auto mb-1.5 opacity-80" />
                  <p className="text-xs font-bold">Upload image to preview live card</p>
                </div>
              )}
            </div>
            <div className="flex justify-center items-center gap-1.5 mt-3">
              <span className="w-5 h-1.5 rounded-full bg-[#F5C451]" />
              <span className="w-1.5 h-1.5 rounded-full bg-white/35" />
              <span className="w-1.5 h-1.5 rounded-full bg-white/35" />
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* UPLOAD BUTTON */}
            <div>
              <label className="block text-xs font-black text-gray-500 uppercase tracking-wider mb-2">
                Banner Image
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-3.5 px-4 rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/60 hover:bg-emerald-50 text-emerald-800 font-bold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Upload size={18} />
                {selectedFile ? `Selected: ${selectedFile.name}` : 'Choose Banner Image from PC'}
              </button>
            </div>

            {/* OPTIONAL DIRECT URL */}
            <div>
              <label className="block text-xs font-black text-gray-400 uppercase tracking-wider mb-1.5">
                Or Paste Direct Image URL (Optional)
              </label>
              <input
                type="url"
                value={directImageUrl}
                onChange={(e) => {
                  setDirectImageUrl(e.target.value);
                  if (e.target.value) {
                    setSelectedFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }
                }}
                placeholder="https://res.cloudinary.com/..."
                className="w-full bg-gray-50 border-2 border-gray-200 focus:border-emerald-500 focus:bg-white rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-700 outline-none transition-all"
              />
            </div>

            {/* TITLE & ORDER */}
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="block text-xs font-black text-gray-500 uppercase tracking-wider mb-1.5">
                  Banner Label (Admin Reference)
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. NEET 2026 Form Alert"
                  className="w-full bg-gray-50 border-2 border-gray-200 focus:border-emerald-500 focus:bg-white rounded-xl px-4 py-2.5 text-sm font-bold text-gray-700 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-black text-gray-500 uppercase tracking-wider mb-1.5">
                  Slide Order
                </label>
                <input
                  type="number"
                  min="1"
                  value={order}
                  onChange={(e) => setOrder(e.target.value)}
                  className="w-full bg-gray-50 border-2 border-gray-200 focus:border-emerald-500 focus:bg-white rounded-xl px-4 py-2.5 text-sm font-black text-gray-800 outline-none"
                />
              </div>
            </div>

            {/* CLICK ACTION */}
            <div>
              <label className="block text-xs font-black text-gray-500 uppercase tracking-wider mb-2">
                On Banner Tap Action
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'none', label: 'No Action' },
                  { id: 'screen', label: 'App Screen' },
                  { id: 'url', label: 'Website URL' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setActionType(opt.id);
                      if (opt.id === 'none') setActionTarget('');
                    }}
                    className={`py-2.5 px-3 rounded-xl text-xs font-black border-2 transition-all ${
                      actionType === opt.id
                        ? 'bg-gray-900 text-white border-gray-900 shadow-sm'
                        : 'bg-gray-50 text-gray-600 border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {actionType === 'screen' && (
              <div className="space-y-2 bg-slate-50 p-3.5 rounded-2xl border border-slate-200/70">
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_APP_ROUTES.map((r) => (
                    <button
                      key={r.value}
                      type="button"
                      onClick={() => setActionTarget(r.value)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                        actionTarget === r.value
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white text-emerald-700 border border-emerald-200 hover:bg-emerald-50'
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={actionTarget}
                  onChange={(e) => setActionTarget(e.target.value)}
                  placeholder="/(tabs)/exams"
                  className="w-full bg-white border-2 border-gray-200 focus:border-emerald-500 rounded-xl px-3.5 py-2 text-sm font-semibold text-gray-700 outline-none"
                />
              </div>
            )}

            {actionType === 'url' && (
              <div>
                <input
                  type="url"
                  value={actionTarget}
                  onChange={(e) => setActionTarget(e.target.value)}
                  placeholder="https://edufills.com/..."
                  className="w-full bg-gray-50 border-2 border-gray-200 focus:border-emerald-500 focus:bg-white rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-700 outline-none"
                />
              </div>
            )}

            {/* ACTIVE TOGGLE */}
            <label className="flex items-center justify-between p-3.5 bg-gray-50 rounded-2xl border border-gray-200 cursor-pointer">
              <div>
                <p className="text-sm font-bold text-gray-800">Publish Immediately</p>
                <p className="text-xs text-gray-500 font-medium">
                  Off rakhne par banner draft/hidden mode me save hoga
                </p>
              </div>
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="w-5 h-5 accent-emerald-600 rounded cursor-pointer"
              />
            </label>

            <button
              type="submit"
              disabled={saving}
              className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-black py-3.5 rounded-2xl shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2 transition-all active:scale-[0.99]"
            >
              {saving ? (
                <>
                  <Loader2 size={19} className="animate-spin" /> Uploading & Syncing...
                </>
              ) : editingId ? (
                <>
                  <CheckCircle2 size={19} /> Save Banner Changes
                </>
              ) : (
                <>
                  <Upload size={19} /> Publish Live to App
                </>
              )}
            </button>
          </form>
        </div>

        {/* RIGHT: EXISTING BANNERS LIST */}
        <div className="xl:col-span-7 bg-white rounded-3xl border border-gray-100 shadow-sm p-6">
          <div className="flex items-center justify-between border-b border-gray-100 pb-4 mb-5">
            <div>
              <h2 className="text-lg font-black text-gray-900">
                Active & Scheduled Slider Queue
              </h2>
              <p className="text-xs font-semibold text-gray-400">
                Up/Down arrows se slide sequence turant change karein
              </p>
            </div>
          </div>

          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center text-gray-400">
              <Loader2 size={32} className="animate-spin text-emerald-500 mb-3" />
              <p className="text-sm font-bold">Loading banners from Firestore...</p>
            </div>
          ) : banners.length === 0 ? (
            <div className="py-20 text-center bg-gray-50 rounded-3xl border-2 border-dashed border-gray-200 px-6">
              <ImageIcon size={42} className="mx-auto text-gray-300 mb-3" />
              <h3 className="text-base font-black text-gray-700">Abhi koi banner nahi hai</h3>
              <p className="text-sm text-gray-400 mt-1 max-w-sm mx-auto">
                Left panel se apna pehla 1080×470 px banner upload karein — wo turant Edufills mobile app par dikhne lagega.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {banners.map((banner, index) => (
                <div
                  key={banner.id}
                  className={`rounded-2xl border-2 p-4 transition-all ${
                    banner.active
                      ? 'border-gray-100 bg-white hover:border-emerald-200 shadow-sm'
                      : 'border-dashed border-gray-200 bg-gray-50/70 opacity-75'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
                    {/* THUMBNAIL */}
                    <div className="w-full sm:w-52 aspect-[16/7] rounded-xl overflow-hidden bg-slate-100 border border-gray-200 flex-shrink-0 relative">
                      <img
                        src={banner.imageUrl}
                        alt={banner.title}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-2 left-2 bg-gray-900/85 text-white text-[10px] font-black px-2 py-0.5 rounded-md backdrop-blur-sm">
                        Slide #{index + 1}
                      </span>
                    </div>

                    {/* DETAILS */}
                    <div className="flex-1 min-w-0 space-y-2 w-full">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-black text-gray-900 truncate">
                          {banner.title || 'Untitled Banner'}
                        </h3>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider flex-shrink-0 ${
                            banner.active
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-gray-200 text-gray-600'
                          }`}
                        >
                          {banner.active ? 'Live' : 'Hidden'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 text-xs font-semibold text-gray-500">
                        {banner.actionType === 'screen' ? (
                          <span className="inline-flex items-center gap-1 bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-lg">
                            <Smartphone size={12} /> App Route: {banner.actionTarget}
                          </span>
                        ) : banner.actionType === 'url' ? (
                          <a
                            href={banner.actionTarget}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 bg-blue-50 text-blue-700 px-2.5 py-1 rounded-lg hover:underline truncate max-w-full"
                          >
                            <ExternalLink size={12} /> {banner.actionTarget}
                          </a>
                        ) : (
                          <span className="inline-flex items-center gap-1 bg-gray-100 text-gray-500 px-2.5 py-1 rounded-lg">
                            <LinkIcon size={12} /> No tap action (Display only)
                          </span>
                        )}
                      </div>

                      {/* ACTIONS BAR */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={index === 0 || reorderingId === banner.id}
                          onClick={() => handleMove(index, -1)}
                          title="Move Earlier"
                          className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 disabled:opacity-35 text-gray-700 transition-colors"
                        >
                          <ArrowUp size={15} />
                        </button>
                        <button
                          type="button"
                          disabled={index === banners.length - 1 || reorderingId === banner.id}
                          onClick={() => handleMove(index, 1)}
                          title="Move Later"
                          className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 disabled:opacity-35 text-gray-700 transition-colors"
                        >
                          <ArrowDown size={15} />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleActive(banner)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                            banner.active
                              ? 'bg-amber-50 hover:bg-amber-100 text-amber-700'
                              : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {banner.active ? (
                            <>
                              <EyeOff size={14} /> Hide
                            </>
                          ) : (
                            <>
                              <Eye size={14} /> Make Live
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleEdit(banner)}
                          className="px-3 py-1.5 rounded-xl text-xs font-bold bg-blue-50 hover:bg-blue-100 text-blue-700 flex items-center gap-1.5 transition-colors"
                        >
                          <Edit3 size={14} /> Edit
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDelete(banner)}
                          className="px-3 py-1.5 rounded-xl text-xs font-bold bg-red-50 hover:bg-red-100 text-red-600 flex items-center gap-1.5 transition-colors ml-auto"
                        >
                          <Trash2 size={14} /> Delete
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}