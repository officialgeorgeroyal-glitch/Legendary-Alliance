import React, { useCallback, useEffect, useState } from 'react';
import { Image, ImageBackground, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { fetchAllianceDashboard } from '../../src/lib/services/alliance-service';
import { mobileSupabase } from '../lib/supabase';

type Data = Awaited<ReturnType<typeof fetchAllianceDashboard>>;
const euro = (amount: number) => `EUR ${amount.toLocaleString()}`;

export default function AllianceDashboard({ onOpenProfile }: { onOpenProfile: () => void }) {
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true); setError(null);
    if (!mobileSupabase) { setError('Supabase is not configured for Expo.'); setLoading(false); return; }
    try { setData(await fetchAllianceDashboard(mobileSupabase)); }
    catch (err) { setError(err instanceof Error ? err.message : 'Unable to load dashboard.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  if (loading) return <View style={styles.card}><Text style={styles.body}>Loading your Alliance dashboard…</Text></View>;
  if (error) return <View style={styles.card}><Text style={styles.error}>{error}</Text><TouchableOpacity onPress={onOpenProfile}><Text style={styles.link}>Sign in or open profile</Text></TouchableOpacity><TouchableOpacity onPress={() => void load()}><Text style={styles.link}>Retry</Text></TouchableOpacity></View>;
  if (!data) return null;
  return <View>
    <ImageBackground source={require('../assets/alliance-hero.png')} style={styles.hero} imageStyle={styles.heroImage}>
      <View style={styles.heroScrim} />
      <View style={styles.heroContent}><Image source={require('../assets/alliance-crest.png')} style={styles.crest} /><View style={styles.heroText}><Text style={styles.badge}>MEMBER DASHBOARD</Text><Text style={styles.title}>Welcome, {data.profile.full_name}</Text><Text style={styles.body}>{data.profile.membership_tier} member · KYC {data.profile.kyc_status} · {Number(data.profile.loyalty_points)} points</Text></View></View>
    </ImageBackground>
    <View style={styles.metricRow}>{[
      ['Pooled funds', euro(data.totalPooledEur)], ['Your contributions', euro(data.memberContributionEur)], ['Active campaigns', String(data.activeCampaigns.length)],
    ].map(([label, value]) => <View key={label} style={styles.metric}><Text style={styles.meta}>{label}</Text><Text style={styles.value}>{value}</Text></View>)}</View>
    <View style={styles.card}><Text style={styles.badge}>ACTIVE ACQUISITIONS</Text>{data.activeCampaigns.length ? data.activeCampaigns.slice(0, 5).map((campaign) => <View key={campaign.id} style={styles.row}><Text style={styles.titleSmall}>{campaign.title}</Text><Text style={styles.meta}>{campaign.category} · {campaign.location} · Target {euro(Number(campaign.target_budget_eur))}</Text></View>) : <Text style={styles.body}>No active campaigns yet.</Text>}</View>
    <View style={styles.card}><Text style={styles.badge}>RECENT ACTIVITY</Text>{data.recentActivity.length ? data.recentActivity.map((item) => <View key={item.id} style={styles.row}><Text style={styles.body}>{item.text}</Text><Text style={styles.meta}>{new Date(item.created_at).toLocaleDateString()}</Text></View>) : <Text style={styles.body}>Activity will appear when contributions or campaigns are recorded.</Text>}</View>
  </View>;
}

const styles = StyleSheet.create({ card: { backgroundColor:'#111827', borderRadius:14, padding:15, borderWidth:1, borderColor:'#1f2937', marginBottom:12 }, hero:{minHeight:154,borderRadius:14,overflow:'hidden',marginBottom:12,justifyContent:'center',padding:16,borderWidth:1,borderColor:'#7c642e'},heroImage:{borderRadius:14},heroScrim:{...StyleSheet.absoluteFillObject,backgroundColor:'rgba(5,12,22,0.68)'},heroContent:{flexDirection:'row',alignItems:'center',gap:12},heroText:{flex:1},crest:{width:62,height:62,borderRadius:31,borderWidth:1,borderColor:'#fbbf24'}, badge:{color:'#fbbf24',fontSize:11,fontWeight:'700',marginBottom:6}, title:{color:'#fff',fontSize:19,fontWeight:'800',marginBottom:5}, titleSmall:{color:'#fff',fontSize:13,fontWeight:'700'}, body:{color:'#d1d5db',fontSize:12,lineHeight:18}, meta:{color:'#9ca3af',fontSize:10,marginTop:4}, error:{color:'#fca5a5',fontSize:12,marginBottom:8}, link:{color:'#fbbf24',fontSize:12,fontWeight:'700',marginTop:8}, metricRow:{gap:8,marginBottom:0}, metric:{backgroundColor:'#111827',borderRadius:12,padding:13,borderWidth:1,borderColor:'#1f2937',marginBottom:8}, value:{color:'#fff',fontSize:19,fontWeight:'800',marginTop:4}, row:{borderTopWidth:1,borderTopColor:'#1f2937',paddingTop:9,marginTop:9} });
