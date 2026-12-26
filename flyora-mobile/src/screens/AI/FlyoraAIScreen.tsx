import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { FlyoraColors, BorderRadius, Shadows } from '../../constants/theme';
import { apiFetch } from '../../services/api';

interface AIMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
  actions?: { label: string; route?: string; prompt?: string }[];
}

const QUICK_PROMPTS = [
  'How does FlyoraGo Escrow work?',
  'Find travelers from Mumbai to Dubai',
  'How do I complete KYC verification?',
  'What items are restricted?',
];

export const FlyoraAIScreen: React.FC<{ onNavigateSub?: (route: string) => void }> = ({
  onNavigateSub,
}) => {
  const [messages, setMessages] = useState<AIMessage[]>([
    {
      id: 'ai-welcome',
      sender: 'ai',
      text: 'Hi! I am Flyora AI. Ask me about trips, parcel delivery, escrow safety, KYC, or luggage sharing.',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [input, setInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const listRef = useRef<FlatList>(null);

  const sendMessage = async (promptText?: string) => {
    const text = (promptText ?? input).trim();
    if (!text || isGenerating) return;

    const userMsg: AIMessage = {
      id: `usr-${Date.now()}`,
      sender: 'user',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!promptText) setInput('');
    setIsGenerating(true);

    try {
      const historyPayload = nextHistory.slice(-6).map((m) => ({ sender: m.sender, text: m.text }));
      const res = await apiFetch('/api/ai/chat/', {
        method: 'POST',
        body: JSON.stringify({ prompt: text, history: historyPayload }),
      });

      const replyText =
        res?.data?.text ||
        (res as any)?.text ||
        res?.message ||
        'I could not process that request right now.';

      const aiMsg: AIMessage = {
        id: `ai-${Date.now()}`,
        sender: 'ai',
        text: replyText,
        actions: Array.isArray(res?.data?.actions) ? res.data.actions : [],
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-err-${Date.now()}`,
          sender: 'ai',
          text: 'Network error connecting to Flyora AI. Please try again in a moment.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setIsGenerating(false);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <LinearGradient
        colors={[FlyoraColors.navy, FlyoraColors.primaryDark]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.banner}
      >
        <View style={styles.bannerIcon}>
          <Ionicons name="sparkles" size={20} color={FlyoraColors.tealBright} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.bannerTitle}>FlyoraGo AI Assistant</Text>
          <Text style={styles.bannerSub}>Instant answers on trips, escrow & KYC</Text>
        </View>
      </LinearGradient>

      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(m) => m.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <View
            style={[
              styles.msgRow,
              item.sender === 'user' ? styles.userRow : styles.aiRow,
            ]}
          >
            <View
              style={[
                styles.bubble,
                item.sender === 'user' ? styles.userBubble : styles.aiBubble,
              ]}
            >
              <Text
                style={[
                  styles.msgText,
                  item.sender === 'user' ? styles.userText : styles.aiText,
                ]}
              >
                {item.text}
              </Text>
              {item.actions && item.actions.length > 0 && (
                <View style={styles.actionsWrap}>
                  {item.actions.map((act: { label: string; route?: string; prompt?: string }, idx: number) => (
                    <TouchableOpacity
                      key={idx}
                      style={styles.actionChip}
                      onPress={() => {
                        if (act.prompt) sendMessage(act.prompt);
                        else if (act.route && onNavigateSub) onNavigateSub(act.route);
                      }}
                    >
                      <Text style={styles.actionChipText}>{act.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
              <Text
                style={[
                  styles.timeText,
                  item.sender === 'user' ? styles.userTime : styles.aiTime,
                ]}
              >
                {item.timestamp}
              </Text>
            </View>
          </View>
        )}
      />

      {isGenerating && (
        <View style={styles.typingBar}>
          <ActivityIndicator size="small" color={FlyoraColors.primary} />
          <Text style={styles.typingText}>Flyora AI is thinking...</Text>
        </View>
      )}

      <FlatList
        horizontal
        data={QUICK_PROMPTS}
        keyExtractor={(p) => p}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.quickList}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.quickChip} onPress={() => sendMessage(item)}>
            <Text style={styles.quickChipText}>{item}</Text>
          </TouchableOpacity>
        )}
      />

      <View style={styles.inputBar}>
        <TextInput
          style={styles.input}
          placeholder="Ask Flyora AI anything..."
          placeholderTextColor={FlyoraColors.gray400}
          value={input}
          onChangeText={setInput}
          onSubmitEditing={() => sendMessage()}
        />
        <TouchableOpacity
          style={[styles.sendBtn, (!input.trim() || isGenerating) && { opacity: 0.5 }]}
          disabled={!input.trim() || isGenerating}
          onPress={() => sendMessage()}
        >
          <Ionicons name="send" size={18} color={FlyoraColors.white} />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: FlyoraColors.background },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  bannerIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerTitle: { color: FlyoraColors.white, fontSize: 15, fontWeight: '800' },
  bannerSub: { color: 'rgba(255,255,255,0.75)', fontSize: 12, marginTop: 2 },
  listContent: { padding: 16, gap: 12 },
  msgRow: { flexDirection: 'row' },
  userRow: { justifyContent: 'flex-end' },
  aiRow: { justifyContent: 'flex-start' },
  bubble: {
    maxWidth: '82%',
    borderRadius: BorderRadius.lg,
    padding: 12,
    ...Shadows.sm,
  },
  userBubble: {
    backgroundColor: FlyoraColors.primary,
    borderBottomRightRadius: 4,
  },
  aiBubble: {
    backgroundColor: FlyoraColors.white,
    borderWidth: 1,
    borderColor: FlyoraColors.border,
    borderBottomLeftRadius: 4,
  },
  msgText: { fontSize: 14, lineHeight: 20 },
  userText: { color: FlyoraColors.white, fontWeight: '500' },
  aiText: { color: FlyoraColors.textNavy },
  timeText: { fontSize: 10, marginTop: 6 },
  userTime: { color: 'rgba(255,255,255,0.75)', textAlign: 'right' },
  aiTime: { color: FlyoraColors.textMuted },
  actionsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  actionChip: {
    backgroundColor: FlyoraColors.mintSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: FlyoraColors.mintBorder,
  },
  actionChipText: { color: FlyoraColors.primaryDark, fontSize: 11, fontWeight: '700' },
  typingBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  typingText: { fontSize: 12, color: FlyoraColors.textMuted, fontWeight: '600' },
  quickList: { paddingHorizontal: 12, paddingVertical: 8, gap: 8 },
  quickChip: {
    backgroundColor: FlyoraColors.white,
    borderWidth: 1,
    borderColor: FlyoraColors.borderMint,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 99,
  },
  quickChipText: { fontSize: 12, color: FlyoraColors.primaryDark, fontWeight: '600' },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: FlyoraColors.white,
    borderTopWidth: 1,
    borderTopColor: FlyoraColors.border,
    gap: 10,
  },
  input: {
    flex: 1,
    backgroundColor: FlyoraColors.gray50,
    borderWidth: 1,
    borderColor: FlyoraColors.border,
    borderRadius: BorderRadius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: FlyoraColors.textNavy,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.md,
    backgroundColor: FlyoraColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
