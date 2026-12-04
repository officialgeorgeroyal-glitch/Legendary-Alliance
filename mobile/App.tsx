import React, { useEffect, useState } from 'react';
import {
  SafeAreaView,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  SEED_PROPOSALS,
  VoteChoice,
  applyMemberVote,
  calculateApprovalPercentage,
} from '../src/lib/proposals';
import { NEWS_IMAGE_ALTS, SEED_NEWS_BRIEFS } from '../src/lib/newsBriefs';
import type { NewsCategory } from '../src/lib/newsBriefs';
import {
  CITY_WEATHER_CATALOG,
  SEED_TEAMS,
  toggleTeamFollow,
} from '../src/lib/clubWeatherFeed';
import {
  ChatMessage,
  SEED_CHAT_MESSAGES,
  SEED_CONFERENCES,
} from '../src/lib/communityHub';
import { isMobileSupabaseConfigured, mobileSupabase } from './lib/supabase';
import MemberPortal from './components/MemberPortal';
import ProposalsHub from './components/ProposalsHub';
import AllianceDashboard from './components/AllianceDashboard';

type MobileTab = 'Dashboard' | 'Proposals' | 'News' | 'Clubs' | 'Chat' | 'Live' | 'Profile';

const NEWS_ART: Record<NewsCategory, number> = {
  'Club Acquisitions': require('./assets/football-club-matchball.jpg'),
  'Training Facilities': require('./assets/youth-training-academy.jpg'),
  Hospitality: require('./assets/stadium-hospitality-suite.jpg'),
  'Football Tech': require('./assets/football-technology-analysis.jpg'),
  'Alliance Updates': require('./assets/alliance-hero.png'),
};

