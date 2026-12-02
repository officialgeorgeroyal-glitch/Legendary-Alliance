'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Shield, Sparkles, Award, Coins, Users, UserCheck, LogOut } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();
  const [isSignedIn, setIsSignedIn] = useState(false);

  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(({ data }) => {
      if (active) setIsSignedIn(Boolean(data.user));
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setIsSignedIn(Boolean(session?.user));
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [supabase]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push('/auth/login');
  };
  return (
    <header className="sticky top-0 z-50 w-full border-b border-gold-500/20 bg-background/85 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
        {/* Brand Logo & Emblem */}
        <Link href="/" className="flex items-center space-x-3 group">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-gold-400 via-gold-600 to-amber-800 p-0.5 shadow-gold-glow flex items-center justify-center transition-transform group-hover:scale-105">
            <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center">
              <Shield className="w-6 h-6 text-gold-400" />
            </div>
          </div>
          <div>
            <span className="text-xl font-bold tracking-wider gold-gradient-text uppercase block font-display">
              Legendary Alliance
            </span>
          </div>
        </Link>
        {/* Navigation Links */}
        <nav className="hidden md:flex items-center space-x-5 text-sm">
          <Link
            href="/"
            className={`transition-colors hover:text-gold-400 ${
              pathname === '/' ? 'text-gold-400 font-medium' : 'text-slate-300'
            }`}
          >
            Overview
          </Link>
          <Link
            href="/contributions"
            className={`transition-colors hover:text-gold-400 flex items-center space-x-1.5 ${
              pathname === '/contributions' ? 'text-gold-400 font-medium' : 'text-slate-300'
            }`}
          >
            <Coins className="w-3.5 h-3.5 text-gold-500" />
            <span>Contribute</span>
          </Link>
          <Link
            href="/referrals"
            className={`transition-colors hover:text-gold-400 flex items-center space-x-1.5 ${
              pathname === '/referrals' ? 'text-gold-400 font-medium' : 'text-slate-300'
            }`}
          >
            <Users className="w-3.5 h-3.5 text-blue-400" />
            <span>Referrals</span>
          </Link>
          <Link
            href="/loyalty"
            className={`transition-colors hover:text-gold-400 flex items-center space-x-1.5 ${
              pathname === '/loyalty' ? 'text-gold-400 font-medium' : 'text-slate-300'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-gold-400" />
            <span>Loyalty</span>
          </Link>
          <Link
            href="/admin/footballers"
            className={`transition-colors hover:text-gold-400 flex items-center space-x-1.5 ${
              pathname.startsWith('/admin') ? 'text-gold-400 font-medium' : 'text-slate-300'
            }`}
          >
            <Award className="w-4 h-4 text-gold-500" />
            <span>Athlete Panel</span>
          </Link>
          <Link
            href="/dashboard"
            className={`transition-colors hover:text-gold-400 ${
              pathname === '/dashboard' ? 'text-gold-400 font-medium' : 'text-slate-300'
            }`}
          >
            Dashboard
          </Link>
        </nav>
        {/* Right CTA */}
        <div className="flex items-center space-x-3">
          <Link
            href="/profile"
            className={`px-3 py-2 text-sm font-medium transition-colors flex items-center space-x-1.5 ${
              pathname === '/profile' ? 'text-gold-400' : 'text-slate-300 hover:text-white'
            }`}
          >
            <UserCheck className="w-4 h-4 text-gold-400" />
            <span>Profile</span>
          </Link>
          {isSignedIn ? (
            <button
              type="button"
              onClick={handleSignOut}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-700 text-slate-200 hover:border-red-500/50 hover:text-red-300 transition-colors flex items-center space-x-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          ) : (
            <>
              <Link
                href="/auth/login"
                className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-white transition-colors"
              >
                Sign In
              </Link>
              <Link
                href="/auth/signup"
                className="relative inline-flex items-center justify-center p-0.5 overflow-hidden text-sm font-medium rounded-lg group bg-gradient-to-br from-gold-400 via-gold-500 to-amber-700 text-slate-950 font-semibold shadow-gold-glow hover:brightness-110 transition-all"
              >
                <span className="px-4 py-2 rounded-md bg-gradient-to-r from-gold-400 to-gold-500 text-slate-950">
                  Join the Alliance
                </span>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}