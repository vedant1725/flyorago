import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronDown, MessageCircleQuestion,
  ShieldCheck, Lock, Package, CheckCircle2,
  ArrowRight, LifeBuoy, MessageSquare
} from 'lucide-react';

// ─── useInView Hook ───────────────────────────────────────────────────────────
function useInView(threshold = 0.12): [React.RefObject<HTMLDivElement>, boolean] {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setInView(true); obs.disconnect(); } }, { threshold });
    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold]);
  return [ref, inView];
}

// ─── FAQ Items Data ───────────────────────────────────────────────────────────
const FAQS = [
  {
    category: 'verification',
    catLabel: 'Verification',
    question: 'How do you verify travellers?',
    answer: 'Every traveller must complete a strict government ID verification, phone verification, and a live selfie check before they can accept any package requests.',
    icon: ShieldCheck,
  },
  {
    category: 'payments',
    catLabel: 'Payments',
    question: 'Are my payments safe?',
    answer: 'Absolutely. We use a secure escrow system. Your payment is securely held and only released to the traveller once you confirm successful delivery.',
    icon: Lock,
  },
  {
    category: 'items',
    catLabel: 'Allowed Items',
    question: 'What items can I send?',
    answer: 'You can send documents, electronics, gifts, and personal items. Prohibited items like dangerous goods, liquids, or illegal substances are strictly forbidden.',
    icon: Package,
  },
  {
    category: 'delivery',
    catLabel: 'Delivery & OTP',
    question: 'How is the delivery confirmed?',
    answer: 'When the traveller arrives, they will ask for a unique OTP code provided to the receiver to ensure the package reaches the exact correct person.',
    icon: CheckCircle2,
  },
  {
    category: 'support',
    catLabel: 'Support & Help',
    question: 'What happens if a package is delayed or damaged?',
    answer: 'Flyorago provides 24/7 dispute resolution and shipment coverage. Payments remain protected in escrow until all issues are resolved fairly.',
    icon: LifeBuoy,
  },
];

