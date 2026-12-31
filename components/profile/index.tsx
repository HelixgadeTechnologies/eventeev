"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { Link } from "@/i18n/routing";
import { useAuth } from "@/context/AuthContext";
import Avatar from "../ui/Avatar";
import { Label } from "../ui/label";
import { Input } from "../ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  profileService,
  NotificationPreferences,
} from "@/lib/services/profile.service";
import { uploadService } from "@/lib/services/upload.service";
import { eventsService } from "@/lib/services/events.service";
import { attendeesService } from "@/lib/services/attendees.service";
import {
  notificationService,
  ApiNotification,
} from "@/lib/services/notification.service";
import ActionConfirmationModal from "../ui/ActionConfirmationModal";
import {
  User,
  Lock,
  Users,
  UserCheck,
  Bell,
  CreditCard,
  Download,
  Trash2,
  Camera,
  MapPin,
  Briefcase,
  Globe,
  Mail,
  Phone,
  BookOpen,
  Building,
  Clock,
  Edit3,
  Check,
  Plus,
  Loader2,
  Receipt,
} from "lucide-react";

const GENDERS = ["Male", "Female", "I rather not say"];

const INDUSTRIES = [
  "Technology",
  "Healthcare",
  "Finance",
  "Education",
  "Entertainment",
  "Marketing",
  "Real Estate",
  "Hospitality",
  "Retail",
  "Energy",
  "Manufacturing",
  "Legal",
  "Other",
];

const TIMEZONES = Intl.supportedValuesOf("timeZone");

const TABS = [
  { id: "profile", label: "My Profile", icon: User },
  { id: "security", label: "Security", icon: Lock },
  { id: "teams", label: "Teams", icon: Users },
  { id: "member", label: "Team Member", icon: UserCheck },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "billing", label: "Billing", icon: CreditCard },
  { id: "export", label: "Data Export", icon: Download },
];

const EMPTY_FORM = {
  firstName: "",
  lastName: "",
  email: "",
  gender: "",
  tZone: "",
  country: "",
  orgName: "",
  orgWebsite: "",
  orgIndustry: "",
  avatar: "",
  jobTitle: "",
  location: "",
  phone: "",
  bio: "",
  cityState: "",
  postalCode: "",
  taxId: "",
};

const EMPTY_NOTIFY_PREFS: NotificationPreferences = {
  registrations: false,
  rsvps: false,
  critical: false,
  chat: false,
  marketing: false,
};

