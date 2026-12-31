import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Platform,
  RefreshControl,
  ActivityIndicator,
  KeyboardAvoidingView,
  Keyboard,
  Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  scale,
  verticalScale,
  moderateScale,
  fontScale,
  SCREEN,
  getSafeHeaderPaddingTop,
} from '../../constants/responsive';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';

WebBrowser.maybeCompleteAuthSession();
import * as Linking from 'expo-linking';
import { SkeletonWalletList } from '../../components/SkeletonShimmer';
import { FlyoraColors, BorderRadius, Shadows } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { useCurrency } from '../../context/CurrencyContext';
import { AppAlert as Alert } from '../../components/AppAlertModal';
import { RazorpayCheckoutModal } from '../../components/RazorpayCheckoutModal';
import { KycValidationModal } from '../../components/KycValidationModal';
import { showAppToast } from '../../components/TopToast';
import { apiFetch } from '../../services/api';

interface WalletScreenProps {
  onOpenChat?: () => void;
  onOpenProfile?: () => void;
  onNavigateToKyc?: () => void;
}

interface TransactionItem {
  id: string;
  rawId: number | string;
  description: string;
  date: string;
  category: string;
  type: 'credit' | 'debit';
  amount: number;
  status: string;
  reference: string;
  counterparty?: any;
  booking_details?: any;
}

