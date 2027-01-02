"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Link } from "@/i18n/routing";
import { profileService } from "@/lib/services/profile.service";
import { HelpCircle, MessageSquareText } from "lucide-react";

export default function HelpLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const cleanPath = (pathname || "").replace(/^\/[a-zA-Z]{2,3}(?=\/|$)/, "");
  const isConversations = cleanPath.startsWith("/help/conversations");

  const [unreadCount, setUnreadCount] = useState(0);
  const [totalTickets, setTotalTickets] = useState(0);

  useEffect(() => {
    let active = true;
    profileService.getMySupportTickets().then(({ data }) => {
      if (!active || !Array.isArray(data)) return;
      setTotalTickets(data.length);
      setUnreadCount(data.filter((t: any) => Boolean(t.unreadByUser)).length);
    });
    return () => {
      active = false;
    };
  }, [pathname]);

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12 font-sans">
      {/* Help Section Tabs */}
      <div className="bg-white border border-[#E4E7EC] rounded-2xl p-1.5 shadow-sm inline-flex items-center gap-1.5">
        <Link
          href="/help"
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-all ${
            !isConversations
              ? "bg-[#1B1818] text-white shadow-sm"
              : "text-[#667185] hover:text-[#1D2739] hover:bg-gray-50"
          }`}
        >
          <HelpCircle className="w-4 h-4" />
          <span>Help Center</span>
        </Link>

        <Link
          href="/help/conversations"
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-all ${
            isConversations
              ? "bg-[#EB5017] text-white shadow-sm"
              : "text-[#667185] hover:text-[#1D2739] hover:bg-gray-50"
          }`}
        >
          <MessageSquareText className="w-4 h-4" />
          <span>Admin Conversations</span>
          {unreadCount > 0 ? (
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                isConversations
                  ? "bg-white text-[#EB5017]"
                  : "bg-[#EB5017] text-white"
              }`}
            >
              {unreadCount} new
            </span>
          ) : totalTickets > 0 ? (
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                isConversations
                  ? "bg-white/20 text-white"
                  : "bg-gray-100 text-[#475367]"
              }`}
            >
              {totalTickets}
            </span>
          ) : null}
        </Link>
      </div>

      {children}
    </div>
  );
}
