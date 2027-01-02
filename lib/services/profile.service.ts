import axiosInstance from "../axios";

export interface NotificationPreferences {
  registrations: boolean;
  rsvps: boolean;
  critical: boolean;
  chat: boolean;
  marketing?: boolean;
}

export interface ProfileUpdateData {
  firstName?: string;
  lastName?: string;
  gender?: string;
  tZone?: string;    // Frontend name
  timezone?: string; // Backend name
  country?: string;
  avatar?: string;
  orgName?: string;              // Frontend name
  organisationName?: string;     // Backend name
  orgWebsite?: string;           // Frontend name
  organisationWebsite?: string;  // Backend name
  orgIndustry?: string;          // Frontend name
  organisationIndustry?: string; // Backend name
  jobTitle?: string;
  location?: string;
  phone?: string;
  phoneNumber?: string;
  bio?: string;
  cityState?: string;
  postalCode?: string;
  taxId?: string;
  notificationPreferences?: NotificationPreferences;
}

export interface OrganisationUpdateData {
  orgName?: string;
  orgWebsite?: string;
  orgIndustry?: string;
  organisationName?: string;
  organisationWebsite?: string;
  organisationIndustry?: string;
}

class ProfileService {
  /**
   * Fetch the authenticated user's profile directly from the backend
   */
  async getMyProfile() {
    try {
      const response = await axiosInstance.get("/api/user/me");
      const raw = response.data?.user || response.data?.data || response.data;
      const data = raw ? { ...raw, id: raw.id || raw._id } : null;
      return { data, error: null };
    } catch (error: any) {
      console.error("Failed to fetch user profile:", error);
      return {
        data: null,
        error: error.response?.data || { message: "Failed to fetch profile" },
      };
    }
  }

  /**
   * Update general user profile fields
   * @param userId The ID of the user to update
   * @param data Profile fields to update
   */
  async updateUserProfile(userId: string, data: ProfileUpdateData) {
    try {
      const payload: Record<string, any> = {
        firstName: data.firstName,
        lastName: data.lastName,
        gender: data.gender,
        // Field names must match eventeev-backend userController.updateUser
        tZone: data.tZone ?? data.timezone,
        country: data.country,
        avatar: data.avatar,
        orgName: data.orgName ?? data.organisationName,
        orgWebsite: data.orgWebsite ?? data.organisationWebsite,
        orgIndustry: data.orgIndustry ?? data.organisationIndustry,
        state: data.cityState,
        jobTitle: data.jobTitle,
        location: data.location,
        phone: data.phone ?? data.phoneNumber,
        bio: data.bio,
        postalCode: data.postalCode,
        taxId: data.taxId,
        notificationPreferences: data.notificationPreferences,
      };

      Object.keys(payload).forEach((key) => {
        if (payload[key] === undefined) {
          delete payload[key];
        }
      });

      const response = await axiosInstance.put(`/api/user/updateuser/${userId}`, payload);
      const raw = response.data?.user || response.data?.data || response.data;
      const normalized = raw && typeof raw === "object" ? { ...raw, id: raw.id || raw._id || userId } : raw;
      return { data: normalized, error: null };
    } catch (error: any) {
      console.error("Failed to update user profile:", error);
      return {
        data: null,
        error: error.response?.data || { message: "Failed to update profile" },
      };
    }
  }

  /**
   * Update organisation details for the currently authenticated user
   * @param data Organisation fields to update
   */
  async updateOrganisationDetails(data: OrganisationUpdateData) {
    try {
      const payload = {
        orgName: data.orgName ?? data.organisationName,
        orgWebsite: data.orgWebsite ?? data.organisationWebsite,
        orgIndustry: data.orgIndustry ?? data.organisationIndustry,
      };

      const response = await axiosInstance.put("/api/auth/organisation", payload);
      return { data: response.data, error: null };
    } catch (error: any) {
      console.error("Failed to update organisation details:", error);
      return {
        data: null,
        error: error.response?.data || { message: "Failed to update organisation" },
      };
    }
  }