const ShowProfile = () => {
  const { user, loading: authLoading, refreshUser, resetPassword } = useAuth();
  const [activeTab, setActiveTab] = useState<string>("profile");

  const [profileData, setProfileData] = useState<any | null>(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState<boolean>(true);

  // Edit card toggles
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isEditingPersonal, setIsEditingPersonal] = useState(false);
  const [isEditingAddress, setIsEditingAddress] = useState(false);
  const [isEditingOrg, setIsEditingOrg] = useState(false);

  // General state
  const [isSaving, setIsSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<"json" | "csv" | null>(null);

  // Status feedback modals
  const [statusModal, setStatusModal] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    variant: "success" | "error";
  }>({
    isOpen: false,
    title: "",
    description: "",
    variant: "success",
  });

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  // Form Fields State (populated strictly from backend)
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [notifyPreferences, setNotifyPreferences] =
    useState<NotificationPreferences>(EMPTY_NOTIFY_PREFS);
  const [isSavingNotify, setIsSavingNotify] = useState(false);
  const [recentNotifications, setRecentNotifications] = useState<ApiNotification[]>([]);
  const [loadingNotifications, setLoadingNotifications] = useState(false);

  const [countryData, setCountryData] = useState<any[]>([]);

  const populateFromUser = useCallback((u: any) => {
    if (!u) return;
    const cityState = u.cityState || u.state || u.city || "";
    const country = u.country || "";
    const derivedLocation =
      u.location || [cityState, country].filter(Boolean).join(", ");

    setFormData({
      firstName: u.firstName || "",
      lastName: u.lastName || "",
      email: u.email || "",
      gender: u.gender || "",
      tZone: u.timezone || u.tZone || "",
      country,
      orgName: u.organisationName || u.orgName || "",
      orgWebsite: u.organisationWebsite || u.orgWebsite || "",
      orgIndustry: u.organisationIndustry || u.orgIndustry || "",
      avatar: u.avatar || u.avatarUrl || "",
      jobTitle: u.jobTitle || "",
      location: derivedLocation,
      phone: u.phone || u.phoneNumber || "",
      bio: u.bio || "",
      cityState,
      postalCode: u.postalCode || u.zipCode || "",
      taxId: u.taxId || "",
    });

    if (u.notificationPreferences && typeof u.notificationPreferences === "object") {
      setNotifyPreferences({
        registrations: Boolean(u.notificationPreferences.registrations),
        rsvps: Boolean(u.notificationPreferences.rsvps),
        critical: Boolean(u.notificationPreferences.critical),
        chat: Boolean(u.notificationPreferences.chat),
        marketing: Boolean(u.notificationPreferences.marketing),
      });
    } else {
      setNotifyPreferences(EMPTY_NOTIFY_PREFS);
    }
  }, []);

  const fetchProfile = useCallback(async () => {
    setIsLoadingProfile(true);
    const { data, error } = await profileService.getMyProfile();
    if (!error && data) {
      const uid = data.id || data._id;
      if (uid && typeof window !== "undefined") {
        try {
          localStorage.removeItem(`eventeev_profile_extras_${uid}`);
        } catch {}
      }
      setProfileData(data);
      populateFromUser(data);
    } else if (user) {
      setProfileData(user);
      populateFromUser(user);
    }
    setIsLoadingProfile(false);
  }, [populateFromUser, user]);

  useEffect(() => {
    if (!authLoading) {
      fetchProfile();
    }
  }, [authLoading, fetchProfile]);

  useEffect(() => {
    fetch("https://countriesnow.space/api/v0.1/countries/states")
      .then((res) => res.json())
      .then((data) => {
        if (!data.error && data.data) {
          setCountryData(data.data);
        }
      })
      .catch((err) => console.error("Error fetching countries:", err));
  }, []);

  const activeUser = profileData || user;
  const activeUserId = activeUser?.id || activeUser?._id || "";
  const fullName = `${formData.firstName} ${formData.lastName}`.trim();

  const handleInputChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleCancelEdit = (section: "profile" | "personal" | "address" | "org") => {
    populateFromUser(activeUser);
    if (section === "profile") setIsEditingProfile(false);
    if (section === "personal") setIsEditingPersonal(false);
    if (section === "address") setIsEditingAddress(false);
    if (section === "org") setIsEditingOrg(false);
  };

  const handleSaveCard = async (section: "profile" | "personal" | "address" | "org") => {
    if (!activeUserId) return;
    setIsSaving(true);
    try {
      const payload = {
        firstName: formData.firstName,
        lastName: formData.lastName,
        gender: formData.gender,
        tZone: formData.tZone,
        country: formData.country,
        avatar: formData.avatar,
        orgName: formData.orgName,
        orgWebsite: formData.orgWebsite,
        orgIndustry: formData.orgIndustry,
        jobTitle: formData.jobTitle,
        location: formData.location,
        phone: formData.phone,
        bio: formData.bio,
        cityState: formData.cityState,
        postalCode: formData.postalCode,
        taxId: formData.taxId,
      };

      const profileResult = await profileService.updateUserProfile(activeUserId, payload);
      if (profileResult.error) {
        throw new Error(profileResult.error.message || "Failed to update profile details");
      }

      if (section === "org") {
        const orgResult = await profileService.updateOrganisationDetails({
          orgName: formData.orgName,
          orgWebsite: formData.orgWebsite,
          orgIndustry: formData.orgIndustry,
        });
        if (orgResult.error) {
          console.warn("Organisation-specific detail syncing warning:", orgResult.error);
        }
      }

      await refreshUser();
      const { data: freshProfile } = await profileService.getMyProfile();
      const nextUser = freshProfile || profileResult.data;
      if (nextUser && typeof nextUser === "object") {
        setProfileData(nextUser);
        populateFromUser(nextUser);
      }

      if (section === "profile") setIsEditingProfile(false);
      if (section === "personal") setIsEditingPersonal(false);
      if (section === "address") setIsEditingAddress(false);
      if (section === "org") setIsEditingOrg(false);

      setStatusModal({
        isOpen: true,
        title: "Profile Saved",
        description: "Your profile changes have been saved to the server.",
        variant: "success",
      });
    } catch (err: any) {
      console.error("Failed to save profile cards:", err);
      setStatusModal({
        isOpen: true,
        title: "Update Failed",
        description: err.message || "An error occurred while saving your profile.",
        variant: "error",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleAvatarClick = () => {
    fileInputRef.current?.click();
  };

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingAvatar(true);
    try {
      const { data, error } = await uploadService.uploadImage(file);
      if (error) {
        throw new Error(error.message || "Failed to upload avatar image");
      }
      if (data?.url) {
        setFormData((prev) => ({ ...prev, avatar: data.url }));

        if (activeUserId) {
          const profileResult = await profileService.updateUserProfile(activeUserId, {
            avatar: data.url,
          });
          if (profileResult.error) {
            throw new Error(
              profileResult.error.message || "Failed to save new avatar to your profile"
            );
          }
          await refreshUser();
          const { data: freshProfile } = await profileService.getMyProfile();
          if (freshProfile) {
            setProfileData(freshProfile);
            populateFromUser(freshProfile);
          }
        }

        setStatusModal({
          isOpen: true,
          title: "Avatar Updated",
          description: "Your new profile picture has been uploaded and saved.",
          variant: "success",
        });
      }
    } catch (err: any) {
      console.error("Failed to upload avatar:", err);
      setStatusModal({
        isOpen: true,
        title: "Avatar Upload Error",
        description: err.message || "An error occurred while uploading your avatar.",
        variant: "error",
      });
    } finally {
      setIsUploadingAvatar(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  // ----------------------------------------------------
  // SUB-PANE COMPONENT 1: My Profile
  // ----------------------------------------------------
  const renderMyProfileTab = () => {
    return (
      <div className="space-y-6 animate-fadeIn">
        {/* CARD 1: PROFILE SUMMARY */}
        <div className="bg-white border border-[#E4E7EC] rounded-2xl shadow-sm overflow-hidden transition-all duration-300 hover:shadow-md">
          <div className="p-6 md:p-8 flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="flex flex-col sm:flex-row items-center gap-6 text-center sm:text-left">
              <div className="relative group cursor-pointer" onClick={handleAvatarClick}>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleAvatarFileChange}
                  accept="image/*"
                  className="hidden"
                />
                <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-[#FFECE5] shadow-sm flex justify-center items-center bg-[#eb5017]/10">
                  {isUploadingAvatar ? (
                    <Loader2 className="w-8 h-8 animate-spin text-[#eb5017]" />
                  ) : (
                    <Avatar
                      src={formData.avatar}
                      name={fullName}
                      fallback={formData.email}
                      isBigger={true}
                      disableLink={true}
                      className="w-full h-full text-2xl"
                    />
                  )}
                </div>
                {!isUploadingAvatar && (
                  <div className="absolute inset-0 bg-black/45 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-200">
                    <Camera className="w-5 h-5 text-white" />
                  </div>
                )}
              </div>

              <div className="space-y-1">
                {isEditingProfile ? (
                  <div className="space-y-2">
                    <Input
                      value={fullName || formData.email}
                      disabled
                      className="h-10 text-lg font-bold text-[#1D2739] max-w-[240px] bg-gray-50 border-[#D0D5DD] rounded-lg"
                    />
                    <div className="flex gap-2">
                      <Input
                        placeholder="Job Title"
                        value={formData.jobTitle}
                        onChange={(e) => handleInputChange("jobTitle", e.target.value)}
                        className="h-8 text-sm text-[#475367] border-[#D0D5DD] rounded-lg"
                      />
                      <Input
                        placeholder="Location"
                        value={formData.location}
                        onChange={(e) => handleInputChange("location", e.target.value)}
                        className="h-8 text-sm text-[#475367] border-[#D0D5DD] rounded-lg"
                      />
                    </div>
                  </div>
                ) : (
                  <>
                    <h2 className="text-[#1D2739] font-sans font-bold text-2xl tracking-tight flex items-center gap-2">
                      {fullName || formData.email || "Not provided"}
                    </h2>
                    <p className="text-base font-semibold text-[#eb5017] flex items-center justify-center sm:justify-start gap-1">
                      <Briefcase className="w-4 h-4 text-[#eb5017]/70" />
                      {formData.jobTitle ? (
                        formData.jobTitle
                      ) : (
                        <span className="text-sm font-normal text-[#667185]">
                          No job title set
                        </span>
                      )}
                    </p>
                    <p className="text-sm font-normal text-[#667185] flex items-center justify-center sm:justify-start gap-1">
                      <MapPin className="w-4 h-4 text-[#667185]/70" />
                      {formData.location || "No location set"}
                    </p>
                  </>
                )}
              </div>
            </div>

            <div className="flex sm:flex-col justify-end gap-2 w-full sm:w-auto border-t sm:border-t-0 pt-4 sm:pt-0">
              {isEditingProfile ? (
                <div className="flex gap-2 w-full">
                  <button
                    onClick={() => handleCancelEdit("profile")}
                    className="flex-1 sm:flex-none h-10 px-4 flex justify-center items-center text-xs font-semibold text-[#344054] border border-[#D0D5DD] rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => handleSaveCard("profile")}
                    disabled={isSaving}
                    className="flex-1 sm:flex-none h-10 px-4 flex justify-center items-center text-xs font-semibold text-white bg-[#eb5017] rounded-lg hover:bg-[#eb5017]/90 transition-colors gap-1 disabled:opacity-50"
                  >
                    {isSaving ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Check className="w-3.5 h-3.5" />
                    )}
                    Save
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setIsEditingProfile(true)}
                  className="w-full sm:w-auto h-10 px-5 flex justify-center items-center gap-2 text-[#344054] font-semibold text-sm border border-[#D0D5DD] bg-white rounded-lg hover:bg-gray-50 transition-all duration-200 shadow-sm"
                >
                  <Edit3 className="w-4 h-4 text-[#667185]" />
                  Edit Profile
                </button>
              )}
            </div>
          </div>
        </div>

        {/* CARD 2: PERSONAL INFORMATION */}
        <div className="bg-white border border-[#E4E7EC] rounded-2xl shadow-sm transition-all duration-300 hover:shadow-md">
          <div className="p-6 md:p-8 space-y-6">
            <div className="flex items-center justify-between border-b border-[#F0F2F5] pb-4">
              <div>
                <h3 className="text-lg font-bold text-[#1D2739]">Personal Information</h3>
                <p className="text-xs text-[#667185] mt-0.5">
                  Manage your core account credentials and bio.
                </p>
              </div>

              {!isEditingPersonal && (
                <button
                  onClick={() => setIsEditingPersonal(true)}
                  className="h-9 px-4 flex justify-center items-center gap-1.5 text-[#344054] font-semibold text-xs border border-[#D0D5DD] bg-white rounded-lg hover:bg-gray-50 transition-colors shadow-sm"
                >
                  <Edit3 className="w-3.5 h-3.5 text-[#667185]" />
                  Edit
                </button>
              )}
            </div>

            {isEditingPersonal ? (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-[#344054]">First Name</Label>
                    <Input
                      value={formData.firstName}
                      onChange={(e) => handleInputChange("firstName", e.target.value)}
                      placeholder="Enter first name"
                      className="h-10 border-[#D0D5DD] rounded-lg focus-visible:ring-[#eb5017]/25 focus-visible:border-[#eb5017]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-[#344054]">Last Name</Label>
                    <Input
                      value={formData.lastName}
                      onChange={(e) => handleInputChange("lastName", e.target.value)}
                      placeholder="Enter last name"
                      className="h-10 border-[#D0D5DD] rounded-lg focus-visible:ring-[#eb5017]/25 focus-visible:border-[#eb5017]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-[#344054]">Email Address</Label>
                    <Input
                      value={formData.email}
                      disabled
                      className="h-10 border-[#D0D5DD] rounded-lg bg-gray-50 text-gray-500 cursor-not-allowed focus-visible:ring-[#eb5017]/25 focus-visible:border-[#eb5017]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-[#344054]">Phone Number</Label>
                    <Input
                      value={formData.phone}
                      onChange={(e) => handleInputChange("phone", e.target.value)}
                      placeholder="Enter phone number"
                      className="h-10 border-[#D0D5DD] rounded-lg focus-visible:ring-[#eb5017]/25 focus-visible:border-[#eb5017]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-[#344054]">Gender</Label>
                    <Select
                      value={formData.gender || undefined}
                      onValueChange={(val) => handleInputChange("gender", val)}
                    >
                      <SelectTrigger className="h-10 w-full border-[#D0D5DD] rounded-lg">
                        <SelectValue placeholder="Select Gender" />
                      </SelectTrigger>
                      <SelectContent className="bg-white">
                        {GENDERS.map((g) => (
                          <SelectItem key={g} value={g}>
                            {g}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-[#344054]">Time Zone</Label>
                    <Select
                      value={formData.tZone || undefined}
                      onValueChange={(val) => handleInputChange("tZone", val)}
                    >
                      <SelectTrigger className="h-10 w-full border-[#D0D5DD] rounded-lg">
                        <SelectValue placeholder="Select Time Zone" />
                      </SelectTrigger>
                      <SelectContent className="bg-white max-h-60 overflow-y-auto">
                        {TIMEZONES.map((t) => (
                          <SelectItem key={t} value={t}>
                            {t}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-[#344054]">Bio Description</Label>
                  <textarea
                    value={formData.bio}
                    onChange={(e) => handleInputChange("bio", e.target.value)}
                    placeholder="Write a short bio..."
                    rows={3}
                    className="w-full text-sm border border-[#D0D5DD] rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-[#eb5017]/25 focus:border-[#eb5017] transition-all bg-white"
                  />
                </div>

                <div className="flex justify-end gap-2 border-t border-[#F0F2F5] pt-4">
                  <button
                    onClick={() => handleCancelEdit("personal")}
                    className="h-10 px-4 text-xs font-semibold text-[#344054] border border-[#D0D5DD] rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => handleSaveCard("personal")}
                    disabled={isSaving}
                    className="h-10 px-5 text-xs font-semibold text-white bg-[#eb5017] rounded-lg hover:bg-[#eb5017]/90 transition-colors flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {isSaving ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Check className="w-3.5 h-3.5" />
                    )}
                    Save Changes
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-y-6 gap-x-12">
                <div className="space-y-1">
                  <span className="text-xs text-[#667185] font-normal uppercase tracking-wider block">
                    First Name
                  </span>
                  <span className="text-sm font-semibold text-[#1D2739] block">
                    {formData.firstName || "Not provided"}
                  </span>
                </div>
                <div className="space-y-1">
                  <span className="text-xs text-[#667185] font-normal uppercase tracking-wider block">
                    Last Name
                  </span>
                  <span className="text-sm font-semibold text-[#1D2739] block">
                    {formData.lastName || "Not provided"}
                  </span>
                </div>
                <div className="space-y-1">
                  <span className="text-xs text-[#667185] font-normal uppercase tracking-wider block">
                    Email Address
                  </span>
                  <span className="text-sm font-semibold text-[#1D2739] flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-[#667185]/70" />
                    {formData.email || "Not provided"}
                  </span>
                </div>
                <div className="space-y-1">
                  <span className="text-xs text-[#667185] font-normal uppercase tracking-wider block">
                    Phone Number
                  </span>
                  <span className="text-sm font-semibold text-[#1D2739] flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-[#667185]/70" />
                    {formData.phone || "Not provided"}
                  </span>
                </div>
                <div className="space-y-1">
                  <span className="text-xs text-[#667185] font-normal uppercase tracking-wider block">
                    Gender
                  </span>
                  <span className="text-sm font-semibold text-[#1D2739] block">
                    {formData.gender || "Not provided"}
                  </span>
                </div>
                <div className="space-y-1">
                  <span className="text-xs text-[#667185] font-normal uppercase tracking-wider block">
                    Time Zone
                  </span>
                  <span className="text-sm font-semibold text-[#1D2739] flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#667185]/70" />
                    {formData.tZone || "Not provided"}
                  </span>
                </div>
                <div className="space-y-1 md:col-span-2">
                  <span className="text-xs text-[#667185] font-normal uppercase tracking-wider block">
                    Bio
                  </span>
                  <span className="text-sm font-semibold text-[#344054] leading-relaxed flex items-start gap-2">
                    <BookOpen className="w-4 h-4 text-[#667185]/50 mt-0.5 shrink-0" />
                    {formData.bio || "Not provided"}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* CARD 3: ADDRESS */}
        <div className="bg-white border border-[#E4E7EC] rounded-2xl shadow-sm transition-all duration-300 hover:shadow-md">
          <div className="p-6 md:p-8 space-y-6">
            <div className="flex items-center justify-between border-b border-[#F0F2F5] pb-4">
              <div>
                <h3 className="text-lg font-bold text-[#1D2739]">Address details</h3>
                <p className="text-xs text-[#667185] mt-0.5">
                  Physical location details and tax references.
                </p>
              </div>

              {!isEditingAddress && (
                <button
                  onClick={() => setIsEditingAddress(true)}
                  className="h-9 px-4 flex justify-center items-center gap-1.5 text-[#344054] font-semibold text-xs border border-[#D0D5DD] bg-white rounded-lg hover:bg-gray-50 transition-colors shadow-sm"
                >
                  <Edit3 className="w-3.5 h-3.5 text-[#667185]" />
                  Edit
                </button>
              )}
            </div>

            {isEditingAddress ? (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-[#344054]">Country</Label>
                    <Select
                      value={formData.country || undefined}
                      onValueChange={(val) => {
                        handleInputChange("country", val);
                        handleInputChange("cityState", "");
                      }}
                    >
                      <SelectTrigger className="h-10 w-full border-[#D0D5DD] rounded-lg">
                        <SelectValue placeholder="Select Country" />
                      </SelectTrigger>
                      <SelectContent className="bg-white max-h-60 overflow-y-auto">
                        {countryData.map((c: any) => (
                          <SelectItem key={c.iso3 || c.name} value={c.name}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-[#344054]">City / State</Label>
                    {(() => {
                      const selectedCountryObj = countryData.find(
                        (c: any) => c.name === formData.country
                      );
                      const availableStates = selectedCountryObj?.states || [];

                      return availableStates.length > 0 ? (
                        <Select
                          value={formData.cityState || undefined}
                          onValueChange={(val) => handleInputChange("cityState", val)}
                        >
                          <SelectTrigger className="h-10 w-full border-[#D0D5DD] rounded-lg">
                            <SelectValue placeholder="Select State/City" />
                          </SelectTrigger>
                          <SelectContent className="bg-white max-h-60 overflow-y-auto">
                            {availableStates.map((s: any) => (
                              <SelectItem key={s.state_code || s.name} value={s.name}>
                                {s.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <Input
                          value={formData.cityState}
                          onChange={(e) => handleInputChange("cityState", e.target.value)}
                          className="h-10 border-[#D0D5DD] rounded-lg focus-visible:ring-[#eb5017]/25 focus-visible:border-[#eb5017]"
                          placeholder="Type city/state"
                        />
                      );
                    })()}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-[#344054]">Postal Code</Label>
                    <Input
                      value={formData.postalCode}
                      onChange={(e) => handleInputChange("postalCode", e.target.value)}
                      placeholder="Enter postal code"
                      className="h-10 border-[#D0D5DD] rounded-lg focus-visible:ring-[#eb5017]/25 focus-visible:border-[#eb5017]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-[#344054]">TAX ID</Label>
                    <Input
                      value={formData.taxId}
                      onChange={(e) => handleInputChange("taxId", e.target.value)}
                      placeholder="Enter tax ID"
                      className="h-10 border-[#D0D5DD] rounded-lg focus-visible:ring-[#eb5017]/25 focus-visible:border-[#eb5017]"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 border-t border-[#F0F2F5] pt-4">
                  <button
                    onClick={() => handleCancelEdit("address")}
                    className="h-10 px-4 text-xs font-semibold text-[#344054] border border-[#D0D5DD] rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => handleSaveCard("address")}
                    disabled={isSaving}
                    className="h-10 px-5 text-xs font-semibold text-white bg-[#eb5017] rounded-lg hover:bg-[#eb5017]/90 transition-colors flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {isSaving ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Check className="w-3.5 h-3.5" />
                    )}
                    Save Changes
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-y-6 gap-x-12">
                <div className="space-y-1">
                  <span className="text-xs text-[#667185] font-normal uppercase tracking-wider block">
                    Country
                  </span>
                  <span className="text-sm font-semibold text-[#1D2739] flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-[#667185]/70" />
                    {formData.country || "Not provided"}
                  </span>
                </div>
                <div className="space-y-1">
                  <span className="text-xs text-[#667185] font-normal uppercase tracking-wider block">
                    City / State
                  </span>
                  <span className="text-sm font-semibold text-[#1D2739] block">
                    {formData.cityState || "Not provided"}
                  </span>
                </div>
                <div className="space-y-1">
                  <span className="text-xs text-[#667185] font-normal uppercase tracking-wider block">
                    Postal Code
                  </span>
                  <span className="text-sm font-semibold text-[#1D2739] block">
                    {formData.postalCode || "Not provided"}
                  </span>
                </div>
                <div className="space-y-1">
                  <span className="text-xs text-[#667185] font-normal uppercase tracking-wider block">
                    TAX ID
                  </span>
                  <span
                    className={`text-sm font-semibold text-[#1D2739] block ${
                      formData.taxId ? "uppercase" : ""
                    }`}
                  >
                    {formData.taxId || "Not provided"}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* CARD 4: ORGANISATION */}
        <div className="bg-white border border-[#E4E7EC] rounded-2xl shadow-sm transition-all duration-300 hover:shadow-md">
          <div className="p-6 md:p-8 space-y-6">
            <div className="flex items-center justify-between border-b border-[#F0F2F5] pb-4">
              <div>
                <h3 className="text-lg font-bold text-[#1D2739]">Organisation details</h3>
                <p className="text-xs text-[#667185] mt-0.5">
                  Your official organisation branding credentials.
                </p>
              </div>

              {!isEditingOrg && (
                <button
                  onClick={() => setIsEditingOrg(true)}
                  className="h-9 px-4 flex justify-center items-center gap-1.5 text-[#344054] font-semibold text-xs border border-[#D0D5DD] bg-white rounded-lg hover:bg-gray-50 transition-colors shadow-sm"
                >
                  <Edit3 className="w-3.5 h-3.5 text-[#667185]" />
                  Edit
                </button>
              )}
            </div>

            {isEditingOrg ? (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-[#344054]">
                      Organisation Name
                    </Label>
                    <Input
                      value={formData.orgName}
                      onChange={(e) => handleInputChange("orgName", e.target.value)}
                      placeholder="Enter organisation name"
                      className="h-10 border-[#D0D5DD] rounded-lg focus-visible:ring-[#eb5017]/25 focus-visible:border-[#eb5017]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-[#344054]">
                      Organisation Website
                    </Label>
                    <Input
                      value={formData.orgWebsite}
                      onChange={(e) => handleInputChange("orgWebsite", e.target.value)}
                      placeholder="https://example.com"
                      className="h-10 border-[#D0D5DD] rounded-lg focus-visible:ring-[#eb5017]/25 focus-visible:border-[#eb5017]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-[#344054]">
                      Organisation Industry
                    </Label>
                    <Select
                      value={formData.orgIndustry || undefined}
                      onValueChange={(val) => handleInputChange("orgIndustry", val)}
                    >
                      <SelectTrigger className="h-10 w-full border-[#D0D5DD] rounded-lg">
                        <SelectValue placeholder="Select Industry" />
                      </SelectTrigger>
                      <SelectContent className="bg-white">
                        {INDUSTRIES.map((i) => (
                          <SelectItem key={i} value={i}>
                            {i}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="flex justify-end gap-2 border-t border-[#F0F2F5] pt-4">
                  <button
                    onClick={() => handleCancelEdit("org")}
                    className="h-10 px-4 text-xs font-semibold text-[#344054] border border-[#D0D5DD] rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => handleSaveCard("org")}
                    disabled={isSaving}
                    className="h-10 px-5 text-xs font-semibold text-white bg-[#eb5017] rounded-lg hover:bg-[#eb5017]/90 transition-colors flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {isSaving ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Check className="w-3.5 h-3.5" />
                    )}
                    Save Changes
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-y-6 gap-x-12">
                <div className="space-y-1">
                  <span className="text-xs text-[#667185] font-normal uppercase tracking-wider block">
                    Company Name
                  </span>
                  <span className="text-sm font-semibold text-[#1D2739] flex items-center gap-1.5">
                    <Building className="w-3.5 h-3.5 text-[#667185]/70" />
                    {formData.orgName || "Not configured"}
                  </span>
                </div>
                <div className="space-y-1">
                  <span className="text-xs text-[#667185] font-normal uppercase tracking-wider block">
                    Website Link
                  </span>
                  {formData.orgWebsite ? (
                    <a
                      href={formData.orgWebsite}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-semibold text-[#eb5017] hover:underline block break-all"
                    >
                      {formData.orgWebsite}
                    </a>
                  ) : (
                    <span className="text-sm font-semibold text-[#667185] block">
                      Not configured
                    </span>
                  )}
                </div>
                <div className="space-y-1">
                  <span className="text-xs text-[#667185] font-normal uppercase tracking-wider block">
                    Industry Domain
                  </span>
                  <span className="text-sm font-semibold text-[#1D2739] block">
                    {formData.orgIndustry || "Not configured"}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  // ----------------------------------------------------
  // SUB-PANE COMPONENT 2: Security
  // ----------------------------------------------------
  const [securityData, setSecurityData] = useState({
    currentPass: "",
    newPass: "",
    confirmPass: "",
  });
  const [isSavingSecurity, setIsSavingSecurity] = useState(false);
  const [isSendingResetLink, setIsSendingResetLink] = useState(false);

  const handleSendSetPasswordLink = async () => {
    if (!formData.email) return;
    setIsSendingResetLink(true);
    const { error } = await resetPassword(formData.email);
    setIsSendingResetLink(false);

    if (error) {
      setStatusModal({
        isOpen: true,
        title: "Failed to Send Link",
        description:
          typeof error === "string"
            ? error
            : error.message || "Could not send password setup email. Please try again.",
        variant: "error",
      });
      return;
    }

    setStatusModal({
      isOpen: true,
      title: "Set-Password Email Sent",
      description: `We sent a link to ${formData.email}. Open it to set a password for your account.`,
      variant: "success",
    });
  };

  const handleSecurityChange = (field: string, val: string) => {
    setSecurityData((prev) => ({ ...prev, [field]: val }));
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!securityData.currentPass || !securityData.newPass || !securityData.confirmPass) {
      setStatusModal({
        isOpen: true,
        title: "Validation Incomplete",
        description: "Please fill in all password fields before saving.",
        variant: "error",
      });
      return;
    }
    if (securityData.newPass !== securityData.confirmPass) {
      setStatusModal({
        isOpen: true,
        title: "Password Mismatch",
        description: "Your new password and confirmation password do not match.",
        variant: "error",
      });
      return;
    }

    setIsSavingSecurity(true);
    const { data, error } = await profileService.changePassword(
      securityData.currentPass,
      securityData.newPass
    );
    setIsSavingSecurity(false);

    if (error) {
      setStatusModal({
        isOpen: true,
        title: "Password Update Failed",
        description:
          error.message ||
          "Unable to update password. Please verify your current password or use the Forgot Password flow.",
        variant: "error",
      });
      return;
    }

    setSecurityData({ currentPass: "", newPass: "", confirmPass: "" });
    setStatusModal({
      isOpen: true,
      title: "Password Updated",
      description: data?.message || "Your account password has been updated.",
      variant: "success",
    });
  };

  const renderSecurityTab = () => {
    const isGoogleOnlyAccount = activeUser?.hasPassword === false;

    if (isGoogleOnlyAccount) {
      return (
        <div className="bg-white border border-[#E4E7EC] rounded-2xl shadow-sm p-6 md:p-8 space-y-6 animate-fadeIn">
          <div>
            <h3 className="text-lg font-bold text-[#1D2739]">Set an Account Password</h3>
            <p className="text-xs text-[#667185] mt-0.5">
              You currently sign in with Google and don&apos;t have an Eventeev password yet.
            </p>
          </div>

          <div className="bg-gray-50 border border-[#E4E7EC] rounded-xl p-5 space-y-4">
            <p className="text-sm text-[#344054] leading-relaxed">
              To also sign in with your email (<span className="font-semibold text-[#1D2739]">{formData.email}</span>) and a password, we&apos;ll send a secure setup link to your inbox. Once set, you can sign in with either Google or your password.
            </p>
            <button
              type="button"
              onClick={handleSendSetPasswordLink}
              disabled={isSendingResetLink || !formData.email}
              className="h-11 px-6 font-semibold text-white bg-[#eb5017] rounded-lg hover:bg-[#eb5017]/90 transition-all shadow-sm shadow-[#eb5017]/10 inline-flex items-center gap-2 disabled:opacity-50"
            >
              {isSendingResetLink ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Mail className="w-4 h-4" />
              )}
              {isSendingResetLink ? "Sending Link..." : "Send Set-Password Link"}
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="bg-white border border-[#E4E7EC] rounded-2xl shadow-sm p-6 md:p-8 space-y-6 animate-fadeIn">
        <div>
          <h3 className="text-lg font-bold text-[#1D2739]">Change Security Password</h3>
          <p className="text-xs text-[#667185] mt-0.5">
            Update your account password to keep your workspace secure.
          </p>
        </div>

        <form onSubmit={handleUpdatePassword} className="space-y-5">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-[#344054]">Current Password</Label>
            <Input
              type="password"
              placeholder="••••••••••••"
              value={securityData.currentPass}
              onChange={(e) => handleSecurityChange("currentPass", e.target.value)}
              className="h-10 border-[#D0D5DD] rounded-lg focus-visible:ring-[#eb5017]/25 focus-visible:border-[#eb5017]"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-[#344054]">New Password</Label>
            <Input
              type="password"
              placeholder="••••••••••••"
              value={securityData.newPass}
              onChange={(e) => handleSecurityChange("newPass", e.target.value)}
              className="h-10 border-[#D0D5DD] rounded-lg focus-visible:ring-[#eb5017]/25 focus-visible:border-[#eb5017]"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-[#344054]">
              Confirm New Password
            </Label>
            <Input
              type="password"
              placeholder="••••••••••••"
              value={securityData.confirmPass}
              onChange={(e) => handleSecurityChange("confirmPass", e.target.value)}
              className="h-10 border-[#D0D5DD] rounded-lg focus-visible:ring-[#eb5017]/25 focus-visible:border-[#eb5017]"
            />
          </div>

          <div className="flex justify-end pt-4 border-t border-[#F0F2F5]">
            <button
              type="submit"
              disabled={isSavingSecurity}
              className="h-11 px-6 font-semibold text-white bg-[#eb5017] rounded-lg hover:bg-[#eb5017]/90 transition-all shadow-sm shadow-[#eb5017]/10 flex items-center gap-1.5 disabled:opacity-50"
            >
              {isSavingSecurity ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Lock className="w-4 h-4" />
              )}
              Update Password
            </button>
          </div>
        </form>
      </div>
    );
  };

  // ----------------------------------------------------
  // SUB-PANE COMPONENT 3: Teams
  // ----------------------------------------------------
  const [teamMembers, setTeamMembers] = useState<any[]>([]);
  const [loadingTeams, setLoadingTeams] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("Organizer");
  const [isSendingInvite, setIsSendingInvite] = useState(false);

  const fetchTeammates = useCallback(async () => {
    setLoadingTeams(true);
    const { data, error } = await profileService.getTeammates();
    setLoadingTeams(false);
    if (!error && Array.isArray(data)) {
      const mapped = data.map((item: any) => {
        const userObj = item.user;
        const fullTeammateName = userObj
          ? `${userObj.firstName || ""} ${userObj.lastName || ""}`.trim() ||
            userObj.name ||
            userObj.email ||
            item.email ||
            ""
          : item.email || "";
        const email = userObj?.email || item.email || "";
        const id = userObj
          ? userObj.id || userObj._id || ""
          : item.id || item._id || "";
        const avatar = userObj?.avatar || "";
        return {
          id,
          name: fullTeammateName,
          email,
          avatar,
          role: item.role || "",
          status: item.status || "",
        };
      });
      setTeamMembers(mapped);
    }
  }, []);

  useEffect(() => {
    if (activeTab === "teams" || activeTab === "member") {
      fetchTeammates();
    }
  }, [activeTab, fetchTeammates]);

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(inviteEmail)) {
      setStatusModal({
        isOpen: true,
        title: "Validation Error",
        description: "Please enter a valid email address.",
        variant: "error",
      });
      return;
    }

    setIsSendingInvite(true);
    const { data, error } = await profileService.inviteTeammate(
      inviteEmail.toLowerCase().trim(),
      inviteRole
    );
    setIsSendingInvite(false);

    if (error) {
      setStatusModal({
        isOpen: true,
        title: "Invitation Failed",
        description: error.message || "Failed to invite teammate. Please try again.",
        variant: "error",
      });
    } else {
      setInviteEmail("");
      setStatusModal({
        isOpen: true,
        title: "Team Invite Sent",
        description:
          data?.message || `Invitation sent to ${inviteEmail} as ${inviteRole}.`,
        variant: "success",
      });
      fetchTeammates();
    }
  };

  const handleDeleteTeamMember = async (index: number) => {
    const memberToDelete = teamMembers[index];
    if (!memberToDelete?.id) return;
    if (memberToDelete.role === "Owner") {
      setStatusModal({
        isOpen: true,
        title: "Access Restricted",
        description: "The primary workspace Owner cannot be removed from the team.",
        variant: "error",
      });
      return;
    }

    const { error } = await profileService.removeTeammate(memberToDelete.id);

    if (error) {
      setStatusModal({
        isOpen: true,
        title: "Removal Failed",
        description: error.message || "Failed to remove teammate. Please try again.",
        variant: "error",
      });
    } else {
      setStatusModal({
        isOpen: true,
        title: "Team Member Removed",
        description: `${memberToDelete.name || memberToDelete.email} has been removed from the workspace.`,
        variant: "success",
      });
      fetchTeammates();
    }
  };

  const renderTeamsTab = () => {
    return (
      <div className="space-y-6 animate-fadeIn">
        {/* INVITE BOX */}
        <div className="bg-white border border-[#E4E7EC] rounded-2xl shadow-sm p-6 md:p-8 space-y-5">
          <div>
            <h3 className="text-lg font-bold text-[#1D2739]">Invite Team Members</h3>
            <p className="text-xs text-[#667185] mt-0.5">
              Invite teammates to collaborate on your workspace events.
            </p>
          </div>

          <form
            onSubmit={handleSendInvite}
            className="flex flex-col sm:flex-row items-end gap-4 bg-gray-50 border border-[#E4E7EC] p-4 rounded-xl"
          >
            <div className="flex-1 space-y-1 w-full">
              <Label className="text-xs font-semibold text-[#344054]">Teammate Email</Label>
              <Input
                type="email"
                placeholder="colleague@domain.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                className="h-10 border-[#D0D5DD] bg-white rounded-lg focus-visible:ring-[#eb5017]/25 focus-visible:border-[#eb5017]"
                disabled={isSendingInvite}
              />
            </div>
            <div className="w-full sm:w-48 space-y-1">
              <Label className="text-xs font-semibold text-[#344054]">
                Assign Access Role
              </Label>
              <Select
                value={inviteRole}
                onValueChange={(val) => setInviteRole(val)}
                disabled={isSendingInvite}
              >
                <SelectTrigger className="h-10 w-full border-[#D0D5DD] bg-white rounded-lg">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-white">
                  <SelectItem value="Organizer">Organizer</SelectItem>
                  <SelectItem value="Coordinator">Coordinator</SelectItem>
                  <SelectItem value="Staff">Event Staff</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <button
              type="submit"
              disabled={isSendingInvite || !inviteEmail}
              className="w-full sm:w-auto h-10 px-5 flex items-center justify-center gap-1.5 text-xs font-semibold text-white bg-[#eb5017] rounded-lg hover:bg-[#eb5017]/90 transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
            >
              {isSendingInvite ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              {isSendingInvite ? "Inviting..." : "Send Invite"}
            </button>
          </form>
        </div>

        {/* TEAM BOARD */}
        <div className="bg-white border border-[#E4E7EC] rounded-2xl shadow-sm overflow-hidden">
          <div className="p-6 border-b border-[#F0F2F5]">
            <h4 className="text-md font-bold text-[#1D2739]">Active Teammates</h4>
            <p className="text-xs text-[#667185] mt-0.5">
              Members currently assigned to your workspace.
            </p>
          </div>

          {loadingTeams ? (
            <div className="p-12 flex flex-col items-center justify-center space-y-3">
              <Loader2 className="w-8 h-8 text-[#eb5017] animate-spin" />
              <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">
                Loading Teammates...
              </p>
            </div>
          ) : teamMembers.length === 0 ? (
            <div className="p-12 text-center text-gray-400 space-y-2">
              <p className="text-sm font-bold">No teammates found</p>
              <p className="text-xs">
                Invite colleagues above to build your event organization team.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#F0F2F5] overflow-x-auto">
              {teamMembers.map((m, idx) => (
                <div
                  key={m.id || idx}
                  className="p-4 md:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F9FAFB]/50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <Avatar
                      src={m.avatar}
                      name={m.name}
                      fallback={m.email}
                      disableLink={true}
                    />
                    <div>
                      <h5 className="text-sm font-semibold text-[#1D2739]">
                        {m.name || m.email}
                      </h5>
                      <p className="text-xs text-[#667185]">{m.email}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 justify-between sm:justify-end w-full sm:w-auto">
                    <div className="flex items-center gap-2">
                      {m.role && (
                        <span className="text-xs font-semibold px-2.5 py-1 bg-gray-100 text-gray-700 rounded-full border border-gray-200">
                          {m.role}
                        </span>
                      )}
                      {m.status && (
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase tracking-wide ${
                            m.status === "Active"
                              ? "bg-green-50 border-green-200 text-green-700"
                              : "bg-orange-50 border-orange-200 text-orange-700"
                          }`}
                        >
                          {m.status}
                        </span>
                      )}
                    </div>

                    {m.role !== "Owner" ? (
                      <button
                        onClick={() => handleDeleteTeamMember(idx)}
                        className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all duration-200 shrink-0 cursor-pointer"
                        title="Remove Teammate"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    ) : (
                      <div className="w-8 shrink-0" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  // ----------------------------------------------------
  // SUB-PANE COMPONENT 4: Team Member (Backend Membership Info)
  // ----------------------------------------------------
  const renderTeamMemberTab = () => {
    const memberSince = activeUser?.createdAt
      ? new Date(activeUser.createdAt).toLocaleDateString(undefined, {
          year: "numeric",
          month: "short",
          day: "numeric",
        })
      : "Not available";

    const accountRole =
      activeUser?.role || activeUser?.accountType || "Not specified";
    const verificationStatus =
      typeof activeUser?.isVerified === "boolean"
        ? activeUser.isVerified
          ? "Verified"
          : "Unverified"
        : "Active";

    return (
      <div className="bg-white border border-[#E4E7EC] rounded-2xl shadow-sm p-6 md:p-8 space-y-6 animate-fadeIn">
        <div>
          <h3 className="text-lg font-bold text-[#1D2739]">Workspace Membership</h3>
          <p className="text-xs text-[#667185] mt-0.5">
            Your account role and workspace details from the server.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-y-6 gap-x-12 pt-2">
          <div className="space-y-1">
            <span className="text-xs text-[#667185] font-normal uppercase tracking-wider block">
              Member Name
            </span>
            <span className="text-sm font-semibold text-[#1D2739] block">
              {fullName || "Not provided"}
            </span>
          </div>
          <div className="space-y-1">
            <span className="text-xs text-[#667185] font-normal uppercase tracking-wider block">
              Account Email
            </span>
            <span className="text-sm font-semibold text-[#1D2739] block">
              {formData.email || "Not provided"}
            </span>
          </div>
          <div className="space-y-1">
            <span className="text-xs text-[#667185] font-normal uppercase tracking-wider block">
              Account Role
            </span>
            <span className="text-sm font-semibold text-[#1D2739] capitalize block">
              {accountRole}
            </span>
          </div>
          <div className="space-y-1">
            <span className="text-xs text-[#667185] font-normal uppercase tracking-wider block">
              Verification Status
            </span>
            <span className="text-sm font-semibold text-[#1D2739] block">
              {verificationStatus}
            </span>
          </div>
          <div className="space-y-1">
            <span className="text-xs text-[#667185] font-normal uppercase tracking-wider block">
              Organisation
            </span>
            <span className="text-sm font-semibold text-[#1D2739] block">
              {formData.orgName || "Not configured"}
            </span>
          </div>
          <div className="space-y-1">
            <span className="text-xs text-[#667185] font-normal uppercase tracking-wider block">
              Member Since
            </span>
            <span className="text-sm font-semibold text-[#1D2739] block">
              {memberSince}
            </span>
          </div>
          <div className="space-y-1">
            <span className="text-xs text-[#667185] font-normal uppercase tracking-wider block">
              Workspace Teammates
            </span>
            <span className="text-sm font-semibold text-[#1D2739] block">
              {loadingTeams ? "Loading..." : teamMembers.length}
            </span>
          </div>
        </div>
      </div>
    );
  };

  // ----------------------------------------------------
  // SUB-PANE COMPONENT 5: Notifications
  // ----------------------------------------------------
  const fetchRecentNotifications = useCallback(async () => {
    setLoadingNotifications(true);
    const { data, error } = await notificationService.getNotifications(1, 10);
    setLoadingNotifications(false);
    if (!error && data?.notifications) {
      setRecentNotifications(data.notifications);
    }
  }, []);

  useEffect(() => {
    if (activeTab === "notifications") {
      fetchRecentNotifications();
    }
  }, [activeTab, fetchRecentNotifications]);

  const handleToggleNotify = async (key: keyof NotificationPreferences) => {
    if (!activeUserId || isSavingNotify) return;
    const previous = notifyPreferences;
    const updated: NotificationPreferences = {
      ...notifyPreferences,
      [key]: !notifyPreferences[key],
    };
    setNotifyPreferences(updated);
    setIsSavingNotify(true);

    const { error } = await profileService.updateUserProfile(activeUserId, {
      notificationPreferences: updated,
    });
    setIsSavingNotify(false);

    if (error) {
      setNotifyPreferences(previous);
      setStatusModal({
        isOpen: true,
        title: "Update Failed",
        description:
          error.message || "Failed to save notification preference to the server.",
        variant: "error",
      });
    } else {
      await refreshUser();
    }
  };

  const renderNotificationsTab = () => {
    return (
      <div className="space-y-6 animate-fadeIn">
        <div className="bg-white border border-[#E4E7EC] rounded-2xl shadow-sm p-6 md:p-8 space-y-6">
          <div>
            <h3 className="text-lg font-bold text-[#1D2739]">
              Notification Preferences
            </h3>
            <p className="text-xs text-[#667185] mt-0.5">
              Control how and when Eventeev sends workspace updates.
            </p>
          </div>

          <div className="space-y-6 divide-y divide-[#F0F2F5]">
            <div className="flex items-center justify-between gap-4 pt-4 first:pt-0">
              <div className="space-y-0.5">
                <h4 className="text-sm font-bold text-[#1D2739]">
                  Ticket Sales & Registrations
                </h4>
                <p className="text-xs text-[#667185]">
                  Get notified when an attendee registers or purchases a ticket.
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(notifyPreferences.registrations)}
                  disabled={isSavingNotify}
                  onChange={() => handleToggleNotify("registrations")}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#eb5017]" />
              </label>
            </div>

            <div className="flex items-center justify-between gap-4 pt-4">
              <div className="space-y-0.5">
                <h4 className="text-sm font-bold text-[#1D2739]">
                  Attendee RSVP Updates
                </h4>
                <p className="text-xs text-[#667185]">
                  Receive summaries of registration RSVP lists.
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(notifyPreferences.rsvps)}
                  disabled={isSavingNotify}
                  onChange={() => handleToggleNotify("rsvps")}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#eb5017]" />
              </label>
            </div>

            <div className="flex items-center justify-between gap-4 pt-4">
              <div className="space-y-0.5">
                <h4 className="text-sm font-bold text-[#1D2739]">
                  Critical System Warnings
                </h4>
                <p className="text-xs text-[#667185]">
                  Alerts regarding security issues and account activity.
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(notifyPreferences.critical)}
                  disabled={isSavingNotify}
                  onChange={() => handleToggleNotify("critical")}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#eb5017]" />
              </label>
            </div>

            <div className="flex items-center justify-between gap-4 pt-4">
              <div className="space-y-0.5">
                <h4 className="text-sm font-bold text-[#1D2739]">In-App Chat Alerts</h4>
                <p className="text-xs text-[#667185]">
                  Notifications for messages sent inside your event chat rooms.
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(notifyPreferences.chat)}
                  disabled={isSavingNotify}
                  onChange={() => handleToggleNotify("chat")}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#eb5017]" />
              </label>
            </div>
          </div>
        </div>

        {/* RECENT NOTIFICATIONS FROM BACKEND */}
        <div className="bg-white border border-[#E4E7EC] rounded-2xl shadow-sm overflow-hidden">
          <div className="p-6 border-b border-[#F0F2F5] flex items-center justify-between">
            <div>
              <h4 className="text-md font-bold text-[#1D2739]">Recent Notifications</h4>
              <p className="text-xs text-[#667185] mt-0.5">
                Latest alerts fetched from your account.
              </p>
            </div>
            <Link
              href="/events/notifications"
              className="text-xs font-semibold text-[#eb5017] hover:underline"
            >
              View all
            </Link>
          </div>

          {loadingNotifications ? (
            <div className="p-10 flex items-center justify-center">
              <Loader2 className="w-6 h-6 text-[#eb5017] animate-spin" />
            </div>
          ) : recentNotifications.length === 0 ? (
            <div className="p-10 text-center text-gray-400 space-y-1">
              <p className="text-sm font-semibold">No notifications yet</p>
              <p className="text-xs">
                Activity across your events will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#F0F2F5]">
              {recentNotifications.map((item) => (
                <div
                  key={item._id}
                  className="p-4 md:p-5 flex items-start justify-between gap-4 hover:bg-[#F9FAFB]/50 transition-colors"
                >
                  <div className="space-y-0.5">
                    <h5 className="text-sm font-semibold text-[#1D2739]">
                      {item.title}
                    </h5>
                    <p className="text-xs text-[#667185]">{item.message}</p>
                  </div>
                  <span className="text-[11px] text-[#667185] shrink-0">
                    {item.createdAt
                      ? new Date(item.createdAt).toLocaleDateString()
                      : ""}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  // ----------------------------------------------------
  // SUB-PANE COMPONENT 6: Billing
  // ----------------------------------------------------
  const renderBillingTab = () => {
    const currentPlan =
      activeUser?.plan ||
      activeUser?.subscription?.plan ||
      activeUser?.subscriptionTier ||
      null;
    const planAmount = activeUser?.subscription?.amount ?? null;
    const billingHistory: any[] = Array.isArray(activeUser?.invoices)
      ? activeUser.invoices
      : Array.isArray(activeUser?.billingHistory)
      ? activeUser.billingHistory
      : [];

    return (
      <div className="space-y-6 animate-fadeIn">
        {/* CURRENT SUBSCRIPTION */}
        <div className="bg-white border border-[#E4E7EC] rounded-2xl shadow-sm p-6 md:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-xs font-semibold px-2.5 py-1 bg-[#FFECE5] text-[#eb5017] rounded-full border border-[#eb5017]/20 uppercase tracking-wide">
                Subscription Plan
              </span>
              <h3 className="text-xl font-extrabold text-[#1D2739] mt-2">
                {currentPlan || "No active paid plan"}
              </h3>
              <p className="text-xs text-[#667185] mt-1">
                {planAmount !== null
                  ? `Billed at ${planAmount}`
                  : "You are currently on the free tier."}
              </p>
            </div>
            <Link
              href="/pricing"
              className="w-full sm:w-auto h-10 px-5 flex items-center justify-center text-xs font-semibold text-white bg-[#eb5017] rounded-lg hover:bg-[#eb5017]/90 transition-colors shadow-sm"
            >
              View Plans
            </Link>
          </div>
        </div>

        {/* BILLING HISTORY */}
        <div className="bg-white border border-[#E4E7EC] rounded-2xl shadow-sm overflow-hidden">
          <div className="p-6 border-b border-[#F0F2F5]">
            <h4 className="text-md font-bold text-[#1D2739]">Billing History</h4>
            <p className="text-xs text-[#667185] mt-0.5">
              Invoices and payment records associated with your account.
            </p>
          </div>

          {billingHistory.length === 0 ? (
            <div className="p-12 flex flex-col items-center justify-center text-center space-y-2 text-gray-400">
              <Receipt className="w-8 h-8 text-gray-300" />
              <p className="text-sm font-bold text-[#1D2739]">
                No billing history found
              </p>
              <p className="text-xs text-[#667185] max-w-xs">
                Invoices will appear here once payments are processed on your account.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#F0F2F5] overflow-x-auto">
              <div className="p-4 md:p-6 flex justify-between items-center gap-4 text-xs font-semibold text-[#667185] bg-gray-50 uppercase tracking-wider">
                <span>Invoice Ref</span>
                <span>Date</span>
                <span>Total Cost</span>
                <span>Status</span>
              </div>
              {billingHistory.map((inv: any, idx: number) => (
                <div
                  key={inv.id || inv._id || inv.reference || idx}
                  className="p-4 md:p-6 flex justify-between items-center gap-4 hover:bg-[#F9FAFB]/50 transition-colors"
                >
                  <span className="text-xs font-bold text-[#1D2739]">
                    {inv.reference || inv.invoiceNumber || inv.id || "—"}
                  </span>
                  <span className="text-xs text-[#667185]">
                    {inv.date || inv.createdAt
                      ? new Date(inv.date || inv.createdAt).toLocaleDateString()
                      : "—"}
                  </span>
                  <span className="text-xs font-bold text-[#1D2739]">
                    {inv.amount !== undefined ? inv.amount : "—"}
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase bg-green-50 border-green-200 text-green-700">
                    {inv.status || "Paid"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  // ----------------------------------------------------
  // SUB-PANE COMPONENT 7: Data Export
  // ----------------------------------------------------
  const fetchOwnedEvents = async () => {
    const [pubRes, draftRes, compRes] = await Promise.all([
      eventsService.getPublishedEvents(1, 100),
      eventsService.getDraftedEvents(),
      eventsService.getCompletedEvents(),
    ]);
    const all = [
      ...(pubRes.data || []),
      ...(draftRes.data || []),
      ...(compRes.data || []),
    ];
    return all.filter((e: any) => {
      if (!e) return false;
      const ownerId =
        typeof e.userId === "object" ? e.userId?.id || e.userId?._id : e.userId;
      return ownerId === activeUserId;
    });
  };

  const escapeCsvCell = (val: any) =>
    `"${String(val ?? "").replace(/"/g, '""')}"`;

  const triggerDataDownload = async (format: "json" | "csv") => {
    setExportingFormat(format);
    try {
      const [{ data: freshUser }, ownedEvents] = await Promise.all([
        profileService.getMyProfile(),
        fetchOwnedEvents(),
      ]);

      let fileData = "";
      let filename = `eventeev_export_${activeUserId || "account"}`;
      let mimeType = "";

      if (format === "json") {
        const mappedEvents = ownedEvents.map((e: any) => ({
          id: e.id || e._id,
          title: e.title || e.name || "",
          status: e.status || "",
          startDate: e.startDate || e.date || "",
          endDate: e.endDate || "",
          location: e.location || "",
        }));
        fileData = JSON.stringify(
          { profile: freshUser || activeUser, events: mappedEvents },
          null,
          2
        );
        filename += ".json";
        mimeType = "application/json";
      } else {
        const attendeeLists = await Promise.all(
          ownedEvents.map(async (e: any) => {
            const eventId = e.id || e._id;
            const eventTitle = e.title || e.name || "";
            const { data: attendees } = await attendeesService.getAttendees(
              eventId,
              1,
              500
            );
            return (attendees || []).map((a: any) => ({
              eventId,
              eventTitle,
              name: a.name || "",
              email: a.email || "",
              status: a.status || "",
              checkedIn: Boolean(a.isCheckedIn),
              registeredAt: a.registrationDate || a.createdAt || "",
            }));
          })
        );
        const rows = attendeeLists.flat();
        fileData =
          "EventID,EventTitle,AttendeeName,AttendeeEmail,Status,CheckedIn,RegisteredAt\n" +
          rows
            .map((r) =>
              [
                r.eventId,
                r.eventTitle,
                r.name,
                r.email,
                r.status,
                r.checkedIn,
                r.registeredAt,
              ]
                .map(escapeCsvCell)
                .join(",")
            )
            .join("\n");
        filename += "_attendees.csv";
        mimeType = "text/csv";
      }

      const blob = new Blob([fileData], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setStatusModal({
        isOpen: true,
        title: "Export Complete",
        description: `Your export file (${filename}) has been downloaded.`,
        variant: "success",
      });
    } catch (e) {
      console.error(e);
      setStatusModal({
        isOpen: true,
        title: "Export Failed",
        description: "Failed to fetch and export data from the server.",
        variant: "error",
      });
    } finally {
      setExportingFormat(null);
    }
  };

  const renderDataExportTab = () => {
    return (
      <div className="bg-white border border-[#E4E7EC] rounded-2xl shadow-sm p-6 md:p-8 space-y-6 animate-fadeIn">
        <div>
          <h3 className="text-lg font-bold text-[#1D2739]">Export Workspace Data</h3>
          <p className="text-xs text-[#667185] mt-0.5">
            Download live copies of your profile, events, and attendee registries.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="p-5 border border-[#E4E7EC] rounded-xl space-y-4 hover:border-[#eb5017]/30 transition-colors">
            <div className="w-10 h-10 rounded-full bg-[#eb5017]/10 flex items-center justify-center">
              <Download className="w-5 h-5 text-[#eb5017]" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-[#1D2739]">
                Profile & Event Records (JSON)
              </h4>
              <p className="text-xs text-[#667185] mt-1 leading-relaxed">
                Includes your backend profile details, organisation settings, and all
                owned events in JSON format.
              </p>
            </div>
            <button
              onClick={() => triggerDataDownload("json")}
              disabled={exportingFormat !== null}
              className="h-10 w-full flex items-center justify-center gap-1.5 text-xs font-semibold text-[#eb5017] border border-[#eb5017]/20 bg-[#FFECE5]/20 hover:bg-[#FFECE5]/40 rounded-lg transition-colors disabled:opacity-50"
            >
              {exportingFormat === "json" && (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              )}
              {exportingFormat === "json" ? "Exporting..." : "Export JSON File"}
            </button>
          </div>

          <div className="p-5 border border-[#E4E7EC] rounded-xl space-y-4 hover:border-[#eb5017]/30 transition-colors">
            <div className="w-10 h-10 rounded-full bg-[#eb5017]/10 flex items-center justify-center">
              <Users className="w-5 h-5 text-[#eb5017]" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-[#1D2739]">
                Attendee Registries (CSV)
              </h4>
              <p className="text-xs text-[#667185] mt-1 leading-relaxed">
                Exports attendee names, emails, statuses, and check-in records across
                your events.
              </p>
            </div>
            <button
              onClick={() => triggerDataDownload("csv")}
              disabled={exportingFormat !== null}
              className="h-10 w-full flex items-center justify-center gap-1.5 text-xs font-semibold text-[#eb5017] border border-[#eb5017]/20 bg-[#FFECE5]/20 hover:bg-[#FFECE5]/40 rounded-lg transition-colors disabled:opacity-50"
            >
              {exportingFormat === "csv" && (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              )}
              {exportingFormat === "csv" ? "Exporting..." : "Export CSV File"}
            </button>
          </div>
        </div>
      </div>
    );
  };

  // ----------------------------------------------------
  // SUB-PANE COMPONENT 8: Delete Account Modal
  // ----------------------------------------------------
  // No account-deletion endpoint is known on the backend yet; don't guess one for a destructive action.
  const handleDeleteAccountConfirm = () => {
    setDeleteModalOpen(false);
    setStatusModal({
      isOpen: true,
      title: "Contact Support",
      description:
        "Account deletion is handled by our support team. Please contact support to request permanent closure.",
      variant: "error",
    });
  };

  const renderTabContent = () => {
    if (authLoading || isLoadingProfile) {
      return (
        <div className="bg-white border border-[#E4E7EC] rounded-2xl shadow-sm p-16 flex flex-col items-center justify-center space-y-3">
          <Loader2 className="w-8 h-8 text-[#eb5017] animate-spin" />
          <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">
            Loading Profile...
          </p>
        </div>
      );
    }

    switch (activeTab) {
      case "profile":
        return renderMyProfileTab();
      case "security":
        return renderSecurityTab();
      case "teams":
        return renderTeamsTab();
      case "member":
        return renderTeamMemberTab();
      case "notifications":
        return renderNotificationsTab();
      case "billing":
        return renderBillingTab();
      case "export":
        return renderDataExportTab();
      default:
        return renderMyProfileTab();
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 py-8 animate-fadeIn">
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold text-[#1D2739] tracking-tight">
          Account Settings
        </h1>
        <p className="text-sm text-[#667185] mt-1">
          Configure your personal credentials, organisation details, and workspace
          preferences.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* SIDEBAR NAVIGATION COLUMN */}
        <div className="lg:col-span-1">
          <div className="bg-white border border-[#E4E7EC] rounded-2xl p-4 shadow-sm flex lg:flex-col overflow-x-auto lg:overflow-x-visible gap-1.5 pb-4 lg:pb-4 scrollbar-none">
            {TABS.map((tab) => {
              const TabIcon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-3 px-4 py-3 text-sm font-semibold rounded-xl whitespace-nowrap transition-all duration-200 ${
                    isActive
                      ? "bg-[#FFECE5] text-[#eb5017] border-l-4 border-[#eb5017] shadow-sm shadow-[#eb5017]/5"
                      : "text-[#667185] hover:text-[#1B1818] hover:bg-gray-50"
                  }`}
                >
                  <TabIcon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? "text-[#eb5017]" : "text-[#667185]"
                    }`}
                  />
                  {tab.label}
                </button>
              );
            })}

            <div className="hidden lg:block border-t border-[#F0F2F5] my-4" />

            <button
              onClick={() => setDeleteModalOpen(true)}
              className="flex items-center gap-3 px-4 py-3 text-sm font-semibold text-red-600 rounded-xl hover:bg-red-50 hover:text-red-700 transition-all duration-200 whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4 shrink-0 text-red-600" />
              Delete Account
            </button>
          </div>
        </div>

        {/* CONTENT COLUMN */}
        <div className="lg:col-span-3">{renderTabContent()}</div>
      </div>

      {/* Confirmation & Status Modals */}
      <ActionConfirmationModal
        isOpen={statusModal.isOpen}
        onClose={() => setStatusModal((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={() => setStatusModal((prev) => ({ ...prev, isOpen: false }))}
        title={statusModal.title}
        description={statusModal.description}
        confirmLabel="Understood"
        hideCancelButton={true}
        variant={statusModal.variant}
      />

      <ActionConfirmationModal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={handleDeleteAccountConfirm}
        title="Delete Your Account?"
        description="Are you sure you want to permanently delete your profile? This will close your Eventeev account and remove your access."
        confirmLabel="Continue"
        variant="error"
      />
    </div>
  );
};

export default ShowProfile;
