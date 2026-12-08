export type View = "home" | "explore" | "detail" | "teams" | "dashboard" | "drafts" | "admin" | "calendar";

export type UniversityPolicy = "cross_university" | "same_university" | "unknown";

export type Category =
  | "All"
  | "Technology"
  | "Business"
  | "Design"
  | "Science"
  | "Social"
  | "Essay"
  | "Other";

export interface SourceEvidence { field: string; source: "caption" | "image" | "website"; slide?: number; quote: string }
export interface Competition {
 registrationState?: "open" | "closed" | "upcoming" | "unknown";
 sourceCheckedAt?: string;
 sources?: string[];
 evidence?: SourceEvidence[];
 caption?: string;

  id: string;
  title: string;
  organizer: string;
  category: Category;
  tag: string;
  tagline: string;
  description: string;
  deadline: string;
  deadlineLong: string;
  teamMin: number;
  teamMax: number;
  universityPolicy: UniversityPolicy;
  fee: string;
  format: string;
  deliverables: string;
  accent: string;
  art?: string;
  posterImage?: string;
  themes?: string[];
  status?: string;
  featured?: boolean;
  deadlineSoon?: boolean;
  recommended?: boolean;
  officialLink?: string;
  summary?: {
    organizer: string;
    theme: string;
    teamSize: string;
    deadline: string;
    fee: string;
    mainFocus: string;
  };
  requirementsList?: string[];
  timeline?: { date: string; title: string; desc: string }[];
  evaluationCriteria?: string[];
  suggestedIdeas?: string[];
}

export interface Candidate {
  id: string;
  name: string;
  initials: string;
  university: string;
  sameUniversity: boolean;
  role: string;
  skills: string[];
  score: number;
  available: boolean;
  avatarUrl?: string;
  avatarColor?: string;
}

export interface AIAnswer {
  answer: string;
  source: string;
  mode: "ai" | "demo";
  quickChips?: string[];
}

export interface ExtractedPoster {
 evidence?: SourceEvidence[];
  title: string | null;
  organizer: string | null;
  deadline: string | null;
  team_min: number | null;
  team_max: number | null;
  university_policy: UniversityPolicy;
  requirements: string[];
  registration_url: string | null;
  warnings: string[];
  mode: "ai" | "demo";
}

export interface UserProfile {
  isAdmin?: boolean;
  id?: string;
  major?: string;
  bio?: string;
  role?: string;
  skills?: string[];
  interests?: string[];
  discoverable?: boolean;
  available?: boolean;
  name: string;
  email: string;
  avatar: string;
  university: string;
  savedCompetitions: string[];
  portfolio?: string;
  teamInvitations: {
    id: string;
    competitionId: string;
    competitionTitle: string;
    fromUser: string;
    role: string;
    date: string;
  }[];
  ongoingCompetitions: {
    id: string;
    competitionId: string;
    competitionTitle: string;
    teamName: string;
    role: string;
    deadline: string;
  }[];
}

export interface TeamMember {
  id: string;
  name: string;
  university: string;
  role: string;
  skills: string[];
  available: boolean;
  major?: string;
  rationale?: string;
  score?: number;
  reasons?: string[];
  matchedSkills?: string[];
}

export interface TeamGroup {
  id: string;
  name: string;
  competitionId: string;
  competitionTitle: string;
  ownerId: string;
  capacity: number;
  minimum: number;
  members: TeamMember[];
  chatLink?: string;
  recruiting?: boolean;
  neededSkills?: string[];
  pitch?: string;
}

export interface TeamInvitation {
  id: string;
  teamId: string;
  teamName: string;
  competitionTitle: string;
  recipientId: string;
  recipientName: string;
  fromUser: string;
  status: "pending" | "accepted" | "declined" | "cancelled";
  createdAt: string;
}

export interface JoinRequestItem {
  id: string;
  teamId: string;
  teamName: string;
  competitionId: string;
  competitionTitle: string;
  userId: string;
  userName: string;
  userUniversity: string;
  userSkills: string[];
  message: string;
  status: "pending" | "accepted" | "declined" | "cancelled";
  createdAt: string;
}

export interface WorkspaceSnapshot {
  teams: TeamGroup[];
  invitations: TeamInvitation[];
  joinRequests?: JoinRequestItem[];
}

export interface MatchFit { score: number; reasons: string[]; matchedSkills: string[] }

export interface RecruitingTeam {
  id: string;
  name: string;
  pitch: string;
  neededSkills: string[] | null;
  members: TeamMember[];
  capacity: number;
  minimum: number;
  requestStatus: string;
  blockedReason: string;
  fit: MatchFit;
}

export interface PublicProfile {
  id: string;
  name: string;
  avatar: string;
  university: string;
  major: string;
  bio: string;
  role: string;
  skills: string[];
  interests: string[];
  portfolio: string;
  available: boolean;
  discoverable: boolean;
  teams: { teamName: string; competitionId: string; competitionTitle: string; role: string }[];
}

export interface NotificationItem {
  id: string;
  kind: "invitation" | "invitation_answered" | "join_request" | "join_answered" | "deadline";
  title: string;
  body: string;
  at: string;
  view: View;
  competitionId?: string;
  unread: boolean;
  actionable: boolean;
}

export interface CalendarEvent {
  kind: "registration_start" | "registration_deadline" | "timeline";
  title: string;
  start?: string;
  end?: string;
  time?: string;
  label?: string;
}
export interface CalendarItem {
  competitionId: string;
  title: string;
  organizer?: string;
  source: "manual" | "team" | "both";
  teamName?: string;
  missing?: boolean;
  datesKnown: boolean;
  events: CalendarEvent[];
  undated: CalendarEvent[];
}
export interface ClashSide { competitionId: string; title: string; event: string; start: string; end: string }
export interface CalendarClash { first: ClashSide; second: ClashSide; start: string; end: string }
export interface CalendarView { timezone: string; items: CalendarItem[]; clashes: CalendarClash[] }
export interface CalendarSaveResult { saved: boolean; needsConfirmation: boolean; clashes: CalendarClash[]; calendar: CalendarView }
export interface CalendarRemoveResult { removed: boolean; stillListedByTeam: boolean; calendar: CalendarView }

export interface SearchHit { competition: Competition; score: number; reasons: string[] }
export interface SearchResponse { query: string; mode: "semantic" | "keyword"; understood: string[]; results: SearchHit[] }

export interface DuplicateCandidate {
  id: string;
  title: string;
  organizer: string;
  deadline: string;
  posterImage?: string;
  status: "published" | "pending";
  score: number;
  level: "likely" | "possible";
  reasons: string[];
  openTarget: boolean;
}
