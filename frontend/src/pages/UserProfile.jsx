import { useState } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import {
  HiOutlineUser,
  HiOutlineMail,
  HiOutlineIdentification,
  HiOutlineShieldCheck,
  HiOutlineClipboardCopy,
  HiOutlineLogout,
  HiOutlineCheck,
} from 'react-icons/hi';

const UserProfile = () => {
  const { admin, logout } = useAuth();
  const [copied, setCopied] = useState(false);

  if (!admin) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <p className="text-gray-400">No admin session found.</p>
      </div>
    );
  }

  const initials = admin.name
    ? admin.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'A';

  const handleCopyId = () => {
    navigator.clipboard.writeText(admin._id);
    setCopied(true);
    toast.success('Admin ID copied');
    setTimeout(() => setCopied(false), 2000);
  };

  const stats = [
    {
      label: 'Username',
      value: admin.username,
      icon: HiOutlineUser,
    },
    {
      label: 'Email',
      value: admin.email,
      icon: HiOutlineMail,
    },
    {
      label: 'Role',
      value: 'Administrator',
      icon: HiOutlineShieldCheck,
    },
  ];

  return (
    <div className="min-h-screen flex items-center justify-center py-12 px-4">
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-3xl"
      >
        <div className="glass-card !p-0 overflow-hidden relative">
          {/* Cover banner */}
          <div
            className="h-28 sm:h-36 relative"
            style={{
              background:
                'linear-gradient(120deg, #06b6d4, #8b5cf6, #ec4899)',
            }}
          >
            {logout && (
              <button
                type="button"
                onClick={logout}
                className="absolute top-4 right-4 flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium bg-black/20 backdrop-blur-sm text-white hover:bg-black/30 transition-colors"
              >
                <HiOutlineLogout className="w-4 h-4" />
                Sign Out
              </button>
            )}
          </div>

          {/* Avatar — absolutely positioned so it can't be clipped by overflow-hidden */}
          <div
            className="absolute top-16 sm:top-24 left-6 sm:left-10 w-20 h-20 sm:w-24 sm:h-24 rounded-2xl flex items-center justify-center shadow-glow-cyan border-4 border-dark-950"
            style={{
              background: 'linear-gradient(135deg, #06b6d4, #8b5cf6, #ec4899)',
            }}
          >
            <span className="text-2xl sm:text-3xl font-display font-bold text-white">
              {initials}
            </span>
          </div>

          {/* Body */}
          <div className="px-6 sm:px-10 pt-12 sm:pt-14 pb-8">
            {/* Name row — left padding clears the avatar */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pl-24 sm:pl-28 mb-6 min-h-[3rem]">
              <div>
                <h1 className="text-xl sm:text-2xl font-display font-bold text-white">
                  {admin.name}
                </h1>
                <p className="text-gray-400 text-sm mt-0.5">
                  @{admin.username}
                </p>
              </div>

              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-white/5 border border-white/10 text-accent-cyan w-fit">
                <HiOutlineShieldCheck className="w-3.5 h-3.5" />
                Admin Account
              </span>
            </div>

            {/* Info tiles */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
              {stats.map(({ label, value, icon: Icon }) => (
                <div
                  key={label}
                  className="rounded-xl bg-white/5 border border-white/10 p-4"
                >
                  <div className="flex items-center gap-2 text-gray-400 text-xs font-medium mb-2">
                    <Icon className="w-4 h-4" />
                    {label}
                  </div>
                  <p className="text-white text-sm font-medium truncate">
                    {value || '—'}
                  </p>
                </div>
              ))}
            </div>

            {/* Admin ID row */}
            <div className="rounded-xl bg-white/5 border border-white/10 p-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-gray-400 text-xs font-medium mb-1.5">
                  <HiOutlineIdentification className="w-4 h-4" />
                  Admin ID
                </div>
                <p className="text-white/70 text-xs font-mono truncate">
                  {admin._id}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyId}
                className="shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-white/5 border border-white/10 text-gray-300 hover:text-accent-cyan hover:border-accent-cyan/40 transition-colors"
              >
                {copied ? (
                  <>
                    <HiOutlineCheck className="w-4 h-4 text-accent-cyan" />
                    Copied
                  </>
                ) : (
                  <>
                    <HiOutlineClipboardCopy className="w-4 h-4" />
                    Copy
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default UserProfile;