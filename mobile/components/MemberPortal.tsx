import React, { useEffect, useState } from 'react';
import {
  Alert,
  Image,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  CLUB_TIERS,
  CLUB_TIER_CONFIG,
  ClubLoyaltyTier,
  MemberKycStatus,
  MemberPortfolioSummary,
  MemberProfile,
  createDemoMemberProfile,
  extractDocumentLast4,
  fetchMemberPortfolio,
  fetchOrCreateMemberProfile,
  getTierProgress,
  isValidEmail,
  maskIdentityNumber,
  validateKycInput,
  validateOnboardingInput,
  validatePasswordStrength,
  validateSignupInput,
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
  const [authConfirmPassword, setAuthConfirmPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // Profile, Onboarding, Portfolio & KYC state
  const [profile, setProfile] = useState<MemberProfile>(createDemoMemberProfile());
  const [portfolio, setPortfolio] = useState<MemberPortfolioSummary>({
    totalCapitalCommittedEur: 5000,
    activePledgesCount: 1,
    completedContributionsEur: 0,
    votesCastCount: 1,
    votingPower: 3,
    votingPowerBreakdown: { tierWeight: 2, capitalBonus: 0, kycMultiplier: 1 },
  });
  const [editName, setEditName] = useState(profile.full_name);
  const [editPhone, setEditPhone] = useState(profile.phone_number ?? '');
  const [editCity, setEditCity] = useState(profile.city ?? '');
  const [editCountry, setEditCountry] = useState(profile.country ?? '');
  const [editTier, setEditTier] = useState<ClubLoyaltyTier>(profile.membership_tier);
  const [kycDocType, setKycDocType] = useState('Passport');
  const [kycCountry, setKycCountry] = useState(profile.country ?? 'Portugal');
  const [kycDocNumber, setKycDocNumber] = useState('');
  const [kycMaskPreview, setKycMaskPreview] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const hydrateFromUser = async (user: {
    id: string;
    email?: string;
    user_metadata?: Record<string, any>;
  }) => {
    if (!mobileSupabase) return;
    const loaded = await fetchOrCreateMemberProfile(mobileSupabase, user);
    const port = await fetchMemberPortfolio(mobileSupabase, loaded, true);
    setProfile(loaded);
    setPortfolio(port);
    setEditName(loaded.full_name);
    setEditPhone(loaded.phone_number ?? '');
    setEditCity(loaded.city ?? '');
    setEditCountry(loaded.country ?? '');
    setEditTier(loaded.membership_tier);
    setKycDocType(loaded.kyc_document_type || 'Passport');
    setKycCountry(loaded.kyc_document_country || loaded.country || 'Portugal');
    if (loaded.kyc_document_last4) {
      setKycMaskPreview(
        `${loaded.kyc_document_type || 'ID'} (${loaded.kyc_document_country || loaded.country || 'Global'}) · ${maskIdentityNumber(loaded.kyc_document_last4)}`
      );
    }
  };

  useEffect(() => {
    if (!mobileSupabase) {
      fetchMemberPortfolio(null, profile, false).then(setPortfolio);
      return;
    }

    mobileSupabase.auth.getSession().then(({ data }) => {
      const user = data.session?.user;
      if (user) {
        setSignedIn(true);
        setPreviewMode(false);
        onSessionChange?.(true);
        hydrateFromUser(user);
      }
    });

    const { data: listener } = mobileSupabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      setSignedIn(Boolean(user));
      onSessionChange?.(Boolean(user));
      if (user) {
        setPreviewMode(false);
        hydrateFromUser(user);
      }
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  const handleSignIn = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    if (!isValidEmail(authEmail) || !authPassword) {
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
    const validationErr = validateSignupInput({
      fullName: authFullName,
      email: authEmail,
      city: authCity,
      country: authCountry,
      password: authPassword,
      confirmPassword: authConfirmPassword,
    });
    if (validationErr) {
      setErrorMessage(validationErr);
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
        membership_tier: 'Bronze',
        onboarding_completed: false,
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
        await mobileSupabase.from('profiles').upsert(
          {
            id: data.user.id,
            full_name: authFullName.trim(),
            email: authEmail.trim(),
            city: authCity.trim(),
            country: authCountry.trim(),
            onboarding_completed: false,
          },
          { onConflict: 'id' }
        );
      }

      setStatusMessage(
        data.session
          ? 'Membership account created and signed in. Complete onboarding & KYC below.'
          : 'Account created! Check your email to confirm your membership before signing in.'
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
    if (!isValidEmail(authEmail)) {
      setErrorMessage('Enter a valid registered email address.');
      return;
    }
    if (!mobileSupabase) {
      setStatusMessage('Configure EXPO_PUBLIC_SUPABASE_* in .env to send live reset emails.');
      return;
    }

    setLoading(true);
    try {
      const { error } = await mobileSupabase.auth.resetPasswordForEmail(authEmail.trim(), {
        redirectTo: 'legendaryalliance://reset-password',
      });
      if (error) throw error;
      setStatusMessage('Password reset instructions sent to your email.');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to send reset email.');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdatePassword = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    const pwdErr = validatePasswordStrength(newPassword);
    if (pwdErr) {
      setErrorMessage(pwdErr);
      return;
    }
    if (!mobileSupabase || !signedIn) {
      setStatusMessage('Password updated in Offline Preview Mode.');
      setNewPassword('');
      return;
    }

    setLoading(true);
    try {
      const { error } = await mobileSupabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword('');
      setStatusMessage('Password updated successfully.');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to update password.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveOnboardingProfile = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    const errors = validateOnboardingInput({
      fullName: editName,
      country: editCountry,
      phoneNumber: editPhone,
      membershipTier: editTier,
    });
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      setErrorMessage('Please fix the highlighted profile & contact fields.');
      return;
    }

    const updates = {
      full_name: editName.trim(),
      phone_number: editPhone.trim(),
      city: editCity.trim() || null,
      country: editCountry.trim(),
      membership_tier: editTier,
      loyalty_tier: editTier,
      onboarding_completed: true,
    };

    setLoading(true);
    try {
      if (mobileSupabase && signedIn) {
        const { error } = await mobileSupabase.from('profiles').update(updates).eq('id', profile.id);
        if (error) throw error;
      }
      const nextProfile: MemberProfile = { ...profile, ...updates };
      setProfile(nextProfile);
      const nextPort = await fetchMemberPortfolio(mobileSupabase, nextProfile, signedIn);
      setPortfolio(nextPort);
      setStatusMessage('Onboarding details, contact info, and tier saved.');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to update profile.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitKyc = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    const errors = validateKycInput({
      legalName: editName,
      documentType: kycDocType,
      documentCountry: kycCountry,
      documentNumber: kycDocNumber,
      phoneNumber: editPhone,
    });
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      setErrorMessage('Complete legal name, phone number, issuing country, and 4+ char document reference.');
      return;
    }

    const nextStatus: MemberKycStatus = 'Under Review';
    const last4 = extractDocumentLast4(kycDocNumber);
    const kycUpdates = {
      full_name: editName.trim(),
      phone_number: editPhone.trim(),
      country: kycCountry.trim(),
      kyc_status: nextStatus,
      kyc_document_type: kycDocType.trim(),
      kyc_document_country: kycCountry.trim(),
      kyc_document_last4: last4,
      kyc_submitted_at: new Date().toISOString(),
    };

    setLoading(true);
    try {
      if (mobileSupabase && signedIn) {
        const { error } = await mobileSupabase
          .from('profiles')
          .update(kycUpdates)
          .eq('id', profile.id);
        if (error) throw error;
      }
      setKycMaskPreview(`${kycDocType} (${kycCountry}) · ${maskIdentityNumber(kycDocNumber)}`);
      setProfile((prev) => ({ ...prev, ...kycUpdates }));
      setKycDocNumber('');
      setStatusMessage('KYC submitted. Verification status is now Under Review.');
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

        {authMode === 'signup' && (
          <TextInput
            value={authConfirmPassword}
            onChangeText={setAuthConfirmPassword}
            placeholder="Confirm Password"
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

      {/* Unified Member Portfolio Summary */}
      <View style={styles.card}>
        <View style={styles.memberIdentity}>
          <Image source={require('../assets/alliance-crest.png')} style={styles.memberCrest} accessibilityLabel="Legendary Alliance member avatar" />
          <View style={styles.memberIdentityText}><Text style={styles.memberName}>{profile.full_name}</Text><Text style={styles.meta}>{profile.membership_tier} member</Text></View>
        </View>
        <View style={styles.rowBetween}>
          <Text style={styles.badge}>MEMBER PORTFOLIO &amp; GOVERNANCE</Text>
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

        <View style={styles.portfolioGrid}>
          <View style={styles.portfolioCell}>
            <Text style={styles.meta}>ACTIVE TIER</Text>
            <Text style={styles.portfolioValGold}>{profile.loyalty_tier}</Text>
            <Text style={styles.meta}>{profile.loyalty_points.toLocaleString()} pts</Text>
          </View>
          <View style={styles.portfolioCell}>
            <Text style={styles.meta}>CAPITAL COMMITTED</Text>
            <Text style={styles.portfolioValGreen}>
              €{portfolio.totalCapitalCommittedEur.toLocaleString()}
            </Text>
            <Text style={styles.meta}>{portfolio.activePledgesCount} active pledge(s)</Text>
          </View>
          <View style={styles.portfolioCell}>
            <Text style={styles.meta}>VOTING POWER</Text>
            <Text style={styles.portfolioValSky}>{portfolio.votingPower}x</Text>
            <Text style={styles.meta}>{portfolio.votesCastCount} votes cast</Text>
          </View>
        </View>

        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progress.percent}%` }]} />
        </View>
        <Text style={styles.meta}>
          {progress.nextTier
            ? `${progress.pointsToNext.toLocaleString()} pts to ${progress.nextTier}`
            : 'Highest Alliance tier achieved'}{' '}
          · {tierMeta.baseVotingWeight}x base weight
        </Text>
        {kycMaskPreview ? <Text style={[styles.meta, { marginTop: 4 }]}>{kycMaskPreview}</Text> : null}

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

      {/* Onboarding & Profile Details */}
      <View style={styles.card}>
        <Text style={styles.badge}>ONBOARDING, CONTACT &amp; TIER SELECTION</Text>
        <TextInput
          value={editName}
          onChangeText={setEditName}
          placeholder="Legal Full Name"
          placeholderTextColor="#6b7280"
          style={[styles.input, fieldErrors.fullName ? styles.inputError : null]}
        />
        {fieldErrors.fullName ? <Text style={styles.fieldErrorText}>{fieldErrors.fullName}</Text> : null}

        <TextInput
          value={editPhone}
          onChangeText={setEditPhone}
          placeholder="Contact Phone (+351 912 345 678)"
          placeholderTextColor="#6b7280"
          keyboardType="phone-pad"
          style={[styles.input, fieldErrors.phoneNumber ? styles.inputError : null]}
        />
        {fieldErrors.phoneNumber ? (
          <Text style={styles.fieldErrorText}>{fieldErrors.phoneNumber}</Text>
        ) : null}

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
            style={[styles.input, styles.halfInput, fieldErrors.country ? styles.inputError : null]}
          />
        </View>
        {fieldErrors.country ? <Text style={styles.fieldErrorText}>{fieldErrors.country}</Text> : null}

        <Text style={[styles.meta, { marginBottom: 6 }]}>SELECT MEMBERSHIP TIER</Text>
        <View style={styles.tierRow}>
          {CLUB_TIERS.map((tier) => (
            <TouchableOpacity
              key={tier}
              onPress={() => setEditTier(tier)}
              style={[styles.tierChip, editTier === tier && styles.tierChipActive]}
            >
              <Text style={[styles.tierChipText, editTier === tier && styles.tierChipTextActive]}>
                {tier} ({CLUB_TIER_CONFIG[tier].baseVotingWeight}x)
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity
          disabled={loading}
          onPress={handleSaveOnboardingProfile}
          style={styles.primaryBtn}
        >
          <Text style={styles.primaryBtnText}>Save Onboarding &amp; Profile</Text>
        </TouchableOpacity>
      </View>

      {/* KYC Submission Form */}
      <View style={styles.card}>
        <Text style={styles.badge}>KYC VERIFICATION</Text>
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
            style={[styles.input, styles.halfInput, fieldErrors.documentCountry ? styles.inputError : null]}
          />
        </View>
        <TextInput
          value={kycDocNumber}
          onChangeText={setKycDocNumber}
          placeholder="Document Reference Number (last 4 stored)"
          placeholderTextColor="#6b7280"
          style={[styles.input, fieldErrors.documentNumber ? styles.inputError : null]}
        />
        {fieldErrors.documentNumber ? (
          <Text style={styles.fieldErrorText}>{fieldErrors.documentNumber}</Text>
        ) : null}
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

      {/* Update Password */}
      <View style={styles.card}>
        <Text style={styles.badge}>ACCOUNT SECURITY · CHANGE PASSWORD</Text>
        <TextInput
          value={newPassword}
          onChangeText={setNewPassword}
          placeholder="New Password (10+ characters)"
          placeholderTextColor="#6b7280"
          secureTextEntry
          style={styles.input}
        />
        <TouchableOpacity disabled={loading} onPress={handleUpdatePassword} style={styles.secondaryBtn}>
          <Text style={styles.secondaryBtnText}>Update Password</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity onPress={handleSignOut} style={styles.signOutBtn}>
        <Text style={styles.signOutText}>Sign Out</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  memberIdentity: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  memberCrest: { width: 54, height: 54, borderRadius: 27, borderWidth: 1, borderColor: '#fbbf24' },
  memberIdentityText: { flex: 1 },
  memberName: { color: '#ffffff', fontSize: 17, fontWeight: '800', marginBottom: 3 },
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
  meta: { color: '#9ca3af', fontSize: 11 },
  portfolioGrid: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
    marginBottom: 12,
  },
  portfolioCell: {
    flex: 1,
    backgroundColor: '#090d16',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#1f2937',
  },
  portfolioValGold: { color: '#fbbf24', fontSize: 15, fontWeight: '800', marginVertical: 2 },
  portfolioValGreen: { color: '#34d399', fontSize: 15, fontWeight: '800', marginVertical: 2 },
  portfolioValSky: { color: '#38bdf8', fontSize: 15, fontWeight: '800', marginVertical: 2 },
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
  inputError: { borderColor: '#ef4444' },
  fieldErrorText: { color: '#fca5a5', fontSize: 11, marginTop: -6, marginBottom: 8 },
  twoCol: { flexDirection: 'row', gap: 8 },
  halfInput: { flex: 1 },
  tierRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  tierChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#090d16',
    borderWidth: 1,
    borderColor: '#374151',
  },
  tierChipActive: { backgroundColor: '#f59e0b', borderColor: '#f59e0b' },
  tierChipText: { color: '#d1d5db', fontSize: 11, fontWeight: '600' },
  tierChipTextActive: { color: '#000000', fontWeight: '800' },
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
