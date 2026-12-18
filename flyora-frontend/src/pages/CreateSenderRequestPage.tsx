import { categories, Dimensions, getDimensions, inputClass, labelClass, ParcelFiles, PriceEstimate, SecurePhoto, todayIST, validateRoute } from '../components/CreationFields';
import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Package, MapPin, Calendar, Scale, FileText, User, Phone, Home } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { apiFetch, publishCreation } from '../utils/api';
import { Sidebar } from '../components/Sidebar';
import { HeaderProfileDropdown } from '../components/ui/HeaderProfileDropdown';
import { NotificationDropdown } from '../components/ui/NotificationDropdown';
import { LocationAutocomplete } from '../components/ui/LocationAutocomplete';
import { useKycValidation } from '../hooks/useKycValidation';
import { KycValidationModal } from '../components/ui/KycValidationModal';
import { trackEvent } from '../utils/analytics';
import '../pages/dashboard.css';

const CreateSenderRequestPage: React.FC = () => {
  const [params] = useSearchParams();
  const editId = params.get('edit');
  return <SenderForm key={editId ?? 'create'} editId={editId} />;
};

function SenderForm({ editId }: { editId: string | null }) {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const [version, setVersion] = useState('');
  const [pending, setPending] = useState(false);
  const [kept, setKept] = useState<number[]>([]);
  const [legacyPhotos, setLegacyPhotos] = useState<string[]>([]);
  const editing = editId !== null;
  const { validateAction, isModalOpen, closeModal, kycStatus } = useKycValidation();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    pickup: '',
    dropoff: '',
    weight: '',
    category: 'Electronics',
    description: '',
    deliveryDate: '',
    receiverName: '',
    receiverPhone: '',
    receiverAddress: '', declaredValue: '', contents: '', deliveryTime: ''
  });
  const [sizes, setSizes] = useState(['', '', '']);
  const [errorMsg, setErrorMsg] = useState('');

  const [acknowledged, setAcknowledged] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    if (editId === null) return;
    if (!/^[1-9][0-9]*$/.test(editId)) {
      setErrorMsg('Invalid request. Open Edit from the Sender page.');
      return;
    }
    const controller = new AbortController();
    apiFetch('/api/trips/' + editId + '/?edit=1', { cache: 'no-store', signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        if (!data?.edit_version || String(data.id) !== editId) throw new Error('This request cannot be edited.');
        setFormData({
          pickup: data.from_location, dropoff: data.to_location, weight: String(data.capacity_weight),
          category: data.aircraft || 'General', description: data.description || '',
          deliveryDate: data.arrival_date, deliveryTime: data.timezone && data.arrival_time !== '23:59:59'
            ? data.arrival_time?.slice(0, 5) || '' : '',
          receiverName: data.receiver_name || '', receiverPhone: data.receiver_phone || '',
          receiverAddress: data.receiver_address || '', contents: data.contents || '',
          declaredValue: String(data.declared_value ?? ''),
        });
        if (data.dimensions) setSizes(data.dimensions.map(String));
        setKept(Array.from({ length: data.parcel_photo_count || 0 }, (_, i) => i));
        setLegacyPhotos(data.parcel_images || []);
        setPending(!!data.pending_traveler);
        setVersion(data.edit_version);
      }).catch(error => {
        if (!controller.signal.aborted) setErrorMsg(error.message || 'Could not open this request.');
      });
    return () => controller.abort();
  }, [editId]);

  const route = {
    origin: formData.pickup.trim(), destination: formData.dropoff.trim(), weight: formData.weight,
    category: formData.category, delivery_date: formData.deliveryDate, delivery_time: formData.deliveryTime || undefined,
  };
  const canEstimate = route.origin && route.destination && Number(route.weight) > 0 && route.delivery_date >= todayIST()
    && (!sizes.some(Boolean) || sizes.every(v => Number(v) > 0 && Number(v) <= 300));

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || (editing && !version) || !validateAction()) return;
    setErrorMsg('');
    setIsSubmitting(true);

    try {
      const userId = localStorage.getItem('flyora_user_id');
      if (!userId) throw new Error("User session expired. Please log in again.");

      validateRoute(route.origin, route.destination);
      if (route.delivery_date < todayIST()) throw new Error('Choose today or a future delivery date.');
      const weightNum = Number(formData.weight);
      setProgress(0);
      const save = (withdraw = false) => publishCreation({
        ...(editing ? { edit_version: version, keep_photos: kept, withdraw_pending: withdraw } : {}),
        kind: 'parcel', ...route, dimensions: getDimensions(sizes), description: formData.description,
        contents: formData.contents, acknowledged, declared_value: formData.declaredValue,
        receiver_name: formData.receiverName, receiver_phone: formData.receiverPhone, receiver_address: formData.receiverAddress,
      }, files, setProgress, editId ?? undefined);
      let res;
      try {
        res = await save();
      } catch (error: any) {
        if (!editing || !error.requiresWithdrawal) throw error;
        if (!window.confirm(error.message + ' Withdraw the pending request and save?')) {
          setIsSubmitting(false);
          return;
        }
        res = await save(true);
      }

      if (res.data || res.status === 'success') {
        if (editing) {
          sessionStorage.removeItem('flyora_sender_requests');
          sessionStorage.removeItem('flyora_sender_bookings');
          addToast(res.data?.withdrawn ? 'Request saved. Find a traveler again.' : 'Request updated.', 'success');
        } else trackEvent('package_listed', { weight_kg: weightNum, category: formData.category });
        navigate('/sender', { replace: editing });
      } else {
        throw new Error(res.message || "Failed to create sender request");
      }
    } catch (error: any) {
      console.error("Sender request creation failed:", error);
      setErrorMsg(error.message || "Failed to post request. Please check required fields.");
      setIsSubmitting(false);
      window.requestAnimationFrame(() => document.querySelector('[role="alert"]')?.scrollIntoView({ block: 'center' }));
    }
  };

  return (
    <div className="min-h-screen bg-[#FFFDFB] flex flex-col lg:flex-row font-sans relative overflow-x-hidden">
      <Sidebar activeItem="Sender" />

      <main className="flex-1 min-w-0 w-full lg:ml-[240px] flex flex-col min-h-screen relative pb-28 lg:pb-12">
        {/* Subtle Ambient Flyora Teal Background Wave */}
        <div className="absolute top-0 right-0 w-full h-[400px] overflow-hidden pointer-events-none -z-0">
          <svg className="w-full h-full" viewBox="0 0 1440 400" fill="none" preserveAspectRatio="none">
            <path
              d="M620 0 C860 120, 1120 40, 1440 120 L1440 0 Z"
              fill="#F0FDFA"
              fillOpacity="0.7"
            />
            <path
              d="M450 0 C680 160, 1020 180, 1440 60 L1440 0 Z"
              fill="#CCFBF1"
              fillOpacity="0.35"
            />
          </svg>
        </div>

        {/* Top Header - Aligned with Dashboard Layout */}
        <header className="flex h-16 sm:h-20 items-center justify-between px-4 sm:px-8 xl:px-10 shrink-0 relative z-30">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              onClick={() => navigate(-1)}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white border border-slate-200/80 hover:bg-slate-50 hover:border-slate-300 flex items-center justify-center transition-all text-slate-600 shadow-sm shrink-0"
              title="Go Back"
            >
              <ArrowLeft size={18} />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-2xl font-black text-slate-900 tracking-tight truncate">{editing ? 'Edit Sender Request' : 'Create Sender Request'}</h1>
              <p className="text-[11px] sm:text-xs text-slate-500 font-medium truncate hidden sm:block">Post a parcel delivery request to find matching verified travelers</p>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <NotificationDropdown />
            <HeaderProfileDropdown />
          </div>
        </header>

        {/* Content Body - EXACT SAME WIDTH & PADDING AS DASHBOARD (px-4 sm:px-8 xl:px-10) */}
        <div className="px-4 sm:px-8 xl:px-10 space-y-6 relative z-20 pt-2">

          {errorMsg && (
            <div role="alert" className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 text-xs font-bold flex items-center gap-2.5 shadow-sm">
              <div className="w-2 h-2 rounded-full bg-rose-500 shrink-0"></div>
              <div className="flex-1 leading-relaxed">{errorMsg}</div>
            </div>
          )}

          {editing && !version ? (
            <div className="text-sm text-slate-600">
              {errorMsg ? <button className="font-bold text-teal-700" onClick={() => navigate('/sender')}>Back to Sender</button>
                : <p role="status">Loading request…</p>}
            </div>
          ) : (
          <form onSubmit={handleSubmit} onChange={() => setErrorMsg('')} className="space-y-6">
            {editing && <p className="text-sm text-slate-600">
              Editing parcel #{editId}. Review the contents and confirm the declaration before saving.
              {pending && ' A traveler is reviewing this request. Changes to the route, deadline, weight, category or size require a new match. You will be asked before withdrawing.'}
            </p>}
            {/* Section 1: Route */}
            <section className="bg-white rounded-2xl sm:rounded-3xl p-6 sm:p-8 border border-slate-100/90 shadow-[0_4px_25px_rgba(10,22,40,0.02)] transition-all">
              <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-100">
                <div className="w-10 h-10 rounded-xl bg-teal-50 flex items-center justify-center text-flyora-teal border border-teal-100/80">
                  <MapPin size={20} />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">Route Details (All India Search)</h2>
                  <p className="text-xs text-slate-400 font-medium">Specify pickup and destination locations</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                <div className="space-y-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    Pickup Location <span className="text-rose-500">*</span>
                  </label>
                  <LocationAutocomplete
                    name="pickup"
                    value={formData.pickup}
                    onChange={(val) => setFormData(p => ({ ...p, pickup: val }))}
                    placeholder="Type city or airport (e.g. Mumbai, Surat, AMD)..."
                    required
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    Drop-off Location <span className="text-rose-500">*</span>
                  </label>
                  <LocationAutocomplete
                    name="dropoff"
                    value={formData.dropoff}
                    onChange={(val) => setFormData(p => ({ ...p, dropoff: val }))}
                    placeholder="Type city or airport (e.g. Delhi, Bangalore, BLR)..."
                    required
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                    <Calendar size={14} className="text-flyora-teal" /> Delivery By Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    name="deliveryDate" min={todayIST()}
                    required
                    value={formData.deliveryDate}
                    onChange={handleInputChange}
                    className="w-full px-4 py-3 bg-slate-50/80 border border-slate-200/80 rounded-xl text-sm font-medium outline-none focus:bg-white focus:border-flyora-teal focus:ring-2 focus:ring-flyora-teal/15 transition-all"
                  />
                </div>
                <label>
                  <span className={labelClass}>Deliver by time (IST, optional)</span>
                  <input type="time" name="deliveryTime" className={inputClass}
                    value={formData.deliveryTime} onChange={handleInputChange} />
                  <span className="text-xs text-slate-500">Leave blank for end of day in India.</span>
                </label>
              </div>
            </section>

            {/* Section 2: Package */}
            <section className="bg-white rounded-2xl sm:rounded-3xl p-6 sm:p-8 border border-slate-100/90 shadow-[0_4px_25px_rgba(10,22,40,0.02)] transition-all">
              <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-100">
                <div className="w-10 h-10 rounded-xl bg-teal-50 flex items-center justify-center text-flyora-teal border border-teal-100/80">
                  <Package size={20} />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">Package Details</h2>
                  <p className="text-xs text-slate-400 font-medium">Provide accurate dimensions, weight and contents description</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                <div className="space-y-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                    <Scale size={14} className="text-flyora-teal" /> Weight (KG) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    name="weight" max="999.99"
                    required
                    value={formData.weight}
                    onChange={handleInputChange}
                    placeholder="e.g. 5"
                    min="0.1"
                    step={editing ? '0.01' : '0.1'}
                    className="w-full px-4 py-3 bg-slate-50/80 border border-slate-200/80 rounded-xl text-sm font-medium outline-none focus:bg-white focus:border-flyora-teal focus:ring-2 focus:ring-flyora-teal/15 transition-all"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Category <span className="text-rose-500">*</span></label>
                  <select
                    name="category"
                    value={formData.category}
                    onChange={handleInputChange}
                    className="w-full px-4 py-3 bg-slate-50/80 border border-slate-200/80 rounded-xl text-sm font-medium outline-none focus:bg-white focus:border-flyora-teal focus:ring-2 focus:ring-flyora-teal/15 transition-all cursor-pointer"
                  >
                    {editing && !categories.includes(formData.category) && <option>{formData.category}</option>}
                    {categories.map(category => <option key={category}>{category}</option>)}
                  </select>
                </div>

                <div className="md:col-span-2 lg:col-span-1 space-y-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                    <FileText size={14} className="text-flyora-teal" /> Description
                  </label>
                  <input
                    type="text"
                    name="description" maxLength={500}
                    value={formData.description}
                    onChange={handleInputChange}
                    placeholder="Brief description of package..."
                    className="w-full px-4 py-3 bg-slate-50/80 border border-slate-200/80 rounded-xl text-sm font-medium outline-none focus:bg-white focus:border-flyora-teal focus:ring-2 focus:ring-flyora-teal/15 transition-all"
                  />
                </div>
                <Dimensions values={sizes} change={setSizes} />
                <label>
                  <span className={labelClass}>Declared value (₹) *</span>
                  <input className={inputClass} type="number" name="declaredValue" min="0" max="99999999.99"
                    step="0.01" required value={formData.declaredValue} onChange={handleInputChange} />
                  <span className="text-xs text-slate-500">Declaring a value does not provide insurance coverage.</span>
                </label>
                <label>
                  <span className={labelClass}>Actual contents *</span>
                  <input className={inputClass} type="text" name="contents" placeholder="e.g. Two cotton shirts"
                    minLength={2} maxLength={300} required value={formData.contents} onChange={handleInputChange} />
                </label>
                {kept.length > 0 && <div className="md:col-span-full flex flex-wrap gap-3">
                  {kept.map(index => (
                    <div className="relative" key={index}>
                      <SecurePhoto path={'/api/trips/' + editId + '/parcel-photos/' + index + '/'} index={index} />
                      <button type="button" disabled={isSubmitting} aria-label={'Remove saved photo ' + (index + 1)}
                        onClick={() => setKept(list => list.filter(i => i !== index))}
                        className="absolute -top-1 -right-1 bg-flyora-navy text-white rounded-full px-2 py-1 text-xs">×</button>
                    </div>
                  ))}
                </div>}
                {legacyPhotos.length > 0 && <p className="md:col-span-full text-xs text-slate-600">
                  {legacyPhotos.length} earlier photo(s) will stay attached.
                </p>}
                <ParcelFiles files={files} change={setFiles} disabled={isSubmitting} existing={kept.length} />
                <label className="md:col-span-full flex items-start gap-2 text-xs text-slate-600">
                  <input type="checkbox" className="mt-0.5 accent-teal-600" required checked={acknowledged}
                    onChange={e => setAcknowledged(e.target.checked)} />
                  <span>I have declared all contents. My parcel contains no prohibited items and is available for inspection.
                    {formData.category === 'Medicines' && ' I can provide the required prescription.'}
                    {' '}<a className="text-teal-700 font-bold underline" href="/safety" target="_blank" rel="noreferrer">Review restrictions</a>
                  </span>
                </label>
              </div>
            </section>

            {/* Section 3: Receiver Information */}
            <section className="bg-white rounded-2xl sm:rounded-3xl p-6 sm:p-8 border border-slate-100/90 shadow-[0_4px_25px_rgba(10,22,40,0.02)] transition-all">
              <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-100">
                <div className="w-10 h-10 rounded-xl bg-teal-50 flex items-center justify-center text-flyora-teal border border-teal-100/80">
                  <User size={20} />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">Receiver Information</h2>
                  <p className="text-xs text-slate-400 font-medium">Who will receive this parcel at the destination</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="space-y-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Receiver Name *</label>
                  <input
                    type="text"
                    name="receiverName" required minLength={2} maxLength={150}
                    value={formData.receiverName}
                    onChange={handleInputChange}
                    placeholder="e.g. Rahul Sharma"
                    className="w-full px-4 py-3 bg-slate-50/80 border border-slate-200/80 rounded-xl text-sm font-medium outline-none focus:bg-white focus:border-flyora-teal focus:ring-2 focus:ring-flyora-teal/15 transition-all"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Receiver Phone *</label>
                  <input
                    type="text"
                    name="receiverPhone" required inputMode="tel" maxLength={20}
                    value={formData.receiverPhone}
                    onChange={handleInputChange}
                    placeholder="e.g. +91 98765 43210"
                    className="w-full px-4 py-3 bg-slate-50/80 border border-slate-200/80 rounded-xl text-sm font-medium outline-none focus:bg-white focus:border-flyora-teal focus:ring-2 focus:ring-flyora-teal/15 transition-all"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Delivery Address *</label>
                  <input
                    type="text"
                    name="receiverAddress" required minLength={5} maxLength={300}
                    value={formData.receiverAddress}
                    onChange={handleInputChange}
                    placeholder="e.g. Apartment, Street, Landmark"
                    className="w-full px-4 py-3 bg-slate-50/80 border border-slate-200/80 rounded-xl text-sm font-medium outline-none focus:bg-white focus:border-flyora-teal focus:ring-2 focus:ring-flyora-teal/15 transition-all"
                  />
                </div>
              </div>
            </section>

            {!pending && <PriceEstimate route={canEstimate ? { ...route, dimensions: getDimensions(sizes) } : null} />}
            {isSubmitting && files.length > 0 && <div role="status" className="text-sm font-bold text-teal-700">
              {progress < 100 ? `Uploading photos… ${progress}%` : 'Checking and saving photos…'}
              <progress className="w-full accent-teal-600" max="100" value={progress} />
            </div>}
            {/* Bottom Actions */}
            <div className="flex justify-end items-center gap-4 pt-4">
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="px-6 py-3 rounded-xl text-xs font-bold text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-8 py-3 rounded-xl bg-flyora-teal hover:bg-teal-700 text-white text-xs sm:text-sm font-bold shadow-lg shadow-teal-600/20 hover:shadow-xl hover:shadow-teal-600/30 transition-all transform active:scale-95 disabled:opacity-50 flex items-center gap-2"
              >
                {editing ? (isSubmitting ? 'Saving…' : 'Save Changes') : (isSubmitting ? 'Posting Request...' : 'Post Request')}
              </button>
            </div>
          </form>)}

        </div>
      </main>

      <KycValidationModal isOpen={isModalOpen} onClose={closeModal} kycStatus={kycStatus} />
    </div>
  );
};

export default CreateSenderRequestPage;
