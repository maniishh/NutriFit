import React, { useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { 
  Menu, 
  X, 
  Home, 
  User, 
  MessageSquare, 
  Utensils, 
  Dumbbell, 
  Activity, 
  Bell,
  LogOut,
  Settings,
  Shield,
  Sparkles,
  RotateCcw,
  UserPlus,
  ChevronDown,
  Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [demoMenuOpen, setDemoMenuOpen] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(
    () => sessionStorage.getItem('nutrifit_demo_banner_dismissed') === '1'
  );
  const demoMenuRef = useRef(null);

  const { user, logout, resetDemo, isAdmin, isDemo } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const navigation = [
    { name: 'Dashboard', href: '/dashboard', icon: Home },
    { name: 'Diet Plans', href: '/diet', icon: Utensils },
    { name: 'Exercise', href: '/exercise', icon: Dumbbell },
    { name: 'Health', href: '/health', icon: Activity },
    { name: 'Chat', href: '/chat', icon: MessageSquare },
    { name: 'Reminders', href: '/reminders', icon: Bell },
  ];

  if (isAdmin) {
    navigation.push({ name: 'Admin', href: '/admin', icon: Shield });
  }

  useEffect(() => {
    setDemoMenuOpen(false);
    setIsOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (demoMenuRef.current && !demoMenuRef.current.contains(event.target)) {
        setDemoMenuOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setDemoMenuOpen(false);
        setShowResetModal(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handleCreateAccount = async () => {
    setDemoMenuOpen(false);
    setIsOpen(false);
    await logout({ silent: true });
    navigate('/register');
  };

  const handleConfirmReset = async () => {
    setResetting(true);
    await resetDemo();
    setResetting(false);
    setShowResetModal(false);
    setDemoMenuOpen(false);
  };

  const dismissBanner = () => {
    setBannerDismissed(true);
    sessionStorage.setItem('nutrifit_demo_banner_dismissed', '1');
  };

  const getExpiryLabel = () => {
    if (!user?.demoExpiresAt) return '24h temporary session';
    const msLeft = new Date(user.demoExpiresAt).getTime() - Date.now();
    if (msLeft <= 0) return 'Session expiring soon';
    const hoursLeft = Math.floor(msLeft / (1000 * 60 * 60));
    const minutesLeft = Math.floor((msLeft % (1000 * 60 * 60)) / (1000 * 60));
    return hoursLeft > 0 ? `Expires in ${hoursLeft}h ${minutesLeft}m` : `Expires in ${minutesLeft}m`;
  };

  const isActive = (path) => location.pathname === path || (path !== '/dashboard' && location.pathname.startsWith(`${path}/`));

  return (
    <>
      <nav className="bg-white shadow-lg border-b border-gray-100 sticky top-0 z-50">
        {isDemo && !bannerDismissed && (
          <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white text-xs sm:text-sm">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-1.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <p className="truncate sm:whitespace-normal">
                  You&apos;re exploring NutriFit in Demo Mode. Your changes are temporary and won&apos;t affect real accounts.
                </p>
              </div>
              <button
                type="button"
                onClick={dismissBanner}
                aria-label="Dismiss demo notice"
                className="p-0.5 rounded hover:bg-white/20 transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            {/* Logo */}
            <div className="flex items-center gap-2.5">
              <Link to="/dashboard" className="flex items-center space-x-2">
                <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
                  <Activity className="w-5 h-5 text-white" />
                </div>
                <span className="text-xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                  NutriFit
                </span>
              </Link>
            </div>

            {/* Desktop Navigation */}
            <div className="hidden md:flex items-center space-x-1">
              {navigation.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.name}
                    to={item.href}
                    className={`flex items-center px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                      isActive(item.href)
                        ? 'bg-blue-50 text-blue-700 shadow-sm'
                        : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                    }`}
                  >
                    <Icon className="w-4 h-4 mr-2" />
                    {item.name}
                  </Link>
                );
              })}
            </div>

            {/* User Menu */}
            <div className="hidden md:flex items-center space-x-3">
              {isDemo && (
                <div className="relative" ref={demoMenuRef}>
                  <button
                    type="button"
                    onClick={() => setDemoMenuOpen((prev) => !prev)}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold tracking-wide bg-gradient-to-r from-blue-50 to-purple-50 text-purple-700 border border-purple-200 hover:border-purple-400 hover:shadow-sm transition-all cursor-pointer"
                  >
                    <span className="w-2 h-2 rounded-full bg-purple-500 animate-pulse" />
                    <span>DEMO MODE</span>
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform ${demoMenuOpen ? 'rotate-180' : ''}`} />
                  </button>

                  <AnimatePresence>
                    {demoMenuOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 6, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 6, scale: 0.97 }}
                        transition={{ duration: 0.15 }}
                        className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-xl border border-gray-100 py-2 z-50"
                      >
                        <div className="px-4 py-2.5 border-b border-gray-100">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-purple-700">
                            <Info className="w-3.5 h-3.5" />
                            <span>Isolated Guest Session</span>
                          </div>
                          <p className="text-xs text-gray-500 mt-1">
                            Changes are private to your browser session. {getExpiryLabel()}.
                          </p>
                        </div>

                        <div className="py-1">
                          <button
                            type="button"
                            onClick={() => {
                              setDemoMenuOpen(false);
                              setShowResetModal(true);
                            }}
                            className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 transition-colors cursor-pointer"
                          >
                            <RotateCcw className="w-4 h-4" />
                            <span>Reset Demo</span>
                          </button>

                          <button
                            type="button"
                            onClick={handleCreateAccount}
                            className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-purple-700 font-medium hover:bg-purple-50 transition-colors cursor-pointer"
                          >
                            <UserPlus className="w-4 h-4" />
                            <span>Create My Account</span>
                          </button>

                          <div className="my-1 border-t border-gray-100" />

                          <button
                            type="button"
                            onClick={handleLogout}
                            className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                          >
                            <LogOut className="w-4 h-4" />
                            <span>Exit Demo</span>
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 bg-gradient-to-br from-green-400 to-blue-500 rounded-full flex items-center justify-center">
                  <span className="text-white text-sm font-medium">
                    {user?.name?.charAt(0)?.toUpperCase()}
                  </span>
                </div>
                <span className="text-sm font-medium text-gray-700 max-w-[140px] truncate">
                  {user?.name}
                </span>
              </div>
              <Link
                to="/profile"
                className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-50 rounded-lg transition-colors"
                title="Profile & Settings"
              >
                <Settings className="w-5 h-5" />
              </Link>
              <button
                onClick={handleLogout}
                className="p-2 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                title={isDemo ? 'Exit Demo' : 'Logout'}
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>

            {/* Mobile menu button */}
            <div className="md:hidden flex items-center gap-2">
              {isDemo && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-50 text-purple-700 border border-purple-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-500 animate-pulse" />
                  DEMO
                </span>
              )}
              <button
                onClick={() => setIsOpen(!isOpen)}
                className="p-2 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-50"
              >
                {isOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Navigation */}
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="md:hidden bg-white border-t border-gray-100"
            >
              <div className="px-4 py-2 space-y-1">
                {navigation.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.name}
                      to={item.href}
                      onClick={() => setIsOpen(false)}
                      className={`flex items-center px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                        isActive(item.href)
                          ? 'bg-blue-50 text-blue-700'
                          : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                      }`}
                    >
                      <Icon className="w-4 h-4 mr-3" />
                      {item.name}
                    </Link>
                  );
                })}

                {isDemo && (
                  <div className="border-t border-purple-100 pt-2 mt-2 space-y-1">
                    <div className="px-3 py-1 text-xs text-purple-700 font-medium">
                      Demo Mode • {getExpiryLabel()}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setIsOpen(false);
                        setShowResetModal(true);
                      }}
                      className="w-full flex items-center px-3 py-2 rounded-lg text-sm font-medium text-blue-700 hover:bg-blue-50"
                    >
                      <RotateCcw className="w-4 h-4 mr-3" />
                      Reset Demo
                    </button>
                    <button
                      type="button"
                      onClick={handleCreateAccount}
                      className="w-full flex items-center px-3 py-2 rounded-lg text-sm font-medium text-purple-700 hover:bg-purple-50"
                    >
                      <UserPlus className="w-4 h-4 mr-3" />
                      Create My Account
                    </button>
                  </div>
                )}

                <div className="border-t border-gray-100 pt-2 mt-2">
                  <Link
                    to="/profile"
                    onClick={() => setIsOpen(false)}
                    className="flex items-center px-3 py-2 rounded-lg text-sm font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                  >
                    <User className="w-4 h-4 mr-3" />
                    Profile
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center px-3 py-2 rounded-lg text-sm font-medium text-gray-600 hover:text-red-600 hover:bg-red-50"
                  >
                    <LogOut className="w-4 h-4 mr-3" />
                    {isDemo ? 'Exit Demo' : 'Logout'}
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>

      {/* Reset Demo Confirmation Modal */}
      <AnimatePresence>
        {showResetModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 backdrop-blur-xs p-4"
            onClick={() => !resetting && setShowResetModal(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="bg-white rounded-xl shadow-2xl max-w-sm w-full p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-50 to-purple-100 flex items-center justify-center mb-4">
                <RotateCcw className="w-5 h-5 text-purple-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900">Reset Demo Data?</h3>
              <p className="text-sm text-gray-600 mt-2">
                This will remove your temporary changes and restore the original sample meal plans, workouts, health records, reminders, and chat history for your session. Other visitors won&apos;t be affected.
              </p>
              <div className="flex items-center justify-end gap-2 mt-6">
                <button
                  type="button"
                  disabled={resetting}
                  onClick={() => setShowResetModal(false)}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={resetting}
                  onClick={handleConfirmReset}
                  className="px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 rounded-lg shadow-sm transition-all disabled:opacity-50 flex items-center gap-2 cursor-pointer"
                >
                  {resetting ? (
                    <>
                      <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Resetting...</span>
                    </>
                  ) : (
                    <span>Reset Demo</span>
                  )}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default Navbar;