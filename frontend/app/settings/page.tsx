'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { KeyRound, ShieldAlert, Trash2, UserCheck } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { authApi, interviewApi, resumeApi, setToken } from '@/services/api';

export default function SettingsPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [createdAt, setCreatedAt] = useState('');
  const [resumeCount, setResumeCount] = useState(0);
  const [interviewCount, setInterviewCount] = useState(0);

  const [profileStatus, setProfileStatus] = useState('');
  const [profileError, setProfileError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordStatus, setPasswordStatus] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    Promise.all([authApi.me(), resumeApi.list(), interviewApi.history()]).then(([u, resumes, history]) => {
      setName(u.name);
      setEmail(u.email);
      setCreatedAt(u.created_at);
      setResumeCount(resumes.length);
      setInterviewCount(history.length);
    });
  }, []);

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setProfileStatus('');
    setProfileError('');
    try {
      await authApi.updateMe({ name });
      setProfileStatus('Account profile updated.');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setSavingPassword(true);
    setPasswordStatus('');
    setPasswordError('');
    try {
      const res = await authApi.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setPasswordStatus(res.message);
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'Password change failed.');
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleDeleteAccount() {
    setDeleting(true);
    try {
      await authApi.deleteAccount();
      setToken(null);
      router.replace('/register');
    } catch {
      setDeleting(false);
    }
  }

  return (
    <AppShell>
      <div className="max-w-3xl space-y-6">
        <div>
          <p className="text-xs uppercase tracking-wider text-deepolive font-semibold">Account</p>
          <h1 className="font-heading text-2xl font-semibold">Profile & Security Settings</h1>
        </div>

        {/* Account Summary */}
        <section className="grid gap-4 sm:grid-cols-3">
          <div className="card-editorial p-4">
            <p className="text-xs text-slate">Member Since</p>
            <p className="font-heading text-sm font-semibold mt-1">
              {createdAt ? new Date(createdAt).toLocaleDateString() : '—'}
            </p>
          </div>
          <div className="card-editorial p-4">
            <p className="text-xs text-slate">Saved Resumes</p>
            <p className="font-heading text-sm font-semibold mt-1">{resumeCount}</p>
          </div>
          <div className="card-editorial p-4">
            <p className="text-xs text-slate">Interview Sessions</p>
            <p className="font-heading text-sm font-semibold mt-1">{interviewCount}</p>
          </div>
        </section>

        <div className="grid gap-6 md:grid-cols-2">
          {/* Profile Form */}
          <form onSubmit={handleSaveProfile} className="card-editorial p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-lightgrey pb-3">
              <UserCheck className="h-4 w-4 text-deepolive" />
              <h2 className="font-heading text-base font-semibold">Profile Details</h2>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Full Name</label>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded border border-lightgrey px-3 py-2 text-sm focus:outline-none focus:border-deepolive"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Email</label>
              <input
                type="email"
                disabled
                value={email}
                className="w-full rounded border border-lightgrey bg-warmwhite px-3 py-2 text-sm text-slate"
              />
            </div>
            {profileStatus && <p className="text-xs text-deepolive bg-softsage px-3 py-2 rounded">{profileStatus}</p>}
            {profileError && <p className="text-xs text-red-700 bg-red-50 px-3 py-2 rounded">{profileError}</p>}
            <button type="submit" disabled={savingProfile} className="btn-primary px-4 py-2 text-sm font-medium">
              {savingProfile ? 'Saving...' : 'Save profile'}
            </button>
          </form>

          {/* Password Form */}
          <form onSubmit={handleChangePassword} className="card-editorial p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-lightgrey pb-3">
              <KeyRound className="h-4 w-4 text-deepolive" />
              <h2 className="font-heading text-base font-semibold">Change Password</h2>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Current Password</label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded border border-lightgrey px-3 py-2 text-sm focus:outline-none focus:border-deepolive"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">New Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full rounded border border-lightgrey px-3 py-2 text-sm focus:outline-none focus:border-deepolive"
              />
            </div>
            {passwordStatus && <p className="text-xs text-deepolive bg-softsage px-3 py-2 rounded">{passwordStatus}</p>}
            {passwordError && <p className="text-xs text-red-700 bg-red-50 px-3 py-2 rounded">{passwordError}</p>}
            <button type="submit" disabled={savingPassword} className="btn-primary px-4 py-2 text-sm font-medium">
              {savingPassword ? 'Updating...' : 'Update password'}
            </button>
          </form>
        </div>

        {/* Danger Zone */}
        <section className="card-editorial p-6 border-red-200/80 space-y-3">
          <div className="flex items-center gap-2 text-red-700">
            <ShieldAlert className="h-4 w-4" />
            <h2 className="font-heading text-base font-semibold">Delete Account & Data</h2>
          </div>
          <p className="text-xs text-slate leading-relaxed">
            Permanently remove your account, saved resumes, interview sessions, and evaluation reports from the local database.
          </p>
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="btn-secondary px-3.5 py-1.5 text-xs font-medium text-red-700 inline-flex items-center gap-1.5"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete account</span>
            </button>
          ) : (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleDeleteAccount}
                disabled={deleting}
                className="bg-red-700 text-white px-3.5 py-1.5 rounded text-xs font-medium hover:bg-red-800"
              >
                {deleting ? 'Deleting...' : 'Confirm permanent deletion'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="btn-secondary px-3 py-1.5 text-xs font-medium"
              >
                Cancel
              </button>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
