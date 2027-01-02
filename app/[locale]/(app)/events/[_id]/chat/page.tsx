"use client";

import { useState, useRef, useEffect } from "react";
import Image from "next/image";
import {
  FiPaperclip,
  FiSmile,
  FiMessageSquare,
  FiTrash2,
  FiPlus,
  FiFileText,
  FiDownload,
  FiSearch,
  FiX,
} from "react-icons/fi";
import { IoSend as SendIcon } from "react-icons/io5";
import { HiOutlineChatBubbleLeftRight, HiOutlineUsers } from "react-icons/hi2";
import { Loader2 } from "lucide-react";
import { useParams, useSearchParams } from "next/navigation";
import EmojiPicker from "@/components/chat/EmojiPicker";
import { chatService, Room } from "@/lib/services/chat.service";
import { authService } from "@/lib/services/auth.service";
import { attendeesService } from "@/lib/services/attendees.service";
import { eventsService } from "@/lib/services/events.service";
import { uploadService } from "@/lib/services/upload.service";
import { toast } from "sonner";

const QUICK_REACTIONS = ["👍", "❤️", "😂", "🔥", "🎉"];

export default function ChatPage() {
  const { _id } = useParams();
  const searchParams = useSearchParams();
  const targetRoomId = searchParams?.get("roomId");
  const eventId = (Array.isArray(_id) ? _id[0] : _id) || "";

  const BASE_URL =
    process.env.NEXT_PUBLIC_API_URL ||
    (process.env.NODE_ENV === "development"
      ? "http://localhost:5000"
      : "https://eventeevapi.onrender.com");

  const [currentUser, setCurrentUser] = useState<any>(null);
  const [isEventStaff, setIsEventStaff] = useState(false);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [activeRoom, setActiveRoom] = useState<Room | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [messagePage, setMessagePage] = useState(1);
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [loadingMoreMessages, setLoadingMoreMessages] = useState(false);

  const [inputText, setInputText] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [roomCount, setRoomCount] = useState(0);
  const [isActivated, setIsActivated] = useState(false);
  const [hasEnoughAttendees, setHasEnoughAttendees] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});

  // Members, search, pagination & live presence
  const [eventMembers, setEventMembers] = useState<any[]>([]);
  const [memberPage, setMemberPage] = useState(1);
  const [totalMembers, setTotalMembers] = useState(0);
  const [loadingMoreMembers, setLoadingMoreMembers] = useState(false);
  const [memberSearch, setMemberSearch] = useState("");
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(new Set());
  const [startingDm, setStartingDm] = useState<string | null>(null);

  // Create group channel state
  const [showCreateChannel, setShowCreateChannel] = useState(false);
  const [newChannelName, setNewChannelName] = useState("");
  const [newChannelType, setNewChannelType] = useState<"public" | "announcement">("public");
  const [creatingChannel, setCreatingChannel] = useState(false);

  const [connectionStatus, setConnectionStatus] = useState<
    "connected" | "connecting" | "disconnected"
  >("disconnected");
  const [chatSettings, setChatSettings] = useState<{
    enabled: boolean;
    blockLinks: boolean;
    allowPM: boolean;
    allowReactions: boolean;
    allowFiles: boolean;
    theme: string;
    fontSize: string;
  }>({
    enabled: true,
    blockLinks: false,
    allowPM: true,
    allowReactions: true,
    allowFiles: true,
    theme: "standard",
    fontSize: "medium",
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const isDark = chatSettings.theme === "dark";

  // Initialize socket and fetch initial data
  useEffect(() => {
    const initChat = async () => {
      try {
        const { user } = await authService.getCurrentUser();
        if (!user) {
          toast.error("Please login to chat");
          return;
        }
        setCurrentUser(user);

        let token: string | null = null;
        try {
          token =
            localStorage.getItem("x-auth-token") ||
            sessionStorage.getItem("x-auth-token");
        } catch {}

        if (!token) {
          try {
            const tokenRes = await fetch("/api/auth/token");
            const tokenData = await tokenRes.json();
            if (tokenData?.token) {
              token = tokenData.token;
            }
          } catch (e) {}
        }
        if (token) {
          chatService.initSocket(token);
        }

        if (!eventId) return;

        // Join live presence for this event
        chatService.joinEventPresence(eventId as string);

        // Fetch event details & chat settings
        try {
          const eventRes = await eventsService.getEventById(eventId as string);
          const ev = eventRes?.data;
          if (ev) {
            const ownerId =
              typeof ev.owner === "object"
                ? ev.owner?.id || ev.owner?._id
                : ev.owner || ev.userId;
            const uid = user.id || user._id;
            const isOwner = Boolean(ownerId && uid && String(ownerId) === String(uid));
            const isCollab =
              Array.isArray(ev.collaborators) &&
              ev.collaborators.some((c: any) => {
                const cid = typeof c.user === "object" ? c.user?.id || c.user?._id : c.user;
                return cid && uid && String(cid) === String(uid);
              });
            setIsEventStaff(isOwner || isCollab || user.role === "admin");

            const cs = ev.settings?.chat;
            if (cs) {
              setChatSettings({
                enabled: cs.enabled ?? true,
                blockLinks: cs.blockLinks ?? false,
                allowPM: cs.allowPM ?? true,
                allowReactions: cs.allowReactions ?? true,
                allowFiles: cs.allowFiles ?? false,
                theme: cs.theme || "standard",
                fontSize: cs.fontSize || "medium",
              });
            }
          }
        } catch (err) {
          console.error("Error fetching event chat settings:", err);
        }

        // Fetch attendees for member directory & activation check
        let attendeesList: any[] = [];
        try {
          const res = await attendeesService.getAttendees(eventId as string, 1, 50);
          attendeesList = res.data || [];
          setEventMembers(attendeesList);
          setMemberPage(1);
          const totalAttendees = res.pagination?.total || attendeesList.length || 0;
          setTotalMembers(totalAttendees);
          if (totalAttendees >= 2) {
            setHasEnoughAttendees(true);
          }
        } catch (err) {
          console.error("Error fetching attendees:", err);
        }

        const fetchedRooms = await chatService.getRooms(eventId as string);
        const combinedRooms = [...fetchedRooms];

        // If the logged-in user is an attendee, ensure their direct room with organizer is listed
        const isAttendee = attendeesList.some((a) => (a.id || a._id) === user.id);
        if (isAttendee) {
          const dmExists = combinedRooms.some(
            (r) => (r.id || (r as any)._id) === user.id
          );
          if (!dmExists) {
            combinedRooms.push({
              id: user.id,
              name: "Event Organizer",
              type: "private",
              leadParticipant: {
                name: "Event Organizer",
                id: "organizer",
              },
            });
          }
        }

        setRooms(combinedRooms);
        if (targetRoomId) {
          const matched = combinedRooms.find(
            (r: any) => (r.id || r._id) === targetRoomId
          );
          if (matched) {
            setActiveRoom(matched);
          } else {
            const matchedAttendee = attendeesList.find(
              (a: any) => (a.id || a._id) === targetRoomId
            );
            const attendeeName = matchedAttendee?.name || "Attendee";
            const dmRoom: Room = {
              id: targetRoomId,
              name: attendeeName,
              type: "private",
              leadParticipant: {
                name: attendeeName,
                id: targetRoomId,
              },
            };
            setRooms((prev) => [dmRoom, ...prev]);
            setActiveRoom(dmRoom);
          }
        } else if (combinedRooms.length > 0) {
          setActiveRoom(combinedRooms[0]);
        }
      } catch (error) {
        console.error("Error initializing chat:", error);
        toast.error("Failed to connect to chat");
      } finally {
        setIsLoading(false);
      }
    };

    const handleStatusChange = (
      status: "connected" | "connecting" | "disconnected"
    ) => {
      setConnectionStatus(status);
    };
    const handlePresence = (payload: {
      eventId: string;
      onlineUserIds: string[];
    }) => {
      if (payload?.eventId === eventId) {
        setOnlineUserIds(new Set(payload.onlineUserIds.map(String)));
      }
    };

    chatService.onConnectionChange(handleStatusChange);

    initChat().then(() => {
      chatService.onPresenceUpdate(handlePresence);
    });

    return () => {
      chatService.offConnectionChange(handleStatusChange);
      chatService.offPresenceUpdate(handlePresence);
      chatService.disconnect();
    };
  }, [eventId, targetRoomId]);

  // Handle room change & socket message subscription
  useEffect(() => {
    if (!activeRoom) return;

    const currentRoomId = activeRoom.id || (activeRoom as any)._id;
    let isCancelled = false;

    setMessages([]);
    setMessagePage(1);
    setHasMoreMessages(false);
    setRoomCount(0);
    setIsActivated(false);

    chatService.joinRoom(currentRoomId);
    setUnreadCounts((prev) => ({ ...prev, [currentRoomId]: 0 }));

    const fetchHistory = async () => {
      let cached: any[] = [];
      try {
        const local = localStorage.getItem(
          `chat_history_${eventId}_${currentRoomId}`
        );
        if (local) {
          const parsed = JSON.parse(local);
          if (Array.isArray(parsed) && parsed.length > 0 && !isCancelled) {
            cached = parsed;
            setMessages(parsed);
            scrollToBottom();
          }
        }
      } catch (e) {}

      try {
        const history = await chatService.getMessages(currentRoomId, 1, 50);
        if (isCancelled) return;
        const msgs = Array.isArray(history)
          ? history
          : history?.messages || (history as any)?.data || [];
        const backendMessages = Array.isArray(msgs) ? msgs : [];
        const pagination = !Array.isArray(history) ? history?.pagination : null;
        if (pagination && pagination.pages > 1) {
          setHasMoreMessages(true);
        }

        if (backendMessages.length > 0) {
          setMessages(() => {
            const mergedMap = new Map();
            [...cached, ...backendMessages].forEach((m) => {
              const key = m._id || m.id || `${m.content}_${m.createdAt}`;
              mergedMap.set(key, m);
            });
            const merged = Array.from(mergedMap.values());
            try {
              localStorage.setItem(
                `chat_history_${eventId}_${currentRoomId}`,
                JSON.stringify(merged.slice(-100))
              );
            } catch (e) {}
            return merged;
          });
          scrollToBottom();
        }
      } catch (error) {
        // Handled silently
      }
    };

    fetchHistory();

    const handleNewMessage = (msg: any) => {
      if (msg.room === currentRoomId) {
        setMessages((prev) => {
          const isDuplicate = prev.some(
            (m) =>
              (m._id && msg._id && m._id === msg._id) ||
              (m.content === msg.content &&
                (m.sender?._id || m.sender?.id || m.sender) ===
                  (msg.sender?._id || msg.sender?.id || msg.sender) &&
                Math.abs(
                  new Date(m.createdAt || 0).getTime() -
                    new Date(msg.createdAt || 0).getTime()
                ) < 5000)
          );
          if (isDuplicate) return prev;
          const updated = [...prev, msg];
          try {
            localStorage.setItem(
              `chat_history_${eventId}_${currentRoomId}`,
              JSON.stringify(updated.slice(-100))
            );
          } catch (e) {}
          return updated;
        });
        scrollToBottom();
      } else {
        setUnreadCounts((prev) => ({
          ...prev,
          [msg.room]: (prev[msg.room] || 0) + 1,
        }));
      }
    };

    const handleRoomStatus = (status: {
      activated: boolean;
      count: number;
      roomId: string;
    }) => {
      if (status.roomId === currentRoomId) {
        setIsActivated(status.activated);
        setRoomCount(status.count);
      }
    };

    const handleSocketError = (err: { message?: string }) => {
      if (err?.message) {
        toast.error(err.message);
      }
    };

    const handleMessageDeleted = (payload: {
      messageId: string;
      roomId: string;
    }) => {
      if (payload.roomId === currentRoomId) {
        setMessages((prev) => {
          const updated = prev.filter(
            (m) => (m._id || m.id) !== payload.messageId
          );
          try {
            localStorage.setItem(
              `chat_history_${eventId}_${currentRoomId}`,
              JSON.stringify(updated.slice(-100))
            );
          } catch (e) {}
          return updated;
        });
      }
    };

    const handleMessageReaction = (payload: {
      messageId: string;
      roomId: string;
      reactions: Array<{ emoji: string; userIds: string[] }>;
    }) => {
      if (payload.roomId === currentRoomId) {
        setMessages((prev) =>
          prev.map((m) =>
            (m._id || m.id) === payload.messageId
              ? { ...m, reactions: payload.reactions }
              : m
          )
        );
      }
    };

    chatService.onReceiveMessage(handleNewMessage);
    chatService.onRoomStatus(handleRoomStatus);
    chatService.onError(handleSocketError);
    chatService.onMessageDeleted(handleMessageDeleted);
    chatService.onMessageReaction(handleMessageReaction);

    return () => {
      isCancelled = true;
      chatService.leaveRoom(currentRoomId);
      chatService.offReceiveMessage(handleNewMessage);
      chatService.offRoomStatus(handleRoomStatus);
      chatService.offError(handleSocketError);
      chatService.offMessageDeleted(handleMessageDeleted);
      chatService.offMessageReaction(handleMessageReaction);
    };
  }, [activeRoom, eventId]);

  const scrollToBottom = () => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 100);
  };

  const handleLoadOlderMessages = async () => {
    if (!activeRoom || loadingMoreMessages || !hasMoreMessages) return;
    const currentRoomId = activeRoom.id || (activeRoom as any)._id;
    const nextPage = messagePage + 1;
    setLoadingMoreMessages(true);
    try {
      const history = await chatService.getMessages(currentRoomId, nextPage, 50);
      const older = history?.messages || [];
      if (older.length > 0) {
        setMessages((prev) => {
          const existingIds = new Set(prev.map((m) => m._id || m.id));
          const uniqueOlder = older.filter(
            (m: any) => !existingIds.has(m._id || m.id)
          );
          return [...uniqueOlder, ...prev];
        });
        setMessagePage(nextPage);
      }
      const totalPages = history?.pagination?.pages || nextPage;
      setHasMoreMessages(nextPage < totalPages);
    } finally {
      setLoadingMoreMessages(false);
    }
  };

  const handleLoadMoreMembers = async () => {
    if (!eventId || loadingMoreMembers) return;
    const nextPage = memberPage + 1;
    setLoadingMoreMembers(true);
    try {
      const res = await attendeesService.getAttendees(eventId, nextPage, 50);
      const more = res.data || [];
      if (more.length > 0) {
        setEventMembers((prev) => {
          const ids = new Set(prev.map((m) => m.id || m._id));
          return [...prev, ...more.filter((m: any) => !ids.has(m.id || m._id))];
        });
        setMemberPage(nextPage);
      }
      if (res.pagination?.total) {
        setTotalMembers(res.pagination.total);
      }
    } finally {
      setLoadingMoreMembers(false);
    }
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputText.trim() || !activeRoom || !currentUser) return;

    if (connectionStatus !== "connected") {
      toast.error("You are disconnected from chat. Waiting to reconnect...");
      return;
    }

    const currentRoomId = activeRoom.id || (activeRoom as any)._id;
    const text = inputText.trim();
    const tempId = `temp_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

    const optimisticMessage = {
      _id: tempId,
      room: currentRoomId,
      sender: {
        _id: currentUser.id || currentUser._id,
        id: currentUser.id || currentUser._id,
        name:
          currentUser.name ||
          `${currentUser.firstName || ""} ${currentUser.lastName || ""}`.trim() ||
          "User",
        avatar: currentUser.avatar,
      },
      content: text,
      type: "user_message",
      reactions: [],
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, optimisticMessage]);
    setInputText("");
    setShowEmojiPicker(false);
    scrollToBottom();

    const messageData = {
      room: currentRoomId,
      sender: currentUser.id || currentUser._id,
      content: text,
      type: "user_message",
    };

    chatService.sendMessage(messageData, (res) => {
      if (!res?.ok) {
        setMessages((prev) => prev.filter((m) => m._id !== tempId));
        setInputText(text);
        toast.error(res?.error || "Message failed to send");
        return;
      }
      if (res.message) {
        setMessages((prev) => {
          const updated = prev.map((m) => (m._id === tempId ? res.message : m));
          try {
            localStorage.setItem(
              `chat_history_${eventId}_${currentRoomId}`,
              JSON.stringify(updated.slice(-100))
            );
          } catch (e) {}
          return updated;
        });
      }
    });
  };

  const handleEmojiSelect = (emoji: string) => {
    setInputText((prev) => prev + emoji);
  };

  const handleAttachClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeRoom || !currentUser) return;

    const isImage = file.type.startsWith("image/");
    setIsUploading(true);
    toast.loading(isImage ? "Uploading image..." : "Uploading file...", {
      id: "chat-upload",
    });

    try {
      const { data, error } = isImage
        ? await uploadService.uploadImage(file)
        : await uploadService.uploadFile(file);

      if (error || !data) {
        toast.error(error?.message || "Failed to upload file", {
          id: "chat-upload",
        });
        return;
      }

      const fileUrl = data.url || data.secure_url || data.image || data;
      const urlStr =
        typeof fileUrl === "string" ? fileUrl : JSON.stringify(fileUrl);
      const msgType = isImage ? "image" : "file";
      const currentRoomId = activeRoom.id || (activeRoom as any)._id;
      const tempId = `temp_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

      const optimisticMessage = {
        _id: tempId,
        room: currentRoomId,
        sender: {
          _id: currentUser.id || currentUser._id,
          id: currentUser.id || currentUser._id,
          name:
            currentUser.name ||
            `${currentUser.firstName || ""} ${currentUser.lastName || ""}`.trim() ||
            "User",
          avatar: currentUser.avatar,
        },
        content: urlStr,
        type: msgType,
        reactions: [],
        createdAt: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, optimisticMessage]);
      scrollToBottom();

      const messageData = {
        room: currentRoomId,
        sender: currentUser.id || currentUser._id,
        content: urlStr,
        type: msgType,
      };

      chatService.sendMessage(messageData, (res) => {
        if (!res?.ok) {
          setMessages((prev) => prev.filter((m) => m._id !== tempId));
          toast.error(res?.error || "Failed to send attachment", {
            id: "chat-upload",
          });
          return;
        }
        if (res.message) {
          setMessages((prev) => {
            const updated = prev.map((m) =>
              m._id === tempId ? res.message : m
            );
            try {
              localStorage.setItem(
                `chat_history_${eventId}_${currentRoomId}`,
                JSON.stringify(updated.slice(-100))
              );
            } catch (e) {}
            return updated;
          });
        }
        toast.success(isImage ? "Image sent!" : "File sent!", {
          id: "chat-upload",
        });
      });
    } catch (err) {
      console.error("Upload error:", err);
      toast.error("Failed to upload file", { id: "chat-upload" });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    if (!messageId || messageId.startsWith("temp_")) return;
    const { error } = await chatService.deleteMessage(messageId);
    if (error) {
      toast.error(error.message || "Failed to delete message");
      return;
    }
    setMessages((prev) => prev.filter((m) => (m._id || m.id) !== messageId));
  };

  const handleToggleReaction = async (messageId: string, emoji: string) => {
    if (!messageId || messageId.startsWith("temp_")) return;
    const { data, error } = await chatService.toggleReaction(messageId, emoji);
    if (error) {
      toast.error(error.message || "Failed to react");
      return;
    }
    if (data?.reactions) {
      setMessages((prev) =>
        prev.map((m) =>
          (m._id || m.id) === messageId ? { ...m, reactions: data.reactions } : m
        )
      );
    }
  };

  const handleCreateChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newChannelName.trim();
    if (!trimmed || !eventId) return;

    setCreatingChannel(true);
    try {
      const created = await chatService.createRoom({
        eventId,
        event: eventId,
        name: trimmed,
        type: newChannelType,
        isGroup: true,
      });
      const roomData = created?.data || created;
      if (roomData && (roomData.id || roomData._id)) {
        const roomId = roomData.id || roomData._id;
        setRooms((prev) => {
          const exists = prev.some((r) => (r.id || (r as any)._id) === roomId);
          return exists ? prev : [...prev, roomData];
        });
        setActiveRoom(roomData);
        setNewChannelName("");
        setShowCreateChannel(false);
        toast.success(`Channel "#${trimmed}" created`);
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to create channel");
    } finally {
      setCreatingChannel(false);
    }
  };

  const handleOpenDirectChat = async (member: any) => {
    if (!eventId) return;
    if (!chatSettings.allowPM && !isEventStaff) {
      toast.error("Private messaging is disabled in Chat Settings.");
      return;
    }
    const memberId = member.id || member._id || member.attendeeId;
    setStartingDm(memberId || member.email);
    try {
      const attendeeData = {
        id: memberId,
        name: member.name || member.email || "Attendee",
      };
      const { data: room, error } = await chatService.getOrCreateDirectRoom(
        eventId as string,
        attendeeData,
        currentUser?.id || currentUser?._id
      );
      if (error || !room) {
        toast.error(error?.message || "Could not open direct chat with this member");
        return;
      }
      const roomId = room.id || (room as any)._id;
      setRooms((prev) => {
        const exists = prev.some((r) => (r.id || (r as any)._id) === roomId);
        return exists ? prev : [room, ...prev];
      });
      setActiveRoom(room);
    } catch (error) {
      console.error("Failed to start direct chat:", error);
      toast.error("Could not open direct chat with this member");
    } finally {
      setStartingDm(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex bg-white h-[calc(100vh-140px)] border border-gray-100 rounded-[24px] items-center justify-center">
        <div className="text-center space-y-4">
          <Loader2 className="w-10 h-10 animate-spin text-[#EB5017] mx-auto" />
          <p className="text-sm font-black text-gray-400 uppercase tracking-widest">
            Connecting to lobby...
          </p>
        </div>
      </div>
    );
  }

  const isImageContent = (msg: any) => {
    if (msg.type === "image") return true;
    if (msg.type === "file") return false;
    const content = msg.content || "";
    return (
      typeof content === "string" &&
      (content.startsWith("http://") || content.startsWith("https://")) &&
      Boolean(
        content.match(/\.(jpeg|jpg|gif|png|webp)(\?|$)/i) ||
          (content.includes("cloudinary") && !content.includes("/raw/"))
      )
    );
  };

  const getFileNameFromUrl = (url: string) => {
    try {
      const pathname = new URL(url).pathname;
      const last = pathname.split("/").pop() || "Attachment";
      return decodeURIComponent(last).replace(/^\d+-/, "");
    } catch {
      return "Attachment";
    }
  };

  const isDirectRoom = (room?: Room | null) => {
    if (!room) return false;
    return room.isGroup === false || room.type === "private";
  };

  const getRoomDisplayName = (room?: Room | null, user?: any) => {
    if (!room) return "";
    if (!isDirectRoom(room)) return room.name;

    const isUserTheAttendee =
      room.name === user?.name ||
      room.id === user?.id ||
      (typeof room.leadParticipant === "object" &&
        room.leadParticipant?.id === user?.id) ||
      (typeof room.leadParticipant === "string" &&
        room.leadParticipant === user?.id);

    if (isUserTheAttendee) {
      return "Event Organizer";
    }

    return room.name || "Direct Message";
  };

  const groupChannels = rooms.filter((r) => !isDirectRoom(r));
  const directMessages = rooms.filter((r) => isDirectRoom(r));
  const filteredMembers = memberSearch.trim()
    ? eventMembers.filter((m) =>
        `${m.name || ""} ${m.email || ""}`
          .toLowerCase()
          .includes(memberSearch.trim().toLowerCase())
      )
    : eventMembers;

  const currentUserId = String(currentUser?.id || currentUser?._id || "");
  const onlineCount = Math.max(1, onlineUserIds.size);

  return (
    <div
      className={`flex h-[calc(100vh-140px)] border rounded-[24px] overflow-hidden font-sans transition-colors ${
        isDark
          ? "bg-[#121212] border-zinc-800 text-zinc-100"
          : "bg-white border-gray-100 text-[#1B1818]"
      }`}
    >
      {/* Main Chat Area */}
      <div
        className={`flex-grow flex flex-col min-w-0 ${
          isDark ? "bg-[#121212]" : "bg-white"
        }`}
      >
        {/* Header */}
        <header
          className={`px-8 py-5 border-b flex items-center justify-between min-h-[84px] ${
            isDark ? "border-zinc-800" : "border-gray-50"
          }`}
        >
          {activeRoom ? (
            <>
              <div>
                <h1
                  className={`text-xl font-black tracking-tight ${
                    isDark ? "text-white" : "text-[#1B1818]"
                  }`}
                >
                  {getRoomDisplayName(activeRoom, currentUser)}
                </h1>
                <p
                  className={`text-xs font-bold mt-0.5 ${
                    isDark ? "text-zinc-400" : "text-gray-400"
                  }`}
                >
                  {isDirectRoom(activeRoom)
                    ? "Direct Message (Private — strictly between you two)"
                    : activeRoom.type === "general"
                    ? "Public Lobby"
                    : activeRoom.type === "announcement"
                    ? "Announcement Channel"
                    : "Group Channel"}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                    connectionStatus === "connected"
                      ? "bg-green-50 text-green-700 border-green-200"
                      : connectionStatus === "connecting"
                      ? "bg-amber-50 text-amber-700 border-amber-200"
                      : "bg-red-50 text-red-700 border-red-200"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      connectionStatus === "connected"
                        ? "bg-green-500"
                        : connectionStatus === "connecting"
                        ? "bg-amber-500 animate-pulse"
                        : "bg-red-500"
                    }`}
                  />
                  {connectionStatus === "connected"
                    ? "Live"
                    : connectionStatus === "connecting"
                    ? "Connecting"
                    : "Offline"}
                </span>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gray-50 flex items-center justify-center text-gray-300">
                <FiMessageSquare size={20} />
              </div>
              <div>
                <div className="h-4 w-32 bg-gray-50 rounded animate-pulse mb-2" />
                <div className="h-3 w-48 bg-gray-50/50 rounded animate-pulse" />
              </div>
            </div>
          )}
        </header>

        {/* Messages List Area */}
        <div className="flex-1 overflow-y-auto px-8 py-6 space-y-6 custom-scrollbar relative">
          {activeRoom && hasMoreMessages && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={handleLoadOlderMessages}
                disabled={loadingMoreMessages}
                className={`px-4 py-1.5 rounded-full text-[11px] font-bold border transition-colors flex items-center gap-2 ${
                  isDark
                    ? "border-zinc-700 text-zinc-300 hover:bg-zinc-800"
                    : "border-gray-200 text-gray-500 hover:bg-gray-50"
                }`}
              >
                {loadingMoreMessages && (
                  <Loader2 className="w-3 h-3 animate-spin" />
                )}
                {loadingMoreMessages ? "Loading..." : "Load older messages"}
              </button>
            </div>
          )}

          {!activeRoom ? (
            <div className="absolute inset-0 flex items-center justify-center p-12">
              <div className="text-center max-w-sm">
                <div className="w-20 h-20 bg-[#FFF8F2] rounded-[32px] flex items-center justify-center text-[#EB5017] mx-auto mb-6 shadow-xl shadow-[#EB5017]/5">
                  <HiOutlineChatBubbleLeftRight size={40} />
                </div>
                <h3
                  className={`text-xl font-black tracking-tight mb-2 uppercase ${
                    isDark ? "text-white" : "text-[#1B1818]"
                  }`}
                >
                  Select a Room
                </h3>
                <p className="text-sm text-gray-400 font-medium leading-relaxed">
                  Join a lobby or session to start interacting with other
                  attendees and organizers in real-time.
                </p>
              </div>
            </div>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center py-12">
              <div
                className={`w-16 h-16 rounded-full flex items-center justify-center mb-4 ${
                  isDark
                    ? "bg-zinc-800 text-zinc-500"
                    : "bg-gray-50 text-gray-300"
                }`}
              >
                <FiMessageSquare size={24} />
              </div>
              <p className="text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] mb-1">
                Begin the conversation
              </p>
              <p className="text-xs text-gray-400 font-bold uppercase tracking-widest">
                No messages yet — be the first to speak!
              </p>
            </div>
          ) : (
            messages.map((msg: any) => {
              const msgId = msg._id || msg.id || "";
              const isSystem = msg.type === "system_message";
              if (isSystem) {
                return (
                  <div
                    key={msgId || Math.random()}
                    className="flex justify-center my-6"
                  >
                    <div
                      className={`border px-6 py-2 rounded-full text-[10px] font-black tracking-[0.15em] uppercase shadow-sm ${
                        isDark
                          ? "bg-zinc-900 border-zinc-800 text-zinc-400"
                          : "bg-white border-gray-100 text-gray-400"
                      }`}
                    >
                      {msg.content}
                    </div>
                  </div>
                );
              }

              const sender = msg.sender;
              const senderId = String(
                sender?._id || sender?.id || (typeof sender === "string" ? sender : "")
              );
              const isSelf = Boolean(currentUserId && senderId === currentUserId);
              const canDelete =
                Boolean(msgId && !msgId.startsWith("temp_")) &&
                (isSelf || isEventStaff);
              const time = msg.createdAt
                ? new Date(msg.createdAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "";
              const isImg = isImageContent(msg);
              const isFile = msg.type === "file" && !isImg;
              const reactions: Array<{ emoji: string; userIds: string[] }> =
                Array.isArray(msg.reactions) ? msg.reactions : [];

              return (
                <div
                  key={msgId || Math.random()}
                  className={`group flex items-start gap-4 ${
                    isSelf ? "flex-row-reverse" : ""
                  }`}
                >
                  <div className="flex-shrink-0 mt-2">
                    <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-white shadow-sm ring-1 ring-gray-100">
                      <Image
                        src={
                          sender?.avatar
                            ? sender.avatar.startsWith("http")
                              ? sender.avatar
                              : `${BASE_URL}${sender.avatar}`
                            : `https://ui-avatars.com/api/?name=${encodeURIComponent(
                                sender?.name || "User"
                              )}&background=random`
                        }
                        alt={sender?.name || "User"}
                        width={40}
                        height={40}
                        unoptimized
                        className="object-cover"
                      />
                    </div>
                  </div>
                  <div
                    className={`flex flex-col max-w-[70%] ${
                      isSelf ? "items-end" : "items-start"
                    }`}
                  >
                    <div
                      className={`flex items-center gap-2 mb-1.5 text-[11px] font-black uppercase tracking-wider ${
                        isSelf
                          ? "flex-row-reverse text-[#EB5017]"
                          : "text-[#B28A6A]"
                      }`}
                    >
                      <span>{isSelf ? "You" : sender?.name || "Member"}</span>
                      <span className="text-gray-400 font-bold">{time}</span>
                    </div>

                    <div
                      className={`flex items-center gap-2 ${
                        isSelf ? "flex-row-reverse" : ""
                      }`}
                    >
                      {isImg ? (
                        <div className="rounded-2xl overflow-hidden border-2 border-gray-100 shadow-md max-w-sm">
                          <a
                            href={msg.content}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <img
                              src={msg.content}
                              alt="Shared attachment"
                              className="w-full h-auto max-h-64 object-cover hover:scale-105 transition-transform duration-300"
                            />
                          </a>
                        </div>
                      ) : isFile ? (
                        <a
                          href={msg.content}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`flex items-center gap-3 px-4 py-3 rounded-2xl border transition-colors ${
                            isSelf
                              ? "bg-[#EB5017] text-white border-[#EB5017]"
                              : isDark
                              ? "bg-zinc-800 text-zinc-100 border-zinc-700 hover:bg-zinc-700"
                              : "bg-gray-50 text-[#1B1818] border-gray-200 hover:bg-gray-100"
                          }`}
                        >
                          <FiFileText size={20} className="shrink-0" />
                          <span className="text-xs font-bold truncate max-w-[200px]">
                            {getFileNameFromUrl(msg.content)}
                          </span>
                          <FiDownload size={14} className="shrink-0 opacity-80" />
                        </a>
                      ) : (
                        <div
                          className={`px-6 py-4 rounded-[20px] shadow-sm font-medium leading-relaxed border-2 ${
                            chatSettings.fontSize === "small"
                              ? "text-xs"
                              : chatSettings.fontSize === "large"
                              ? "text-base"
                              : "text-sm"
                          } ${
                            isSelf
                              ? "bg-[#EB5017] text-white rounded-tr-none border-[#EB5017]"
                              : isDark
                              ? "bg-zinc-800 text-zinc-100 rounded-tl-none border-zinc-700"
                              : "bg-[#F3EBE3]/50 text-[#1B1818] rounded-tl-none border-transparent"
                          }`}
                        >
                          {msg.content}
                        </div>
                      )}

                      {/* Hover actions: quick reactions + delete */}
                      {msgId && !msgId.startsWith("temp_") && (
                        <div
                          className={`opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5 rounded-full px-1.5 py-1 border shadow-sm ${
                            isDark
                              ? "bg-zinc-900 border-zinc-700"
                              : "bg-white border-gray-100"
                          }`}
                        >
                          {(chatSettings.allowReactions || isEventStaff) &&
                            QUICK_REACTIONS.map((emoji) => (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() => handleToggleReaction(msgId, emoji)}
                                className="w-6 h-6 flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-zinc-800 text-xs transition-transform hover:scale-125"
                                title={`React with ${emoji}`}
                              >
                                {emoji}
                              </button>
                            ))}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDeleteMessage(msgId)}
                              className="w-6 h-6 flex items-center justify-center rounded-full text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors ml-0.5"
                              title="Delete message"
                            >
                              <FiTrash2 size={12} />
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Reaction pills */}
                    {reactions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {reactions.map((r) => {
                          const reacted =
                            currentUserId && r.userIds.includes(currentUserId);
                          return (
                            <button
                              key={r.emoji}
                              type="button"
                              onClick={() => handleToggleReaction(msgId, r.emoji)}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold border transition-colors ${
                                reacted
                                  ? "bg-[#FFF4ED] border-[#EB5017] text-[#EB5017]"
                                  : isDark
                                  ? "bg-zinc-800 border-zinc-700 text-zinc-300 hover:border-zinc-500"
                                  : "bg-gray-50 border-gray-200 text-gray-600 hover:border-gray-300"
                              }`}
                            >
                              <span>{r.emoji}</span>
                              <span className="text-[10px]">
                                {r.userIds.length}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}

          {/* Room Activation Overlay */}
          {activeRoom &&
            activeRoom.type !== "private" &&
            !isActivated &&
            !hasEnoughAttendees && (
              <div className="absolute inset-0 bg-white/80 backdrop-blur-[2px] z-10 flex items-center justify-center p-8">
                <div className="text-center max-w-sm bg-white p-8 rounded-[32px] shadow-2xl shadow-[#EB5017]/10 border border-gray-50">
                  <div className="w-16 h-16 bg-[#FFF8F2] rounded-2xl flex items-center justify-center text-[#EB5017] mx-auto mb-6">
                    <HiOutlineUsers size={32} />
                  </div>
                  <h3 className="text-lg font-black text-[#1B1818] tracking-tight mb-2 uppercase">
                    Awaiting Activation
                  </h3>
                  <p className="text-sm text-gray-400 font-medium leading-relaxed mb-4">
                    This room requires at least 2 attendees to be present. Share
                    the event link to invite others!
                  </p>
                  <div className="flex justify-center items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-[#EB5017] animate-ping" />
                    <span className="text-[10px] font-black text-[#EB5017] uppercase tracking-widest">
                      Current Count: {roomCount}/2
                    </span>
                  </div>
                </div>
              </div>
            )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div
          className={`px-8 pb-8 pt-4 transition-opacity duration-300 ${
            !activeRoom ||
            (!chatSettings.enabled && !isEventStaff) ||
            connectionStatus !== "connected" ||
            (activeRoom.type !== "private" &&
              !isActivated &&
              !hasEnoughAttendees)
              ? "opacity-50 pointer-events-none grayscale"
              : "opacity-100"
          }`}
        >
          <div
            className={`border rounded-[20px] p-2 flex items-center gap-2 shadow-lg relative ${
              isDark
                ? "bg-zinc-900 border-zinc-800 shadow-black/20"
                : "bg-white border-gray-100 shadow-gray-100/50"
            }`}
          >
            {(chatSettings.allowReactions || isEventStaff) && (
              <>
                <button
                  disabled={!activeRoom}
                  onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                  className={`p-3 transition-colors ${
                    showEmojiPicker
                      ? "text-[#EB5017]"
                      : "text-gray-400 hover:text-[#EB5017]"
                  }`}
                >
                  <FiSmile size={24} />
                </button>
                {showEmojiPicker && (
                  <EmojiPicker
                    onSelect={handleEmojiSelect}
                    onClose={() => setShowEmojiPicker(false)}
                  />
                )}
              </>
            )}
            {(chatSettings.allowFiles || isEventStaff) && (
              <>
                <input
                  type="file"
                  ref={fileInputRef}
                  className="hidden"
                  accept="image/*,.pdf,.doc,.docx,.txt,.csv,.xlsx,.zip"
                  onChange={handleFileChange}
                />
                <button
                  disabled={!activeRoom || isUploading}
                  onClick={handleAttachClick}
                  className="p-3 text-gray-400 hover:text-[#EB5017] transition-colors disabled:opacity-50"
                  title="Attach Image or File"
                >
                  {isUploading ? (
                    <Loader2 size={22} className="animate-spin text-[#EB5017]" />
                  ) : (
                    <FiPaperclip size={24} />
                  )}
                </button>
              </>
            )}
            <form
              onSubmit={handleSendMessage}
              className="flex-grow flex items-center gap-2"
            >
              <input
                type="text"
                disabled={
                  !activeRoom ||
                  (!chatSettings.enabled && !isEventStaff) ||
                  connectionStatus !== "connected"
                }
                placeholder={
                  !chatSettings.enabled && !isEventStaff
                    ? "Live chat is disabled in Chat Settings"
                    : connectionStatus !== "connected"
                    ? "Reconnecting to chat..."
                    : !activeRoom
                    ? "Please select a room first..."
                    : isDirectRoom(activeRoom)
                    ? `Direct message to ${getRoomDisplayName(
                        activeRoom,
                        currentUser
                      )}...`
                    : activeRoom.name === "General Lobby"
                    ? "Type a message to the lobby..."
                    : `Message ${activeRoom.name}...`
                }
                className={`flex-grow bg-transparent outline-none text-sm font-semibold px-2 ${
                  isDark
                    ? "text-zinc-100 placeholder:text-zinc-500"
                    : "text-[#1B1818] placeholder:text-gray-300"
                }`}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onFocus={() => setShowEmojiPicker(false)}
              />
              <button
                type="submit"
                disabled={
                  !activeRoom ||
                  !inputText.trim() ||
                  (!chatSettings.enabled && !isEventStaff) ||
                  connectionStatus !== "connected"
                }
                className="bg-[#EB5017] text-white pl-8 pr-6 py-3.5 rounded-xl font-black text-sm flex items-center justify-center gap-2 hover:bg-[#d64815] transition-all transform active:scale-95 shadow-md shadow-[#EB5017]/20 disabled:bg-gray-200 disabled:shadow-none"
              >
                Send <SendIcon className="-rotate-12 ml-1" />
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Right Sidebar */}
      <div
        className={`w-[280px] border-l flex flex-col shrink-0 ${
          isDark ? "bg-[#161616] border-zinc-800" : "bg-white border-gray-50"
        }`}
      >
        {/* Members / Who's Online Section */}
        <div
          className={`p-6 border-b flex-none overflow-y-auto custom-scrollbar max-h-[42%] ${
            isDark ? "border-zinc-800" : "border-gray-50"
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <h2
              className={`text-[11px] font-black uppercase tracking-[0.1em] ${
                isDark ? "text-zinc-100" : "text-[#1B1818]"
              }`}
            >
              Event Members
            </h2>
            <span
              className="bg-[#E7F6EC] text-[#0FAF94] px-2 py-0.5 rounded text-[10px] font-black"
              title="Online now"
            >
              {onlineCount} online
            </span>
          </div>

          {/* Search members */}
          <div className="relative mb-4">
            <FiSearch
              size={13}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              type="text"
              value={memberSearch}
              onChange={(e) => setMemberSearch(e.target.value)}
              placeholder="Search members..."
              className={`w-full pl-8 pr-7 py-1.5 text-xs rounded-lg border outline-none ${
                isDark
                  ? "bg-zinc-900 border-zinc-700 text-zinc-100 placeholder:text-zinc-500"
                  : "bg-gray-50 border-gray-200 text-[#1B1818] placeholder:text-gray-400"
              }`}
            />
            {memberSearch && (
              <button
                type="button"
                onClick={() => setMemberSearch("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <FiX size={12} />
              </button>
            )}
          </div>

          <div className="space-y-3">
            {/* Current user */}
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="w-9 h-9 rounded-full overflow-hidden border-2 border-[#EB5017] shadow-sm">
                  <Image
                    src={
                      currentUser?.avatar
                        ? currentUser.avatar.startsWith("http")
                          ? currentUser.avatar
                          : `${BASE_URL}${currentUser.avatar}`
                        : `https://ui-avatars.com/api/?name=${encodeURIComponent(
                            currentUser?.name || "User"
                          )}&background=random`
                    }
                    alt={currentUser?.name || "You"}
                    width={36}
                    height={36}
                    unoptimized
                    className="object-cover"
                  />
                </div>
                <div className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-white bg-[#0FAF94]" />
              </div>
              <div className="flex-grow overflow-hidden">
                <p
                  className={`text-xs font-black truncate ${
                    isDark ? "text-zinc-100" : "text-[#1B1818]"
                  }`}
                >
                  {currentUser?.name} (You)
                </p>
                <p className="text-[10px] font-bold text-[#0FAF94]">Online</p>
              </div>
            </div>

            {/* Other Attendees */}
            {filteredMembers.map((member: any) => {
              const memberId = String(
                member.id || member._id || member.attendeeId || ""
              );
              const isStartingThis = startingDm === (memberId || member.email);
              const isOnline = memberId && onlineUserIds.has(memberId);

              return (
                <div
                  key={memberId || member.email || Math.random()}
                  onClick={() => handleOpenDirectChat(member)}
                  className={`flex items-center justify-between group p-2 -mx-2 rounded-2xl cursor-pointer transition-all ${
                    isDark ? "hover:bg-zinc-800/70" : "hover:bg-gray-50"
                  }`}
                >
                  <div className="flex items-center gap-3 overflow-hidden">
                    <div className="relative shrink-0">
                      <div className="w-9 h-9 rounded-full overflow-hidden border border-gray-100 bg-gray-50">
                        <Image
                          src={`https://ui-avatars.com/api/?name=${encodeURIComponent(
                            member.name || member.email || "Member"
                          )}&background=random`}
                          alt={member.name || "Member"}
                          width={36}
                          height={36}
                          unoptimized
                          className="object-cover"
                        />
                      </div>
                      <div
                        className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-white ${
                          isOnline ? "bg-[#0FAF94]" : "bg-gray-300"
                        }`}
                      />
                    </div>
                    <div className="overflow-hidden">
                      <p
                        className={`text-xs font-bold truncate group-hover:text-[#EB5017] transition-colors ${
                          isDark ? "text-zinc-200" : "text-[#1B1818]"
                        }`}
                      >
                        {member.name || member.email}
                      </p>
                      <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">
                        {isOnline
                          ? "Online"
                          : member.checkedIn
                          ? "Verified"
                          : "Attendee"}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    title="Direct message"
                    disabled={isStartingThis}
                    className="shrink-0 p-1.5 text-gray-400 group-hover:text-[#EB5017] group-hover:bg-[#FFF8F2] rounded-lg transition-all"
                  >
                    {isStartingThis ? (
                      <Loader2 className="w-4 h-4 animate-spin text-[#EB5017]" />
                    ) : (
                      <FiMessageSquare size={14} />
                    )}
                  </button>
                </div>
              );
            })}

            {eventMembers.length < totalMembers && !memberSearch && (
              <button
                type="button"
                onClick={handleLoadMoreMembers}
                disabled={loadingMoreMembers}
                className="w-full py-1.5 text-[11px] font-bold text-[#EB5017] hover:underline disabled:opacity-50"
              >
                {loadingMoreMembers
                  ? "Loading..."
                  : `Load more (${eventMembers.length}/${totalMembers})`}
              </button>
            )}
          </div>
        </div>

        {/* Rooms & Direct Messages Section */}
        <div className="p-6 flex-1 overflow-y-auto custom-scrollbar space-y-6">
          {/* Group Channels */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2
                className={`text-[11px] font-black uppercase tracking-[0.1em] flex items-center gap-1.5 ${
                  isDark ? "text-zinc-100" : "text-[#1B1818]"
                }`}
              >
                <span>Channels & Lobbies</span>
                <span className="text-[10px] text-gray-400 font-bold">
                  ({groupChannels.length})
                </span>
              </h2>
              {isEventStaff && (
                <button
                  type="button"
                  onClick={() => setShowCreateChannel((v) => !v)}
                  className="p-1 rounded-md text-gray-400 hover:text-[#EB5017] hover:bg-[#FFF8F2] transition-colors"
                  title="Create Channel"
                >
                  <FiPlus size={14} />
                </button>
              )}
            </div>

            {showCreateChannel && (
              <form
                onSubmit={handleCreateChannel}
                className={`mb-3 p-3 rounded-xl border space-y-2 ${
                  isDark
                    ? "bg-zinc-900 border-zinc-700"
                    : "bg-gray-50 border-gray-200"
                }`}
              >
                <input
                  type="text"
                  value={newChannelName}
                  onChange={(e) => setNewChannelName(e.target.value)}
                  placeholder="Channel name..."
                  className={`w-full px-2.5 py-1.5 text-xs rounded-lg border outline-none ${
                    isDark
                      ? "bg-zinc-800 border-zinc-700 text-zinc-100"
                      : "bg-white border-gray-200 text-[#1B1818]"
                  }`}
                  required
                />
                <div className="flex items-center gap-2">
                  <select
                    value={newChannelType}
                    onChange={(e) =>
                      setNewChannelType(
                        e.target.value as "public" | "announcement"
                      )
                    }
                    className={`flex-1 px-2 py-1 text-[11px] rounded-lg border outline-none ${
                      isDark
                        ? "bg-zinc-800 border-zinc-700 text-zinc-100"
                        : "bg-white border-gray-200 text-[#1B1818]"
                    }`}
                  >
                    <option value="public">Public Channel</option>
                    <option value="announcement">Announcement</option>
                  </select>
                  <button
                    type="submit"
                    disabled={creatingChannel || !newChannelName.trim()}
                    className="px-3 py-1 bg-[#EB5017] text-white text-[11px] font-bold rounded-lg disabled:opacity-50"
                  >
                    {creatingChannel ? "..." : "Add"}
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-2">
              {groupChannels.length === 0 ? (
                <p className="text-[10px] text-gray-400 font-medium">
                  No public channels yet.
                </p>
              ) : (
                groupChannels.map((room) => {
                  const roomId = room.id || (room as any)._id;
                  const isSelected =
                    (activeRoom?.id || (activeRoom as any)?._id) === roomId;
                  const unread = unreadCounts[roomId] || 0;

                  return (
                    <div
                      key={roomId}
                      onClick={() => setActiveRoom(room)}
                      className={`flex items-center gap-3 group cursor-pointer p-2.5 rounded-2xl transition-all ${
                        isSelected
                          ? isDark
                            ? "bg-[#EB5017]/20 border border-[#EB5017]/40"
                            : "bg-[#FFF8F2] border border-[#FFD9B3]"
                          : isDark
                          ? "hover:bg-zinc-800 border border-transparent"
                          : "hover:bg-gray-50 border border-transparent"
                      }`}
                    >
                      <div className="relative shrink-0">
                        <div
                          className={`w-9 h-9 rounded-full overflow-hidden flex items-center justify-center border-2 transition-all ${
                            isSelected
                              ? "border-[#EB5017] bg-[#EB5017]/10"
                              : isDark
                              ? "border-zinc-700 bg-zinc-800"
                              : "border-white bg-gray-50 shadow-sm"
                          }`}
                        >
                          <span
                            className={`font-black text-xs ${
                              isSelected ? "text-[#EB5017]" : "text-gray-400"
                            }`}
                          >
                            #
                          </span>
                        </div>
                      </div>
                      <div className="flex-grow overflow-hidden">
                        <p
                          className={`text-[13px] font-black truncate transition-colors ${
                            isSelected
                              ? "text-[#EB5017]"
                              : isDark
                              ? "text-zinc-200 group-hover:text-[#EB5017]"
                              : "text-[#1B1818] group-hover:text-[#EB5017]"
                          }`}
                        >
                          {room.name}
                        </p>
                        <p className="text-[10px] font-bold text-gray-400 truncate">
                          {room.type === "general"
                            ? "Public Lobby"
                            : room.type === "announcement"
                            ? "Announcement"
                            : "Group Channel"}
                        </p>
                      </div>
                      {unread > 0 && !isSelected && (
                        <span className="bg-[#EB5017] text-white text-[10px] font-black px-2 py-0.5 rounded-full animate-bounce">
                          {unread}
                        </span>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Direct Messages */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2
                className={`text-[11px] font-black uppercase tracking-[0.1em] flex items-center gap-1.5 ${
                  isDark ? "text-zinc-100" : "text-[#1B1818]"
                }`}
              >
                <span>Direct Messages</span>
                <span className="text-[10px] text-gray-400 font-bold">
                  ({directMessages.length})
                </span>
              </h2>
            </div>

            <div className="space-y-2">
              {directMessages.length === 0 ? (
                <div className="py-4 text-center">
                  <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest leading-relaxed">
                    No direct messages yet.
                  </p>
                  <p className="text-[9px] text-gray-400 mt-1">
                    Click a member above to start a private chat.
                  </p>
                </div>
              ) : (
                directMessages.map((room) => {
                  const roomId = room.id || (room as any)._id;
                  const isSelected =
                    (activeRoom?.id || (activeRoom as any)?._id) === roomId;
                  const unread = unreadCounts[roomId] || 0;
                  const displayName = getRoomDisplayName(room, currentUser);

                  return (
                    <div
                      key={roomId}
                      onClick={() => setActiveRoom(room)}
                      className={`flex items-center gap-3 group cursor-pointer p-2.5 rounded-2xl transition-all ${
                        isSelected
                          ? isDark
                            ? "bg-[#EB5017]/20 border border-[#EB5017]/40"
                            : "bg-[#FFF8F2] border border-[#FFD9B3]"
                          : isDark
                          ? "hover:bg-zinc-800 border border-transparent"
                          : "hover:bg-gray-50 border border-transparent"
                      }`}
                    >
                      <div className="relative shrink-0">
                        <div
                          className={`w-9 h-9 rounded-full overflow-hidden flex items-center justify-center border-2 transition-all ${
                            isSelected
                              ? "border-[#EB5017] bg-[#EB5017]/10"
                              : isDark
                              ? "border-zinc-700 bg-zinc-800"
                              : "border-white bg-gray-50 shadow-sm"
                          }`}
                        >
                          <span
                            className={`font-black text-xs ${
                              isSelected ? "text-[#EB5017]" : "text-gray-400"
                            }`}
                          >
                            {displayName.charAt(0)}
                          </span>
                        </div>
                      </div>
                      <div className="flex-grow overflow-hidden">
                        <p
                          className={`text-[13px] font-black truncate transition-colors ${
                            isSelected
                              ? "text-[#EB5017]"
                              : isDark
                              ? "text-zinc-200 group-hover:text-[#EB5017]"
                              : "text-[#1B1818] group-hover:text-[#EB5017]"
                          }`}
                        >
                          {displayName}
                        </p>
                        <p className="text-[10px] font-bold text-gray-400 truncate">
                          Private (1-on-1)
                        </p>
                      </div>
                      {unread > 0 && !isSelected && (
                        <span className="bg-[#EB5017] text-white text-[10px] font-black px-2 py-0.5 rounded-full animate-bounce">
                          {unread}
                        </span>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      <style jsx>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #f1f4f8;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #e4e7ec;
        }
      `}</style>
    </div>
  );
}
