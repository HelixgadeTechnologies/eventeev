"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { Link } from "@/i18n/routing";
import { useAuth } from "@/context/AuthContext";
import { profileService } from "@/lib/services/profile.service";
import { toast } from "sonner";
import {
  Search,
  ChevronDown,
  Mail,
  MessageCircle,
  Send,
  Loader2,
  Ticket,
  QrCode,
  Sparkles,
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  ArrowRight,
} from "lucide-react";

type FaqCategory =
  | "All"
  | "Getting Started"
  | "Ticketing"
  | "Attendees & Check-in"
  | "Live Features"
  | "Account & Billing";

interface FaqItem {
  category: Exclude<FaqCategory, "All">;
  question: string;
  answer: string;
}

const CATEGORIES: FaqCategory[] = [
  "All",
  "Getting Started",
  "Ticketing",
  "Attendees & Check-in",
  "Live Features",
  "Account & Billing",
];

const FAQS: FaqItem[] = [
  {
    category: "Getting Started",
    question: "How do I create and publish my first event?",
    answer:
      "Click 'Create New Event' from your Dashboard or Events page, fill in your event title, schedule, venue or online link, and banner image. You can save it as a draft at any time or publish immediately to get a shareable registration link.",
  },
  {
    category: "Getting Started",
    question: "Can I invite teammates to help manage an event?",
    answer:
      "Yes. You can add workspace teammates under Profile → Teams, or assign event-specific Managers and Monitors under your event's Settings → Collaborators page.",
  },
  {
    category: "Ticketing",
    question: "What ticket types does Eventeev support?",
    answer:
      "Eventeev supports Free tickets, Paid tickets (powered by Paystack), and Donated tickets with custom pricing tiers, quantities, and sales windows.",
  },
  {
    category: "Ticketing",
    question: "How do attendees receive their tickets after registering?",
    answer:
      "Once registration or payment is confirmed, attendees receive their confirmation details along with a unique QR code that can be scanned on event day.",
  },
  {
    category: "Attendees & Check-in",
    question: "How does QR code check-in work?",
    answer:
      "Open your event's Check-in page and launch the built-in QR Scanner using your device camera. Scanning an attendee's ticket immediately verifies and marks them as checked in on your live dashboard.",
  },
  {
    category: "Attendees & Check-in",
    question: "Can I export my attendee list?",
    answer:
      "Yes. Visit Profile → Data Export to download your event records in JSON or your complete attendee registries (names, emails, statuses, and check-in timestamps) in CSV format.",
  },
  {
    category: "Live Features",
    question: "How do I enable Live Chat, Polls, and Quiz Games?",
    answer:
      "Each event includes Chat Room, Live Polls, Networking, and interactive Quiz & Spinning Wheel games in the event sidebar. You can customize chat moderation rules, link blocking, and file sharing under Settings → Chat.",
  },
  {
    category: "Live Features",
    question: "How do I host a live Quiz Game during my event?",
    answer:
      "Go to your event's Games section, create or clone a quiz, and launch a live session to get a join PIN. Display the projector view on the big screen while attendees join from their phones.",
  },
  {
    category: "Account & Billing",
    question: "Is Eventeev free to use?",
    answer:
      "Yes, Eventeev offers a Starter plan that is free for running smaller events. As your events grow, you can upgrade to Pro or Enterprise plans for higher capacity and advanced capabilities.",
  },
  {
    category: "Account & Billing",
    question: "I signed up with Google — how do I set a password?",
    answer:
      "Open Profile → Security. Google-only accounts will see a 'Send Set-Password Link' option that emails you a secure setup link so you can log in with either Google or email and password.",
  },
];

