"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { Link } from "@/i18n/routing";
import { profileService } from "@/lib/services/profile.service";
import { toast } from "sonner";
import {
  Search,
  Send,
  Loader2,
  MessageSquareText,
  Plus,
  Clock,
  CheckCircle2,
  AlertCircle,
  Inbox,
  ChevronDown,
  ChevronRight,
} from "lucide-react";

type StatusFilter = "all" | "open" | "in_progress" | "resolved";

const STATUS_TABS: Array<{ id: StatusFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "open", label: "Open" },
  { id: "in_progress", label: "In Progress" },
  { id: "resolved", label: "Resolved" },
];

export default function AdminConversationsPage() {
  const searchParams = useSearchParams();
  const targetTicketId = searchParams?.get("ticket");

  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});

  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);

  const threadEndRef = useRef<HTMLDivElement>(null);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    const { data, error } = await profileService.getMySupportTickets();
    if (error) {
      toast.error(error.message || "Failed to load conversations");
    }
    const list = Array.isArray(data) ? data : [];
    setTickets(list);

    if (targetTicketId && list.some((t: any) => (t._id || t.id) === targetTicketId)) {
      setSelectedId(targetTicketId);
    } else if (list.length > 0) {
      setSelectedId((prev) =>
        prev && list.some((t: any) => (t._id || t.id) === prev)
          ? prev
          : list[0]._id || list[0].id
      );
    }
    setLoading(false);
  }, [targetTicketId]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const selectedTicket = useMemo(
    () => tickets.find((t) => (t._id || t.id) === selectedId) || null,
    [tickets, selectedId]
  );

  // Mark selected ticket as read when opened
  useEffect(() => {
    if (!selectedTicket || !selectedTicket.unreadByUser) return;
    const id = selectedTicket._id || selectedTicket.id;
    profileService.markSupportTicketRead(id).then(({ error }) => {
      if (!error) {
        setTickets((prev) =>
          prev.map((t) =>
            (t._id || t.id) === id ? { ...t, unreadByUser: false } : t
          )
        );
      }
    });
  }, [selectedTicket]);

  // Filter tickets by status and search
  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tickets.filter((t) => {
      const matchesStatus =
        statusFilter === "all" || (t.status || "open") === statusFilter;
      const matchesQuery =
        !q ||
        (t.subject || "").toLowerCase().includes(q) ||
        (t.message || "").toLowerCase().includes(q) ||
        String(t._id || t.id || "").toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [tickets, statusFilter, searchQuery]);

  // Section conversations by reported issue (ticket.subject)
  const groupedByIssue = useMemo(() => {
    const groups = new Map<string, any[]>();
    filteredTickets.forEach((ticket) => {
      const issueName = (ticket.subject || "General Question").trim();
      if (!groups.has(issueName)) {
        groups.set(issueName, []);
      }
      groups.get(issueName)!.push(ticket);
    });
    return Array.from(groups.entries()).map(([issue, items]) => ({
      issue,
      items,
      unreadCount: items.filter((t) => Boolean(t.unreadByUser)).length,
    }));
  }, [filteredTickets]);

  const handleToggleSection = (issue: string) => {
    setCollapsedSections((prev) => ({ ...prev, [issue]: !prev[issue] }));
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !replyText.trim()) return;

    const id = selectedTicket._id || selectedTicket.id;
    const text = replyText.trim();
    setSendingReply(true);
    const { data, error } = await profileService.replyToSupportTicket(id, text);
    setSendingReply(false);

    if (error) {
      toast.error(error.message || "Failed to send reply");
      return;
    }

    setReplyText("");
    if (data?.ticket) {
      setTickets((prev) =>
        prev.map((t) => ((t._id || t.id) === id ? data.ticket : t))
      );
    } else {
      loadTickets();
    }
    toast.success("Reply sent to Eventeev Support");
    setTimeout(() => {
      threadEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 100);
  };

  const getStatusBadge = (status?: string) => {
    const normalized = status || "open";
    if (normalized === "resolved") {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase bg-green-50 border-green-200 text-green-700">
          <CheckCircle2 className="w-3 h-3" />
          Resolved
        </span>
      );
    }
    if (normalized === "in_progress") {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase bg-blue-50 border-blue-200 text-blue-700">
          <Clock className="w-3 h-3" />
          In Progress
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase bg-amber-50 border-amber-200 text-amber-700">
        <AlertCircle className="w-3 h-3" />
        Open
      </span>
    );
  };

  if (loading) {
    return (
      <div className="bg-white border border-[#E4E7EC] rounded-2xl p-16 flex flex-col items-center justify-center space-y-3 shadow-sm">
        <Loader2 className="w-8 h-8 text-[#EB5017] animate-spin" />
        <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">
          Loading Admin Conversations...
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="bg-gradient-to-r from-[#1B1818] via-[#2D2828] to-[#1B1818] text-white p-6 md:p-8 rounded-[24px] shadow-md relative overflow-hidden flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(235,80,23,0.22),transparent_50%)]" />
        <div className="relative z-10 space-y-1">
          <div className="inline-flex items-center gap-2 text-[#EB5017] font-black text-[11px] uppercase tracking-widest">
            <MessageSquareText className="w-3.5 h-3.5" />
            <span>Support Inbox</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-black tracking-tight">
            Admin Conversations
          </h1>
          <p className="text-xs sm:text-sm text-gray-300">
            All support threads grouped by the issue reported. Select any
            conversation to view replies or respond.
          </p>
        </div>
        <Link
          href="/help#contact-support"
          className="relative z-10 h-10 px-4 rounded-xl bg-[#EB5017] hover:bg-[#d64815] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Report New Issue
        </Link>
      </section>

      {tickets.length === 0 ? (
        <div className="bg-white border border-[#E4E7EC] rounded-2xl p-16 text-center space-y-4 shadow-sm">
          <div className="w-16 h-16 rounded-2xl bg-[#FFECE5] text-[#EB5017] flex items-center justify-center mx-auto">
            <Inbox className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-black text-[#1D2739]">
              No conversations with Admin yet
            </h2>
            <p className="text-xs text-[#667185] max-w-sm mx-auto">
              When you report an issue from the Help Center or when an Eventeev
              admin messages you directly, it will appear here grouped by issue.
            </p>
          </div>
          <Link
            href="/help#contact-support"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#EB5017] hover:bg-[#d64815] text-white text-xs font-bold transition-colors"
          >
            <Plus className="w-4 h-4" />
            Send a Message to Support
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Pane: Sectioned by Reported Issue */}
          <div className="lg:col-span-5 bg-white border border-[#E4E7EC] rounded-2xl shadow-sm overflow-hidden flex flex-col max-h-[720px]">
            {/* Search & Status Filters */}
            <div className="p-4 border-b border-[#F0F2F5] space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by issue, message, or #ref..."
                  className="w-full h-9 pl-9 pr-3 text-xs border border-[#D0D5DD] rounded-lg outline-none focus:border-[#EB5017]"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {STATUS_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                      statusFilter === tab.id
                        ? "bg-[#1B1818] text-white"
                        : "bg-gray-100 text-[#475367] hover:bg-gray-200"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Grouped Issue Sections */}
            <div className="flex-1 overflow-y-auto divide-y divide-[#F0F2F5]">
              {groupedByIssue.length === 0 ? (
                <div className="p-10 text-center text-xs text-[#667185]">
                  No conversations match your filter.
                </div>
              ) : (
                groupedByIssue.map((group) => {
                  const isCollapsed = Boolean(collapsedSections[group.issue]);
                  return (
                    <div key={group.issue}>
                      {/* Issue Section Header */}
                      <button
                        type="button"
                        onClick={() => handleToggleSection(group.issue)}
                        className="w-full px-4 py-2.5 bg-gray-50 hover:bg-gray-100/80 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          {isCollapsed ? (
                            <ChevronRight className="w-3.5 h-3.5 text-[#667185] shrink-0" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5 text-[#EB5017] shrink-0" />
                          )}
                          <span className="text-[11px] font-black uppercase tracking-wider text-[#1D2739] truncate">
                            {group.issue}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {group.unreadCount > 0 && (
                            <span className="px-1.5 py-0.5 rounded-full bg-[#EB5017] text-white text-[9px] font-black">
                              {group.unreadCount} new
                            </span>
                          )}
                          <span className="text-[10px] font-bold text-[#667185] bg-white border border-[#E4E7EC] px-2 py-0.5 rounded-full">
                            {group.items.length}
                          </span>
                        </div>
                      </button>

                      {/* Tickets inside this Issue Section */}
                      {!isCollapsed && (
                        <div className="divide-y divide-[#F0F2F5]">
                          {group.items.map((ticket) => {
                            const id = ticket._id || ticket.id;
                            const refCode = String(id).slice(-6).toUpperCase();
                            const isSelected = selectedId === id;
                            const replies = Array.isArray(ticket.replies)
                              ? ticket.replies
                              : [];
                            const lastMsg =
                              replies.length > 0
                                ? replies[replies.length - 1].message
                                : ticket.message;

                            return (
                              <button
                                key={id}
                                type="button"
                                onClick={() => setSelectedId(id)}
                                className={`w-full p-4 text-left transition-colors cursor-pointer space-y-1.5 border-l-4 ${
                                  isSelected
                                    ? "bg-[#FFF8F2] border-l-[#EB5017]"
                                    : "bg-white border-l-transparent hover:bg-gray-50/70"
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    {ticket.unreadByUser && (
                                      <span className="w-2 h-2 rounded-full bg-[#EB5017] shrink-0" />
                                    )}
                                    <span className="text-[11px] font-black text-[#EB5017]">
                                      #{refCode}
                                    </span>
                                    {getStatusBadge(ticket.status)}
                                  </div>
                                  <span className="text-[10px] text-[#667185]">
                                    {ticket.updatedAt
                                      ? new Date(
                                          ticket.updatedAt
                                        ).toLocaleDateString()
                                      : ""}
                                  </span>
                                </div>
                                <p className="text-xs text-[#344054] line-clamp-2 leading-relaxed">
                                  {lastMsg}
                                </p>
                                <p className="text-[10px] font-semibold text-[#667185]">
                                  {replies.length} repl
                                  {replies.length === 1 ? "y" : "ies"}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Pane: Active Conversation Thread */}
          <div className="lg:col-span-7 bg-white border border-[#E4E7EC] rounded-2xl shadow-sm overflow-hidden flex flex-col h-[720px]">
            {!selectedTicket ? (
              <div className="flex-1 flex flex-col items-center justify-center p-10 text-center space-y-2">
                <MessageSquareText className="w-8 h-8 text-gray-300" />
                <p className="text-sm font-bold text-[#1D2739]">
                  Select a conversation
                </p>
                <p className="text-xs text-[#667185]">
                  Pick any reported issue on the left to read admin responses
                  and send a reply.
                </p>
              </div>
            ) : (
              <>
                {/* Thread Header */}
                <div className="p-5 md:p-6 border-b border-[#F0F2F5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-black text-[#EB5017]">
                        #
                        {String(selectedTicket._id || selectedTicket.id)
                          .slice(-6)
                          .toUpperCase()}
                      </span>
                      {getStatusBadge(selectedTicket.status)}
                    </div>
                    <h2 className="text-base font-black text-[#1D2739]">
                      {selectedTicket.subject}
                    </h2>
                  </div>
                  <span className="text-xs text-[#667185] shrink-0">
                    Opened{" "}
                    {selectedTicket.createdAt
                      ? new Date(selectedTicket.createdAt).toLocaleDateString()
                      : ""}
                  </span>
                </div>

                {/* Messages */}
                <div className="flex-1 overflow-y-auto p-5 md:p-6 space-y-4 bg-gray-50/40">
                  {(() => {
                    const replies: any[] = Array.isArray(selectedTicket.replies)
                      ? selectedTicket.replies
                      : [];
                    const isAdminInitiatedDuplicate =
                      replies[0]?.senderRole === "admin" &&
                      replies[0]?.message === selectedTicket.message;

                    return (
                      <>
                        {!isAdminInitiatedDuplicate && (
                          <div className="flex flex-col items-end">
                            <div className="max-w-[82%] space-y-1">
                              <div className="flex items-center justify-end gap-2 text-[11px]">
                                <span className="font-bold text-[#1D2739]">
                                  You
                                </span>
                                <span className="text-[#667185]">
                                  {selectedTicket.createdAt
                                    ? new Date(
                                        selectedTicket.createdAt
                                      ).toLocaleString()
                                    : ""}
                                </span>
                              </div>
                              <div className="p-4 rounded-2xl rounded-tr-none bg-[#EB5017] text-white text-sm leading-relaxed whitespace-pre-wrap shadow-sm">
                                {selectedTicket.message}
                              </div>
                            </div>
                          </div>
                        )}

                        {replies.map((rep, idx) => {
                          const isAdmin = rep.senderRole === "admin";
                          return (
                            <div
                              key={rep._id || idx}
                              className={`flex flex-col ${
                                isAdmin ? "items-start" : "items-end"
                              }`}
                            >
                              <div className="max-w-[82%] space-y-1">
                                <div
                                  className={`flex items-center gap-2 text-[11px] ${
                                    isAdmin ? "justify-start" : "justify-end"
                                  }`}
                                >
                                  <span
                                    className={`font-bold ${
                                      isAdmin
                                        ? "text-[#EB5017]"
                                        : "text-[#1D2739]"
                                    }`}
                                  >
                                    {isAdmin
                                      ? `${
                                          rep.senderName || "Eventeev Support"
                                        } · Admin`
                                      : "You"}
                                  </span>
                                  <span className="text-[#667185]">
                                    {rep.createdAt
                                      ? new Date(rep.createdAt).toLocaleString()
                                      : ""}
                                  </span>
                                </div>
                                <div
                                  className={`p-4 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap shadow-sm ${
                                    isAdmin
                                      ? "rounded-tl-none bg-[#FFF8F2] border border-[#FFD9B3] text-[#1D2739]"
                                      : "rounded-tr-none bg-[#EB5017] text-white"
                                  }`}
                                >
                                  {rep.message}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </>
                    );
                  })()}
                  <div ref={threadEndRef} />
                </div>

                {/* Reply Composer */}
                <form
                  onSubmit={handleSendReply}
                  className="p-4 border-t border-[#F0F2F5] bg-white flex items-center gap-2.5"
                >
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Write a reply to Eventeev Support..."
                    className="flex-1 h-11 px-4 text-sm border border-[#D0D5DD] rounded-xl outline-none focus:border-[#EB5017] focus:ring-2 focus:ring-[#EB5017]/20"
                  />
                  <button
                    type="submit"
                    disabled={sendingReply || !replyText.trim()}
                    className="h-11 px-5 rounded-xl bg-[#EB5017] hover:bg-[#d64815] text-white text-xs font-bold inline-flex items-center gap-2 transition-colors disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    {sendingReply ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    Send
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
