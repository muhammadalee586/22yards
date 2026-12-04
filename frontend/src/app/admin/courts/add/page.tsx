"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import apiClient, { extractApiError } from '@/lib/apiClient';
import { Upload, Moon, CalendarDays } from 'lucide-react';
import Link from 'next/link';
import { toast } from '@/store/useToastStore';
import RequireAuth from '@/components/auth/RequireAuth';
import AdminPortalNav from '@/components/admin/AdminPortalNav';

const ALL_WEEK_DAYS = [
  { key: 'MON', label: 'Mon' },
  { key: 'TUE', label: 'Tue' },
  { key: 'WED', label: 'Wed' },
  { key: 'THU', label: 'Thu' },
  { key: 'FRI', label: 'Fri' },
  { key: 'SAT', label: 'Sat' },
  { key: 'SUN', label: 'Sun' },
];

function AddCourtContent() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!mainImage) {
      setError('Please upload a main court image.');
      return;
    }

    if (operatingDays.length === 0) {
      setError('Please select at least one operating day for your court.');
      return;
    }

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

      await apiClient.post('/courts/', data, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      toast.success('Court added successfully.');
      router.push('/admin');
    } catch (err: unknown) {
      console.error('Failed to add court:', err);
      const detail = extractApiError(err, 'Failed to add court. Please check all fields.');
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

  return (
    <div className="min-h-screen bg-studio-ground p-6 md:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <AdminPortalNav currentPageLabel="Add Court" />
        <div>
          <h1 className="text-3xl md:text-4xl font-black text-studio-ink tracking-tight">
            Add New Court
          </h1>
          <p className="text-sm text-studio-secondary mt-1">
            Fill in the details to list your court on 22 Yards
          </p>
        </div>

        {error && (
          <div role="alert" className="p-4 bg-studio-danger/10 text-studio-danger rounded-xl border border-studio-danger/30 text-sm font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="bg-studio-surface border border-studio-border shadow-sm p-6 md:p-8 rounded-2xl space-y-8">
          {/* Basic Information */}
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
                  onChange={(e) => setFormData({...formData, name: e.target.value})}
                  placeholder="e.g., Elite Cricket Arena"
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
                  onChange={(e) => setFormData({...formData, city: e.target.value})}
                  placeholder="e.g., Karachi"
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
                onChange={(e) => setFormData({...formData, description: e.target.value})}
                placeholder="Describe your court facilities, amenities, and what makes it special..."
              />
            </div>

            <div className="mt-5">
              <label className="block text-sm font-semibold text-studio-ink mb-2">
                Full Address *
              </label>
              <textarea
                required
                rows={2}
                className="w-full px-4 py-2.5 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink focus-visible:border-studio-ink dark:focus-visible:border-turf-lime outline-none"
                value={formData.address}
                onChange={(e) => setFormData({...formData, address: e.target.value})}
                placeholder="Street address, landmarks, etc."
              />
            </div>
          </div>

          {/* Pricing & Timing */}
          <div className="pt-6 border-t border-studio-border">
            <h2 className="text-xl font-extrabold text-studio-ink mb-4">
              Pricing & Operating Hours
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <label className="block text-sm font-semibold text-studio-ink mb-2">
                  Price per Hour (Rs) *
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  step="0.01"
                  className="w-full px-4 py-2.5 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink tabular-nums focus-visible:border-studio-ink dark:focus-visible:border-turf-lime outline-none"
                  value={formData.price_per_hour}
                  onChange={(e) => setFormData({...formData, price_per_hour: e.target.value})}
                  placeholder="e.g., 2000"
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
                  onChange={(e) => setFormData({...formData, opening_time: e.target.value})}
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
                  onChange={(e) => setFormData({...formData, closing_time: e.target.value})}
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
                    Opens at {formData.opening_time} and closes next morning at {formData.closing_time}. Midnight and early-morning slots will be enabled automatically.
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
              Features & Amenities
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-semibold text-studio-ink mb-2">
                  Turf Type *
                </label>
                <select
                  className="w-full px-4 py-2.5 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink focus-visible:border-studio-ink dark:focus-visible:border-turf-lime outline-none"
                  value={formData.turf_type}
                  onChange={(e) => setFormData({...formData, turf_type: e.target.value})}
                >
                  <option value="ASTROTURF">AstroTurf</option>
                  <option value="CARPET">Carpet</option>
                  <option value="WOOD">Wood</option>
                </select>
              </div>

              <div className="flex flex-col justify-center gap-3">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.has_ac}
                    onChange={(e) => setFormData({...formData, has_ac: e.target.checked})}
                    className="w-4 h-4 accent-[#10B981]"
                  />
                  <span className="text-sm text-studio-ink font-medium">
                    Air Conditioned
                  </span>
                </label>

                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.has_parking}
                    onChange={(e) => setFormData({...formData, has_parking: e.target.checked})}
                    className="w-4 h-4 accent-[#10B981]"
                  />
                  <span className="text-sm text-studio-ink font-medium">
                    Parking Available
                  </span>
                </label>
              </div>
            </div>
          </div>

          {/* Image Upload */}
          <div className="pt-6 border-t border-studio-border">
            <h2 className="text-xl font-extrabold text-studio-ink mb-4">
              Court Image
            </h2>
            <div className="border-2 border-dashed border-studio-border hover:border-studio-border-strong rounded-2xl p-8 text-center transition-colors">
              <Upload size={40} className="mx-auto text-studio-subtle mb-3" aria-hidden="true" />
              <label className="cursor-pointer text-sm">
                <span className="text-turf-text font-bold hover:underline">
                  Click to upload
                </span>
                <span className="text-studio-secondary"> or drag and drop</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="hidden"
                />
              </label>
              {mainImage && (
                <p className="mt-3 text-turf-text text-xs font-bold">
                  Selected: {mainImage.name}
                </p>
              )}
              <p className="text-xs text-studio-subtle mt-2">PNG, JPG, JPEG up to 10MB</p>
            </div>
          </div>

          {/* Submit Button */}
          <div className="flex gap-3 pt-2">
            <Link
              href="/admin"
              className="flex-1 py-3.5 border border-studio-border text-studio-ink font-bold text-sm rounded-xl hover:bg-studio-muted transition-colors text-center"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={loading}
              aria-busy={loading}
              className="flex-1 py-3.5 bg-turf-lime hover:bg-turf-lime-hover text-turf-ink text-sm font-extrabold rounded-xl transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              {loading ? 'Adding Court...' : 'Add Court'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function AddCourtPage() {
  return (
    <RequireAuth allowedRoles={['OWNER', 'ADMIN']}>
      <AddCourtContent />
    </RequireAuth>
  );
}
