import React, { useState } from 'react';
import { Eye, EyeOff, Globe, KeyRound, Lock, Mail, ShieldCheck, User } from 'lucide-react';
import { api } from '../api/client';
import { LANGUAGES, getText } from '../i18n/translations';

export function AuthPage({ onAuthSuccess, language = 'en', onLanguageChange }) {
  const t = getText(language).auth;
  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
          : await api.login({ email, password });
      onAuthSuccess(res);
    } catch (err) {
      setError(err.message || 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const clayInputStyle = {
    background: 'linear-gradient(180deg, #efe7df 0%, #f8f2ec 100%)',
    boxShadow:
      'inset 0 4px 8px rgba(155, 130, 145, 0.24), inset 0 -2px 5px rgba(255, 255, 255, 0.92), 0 3px 6px rgba(255, 255, 255, 0.7)',
  };

  const clayCirclePurple = {
    background: 'radial-gradient(circle at 30% 25%, #e3d0ee 0%, #C5ADC5 48%, #987ab5 100%)',
    boxShadow:
      '0 5px 10px rgba(120, 90, 160, 0.35), inset 0 2px 4px rgba(255, 255, 255, 0.75), inset 0 -3px 5px rgba(90, 60, 130, 0.35)',
  };

  const clayCircleBlue = {
    background: 'radial-gradient(circle at 30% 25%, #dcdef5 0%, #B2B5E0 50%, #868ac4 100%)',
    boxShadow:
      '0 5px 10px rgba(100, 105, 165, 0.35), inset 0 2px 4px rgba(255, 255, 255, 0.75), inset 0 -3px 5px rgba(70, 75, 135, 0.35)',
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden"
      style={{
        background: 'linear-gradient(160deg, #d7c3e2 0%, #cbb8dc 48%, #B2B5E0 100%)',
      }}
    >
      {/* 3D Soft Clay Hills at bottom like reference image */}
      <div
        className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-[420px] rounded-[50%] opacity-80"
        style={{
          background: 'radial-gradient(circle at 40% 25%, #dfcee9 0%, #bfa6d6 70%)',
          boxShadow: 'inset 0 8px 18px rgba(255,255,255,0.45)',
        }}
      />
      <div
        className="pointer-events-none absolute -bottom-20 -right-12 h-72 w-[460px] rounded-[50%] opacity-85"
        style={{
          background: 'radial-gradient(circle at 35% 25%, #d6d9f4 0%, #9fa3d8 75%)',
          boxShadow: 'inset 0 10px 22px rgba(255,255,255,0.5)',
        }}
      />

      {/* 3D Puffy Clay Clouds */}
      <div
        className="pointer-events-none hidden sm:block absolute top-24 left-[11%] w-28 h-14 rounded-full"
        style={{
          background: 'radial-gradient(circle at 35% 25%, #ffffff 0%, #f1e9f5 75%, #d9cbe3 100%)',
          boxShadow: '0 14px 24px rgba(105,80,145,0.22), inset 0 -4px 8px rgba(190,170,210,0.45)',
        }}
      >
        <div
          className="absolute -top-4 left-5 w-14 h-14 rounded-full"
          style={{ background: 'radial-gradient(circle at 35% 25%, #ffffff 0%, #efe6f4 90%)' }}
        />
        <div
          className="absolute -top-2 right-5 w-10 h-10 rounded-full"
          style={{ background: 'radial-gradient(circle at 35% 25%, #ffffff 0%, #efe6f4 90%)' }}
        />
      </div>

      <div
        className="pointer-events-none hidden sm:block absolute top-44 right-[12%] w-24 h-12 rounded-full"
        style={{
          background: 'radial-gradient(circle at 35% 25%, #ffffff 0%, #eceef8 75%, #d4d7ee 100%)',
          boxShadow: '0 14px 24px rgba(95,90,150,0.22), inset 0 -4px 8px rgba(175,180,220,0.45)',
        }}
      >
        <div
          className="absolute -top-3.5 left-4 w-12 h-12 rounded-full"
          style={{ background: 'radial-gradient(circle at 35% 25%, #ffffff 0%, #eceef8 90%)' }}
        />
      </div>

      {/* Center Stage with 3D Clay Potted Plants Flanking the Card */}
      <div className="relative z-10 flex items-end justify-center w-full max-w-[580px]">
        {/* Left 3D Shaded Clay Leafy Plant */}
        <svg
          viewBox="0 0 110 175"
          className="hidden sm:block w-24 h-40 -mr-4 mb-3 shrink-0"
          style={{ filter: 'drop-shadow(0 16px 20px rgba(85,60,120,0.28))' }}
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="leafGrad" cx="35%" cy="28%" r="70%">
              <stop offset="0%" stopColor="#bde08f" />
              <stop offset="60%" stopColor="#8db562" />
              <stop offset="100%" stopColor="#6c9247" />
            </radialGradient>
            <linearGradient id="potGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f3dac1" />
              <stop offset="55%" stopColor="#dfbc9c" />
              <stop offset="100%" stopColor="#c59c7b" />
            </linearGradient>
          </defs>
          <path d="M55 126 L55 34" stroke="#6f9448" strokeWidth="5.5" strokeLinecap="round" />
          <ellipse cx="35" cy="96" rx="18" ry="10" transform="rotate(-28 35 96)" fill="url(#leafGrad)" />
          <ellipse cx="74" cy="82" rx="18" ry="10" transform="rotate(28 74 82)" fill="url(#leafGrad)" />
          <ellipse cx="37" cy="60" rx="16" ry="9.5" transform="rotate(-24 37 60)" fill="url(#leafGrad)" />
          <ellipse cx="72" cy="48" rx="15" ry="9" transform="rotate(25 72 48)" fill="url(#leafGrad)" />
          <ellipse cx="55" cy="24" rx="11" ry="16" fill="url(#leafGrad)" />
          <path d="M27 124 H83 L75 168 H35 Z" fill="url(#potGrad)" />
          <rect x="22" y="118" width="66" height="12" rx="6" fill="url(#potGrad)" />
        </svg>

        {/* Outer Tall 3D Clay Phone Card */}
        <div
          className="relative w-full max-w-[375px] rounded-[40px] px-5 pt-6 pb-6"
          style={{
            background: 'linear-gradient(155deg, #fffbf6 0%, #f9f1e8 60%, #f1e5d9 100%)',
            boxShadow:
              '0 30px 65px rgba(72, 48, 108, 0.34), inset 5px 6px 14px rgba(255, 255, 255, 0.96), inset -6px -8px 16px rgba(200, 175, 160, 0.45)',
          }}
        >
          {/* Top Language Selector Pills (English / తెలుగు / हिन्दी) */}
          <div className="flex items-center justify-center gap-1.5 mb-3">
            <Globe className="h-3.5 w-3.5 text-[#8469a6] mr-0.5" />
            {LANGUAGES.map((langOpt) => (
              <button
                key={langOpt.id}
                type="button"
                onClick={() => onLanguageChange?.(langOpt.id)}
                className={`rounded-full px-3 py-1 text-[11px] font-bold transition cursor-pointer ${
                  language === langOpt.id
                    ? 'bg-[#8d749f] text-white shadow-xs'
                    : 'bg-white/75 text-slate-600 hover:bg-white'
                }`}
              >
                {langOpt.label}
              </button>
            ))}
          </div>

          {/* 3D Puffy Pink Heart */}
          <div className="flex justify-center mb-1.5">
            <span
              className="inline-flex h-7 w-7 items-center justify-center rounded-full text-sm text-white"
              style={{
                background: 'radial-gradient(circle at 30% 25%, #ffb8c6 0%, #f47c96 65%, #d95b78 100%)',
                boxShadow: '0 4px 10px rgba(220,100,130,0.4), inset 0 2px 3px rgba(255,255,255,0.65)',
              }}
            >
              ♥
            </span>
          </div>

          {/* 3D Clay Heading */}
          <div className="text-center">
            <div className="inline-flex items-center justify-center gap-2">
              <svg viewBox="0 0 18 22" className="w-4 h-5 text-amber-400 drop-shadow-xs" aria-hidden="true">
                <line x1="14" y1="4" x2="5" y2="2" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                <line x1="13" y1="11" x2="2" y2="11" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                <line x1="14" y1="18" x2="5" y2="20" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
              <h1
                className="text-2xl sm:text-[27px] font-extrabold tracking-tight text-[#8469a6]"
                style={{ textShadow: '0 2px 0 rgba(255,255,255,0.9), 0 4px 10px rgba(130,100,165,0.22)' }}
              >
                {mode === 'login' ? t.welcomeBack : t.createAccount}
              </h1>
              <svg viewBox="0 0 18 22" className="w-4 h-5 text-amber-400 drop-shadow-xs" aria-hidden="true">
                <line x1="4" y1="4" x2="13" y2="2" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                <line x1="5" y1="11" x2="16" y2="11" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                <line x1="4" y1="18" x2="13" y2="20" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
            </div>
            <p className="text-xs font-medium text-slate-500 mt-1">
              {mode === 'login' ? t.loginSubtitle : t.signupSubtitle}
            </p>
          </div>

          {/* Seamless 3D Peeking Character */}
          <div className="relative z-20 -mt-1 -mb-5 flex justify-center pointer-events-none">
            <img
              src="/images/login-character-cutout.png"
              alt="Welcome Character"
              className="w-48 h-44 object-contain drop-shadow-[0_10px_14px_rgba(95,70,130,0.24)]"
            />
          </div>

          {/* Raised 3D Clay Inner Form Card */}
          <div
            className="relative z-10 rounded-[30px] px-5 pt-7 pb-5"
            style={{
              background: 'linear-gradient(155deg, #ffffff 0%, #fcf6ef 65%, #f3e8dc 100%)',
              boxShadow:
                '0 16px 32px rgba(105, 80, 140, 0.20), inset 4px 4px 10px rgba(255, 255, 255, 0.96), inset -4px -5px 10px rgba(205, 180, 165, 0.35)',
            }}
          >
            {error && (
              <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 text-center">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === 'signup' && (
                <div className="grid grid-cols-2 gap-1.5 rounded-full p-1" style={clayInputStyle}>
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
                        className={`flex items-center justify-center gap-1.5 rounded-full py-1.5 text-[11px] font-bold transition cursor-pointer ${
                          active
                            ? 'bg-gradient-to-b from-[#cbb3dc] to-[#9985c6] text-white shadow'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {mode === 'signup' && (
                <div className="flex items-center rounded-full p-1.5" style={clayInputStyle}>
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white"
                    style={clayCirclePurple}
                  >
                    <User className="h-4 w-4" />
                  </span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t.fullName}
                    className="w-full bg-transparent px-3 text-xs sm:text-sm text-slate-700 placeholder-slate-400 focus:outline-none"
                  />
                </div>
              )}

              <div className="flex items-center rounded-full p-1.5" style={clayInputStyle}>
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white"
                  style={clayCirclePurple}
                >
                  <Mail className="h-4 w-4" />
                </span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.email}
                  className="w-full bg-transparent px-3 text-xs sm:text-sm text-slate-700 placeholder-slate-400 focus:outline-none"
                />
              </div>

              <div className="flex items-center rounded-full p-1.5" style={clayInputStyle}>
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white"
                  style={clayCircleBlue}
                >
                  <Lock className="h-4 w-4" />
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={mode === 'signup' ? 6 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'signup' ? t.passwordMin : t.password}
                  className="w-full bg-transparent px-3 text-xs sm:text-sm text-slate-700 placeholder-slate-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="pr-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              {mode === 'signup' && accountType === 'authority' && (
                <div className="flex items-center rounded-full p-1.5" style={clayInputStyle}>
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white"
                    style={clayCircleBlue}
                  >
                    <KeyRound className="h-4 w-4" />
                  </span>
                  <input
                    type="text"
                    required
                    value={authorityCode}
                    onChange={(e) => setAuthorityCode(e.target.value)}
                    placeholder={t.authorityCode}
                    className="w-full bg-transparent px-3 text-xs sm:text-sm text-slate-700 placeholder-slate-400 focus:outline-none"
                  />
                </div>
              )}

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-full py-3 text-sm font-bold text-white transition hover:brightness-105 active:translate-y-0.5 disabled:opacity-50 cursor-pointer"
                  style={{
                    background: 'linear-gradient(180deg, #cbb3dc 0%, #b195cf 55%, #9985c6 100%)',
                    boxShadow:
                      '0 12px 22px rgba(120, 95, 165, 0.42), inset 0 3px 6px rgba(255, 255, 255, 0.6), inset 0 -4px 7px rgba(85, 55, 125, 0.32)',
                  }}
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

            {/* Bottom Toggle Only — No Google / Apple / Facebook */}
            <p className="mt-4 text-center text-xs text-slate-500">
              {mode === 'login' ? (
                <>
                  {t.noAccount}{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    className="font-bold text-[#8469a6] hover:underline cursor-pointer"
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
                    className="font-bold text-[#8469a6] hover:underline cursor-pointer"
                  >
                    {t.loginBtn}
                  </button>
                </>
              )}
            </p>
          </div>
        </div>

        {/* Right 3D Shaded Clay Pink Flower Pot */}
        <svg
          viewBox="0 0 90 135"
          className="hidden sm:block w-20 h-32 -ml-4 mb-3 shrink-0"
          style={{ filter: 'drop-shadow(0 16px 20px rgba(85,60,120,0.28))' }}
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="petalGrad" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#ffd1db" />
              <stop offset="65%" stopColor="#f5a2b5" />
              <stop offset="100%" stopColor="#dc7d93" />
            </radialGradient>
            <radialGradient id="centerGrad" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="70%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#d97706" />
            </radialGradient>
            <linearGradient id="pinkPotGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f7c4d0" />
              <stop offset="60%" stopColor="#e597aa" />
              <stop offset="100%" stopColor="#c7758a" />
            </linearGradient>
          </defs>
          <path d="M45 96 L45 48" stroke="#6f9448" strokeWidth="5" strokeLinecap="round" />
          <ellipse cx="31" cy="78" rx="12" ry="7" transform="rotate(-25 31 78)" fill="url(#leafGrad)" />
          <ellipse cx="59" cy="75" rx="12" ry="7" transform="rotate(25 59 75)" fill="url(#leafGrad)" />
          <circle cx="45" cy="24" r="10.5" fill="url(#petalGrad)" />
          <circle cx="59" cy="34" r="10.5" fill="url(#petalGrad)" />
          <circle cx="54" cy="50" r="10.5" fill="url(#petalGrad)" />
          <circle cx="36" cy="50" r="10.5" fill="url(#petalGrad)" />
          <circle cx="31" cy="34" r="10.5" fill="url(#petalGrad)" />
          <circle cx="45" cy="38" r="8" fill="url(#centerGrad)" />
          <path d="M25 95 H65 L59 128 H31 Z" fill="url(#pinkPotGrad)" />
          <rect x="21" y="90" width="48" height="10" rx="5" fill="url(#pinkPotGrad)" />
        </svg>
      </div>
    </div>
  );
}
