import React, { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Globe, KeyRound, Lock, Mail, ShieldCheck, User } from 'lucide-react';
import { api } from '../api/client';
import { LANGUAGES, getText } from '../i18n/translations';

const GREET_BY_LANG = {
  en: 'Hi Vijayawada people!',
  te: 'హాయ్ విజయవాడ!',
  hi: 'हाय विजयवाड़ा!',
};

function TrafficOfficerAIBot({ passwordFocused, language }) {
  const containerRef = useRef(null);
  const [eyeOffset, setEyeOffset] = useState({ x: 0, y: 0 });
  const [waving, setWaving] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setWaving(false), 3500);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const handleMove = (e) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height * 0.44;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const angle = Math.atan2(dy, dx);
      const dist = Math.min(1, Math.hypot(dx, dy) / 260);
      setEyeOffset({
        x: Math.cos(angle) * 5.5 * dist,
        y: Math.sin(angle) * 4.4 * dist,
      });
    };
    window.addEventListener('mousemove', handleMove);
    return () => window.removeEventListener('mousemove', handleMove);
  }, []);

  return (
    <div
      ref={containerRef}
      onMouseEnter={() => setWaving(true)}
      onMouseLeave={() => setWaving(false)}
      className="relative h-full w-full rounded-[20px] overflow-hidden flex flex-col justify-between select-none"
      style={{
        background: 'linear-gradient(180deg, #8ec0f6 0%, #c1dcfb 54%, #dcebfa 100%)',
      }}
    >
      {/* Soft Fluffy Clouds Backdrop */}
      <div className="pointer-events-none absolute top-6 -left-10 h-28 w-44 rounded-full bg-white/65 blur-xl" />
      <div className="pointer-events-none absolute top-14 -right-8 h-32 w-48 rounded-full bg-white/75 blur-xl" />
      <div className="pointer-events-none absolute top-32 left-1/4 h-24 w-48 rounded-full bg-white/55 blur-xl" />

      {/* Subtle Vijayawada Road / Skyline Ground Curve */}
      <svg
        viewBox="0 0 420 140"
        className="pointer-events-none absolute inset-x-0 bottom-0 w-full"
        aria-hidden="true"
      >
        <path
          d="M0 140 L0 95 L32 95 L32 70 L66 70 L66 102 L98 102 L98 58 L138 58 L138 92 L176 92 L176 74 L214 74 L214 100 L256 100 L256 64 L294 64 L294 94 L334 94 L334 54 L374 54 L374 84 L420 84 L420 140 Z"
          fill="#9abbe7"
          opacity="0.45"
        />
        <path d="M0 108 Q210 78 420 108 L420 140 L0 140 Z" fill="#2c3d59" opacity="0.88" />
        <path d="M0 118 Q210 92 420 118" fill="none" stroke="#93b4e2" strokeWidth="2.5" strokeDasharray="10 10" opacity="0.6" />
      </svg>

      {/* Top Friendly Speech Pill */}
      <div className="relative z-20 pt-4 px-4 flex justify-center">
        <div className="inline-flex items-center gap-2 rounded-full bg-white/95 border border-white px-3.5 py-1.5 text-[11px] font-semibold text-[#182138] shadow-[0_8px_20px_rgba(30,58,138,0.14)]">
          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>{GREET_BY_LANG[language] || GREET_BY_LANG.en}</span>
        </div>
      </div>

      {/* Big, Bold Centered Interactive Traffic Officer AI Bot */}
      <div className="relative z-10 flex-1 flex items-center justify-center px-3 -mt-2">
        <style>{`
          @keyframes officerFloat {
            0%, 100% { transform: translateY(0px); }
            50% { transform: translateY(-5px); }
          }
          @keyframes officerWave {
            0%, 100% { transform: rotate(0deg); }
            25% { transform: rotate(-18deg); }
            50% { transform: rotate(10deg); }
            75% { transform: rotate(-14deg); }
          }
        `}</style>
        <svg
          viewBox="0 0 260 270"
          className="w-72 h-72 sm:w-80 sm:h-80 drop-shadow-[0_18px_26px_rgba(15,23,42,0.34)]"
          style={{ animation: 'officerFloat 3.6s ease-in-out infinite' }}
        >
          <defs>
            <linearGradient id="botShell" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="65%" stopColor="#f0f4ff" />
              <stop offset="100%" stopColor="#d7e2fc" />
            </linearGradient>
            <linearGradient id="officerNavy" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#26365e" />
              <stop offset="55%" stopColor="#1b2645" />
              <stop offset="100%" stopColor="#10182e" />
            </linearGradient>
            <linearGradient id="officerCobalt" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#6c87ff" />
              <stop offset="100%" stopColor="#3b5bdb" />
            </linearGradient>
            <linearGradient id="botVisor" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#1b2440" />
              <stop offset="100%" stopColor="#0f162a" />
            </linearGradient>
            <linearGradient id="goldBadge" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="60%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
          </defs>

          {/* Left Arm in Dark Navy Uniform + White Officer Glove */}
          <rect x="40" y="152" width="25" height="54" rx="12.5" fill="url(#officerNavy)" stroke="#334575" strokeWidth="1.5" />
          <rect x="40" y="191" width="25" height="6" rx="2" fill="#6c87ff" />
          <circle cx="52.5" cy="208" r="11" fill="#ffffff" stroke="#d0dcfa" strokeWidth="1.5" />

          {/* Right Waving Arm ("Hi!") in Officer Uniform + White Glove */}
          <g
            style={{
              transformOrigin: '198px 162px',
              animation: waving ? 'officerWave 0.72s ease-in-out infinite' : 'none',
            }}
          >
            <rect
              x="192"
              y="116"
              width="25"
              height="54"
              rx="12.5"
              transform="rotate(24 204 143)"
              fill="url(#officerNavy)"
              stroke="#334575"
              strokeWidth="1.5"
            />
            <rect
              x="200"
              y="126"
              width="25"
              height="5.5"
              rx="2"
              transform="rotate(24 212 129)"
              fill="#6c87ff"
            />
            <circle cx="218" cy="113" r="11.5" fill="#ffffff" stroke="#d0dcfa" strokeWidth="1.5" />
          </g>

          {/* Officer Uniform Jacket Torso */}
          <rect x="68" y="146" width="124" height="96" rx="34" fill="url(#officerNavy)" stroke="#314373" strokeWidth="2" />

          {/* Shoulder Epaulettes with Officer Stripes */}
          <rect x="66" y="148" width="25" height="10" rx="5" fill="#2c3e6e" stroke="#6c87ff" strokeWidth="1.2" />
          <line x1="72" y1="150" x2="72" y2="156" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" />
          <line x1="78" y1="150" x2="78" y2="156" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" />

          <rect x="169" y="148" width="25" height="10" rx="5" fill="#2c3e6e" stroke="#6c87ff" strokeWidth="1.2" />
          <line x1="181" y1="150" x2="181" y2="156" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" />
          <line x1="187" y1="150" x2="187" y2="156" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" />

          {/* Crisp White Officer Collar + Cobalt Tie */}
          <polygon points="103,146 130,173 114,173" fill="#f8fafc" />
          <polygon points="157,146 130,173 146,173" fill="#f8fafc" />
          <polygon points="125,165 135,165 133,190 130,196 127,190" fill="url(#officerCobalt)" />

          {/* Gold Officer Police Shield Badge */}
          <path
            d="M88 176 L102 172 L102 184 C102 191 95 196 95 196 C95 196 88 191 88 184 Z"
            transform="translate(66, -2)"
            fill="url(#goldBadge)"
            stroke="#fff7ed"
            strokeWidth="1.2"
          />

          {/* Smart Traffic Signal Control Module */}
          <rect x="101" y="200" width="58" height="22" rx="11" fill="#0f172a" stroke="#3b5bdb" strokeWidth="1.5" />
          <circle cx="115" cy="211" r="4.3" fill="#fb7185" />
          <circle cx="130" cy="211" r="4.3" fill="#fbbf24" />
          <circle cx="145" cy="211" r="4.3" fill="#34d399" />

          {/* Officer Nameplate */}
          <rect x="80" y="176" width="38" height="11" rx="4" fill="#eef3ff" />
          <text x="99" y="183.8" textAnchor="middle" fill="#1e2948" fontSize="6.5" fontWeight="800" letterSpacing="0.5">
            VJD AI
          </text>

          {/* Head Shell */}
          <rect x="62" y="56" width="136" height="96" rx="40" fill="url(#botShell)" stroke="#ffffff" strokeWidth="3" />
          {/* Side Radio Comms Pods */}
          <rect x="51" y="88" width="14" height="32" rx="7" fill="url(#officerCobalt)" />
          <rect x="195" y="88" width="14" height="32" rx="7" fill="url(#officerCobalt)" />
          <line x1="202" y1="72" x2="202" y2="90" stroke="#4c6ef5" strokeWidth="3" strokeLinecap="round" />
          <circle cx="202" cy="70" r="4" fill="#34d399" />

          {/* Dark Glossy Interactive Visor */}
          <rect x="76" y="72" width="108" height="62" rx="25" fill="url(#botVisor)" />

          {/* Interactive Eyes following Mouse Cursor (or closed gently when typing password) */}
          {passwordFocused ? (
            <>
              <path d="M97 103 Q108 94 119 103" fill="none" stroke="#91a7ff" strokeWidth="4" strokeLinecap="round" />
              <path d="M141 103 Q152 94 163 103" fill="none" stroke="#91a7ff" strokeWidth="4" strokeLinecap="round" />
            </>
          ) : (
            <>
              <circle cx="108" cy="102" r="15" fill="#eef3ff" />
              <circle cx={108 + eyeOffset.x} cy={102 + eyeOffset.y} r="8" fill="#1e2948" />
              <circle cx={105 + eyeOffset.x * 0.7} cy={98 + eyeOffset.y * 0.7} r="3" fill="#ffffff" />

              <circle cx="152" cy="102" r="15" fill="#eef3ff" />
              <circle cx={152 + eyeOffset.x} cy={102 + eyeOffset.y} r="8" fill="#1e2948" />
              <circle cx={149 + eyeOffset.x * 0.7} cy={98 + eyeOffset.y * 0.7} r="3" fill="#ffffff" />
            </>
          )}

          {/* Friendly Smile */}
          <path d="M119 121 Q130 127 141 121" fill="none" stroke="#748ffc" strokeWidth="2.8" strokeLinecap="round" />

          {/* Traffic Police Officer Peaked Cap */}
          <path
            d="M64 54 L76 22 Q130 10 184 22 L196 54 Z"
            fill="url(#officerNavy)"
            stroke="#3b5bdb"
            strokeWidth="1.5"
          />
          <rect x="68" y="49" width="124" height="9" rx="4" fill="url(#officerCobalt)" />
          <path d="M60 58 Q130 70 200 58 Q130 63 60 58 Z" fill="#0f172a" />
          <path
            d="M122 28 L130 24 L138 28 L136 40 L130 44 L124 40 Z"
            fill="url(#goldBadge)"
            stroke="#ffffff"
            strokeWidth="1.2"
          />
          <circle cx="130" cy="34" r="2.5" fill="#1b2645" />
        </svg>
      </div>

      {/* Clean bottom spacer so Officer Bot sits neatly above the road */}
      <div className="h-6" />
    </div>
  );
}