export const WalletScreen: React.FC<WalletScreenProps> = ({ onOpenChat, onOpenProfile, onNavigateToKyc }) => {
  const insets = useSafeAreaInsets();
  const { user, kycStatus } = useAuth();
  const { formatPrice, symbol: currencySymbol, currency } = useCurrency();

  // Balance and Stats (matching Web WalletPage exactly)
  const [walletStats, setWalletStats] = useState({
    walletBalance: 0,
    escrowBalance: 0,
    pendingBalance: 0,
    totalEarnings: 0,
  });

  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [payoutMethods, setPayoutMethods] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'credit' | 'debit'>('all');
  const [showFilters, setShowFilters] = useState(false);

  // Meta-style Sticky Compact Header Scroll Driver
  const walletScrollY = useRef(new Animated.Value(0)).current;
  const [heroHeight, setHeroHeight] = useState(215);
  const compactStart = Math.max(heroHeight - 36, 20);
  const compactEnd = Math.max(heroHeight - 4, 30);

  // Modals state
  const [isDepositOpen, setIsDepositOpen] = useState(false);
  const [isWithdrawOpen, setIsWithdrawOpen] = useState(false);
  const [selectedTxForDetail, setSelectedTxForDetail] = useState<TransactionItem | null>(null);

  // KYC validation guard
  const [isKycModalOpen, setIsKycModalOpen] = useState(false);
  const [kycActionTitle, setKycActionTitle] = useState('Wallet deposit/withdrawal');

  const isKycApproved = (kycStatus || user?.kycStatus || '').toUpperCase() === 'APPROVED';

  const handleOpenAddFunds = () => {
    if (!isKycApproved) {
      setKycActionTitle('Adding funds to wallet');
      setIsKycModalOpen(true);
      return;
    }
    setIsDepositOpen(true);
  };

  const handleOpenWithdraw = () => {
    if (!isKycApproved) {
      setKycActionTitle('Withdrawing funds / payout');
      setIsKycModalOpen(true);
      return;
    }
    setIsWithdrawOpen(true);
  };

  // Razorpay Checkout Modal state
  const [isRazorpayOpen, setIsRazorpayOpen] = useState(false);
  const [razorpayAmount, setRazorpayAmount] = useState(0);
  const [razorpayPurpose, setRazorpayPurpose] = useState<'add_funds' | 'withdraw'>('add_funds');
  const [razorpayOrderId, setRazorpayOrderId] = useState('');

  // Form Inputs
  const [depositAmount, setDepositAmount] = useState('100');
  const [withdrawAmount, setWithdrawAmount] = useState('50');
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState('');
  const [submittingAction, setSubmittingAction] = useState(false);

  // Add Bank Account Form States (Withdraw Payout)
  const [showAddBankForm, setShowAddBankForm] = useState(false);
  const [bankHolderName, setBankHolderName] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [bankIfsc, setBankIfsc] = useState('');
  const [isSavingBank, setIsSavingBank] = useState(false);

  // Fetch all live wallet data from backend
  const fetchWalletData = useCallback(async (isPullToRefresh = false) => {
    if (isPullToRefresh) {
      setRefreshing(true);
    } else {
      setIsLoading(true);
    }

    try {
      // 1. Fetch Summary (/api/wallet/summary)
      const summaryRes = await apiFetch('/api/wallet/summary');
      if (summaryRes?.success && summaryRes?.data) {
        setWalletStats({
          walletBalance: parseFloat(summaryRes.data.balance_available) || 0,
          pendingBalance: parseFloat(summaryRes.data.balance_pending) || 0,
          escrowBalance: parseFloat(summaryRes.data.balance_escrow) || 0,
          totalEarnings: typeof summaryRes.data.total_earnings === 'number'
            ? summaryRes.data.total_earnings
            : (parseFloat(summaryRes.data.total_earnings) || 0),
        });
      }

      // 2. Fetch Payout Methods (/api/wallet/payout-methods)
      const payoutsRes = await apiFetch('/api/wallet/payout-methods');
      if (payoutsRes?.success && Array.isArray(payoutsRes.data)) {
        const mappedPayouts = payoutsRes.data.map((pm: any) => ({
          id: pm.id.toString(),
          type: pm.type === 'Bank Account' ? 'bank' : 'card',
          name: pm.provider || 'Stripe Bank Transfer',
          lastFour: pm.mask ? pm.mask.replace('••••', '').trim() : '4242',
          isDefault: pm.is_default,
          mask: pm.mask || '•••• 4242',
        }));
        setPayoutMethods(mappedPayouts);
        if (mappedPayouts.length > 0 && !selectedPaymentMethod) {
          setSelectedPaymentMethod(mappedPayouts[0].id);
        }
      }

      // 3. Fetch Transactions (/api/wallet/transactions)
      const txsRes = await apiFetch('/api/wallet/transactions');
      const rawTxs = Array.isArray(txsRes?.results)
        ? txsRes.results
        : (Array.isArray(txsRes?.data?.results)
          ? txsRes.data.results
          : (Array.isArray(txsRes?.data)
            ? txsRes.data
            : (Array.isArray(txsRes) ? txsRes : [])));

      if (rawTxs && rawTxs.length > 0) {
        const mappedTxs: TransactionItem[] = rawTxs.map((t: any) => {
          const typeStr = (t.type || '').trim();
          // Escrow Release, Deposit, Payment Received, Refund are incoming credits (+)
          const isCredit = ['Deposit', 'Payment Received', 'Refund', 'Escrow Release'].includes(typeStr);
          return {
            id: `#TXN${t.id}`,
            rawId: t.id,
            description: t.description || 'Wallet transaction',
            date: t.createdAt || 'Just now',
            category: typeStr || 'Transaction',
            type: isCredit ? 'credit' : 'debit',
            amount: parseFloat(t.amount) || 0.00,
            status: t.status || 'Completed',
            reference: t.refId || t.reference_id || `REF-${t.id}`,
            counterparty: t.counterparty || null,
            booking_details: t.booking_details || null,
          };
        });
        setTransactions(mappedTxs);
      } else {
        setTransactions([]);
      }
    } catch (err) {
      console.warn('Failed to load wallet data:', err);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, [selectedPaymentMethod]);

  useEffect(() => {
    fetchWalletData();
  }, [fetchWalletData]);

  // Filtered transactions matching Web Search & Filter logic
  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        tx.description.toLowerCase().includes(q) ||
        tx.id.toLowerCase().includes(q) ||
        tx.reference.toLowerCase().includes(q) ||
        tx.category.toLowerCase().includes(q);

      const matchesType = filterType === 'all' || tx.type === filterType;

      return matchesSearch && matchesType;
    });
  }, [searchQuery, filterType, transactions]);

  // Handle Proceed to Razorpay for Deposit
  const handleDeposit = async () => {
    const amt = parseFloat(depositAmount);
    if (isNaN(amt) || amt <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid deposit amount.');
      return;
    }

    setSubmittingAction(true);
    try {
      // 1. Call Backend to create Razorpay Order
      const res = await apiFetch('/api/wallet/razorpay/create-order', {
        method: 'POST',
        body: JSON.stringify({
          amount: amt,
          purpose: 'add_funds',
        }),
      });

      const orderData = (res as any)?.data || res;
      const orderId = orderData?.order_id || `order_${Date.now()}`;

      // 2. Open Razorpay Checkout Modal
      setIsDepositOpen(false);
      setRazorpayAmount(amt);
      setRazorpayPurpose('add_funds');
      setRazorpayOrderId(orderId);
      setIsRazorpayOpen(true);
    } catch (err: any) {
      Alert.alert('Razorpay Error', err.message || 'Unable to initialize Razorpay checkout.');
    } finally {
      setSubmittingAction(false);
    }
  };

  // Handle Proceed to Razorpay for Withdrawal
  const handleWithdraw = async () => {
    const amt = parseFloat(withdrawAmount);
    if (isNaN(amt) || amt <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid withdrawal amount.');
      return;
    }
    if (amt > walletStats.walletBalance) {
      Alert.alert('Insufficient Balance', 'You cannot withdraw more than your available balance.');
      return;
    }

    setSubmittingAction(true);
    try {
      // 1. Call Backend to create Razorpay Payout Order
      const res = await apiFetch('/api/wallet/razorpay/create-order', {
        method: 'POST',
        body: JSON.stringify({
          amount: amt,
          purpose: 'withdraw',
        }),
      });

      const orderData = (res as any)?.data || res;
      const orderId = orderData?.order_id || `order_payout_${Date.now()}`;

      // 2. Open Razorpay Payout Modal
      setIsWithdrawOpen(false);
      setRazorpayAmount(amt);
      setRazorpayPurpose('withdraw');
      setRazorpayOrderId(orderId);
      setIsRazorpayOpen(true);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Withdrawal initialization failed.');
    } finally {
      setSubmittingAction(false);
    }
  };

  // Callback when Razorpay payment is authorized/completed
  const handleRazorpaySuccess = async (details: { razorpay_payment_id: string; razorpay_order_id: string }) => {
    setIsRazorpayOpen(false);
    setIsLoading(true);

    try {
      const verifyRes = await apiFetch('/api/wallet/razorpay/verify', {
        method: 'POST',
        body: JSON.stringify({
          razorpay_order_id: details.razorpay_order_id,
          razorpay_payment_id: details.razorpay_payment_id,
          amount: razorpayAmount,
          purpose: razorpayPurpose,
        }),
      });

      if (verifyRes.success) {
        if (razorpayPurpose === 'withdraw') {
          Alert.alert(
            'Payout Successful',
            `🎉 ₹${razorpayAmount.toFixed(2)} has been withdrawn and transferred via Razorpay Payouts!`
          );
        } else {
          Alert.alert(
            'Deposit Successful',
            `🎉 ₹${razorpayAmount.toFixed(2)} has been deposited into your FlyoraGo Escrow Wallet via Razorpay!`
          );
        }
        fetchWalletData();
      } else {
        Alert.alert('Verification Failed', verifyRes.message || 'Payment could not be verified.');
      }
    } catch (err: any) {
      Alert.alert('Verification Error', err.message || 'Something went wrong.');
    } finally {
      setIsLoading(false);
    }
  };

  const getTxColor = (type: 'credit' | 'debit') => {
    return type === 'credit' ? FlyoraColors.success : FlyoraColors.gray800;
  };

  const closeAmountSheet = () => {
    Keyboard.dismiss();
    setIsDepositOpen(false);
    setIsWithdrawOpen(false);
    setShowAddBankForm(false);
  };

  const handleSaveBankAccount = async () => {
    const holder = bankHolderName.trim();
    const bank = bankName.trim();
    const acc = bankAccountNumber.replace(/\s+/g, '').trim();
    const ifsc = bankIfsc.trim().toUpperCase();

    if (!holder || !bank || acc.length < 6 || ifsc.length < 4) {
      Alert.alert(
        'Invalid Bank Details',
        'Please enter Account Holder Name, Bank Name, valid Account Number, and IFSC Code.'
      );
      return;
    }

    setIsSavingBank(true);
    try {
      const mask = `•••• ${acc.slice(-4)}`;
      const res = await apiFetch('/api/wallet/payout-methods', {
        method: 'POST',
        body: JSON.stringify({
          type: 'Bank Account',
          provider: `${bank} (${holder} • ${ifsc})`,
          mask,
          is_default: true,
        }),
      });

      if (res?.success && res?.data) {
        const newPm = {
          id: String(res.data.id),
          type: 'bank',
          name: res.data.provider || `${bank} (${holder})`,
          lastFour: acc.slice(-4),
          isDefault: true,
          mask: res.data.mask || mask,
        };
        setPayoutMethods((prev) => [newPm, ...prev]);
        setSelectedPaymentMethod(newPm.id);
        setShowAddBankForm(false);
        setBankHolderName('');
        setBankName('');
        setBankAccountNumber('');
        setBankIfsc('');
        showAppToast('success', 'Bank Account Added', `${bank} ${mask} linked for payouts.`);
      } else {
        Alert.alert('Save Failed', res?.message || 'Could not add bank account.');
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to save bank account.');
    } finally {
      setIsSavingBank(false);
    }
  };

  const handleStripeDeposit = async () => {
    const val = parseFloat(depositAmount);
    if (!val || val <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid deposit amount.');
      return;
    }
    setSubmittingAction(true);
    try {
      const redirectUrl = Linking.createURL('stripe-success');
      const cancelUrl = Linking.createURL('stripe-cancel');
      const res = await apiFetch('/api/wallet/stripe/create-checkout', {
        method: 'POST',
        body: JSON.stringify({
          amount: val,
          currency: (currency || 'USD').toLowerCase(),
          success_url: `${redirectUrl}?session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: cancelUrl,
        }),
      });
      if (!res?.success || !res?.data?.checkout_url) {
        Alert.alert('Stripe Checkout', res?.message || 'Could not start Stripe checkout.');
        return;
      }

      const authRes = await WebBrowser.openAuthSessionAsync(res.data.checkout_url, redirectUrl);
      if (authRes.type === 'success' && authRes.url) {
        const match = authRes.url.match(/[?&]session_id=([^&]+)/);
        const sessionId = match ? decodeURIComponent(match[1]) : res.data.session_id;
        const verifyRes = await apiFetch('/api/wallet/stripe/verify', {
          method: 'POST',
          body: JSON.stringify({ session_id: sessionId }),
        });
        if (verifyRes?.success) {
          showAppToast('success', 'Deposit Successful', verifyRes.message || 'Wallet topped up via Stripe.');
          setIsDepositOpen(false);
          setDepositAmount('');
          fetchWalletData();
        } else {
          Alert.alert('Verification', verifyRes?.message || 'Could not verify Stripe payment.');
        }
      }
    } catch (err: any) {
      Alert.alert('Stripe Error', err?.message || 'Could not process Stripe payment.');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleSangamPayDeposit = async () => {
    const val = parseFloat(depositAmount);
    if (!val || val <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid deposit amount.');
      return;
    }
    setSubmittingAction(true);
    try {
      const redirectUrl = Linking.createURL('sangampay-return');
      const res = await apiFetch('/api/wallet/sangampay/create', {
        method: 'POST',
        body: JSON.stringify({
          amount: val,
          currency: (currency || 'USD').toUpperCase(),
          return_url: redirectUrl,
        }),
      });
      if (!res?.success || !res?.data?.checkout_url) {
        Alert.alert('SangamPay Checkout', res?.message || 'Could not start SangamPay checkout.');
        return;
      }

      const intentId = res.data.intent_id;
      await WebBrowser.openAuthSessionAsync(res.data.checkout_url, redirectUrl);

      // Verify payment intent status on backend (works on both redirect and manual close)
      const verifyRes = await apiFetch('/api/wallet/sangampay/verify', {
        method: 'POST',
        body: JSON.stringify({ intent_id: intentId }),
      });
      if (verifyRes?.success) {
        showAppToast('success', 'Deposit Successful', verifyRes.message || 'Wallet topped up via SangamPay.');
        setIsDepositOpen(false);
        setDepositAmount('');
        fetchWalletData();
      } else {
        Alert.alert('SangamPay Payment', verifyRes?.message || 'Payment not completed.');
      }
    } catch (err: any) {
      Alert.alert('SangamPay Error', err?.message || 'Could not process SangamPay payment.');
    } finally {
      setSubmittingAction(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Fixed Top Navbar (iOS WhatsApp / Meta style: 0% overlap, smooth compact transition) */}
      <View
        style={[
          styles.whatsappTopBar,
          { paddingTop: getSafeHeaderPaddingTop(insets.top) },
        ]}
      >
        <View style={styles.whatsappTopInner}>
          {/* At y=0: Clean "FlyoraGo Wallet" title */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.whatsappEyebrowWrap,
              {
                opacity: walletScrollY.interpolate({
                  inputRange: [0, Math.min(40, compactStart)],
                  outputRange: [1, 0],
                  extrapolate: 'clamp',
                }),
              },
            ]}
          >
            <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.82}>
              FlyoraGo Wallet
            </Text>
          </Animated.View>

          {/* Compact Header on Scroll */}
          <Animated.View
            style={[
              styles.whatsappCompactCenter,
              {
                opacity: walletScrollY.interpolate({
                  inputRange: [compactStart, compactEnd],
                  outputRange: [0, 1],
                  extrapolate: 'clamp',
                }),
                transform: [
                  {
                    translateY: walletScrollY.interpolate({
                      inputRange: [compactStart, compactEnd],
                      outputRange: [6, 0],
                      extrapolate: 'clamp',
                    }),
                  },
                ],
              },
            ]}
          >
            <View style={styles.compactBadgeIcon}>
              <Ionicons name="wallet" size={scale(17)} color="#2DD4BF" />
            </View>

            <View style={{ flex: 1, minWidth: 0, marginLeft: scale(10) }}>
              <Text style={[styles.compactTitleText, { fontSize: fontScale(15) }]} numberOfLines={1}>
                FlyoraGo Wallet
              </Text>
              <Text style={[styles.compactSubText, { fontSize: fontScale(11) }]} numberOfLines={1}>
                {formatPrice(walletStats.walletBalance)} • Escrow {formatPrice(walletStats.escrowBalance)}
              </Text>
            </View>
          </Animated.View>
        </View>
      </View>

      {/* Clipped Scroll Area Below Top Navbar */}
      <View style={{ flex: 1, overflow: 'hidden' }}>
        <Animated.ScrollView
          contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 20) + 88 }}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          snapToOffsets={[0, heroHeight]}
          snapToEnd={false}
          decelerationRate="fast"
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { y: walletScrollY } } }],
            { useNativeDriver: true }
          )}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => fetchWalletData(true)} colors={[FlyoraColors.teal]} />
          }
        >
          {/* Seamless #062738 Overscroll Shield */}
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: -260,
              left: 0,
              right: 0,
              height: 264,
              backgroundColor: '#062738',
            }}
          />

          {/* Seamless Hero Card */}
          <View
            style={styles.header}
            onLayout={(e) => {
              const h = Math.round(e.nativeEvent.layout.height);
              if (h > 40 && Math.abs(h - heroHeight) > 2) setHeroHeight(h);
            }}
          >
            <LinearGradient
              colors={['#062738', '#089A8D']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.headerGradient, { paddingTop: scale(6) }]}
            >
              {/* Balance Cards */}
              <View style={styles.mainBalanceCard}>
                <Text style={styles.mainBalanceLabel}>Available Balance</Text>
                <Text style={styles.mainBalanceValue}>
                  {formatPrice(walletStats.walletBalance)}
                </Text>

                <View style={styles.dualBalances}>
                  <View style={styles.dualCol}>
                    <Text style={styles.dualLabel}>In Escrow (Locked)</Text>
                    <Text style={styles.dualValTeal}>{formatPrice(walletStats.escrowBalance)}</Text>
                  </View>
                  <View style={styles.dualDivider} />
                  <View style={styles.dualCol}>
                    <Text style={styles.dualLabel}>Total Earnings</Text>
                    <Text style={styles.dualVal}>{formatPrice(walletStats.totalEarnings)}</Text>
                  </View>
                </View>
              </View>

              {/* Quick Buttons */}
              <View style={styles.actionButtonsRow}>
                <TouchableOpacity
                  style={styles.depositBtn}
                  onPress={handleOpenAddFunds}
                  activeOpacity={0.85}
                >
                  <Ionicons name="add-circle" size={18} color={FlyoraColors.navyDark} />
                  <Text style={styles.depositBtnText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}>Add Funds</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.withdrawBtn}
                  onPress={handleOpenWithdraw}
                  activeOpacity={0.85}
                >
                  <Ionicons name="arrow-up-circle" size={18} color={FlyoraColors.white} />
                  <Text style={styles.withdrawBtnText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}>Withdraw Payout</Text>
                </TouchableOpacity>
              </View>
            </LinearGradient>
          </View>

          <View style={styles.scrollContent}>
            {/* Search & Collapsible Filter Icon Row (Trips & Sender style) */}
            <View style={styles.filterSection}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={[styles.searchContainer, { flex: 1 }]}>
                  <Ionicons name="search-outline" size={16} color={FlyoraColors.gray400} style={styles.searchIcon} />
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Search by ID, desc or ref..."
                    placeholderTextColor={FlyoraColors.gray400}
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                  />
                  {searchQuery ? (
                    <TouchableOpacity onPress={() => setSearchQuery('')}>
                      <Ionicons name="close-circle" size={16} color={FlyoraColors.gray400} />
                    </TouchableOpacity>
                  ) : null}
                </View>

                <TouchableOpacity
                  onPress={() => setShowFilters((prev) => !prev)}
                  activeOpacity={0.8}
                  style={[
                    styles.filterToggleBtn,
                    (showFilters || filterType !== 'all') && styles.filterToggleBtnActive,
                  ]}
                >
                  <Ionicons
                    name="options-outline"
                    size={19}
                    color={showFilters || filterType !== 'all' ? '#FFFFFF' : '#089A8D'}
                  />
                  {filterType !== 'all' && !showFilters && (
                    <View style={styles.filterActiveDot} />
                  )}
                </TouchableOpacity>
              </View>

              {showFilters && (
                <View style={styles.filterPillsRow}>
                  <TouchableOpacity
                    style={[styles.filterPill, filterType === 'all' && styles.filterPillActive]}
                    onPress={() => setFilterType('all')}
                  >
                    <Text style={[styles.filterPillText, filterType === 'all' && styles.filterPillTextActive]}>
                      All Types ({transactions.length})
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.filterPill, filterType === 'credit' && styles.filterPillActive]}
                    onPress={() => setFilterType('credit')}
                  >
                    <Text style={[styles.filterPillText, filterType === 'credit' && styles.filterPillTextActive]}>
                      Credits (+)
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.filterPill, filterType === 'debit' && styles.filterPillActive]}
                    onPress={() => setFilterType('debit')}
                  >
                    <Text style={[styles.filterPillText, filterType === 'debit' && styles.filterPillTextActive]}>
                      Debits (-)
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>

        {/* Transactions List */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Transaction History</Text>
          <Text style={styles.txCount}>{filteredTransactions.length} Records</Text>
        </View>

        {isLoading && !refreshing ? (
          <View style={{ paddingHorizontal: 16, paddingTop: 10 }}>
            <SkeletonWalletList count={4} />
          </View>
        ) : filteredTransactions.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="receipt-outline" size={40} color={FlyoraColors.gray300} />
            <Text style={styles.emptyTitle}>No transactions found</Text>
            <Text style={styles.emptySub}>
              {searchQuery ? 'Try clearing your search query' : 'Your wallet activity will appear here'}
            </Text>
          </View>
        ) : (
          filteredTransactions.map((tx) => {
            const isHold = tx.category.toLowerCase().includes('hold');
            const isRelease = tx.category.toLowerCase().includes('release');
            const isCredit = tx.type === 'credit';

            return (
              <TouchableOpacity
                key={tx.id}
                style={styles.txCard}
                onPress={() => setSelectedTxForDetail(tx)}
                activeOpacity={0.7}
              >
                <View style={styles.txLeft}>
                  <View
                    style={[
                      styles.txIconCircle,
                      {
                        backgroundColor: isHold
                          ? '#FEF3C7'
                          : isRelease
                            ? '#D1FAE5'
                            : isCredit
                              ? '#CCFBF1'
                              : '#F1F5F9',
                      },
                    ]}
                  >
                    <Ionicons
                      name={
                        isHold
                          ? 'lock-closed-outline'
                          : isRelease
                            ? 'shield-checkmark-outline'
                            : isCredit
                              ? 'arrow-down-outline'
                              : 'arrow-up-outline'
                      }
                      size={20}
                      color={
                        isHold
                          ? '#D97706'
                          : isRelease
                            ? '#059669'
                            : isCredit
                              ? '#0D9488'
                              : '#475569'
                      }
                    />
                  </View>
                  <View style={styles.txDetails}>
                    <Text style={styles.txDesc} numberOfLines={1}>
                      {tx.description}
                    </Text>
                    <View style={styles.txMeta}>
                      <Text style={styles.txDate}>{tx.date}</Text>
                      <Text style={styles.txDot}>•</Text>
                      <Text style={styles.txId}>{tx.id}</Text>
                    </View>
                  </View>
                </View>

                <View style={styles.txRight}>
                  <Text style={[styles.txAmount, { color: getTxColor(tx.type) }]}>
                    {isCredit ? '+' : '-'}{formatPrice(tx.amount)}
                  </Text>
                  <View style={styles.statusBadge}>
                    <View
                      style={[
                        styles.statusDot,
                        {
                          backgroundColor:
                            tx.status === 'Completed' || tx.status === 'PAYMENT_RELEASED'
                              ? '#10B981'
                              : '#F59E0B',
                        },
                      ]}
                    />
                    <Text style={styles.txStatus}>{tx.status}</Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })
        )}
          </View>
        </Animated.ScrollView>
      </View>

      {/* Meta / Google Pay Style Full-Screen Keyboard-Safe Add Funds & Withdraw Screen */}
      <Modal
        visible={isDepositOpen || isWithdrawOpen}
        animationType="slide"
        statusBarTranslucent
        onRequestClose={closeAmountSheet}
      >
        <View style={{ flex: 1, backgroundColor: '#F8FCFB' }}>
          {/* Emerald Top Bar */}
          <LinearGradient
            colors={['#033D37', '#065F56', '#089A8D']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[
              styles.fullPayHeader,
              { paddingTop: getSafeHeaderPaddingTop(insets.top) + scale(6) },
            ]}
          >
            <TouchableOpacity
              style={styles.fullPayBackBtn}
              onPress={closeAmountSheet}
              activeOpacity={0.8}
            >
              <Ionicons name="arrow-back" size={scale(20)} color="#FFFFFF" />
            </TouchableOpacity>

            <View style={{ flex: 1, minWidth: 0, marginLeft: scale(12) }}>
              <Text style={[styles.fullPayTitle, { fontSize: fontScale(19) }]} numberOfLines={1}>
                {isDepositOpen ? 'Add Funds' : 'Withdraw Payout'}
              </Text>
              <Text style={[styles.fullPaySub, { fontSize: fontScale(12) }]} numberOfLines={1}>
                Available: {formatPrice(walletStats.walletBalance)}
              </Text>
            </View>
          </LinearGradient>

          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <ScrollView
              contentContainerStyle={[
                styles.fullPayScroll,
                { paddingBottom: Math.max(insets.bottom, 16) + 24 },
              ]}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {/* Amount Input Card (Uses Device Native Keyboard cleanly with 0% overlap) */}
              <View style={styles.fullPayCard}>
                <Text style={[styles.fullPayCardLabel, { fontSize: fontScale(11) }]}>
                  {isDepositOpen ? 'ENTER AMOUNT TO ADD' : 'ENTER WITHDRAWAL AMOUNT'}
                </Text>

                <View style={styles.nativeAmountRow}>
                  <Text style={[styles.nativeCurrencySymbol, { fontSize: fontScale(30) }]}>{currencySymbol}</Text>
                  <TextInput
                    style={[styles.nativeAmountInput, { fontSize: fontScale(36) }]}
                    keyboardType="decimal-pad"
                    returnKeyType="done"
                    onSubmitEditing={() => Keyboard.dismiss()}
                    value={isDepositOpen ? depositAmount : withdrawAmount}
                    onChangeText={isDepositOpen ? setDepositAmount : setWithdrawAmount}
                    placeholder="0"
                    placeholderTextColor="#CBD5E1"
                    maxLength={9}
                  />
                </View>

                <View style={styles.payQuickChipsRow}>
                  {(isDepositOpen ? ['100', '250', '500', '1000'] : ['100', '500', '1000']).map(
                    (amt) => {
                      const activeVal = isDepositOpen ? depositAmount : withdrawAmount;
                      return (
                        <TouchableOpacity
                          key={amt}
                          style={[
                            styles.payQuickChip,
                            activeVal === amt && styles.payQuickChipActive,
                          ]}
                          onPress={() => {
                            if (isDepositOpen) setDepositAmount(amt);
                            else setWithdrawAmount(amt);
                          }}
                          activeOpacity={0.8}
                        >
                          <Text
                            style={[
                              styles.payQuickChipText,
                              activeVal === amt && styles.payQuickChipTextActive,
                            ]}
                          >
                            +{currencySymbol}{amt}
                          </Text>
                        </TouchableOpacity>
                      );
                    }
                  )}
                  {isWithdrawOpen && (
                    <TouchableOpacity
                      style={styles.payQuickChip}
                      onPress={() =>
                        setWithdrawAmount(
                          walletStats.walletBalance > 0
                            ? String(Number(walletStats.walletBalance.toFixed(2)))
                            : '0'
                        )
                      }
                      activeOpacity={0.8}
                    >
                      <Text style={styles.payQuickChipText}>Max</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              {/* Linked Bank Accounts + Add Bank Account (Withdraw Flow) */}
              {isWithdrawOpen && (
                <View style={styles.fullPayCard}>
                  <View style={styles.bankSectionHeader}>
                    <Text style={[styles.fullPayCardLabel, { fontSize: fontScale(11), marginBottom: 0 }]}>
                      BANK ACCOUNT FOR PAYOUT
                    </Text>
                    <TouchableOpacity
                      style={styles.addBankToggleBtn}
                      onPress={() => setShowAddBankForm((p) => !p)}
                      activeOpacity={0.8}
                    >
                      <Ionicons
                        name={showAddBankForm ? 'close' : 'add'}
                        size={scale(14)}
                        color="#089A8D"
                      />
                      <Text style={[styles.addBankToggleText, { fontSize: fontScale(12) }]}>
                        {showAddBankForm ? 'Cancel' : 'Add Bank'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {payoutMethods.length === 0 && !showAddBankForm && (
                    <TouchableOpacity
                      style={styles.emptyBankPrompt}
                      onPress={() => setShowAddBankForm(true)}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="business-outline" size={scale(20)} color="#089A8D" />
                      <Text style={[styles.emptyBankText, { fontSize: fontScale(13) }]}>
                        Tap to add your bank account for payouts
                      </Text>
                      <Ionicons name="chevron-forward" size={scale(18)} color="#94A3B8" />
                    </TouchableOpacity>
                  )}

                  {payoutMethods.map((pm) => {
                    const isSelected = selectedPaymentMethod === pm.id;
                    return (
                      <TouchableOpacity
                        key={pm.id}
                        style={[styles.bankOptionRow, isSelected && styles.bankOptionRowActive]}
                        onPress={() => setSelectedPaymentMethod(pm.id)}
                        activeOpacity={0.8}
                      >
                        <View style={styles.bankIconCircle}>
                          <Ionicons name="business" size={scale(18)} color="#089A8D" />
                        </View>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={[styles.bankNameText, { fontSize: fontScale(13.5) }]} numberOfLines={1}>
                            {pm.name}
                          </Text>
                          <Text style={[styles.bankMaskText, { fontSize: fontScale(11.5) }]} numberOfLines={1}>
                            Account {pm.mask}
                          </Text>
                        </View>
                        <Ionicons
                          name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
                          size={scale(21)}
                          color={isSelected ? '#089A8D' : '#CBD5E1'}
                        />
                      </TouchableOpacity>
                    );
                  })}

                  {/* Add Bank Account Form */}
                  {showAddBankForm && (
                    <View style={styles.addBankFormBox}>
                      <Text style={[styles.bankFormTitle, { fontSize: fontScale(13) }]}>
                        Link New Bank Account
                      </Text>

                      <Text style={[styles.bankFieldLabel, { fontSize: fontScale(10.5) }]}>
                        ACCOUNT HOLDER NAME
                      </Text>
                      <TextInput
                        style={[styles.bankTextInput, { fontSize: fontScale(13.5) }]}
                        value={bankHolderName}
                        onChangeText={setBankHolderName}
                        placeholder="Enter account holder name"
                        placeholderTextColor="#94A3B8"
                      />

                      <Text style={[styles.bankFieldLabel, { fontSize: fontScale(10.5) }]}>
                        BANK NAME
                      </Text>
                      <TextInput
                        style={[styles.bankTextInput, { fontSize: fontScale(13.5) }]}
                        value={bankName}
                        onChangeText={setBankName}
                        placeholder="e.g. HDFC Bank, SBI, ICICI"
                        placeholderTextColor="#94A3B8"
                      />

                      <Text style={[styles.bankFieldLabel, { fontSize: fontScale(10.5) }]}>
                        ACCOUNT NUMBER
                      </Text>
                      <TextInput
                        style={[styles.bankTextInput, { fontSize: fontScale(13.5) }]}
                        value={bankAccountNumber}
                        onChangeText={setBankAccountNumber}
                        keyboardType="number-pad"
                        placeholder="Enter bank account number"
                        placeholderTextColor="#94A3B8"
                      />

                      <Text style={[styles.bankFieldLabel, { fontSize: fontScale(10.5) }]}>
                        IFSC CODE
                      </Text>
                      <TextInput
                        style={[styles.bankTextInput, { fontSize: fontScale(13.5) }]}
                        value={bankIfsc}
                        onChangeText={setBankIfsc}
                        autoCapitalize="characters"
                        placeholder="e.g. HDFC0001234"
                        placeholderTextColor="#94A3B8"
                      />

                      <TouchableOpacity
                        style={[styles.saveBankBtn, isSavingBank && { opacity: 0.7 }]}
                        onPress={handleSaveBankAccount}
                        disabled={isSavingBank}
                        activeOpacity={0.85}
                      >
                        {isSavingBank ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <Text style={[styles.saveBankBtnText, { fontSize: fontScale(13.5) }]}>
                            Save Bank Account
                          </Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              )}

              {/* Proceed CTA Button inside ScrollView so keyboard never overlaps it */}
              <TouchableOpacity
                style={styles.payProceedBtn}
                onPress={isDepositOpen ? handleDeposit : handleWithdraw}
                disabled={submittingAction}
                activeOpacity={0.85}
              >
                <LinearGradient
                  colors={isDepositOpen ? ['#089A8D', '#033D37'] : ['#2563EB', '#1D4ED8']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.dossierButton}
                >
                  {submittingAction ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Ionicons name="shield-checkmark" size={scale(18)} color="#FFFFFF" />
                      <Text style={styles.dossierButtonText}>
                        {isDepositOpen
                          ? `Proceed with Razorpay (${currencySymbol}${depositAmount || '0'})`
                          : `Withdraw ${currencySymbol}${withdrawAmount || '0'} via Razorpay`}
                      </Text>
                    </>
                  )}
                </LinearGradient>
              </TouchableOpacity>

              {isDepositOpen && (
                <TouchableOpacity
                  style={[styles.payProceedBtn, { marginTop: 10 }]}
                  onPress={handleSangamPayDeposit}
                  disabled={submittingAction}
                  activeOpacity={0.85}
                >
                  <LinearGradient
                    colors={['#0F172A', '#1E293B']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.dossierButton}
                  >
                    {submittingAction ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Ionicons name="globe-outline" size={scale(18)} color="#2DD4BF" />
                        <Text style={styles.dossierButtonText}>
                          {`Pay with SangamPay (${currencySymbol}${depositAmount || '0'})`}
                        </Text>
                      </>
                    )}
                  </LinearGradient>
                </TouchableOpacity>
              )}

              {isDepositOpen && (
                <TouchableOpacity
                  style={[styles.payProceedBtn, { marginTop: 10 }]}
                  onPress={handleStripeDeposit}
                  disabled={submittingAction}
                  activeOpacity={0.85}
                >
                  <LinearGradient
                    colors={['#635BFF', '#4F46E5']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.dossierButton}
                  >
                    {submittingAction ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Ionicons name="card-outline" size={scale(18)} color="#FFFFFF" />
                        <Text style={styles.dossierButtonText}>
                          {`Pay Globally with Stripe (${currencySymbol}${depositAmount || '0'})`}
                        </Text>
                      </>
                    )}
                  </LinearGradient>
                </TouchableOpacity>
              )}
            </ScrollView>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* Half-Screen Bottom Sheet: End-to-End Transaction Details (Google Pay / Meta style) */}
      <Modal
        visible={!!selectedTxForDetail}
        animationType="slide"
        transparent
        statusBarTranslucent
        onRequestClose={() => setSelectedTxForDetail(null)}
      >
        <View style={styles.sheetOverlay}>
          <TouchableOpacity
            style={styles.sheetBackdrop}
            activeOpacity={1}
            onPress={() => setSelectedTxForDetail(null)}
          />
          <View style={[styles.sheetContainer, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
            {/* Drag Handle */}
            <View style={styles.sheetHandle} />

            {/* Top Header */}
            <View style={styles.sheetHeaderRow}>
              <Text style={[styles.sheetHeaderTitle, { fontSize: fontScale(18) }]}>
                Transaction Details
              </Text>
              <TouchableOpacity
                style={styles.sheetCloseBtn}
                onPress={() => setSelectedTxForDetail(null)}
                activeOpacity={0.8}
              >
                <Ionicons name="close" size={scale(18)} color="#475569" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} bounces={false}>
              {/* Amount + Status Hero */}
              <View style={styles.sheetAmountCard}>
                <View style={styles.sheetAmountTop}>
                  <Text
                    style={[
                      styles.sheetAmountVal,
                      {
                        color: selectedTxForDetail?.type === 'credit' ? '#059669' : '#0F172A',
                        fontSize: fontScale(28),
                      },
                    ]}
                  >
                    {selectedTxForDetail?.type === 'credit' ? '+' : '-'}{formatPrice(Number(selectedTxForDetail?.amount || 0))}
                  </Text>
                  <View
                    style={[
                      styles.dossierStatusPill,
                      selectedTxForDetail?.type === 'credit'
                        ? styles.dossierStatusPillCredit
                        : styles.dossierStatusPillDebit,
                    ]}
                  >
                    <Ionicons
                      name={
                        selectedTxForDetail?.type === 'credit'
                          ? 'arrow-down-circle'
                          : 'arrow-up-circle'
                      }
                      size={14}
                      color={selectedTxForDetail?.type === 'credit' ? '#059669' : '#089A8D'}
                    />
                    <Text
                      style={[
                        styles.dossierStatusText,
                        { color: selectedTxForDetail?.type === 'credit' ? '#059669' : '#089A8D' },
                      ]}
                    >
                      {selectedTxForDetail?.status || 'COMPLETED'}
                    </Text>
                  </View>
                </View>

                <Text style={[styles.sheetDateLine, { fontSize: fontScale(12) }]} numberOfLines={1}>
                  {selectedTxForDetail?.id} • {selectedTxForDetail?.date}
                </Text>
              </View>

              {/* End-to-End Key-Value Details */}
              <View style={styles.dossierMetaTable}>
                {!!selectedTxForDetail?.description && (
                  <>
                    <View style={styles.dossierMetaTableRow}>
                      <Text style={styles.dossierTableRowLabel}>Description</Text>
                      <Text style={[styles.dossierTableRowVal, { maxWidth: '62%' }]} numberOfLines={2}>
                        {selectedTxForDetail.description}
                      </Text>
                    </View>
                    <View style={styles.dossierMetaDivider} />
                  </>
                )}

                <View style={styles.dossierMetaTableRow}>
                  <Text style={styles.dossierTableRowLabel}>Type</Text>
                  <Text style={styles.dossierTableRowVal}>
                    {selectedTxForDetail?.type === 'credit' ? 'Credit (+)' : 'Debit (-)'}
                  </Text>
                </View>
                <View style={styles.dossierMetaDivider} />

                <View style={styles.dossierMetaTableRow}>
                  <Text style={styles.dossierTableRowLabel}>Category</Text>
                  <Text style={styles.dossierTableRowVal} numberOfLines={1}>
                    {selectedTxForDetail?.category || 'Wallet'}
                  </Text>
                </View>
                <View style={styles.dossierMetaDivider} />

                <View style={styles.dossierMetaTableRow}>
                  <Text style={styles.dossierTableRowLabel}>Reference</Text>
                  <Text style={styles.dossierTableRowVal} numberOfLines={1}>
                    #{selectedTxForDetail?.reference || selectedTxForDetail?.rawId}
                  </Text>
                </View>

                {selectedTxForDetail?.counterparty && (
                  <>
                    <View style={styles.dossierMetaDivider} />
                    <View style={styles.dossierMetaTableRow}>
                      <Text style={styles.dossierTableRowLabel}>
                        {selectedTxForDetail.counterparty.role || 'Counterparty'}
                      </Text>
                      <Text style={styles.dossierTableRowVal} numberOfLines={1}>
                        {selectedTxForDetail.counterparty.name}
                      </Text>
                    </View>
                  </>
                )}

                {selectedTxForDetail?.booking_details?.package_name && (
                  <>
                    <View style={styles.dossierMetaDivider} />
                    <View style={styles.dossierMetaTableRow}>
                      <Text style={styles.dossierTableRowLabel}>Parcel</Text>
                      <Text style={styles.dossierTableRowVal} numberOfLines={1}>
                        {selectedTxForDetail.booking_details.package_name}
                      </Text>
                    </View>
                  </>
                )}

                {selectedTxForDetail?.booking_details?.from_location &&
                  selectedTxForDetail?.booking_details?.to_location && (
                    <>
                      <View style={styles.dossierMetaDivider} />
                      <View style={styles.dossierMetaTableRow}>
                        <Text style={styles.dossierTableRowLabel}>Route</Text>
                        <Text style={[styles.dossierTableRowVal, { maxWidth: '62%' }]} numberOfLines={1}>
                          {selectedTxForDetail.booking_details.from_location} →{' '}
                          {selectedTxForDetail.booking_details.to_location}
                        </Text>
                      </View>
                    </>
                  )}
              </View>
            </ScrollView>

            <TouchableOpacity
              style={styles.sheetDoneBtn}
              onPress={() => setSelectedTxForDetail(null)}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={['#089A8D', '#033D37']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.dossierButton}
              >
                <Text style={styles.dossierButtonText}>Done</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Razorpay Responsive Checkout Modal */}
      <RazorpayCheckoutModal
        visible={isRazorpayOpen}
        amount={razorpayAmount}
        purpose={razorpayPurpose}
        orderId={razorpayOrderId}
        onSuccess={handleRazorpaySuccess}
        onClose={() => setIsRazorpayOpen(false)}
      />

      {/* KYC Validation Modal */}
      <KycValidationModal
        isOpen={isKycModalOpen}
        onClose={() => setIsKycModalOpen(false)}
        kycStatus={kycStatus}
        actionTitle={kycActionTitle}
        onNavigateToKyc={() => {
          setIsKycModalOpen(false);
          if (onNavigateToKyc) onNavigateToKyc();
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: FlyoraColors.background,
  },
  whatsappTopBar: {
    backgroundColor: '#062738',
    paddingHorizontal: moderateScale(18),
    paddingBottom: scale(10),
    zIndex: 50,
  },
  whatsappTopInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: scale(38),
    position: 'relative',
  },
  whatsappEyebrowWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    justifyContent: 'center',
  },
  whatsappCompactCenter: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
  },
  compactBadgeIcon: {
    width: scale(34),
    height: scale(34),
    borderRadius: scale(17),
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  compactTitleText: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  compactSubText: {
    color: '#CCFBF1',
    fontWeight: '600',
    marginTop: 1,
  },
  filterToggleBtn: {
    width: moderateScale(42),
    height: moderateScale(42),
    borderRadius: BorderRadius.md,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  filterToggleBtnActive: {
    backgroundColor: '#089A8D',
    borderColor: '#089A8D',
  },
  filterActiveDot: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#F59E0B',
  },
  sheetOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheetBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(2, 16, 15, 0.5)',
  },
  sheetContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: scale(28),
    borderTopRightRadius: scale(28),
    paddingHorizontal: scale(18),
    paddingTop: scale(10),
    maxHeight: '72%',
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  sheetHandle: {
    width: scale(40),
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginBottom: scale(12),
  },
  sheetHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: scale(14),
  },
  sheetHeaderTitle: {
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  sheetCloseBtn: {
    width: scale(32),
    height: scale(32),
    borderRadius: scale(16),
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetAmountCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: scale(18),
    padding: scale(14),
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: scale(14),
  },
  sheetAmountTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sheetAmountVal: {
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  sheetDateLine: {
    color: '#64748B',
    fontWeight: '600',
    marginTop: scale(4),
  },
  sheetDoneBtn: {
    borderRadius: scale(16),
    overflow: 'hidden',
    marginTop: scale(14),
  },
  paySheetContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: scale(28),
    borderTopRightRadius: scale(28),
    paddingHorizontal: scale(18),
    paddingTop: scale(10),
    width: '100%',
    maxWidth: 540,
    alignSelf: 'center',
  },
  paySheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: scale(10),
  },
  paySheetTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(10),
  },
  paySheetIconCircle: {
    width: scale(38),
    height: scale(38),
    borderRadius: scale(19),
    alignItems: 'center',
    justifyContent: 'center',
  },
  paySheetAvailText: {
    color: '#64748B',
    fontWeight: '600',
    marginTop: 1,
  },
  payAmountStage: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: scale(8),
    gap: scale(4),
  },
  payCurrencySymbol: {
    fontWeight: '800',
    color: '#089A8D',
  },
  payAmountDisplay: {
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -1,
    maxWidth: '80%',
  },
  payBankChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: scale(6),
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    paddingHorizontal: scale(12),
    paddingVertical: scale(5),
    borderRadius: scale(20),
    marginBottom: scale(10),
  },
  payBankChipText: {
    color: '#0F172A',
    fontWeight: '700',
  },
  payQuickChipsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: scale(8),
    marginBottom: scale(10),
  },
  payQuickChip: {
    paddingHorizontal: scale(14),
    paddingVertical: scale(7),
    borderRadius: scale(20),
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  payQuickChipActive: {
    backgroundColor: '#E6FAF6',
    borderColor: '#089A8D',
  },
  payQuickChipText: {
    fontSize: fontScale(12.5),
    fontWeight: '700',
    color: '#334155',
  },
  payQuickChipTextActive: {
    color: '#089A8D',
  },
  keypadGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: scale(6),
    marginBottom: scale(12),
  },
  keypadKey: {
    width: '32%',
    height: scale(46),
    borderRadius: scale(14),
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  keypadKeyText: {
    fontWeight: '700',
    color: '#0F172A',
  },
  payProceedBtn: {
    borderRadius: scale(16),
    overflow: 'hidden',
    marginTop: scale(6),
  },
  fullPayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: scale(16),
    paddingBottom: scale(16),
    borderBottomLeftRadius: scale(24),
    borderBottomRightRadius: scale(24),
  },
  fullPayBackBtn: {
    width: scale(38),
    height: scale(38),
    borderRadius: scale(19),
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullPayTitle: {
    color: '#FFFFFF',
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  fullPaySub: {
    color: '#CCFBF1',
    fontWeight: '600',
    marginTop: 2,
  },
  fullPayScroll: {
    padding: scale(16),
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  fullPayCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: scale(22),
    padding: scale(16),
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: scale(14),
    ...Shadows.sm,
  },
  fullPayCardLabel: {
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.7,
    marginBottom: scale(10),
  },
  nativeAmountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 1.5,
    borderBottomColor: '#E2E8F0',
    paddingBottom: scale(8),
    marginBottom: scale(14),
    gap: scale(6),
  },
  nativeCurrencySymbol: {
    fontWeight: '800',
    color: '#089A8D',
  },
  nativeAmountInput: {
    fontWeight: '900',
    color: '#0F172A',
    minWidth: scale(90),
    textAlign: 'center',
    padding: 0,
  },
  bankSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: scale(12),
  },
  addBankToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E6FAF6',
    paddingHorizontal: scale(10),
    paddingVertical: scale(5),
    borderRadius: scale(14),
  },
  addBankToggleText: {
    color: '#089A8D',
    fontWeight: '700',
  },
  emptyBankPrompt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(10),
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    borderRadius: scale(14),
    padding: scale(12),
  },
  emptyBankText: {
    flex: 1,
    color: '#0F172A',
    fontWeight: '600',
  },
  bankOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(12),
    padding: scale(12),
    borderRadius: scale(14),
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    marginBottom: scale(8),
  },
  bankOptionRowActive: {
    borderColor: '#089A8D',
    backgroundColor: '#F0FDFA',
  },
  bankIconCircle: {
    width: scale(36),
    height: scale(36),
    borderRadius: scale(18),
    backgroundColor: '#E6FAF6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bankNameText: {
    color: '#0F172A',
    fontWeight: '700',
  },
  bankMaskText: {
    color: '#64748B',
    fontWeight: '500',
    marginTop: 1,
  },
  addBankFormBox: {
    marginTop: scale(10),
    paddingTop: scale(12),
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  bankFormTitle: {
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: scale(10),
  },
  bankFieldLabel: {
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.5,
    marginBottom: scale(5),
  },
  bankTextInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: scale(12),
    paddingHorizontal: scale(12),
    height: scale(44),
    color: '#0F172A',
    fontWeight: '600',
    marginBottom: scale(10),
  },
  saveBankBtn: {
    backgroundColor: '#089A8D',
    borderRadius: scale(14),
    paddingVertical: scale(12),
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: scale(4),
  },
  saveBankBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  header: {
    borderBottomLeftRadius: moderateScale(24),
    borderBottomRightRadius: moderateScale(24),
    overflow: 'hidden',
  },
  headerGradient: {
    paddingHorizontal: moderateScale(18),
    paddingBottom: verticalScale(20),
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: verticalScale(14),
  },
  topRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: moderateScale(8),
    flexShrink: 0,
  },
  headerIconBtn: {
    width: moderateScale(38),
    height: moderateScale(38),
    borderRadius: moderateScale(19),
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  chatBadgeDot: {
    position: 'absolute',
    top: moderateScale(6),
    right: moderateScale(6),
    width: moderateScale(8),
    height: moderateScale(8),
    borderRadius: moderateScale(4),
    backgroundColor: '#2DD4BF',
    borderWidth: 1.5,
    borderColor: '#0A1628',
  },
  subtitle: {
    fontSize: fontScale(11),
    color: '#94A3B8',
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  title: {
    fontSize: fontScale(22),
    fontWeight: '800',
    color: FlyoraColors.white,
    letterSpacing: -0.5,
  },
  mainBalanceCard: {
    paddingTop: scale(4),
    paddingBottom: scale(6),
    marginBottom: verticalScale(14),
  },
  mainBalanceLabel: {
    fontSize: fontScale(12),
    color: '#CBD5E1',
    fontWeight: '600',
  },
  mainBalanceValue: {
    fontSize: fontScale(32),
    fontWeight: '900',
    color: FlyoraColors.white,
    letterSpacing: -0.5,
    marginVertical: verticalScale(4),
  },
  mainBalanceSub: {
    fontSize: fontScale(11),
    color: '#94A3B8',
  },
  dualBalances: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.12)',
    marginTop: verticalScale(12),
    paddingTop: verticalScale(10),
  },
  dualCol: {
    flex: 1,
  },
  dualDivider: {
    width: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    marginHorizontal: moderateScale(12),
  },
  dualLabel: {
    fontSize: fontScale(11),
    color: '#94A3B8',
  },
  dualValTeal: {
    fontSize: fontScale(15),
    fontWeight: '800',
    color: '#2DD4BF',
    marginTop: 2,
  },
  dualVal: {
    fontSize: fontScale(15),
    fontWeight: '800',
    color: FlyoraColors.white,
    marginTop: 2,
  },
  actionButtonsRow: {
    flexDirection: 'row',
    gap: moderateScale(10),
  },
  depositBtn: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#2DD4BF',
    paddingVertical: verticalScale(11),
    paddingHorizontal: moderateScale(8),
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: moderateScale(6),
  },
  depositBtnText: {
    fontSize: fontScale(13),
    fontWeight: '800',
    color: FlyoraColors.navyDark,
    flexShrink: 1,
  },
  withdrawBtn: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    paddingVertical: verticalScale(11),
    paddingHorizontal: moderateScale(8),
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: moderateScale(6),
  },
  withdrawBtnText: {
    fontSize: fontScale(13),
    fontWeight: '700',
    color: FlyoraColors.white,
    flexShrink: 1,
  },
  scrollContent: {
    padding: moderateScale(14),
    paddingBottom: verticalScale(100),
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
  },
  explainerCard: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    borderRadius: BorderRadius.md,
    padding: moderateScale(13),
    marginBottom: verticalScale(14),
  },
  explainerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: moderateScale(8),
    marginBottom: verticalScale(3),
  },
  explainerTitle: {
    fontSize: fontScale(13),
    fontWeight: '700',
    color: FlyoraColors.tealDark,
  },
  explainerDesc: {
    fontSize: fontScale(11.5),
    color: FlyoraColors.gray700,
    lineHeight: fontScale(16),
  },
  filterSection: {
    marginBottom: verticalScale(14),
    gap: verticalScale(8),
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: FlyoraColors.surface,
    borderWidth: 1,
    borderColor: FlyoraColors.border,
    borderRadius: BorderRadius.md,
    paddingHorizontal: moderateScale(12),
    paddingVertical: verticalScale(7),
  },
  searchIcon: {
    marginRight: moderateScale(8),
  },
  searchInput: {
    flex: 1,
    fontSize: fontScale(13),
    color: FlyoraColors.gray900,
    padding: 0,
  },
  filterPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: moderateScale(8),
  },
  filterPill: {
    paddingHorizontal: moderateScale(11),
    paddingVertical: verticalScale(5),
    borderRadius: BorderRadius.full,
    backgroundColor: FlyoraColors.gray100,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  filterPillActive: {
    backgroundColor: '#F0FDFA',
    borderColor: '#2DD4BF',
  },
  filterPillText: {
    fontSize: fontScale(11.5),
    fontWeight: '600',
    color: FlyoraColors.gray600,
  },
  filterPillTextActive: {
    color: FlyoraColors.tealDark,
    fontWeight: '800',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: verticalScale(10),
  },
  sectionTitle: {
    fontSize: fontScale(15),
    fontWeight: '800',
    color: FlyoraColors.gray900,
  },
  txCount: {
    fontSize: fontScale(11.5),
    color: FlyoraColors.gray500,
    fontWeight: '600',
  },
  loadingBox: {
    padding: moderateScale(24),
    alignItems: 'center',
    justifyContent: 'center',
    gap: verticalScale(8),
  },
  loadingText: {
    fontSize: fontScale(12.5),
    color: FlyoraColors.gray500,
  },
  emptyCard: {
    backgroundColor: FlyoraColors.surface,
    borderRadius: BorderRadius.md,
    padding: moderateScale(28),
    alignItems: 'center',
    borderWidth: 1,
    borderColor: FlyoraColors.border,
  },
  emptyTitle: {
    fontSize: fontScale(14),
    fontWeight: '700',
    color: FlyoraColors.gray700,
    marginTop: verticalScale(8),
  },
  emptySub: {
    fontSize: fontScale(11.5),
    color: FlyoraColors.gray400,
    marginTop: verticalScale(3),
    textAlign: 'center',
  },
  txCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: FlyoraColors.surface,
    borderRadius: BorderRadius.md,
    padding: moderateScale(12),
    marginBottom: verticalScale(9),
    borderWidth: 1,
    borderColor: FlyoraColors.border,
    ...Shadows.card,
  },
  txLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
    gap: moderateScale(10),
  },
  txIconCircle: {
    width: moderateScale(38),
    height: moderateScale(38),
    borderRadius: moderateScale(19),
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  txDetails: {
    flex: 1,
    minWidth: 0,
  },
  txDesc: {
    fontSize: fontScale(12.5),
    fontWeight: '700',
    color: FlyoraColors.gray900,
    marginBottom: 2,
  },
  txMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: moderateScale(4),
  },
  txDate: {
    fontSize: fontScale(10.5),
    color: FlyoraColors.gray500,
  },
  txDot: {
    fontSize: fontScale(10.5),
    color: FlyoraColors.gray400,
  },
  txId: {
    fontSize: fontScale(10.5),
    fontWeight: '700',
    color: FlyoraColors.gray500,
  },
  txRight: {
    alignItems: 'flex-end',
    marginLeft: moderateScale(8),
    flexShrink: 0,
  },
  txAmount: {
    fontSize: fontScale(14),
    fontWeight: '800',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: moderateScale(4),
    marginTop: 2,
  },
  statusDot: {
    width: moderateScale(5),
    height: moderateScale(5),
    borderRadius: moderateScale(2.5),
  },
  txStatus: {
    fontSize: fontScale(9.5),
    fontWeight: '700',
    color: FlyoraColors.gray500,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: FlyoraColors.surface,
    borderTopLeftRadius: moderateScale(24),
    borderTopRightRadius: moderateScale(24),
    padding: moderateScale(18),
    paddingBottom: verticalScale(34),
  },
  modalTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: verticalScale(14),
  },
  modalHeading: {
    fontSize: fontScale(17),
    fontWeight: '800',
    color: FlyoraColors.gray900,
  },
  label: {
    fontSize: fontScale(12.5),
    fontWeight: '700',
    color: FlyoraColors.gray700,
    marginBottom: verticalScale(5),
    marginTop: verticalScale(8),
  },
  amountInput: {
    backgroundColor: FlyoraColors.gray50,
    borderWidth: 1,
    borderColor: FlyoraColors.border,
    borderRadius: BorderRadius.md,
    paddingHorizontal: moderateScale(12),
    paddingVertical: verticalScale(10),
    fontSize: fontScale(15),
    color: FlyoraColors.gray900,
  },
  quickChips: {
    flexDirection: 'row',
    gap: moderateScale(8),
    marginTop: verticalScale(10),
    marginBottom: verticalScale(18),
  },
  chip: {
    paddingVertical: verticalScale(6),
    paddingHorizontal: moderateScale(11),
    backgroundColor: FlyoraColors.gray100,
    borderRadius: BorderRadius.sm,
  },
  chipText: {
    fontSize: fontScale(11.5),
    fontWeight: '700',
    color: FlyoraColors.gray700,
  },
  payoutSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: FlyoraColors.gray50,
    borderWidth: 1,
    borderColor: FlyoraColors.border,
    borderRadius: BorderRadius.md,
    paddingHorizontal: moderateScale(12),
    paddingVertical: verticalScale(10),
    gap: moderateScale(8),
    marginBottom: verticalScale(18),
  },
  payoutSelectorText: {
    fontSize: fontScale(13),
    fontWeight: '600',
    color: FlyoraColors.gray800,
  },
  actionSubmitBtn: {
    backgroundColor: FlyoraColors.teal,
    borderRadius: BorderRadius.md,
    paddingVertical: verticalScale(13),
    alignItems: 'center',
  },
  actionSubmitText: {
    fontSize: fontScale(14),
    fontWeight: '700',
    color: FlyoraColors.white,
  },
  dossierOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 22, 40, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: moderateScale(14),
  },
  dossierCard: {
    width: '100%',
    maxWidth: SCREEN.width > 500 ? 440 : SCREEN.width - 28,
    backgroundColor: FlyoraColors.white,
    borderRadius: moderateScale(24),
    overflow: 'hidden',
    ...Shadows.cardHover,
    borderWidth: 1,
    borderColor: 'rgba(8, 154, 141, 0.15)',
  },
  dossierHeader: {
    padding: moderateScale(18),
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  dossierTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: moderateScale(8),
    marginBottom: verticalScale(6),
  },
  dossierTagIdBox: {
    backgroundColor: 'rgba(45, 212, 191, 0.22)',
    paddingHorizontal: moderateScale(8),
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.45)',
  },
  dossierTagId: {
    color: '#2DD4BF',
    fontSize: fontScale(10.5),
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontWeight: '800',
  },
  dossierTagDate: {
    color: 'rgba(255, 255, 255, 0.75)',
    fontSize: fontScale(11),
    fontWeight: '500',
  },
  dossierTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dossierTitle: {
    fontSize: fontScale(18),
    fontWeight: '900',
    color: FlyoraColors.white,
    letterSpacing: -0.3,
  },
  dossierSub: {
    fontSize: fontScale(11),
    color: '#A7D9D3',
    marginTop: 3,
    fontWeight: '500',
  },
  dossierCloseBtn: {
    width: moderateScale(32),
    height: moderateScale(32),
    borderRadius: moderateScale(16),
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dossierBody: {
    padding: moderateScale(18),
    gap: verticalScale(14),
    backgroundColor: '#FFFFFF',
  },
  dossierAmountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: verticalScale(14),
    borderBottomWidth: 1,
    borderBottomColor: '#F0FDFA',
  },
  dossierMetaLabel: {
    fontSize: fontScale(9.5),
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.8,
  },
  dossierAmountVal: {
    fontSize: fontScale(26),
    fontWeight: '900',
    letterSpacing: -0.5,
    marginTop: 2,
  },
  currencyCode: {
    fontSize: fontScale(13),
    fontWeight: '700',
    color: '#64748B',
  },
  dossierStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: moderateScale(10),
    paddingVertical: verticalScale(5),
    borderRadius: BorderRadius.full,
    gap: 5,
  },
  dossierStatusPillCredit: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  dossierStatusPillDebit: {
    backgroundColor: '#E6FAF6',
    borderWidth: 1,
    borderColor: '#CCFBF1',
  },
  dossierStatusText: {
    fontSize: fontScale(11),
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  dossierDescBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDFA',
    padding: moderateScale(12),
    borderRadius: moderateScale(14),
    gap: moderateScale(10),
    borderWidth: 1,
    borderColor: '#CCFBF1',
  },
  dossierDescIconWrap: {
    width: moderateScale(28),
    height: moderateScale(28),
    borderRadius: moderateScale(14),
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#089A8D',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  dossierDescText: {
    fontSize: fontScale(12.5),
    fontWeight: '600',
    color: '#0F172A',
    flex: 1,
    lineHeight: 18,
  },
  dossierCounterpartyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: moderateScale(8),
    backgroundColor: '#F8FCFB',
    paddingHorizontal: moderateScale(12),
    paddingVertical: verticalScale(8),
    borderRadius: moderateScale(12),
    borderWidth: 1,
    borderColor: '#E6FAF6',
  },
  dossierUserIconWrap: {
    width: moderateScale(24),
    height: moderateScale(24),
    borderRadius: moderateScale(12),
    backgroundColor: '#E6FAF6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dossierCounterpartyText: {
    fontSize: fontScale(12),
    color: '#475569',
  },
  dossierMetaTable: {
    backgroundColor: '#F8FCFB',
    borderRadius: moderateScale(14),
    padding: moderateScale(12),
    borderWidth: 1,
    borderColor: '#CCFBF1',
  },
  dossierMetaTableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: verticalScale(4),
  },
  dossierMetaLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dossierMetaDivider: {
    height: 1,
    backgroundColor: '#E6FAF6',
    marginVertical: verticalScale(6),
  },
  dossierTableRowLabel: {
    fontSize: fontScale(11),
    color: '#64748B',
    fontWeight: '600',
  },
  dossierTableRowVal: {
    fontSize: fontScale(12),
    fontWeight: '800',
    color: '#033D37',
  },
  dossierBtnWrap: {
    borderRadius: moderateScale(14),
    overflow: 'hidden',
    marginTop: verticalScale(4),
    ...Shadows.sm,
  },
  dossierButton: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingVertical: verticalScale(12),
    borderRadius: moderateScale(14),
  },
  dossierButtonText: {
    fontSize: fontScale(13.5),
    fontWeight: '800',
    color: FlyoraColors.white,
    letterSpacing: 0.2,
  },
});