export default function App() {
  const [activeTab, setActiveTab] = useState<MobileTab>('Dashboard');
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [teams, setTeams] = useState(SEED_TEAMS);
  const [selectedCity, setSelectedCity] = useState('Lisbon');
  const [messages, setMessages] = useState<ChatMessage[]>(SEED_CHAT_MESSAGES);
  const [draftMsg, setDraftMsg] = useState('');

  useEffect(() => {
    if (!mobileSupabase) return;

    mobileSupabase.auth.getSession().then(({ data }) => {
      setIsSignedIn(Boolean(data.session?.user));
    });

    const { data: listener } = mobileSupabase.auth.onAuthStateChange((_event, session) => {
      setIsSignedIn(Boolean(session?.user));
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  const supabaseStatus = isMobileSupabaseConfigured
    ? isSignedIn
      ? 'Supabase · Signed In'
      : 'Supabase Live'
    : 'Local Offline Mode';

  const handleSendChat = () => {
    const clean = draftMsg.trim();
    if (!clean) return;
    const next: ChatMessage = {
      id: `MSG-${Date.now().toString().slice(-4)}`,
      channel: 'general',
      senderName: 'George Royal',
      senderRole: 'Mobile Member',
      text: clean,
      sentAt: 'Now',
    };
    setMessages((prev) => [...prev, next]);
    setDraftMsg('');
  };

  const activeWeather =
    CITY_WEATHER_CATALOG.find((w) => w.city === selectedCity) || CITY_WEATHER_CATALOG[0];

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Text style={styles.brand}>LEGENDARY ALLIANCE</Text>
          <Text style={styles.syncPill}>{supabaseStatus}</Text>
        </View>
        <Text style={styles.subtitle}>Global Football Assets &amp; Member Governance</Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabRow}>
        {(['Dashboard', 'Proposals', 'News', 'Clubs', 'Chat', 'Live', 'Profile'] as MobileTab[]).map((tab) => (
          <TouchableOpacity
            key={tab}
            onPress={() => setActiveTab(tab)}
            style={[styles.tabBtn, activeTab === tab && styles.tabBtnActive]}
          >
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>{tab}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={styles.content}>
        {activeTab === 'Dashboard' && <AllianceDashboard onOpenProfile={() => setActiveTab('Profile')} />}
        {activeTab === 'Proposals' && <ProposalsHub isSignedIn={isSignedIn} />}

        {activeTab === 'News' &&
          SEED_NEWS_BRIEFS.map((brief) => (
            <View key={brief.id} style={styles.card}>
              <Image source={NEWS_ART[brief.category]} style={styles.newsImage} resizeMode="cover" accessibilityLabel={NEWS_IMAGE_ALTS[brief.category]} />
              <Text style={styles.badge}>{brief.category}</Text>
              <Text style={styles.cardTitle}>{brief.title}</Text>
              <Text style={styles.cardBody}>{brief.summary}</Text>
              <Text style={styles.meta}>{brief.publishedAt}</Text>
            </View>
          ))}

        {activeTab === 'Clubs' && (
          <>
            <View style={styles.card}>
              <Text style={styles.badge}>MATCHDAY WEATHER</Text>
              <Text style={styles.cardTitle}>
                {activeWeather.city}, {activeWeather.country} — {activeWeather.tempCelsius}C
              </Text>
              <Text style={styles.cardBody}>
                {activeWeather.condition} · {activeWeather.pitchStatus}
              </Text>
              <View style={styles.cityRow}>
                {CITY_WEATHER_CATALOG.map((c) => (
                  <TouchableOpacity
                    key={c.city}
                    onPress={() => setSelectedCity(c.city)}
                    style={[styles.cityChip, selectedCity === c.city && styles.tabBtnActive]}
                  >
                    <Text style={styles.cityChipText}>{c.city}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {teams.map((team) => (
              <TouchableOpacity
                key={team.id}
                onPress={() => setTeams((prev) => toggleTeamFollow(prev, team.id))}
                style={styles.card}
              >
                <Text style={styles.badge}>
                  {team.type} · {team.followed ? 'FOLLOWING' : 'TAP TO FOLLOW'}
                </Text>
                <Text style={styles.cardTitle}>{team.name}</Text>
                <Text style={styles.meta}>
                  {team.leagueOrConfederation} · {team.city}, {team.country}
                </Text>
              </TouchableOpacity>
            ))}
          </>
        )}

        {activeTab === 'Chat' && (
          <View style={styles.card}>
            <Text style={styles.badge}>ALLIANCE GENERAL LOUNGE</Text>
            {messages.map((msg) => (
              <View key={msg.id} style={styles.chatBubble}>
                <Text style={styles.chatAuthor}>
                  {msg.senderName} · {msg.sentAt}
                </Text>
                <Text style={styles.cardBody}>{msg.text}</Text>
              </View>
            ))}
            <View style={styles.chatInputRow}>
              <TextInput
                value={draftMsg}
                onChangeText={setDraftMsg}
                placeholder="Write a message..."
                placeholderTextColor="#6b7280"
                style={styles.chatInput}
              />
              <TouchableOpacity onPress={handleSendChat} style={styles.sendBtn}>
                <Text style={styles.sendBtnText}>Send</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {activeTab === 'Live' &&
          SEED_CONFERENCES.map((room) => (
            <View key={room.id} style={styles.card}>
              <Text style={styles.badge}>{room.status}</Text>
              <Text style={styles.cardTitle}>{room.title}</Text>
              <Text style={styles.cardBody}>
                Host: {room.hostName} · {room.topic}
              </Text>
              <Text style={styles.meta}>
                {room.scheduledTime} · {room.attendeesCount} members
              </Text>
            </View>
          ))}

        {activeTab === 'Profile' && <MemberPortal onSessionChange={setIsSignedIn} />}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#090d16' },
  header: { padding: 16, borderBottomWidth: 1, borderBottomColor: '#1f2937' },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { color: '#fbbf24', fontSize: 17, fontWeight: '800', letterSpacing: 1 },
  syncPill: { color: '#34d399', fontSize: 11, fontWeight: '700' },
  subtitle: { color: '#9ca3af', fontSize: 12, marginTop: 4 },
  tabRow: { flexDirection: 'row', paddingHorizontal: 10, paddingVertical: 8, gap: 6 },
  tabBtn: {
    flexShrink: 0,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#111827',
    alignItems: 'center',
  },
  tabBtnActive: { backgroundColor: '#f59e0b' },
  tabText: { color: '#d1d5db', fontSize: 11, fontWeight: '600' },
  tabTextActive: { color: '#000000', fontWeight: '700' },
  content: { padding: 14 },
  card: {
    backgroundColor: '#111827',
    borderRadius: 14,
    padding: 15,
    borderWidth: 1,
    borderColor: '#1f2937',
    marginBottom: 12,
  },
  newsImage: { width: '100%', height: 156, borderRadius: 10, marginBottom: 12, borderWidth: 1, borderColor: '#253345' },
  badge: { color: '#fbbf24', fontSize: 11, fontWeight: '700', marginBottom: 4 },
  cardTitle: { color: '#ffffff', fontSize: 15, fontWeight: '700', marginBottom: 6 },
  cardBody: { color: '#d1d5db', fontSize: 13, lineHeight: 19, marginBottom: 6 },
  meta: { color: '#9ca3af', fontSize: 11 },
  voteRow: { flexDirection: 'row', gap: 10, marginTop: 10 },
  voteBtn: {
    flex: 1,
    backgroundColor: '#1f2937',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  voteForActive: { backgroundColor: '#10b981' },
  voteAgainstActive: { backgroundColor: '#ef4444' },
  voteBtnText: { color: '#ffffff', fontSize: 12, fontWeight: '700' },
  cityRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  cityChip: { backgroundColor: '#1f2937', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  cityChipText: { color: '#ffffff', fontSize: 11, fontWeight: '600' },
  chatBubble: {
    backgroundColor: '#090d16',
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#1f2937',
  },
  chatAuthor: { color: '#fbbf24', fontSize: 11, fontWeight: '700', marginBottom: 3 },
  chatInputRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  chatInput: {
    flex: 1,
    backgroundColor: '#090d16',
    borderWidth: 1,
    borderColor: '#374151',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: '#ffffff',
    fontSize: 12,
  },
  sendBtn: {
    backgroundColor: '#f59e0b',
    borderRadius: 8,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  sendBtnText: { color: '#000000', fontWeight: '700', fontSize: 12 },
});
