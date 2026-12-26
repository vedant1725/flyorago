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

interface FaqItem {
  id: string;
  category: string;
  question: string;
  answer: string;
}

interface TicketItem {
  id: string;
  subject: string;
  category: string;
  status: string;
  priority: string;
  createdAt: string;
}

export const SupportScreen: React.FC = () => {
  const [tab, setTab] = useState<'faqs' | 'tickets' | 'contact'>('faqs');
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [tickets, setTickets] = useState<TicketItem[]>([]);
  const [expandedFaq, setExpandedFaq] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Contact form
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadSupportData = useCallback(async () => {
    try {
      const [faqsRes, ticketsRes] = await Promise.all([
        apiFetch('/api/support/faqs'),
        apiFetch('/api/support/tickets'),
      ]);

      const rawFaqs = Array.isArray(faqsRes?.data) ? faqsRes.data : [];
      setFaqs(
        rawFaqs.map((f: any) => ({
          id: String(f.id),
          category: f.category || 'General',
          question: f.question || '',
          answer: f.answer || '',
        }))
      );

      const rawTickets = Array.isArray(ticketsRes?.data) ? ticketsRes.data : [];
      setTickets(
        rawTickets.map((t: any) => ({
          id: String(t.ticket_id || `TKT-${t.id}`),
          subject: t.subject || 'Support Request',
          category: t.category || 'General',
          status: t.status || 'Open',
          priority: t.priority || 'Medium',
          createdAt: t.created_at ? new Date(t.created_at).toLocaleDateString() : '',
        }))
      );
    } catch (err) {
      console.warn('Failed to load support data:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadSupportData();
  }, [loadSupportData]);

  const handleSubmitContact = async () => {
    if (!subject.trim() || !message.trim()) {
      Alert.alert('Required Fields', 'Please enter a subject and message.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/support/contact', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim() || 'Mobile User',
          email: email.trim(),
          subject: subject.trim(),
          message: message.trim(),
        }),
      });
      if (res.success || (res as any).status === 'success') {
        Alert.alert('Message Sent', 'Our support team has received your inquiry.');
        setSubject('');
        setMessage('');
        loadSupportData();
      } else {
        Alert.alert('Error', res.message || 'Could not send support message.');
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to reach support server.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.tabRow}>
        {(['faqs', 'tickets', 'contact'] as const).map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.tabBtn, tab === t && styles.tabBtnActive]}
            onPress={() => setTab(t)}
          >
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
              {t === 'faqs' ? 'FAQs' : t === 'tickets' ? `Tickets (${tickets.length})` : 'Contact Us'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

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
                loadSupportData();
              }}
              tintColor={FlyoraColors.primary}
            />
          }
        >
          {tab === 'faqs' &&
            (faqs.length === 0 ? (
              <Text style={styles.emptyText}>No FAQs available right now.</Text>
            ) : (
              faqs.map((f) => {
                const open = expandedFaq === f.id;
                return (
                  <TouchableOpacity
                    key={f.id}
                    style={styles.card}
                    onPress={() => setExpandedFaq(open ? null : f.id)}
                    activeOpacity={0.85}
                  >
                    <View style={styles.faqHeader}>
                      <Text style={styles.faqCategory}>{f.category}</Text>
                      <Ionicons
                        name={open ? 'chevron-up' : 'chevron-down'}
                        size={18}
                        color={FlyoraColors.primary}
                      />
                    </View>
                    <Text style={styles.faqQuestion}>{f.question}</Text>
                    {open && <Text style={styles.faqAnswer}>{f.answer}</Text>}
                  </TouchableOpacity>
                );
              })
            ))}

          {tab === 'tickets' &&
            (tickets.length === 0 ? (
              <Text style={styles.emptyText}>You have no support tickets yet.</Text>
            ) : (
              tickets.map((t) => (
                <View key={t.id} style={styles.card}>
                  <View style={styles.faqHeader}>
                    <Text style={styles.ticketId}>{t.id}</Text>
                    <View style={styles.statusPill}>
                      <Text style={styles.statusText}>{t.status}</Text>
                    </View>
                  </View>
                  <Text style={styles.faqQuestion}>{t.subject}</Text>
                  <Text style={styles.ticketMeta}>
                    {t.category} • {t.priority} • {t.createdAt}
                  </Text>
                </View>
              ))
            ))}

          {tab === 'contact' && (
            <View style={styles.card}>
              <Text style={styles.formTitle}>Send a Support Inquiry</Text>
              <TextInput
                style={styles.input}
                placeholder="Your Name"
                placeholderTextColor={FlyoraColors.gray400}
                value={name}
                onChangeText={setName}
              />
              <TextInput
                style={styles.input}
                placeholder="Your Email (optional)"
                placeholderTextColor={FlyoraColors.gray400}
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
              />
              <TextInput
                style={styles.input}
                placeholder="Subject *"
                placeholderTextColor={FlyoraColors.gray400}
                value={subject}
                onChangeText={setSubject}
              />
              <TextInput
                style={[styles.input, { height: 100, textAlignVertical: 'top' }]}
                placeholder="Describe your issue... *"
                placeholderTextColor={FlyoraColors.gray400}
                multiline
                value={message}
                onChangeText={setMessage}
              />
              <TouchableOpacity
                style={[styles.submitBtn, submitting && { opacity: 0.6 }]}
                disabled={submitting}
                onPress={handleSubmitContact}
              >
                {submitting ? (
                  <ActivityIndicator color={FlyoraColors.white} />
                ) : (
                  <Text style={styles.submitText}>Submit Inquiry</Text>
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
  scrollContent: { padding: 16, gap: 12 },
  card: {
    backgroundColor: FlyoraColors.white,
    borderRadius: BorderRadius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: FlyoraColors.border,
    ...Shadows.sm,
  },
  faqHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  faqCategory: { fontSize: 11, fontWeight: '800', color: FlyoraColors.primary, textTransform: 'uppercase' },
  faqQuestion: { fontSize: 15, fontWeight: '700', color: FlyoraColors.textNavy },
  faqAnswer: { fontSize: 13, color: FlyoraColors.gray600, marginTop: 8, lineHeight: 19 },
  ticketId: { fontSize: 12, fontWeight: '800', color: FlyoraColors.primary },
  statusPill: {
    backgroundColor: FlyoraColors.mintSoft,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 99,
  },
  statusText: { fontSize: 11, fontWeight: '700', color: FlyoraColors.primaryDark },
  ticketMeta: { fontSize: 12, color: FlyoraColors.textMuted, marginTop: 6 },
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
  submitBtn: {
    backgroundColor: FlyoraColors.primary,
    borderRadius: BorderRadius.md,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 4,
  },
  submitText: { color: FlyoraColors.white, fontSize: 14, fontWeight: '800' },
});
