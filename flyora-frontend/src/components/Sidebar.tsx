import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Home, Car, Send, Sparkles, ShieldCheck, Wallet, Settings,
  LogOut, UserRound, Bell, Headphones, Menu, X, ArrowRight
} from 'lucide-react';
import { HeaderProfileDropdown } from './ui/HeaderProfileDropdown';
import { useFlyoraAI } from '../context/FlyoraAIContext';

interface SidebarProps {
  activeItem: string;
  activeSubItem?: string;
  onSubItemClick?: (id: string) => void;
}

const sidebarItems = [
  { label: 'Dashboard', icon: Home, route: '/dashboard' },
  { label: 'Trip', icon: Car, route: '/traveler' },
  { label: 'Sender', icon: Send, route: '/sender' },
  { label: 'Flyora AI', icon: Sparkles, route: '/ai' },
  { label: 'Trust Score', icon: ShieldCheck, route: '/trust' },
  { label: 'Wallet', icon: Wallet, route: '/wallet' },
  { label: 'Settings', icon: Settings, route: '/settings' },
];

export const Sidebar: React.FC<SidebarProps> = ({ activeItem, activeSubItem, onSubItemClick }) => {
  const navigate = useNavigate();
  const { openAI } = useFlyoraAI();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  useEffect(() => {
    if (drawerOpen || showLogoutModal) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [drawerOpen, showLogoutModal]);

  const handleNav = (route: string) => {
    navigate(route);
    setDrawerOpen(false);
  };

  const initiateLogout = () => {
    setDrawerOpen(false);
    setShowLogoutModal(true);
  };

  const confirmLogout = () => {
    setShowLogoutModal(false);
    localStorage.clear();
    navigate('/login');
  };

  return (
    <>
      {/* ─── Desktop Sidebar (Light Google / Meta Consumer Dashboard Aesthetic) ─── */}
      <aside className="hidden lg:flex fixed left-0 top-0 h-screen w-[240px] bg-white border-r border-slate-200/80 flex-col pt-6 pb-5 px-3.5 z-40 select-none overflow-hidden shadow-[4px_0_24px_rgba(10,22,40,0.025)]">

        {/* Brand Logo Header */}
        <div
          className="flex items-center gap-2.5 mb-7 px-2 cursor-pointer shrink-0 group relative z-10"
          onClick={() => navigate('/')}
        >
          <div className="relative flex items-center justify-center p-0.5">
            <img
              src="/images/flyorago-header-icon.png"
              alt="Flyorago Logo"
              className="relative w-9 h-9 object-contain transform group-hover:scale-105 transition-all duration-300 drop-shadow-[0_4px_10px_rgba(13,148,136,0.22)]"
            />
          </div>
          <div className="flex flex-col leading-none">
            <span className="text-lg font-black text-flyora-navy tracking-tight">
              FLYORA<span className="text-flyora-teal">GO</span>
            </span>
            <span className="text-[8px] font-extrabold text-flyora-teal-dark/70 tracking-widest uppercase mt-0.5">
              Ship Smarter
            </span>
          </div>
        </div>

        {/* Navigation Items Area */}
        <div className="flex-1 overflow-y-auto min-h-0 space-y-1 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] relative z-10">
          <nav className="flex flex-col gap-1">
            {sidebarItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeItem.toLowerCase() === item.label.toLowerCase() ||
                (activeItem === 'Traveler' && item.label === 'Trip') ||
                (activeItem === 'Trips' && item.label === 'Trip');
              return (
                <div key={item.label} className="flex flex-col relative group">
                  <button
                    type="button"
                    className={`relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] transition-all duration-200 ${
                      isActive
                        ? 'bg-teal-50/90 text-flyora-teal-dark font-extrabold border border-teal-100/90 shadow-[0_2px_10px_rgba(13,148,136,0.08)]'
                        : 'text-slate-600 font-semibold hover:text-flyora-navy hover:bg-slate-50'
                    }`}
                    onClick={() => {
                      handleNav(item.route);
                    }}
                  >
                    {isActive && (
                      <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-flyora-teal" />
                    )}
                    <Icon
                      size={18}
                      strokeWidth={isActive ? 2.4 : 1.9}
                      className={isActive ? 'text-flyora-teal' : 'text-slate-400 group-hover:text-flyora-navy transition-colors duration-200'}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>

                  {/* Sub-menu for Settings */}
                  {isActive && item.label === 'Settings' && (
                    <div className="flex flex-col gap-1 mt-1.5 mb-1.5 pl-4 animate-in fade-in slide-in-from-top-1 duration-200">
                      {[
                        { id: 'profile', label: 'My Profile', icon: UserRound },
                        { id: 'notifications', label: 'Notification Setting', icon: Bell },
                        { id: 'guidelines', label: 'Community Guidelines', icon: ShieldCheck },
                        { id: 'support', label: 'Help & Support', icon: Headphones }
                      ].map(sub => {
                        const SubIcon = sub.icon;
                        const isSubActive = activeSubItem === sub.id;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                              isSubActive
                                ? 'bg-teal-50 text-flyora-teal-dark'
                                : 'text-slate-500 hover:text-flyora-navy hover:bg-slate-50'
                            }`}
                            onClick={() => onSubItemClick && onSubItemClick(sub.id)}
                          >
                            <SubIcon size={14} className="shrink-0" />
                            <span className="truncate">{sub.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </div>

        {/* ─── Consumer Promo Card + Bottom Logout ─── */}
        <div className="mt-auto pt-3 space-y-2.5 relative z-10">
          <div
            onClick={() => handleNav('/traveler/new')}
            className="group relative rounded-2xl overflow-hidden border border-teal-100/90 bg-gradient-to-br from-[#F0FAFA] via-white to-[#E6F4F6] p-3.5 cursor-pointer hover:shadow-md transition-all duration-300"
          >
            <img
              src="/images/hero-mob-flight.jpg"
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover opacity-20 group-hover:opacity-30 group-hover:scale-105 transition-all duration-500 pointer-events-none"
            />
            <div className="relative z-10">
              <p className="text-xs font-black text-flyora-navy tracking-tight">
                Ship · Travel · Earn
              </p>
              <p className="text-[11px] text-slate-600 leading-snug mt-0.5 mb-2.5">
                Share spare luggage space on your next trip.
              </p>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white text-flyora-teal-dark font-bold text-[11px] shadow-xs border border-teal-100 group-hover:bg-flyora-teal group-hover:text-white transition-colors">
                <span>Post a Trip</span>
                <ArrowRight size={12} className="group-hover:translate-x-0.5 transition-transform" />
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={initiateLogout}
              className="w-full flex items-center gap-2.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50/80 font-bold text-xs transition-all px-3 py-2.5 rounded-xl active:scale-95"
            >
              <LogOut size={15} strokeWidth={2.1} />
              <span>Log Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* ─── Mobile Header Top Bar (Crisp Light Frosted Consumer Bar) ─── */}
      <div className="lg:hidden flex items-center justify-between h-14 px-4 bg-white/95 backdrop-blur-xl text-flyora-navy sticky top-0 z-40 border-b border-slate-200/80 shadow-[0_4px_20px_rgba(10,22,40,0.05)]">
        <div className="flex items-center gap-2.5 cursor-pointer select-none min-w-0" onClick={() => navigate('/')}>
          <img
            src="/images/flyorago-header-icon.png"
            alt="Flyorago Logo"
            className="w-7 h-7 object-contain shrink-0"
          />
          <span className="text-[15px] font-black text-flyora-navy tracking-tight shrink-0">
            FLYORA<span className="text-flyora-teal">GO</span>
          </span>
          <span className="text-[10px] font-bold text-flyora-teal-dark bg-teal-50 border border-teal-100 px-2 py-0.5 rounded-full truncate max-w-[110px]">
            {activeItem}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => openAI()}
            className="w-8 h-8 rounded-xl bg-teal-50 hover:bg-teal-100 text-flyora-teal flex items-center justify-center active:scale-95 transition"
            aria-label="Flyora AI"
          >
            <Sparkles size={15} />
          </button>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-flyora-navy flex items-center justify-center active:scale-95 transition"
            aria-label="Open navigation menu"
          >
            <Menu size={17} />
          </button>
        </div>
      </div>

      {/* ─── Mobile Fixed Bottom Navigation Dock (Google / Revolut MNC Mobile App Feel) ─── */}
      <nav
        aria-label="Mobile dashboard navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-xl border-t border-slate-200/80 shadow-[0_-8px_30px_rgba(10,22,40,0.06)] px-2 pt-1.5 pb-[max(env(safe-area-inset-bottom,0px),8px)]"
      >
        <div className="grid grid-cols-5 items-center max-w-md mx-auto">
          {[
            { label: 'Dashboard', shortLabel: 'Home', icon: Home, route: '/dashboard' },
            { label: 'Trip', shortLabel: 'Trips', icon: Car, route: '/traveler' },
            { label: 'Sender', shortLabel: 'Send', icon: Send, route: '/sender' },
            { label: 'Wallet', shortLabel: 'Wallet', icon: Wallet, route: '/wallet' },
            { label: 'Settings', shortLabel: 'Settings', icon: Settings, route: '/settings' },
          ].map((item) => {
            const Icon = item.icon;
            const isActive =
              activeItem.toLowerCase() === item.label.toLowerCase() ||
              (activeItem === 'Traveler' && item.label === 'Trip') ||
              (activeItem === 'Trips' && item.label === 'Trip');
            return (
              <button
                key={`mob-dock-${item.label}`}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`flex flex-col items-center justify-center py-1 rounded-xl transition-all active:scale-95 ${
                  isActive ? 'text-flyora-teal' : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                <div
                  className={`px-3 py-1 rounded-full transition-colors ${
                    isActive ? 'bg-teal-50 text-flyora-teal' : 'bg-transparent'
                  }`}
                >
                  <Icon size={18} strokeWidth={isActive ? 2.4 : 1.9} />
                </div>
                <span className={`text-[10px] mt-0.5 leading-none ${isActive ? 'font-extrabold' : 'font-semibold'}`}>
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* ─── Mobile Drawer (Brand Navy #0A1628 Theme) ─── */}
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="absolute inset-0 bg-[#0A1628]/70 backdrop-blur-md animate-in fade-in duration-200"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative flex flex-col w-[280px] max-w-[85vw] bg-gradient-to-b from-[#0A1628] via-[#091524] to-[#050A11] h-full shadow-2xl p-5 border-r border-teal-900/30 overflow-y-auto no-scrollbar">
            {/* Drawer Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-4">
              <div className="flex items-center gap-2.5" onClick={() => handleNav('/')}>
                <img
                  src="/images/flyorago-header-icon.png"
                  alt="Flyorago Logo"
                  className="w-8 h-8 object-contain"
                />
                <span className="text-base font-black text-white tracking-wider">FLYORA<span className="text-flyora-teal">GO</span></span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 text-slate-300 flex items-center justify-center active:scale-95"
              >
                <X size={16} />
              </button>
            </div>

            {/* Navigation links */}
            <nav className="flex flex-col gap-1.5 flex-1">
              {sidebarItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeItem.toLowerCase() === item.label.toLowerCase() ||
                  (activeItem === 'Traveler' && item.label === 'Trip');
                return (
                  <div key={item.label} className="flex flex-col">
                    <button
                      type="button"
                      className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold transition-all ${
                        isActive ? 'bg-gradient-to-r from-flyora-teal to-teal-700 text-white shadow-md' : 'text-slate-400 hover:text-white hover:bg-white/5'
                      }`}
                      onClick={() => {
                        setDrawerOpen(false);
                        handleNav(item.route);
                      }}
                    >
                      <Icon size={17} strokeWidth={isActive ? 2.5 : 2} className={isActive ? 'text-white' : 'text-slate-400'} />
                      <span className="flex-1 text-left">{item.label}</span>
                    </button>

                    {isActive && item.label === 'Settings' && onSubItemClick && (
                      <div className="flex flex-col gap-1 mt-1.5 mb-1.5 pl-4">
                        {[
                          { id: 'profile', label: 'My Profile', icon: UserRound },
                          { id: 'notifications', label: 'Notification Setting', icon: Bell },
                          { id: 'guidelines', label: 'Community Guidelines', icon: ShieldCheck },
                          { id: 'support', label: 'Help & Support', icon: Headphones }
                        ].map(sub => {
                          const SubIcon = sub.icon;
                          const isSubActive = activeSubItem === sub.id;
                          return (
                            <button
                              key={`mob-sub-${sub.id}`}
                              type="button"
                              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition-all ${
                                isSubActive ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white'
                              }`}
                              onClick={() => {
                                onSubItemClick(sub.id);
                                setDrawerOpen(false);
                              }}
                            >
                              <SubIcon size={14} className="shrink-0" />
                              <span className="truncate">{sub.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </nav>

            {/* Drawer Logout */}
            <div className="mt-auto pt-4 border-t border-slate-800">
              <button
                type="button"
                onClick={initiateLogout}
                className="w-full flex items-center gap-2 text-rose-500 hover:text-rose-400 hover:bg-rose-500/10 font-bold text-sm px-3 py-2.5 rounded-xl transition-all"
              >
                <LogOut size={16} />
                <span>Log Out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Simple, Clean Brand Logout Confirmation Modal ─── */}
      {showLogoutModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-[#0A1628]/60 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={() => setShowLogoutModal(false)}
          />
          <div className="relative bg-white w-full max-w-sm rounded-[24px] p-6 sm:p-7 shadow-2xl border border-slate-200/90 animate-in zoom-in-95 duration-200 flex flex-col items-center text-center">
            {/* Brand Icon */}
            <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-100 flex items-center justify-center mb-3.5 text-flyora-teal">
              <LogOut size={22} strokeWidth={2.2} />
            </div>

            <h3 className="text-lg font-black text-slate-800 tracking-tight mb-1">
              Confirm Log Out
            </h3>
            <p className="text-xs text-slate-500 font-medium mb-6 leading-relaxed">
              Are you sure you want to sign out of FlyoraGo? You can sign back in at any time.
            </p>

            <div className="flex w-full gap-2.5">
              <button
                type="button"
                className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                onClick={() => setShowLogoutModal(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="flex-1 py-2.5 px-4 rounded-xl text-xs font-black uppercase tracking-wider bg-flyora-teal hover:bg-[#0F766E] text-white shadow-md shadow-teal-500/20 transition flex items-center justify-center gap-1.5"
                onClick={confirmLogout}
              >
                <span>Log Out</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