  /**
   * Change password for the authenticated user
   */
  async changePassword(currentPassword: string, newPassword: string) {
    try {
      const response = await axiosInstance.put("/api/user/changepassword", {
        currentPassword,
        newPassword,
      });
      return { data: response.data, error: null };
    } catch (error: any) {
      console.error("Failed to change password:", error);
      return {
        data: null,
        error: error.response?.data || { message: "Failed to change password" },
      };
    }
  }

  /**
   * Get all teammates for the authenticated user's workspace
   */
  async getTeammates() {
    try {
      const response = await axiosInstance.get("/api/user/teammates");
      const raw = response.data;
      const list = Array.isArray(raw) ? raw : raw?.teammates || raw?.data || [];
      return { data: list, error: null };
    } catch (error: any) {
      console.error("Failed to fetch teammates:", error);
      return { data: [], error: error.response?.data || { message: "Failed to fetch teammates" } };
    }
  }

  /**
   * Invite a new teammate to the workspace
   */
  async inviteTeammate(email: string, role: string) {
    try {
      const response = await axiosInstance.post("/api/user/teammates", { email, role });
      return { data: response.data, error: null };
    } catch (error: any) {
      console.error("Failed to invite teammate:", error);
      return { data: null, error: error.response?.data || { message: "Failed to invite teammate" } };
    }
  }

  /**
   * Remove a teammate from the workspace
   */
  async removeTeammate(userId: string) {
    try {
      const response = await axiosInstance.delete(`/api/user/teammates/${userId}`);
      return { data: response.data, error: null };
    } catch (error: any) {
      console.error("Failed to remove teammate:", error);
      return { data: null, error: error.response?.data || { message: "Failed to remove teammate" } };
    }
  }

  /**
   * Fetch current user's referral code and referred signups
   */
  async getReferrals() {
    try {
      const response = await axiosInstance.get("/api/user/referrals");
      return { data: response.data, error: null };
    } catch (error: any) {
      return {
        data: null,
        error: error.response?.data || { message: "Failed to load referrals" },
      };
    }
  }

  /**
   * Send a referral invitation email to a friend or family member
   */
  async sendReferralInvite(email: string, name?: string) {
    try {
      const response = await axiosInstance.post("/api/user/referrals/invite", {
        email,
        name,
      });
      return { data: response.data, error: null };
    } catch (error: any) {
      return {
        data: null,
        error: error.response?.data || { message: "Failed to send invitation" },
      };
    }
  }

  /**
   * Submit a support inquiry from the Help Center
   */
  async submitSupportContact(data: {
    name: string;
    email: string;
    subject: string;
    message: string;
  }) {
    try {
      const response = await axiosInstance.post("/api/support/contact", data);
      return { data: response.data, error: null };
    } catch (error: any) {
      return {
        data: null,
        error: error.response?.data || { message: "Failed to send support message" },
      };
    }
  }

  /**
   * Fetch logged-in user's support tickets and admin replies
   */
  async getMySupportTickets() {
    try {
      const response = await axiosInstance.get("/api/support/my-tickets");
      return {
        data: Array.isArray(response.data?.tickets) ? response.data.tickets : [],
        error: null,
      };
    } catch (error: any) {
      return {
        data: [],
        error: error.response?.data || { message: "Failed to load support tickets" },
      };
    }
  }

  /**
   * Post a follow-up reply on a user's own support ticket
   */
  async replyToSupportTicket(ticketId: string, message: string) {
    try {
      const response = await axiosInstance.post(`/api/support/tickets/${ticketId}/reply`, {
        message,
      });
      return { data: response.data, error: null };
    } catch (error: any) {
      return {
        data: null,
        error: error.response?.data || { message: "Failed to send reply" },
      };
    }
  }

  /**
   * Mark a user's support ticket as read
   */
  async markSupportTicketRead(ticketId: string) {
    try {
      const response = await axiosInstance.patch(`/api/support/tickets/${ticketId}/read`);
      return { data: response.data, error: null };
    } catch (error: any) {
      return {
        data: null,
        error: error.response?.data || { message: "Failed to mark ticket as read" },
      };
    }
  }
}

export const profileService = new ProfileService();
