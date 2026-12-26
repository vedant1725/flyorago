import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FlyoraColors, BorderRadius, Shadows } from '../../constants/theme';
import { apiFetch } from '../../services/api';

export const LuggageSharingScreen: React.FC = () => {
  const [tab, setTab] = useState<'search' | 'bookings' | 'create'>('search');
  const [listings, setListings] = useState<any[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Create listing fields
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [availableKg, setAvailableKg] = useState('');
  const [pricePerKg, setPricePerKg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [dashRes, bookingsRes] = await Promise.all([
        apiFetch('/api/luggage/dashboard/'),
        apiFetch('/api/luggage/bookings/'),
      ]);
      const rawListings = dashRes?.data?.listings || dashRes?.data || [];
      setListings(Array.isArray(rawListings) ? rawListings : []);
      const rawBookings = bookingsRes?.data || [];
      setBookings(Array.isArray(rawBookings) ? rawBookings : []);
    } catch (err) {
      console.warn('Failed to load luggage sharing data:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSearch = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/luggage/listings/search/', {
        method: 'POST',
        body: JSON.stringify({ query: searchQuery.trim() }),
      });
      const data = res?.data || [];
      setListings(Array.isArray(data) ? data : []);
    } catch {
      Alert.alert('Search Failed', 'Unable to search luggage listings.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateListing = async () => {
    if (!origin.trim() || !destination.trim() || !availableKg.trim() || !pricePerKg.trim()) {
      Alert.alert('Missing Fields', 'Please fill in all listing details.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/luggage/listings/', {
        method: 'POST',
        body: JSON.stringify({
          origin: origin.trim(),
          destination: destination.trim(),
          available_weight_kg: Number(availableKg),
          price_per_kg: Number(pricePerKg),
        }),
      });
      if (res.success || (res as any).status === 'success') {
        Alert.alert('Published', 'Your luggage listing is now live!');
        setOrigin('');
        setDestination('');
        setAvailableKg('');
        setPricePerKg('');
        setTab('search');
        loadData();
      } else {
        Alert.alert('Error', res.message || 'Could not create listing.');
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to publish listing.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBookListing = async (listingId: string | number) => {
    try {
      const res = await apiFetch('/api/luggage/bookings/', {
        method: 'POST',
        body: JSON.stringify({ listing_id: listingId, weight_kg: 1 }),
      });
      if (res.success || (res as any).status === 'success') {
        Alert.alert('Booked', 'Luggage booking request sent!');
        loadData();
      } else {
        Alert.alert('Error', res.message || 'Booking failed.');
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not book luggage.');
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.tabRow}>
        {(['search', 'bookings', 'create'] as const).map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.tabBtn, tab === t && styles.tabBtnActive]}
            onPress={() => setTab(t)}
          >
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
              {t === 'search' ? 'Explore' : t === 'bookings' ? `Bookings (${bookings.length})` : '+ List Space'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === 'search' && (
        <View style={styles.searchBar}>
          <TextInput
            style={styles.searchInput}
            placeholder="Search city or airport..."
            placeholderTextColor={FlyoraColors.gray400}
            value={searchQuery}
            onChangeText={setSearchQuery}
            onSubmitEditing={handleSearch}
          />
          <TouchableOpacity style={styles.searchBtn} onPress={handleSearch}>
            <Ionicons name="search" size={18} color={FlyoraColors.white} />
          </TouchableOpacity>
        </View>
      )}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={FlyoraColors.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadData();
              }}
              tintColor={FlyoraColors.primary}
            />
          }
        >
          {tab === 'search' &&
            (listings.length === 0 ? (
              <Text style={styles.emptyText}>No luggage listings found.</Text>
            ) : (
              listings.map((item: any) => (
                <View key={String(item.id)} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.routeText}>
                      {item.origin || item.from_city || 'Origin'} → {item.destination || item.to_city || 'Destination'}
                    </Text>
                    <Text style={styles.priceText}>₹{item.price_per_kg || 0}/kg</Text>
                  </View>
                  <Text style={styles.metaText}>
                    Available: {item.available_weight_kg || item.weight_kg || 0} kg
                  </Text>
                  <TouchableOpacity
                    style={styles.bookBtn}
                    onPress={() => handleBookListing(item.id)}
                  >
                    <Text style={styles.bookBtnText}>Request Luggage Space</Text>
                  </TouchableOpacity>
                </View>
              ))
            ))}

          {tab === 'bookings' &&
            (bookings.length === 0 ? (
              <Text style={styles.emptyText}>No luggage bookings yet.</Text>
            ) : (
              bookings.map((b: any) => (
                <View key={String(b.id)} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.routeText}>Booking #{b.id}</Text>
                    <View style={styles.statusPill}>
                      <Text style={styles.statusText}>{b.status || 'Pending'}</Text>
                    </View>
                  </View>
                  <Text style={styles.metaText}>
                    Weight: {b.weight_kg || 1} kg • Total: ₹{b.total_price || b.amount || 0}
                  </Text>
                </View>
              ))
            ))}

          {tab === 'create' && (
            <View style={styles.card}>
              <Text style={styles.formTitle}>Share Extra Luggage Space</Text>
              <TextInput
                style={styles.input}
                placeholder="Origin City / Airport *"
                placeholderTextColor={FlyoraColors.gray400}
                value={origin}
                onChangeText={setOrigin}
              />
              <TextInput
                style={styles.input}
                placeholder="Destination City / Airport *"
                placeholderTextColor={FlyoraColors.gray400}
                value={destination}
                onChangeText={setDestination}
              />
              <TextInput
                style={styles.input}
                placeholder="Available Weight (kg) *"
                placeholderTextColor={FlyoraColors.gray400}
                keyboardType="numeric"
                value={availableKg}
                onChangeText={setAvailableKg}
              />
              <TextInput
                style={styles.input}
                placeholder="Price per kg (₹) *"
                placeholderTextColor={FlyoraColors.gray400}
                keyboardType="numeric"
                value={pricePerKg}
                onChangeText={setPricePerKg}
              />
              <TouchableOpacity
                style={[styles.bookBtn, submitting && { opacity: 0.6 }]}
                disabled={submitting}
                onPress={handleCreateListing}
              >
                {submitting ? (
                  <ActivityIndicator color={FlyoraColors.white} />
                ) : (
                  <Text style={styles.bookBtnText}>Publish Listing</Text>
                )}
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: FlyoraColors.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  tabRow: {
    flexDirection: 'row',
    padding: 12,
    gap: 8,
    backgroundColor: FlyoraColors.white,
    borderBottomWidth: 1,
    borderBottomColor: FlyoraColors.border,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    backgroundColor: FlyoraColors.gray100,
  },
  tabBtnActive: { backgroundColor: FlyoraColors.primary },
  tabText: { fontSize: 12, fontWeight: '700', color: FlyoraColors.textMuted },
  tabTextActive: { color: FlyoraColors.white },
  searchBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    backgroundColor: FlyoraColors.white,
    borderWidth: 1,
    borderColor: FlyoraColors.border,
    borderRadius: BorderRadius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: FlyoraColors.textNavy,
  },
  searchBtn: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.md,
    backgroundColor: FlyoraColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: { padding: 16, gap: 12 },
  card: {
    backgroundColor: FlyoraColors.white,
    borderRadius: BorderRadius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: FlyoraColors.border,
    ...Shadows.sm,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  routeText: { fontSize: 15, fontWeight: '800', color: FlyoraColors.textNavy, flex: 1 },
  priceText: { fontSize: 15, fontWeight: '800', color: FlyoraColors.primary },
  metaText: { fontSize: 13, color: FlyoraColors.textMuted, marginTop: 6 },
  bookBtn: {
    backgroundColor: FlyoraColors.primary,
    borderRadius: BorderRadius.md,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 12,
  },
  bookBtnText: { color: FlyoraColors.white, fontSize: 13, fontWeight: '800' },
  statusPill: {
    backgroundColor: FlyoraColors.mintSoft,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 99,
  },
  statusText: { fontSize: 11, fontWeight: '700', color: FlyoraColors.primaryDark },
  emptyText: { textAlign: 'center', color: FlyoraColors.textMuted, marginTop: 40, fontSize: 14 },
  formTitle: { fontSize: 16, fontWeight: '800', color: FlyoraColors.textNavy, marginBottom: 12 },
  input: {
    backgroundColor: FlyoraColors.gray50,
    borderWidth: 1,
    borderColor: FlyoraColors.border,
    borderRadius: BorderRadius.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: FlyoraColors.textNavy,
    marginBottom: 10,
  },
});