const FAQSection: React.FC = () => {
  const [sectionRef, inView] = useInView(0.1);
  const [openIndex, setOpenIndex] = useState<number>(0);
  const [activeTab, setActiveTab] = useState<string>('all');

  const handleTabSelect = (id: string) => {
    setActiveTab(id);
    setOpenIndex(0);
  };

  const filteredFaqs = activeTab === 'all'
    ? FAQS
    : FAQS.filter(f => f.category === activeTab);

  return (
    <section
      ref={sectionRef}
      className="relative py-14 lg:py-24 bg-[#F9FBFC] overflow-hidden select-none"
      id="faq"
      aria-label="Frequently Asked Questions"
    >
      {/* Subtle Clean Theme Aura */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-1/3 -left-32 w-[480px] h-[480px] rounded-full bg-flyora-teal/5 blur-3xl" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="flex flex-col lg:flex-row gap-12 lg:gap-16 items-start">

          {/* ══════════════════════════════════════════════════════════
              LEFT SIDE: FAQ Header & Open Hairline Accordion (58% Width)
          ══════════════════════════════════════════════════════════ */}
          <div className="w-full lg:w-[58%]">

            {/* Header */}
            <div
              style={{
                opacity: inView ? 1 : 0,
                transform: inView ? 'translateY(0)' : 'translateY(22px)',
                transition: 'all 0.65s cubic-bezier(0.22,1,0.36,1)',
              }}
            >
              {/* Mobile Pill Only */}
              <div className="lg:hidden inline-flex items-center gap-2 mb-4">
                <span className="px-4 py-1.5 rounded-full bg-teal-50 border border-teal-200/70 text-flyora-teal-dark font-extrabold text-[10px] uppercase tracking-widest flex items-center gap-1.5 shadow-xs">
                  <MessageCircleQuestion size={13} className="text-flyora-teal" />
                  GOT QUESTIONS?
                </span>
              </div>

              {/* Title (Unified Navy + Teal Gradient) */}
              <h2 className="text-3xl sm:text-4xl lg:text-[44px] font-black text-flyora-navy mb-3.5 leading-[1.12] tracking-tight">
                Frequently Asked{' '}
                <br className="hidden sm:block" />
                <span
                  style={{
                    background: 'linear-gradient(135deg, #0D9488 0%, #14B8A6 100%)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    backgroundClip: 'text',
                  }}
                >
                  Questions
                </span>
              </h2>

              {/* Subtitle */}
              <p className="text-sm sm:text-base text-slate-500 max-w-xl leading-relaxed mb-7 font-normal">
                Everything you need to know about shipping, earning, and escrow protection with Flyorago.
              </p>

              {/* Mobile Underline Filter Rail */}
              <div className="lg:hidden flex items-center gap-6 overflow-x-auto no-scrollbar border-b border-slate-200/80 mb-6">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'verification', label: 'Verification' },
                  { id: 'payments', label: 'Payments' },
                  { id: 'items', label: 'Allowed Items' },
                  { id: 'delivery', label: 'OTP & Delivery' },
                ].map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={`mob-faq-${tab.id}`}
                      type="button"
                      onClick={() => handleTabSelect(tab.id)}
                      className={`relative pb-3 text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors ${
                        active ? 'text-flyora-navy' : 'text-slate-400'
                      }`}
                    >
                      {tab.label}
                      {active && (
                        <span className="absolute bottom-0 inset-x-0 h-[2.5px] bg-flyora-teal rounded-full" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Desktop Underline Category Rail (Google Docs / Material Style, Zero Boxes) */}
              <div className="hidden lg:flex items-center gap-7 border-b border-slate-200/80 mb-6">
                {[
                  { id: 'all', label: 'All Questions' },
                  { id: 'verification', label: 'Verification' },
                  { id: 'payments', label: 'Payments' },
                  { id: 'items', label: 'Allowed Items' },
                  { id: 'delivery', label: 'Delivery & OTP' },
                ].map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => handleTabSelect(tab.id)}
                      className={`relative pb-3.5 text-xs font-bold tracking-wide transition-colors ${
                        active ? 'text-flyora-navy' : 'text-slate-400 hover:text-slate-700'
                      }`}
                    >
                      {tab.label}
                      <span
                        className={`absolute bottom-0 inset-x-0 h-[2.5px] rounded-full bg-gradient-to-r from-[#0F766E] to-[#14B8A6] transition-all duration-300 ${
                          active ? 'opacity-100 scale-x-100' : 'opacity-0 scale-x-0'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Clean Open Hairline Accordion List (Zero Box Clutter) */}
            <div className="divide-y divide-slate-200/80 border-y border-slate-200/80">
              {filteredFaqs.map((faq, idx) => {
                const isOpen = openIndex === idx;
                const Icon = faq.icon;

                return (
                  <div
                    key={faq.question}
                    className="group relative transition-colors cursor-pointer"
                    style={{
                      opacity: inView ? 1 : 0,
                      transform: inView ? 'translateY(0)' : 'translateY(18px)',
                      transition: `opacity 0.5s cubic-bezier(0.22,1,0.36,1) ${idx * 70}ms, transform 0.5s cubic-bezier(0.22,1,0.36,1) ${idx * 70}ms`,
                    }}
                    onClick={() => setOpenIndex(isOpen ? -1 : idx)}
                  >
                    {/* Animated Left Accent Hairline when Open (Desktop) */}
                    <span
                      aria-hidden="true"
                      className={`hidden lg:block absolute left-0 top-3.5 bottom-3.5 w-[2.5px] rounded-full bg-gradient-to-b from-[#0F766E] to-[#14B8A6] transition-all duration-300 ${
                        isOpen ? 'opacity-100 scale-y-100' : 'opacity-0 scale-y-50'
                      }`}
                    />

                    {/* Question Row */}
                    <div className="py-4 lg:py-5 px-1 lg:pl-4 flex items-center justify-between gap-4 select-none">
                      <div className="flex items-center gap-3.5">
                        <div
                          className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all duration-300 ${
                            isOpen
                              ? 'bg-gradient-to-br from-[#0F766E] to-[#14B8A6] text-white shadow-xs'
                              : 'bg-teal-50 text-flyora-teal group-hover:bg-teal-100/80'
                          }`}
                        >
                          <Icon size={16} strokeWidth={2.1} />
                        </div>
                        <h3
                          className={`font-extrabold text-sm lg:text-[15.5px] leading-snug transition-colors ${
                            isOpen ? 'text-flyora-navy' : 'text-slate-700 group-hover:text-flyora-navy'
                          }`}
                        >
                          {faq.question}
                        </h3>
                      </div>

                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-all duration-300 ${
                          isOpen
                            ? 'rotate-180 bg-teal-50 text-flyora-teal'
                            : 'text-slate-400 group-hover:text-flyora-navy'
                        }`}
                      >
                        <ChevronDown size={16} />
                      </div>
                    </div>

                    {/* Answer Collapsible Body */}
                    <div
                      className={`grid transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        isOpen ? 'grid-rows-[1fr] opacity-100 pb-4 lg:pb-5' : 'grid-rows-[0fr] opacity-0 pb-0'
                      }`}
                    >
                      <div className="overflow-hidden pl-[50px] lg:pl-[68px] pr-2">
                        <p className="text-xs lg:text-[14px] text-slate-600 font-normal leading-relaxed">
                          {faq.answer}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

          </div>

          {/* ══════════════════════════════════════════════════════════
              RIGHT SIDE: Clean Branded Photography & Support Strip (42% Width)
          ══════════════════════════════════════════════════════════ */}
          <div className="w-full lg:w-[42%] lg:pt-6">
            <div
              className="relative"
              style={{
                opacity: inView ? 1 : 0,
                transform: inView ? 'translateY(0)' : 'translateY(24px)',
                transition: 'all 0.7s cubic-bezier(0.22,1,0.36,1) 160ms',
              }}
            >
              {/* Clean Editorial Branded Image (Desktop Only, Zero Fake Flyora AI Slop) */}
              <div className="hidden lg:block group relative rounded-[26px] overflow-hidden shadow-[0_24px_65px_-16px_rgba(10,22,40,0.14)] border border-white bg-slate-100 mb-6">
                <img
                  src="/images/how-it-works-handover-branded.jpg"
                  alt="Flyorago verified parcel handover support"
                  loading="lazy"
                  decoding="async"
                  className="w-full h-[320px] object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                />
              </div>

              {/* Clean Support Action Row */}
              <div className="py-4 px-1 lg:p-6 lg:rounded-2xl border-t border-slate-200/75 lg:border lg:border-slate-200/80 lg:bg-white lg:shadow-[0_12px_36px_-12px_rgba(10,22,40,0.06)] flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#0F766E] to-[#14B8A6] text-white flex items-center justify-center shadow-xs shrink-0">
                    <MessageSquare size={17} />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-sm text-flyora-navy leading-tight">
                      Still have questions?
                    </h4>
                    <p className="text-[11.5px] text-slate-500 font-medium mt-0.5">
                      support@flyorago.me
                    </p>
                  </div>
                </div>

                <Link
                  to="/contact"
                  className="group relative overflow-hidden inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#0F766E] via-[#0D9488] to-[#14B8A6] text-white text-xs font-bold shadow-[0_8px_20px_-4px_rgba(13,148,136,0.4)] hover:shadow-[0_12px_26px_-4px_rgba(13,148,136,0.55)] hover:-translate-y-0.5 transition-all duration-300 shrink-0"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/25 to-transparent animate-hero-sheen"
                  />
                  <span className="relative z-10">Contact Support</span>
                  <ArrowRight size={13} className="relative z-10 group-hover:translate-x-0.5 transition-transform" />
                </Link>
              </div>
            </div>
          </div>

        </div>
      </div>
    </section>
  );
};

export default FAQSection;
