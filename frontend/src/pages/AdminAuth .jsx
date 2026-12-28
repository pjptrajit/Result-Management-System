import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { adminAPI } from '../services/api';
import {
  HiOutlineLockClosed,
  HiOutlineUser,
  HiOutlineEye,
  HiOutlineEyeOff,
  HiOutlineAcademicCap,
  HiOutlineIdentification,
  HiOutlineMail,
} from 'react-icons/hi';

const AdminAuth = () => {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [loginData, setLoginData] = useState({ username: '', password: '' });
  const [registerData, setRegisterData] = useState({
    username: '',
    password: '',
    name: '',
    email: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const { login, admin } = useAuth();
  const navigate = useNavigate();

  if (admin) {
    navigate('/admin/dashboard', { replace: true });
    return null;
  }

  const handleLoginChange = (e) => {
    setLoginData({ ...loginData, [e.target.name]: e.target.value });
  };

  const handleRegisterChange = (e) => {
    setRegisterData({ ...registerData, [e.target.name]: e.target.value });
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (!loginData.username || !loginData.password) {
      toast.error('Please fill in all fields');
      return;
    }
    setLoading(true);
    try {
      const { data } = await adminAPI.login(loginData);
      if (data.success) {
        login(data.data);
        toast.success(`Welcome back, ${data.data.name}!`);
        navigate('/admin/dashboard');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    const { username, password, name, email } = registerData;
    if (!username || !password || !name || !email) {
      toast.error('Please fill in all fields');
      return;
    }
    setLoading(true);
    try {
      const { data } = await adminAPI.register(registerData);
      if (data.success) {
        toast.success('Account created. You can sign in now.');
        setMode('login');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center py-12 px-4 ">
      <motion.div
        initial={{ opacity: 0, y: 30, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md"
      >
        {/* Pill toggle */}
        <div className="inline-flex items-center bg-dark-900 rounded-full p-1 mb-6">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`px-7 py-3 rounded-full text-sm font-medium transition-colors ${
              mode === 'login' ? 'text-white' : 'text-gray-400 hover:text-white'
            }`}
            style={
              mode === 'login'
                ? { background: 'linear-gradient(90deg, #06b6d4, #8b5cf6, #ec4899)' }
                : undefined
            }
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => setMode('register')}
            className={`px-7 py-3 rounded-full text-sm font-medium transition-colors ${
              mode === 'register' ? 'text-white' : 'text-gray-400 hover:text-white'
            }`}
            style={
              mode === 'register'
                ? { background: 'linear-gradient(90deg, #06b6d4, #8b5cf6, #ec4899)' }
                : undefined
            }
          >
            Create account
          </button>
        </div>

        {/* Card */}
        <div className="glass-card !p-8 relative overflow-hidden">
          {/* Decorative gradient */}
          <div
            className="absolute top-0 left-0 right-0 h-1"
            style={{
              background: 'linear-gradient(90deg, #06b6d4, #8b5cf6, #ec4899)',
            }}
          />

          {/* Header */}
          <div className="text-center mb-8">
            <div className="w-16 h-16 rounded-2xl bg-gradient-primary flex items-center justify-center mx-auto mb-4 shadow-glow-cyan">
              <HiOutlineAcademicCap className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-2xl font-display font-bold text-white">
              {mode === 'login' ? 'Admin Sign In' : 'Admin Registration'}
            </h1>
            <p className="text-gray-400 text-sm mt-2">
              {mode === 'login'
                ? 'Sign in to access the dashboard'
                : 'Create a new admin account'}
            </p>
          </div>

          {mode === 'login' ? (
            <form onSubmit={handleLoginSubmit} className="space-y-5">
              {/* Username */}
              <div>
                <label
                  htmlFor="username"
                  className="block text-sm font-medium text-gray-300 mb-2"
                >
                  Username
                </label>
                <div className="relative">
                  <HiOutlineUser className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                  <input
                    id="username"
                    name="username"
                    type="text"
                    value={loginData.username}
                    onChange={handleLoginChange}
                    placeholder="username"
                    className="input-glass !pl-12"
                    autoComplete="username"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-gray-300 mb-2"
                >
                  Password
                </label>
                <div className="relative">
                  <HiOutlineLockClosed className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    value={loginData.password}
                    onChange={handleLoginChange}
                    placeholder="password"
                    className="input-glass !pl-12 !pr-12"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 transition-colors"
                  >
                    {showPassword ? (
                      <HiOutlineEyeOff className="w-5 h-5" />
                    ) : (
                      <HiOutlineEye className="w-5 h-5" />
                    )}
                  </button>
                </div>
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={loading}
                className="btn-gradient w-full !py-3.5 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <HiOutlineLockClosed className="w-5 h-5" />
                    Sign In
                  </>
                )}
              </button>

              <p className="text-center text-xs text-gray-500">
                Admin access only
              </p>
            </form>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="space-y-5">
              {/* Name */}
              <div>
                <label
                  htmlFor="reg-name"
                  className="block text-sm font-medium text-gray-300 mb-2"
                >
                  Full Name
                </label>
                <div className="relative">
                  <HiOutlineIdentification className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                  <input
                    id="reg-name"
                    name="name"
                    type="text"
                    value={registerData.name}
                    onChange={handleRegisterChange}
                    placeholder="Enter your full name"
                    className="input-glass !pl-12"
                    autoComplete="name"
                  />
                </div>
              </div>

              {/* Username */}
              <div>
                <label
                  htmlFor="reg-username"
                  className="block text-sm font-medium text-gray-300 mb-2"
                >
                  Username
                </label>
                <div className="relative">
                  <HiOutlineUser className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                  <input
                    id="reg-username"
                    name="username"
                    type="text"
                    value={registerData.username}
                    onChange={handleRegisterChange}
                    placeholder="Choose a username"
                    className="input-glass !pl-12"
                    autoComplete="username"
                  />
                </div>
              </div>

              {/* Email */}
              <div>
                <label
                  htmlFor="reg-email"
                  className="block text-sm font-medium text-gray-300 mb-2"
                >
                  Email
                </label>
                <div className="relative">
                  <HiOutlineMail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                  <input
                    id="reg-email"
                    name="email"
                    type="email"
                    value={registerData.email}
                    onChange={handleRegisterChange}
                    placeholder="Enter your email"
                    className="input-glass !pl-12"
                    autoComplete="email"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label
                  htmlFor="reg-password"
                  className="block text-sm font-medium text-gray-300 mb-2"
                >
                  Password
                </label>
                <div className="relative">
                  <HiOutlineLockClosed className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                  <input
                    id="reg-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    value={registerData.password}
                    onChange={handleRegisterChange}
                    placeholder="Create a password"
                    className="input-glass !pl-12 !pr-12"
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 transition-colors"
                  >
                    {showPassword ? (
                      <HiOutlineEyeOff className="w-5 h-5" />
                    ) : (
                      <HiOutlineEye className="w-5 h-5" />
                    )}
                  </button>
                </div>
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={loading}
                className="btn-gradient w-full !py-3.5 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <HiOutlineLockClosed className="w-5 h-5" />
                    Register
                  </>
                )}
              </button>

              <p className="text-center text-xs text-gray-500">
                No spam. Admin approval may be required.
              </p>
            </form>
          )}
        </div>
      </motion.div>
    </div>
  );
};

export default AdminAuth;