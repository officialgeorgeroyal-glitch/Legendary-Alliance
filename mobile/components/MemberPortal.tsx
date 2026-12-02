import React, { useEffect, useState } from 'react';
import {
  Alert,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  CLUB_TIER_CONFIG,
  MemberKycStatus,
  MemberProfile,
  createDemoMemberProfile,
  getTierProgress,
  maskIdentityNumber,
  normalizeKycStatus,
  normalizeLoyaltyTier,
} from '../../src/lib/memberProfile';
import { isMobileSupabaseConfigured, mobileSupabase } from '../lib/supabase';

type AuthMode = 'signin' | 'signup' | 'reset';

interface MemberPortalProps {
  onSessionChange?: (signedIn: boolean) => void;
}

export default function MemberPortal({ onSessionChange }: MemberPortalProps) {
  const [authMode, setAuthMode] = useState<AuthMode>('signin');
  const [signedIn, setSignedIn] = useState(false);
  const [previewMode, setPreviewMode] = useState(!isMobileSupabaseConfigured);
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Auth form fields
  const [authFullName, setAuthFullName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authCity, setAuthCity] = useState('');
  const [authCountry, setAuthCountry] = useState('');
  const [authPassword, setAuthPassword] = useState('');

  // Profile & KYC state
  const [profile, setProfile] = useState<MemberProfile>(createDemoMemberProfile());
  const [editName, setEditName] = useState(profile.full_name);
  const [editCity, setEditCity] = useState(profile.city ?? '');
  const [editCountry, setEditCountry] = useState(profile.country ?? '');
  const [kycDocType, setKycDocType] = useState('Passport');
  const [kycCountry, setKycCountry] = useState(profile.country ?? 'Portugal');
  const [kycDocNumber, setKycDocNumber] = useState('');
  const [kycMaskPreview, setKycMaskPreview] = useState<string | null>(null);

  const loadProfileForUser = async (userId: string, email: string, metadata?: Record<string, any>) => {
    if (!mobileSupabase) return;
    const { data, error } = await mobileSupabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (!error && data) {
      const loaded: MemberProfile = {
        id: data.id,
        full_name: data.full_name || metadata?.full_name || 'Alliance Member',
        email: data.email || email,
        city: data.city ?? null,
        country: data.country ?? null,
        loyalty_points: Number(data.loyalty_points ?? 0),
        loyalty_tier: normalizeLoyaltyTier(data.loyalty_tier),
        kyc_status: normalizeKycStatus(data.kyc_status),
        referral_code: data.referral_code ?? null,
        created_at: data.created_at,
      };
      setProfile(loaded);
      setEditName(loaded.full_name);
      setEditCity(loaded.city ?? '');
      setEditCountry(loaded.country ?? '');
      setKycCountry(loaded.country ?? 'Portugal');
    }
  };

  useEffect(() => {
    if (!mobileSupabase) return;

    mobileSupabase.auth.getSession().then(({ data }) => {
      const user = data.session?.user;
      if (user) {
        setSignedIn(true);
        setPreviewMode(false);
        onSessionChange?.(true);
        loadProfileForUser(user.id, user.email ?? '', user.user_metadata);
      }
    });

    const { data: listener } = mobileSupabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      setSignedIn(Boolean(user));
      onSessionChange?.(Boolean(user));
      if (user) {
        setPreviewMode(false);
        loadProfileForUser(user.id, user.email ?? '', user.user_metadata);
      }
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  const handleSignIn = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(authEmail.trim()) || !authPassword) {
      setErrorMessage('Enter a valid email address and password.');
      return;
    }
    if (!mobileSupabase) {
      setPreviewMode(true);
      setStatusMessage('Signed in (Offline Preview Mode).');
      return;
    }

    setLoading(true);
    try {
      const { error } = await mobileSupabase.auth.signInWithPassword({
        email: authEmail.trim(),
        password: authPassword,
      });
      if (error) throw error;
      setStatusMessage('Welcome back to Legendary Alliance.');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    if (!authFullName.trim() || !authEmail.trim() || !authCity.trim() || !authCountry.trim() || authPassword.length < 10) {
      setErrorMessage('Complete full name, email, city, country, and a 10+ character password.');
      return;
    }

    if (!mobileSupabase) {
      const demo = createDemoMemberProfile({
        full_name: authFullName.trim(),
        email: authEmail.trim(),
        city: authCity.trim(),
        country: authCountry.trim(),
        loyalty_points: 0,
        loyalty_tier: 'Bronze',
        kyc_status: 'Pending',
      });
      setProfile(demo);
      setEditName(demo.full_name);
      setEditCity(demo.city ?? '');
      setEditCountry(demo.country ?? '');
      setPreviewMode(true);
      setStatusMessage('Account created in Offline Preview Mode.');
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await mobileSupabase.auth.signUp({
        email: authEmail.trim(),
        password: authPassword,
        options: {
          data: {
            full_name: authFullName.trim(),
            city: authCity.trim(),
            country: authCountry.trim(),
          },
        },
      });
      if (error) throw error;

      if (data.user && data.session) {
        await mobileSupabase
          .from('profiles')
          .update({
            full_name: authFullName.trim(),
            city: authCity.trim(),
            country: authCountry.trim(),
          })
          .eq('id', data.user.id);
      }

      setStatusMessage(
        data.session
          ? 'Membership account created and signed in.'
          : 'Account created! Check your email to confirm your membership.'
      );
    } catch (err: any) {
      setErrorMessage(err?.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    if (!authEmail.trim()) {
      setErrorMessage('Enter your registered email address.');
      return;
    }
    if (!mobileSupabase) {
      setStatusMessage('Configure EXPO_PUBLIC_SUPABASE_* in .env to send live reset emails.');
      return;
    }

    setLoading(true);
    try {
      const { error } = await mobileSupabase.auth.resetPasswordForEmail(authEmail.trim());
      if (error) throw error;
      setStatusMessage('Password reset instructions sent to your email.');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to send reset email.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    if (!editName.trim()) {
      setErrorMessage('Full name is required.');
      return;
    }

    const updates = {
      full_name: editName.trim(),
      city: editCity.trim() || null,
      country: editCountry.trim() || null,
    };

    setLoading(true);
    try {
      if (mobileSupabase && signedIn) {
        const { error } = await mobileSupabase.from('profiles').update(updates).eq('id', profile.id);
        if (error) throw error;
      }
      setProfile((prev) => ({ ...prev, ...updates }));
      setStatusMessage('Member profile updated.');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to update profile.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitKyc = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    if (!kycDocNumber.trim() || kycDocNumber.trim().length < 4) {
      setErrorMessage('Enter at least 4 characters for your document reference number.');
      return;
    }

    const nextStatus: MemberKycStatus = 'Under Review';
    setLoading(true);
    try {
      if (mobileSupabase && signedIn) {
        const { error } = await mobileSupabase
          .from('profiles')
          .update({ kyc_status: nextStatus })
          .eq('id', profile.id);
        if (error) throw error;
      }
      setKycMaskPreview(`${kycDocType} (${kycCountry}) · ${maskIdentityNumber(kycDocNumber)}`);
      setProfile((prev) => ({ ...prev, kyc_status: nextStatus }));
      setKycDocNumber('');
      setStatusMessage('KYC submitted. Status is now Under Review.');
    } catch (err: any) {
      setErrorMessage(err?.message || 'KYC submission failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleShareReferral = async () => {
    const code = profile.referral_code || 'LA-PENDING';
    try {
      await Share.share({
        message: `Join Legendary Alliance with my referral code: ${code}`,
      });
    } catch {
      Alert.alert('Referral Code', code);
    }
  };

  const handleSignOut = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    if (mobileSupabase && signedIn) {
      await mobileSupabase.auth.signOut();
    }
    setSignedIn(false);
    setPreviewMode(false);
    onSessionChange?.(false);
    setStatusMessage('Signed out safely.');
  };

  const tierMeta = CLUB_TIER_CONFIG[profile.loyalty_tier];
  const progress = getTierProgress(profile.loyalty_points, profile.loyalty_tier);

  if (!signedIn && !previewMode) {
    return (
      <View style={styles.card}>
        <Text style={styles.badge}>MEMBER ACCESS</Text>
        <Text style={styles.title}>
          {authMode === 'signin'
            ? 'Sign In to Alliance'
            : authMode === 'signup'
              ? 'Apply for Membership'
              : 'Reset Password'}
        </Text>

        <View style={styles.modeRow}>
          {(['signin', 'signup', 'reset'] as AuthMode[]).map((mode) => (
            <TouchableOpacity
              key={mode}
              onPress={() => {
                setAuthMode(mode);
                setErrorMessage(null);
                setStatusMessage(null);
              }}
              style={[styles.modeBtn, authMode === mode && styles.modeBtnActive]}
            >
              <Text style={[styles.modeText, authMode === mode && styles.modeTextActive]}>
                {mode === 'signin' ? 'Sign In' : mode === 'signup' ? 'Sign Up' : 'Reset'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}
        {statusMessage ? <Text style={styles.successText}>{statusMessage}</Text> : null}

        {authMode === 'signup' && (
          <>
            <TextInput
              value={authFullName}
              onChangeText={setAuthFullName}
              placeholder="Full Legal Name"
              placeholderTextColor="#6b7280"
              style={styles.input}
            />
            <View style={styles.twoCol}>
              <TextInput
                value={authCity}
                onChangeText={setAuthCity}
                placeholder="City"
                placeholderTextColor="#6b7280"
                style={[styles.input, styles.halfInput]}
              />
              <TextInput
                value={authCountry}
                onChangeText={setAuthCountry}
                placeholder="Country"
                placeholderTextColor="#6b7280"
                style={[styles.input, styles.halfInput]}
              />
            </View>
          </>
        )}

        <TextInput
          value={authEmail}
          onChangeText={setAuthEmail}
          placeholder="Email Address"
          placeholderTextColor="#6b7280"
          autoCapitalize="none"
          keyboardType="email-address"
          style={styles.input}
        />

        {authMode !== 'reset' && (
          <TextInput
            value={authPassword}
            onChangeText={setAuthPassword}
            placeholder={authMode === 'signup' ? 'Password (10+ chars)' : 'Password'}
            placeholderTextColor="#6b7280"
            secureTextEntry
            style={styles.input}
          />
        )}

        <TouchableOpacity
          disabled={loading}
          onPress={
            authMode === 'signin'
              ? handleSignIn
              : authMode === 'signup'
                ? handleSignUp
                : handlePasswordReset
          }
          style={styles.primaryBtn}
        >
          <Text style={styles.primaryBtnText}>
            {loading
              ? 'Please wait...'
              : authMode === 'signin'
                ? 'Sign In'
                : authMode === 'signup'
                  ? 'Create Membership'
                  : 'Send Reset Link'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => setPreviewMode(true)} style={styles.ghostBtn}>
          <Text style={styles.ghostBtnText}>Continue in Offline Preview Mode</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View>
      {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}
      {statusMessage ? <Text style={styles.successText}>{statusMessage}</Text> : null}

      {/* Tier & Points Card */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.badge}>CLUB TIER &amp; LOYALTY</Text>
          <Text style={styles.pointsText}>{profile.loyalty_points.toLocaleString()} PTS</Text>
        </View>
        <Text style={styles.tierTitle}>{profile.loyalty_tier}</Text>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progress.percent}%` }]} />
        </View>
        <Text style={styles.meta}>
          {progress.nextTier
            ? `${progress.pointsToNext.toLocaleString()} pts to ${progress.nextTier}`
            : 'Highest Alliance tier achieved'}
        </Text>
        <Text style={styles.body}>{tierMeta.perksSummary}</Text>
      </View>

      {/* KYC & Referral Card */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.badge}>KYC STATUS</Text>
          <Text
            style={[
              styles.kycPill,
              profile.kyc_status === 'Verified'
                ? styles.kycVerified
                : profile.kyc_status === 'Under Review'
                  ? styles.kycReview
                  : styles.kycPending,
            ]}
          >
            {profile.kyc_status}
          </Text>
        </View>
        {kycMaskPreview ? <Text style={styles.meta}>{kycMaskPreview}</Text> : null}

        <View style={styles.referralBox}>
          <View>
            <Text style={styles.meta}>REFERRAL CODE</Text>
            <Text style={styles.referralCode}>{profile.referral_code || 'LA-PENDING'}</Text>
          </View>
          <TouchableOpacity onPress={handleShareReferral} style={styles.shareBtn}>
            <Text style={styles.shareBtnText}>Copy / Share</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Editable Profile Form */}
      <View style={styles.card}>
        <Text style={styles.badge}>EDIT MEMBER PROFILE</Text>
        <TextInput
          value={editName}
          onChangeText={setEditName}
          placeholder="Full Name"
          placeholderTextColor="#6b7280"
          style={styles.input}
        />
        <View style={styles.twoCol}>
          <TextInput
            value={editCity}
            onChangeText={setEditCity}
            placeholder="City"
            placeholderTextColor="#6b7280"
            style={[styles.input, styles.halfInput]}
          />
          <TextInput
            value={editCountry}
            onChangeText={setEditCountry}
            placeholder="Country"
            placeholderTextColor="#6b7280"
            style={[styles.input, styles.halfInput]}
          />
        </View>
        <TouchableOpacity disabled={loading} onPress={handleSaveProfile} style={styles.primaryBtn}>
          <Text style={styles.primaryBtnText}>Save Profile</Text>
        </TouchableOpacity>
      </View>

      {/* KYC Submission Form */}
      <View style={styles.card}>
        <Text style={styles.badge}>KYC VERIFICATION SUBMISSION</Text>
        <View style={styles.twoCol}>
          <TextInput
            value={kycDocType}
            onChangeText={setKycDocType}
            placeholder="Document Type"
            placeholderTextColor="#6b7280"
            style={[styles.input, styles.halfInput]}
          />
          <TextInput
            value={kycCountry}
            onChangeText={setKycCountry}
            placeholder="Issuing Country"
            placeholderTextColor="#6b7280"
            style={[styles.input, styles.halfInput]}
          />
        </View>
        <TextInput
          value={kycDocNumber}
          onChangeText={setKycDocNumber}
          placeholder="Document Reference Number"
          placeholderTextColor="#6b7280"
          style={styles.input}
        />
        <TouchableOpacity
          disabled={loading || profile.kyc_status === 'Verified'}
          onPress={handleSubmitKyc}
          style={styles.secondaryBtn}
        >
          <Text style={styles.secondaryBtnText}>
            {profile.kyc_status === 'Verified' ? 'Identity Verified' : 'Submit for KYC Review'}
          </Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity onPress={handleSignOut} style={styles.signOutBtn}>
        <Text style={styles.signOutText}>Sign Out</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#111827',
    borderRadius: 14,
    padding: 15,
    borderWidth: 1,
    borderColor: '#1f2937',
    marginBottom: 12,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  badge: { color: '#fbbf24', fontSize: 11, fontWeight: '700', marginBottom: 6, letterSpacing: 0.8 },
  title: { color: '#ffffff', fontSize: 17, fontWeight: '700', marginBottom: 10 },
  tierTitle: { color: '#fbbf24', fontSize: 22, fontWeight: '800', marginBottom: 8 },
  pointsText: { color: '#e5e7eb', fontSize: 12, fontWeight: '700' },
  body: { color: '#d1d5db', fontSize: 12, lineHeight: 18, marginTop: 6 },
  meta: { color: '#9ca3af', fontSize: 11 },
  modeRow: { flexDirection: 'row', gap: 6, marginBottom: 12 },
  modeBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#090d16',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1f2937',
  },
  modeBtnActive: { backgroundColor: '#f59e0b', borderColor: '#f59e0b' },
  modeText: { color: '#d1d5db', fontSize: 12, fontWeight: '600' },
  modeTextActive: { color: '#000000', fontWeight: '700' },
  input: {
    backgroundColor: '#090d16',
    borderWidth: 1,
    borderColor: '#374151',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#ffffff',
    fontSize: 13,
    marginBottom: 10,
  },
  twoCol: { flexDirection: 'row', gap: 8 },
  halfInput: { flex: 1 },
  primaryBtn: {
    backgroundColor: '#f59e0b',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 2,
  },
  primaryBtnText: { color: '#000000', fontSize: 13, fontWeight: '800' },
  secondaryBtn: {
    backgroundColor: '#090d16',
    borderWidth: 1,
    borderColor: '#f59e0b',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  secondaryBtnText: { color: '#fbbf24', fontSize: 13, fontWeight: '700' },
  ghostBtn: { paddingVertical: 10, alignItems: 'center', marginTop: 4 },
  ghostBtnText: { color: '#9ca3af', fontSize: 12, textDecorationLine: 'underline' },
  progressTrack: {
    height: 8,
    backgroundColor: '#090d16',
    borderRadius: 6,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#1f2937',
    marginBottom: 6,
  },
  progressFill: { height: '100%', backgroundColor: '#f59e0b' },
  kycPill: {
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
    overflow: 'hidden',
  },
  kycVerified: { backgroundColor: '#064e3b', color: '#6ee7b7' },
  kycReview: { backgroundColor: '#78350f', color: '#fcd34d' },
  kycPending: { backgroundColor: '#1f2937', color: '#d1d5db' },
  referralBox: {
    marginTop: 10,
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#090d16',
    borderWidth: 1,
    borderColor: '#374151',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  referralCode: { color: '#fbbf24', fontSize: 15, fontWeight: '800', letterSpacing: 1.5, marginTop: 2 },
  shareBtn: { backgroundColor: '#1f2937', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  shareBtnText: { color: '#ffffff', fontSize: 11, fontWeight: '700' },
  signOutBtn: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#7f1d1d',
    backgroundColor: '#1f1215',
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 20,
  },
  signOutText: { color: '#fca5a5', fontSize: 13, fontWeight: '700' },
  errorText: {
    color: '#fca5a5',
    backgroundColor: '#450a0a',
    padding: 10,
    borderRadius: 8,
    fontSize: 12,
    marginBottom: 10,
  },
  successText: {
    color: '#6ee7b7',
    backgroundColor: '#022c22',
    padding: 10,
    borderRadius: 8,
    fontSize: 12,
    marginBottom: 10,
  },
});
