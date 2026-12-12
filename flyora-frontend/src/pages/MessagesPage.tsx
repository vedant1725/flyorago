import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search, Send, Check, CheckCheck, Lock, Package, Plane, ArrowLeft,
  MessageSquare, ShieldCheck, RefreshCw, X, ExternalLink, Sparkles
} from 'lucide-react';
import { apiFetch, resolveMediaUrl } from '../utils/api';
import { Sidebar } from '../components/Sidebar';
import { HeaderProfileDropdown } from '../components/ui/HeaderProfileDropdown';
import { NotificationDropdown } from '../components/ui/NotificationDropdown';
import { UserAvatar } from '../components/ui/UserAvatar';
import { useToast } from '../context/ToastContext';
import './dashboard.css';

interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: string;
  isSelf: boolean;
  isSeen: boolean;
  pending?: boolean;
}

interface ChatBookingInfo {
  booking_id?: number;
  package_name?: string;
  status?: string;
  reward?: string;
  from_location?: string;
  to_location?: string;
}

interface ChatConversation {
  id: string;
  partnerId: string;
  partnerName: string;
  partnerEmail: string;
  partnerRole: string;
  partnerAvatar: string;
  initials: string;
  lastMessageText: string;
  lastMessageTime: string;
  unreadCount: number;
  canChat: boolean;
  bookingStatus: string;
  packageName: string;
}

const QUICK_REPLIES = [
  "Hi! Ready to coordinate handover.",
  "I'm at the pickup point.",
  "Please share the delivery OTP.",
  "Package safely received, thank you!",
];

const getInitials = (name: string) => {
  const parts = (name || 'U').trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (parts[0]?.[0] || 'U').toUpperCase();
};

const MessagesPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { addToast } = useToast();

  const currentUserId = localStorage.getItem('flyora_user_id') || '';
  const currentUserEmail = (localStorage.getItem('flyora_user_email') || '').toLowerCase();

  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [selectedConvId, setSelectedConvId] = useState<string>('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [canChatInActive, setCanChatInActive] = useState<boolean>(true);
  const [bookingInfo, setBookingInfo] = useState<ChatBookingInfo | null>(null);

  const [loadingConvs, setLoadingConvs] = useState<boolean>(true);
  const [loadingMsgs, setLoadingMsgs] = useState<boolean>(false);
  const [sending, setSending] = useState<boolean>(false);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [convFilter, setConvFilter] = useState<'all' | 'active' | 'unread'>('all');
  const [typedMessage, setTypedMessage] = useState<string>('');
  const [mobileShowChat, setMobileShowChat] = useState<boolean>(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const targetHandledRef = useRef<boolean>(false);

  const mapConversation = useCallback((c: any): ChatConversation => {
    const partner = c?.other_participant || {};
    const partnerName = partner.name || (partner.email ? partner.email.split('@')[0] : 'Partner');
    const lastMsg = c?.last_message;
    return {
      id: String(c.id),
      partnerId: String(partner.id || ''),
      partnerName,
      partnerEmail: partner.email || '',
      partnerRole: partner.role ? String(partner.role).charAt(0).toUpperCase() + String(partner.role).slice(1) : 'Member',
      partnerAvatar: resolveMediaUrl(partner.avatar || ''),
      initials: getInitials(partnerName),
      lastMessageText: lastMsg?.text || 'No messages yet',
      lastMessageTime: lastMsg?.timestamp || '',
      unreadCount: Number(c?.unread_count || 0),
      canChat: c?.can_chat !== false,
      bookingStatus: c?.booking_status || '',
      packageName: c?.package_name || '',
    };
  }, []);

  const fetchMessages = useCallback(async (convId: string, silent = false) => {
    if (!convId) return;
    try {
      if (!silent) setLoadingMsgs(true);
      const res = await apiFetch(`/api/chat/conversations/${convId}/messages`);
      const payload = res?.data || res;
      const rawMsgs = Array.isArray(payload?.messages)
        ? payload.messages
        : (Array.isArray(payload) ? payload : []);

      const mapped: ChatMessage[] = rawMsgs.map((m: any) => {
        const senderId = String(m.sender ?? '');
        const senderEmail = String(m.sender_email || '').toLowerCase();
        const isSelf =
          (currentUserId && senderId === String(currentUserId)) ||
          (currentUserEmail && senderEmail === currentUserEmail);
        return {
          id: String(m.id),
          senderId,
          senderName: m.sender_name || 'User',
          text: m.text || (m.attachment_url ? '📎 Attachment' : ''),
          timestamp: m.timestamp || '',
          isSelf: Boolean(isSelf),
          isSeen: Boolean(m.is_seen),
        };
      });

      setMessages((prev) => {
        const prevPending = prev.filter((p) => p.pending);
        if (
          prevPending.length === 0 &&
          prev.length === mapped.length &&
          (prev.length === 0 || (
            prev[prev.length - 1]?.id === mapped[mapped.length - 1]?.id &&
            prev[prev.length - 1]?.isSeen === mapped[mapped.length - 1]?.isSeen
          ))
        ) {
          return prev;
        }
        return mapped;
      });

      if (payload?.can_chat !== undefined) {
        setCanChatInActive(Boolean(payload.can_chat));
      }
      setBookingInfo(payload?.booking_info || null);

      // Zero out unread count locally for opened conversation
      setConversations((prev) =>
        prev.map((c) => (c.id === convId && c.unreadCount > 0 ? { ...c, unreadCount: 0 } : c))
      );
    } catch (err) {
      console.error('Failed to load messages:', err);
    } finally {
      if (!silent) setLoadingMsgs(false);
    }
  }, [currentUserId, currentUserEmail]);

  const fetchConversations = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoadingConvs(true);
      const res = await apiFetch('/api/chat/conversations');
      const rawList = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
      const mapped = rawList.map(mapConversation);
      setConversations(mapped);

      const targetUserId = searchParams.get('user');
      if (targetUserId && !targetHandledRef.current) {
        targetHandledRef.current = true;
        const match = mapped.find((c: ChatConversation) => c.partnerId === String(targetUserId));
        if (match) {
          setSelectedConvId(match.id);
          setMobileShowChat(true);
        } else {
          // Attempt to create conversation via strict backend check_chat_permission
          try {
            const createRes = await apiFetch('/api/chat/conversations', {
              method: 'POST',
              body: JSON.stringify({ participant_id: Number(targetUserId) || targetUserId }),
            });
            if (createRes?.data?.id) {
              const created = mapConversation(createRes.data);
              setConversations((prev) => [created, ...prev.filter((p) => p.id !== created.id)]);
              setSelectedConvId(created.id);
              setMobileShowChat(true);
            }
          } catch (createErr: any) {
            addToast?.(createErr?.message || 'Chat is available only for accepted active bookings.', 'error');
          }
        }
        setSearchParams({}, { replace: true });
      } else if (!selectedConvId && mapped.length > 0) {
        setSelectedConvId(mapped[0].id);
      }
    } catch (err) {
      console.error('Failed to fetch conversations:', err);
    } finally {
      if (!silent) setLoadingConvs(false);
    }
  }, [mapConversation, searchParams, setSearchParams, selectedConvId, addToast]);

  // Initial load
  useEffect(() => {
    fetchConversations(false);
  }, [fetchConversations]);

  // Fetch messages when active conversation changes + 3s live polling
  useEffect(() => {
    if (!selectedConvId) return;
    fetchMessages(selectedConvId, false);

    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchMessages(selectedConvId, true);
        fetchConversations(true);
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [selectedConvId, fetchMessages, fetchConversations]);

  // Scroll to bottom when messages update
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, selectedConvId]);

  const activeConv = useMemo(
    () => conversations.find((c) => c.id === selectedConvId) || null,
    [conversations, selectedConvId]
  );

  const filteredConversations = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return conversations.filter((c) => {
      if (convFilter === 'active' && !c.canChat) return false;
      if (convFilter === 'unread' && c.unreadCount === 0) return false;
      if (!q) return true;
      return (
        c.partnerName.toLowerCase().includes(q) ||
        c.partnerEmail.toLowerCase().includes(q) ||
        c.packageName.toLowerCase().includes(q) ||
        c.lastMessageText.toLowerCase().includes(q)
      );
    });
  }, [conversations, convFilter, searchQuery]);

  const handleSendMessage = async (overrideText?: string) => {
    const content = (overrideText ?? typedMessage).trim();
    if (!content || !activeConv || sending) return;

    if (!canChatInActive) {
      addToast?.('Delivery confirmed. Messaging is closed for this booking.', 'error');
      return;
    }

    const tempId = `temp-${Date.now()}`;
    const optimistic: ChatMessage = {
      id: tempId,
      senderId: currentUserId,
      senderName: 'You',
      text: content,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      isSelf: true,
      isSeen: false,
      pending: true,
    };

    setMessages((prev) => [...prev, optimistic]);
    if (!overrideText) setTypedMessage('');
    setSending(true);

    try {
      await apiFetch(`/api/chat/conversations/${activeConv.id}/messages`, {
        method: 'POST',
        body: JSON.stringify({ text: content }),
      });
      await fetchMessages(activeConv.id, true);
      fetchConversations(true);
    } catch (err: any) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      addToast?.(err?.message || 'Failed to send message', 'error');
    } finally {
      setSending(false);
    }
  };

  const totalUnread = useMemo(
    () => conversations.reduce((sum, c) => sum + c.unreadCount, 0),
    [conversations]
  );

  return (
    <div className="min-h-screen bg-[#F7FAFC] flex flex-col lg:flex-row font-sans relative overflow-x-hidden">
      <Sidebar activeItem="Messages" />

      <main className="flex-1 min-w-0 w-full lg:ml-[240px] flex flex-col h-[calc(100vh-56px)] lg:h-screen pb-16 lg:pb-0">
        {/* ─── Top Header ─── */}
        <header className="flex h-16 sm:h-20 items-center justify-between px-4 sm:px-8 xl:px-10 shrink-0 gap-3 border-b border-slate-200/70 bg-white/80 backdrop-blur-md z-30">
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="text-xl sm:text-2xl font-black text-flyora-navy tracking-tight truncate">
              Messages
            </h1>
            {totalUnread > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-flyora-teal-dark text-xs font-black">
                {totalUnread} unread
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5 sm:gap-4 shrink-0">
            <button
              type="button"
              onClick={() => {
                fetchConversations(false);
                if (selectedConvId) fetchMessages(selectedConvId, false);
              }}
              title="Refresh messages"
              className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-teal-50 text-slate-500 hover:text-flyora-teal flex items-center justify-center transition-colors"
            >
              <RefreshCw size={15} className={loadingConvs ? 'animate-spin' : ''} />
            </button>
            <NotificationDropdown />
            <HeaderProfileDropdown />
          </div>
        </header>

        {/* ─── Main 2-Pane Messaging Workspace ─── */}
        <div className="flex-1 min-h-0 flex overflow-hidden p-0 sm:p-4 lg:p-6 gap-0 sm:gap-5">

          {/* ─── Left Pane: Conversations List ─── */}
          <section
            className={`${
              mobileShowChat ? 'hidden md:flex' : 'flex'
            } w-full md:w-[320px] xl:w-[360px] shrink-0 flex-col bg-white sm:rounded-[24px] sm:border border-slate-200/80 shadow-[0_6px_26px_-10px_rgba(10,22,40,0.06)] overflow-hidden`}
          >
            {/* Search & Filter Tabs */}
            <div className="p-4 border-b border-slate-100 space-y-3 shrink-0">
              <div className="flex items-center gap-2.5 bg-slate-50 border border-slate-200/80 focus-within:border-flyora-teal focus-within:bg-white rounded-xl px-3.5 py-2 transition-all">
                <Search size={15} className="text-slate-400 shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search partner, parcel..."
                  className="flex-1 bg-transparent text-xs sm:text-sm text-slate-800 font-medium outline-none placeholder:text-slate-400"
                />
                {searchQuery && (
                  <button type="button" onClick={() => setSearchQuery('')} className="text-slate-400 hover:text-slate-600">
                    <X size={14} />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'active', label: 'Active' },
                  { id: 'unread', label: 'Unread' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setConvFilter(tab.id as any)}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      convFilter === tab.id
                        ? 'bg-white text-flyora-navy shadow-2xs'
                        : 'text-slate-500 hover:text-flyora-navy'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Conversation Rows */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100/80">
              {loadingConvs && conversations.length === 0 ? (
                <div className="p-8 text-center text-xs font-semibold text-slate-400">
                  Loading conversations...
                </div>
              ) : filteredConversations.length === 0 ? (
                <div className="p-8 text-center space-y-2.5">
                  <div className="w-12 h-12 rounded-2xl bg-teal-50 text-flyora-teal flex items-center justify-center mx-auto">
                    <MessageSquare size={22} />
                  </div>
                  <p className="text-sm font-bold text-flyora-navy">No active chats</p>
                  <p className="text-xs text-slate-500 max-w-[230px] mx-auto leading-relaxed">
                    Chats unlock automatically once a trip or parcel request is accepted.
                  </p>
                </div>
              ) : (
                filteredConversations.map((conv) => {
                  const isSelected = conv.id === selectedConvId;
                  return (
                    <button
                      key={conv.id}
                      type="button"
                      onClick={() => {
                        setSelectedConvId(conv.id);
                        setMobileShowChat(true);
                      }}
                      className={`w-full text-left px-4 py-3.5 flex items-start gap-3 transition-all ${
                        isSelected
                          ? 'bg-teal-50/75 border-l-4 border-l-flyora-teal'
                          : 'hover:bg-slate-50/90 border-l-4 border-l-transparent'
                      }`}
                    >
                      <div className="relative shrink-0">
                        <UserAvatar
                          src={conv.partnerAvatar}
                          name={conv.partnerName}
                          sizeClass="w-11 h-11"
                          textClass="text-sm"
                          roundedClass="rounded-2xl"
                          variant="solid"
                          className="shadow-xs"
                        />
                        {!conv.canChat && (
                          <span
                            title="Delivery completed — chat closed"
                            className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-slate-700 text-white flex items-center justify-center border-2 border-white"
                          >
                            <Lock size={9} />
                          </span>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-black text-flyora-navy truncate">
                            {conv.partnerName}
                          </span>
                          <span className="text-[10px] font-bold text-slate-400 shrink-0">
                            {conv.lastMessageTime}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-flyora-teal-dark bg-teal-50 px-1.5 py-0.5 rounded-md">
                            {conv.partnerRole}
                          </span>
                          {conv.packageName && (
                            <span className="text-[11px] font-semibold text-slate-500 truncate">
                              · {conv.packageName}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 mt-1.5">
                          <p className="text-xs text-slate-500 truncate font-medium">
                            {conv.lastMessageText}
                          </p>
                          {conv.unreadCount > 0 && (
                            <span className="px-1.5 py-0.5 min-w-[20px] text-center rounded-full bg-flyora-teal text-white text-[10px] font-black shrink-0">
                              {conv.unreadCount}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </section>

          {/* ─── Right Pane: Active Chat Thread ─── */}
          <section
            className={`${
              mobileShowChat ? 'flex' : 'hidden md:flex'
            } flex-1 min-w-0 flex-col bg-white sm:rounded-[24px] sm:border border-slate-200/80 shadow-[0_6px_26px_-10px_rgba(10,22,40,0.06)] overflow-hidden`}
          >
            {!activeConv ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                <div className="w-16 h-16 rounded-3xl bg-teal-50 text-flyora-teal flex items-center justify-center mb-4">
                  <MessageSquare size={28} />
                </div>
                <h2 className="text-lg font-black text-flyora-navy">Select a conversation</h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-sm">
                  Coordinate pickup, flight timing, and OTP handover securely with your verified delivery partner.
                </p>
              </div>
            ) : (
              <>
                {/* Partner & Active Booking Header */}
                <div className="px-4 sm:px-6 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-white shrink-0">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => setMobileShowChat(false)}
                      className="md:hidden w-8 h-8 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0"
                      aria-label="Back to conversations"
                    >
                      <ArrowLeft size={16} />
                    </button>
                    <UserAvatar
                      src={activeConv.partnerAvatar}
                      name={activeConv.partnerName}
                      sizeClass="w-10 h-10"
                      textClass="text-xs"
                      roundedClass="rounded-2xl"
                      variant="solid"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h2 className="text-sm sm:text-base font-black text-flyora-navy truncate">
                          {activeConv.partnerName}
                        </h2>
                        <ShieldCheck size={14} className="text-flyora-teal shrink-0" />
                      </div>
                      <p className="text-[11px] font-semibold text-slate-400 truncate">
                        {activeConv.partnerRole} {activeConv.partnerEmail ? `· ${activeConv.partnerEmail}` : ''}
                      </p>
                    </div>
                  </div>

                  {/* Active Booking Context Pill */}
                  {bookingInfo && (
                    <button
                      type="button"
                      onClick={() => bookingInfo.booking_id && navigate(`/booking/${bookingInfo.booking_id}`)}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-teal-50 border border-slate-200/80 hover:border-teal-200 text-xs transition-colors max-w-full"
                    >
                      <Package size={13} className="text-flyora-teal shrink-0" />
                      <span className="font-bold text-flyora-navy truncate max-w-[140px]">
                        {bookingInfo.package_name || 'Parcel'}
                      </span>
                      {(bookingInfo.from_location || bookingInfo.to_location) && (
                        <span className="hidden sm:inline text-slate-500 font-medium truncate max-w-[180px]">
                          <Plane size={11} className="inline mr-1 text-slate-400" />
                          {bookingInfo.from_location} → {bookingInfo.to_location}
                        </span>
                      )}
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                        canChatInActive
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-200 text-slate-700'
                      }`}>
                        {String(bookingInfo.status || '').replace(/_/g, ' ')}
                      </span>
                      {bookingInfo.booking_id && <ExternalLink size={12} className="text-slate-400 shrink-0" />}
                    </button>
                  )}
                </div>

                {/* Messages Stream */}
                <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-3 bg-[#F8FAFC]">
                  {loadingMsgs && messages.length === 0 ? (
                    <div className="text-center py-12 text-xs font-semibold text-slate-400">
                      Loading messages...
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="text-center py-12 text-xs font-semibold text-slate-400">
                      No messages yet. Say hello to coordinate your handover!
                    </div>
                  ) : (
                    messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex ${msg.isSelf ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[80%] sm:max-w-[68%] rounded-2xl px-4 py-2.5 shadow-2xs transition-all ${
                            msg.isSelf
                              ? 'bg-gradient-to-br from-[#0F766E] to-[#0D9488] text-white rounded-br-sm'
                              : 'bg-white border border-slate-200/80 text-slate-800 rounded-bl-sm'
                          } ${msg.pending ? 'opacity-75' : 'opacity-100'}`}
                        >
                          <p className="text-[13px] sm:text-sm font-medium leading-relaxed whitespace-pre-wrap break-words">
                            {msg.text}
                          </p>
                          <div
                            className={`flex items-center justify-end gap-1 mt-1 text-[10px] font-bold ${
                              msg.isSelf ? 'text-teal-100' : 'text-slate-400'
                            }`}
                          >
                            <span>{msg.timestamp}</span>
                            {msg.isSelf && (
                              msg.isSeen ? (
                                <CheckCheck size={13} className="text-teal-200" />
                              ) : (
                                <Check size={12} className="text-teal-100/80" />
                              )
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Footer: Quick Replies + Input OR Delivery Lock Banner */}
                {!canChatInActive ? (
                  <div className="px-4 sm:px-6 py-4 bg-slate-50 border-t border-slate-200/80 flex items-center justify-center gap-2.5 text-center shrink-0">
                    <Lock size={15} className="text-slate-500 shrink-0" />
                    <p className="text-xs sm:text-sm font-bold text-slate-600">
                      Delivery confirmed & completed — messaging is closed for this booking.
                    </p>
                  </div>
                ) : (
                  <div className="bg-white border-t border-slate-100 px-4 sm:px-6 py-3 space-y-2.5 shrink-0">
                    {/* Quick Reply Chips */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [&::-webkit-scrollbar]:hidden">
                      <Sparkles size={12} className="text-flyora-teal shrink-0 mr-1" />
                      {QUICK_REPLIES.map((qr) => (
                        <button
                          key={qr}
                          type="button"
                          onClick={() => handleSendMessage(qr)}
                          className="shrink-0 px-3 py-1 rounded-full bg-slate-50 hover:bg-teal-50 border border-slate-200/80 hover:border-teal-200 text-[11px] font-semibold text-slate-600 hover:text-flyora-teal-dark transition-colors"
                        >
                          {qr}
                        </button>
                      ))}
                    </div>

                    {/* Input Composer */}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleSendMessage();
                      }}
                      className="flex items-center gap-2.5"
                    >
                      <input
                        type="text"
                        value={typedMessage}
                        onChange={(e) => setTypedMessage(e.target.value)}
                        placeholder="Write a message to coordinate handover..."
                        className="flex-1 bg-slate-50 border border-slate-200/80 focus:border-flyora-teal focus:bg-white rounded-xl px-4 py-2.5 text-sm text-slate-800 font-medium outline-none transition-all placeholder:text-slate-400"
                      />
                      <button
                        type="submit"
                        disabled={!typedMessage.trim() || sending}
                        className="h-10 px-4 sm:px-5 rounded-xl bg-gradient-to-r from-[#0F766E] to-[#14B8A6] text-white font-bold text-xs sm:text-sm shadow-sm hover:shadow-md disabled:opacity-45 disabled:cursor-not-allowed flex items-center gap-1.5 transition-all active:scale-95 shrink-0"
                      >
                        <Send size={15} />
                        <span className="hidden sm:inline">Send</span>
                      </button>
                    </form>
                  </div>
                )}
              </>
            )}
          </section>

        </div>
      </main>
    </div>
  );
};

export default MessagesPage;
