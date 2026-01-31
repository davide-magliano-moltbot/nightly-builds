export interface CalendarEvent {
  id: string;
  title: string;
  description?: string;
  start: Date;
  end: Date;
  location?: string;
  attendees: Attendee[];
  meetLink?: string;
  calendarId: string;
  htmlLink?: string;
}

export interface Attendee {
  email: string;
  name?: string;
  responseStatus?: 'accepted' | 'declined' | 'tentative' | 'needsAction';
  organizer?: boolean;
  self?: boolean;
}

export interface EmailThread {
  id: string;
  subject: string;
  snippet: string;
  date: Date;
  from: string;
  to: string[];
  labels: string[];
  messageCount: number;
}

export interface EmailMessage {
  id: string;
  threadId: string;
  subject: string;
  snippet: string;
  body?: string;
  date: Date;
  from: string;
  to: string[];
}

export interface ProjectNote {
  filePath: string;
  fileName: string;
  content: string;
  relevanceScore: number;
  matchedKeywords: string[];
  excerpt: string;
}

export interface MeetingBriefing {
  event: CalendarEvent;
  emailContext: EmailThread[];
  projectNotes: ProjectNote[];
  suggestedPrep: string[];
  meetingObjectives: string[];
}

export interface GoogleCredentials {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

export interface GoogleTokens {
  access_token: string;
  refresh_token: string;
  scope: string;
  token_type: string;
  expiry_date: number;
}

export interface OAuthClient {
  installed: {
    client_id: string;
    project_id: string;
    auth_uri: string;
    token_uri: string;
    auth_provider_x509_cert_url: string;
    client_secret: string;
    redirect_uris: string[];
  };
}

export interface CLIOptions {
  output?: string;
  json?: boolean;
  account?: 'primary' | 'secondary';
  verbose?: boolean;
}

export interface SearchResult {
  emails: EmailThread[];
  notes: ProjectNote[];
}
