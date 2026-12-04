"use client";

import React, { useState, useEffect } from 'react';
import { useAuthStore } from '@/store/useAuthStore';
import { useRouter, useParams } from 'next/navigation';
import apiClient, { extractApiError } from '@/lib/apiClient';
import { Upload, Loader2, Moon, CalendarDays, ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import { toast } from '@/store/useToastStore';
import { getMediaUrl } from '@/lib/format';
import RequireAuth from '@/components/auth/RequireAuth';
import AdminPortalNav from '@/components/admin/AdminPortalNav';
import { SkeletonBlock } from '@/components/ui/StatePrimitives';

const ALL_WEEK_DAYS = [
  { key: 'MON', label: 'Mon' },
  { key: 'TUE', label: 'Tue' },
  { key: 'WED', label: 'Wed' },
  { key: 'THU', label: 'Thu' },
  { key: 'FRI', label: 'Fri' },
  { key: 'SAT', label: 'Sat' },
  { key: 'SUN', label: 'Sun' },
];

function EditCourtContent() {
  const { user } = useAuthStore();
  const router = useRouter();
  const params = useParams();
  const courtId = params?.id;

  const [initialLoading, setInitialLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [unauthorized, setUnauthorized] = useState(false);
  const [error, setError] = useState('');
  const [currentImage, setCurrentImage] = useState<string>('');
  const [operatingDays, setOperatingDays] = useState<string[]>([
    'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'
  ]);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    address: '',
    city: '',
    price_per_hour: '',
    opening_time: '06:00',
    closing_time: '23:00',
    has_ac: false,
    has_parking: false,
    turf_type: 'ASTROTURF'
  });
  const [mainImage, setMainImage] = useState<File | null>(null);

  useEffect(() => {
    if (!user) return;

    const fetchCourt = async () => {
      try {
        setInitialLoading(true);
        const res = await apiClient.get(`/courts/${courtId}/`);
        const c = res.data;
        if (user.role === 'OWNER' && c.owner !== user.id && c.owner_name !== user.username) {
          setUnauthorized(true);
          return;
        }
        setFormData({
          name: c.name || '',
          description: c.description || '',
          address: c.address || '',
          city: c.city || '',
          price_per_hour: c.price_per_hour || '',
          opening_time: c.opening_time ? c.opening_time.slice(0, 5) : '06:00',
          closing_time: c.closing_time ? c.closing_time.slice(0, 5) : '23:00',
          has_ac: !!c.has_ac,
          has_parking: !!c.has_parking,
          turf_type: c.turf_type || 'ASTROTURF'
        });
        setCurrentImage(c.main_image || '');
        if (c.operating_days && Array.isArray(c.operating_days) && c.operating_days.length > 0) {
          setOperatingDays(c.operating_days);
        }
      } catch (err) {
        console.error('Failed to fetch court:', err);
        setError('Court not found or permission denied');
        toast.error('Failed to load court details');
      } finally {
        setInitialLoading(false);
      }
    };

    if (courtId) {
      fetchCourt();
    }
  }, [courtId, user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const data = new FormData();
      Object.entries(formData).forEach(([key, value]) => {
        data.append(key, value.toString());
      });

      data.append('operating_days', JSON.stringify(operatingDays));

      if (mainImage) {
        data.append('main_image', mainImage);
      }

      await apiClient.patch(`/courts/${courtId}/`, data, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      toast.success('Court updated successfully.');
      router.push('/admin');
    } catch (err: unknown) {
      console.error('Failed to update court:', err);
      const detail = extractApiError(err, 'Failed to update court. Please check all fields.');
      setError(detail);
      toast.error(detail);
    } finally {
      setLoading(false);
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setMainImage(e.target.files[0]);
    }
  };

  if (initialLoading) {
    return (
      <div className="min-h-screen bg-studio-ground p-6 md:p-8">
        <div className="max-w-4xl mx-auto space-y-6">
          <SkeletonBlock className="h-14 rounded-2xl" />
          <SkeletonBlock className="h-9 w-56" />
          <SkeletonBlock className="h-[520px] rounded-2xl" />
        </div>
      </div>
    );
  }

  if (unauthorized) {
    return (
      <div className="min-h-screen bg-studio-ground p-6 md:p-8">
        <div className="max-w-4xl mx-auto space-y-6">
          <AdminPortalNav currentPageLabel="Edit Court" />
          <div className="bg-studio-surface border border-studio-border shadow-sm rounded-2xl p-8 text-center max-w-lg mx-auto space-y-4">
            <div className="w-12 h-12 rounded-xl bg-studio-danger/12 border border-studio-danger/30 text-studio-danger flex items-center justify-center mx-auto">
              <ShieldAlert size={22} aria-hidden="true" />
            </div>
            <h1 className="text-2xl font-extrabold text-studio-ink">Not Authorized</h1>
            <p className="text-sm text-studio-secondary">
              You can only edit arenas owned by your account.
            </p>
            <Link
              href="/admin"
              className="inline-block px-6 py-2.5 bg-turf-lime hover:bg-turf-lime-hover text-turf-ink rounded-xl text-sm font-extrabold transition-colors"
            >
              Back to Owner Portal
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-studio-ground p-6 md:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <AdminPortalNav currentPageLabel="Edit Court" />
        <div>
          <h1 className="text-3xl md:text-4xl font-black text-studio-ink tracking-tight">
            Edit Court Details
          </h1>
          <p className="text-studio-secondary text-sm mt-1">
            Update court information, operating timings, amenities, and hourly pricing
          </p>
        </div>

        {error && (
          <div role="alert" className="p-4 bg-studio-danger/10 text-studio-danger rounded-xl border border-studio-danger/30 text-sm font-semibold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="bg-studio-surface border border-studio-border shadow-sm p-6 md:p-8 rounded-2xl space-y-8">
          {/* Basic Info */}
          <div>
            <h2 className="text-xl font-extrabold text-studio-ink mb-4">
              Basic Information
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-semibold text-studio-ink mb-2">
                  Court Name *
                </label>
                <input
                  type="text"
                  required
                  className="w-full px-4 py-2.5 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink focus-visible:border-studio-ink dark:focus-visible:border-turf-lime outline-none"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-studio-ink mb-2">
                  City *
                </label>
                <input
                  type="text"
                  required
                  className="w-full px-4 py-2.5 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink focus-visible:border-studio-ink dark:focus-visible:border-turf-lime outline-none"
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                />
              </div>
            </div>

            <div className="mt-5">
              <label className="block text-sm font-semibold text-studio-ink mb-2">
                Description *
              </label>
              <textarea
                required
                rows={4}
                className="w-full px-4 py-2.5 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink focus-visible:border-studio-ink dark:focus-visible:border-turf-lime outline-none"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
            </div>

            <div className="mt-5">
              <label className="block text-sm font-semibold text-studio-ink mb-2">
                Full Address *
              </label>
              <input
                type="text"
                required
                className="w-full px-4 py-2.5 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink focus-visible:border-studio-ink dark:focus-visible:border-turf-lime outline-none"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              />
            </div>
          </div>

          {/* Pricing & Timings */}
          <div className="pt-6 border-t border-studio-border">
            <h2 className="text-xl font-extrabold text-studio-ink mb-4">
              Pricing & Operating Hours
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <label className="block text-sm font-semibold text-studio-ink mb-2">
                  Hourly Rate (PKR) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  className="w-full px-4 py-2.5 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink tabular-nums focus-visible:border-studio-ink dark:focus-visible:border-turf-lime outline-none"
                  value={formData.price_per_hour}
                  onChange={(e) => setFormData({ ...formData, price_per_hour: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-studio-ink mb-2">
                  Opening Time *
                </label>
                <input
                  type="time"
                  required
                  className="w-full px-4 py-2.5 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink tabular-nums focus-visible:border-studio-ink dark:focus-visible:border-turf-lime outline-none"
                  value={formData.opening_time}
                  onChange={(e) => setFormData({ ...formData, opening_time: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-studio-ink mb-2">
                  Closing Time *
                </label>
                <input
                  type="time"
                  required
                  className="w-full px-4 py-2.5 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink tabular-nums focus-visible:border-studio-ink dark:focus-visible:border-turf-lime outline-none"
                  value={formData.closing_time}
                  onChange={(e) => setFormData({ ...formData, closing_time: e.target.value })}
                />
              </div>
            </div>

            {formData.closing_time <= formData.opening_time && (
              <div className="mt-4 p-4 rounded-xl bg-studio-muted border border-studio-border flex items-center gap-3">
                <Moon className="text-floodlight-amber flex-shrink-0" size={18} aria-hidden="true" />
                <div className="text-xs">
                  <p className="font-bold text-studio-ink">
                    Overnight Schedule Detected
                  </p>
                  <p className="text-studio-secondary tabular-nums">
                    Opens at {formData.opening_time} and closes next morning at {formData.closing_time}.
                  </p>
                </div>
              </div>
            )}

            {/* Operating Days Selection */}
            <div className="mt-6 pt-6 border-t border-studio-border">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                <span className="text-sm font-bold text-studio-ink flex items-center gap-2">
                  <CalendarDays size={16} className="text-turf-text" aria-hidden="true" /> Operating Days *
                </span>
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setOperatingDays(['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'])}
                    className="font-bold text-turf-text hover:underline cursor-pointer"
                  >
                    All Days
                  </button>
                  <span className="text-studio-subtle">|</span>
                  <button
                    type="button"
                    onClick={() => setOperatingDays(['MON', 'TUE', 'WED', 'THU', 'FRI'])}
                    className="font-bold text-turf-text hover:underline cursor-pointer"
                  >
                    Weekdays
                  </button>
                  <span className="text-studio-subtle">|</span>
                  <button
                    type="button"
                    onClick={() => setOperatingDays(['SAT', 'SUN'])}
                    className="font-bold text-turf-text hover:underline cursor-pointer"
                  >
                    Weekends
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {ALL_WEEK_DAYS.map((day) => {
                  const selected = operatingDays.includes(day.key);
                  return (
                    <button
                      key={day.key}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        setOperatingDays(prev =>
                          selected ? prev.filter(d => d !== day.key) : [...prev, day.key]
                        );
                      }}
                      className={`px-4 py-2 rounded-xl font-bold text-xs transition-colors cursor-pointer border ${
                        selected
                          ? 'bg-turf-lime text-turf-ink border-turf-lime font-extrabold'
                          : 'bg-studio-muted text-studio-secondary border-studio-border hover:text-studio-ink'
                      }`}
                    >
                      {day.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Features */}
          <div className="pt-6 border-t border-studio-border">
            <h2 className="text-xl font-extrabold text-studio-ink mb-4">
              Turf Type & Amenities
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <label className="block text-sm font-semibold text-studio-ink mb-2">
                  Turf Type
                </label>
                <select
                  className="w-full px-4 py-2.5 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink focus-visible:border-studio-ink dark:focus-visible:border-turf-lime outline-none"
                  value={formData.turf_type}
                  onChange={(e) => setFormData({ ...formData, turf_type: e.target.value })}
                >
                  <option value="ASTROTURF">AstroTurf (Recommended)</option>
                  <option value="CARPET">Carpet Turf</option>
                  <option value="WOOD">Wood Surface</option>
                </select>
              </div>

              <div className="flex items-center gap-3 md:pt-7">
                <input
                  type="checkbox"
                  id="has_ac"
                  checked={formData.has_ac}
                  onChange={(e) => setFormData({ ...formData, has_ac: e.target.checked })}
                  className="w-4 h-4 accent-[#10B981] cursor-pointer"
                />
                <label htmlFor="has_ac" className="text-sm font-semibold text-studio-ink cursor-pointer">
                  Air Conditioning Available
                </label>
              </div>

              <div className="flex items-center gap-3 md:pt-7">
                <input
                  type="checkbox"
                  id="has_parking"
                  checked={formData.has_parking}
                  onChange={(e) => setFormData({ ...formData, has_parking: e.target.checked })}
                  className="w-4 h-4 accent-[#10B981] cursor-pointer"
                />
                <label htmlFor="has_parking" className="text-sm font-semibold text-studio-ink cursor-pointer">
                  Dedicated Parking Available
                </label>
              </div>
            </div>
          </div>

          {/* Image Upload */}
          <div className="pt-6 border-t border-studio-border">
            <h2 className="text-xl font-extrabold text-studio-ink mb-4">
              Court Main Image
            </h2>
            {currentImage && (
              <div className="mb-4">
                <p className="text-xs text-studio-secondary mb-2 font-semibold">Current Image:</p>
                <img
                  src={getMediaUrl(currentImage)}
                  alt="Current Court"
                  className="w-48 h-32 object-cover rounded-xl border border-studio-border"
                />
              </div>
            )}
            <div className="border-2 border-dashed border-studio-border rounded-2xl p-6 text-center hover:border-studio-border-strong transition-colors">
              <Upload className="mx-auto text-studio-subtle mb-2" size={28} aria-hidden="true" />
              <p className="text-sm font-semibold text-studio-ink mb-1">
                {mainImage ? mainImage.name : 'Click to select a new image (or leave empty to keep current)'}
              </p>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                className="hidden"
                id="court_image"
              />
              <label
                htmlFor="court_image"
                className="inline-block mt-3 px-4 py-2 rounded-xl bg-studio-muted border border-studio-border text-xs font-bold cursor-pointer hover:border-studio-border-strong transition-colors"
              >
                Choose File
              </label>
            </div>
          </div>

          {/* Submit */}
          <div className="flex justify-end gap-3 pt-4">
            <Link
              href="/admin"
              className="px-6 py-3 rounded-xl border border-studio-border text-studio-ink text-sm font-bold hover:bg-studio-muted transition-colors"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={loading}
              aria-busy={loading}
              className="px-8 py-3 bg-turf-lime hover:bg-turf-lime-hover text-turf-ink text-sm font-extrabold rounded-xl transition-colors disabled:opacity-45 flex items-center gap-2 cursor-pointer"
            >
              {loading && <Loader2 className="animate-spin" size={17} aria-hidden="true" />}
              <span>{loading ? 'Saving Changes...' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function EditCourtPage() {
  return (
    <RequireAuth allowedRoles={['OWNER', 'ADMIN']}>
      <EditCourtContent />
    </RequireAuth>
  );
}