const QUICK_TOPICS: Array<{
  title: string;
  description: string;
  category: FaqCategory;
  icon: React.ReactNode;
}> = [
  {
    title: "Events & Ticketing",
    description: "Publishing events, paid/free tiers, and Paystack checkout.",
    category: "Ticketing",
    icon: <Ticket className="w-5 h-5 text-[#EB5017]" />,
  },
  {
    title: "Check-in & Attendees",
    description: "QR scanning, manual check-in, and CSV exports.",
    category: "Attendees & Check-in",
    icon: <QrCode className="w-5 h-5 text-[#EB5017]" />,
  },
  {
    title: "Live Chat & Games",
    description: "Chat moderation, polls, networking, and quiz sessions.",
    category: "Live Features",
    icon: <Sparkles className="w-5 h-5 text-[#EB5017]" />,
  },
];

export default function HelpCenterPage() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const targetTicketId = searchParams?.get("ticket");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<FaqCategory>("All");
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const [contactForm, setContactForm] = useState({
    name: "",
    email: "",
    subject: "General Question",
    message: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const [tickets, setTickets] = useState<any[]>([]);
  const [loadingTickets, setLoadingTickets] = useState(true);
  const [expandedTicketId, setExpandedTicketId] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [sendingReplyId, setSendingReplyId] = useState<string | null>(null);

  const loadMyTickets = useCallback(async () => {
    setLoadingTickets(true);
    const { data } = await profileService.getMySupportTickets();
    const list = data || [];
    setTickets(list);
    if (targetTicketId && list.some((t: any) => (t._id || t.id) === targetTicketId)) {
      setExpandedTicketId(targetTicketId);
      setTimeout(() => {
        document
          .getElementById(`support-ticket-${targetTicketId}`)
          ?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 150);
    }
    setLoadingTickets(false);
  }, [targetTicketId]);

  useEffect(() => {
    loadMyTickets();
  }, [loadMyTickets]);

  useEffect(() => {
    if (user) {
      const fullName = `${user.firstName || ""} ${user.lastName || ""}`.trim();
      setContactForm((prev) => ({
        ...prev,
        name: prev.name || fullName,
        email: prev.email || user.email || "",
      }));
    }
  }, [user]);

  const filteredFaqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return FAQS.filter((item) => {
      const matchesCat =
        activeCategory === "All" || item.category === activeCategory;
      const matchesQuery =
        !q ||
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [searchQuery, activeCategory]);

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !contactForm.name.trim() ||
      !contactForm.email.trim() ||
      !contactForm.subject.trim() ||
      !contactForm.message.trim()
    ) {
      toast.error("Please fill in all fields before sending.");
      return;
    }

    setIsSubmitting(true);
    const { error } = await profileService.submitSupportContact({
      name: contactForm.name.trim(),
      email: contactForm.email.trim(),
      subject: contactForm.subject.trim(),
      message: contactForm.message.trim(),
    });
    setIsSubmitting(false);

    if (error) {
      toast.error(error.message || "Could not send message. Please try again.");
      return;
    }

    setSubmitted(true);
    setContactForm((prev) => ({ ...prev, message: "" }));
    toast.success("Your message has been sent to our support team!");
    loadMyTickets();
  };

  const handleTicketReply = async (e: React.FormEvent, ticketId: string) => {
    e.preventDefault();
    const text = (replyDrafts[ticketId] || "").trim();
    if (!text) return;

    setSendingReplyId(ticketId);
    const { data, error } = await profileService.replyToSupportTicket(ticketId, text);
    setSendingReplyId(null);

    if (error) {
      toast.error(error.message || "Failed to send follow-up reply");
      return;
    }

    setReplyDrafts((prev) => ({ ...prev, [ticketId]: "" }));
    if (data?.ticket) {
      setTickets((prev) =>
        prev.map((t) => ((t._id || t.id) === ticketId ? data.ticket : t))
      );
    } else {
      loadMyTickets();
    }
    toast.success("Follow-up sent to support!");
  };

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-12 font-sans">
      {/* Hero Banner */}
      <section className="bg-gradient-to-r from-[#1B1818] via-[#2D2828] to-[#1B1818] text-white p-8 md:p-10 rounded-[28px] shadow-lg relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(235,80,23,0.22),transparent_50%)]" />
        <div className="relative z-10 max-w-2xl space-y-4">
          <div className="inline-flex items-center gap-2 text-[#EB5017] font-black text-xs uppercase tracking-widest">
            <HelpCircle className="w-4 h-4" />
            <span>Help Center</span>
          </div>
          <h1 className="text-3xl md:text-4xl font-black tracking-tight">
            How can we help you today?
          </h1>
          <p className="text-gray-300 text-sm leading-relaxed">
            Search guides for creating events, managing tickets, running live
            quizzes, or reach our support team directly.
          </p>

          <div className="relative pt-2">
            <Search className="w-4 h-4 text-gray-400 absolute left-4 top-[calc(50%+4px)] -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setOpenIndex(0);
              }}
              placeholder="Search FAQs (e.g. tickets, QR check-in, chat, password)..."
              className="w-full h-12 pl-11 pr-4 rounded-xl bg-white text-[#1B1818] text-sm font-medium placeholder:text-gray-400 outline-none focus:ring-2 focus:ring-[#EB5017]"
            />
          </div>
        </div>
      </section>

      {/* Quick Topics */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {QUICK_TOPICS.map((topic) => {
          const isSelected = activeCategory === topic.category;
          return (
            <button
              key={topic.title}
              type="button"
              onClick={() => {
                setActiveCategory(topic.category);
                setOpenIndex(0);
              }}
              className={`text-left p-6 rounded-2xl border transition-all duration-200 flex items-start gap-4 cursor-pointer ${
                isSelected
                  ? "bg-[#FFF8F2] border-[#EB5017] shadow-sm"
                  : "bg-white border-[#E4E7EC] hover:border-[#EB5017]/40 hover:shadow-sm"
              }`}
            >
              <div className="w-11 h-11 rounded-xl bg-[#FFECE5] flex items-center justify-center shrink-0">
                {topic.icon}
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-[#1D2739]">
                  {topic.title}
                </h3>
                <p className="text-xs text-[#667185] leading-relaxed">
                  {topic.description}
                </p>
              </div>
            </button>
          );
        })}
      </section>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: FAQs */}
        <div className="lg:col-span-7 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-black text-[#1D2739] tracking-tight">
                Frequently Asked Questions
              </h2>
              <p className="text-xs text-[#667185] mt-0.5">
                {filteredFaqs.length} article
                {filteredFaqs.length === 1 ? "" : "s"} available
              </p>
            </div>
          </div>

          {/* Category Pills */}
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setActiveCategory(cat);
                  setOpenIndex(0);
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  activeCategory === cat
                    ? "bg-[#EB5017] text-white"
                    : "bg-white border border-[#E4E7EC] text-[#475367] hover:bg-gray-50"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Accordion */}
          <div className="bg-white border border-[#E4E7EC] rounded-2xl shadow-sm divide-y divide-[#F0F2F5] overflow-hidden">
            {filteredFaqs.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <p className="text-sm font-bold text-[#1D2739]">
                  No matching answers found
                </p>
                <p className="text-xs text-[#667185]">
                  Try a different keyword or send us a message using the form on
                  the right.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setActiveCategory("All");
                  }}
                  className="mt-2 text-xs font-semibold text-[#EB5017] hover:underline"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              filteredFaqs.map((faq, idx) => {
                const isOpen = openIndex === idx;
                return (
                  <div key={faq.question} className="p-5 md:p-6">
                    <button
                      type="button"
                      onClick={() => setOpenIndex(isOpen ? null : idx)}
                      className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                    >
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#EB5017]">
                          {faq.category}
                        </span>
                        <h3 className="text-sm md:text-base font-bold text-[#1D2739]">
                          {faq.question}
                        </h3>
                      </div>
                      <ChevronDown
                        className={`w-5 h-5 text-[#667185] shrink-0 transition-transform duration-200 ${
                          isOpen ? "rotate-180 text-[#EB5017]" : ""
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="mt-3 text-sm text-[#475367] leading-relaxed">
                        {faq.answer}
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Helpful Shortcuts */}
          <div className="bg-white border border-[#E4E7EC] rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-[#1D2739]">
                Looking for plans or account settings?
              </h3>
              <p className="text-xs text-[#667185] mt-0.5">
                Compare Eventeev tiers or update your organizer profile.
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <Link
                href="/pricing"
                className="px-4 py-2 rounded-lg text-xs font-semibold border border-[#D0D5DD] text-[#344054] hover:bg-gray-50 transition-colors"
              >
                View Pricing
              </Link>
              <Link
                href="/profile"
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#1B1818] text-white hover:bg-black transition-colors inline-flex items-center gap-1.5"
              >
                Profile Settings
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* Right: Contact Form & Direct Channels */}
        <div className="lg:col-span-5 space-y-6">
          {/* Support Form */}
          <div className="bg-white border border-[#E4E7EC] rounded-2xl p-6 md:p-7 shadow-sm space-y-5">
            <div>
              <h2 className="text-lg font-black text-[#1D2739]">
                Send Us a Message
              </h2>
              <p className="text-xs text-[#667185] mt-0.5">
                Can&apos;t find what you need? Our team replies directly to your
                email.
              </p>
            </div>

            {submitted ? (
              <div className="bg-green-50 border border-green-200 rounded-xl p-5 text-center space-y-3">
                <CheckCircle2 className="w-8 h-8 text-green-600 mx-auto" />
                <div>
                  <h3 className="text-sm font-bold text-green-900">
                    Inquiry Received
                  </h3>
                  <p className="text-xs text-green-700 mt-1">
                    We sent a confirmation to {contactForm.email} and will get
                    back to you shortly.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSubmitted(false)}
                  className="text-xs font-semibold text-[#EB5017] hover:underline"
                >
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={handleContactSubmit} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#344054]">
                    Your Name
                  </label>
                  <input
                    type="text"
                    required
                    value={contactForm.name}
                    onChange={(e) =>
                      setContactForm((p) => ({ ...p, name: e.target.value }))
                    }
                    placeholder="Your full name"
                    className="w-full h-10 px-3 text-sm border border-[#D0D5DD] rounded-lg outline-none focus:border-[#EB5017] focus:ring-2 focus:ring-[#EB5017]/20"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#344054]">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={contactForm.email}
                    onChange={(e) =>
                      setContactForm((p) => ({ ...p, email: e.target.value }))
                    }
                    placeholder="you@example.com"
                    className="w-full h-10 px-3 text-sm border border-[#D0D5DD] rounded-lg outline-none focus:border-[#EB5017] focus:ring-2 focus:ring-[#EB5017]/20"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#344054]">
                    Topic
                  </label>
                  <select
                    value={contactForm.subject}
                    onChange={(e) =>
                      setContactForm((p) => ({ ...p, subject: e.target.value }))
                    }
                    className="w-full h-10 px-3 text-sm border border-[#D0D5DD] rounded-lg bg-white outline-none focus:border-[#EB5017]"
                  >
                    <option value="General Question">General Question</option>
                    <option value="Ticketing & Payments">
                      Ticketing &amp; Payments
                    </option>
                    <option value="Check-in & Attendees">
                      Check-in &amp; Attendees
                    </option>
                    <option value="Live Chat & Quiz Games">
                      Live Chat &amp; Quiz Games
                    </option>
                    <option value="Account & Billing">Account &amp; Billing</option>
                    <option value="Bug Report">Bug Report</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#344054]">
                    Message
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={contactForm.message}
                    onChange={(e) =>
                      setContactForm((p) => ({ ...p, message: e.target.value }))
                    }
                    placeholder="Tell us how we can help..."
                    className="w-full p-3 text-sm border border-[#D0D5DD] rounded-lg outline-none focus:border-[#EB5017] focus:ring-2 focus:ring-[#EB5017]/20 resize-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full h-11 rounded-xl bg-[#EB5017] hover:bg-[#d64815] text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  {isSubmitting ? "Sending..." : "Send Support Message"}
                </button>
              </form>
            )}
          </div>

          {/* Direct Channels */}
          <div className="bg-white border border-[#E4E7EC] rounded-2xl p-6 shadow-sm space-y-4">
            <h3 className="text-sm font-black text-[#1D2739] uppercase tracking-wider">
              Direct Channels
            </h3>
            <div className="space-y-3">
              <a
                href="https://wa.me/2347032951044"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between p-3.5 rounded-xl border border-[#F0F2F5] hover:border-[#EB5017]/30 hover:bg-[#FFF8F2] transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#E7F6EC] text-[#0FAF94] flex items-center justify-center">
                    <MessageCircle className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#1D2739]">
                      WhatsApp Support
                    </p>
                    <p className="text-[11px] text-[#667185]">+234 703 295 1044</p>
                  </div>
                </div>
                <ExternalLink className="w-4 h-4 text-gray-400" />
              </a>

              <a
                href="mailto:weareeventeev@gmail.com"
                className="flex items-center justify-between p-3.5 rounded-xl border border-[#F0F2F5] hover:border-[#EB5017]/30 hover:bg-[#FFF8F2] transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#FFECE5] text-[#EB5017] flex items-center justify-center">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#1D2739]">Email Us</p>
                    <p className="text-[11px] text-[#667185]">
                      weareeventeev@gmail.com
                    </p>
                  </div>
                </div>
                <ExternalLink className="w-4 h-4 text-gray-400" />
              </a>
            </div>

            <div className="pt-2 border-t border-[#F0F2F5] flex items-center justify-between text-xs text-[#667185]">
              <span>Follow @weareeventeev</span>
              <div className="flex items-center gap-3 font-semibold text-[#1D2739]">
                <a
                  href="https://instagram.com/weareeventeev"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#EB5017]"
                >
                  Instagram
                </a>
                <a
                  href="https://x.com/weareeventeev"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#EB5017]"
                >
                  X
                </a>
                <a
                  href="https://linkedin.com/company/weareeventeev"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#EB5017]"
                >
                  LinkedIn
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* My Support Tickets & Admin Replies */}
      <section className="bg-white border border-[#E4E7EC] rounded-2xl shadow-sm overflow-hidden">
        <div className="p-6 border-b border-[#F0F2F5] flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-black text-[#1D2739]">
              My Support Tickets
            </h2>
            <p className="text-xs text-[#667185] mt-0.5">
              Track your inquiries and read responses from the Eventeev admin team.
            </p>
          </div>
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-gray-100 text-[#475367]">
            {tickets.length} ticket{tickets.length === 1 ? "" : "s"}
          </span>
        </div>

        {loadingTickets ? (
          <div className="p-10 flex items-center justify-center">
            <Loader2 className="w-6 h-6 text-[#EB5017] animate-spin" />
          </div>
        ) : tickets.length === 0 ? (
          <div className="p-10 text-center space-y-1">
            <p className="text-sm font-bold text-[#1D2739]">
              No support tickets yet
            </p>
            <p className="text-xs text-[#667185]">
              Messages you send using the form above will appear here along with
              admin replies.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#F0F2F5]">
            {tickets.map((ticket) => {
              const id = ticket._id || ticket.id;
              const refCode = String(id).slice(-6).toUpperCase();
              const isExpanded = expandedTicketId === id;
              const replies = Array.isArray(ticket.replies) ? ticket.replies : [];
              const statusStyle =
                ticket.status === "resolved"
                  ? "bg-green-50 border-green-200 text-green-700"
                  : ticket.status === "in_progress"
                  ? "bg-blue-50 border-blue-200 text-blue-700"
                  : "bg-amber-50 border-amber-200 text-amber-700";

              return (
                <div
                  key={id}
                  id={`support-ticket-${id}`}
                  className="p-5 md:p-6 space-y-4"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedTicketId(isExpanded ? null : id)}
                    className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] font-black text-[#EB5017] uppercase tracking-wider">
                          #{refCode}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase ${statusStyle}`}
                        >
                          {String(ticket.status || "open").replace("_", " ")}
                        </span>
                        {replies.length > 0 && (
                          <span className="text-[11px] font-semibold text-[#667185]">
                            {replies.length} repl{replies.length === 1 ? "y" : "ies"}
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-bold text-[#1D2739]">
                        {ticket.subject}
                      </h3>
                      <p className="text-xs text-[#667185] line-clamp-1">
                        {ticket.message}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs text-[#667185]">
                        {ticket.updatedAt
                          ? new Date(ticket.updatedAt).toLocaleDateString()
                          : ""}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#667185] transition-transform ${
                          isExpanded ? "rotate-180 text-[#EB5017]" : ""
                        }`}
                      />
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="pt-3 border-t border-[#F0F2F5] space-y-3">
                      {!(
                        replies[0]?.senderRole === "admin" &&
                        replies[0]?.message === ticket.message
                      ) && (
                        <div className="p-3.5 rounded-xl bg-gray-50 border border-[#F0F2F5] space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-bold text-[#1D2739]">
                              You ({ticket.name})
                            </span>
                            <span className="text-[#667185]">
                              {ticket.createdAt
                                ? new Date(ticket.createdAt).toLocaleString()
                                : ""}
                            </span>
                          </div>
                          <p className="text-xs text-[#344054] whitespace-pre-wrap leading-relaxed">
                            {ticket.message}
                          </p>
                        </div>
                      )}

                      {replies.map((rep: any, idx: number) => {
                        const isAdmin = rep.senderRole === "admin";
                        return (
                          <div
                            key={rep._id || idx}
                            className={`p-3.5 rounded-xl border space-y-1 ${
                              isAdmin
                                ? "bg-[#FFF8F2] border-[#FFD9B3]"
                                : "bg-gray-50 border-[#F0F2F5]"
                            }`}
                          >
                            <div className="flex items-center justify-between text-[11px]">
                              <span
                                className={`font-bold ${
                                  isAdmin ? "text-[#EB5017]" : "text-[#1D2739]"
                                }`}
                              >
                                {rep.senderName || (isAdmin ? "Eventeev Support" : "You")}
                                {isAdmin && " · Admin"}
                              </span>
                              <span className="text-[#667185]">
                                {rep.createdAt
                                  ? new Date(rep.createdAt).toLocaleString()
                                  : ""}
                              </span>
                            </div>
                            <p className="text-xs text-[#344054] whitespace-pre-wrap leading-relaxed">
                              {rep.message}
                            </p>
                          </div>
                        );
                      })}

                      <form
                        onSubmit={(e) => handleTicketReply(e, id)}
                        className="flex gap-2 pt-1"
                      >
                        <input
                          type="text"
                          value={replyDrafts[id] || ""}
                          onChange={(e) =>
                            setReplyDrafts((prev) => ({
                              ...prev,
                              [id]: e.target.value,
                            }))
                          }
                          placeholder="Write a follow-up reply..."
                          className="flex-1 h-10 px-3 text-xs border border-[#D0D5DD] rounded-lg outline-none focus:border-[#EB5017]"
                        />
                        <button
                          type="submit"
                          disabled={
                            sendingReplyId === id || !(replyDrafts[id] || "").trim()
                          }
                          className="h-10 px-4 rounded-lg bg-[#EB5017] hover:bg-[#d64815] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                        >
                          {sendingReplyId === id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Send className="w-3.5 h-3.5" />
                          )}
                          Reply
                        </button>
                      </form>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