export function AuthPage({ onAuthSuccess, language = 'en', onLanguageChange }) {
  const t = getText(language).auth;
  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [accountType, setAccountType] = useState('commuter');
  const [authorityCode, setAuthorityCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const switchMode = (next) => {
    setMode(next);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res =
        mode === 'signup'
          ? await api.register({
              name,
              email,
              password,
              account_type: accountType,
              authority_code: accountType === 'authority' ? authorityCode : '',
            })
          : await api.login({ email, password, account_type: accountType });
      onAuthSuccess(res);
    } catch (err) {
      setError(err.message || 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4 sm:p-6 relative overflow-hidden"
      style={{
        background: 'linear-gradient(155deg, #c9e0fa 0%, #e7f0fd 48%, #d7e7fb 100%)',
      }}
    >
      {/* Airy Sky Clouds Behind Floating Card matching Reference Backdrop */}
      <div className="pointer-events-none absolute -top-24 -left-16 h-80 w-96 rounded-full bg-white/70 blur-3xl" />
      <div className="pointer-events-none absolute top-12 right-[8%] h-72 w-80 rounded-full bg-white/65 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 left-[18%] h-80 w-96 rounded-full bg-white/60 blur-3xl" />

      {/* Crisp White Padded Outer Split Card matching Reference Frame */}
      <div className="animate-page-enter relative z-10 w-full max-w-[920px] rounded-[28px] bg-white p-3 sm:p-4 shadow-[0_28px_70px_rgba(30,58,138,0.16)] border border-white grid grid-cols-1 md:grid-cols-12">
        {/* LEFT FRAMED OFFICER AI PANEL */}
        <div className="md:col-span-6 min-h-[300px] md:min-h-[510px]">
          <TrafficOfficerAIBot passwordFocused={passwordFocused} language={language} />
        </div>

        {/* RIGHT CLEAN LOGIN / SIGN UP PANEL */}
        <div className="md:col-span-6 px-5 py-6 sm:px-9 sm:py-7 flex flex-col justify-center bg-white">
          {/* Top Language Switcher */}
          <div className="flex items-center justify-center gap-1.5 mb-5">
            <Globe className="h-3.5 w-3.5 text-[#182138] mr-0.5 shrink-0" />
            {LANGUAGES.map((lang) => {
              const active = language === lang.id;
              return (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => onLanguageChange?.(lang.id)}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold transition cursor-pointer ${
                    active
                      ? 'bg-[#182138] text-white shadow-sm'
                      : 'bg-[#f1f5fb] text-slate-600 hover:bg-[#e5ecf8] hover:text-slate-900'
                  }`}
                >
                  {lang.label}
                </button>
              );
            })}
          </div>

          {/* Clean Heading */}
          <div key={mode} className="animate-tab-swipe-up">
          <div className="flex flex-col items-center text-center mb-5">
            <h1 className="text-2xl font-extrabold uppercase tracking-tight text-slate-900">
              {mode === 'login' ? t.welcomeBack : t.createAccount}
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {mode === 'login'
                ? accountType === 'authority'
                  ? t.authoritySubtitle
                  : t.commuterSubtitle
                : t.signupSubtitle}
            </p>
          </div>

          {error && (
            <div className="mb-3.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 text-center">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#f3f5f9] p-1 border border-slate-200/80">
              {[
                { id: 'commuter', label: t.commuterRole, Icon: User },
                { id: 'authority', label: t.authorityRole, Icon: ShieldCheck },
              ].map(({ id, label, Icon }) => {
                const active = accountType === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setAccountType(id);
                      setError('');
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                      active
                        ? 'bg-white text-[#182138] shadow-sm border border-slate-200'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {mode === 'signup' && (
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {t.fullName}
                </label>
                <div className="flex items-center rounded-xl bg-[#f3f5f9] border border-slate-200/80 px-3 py-2 focus-within:border-[#4c6ef5] focus-within:bg-white transition">
                  <User className="h-4 w-4 text-slate-400 shrink-0" />
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t.fullName}
                    className="w-full bg-transparent px-2.5 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {t.email}
              </label>
              <div className="flex items-center rounded-xl bg-[#f3f5f9] border border-slate-200/80 px-3 py-2 focus-within:border-[#4c6ef5] focus-within:bg-white transition">
                <Mail className="h-4 w-4 text-slate-400 shrink-0" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={accountType === 'authority' ? t.authorityEmailPlaceholder : t.email}
                  className="w-full bg-transparent px-2.5 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {t.password}
              </label>
              <div className="flex items-center rounded-xl bg-[#f3f5f9] border border-slate-200/80 px-3 py-2 focus-within:border-[#4c6ef5] focus-within:bg-white transition">
                <Lock className="h-4 w-4 text-slate-400 shrink-0" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={mode === 'signup' ? 6 : 1}
                  value={password}
                  onFocus={() => setPasswordFocused(true)}
                  onBlur={() => setPasswordFocused(false)}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'signup' ? t.passwordMin : t.password}
                  className="w-full bg-transparent px-2.5 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {mode === 'signup' && accountType === 'authority' && (
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {t.authorityCode}
                </label>
                <div className="flex items-center rounded-xl bg-[#f3f5f9] border border-slate-200/80 px-3 py-2 focus-within:border-[#4c6ef5] focus-within:bg-white transition">
                  <KeyRound className="h-4 w-4 text-slate-400 shrink-0" />
                  <input
                    type="text"
                    required
                    value={authorityCode}
                    onChange={(e) => setAuthorityCode(e.target.value)}
                    placeholder={t.authorityCode}
                    className="w-full bg-transparent px-2.5 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-[#182138] hover:bg-[#232f4f] py-2.5 text-sm font-semibold text-white transition active:translate-y-0.5 disabled:opacity-50 cursor-pointer shadow-[0_10px_22px_rgba(24,33,56,0.22)]"
              >
                {loading
                  ? mode === 'login'
                    ? t.loggingIn
                    : t.creatingAccount
                  : mode === 'login'
                    ? t.loginBtn
                    : t.signupBtn}
              </button>
            </div>
          </form>

          <p className="mt-5 text-center text-xs text-slate-500">
            {mode === 'login' ? (
              <>
                {t.noAccount}{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className="font-semibold text-[#182138] hover:underline cursor-pointer"
                >
                  {t.signupBtn}
                </button>
              </>
            ) : (
              <>
                {t.hasAccount}{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="font-semibold text-[#182138] hover:underline cursor-pointer"
                >
                  {t.loginBtn}
                </button>
              </>
            )}
          </p>
          </div>
        </div>
      </div>
    </div>
  );
}
