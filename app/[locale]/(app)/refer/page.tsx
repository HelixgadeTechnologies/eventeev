"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/context/AuthContext";
import { profileService } from "@/lib/services/profile.service";
import { toast } from "sonner";
import {
  Gift,
  Copy,
  Check,
  Share2,
  Users,
  UserCheck,
  Mail,
  Send,
  Loader2,
  Sparkles,
  Link2,
  CheckCircle2,
} from "lucide-react";

interface ReferredUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  isVerified: boolean;
  joinedAt: string;
}

export default function ReferPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [referralCode, setReferralCode] = useState("");
  const [totalReferred, setTotalReferred] = useState(0);
  const [verifiedReferred, setVerifiedReferred] = useState(0);
  const [referrals, setReferrals] = useState<ReferredUser[]>([]);

  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [sendingInvite, setSendingInvite] = useState(false);

  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://app.eventeev.com";

  const referralUrl = referralCode
    ? `${origin}/en/sign-up?ref=${encodeURIComponent(referralCode)}`
    : "";

  const loadReferrals = useCallback(async () => {
    setLoading(true);
    const { data, error } = await profileService.getReferrals();
    if (!error && data) {
      setReferralCode(data.referralCode || "");
      setTotalReferred(data.totalReferred || 0);
      setVerifiedReferred(data.verifiedReferred || 0);
      setReferrals(Array.isArray(data.referrals) ? data.referrals : []);
    } else if (user) {
      // Fallback code display if backend referral route is not yet deployed
      const uid = String(user.id || user._id || "");
      if (uid) {
        setReferralCode(`EV-${uid.slice(-6).toUpperCase()}`);
      }
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    loadReferrals();
  }, [loadReferrals]);

  const copyToClipboard = async (text: string, type: "link" | "code") => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      if (type === "link") {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2000);
      } else {
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 2000);
      }
      toast.success(
        type === "link" ? "Referral link copied!" : "Referral code copied!"
      );
    } catch {
      toast.error("Failed to copy to clipboard");
    }
  };

  const shareText = `Plan and host unforgettable events on Eventeev! Sign up with my referral link: ${referralUrl}`;

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = inviteEmail.trim();
    if (!cleanEmail) return;

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      toast.error("Please enter a valid email address");
      return;
    }

    setSendingInvite(true);
    const { data, error } = await profileService.sendReferralInvite(
      cleanEmail,
      inviteName.trim() || undefined
    );
    setSendingInvite(false);

    if (error) {
      toast.error(error.message || "Failed to send invitation email");
      return;
    }

    setInviteEmail("");
    setInviteName("");
    toast.success(data?.message || `Invitation sent to ${cleanEmail}!`);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-12 font-sans">
      {/* Hero Banner */}
      <section className="bg-gradient-to-r from-[#1B1818] via-[#2D2828] to-[#1B1818] text-white p-8 md:p-10 rounded-[28px] shadow-lg relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(235,80,23,0.25),transparent_50%)]" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-[#EB5017] font-black text-xs uppercase tracking-widest">
              <Gift className="w-4 h-4" />
              <span>Refer Family &amp; Friends</span>
            </div>
            <h1 className="text-3xl md:text-4xl font-black tracking-tight">
              Share Eventeev with your network
            </h1>
            <p className="text-gray-300 text-sm leading-relaxed">
              Know someone organizing a conference, meetup, wedding, or concert?
              Share your personal referral link so they can launch their event
              in minutes.
            </p>
          </div>
          {referralCode && (
            <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-4 sm:p-5 shrink-0 flex items-center gap-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-gray-300">
                  Your Code
                </p>
                <p className="text-xl font-black tracking-wider text-white mt-0.5">
                  {referralCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => copyToClipboard(referralCode, "code")}
                className="h-10 px-4 rounded-xl bg-[#EB5017] hover:bg-[#d64815] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {copiedCode ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedCode ? "Copied" : "Copy"}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Live Stats Row */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white border border-[#E4E7EC] rounded-2xl p-6 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-[#667185] uppercase tracking-wider">
              Total Referrals
            </p>
            <p className="text-3xl font-black text-[#1D2739] mt-1">
              {loading ? "—" : totalReferred}
            </p>
            <p className="text-xs text-[#667185] mt-1">
              People signed up via your link
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#FFECE5] text-[#EB5017] flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-[#E4E7EC] rounded-2xl p-6 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-[#667185] uppercase tracking-wider">
              Verified Accounts
            </p>
            <p className="text-3xl font-black text-[#1D2739] mt-1">
              {loading ? "—" : verifiedReferred}
            </p>
            <p className="text-xs text-[#667185] mt-1">
              Completed email verification
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#E7F6EC] text-[#0FAF94] flex items-center justify-center">
            <UserCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-[#E4E7EC] rounded-2xl p-6 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-[#667185] uppercase tracking-wider">
              Referral Status
            </p>
            <p className="text-xl font-black text-[#1D2739] mt-1.5">Active</p>
            <p className="text-xs text-[#667185] mt-1">
              Link never expires
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#E3EFFC] text-[#3182CE] flex items-center justify-center">
            <Sparkles className="w-5 h-5" />
          </div>
        </div>
      </section>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Share Link, How It Works, Referrals List */}
        <div className="lg:col-span-7 space-y-6">
          {/* Copy & Share Card */}
          <div className="bg-white border border-[#E4E7EC] rounded-2xl p-6 md:p-7 shadow-sm space-y-5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#FFECE5] text-[#EB5017] flex items-center justify-center">
                <Link2 className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-black text-[#1D2739]">
                  Your Personal Referral Link
                </h2>
                <p className="text-xs text-[#667185]">
                  Copy and share this link anywhere — sign-ups are tracked
                  automatically.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                readOnly
                value={loading ? "Generating your link..." : referralUrl}
                className="flex-1 h-11 px-3.5 text-xs sm:text-sm font-medium text-[#344054] bg-gray-50 border border-[#D0D5DD] rounded-xl outline-none select-all"
              />
              <button
                type="button"
                disabled={!referralUrl}
                onClick={() => copyToClipboard(referralUrl, "link")}
                className="h-11 px-5 rounded-xl bg-[#EB5017] hover:bg-[#d64815] text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 shrink-0 cursor-pointer"
              >
                {copiedLink ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                {copiedLink ? "Link Copied!" : "Copy Link"}
              </button>
            </div>

            {/* Social Share Row */}
            <div className="pt-2 border-t border-[#F0F2F5] flex flex-wrap items-center gap-2.5">
              <span className="text-xs font-semibold text-[#667185] inline-flex items-center gap-1.5 mr-1">
                <Share2 className="w-3.5 h-3.5" /> Share via:
              </span>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#E7F6EC] text-[#0F7B5F] hover:bg-[#d5f0de] transition-colors"
              >
                WhatsApp
              </a>
              <a
                href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(
                  shareText
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-gray-100 text-[#1B1818] hover:bg-gray-200 transition-colors"
              >
                X (Twitter)
              </a>
              <a
                href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(
                  referralUrl
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#E3EFFC] text-[#1E5BB8] hover:bg-[#cfe3fa] transition-colors"
              >
                LinkedIn
              </a>
              <a
                href={`mailto:?subject=${encodeURIComponent(
                  "Join me on Eventeev"
                )}&body=${encodeURIComponent(shareText)}`}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#FFECE5] text-[#EB5017] hover:bg-[#ffdfd3] transition-colors"
              >
                Email
              </a>
            </div>
          </div>

          {/* How It Works */}
          <div className="bg-white border border-[#E4E7EC] rounded-2xl p-6 md:p-7 shadow-sm space-y-5">
            <h2 className="text-base font-black text-[#1D2739]">How It Works</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                {
                  step: "01",
                  title: "Share Your Link",
                  desc: "Send your unique link or email invite to friends, family, or fellow organizers.",
                },
                {
                  step: "02",
                  title: "They Sign Up",
                  desc: "Your invitees create and verify their Eventeev organizer account using your link.",
                },
                {
                  step: "03",
                  title: "Track Live",
                  desc: "Every sign-up linked to your referral code appears automatically below.",
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="p-4 rounded-xl bg-gray-50 border border-[#F0F2F5] space-y-2"
                >
                  <span className="text-[11px] font-black text-[#EB5017] tracking-widest">
                    STEP {item.step}
                  </span>
                  <h3 className="text-sm font-bold text-[#1D2739]">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#667185] leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Referrals List */}
          <div className="bg-white border border-[#E4E7EC] rounded-2xl shadow-sm overflow-hidden">
            <div className="p-6 border-b border-[#F0F2F5]">
              <h2 className="text-base font-black text-[#1D2739]">
                Your Referrals
              </h2>
              <p className="text-xs text-[#667185] mt-0.5">
                Organizers who signed up using your referral code.
              </p>
            </div>

            {loading ? (
              <div className="p-12 flex items-center justify-center">
                <Loader2 className="w-7 h-7 text-[#EB5017] animate-spin" />
              </div>
            ) : referrals.length === 0 ? (
              <div className="p-12 text-center space-y-2">
                <div className="w-12 h-12 rounded-2xl bg-[#FFECE5] text-[#EB5017] flex items-center justify-center mx-auto mb-3">
                  <Users className="w-5 h-5" />
                </div>
                <p className="text-sm font-bold text-[#1D2739]">
                  No referrals yet
                </p>
                <p className="text-xs text-[#667185] max-w-xs mx-auto">
                  Share your link above or send an email invite on the right to
                  get your first referral.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#F0F2F5]">
                {referrals.map((ref) => {
                  const displayName =
                    `${ref.firstName || ""} ${ref.lastName || ""}`.trim() ||
                    ref.email;
                  return (
                    <div
                      key={ref.id}
                      className="p-4 md:p-5 flex items-center justify-between gap-4 hover:bg-gray-50/60 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-[#FFECE5] text-[#EB5017] font-bold text-sm flex items-center justify-center shrink-0">
                          {displayName.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#1D2739] truncate">
                            {displayName}
                          </p>
                          <p className="text-xs text-[#667185] truncate">
                            {ref.email}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span
                          className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border uppercase tracking-wide ${
                            ref.isVerified
                              ? "bg-green-50 border-green-200 text-green-700"
                              : "bg-amber-50 border-amber-200 text-amber-700"
                          }`}
                        >
                          {ref.isVerified ? "Verified" : "Pending"}
                        </span>
                        <span className="text-xs text-[#667185] hidden sm:inline">
                          {ref.joinedAt
                            ? new Date(ref.joinedAt).toLocaleDateString()
                            : ""}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Invite by Email + Highlights */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-[#E4E7EC] rounded-2xl p-6 md:p-7 shadow-sm space-y-5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#FFECE5] text-[#EB5017] flex items-center justify-center">
                <Mail className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-black text-[#1D2739]">
                  Invite by Email
                </h2>
                <p className="text-xs text-[#667185]">
                  We&apos;ll send a branded invite with your referral link.
                </p>
              </div>
            </div>

            <form onSubmit={handleSendInvite} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#344054]">
                  Friend&apos;s Name (optional)
                </label>
                <input
                  type="text"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="e.g. Ada"
                  className="w-full h-10 px-3 text-sm border border-[#D0D5DD] rounded-lg outline-none focus:border-[#EB5017] focus:ring-2 focus:ring-[#EB5017]/20"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#344054]">
                  Friend&apos;s Email Address
                </label>
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="friend@example.com"
                  className="w-full h-10 px-3 text-sm border border-[#D0D5DD] rounded-lg outline-none focus:border-[#EB5017] focus:ring-2 focus:ring-[#EB5017]/20"
                />
              </div>

              <button
                type="submit"
                disabled={sendingInvite || !inviteEmail.trim()}
                className="w-full h-11 rounded-xl bg-[#EB5017] hover:bg-[#d64815] text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {sendingInvite ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                {sendingInvite ? "Sending Invite..." : "Send Invitation"}
              </button>
            </form>
          </div>

          <div className="bg-[#FFF8F2] border border-[#FFD9B3] rounded-2xl p-6 space-y-4">
            <h3 className="text-sm font-black text-[#1D2739]">
              What your friends get with Eventeev
            </h3>
            <ul className="space-y-2.5">
              {[
                "Free Starter tier to launch events in minutes",
                "Free, Paid (Paystack), and Donated ticket tiers",
                "Instant QR check-in and live attendance tracking",
                "Built-in live chat, polls, and interactive quiz games",
              ].map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2.5 text-xs font-medium text-[#475367]"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#EB5017] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
