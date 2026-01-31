import { google, calendar_v3 } from 'googleapis';
import * as fs from 'fs';
import * as path from 'path';
import { CalendarEvent, Attendee, OAuthClient, GoogleTokens } from './types';
import {
  startOfDay,
  endOfDay,
  parseISO,
  isValid,
  addDays,
  format,
  parse,
} from 'date-fns';

const CREDENTIALS_DIR = path.join(
  process.env.HOME || '~',
  '.clawdbot/credentials/google'
);
const OAUTH_CLIENT_PATH = path.join(CREDENTIALS_DIR, 'oauth_client.json');
const TOKEN_PATH = path.join(CREDENTIALS_DIR, 'token.json');
const TOKEN_ACCOUNT2_PATH = path.join(CREDENTIALS_DIR, 'token_account2.json');

function loadCredentials(): OAuthClient {
  const content = fs.readFileSync(OAUTH_CLIENT_PATH, 'utf-8');
  return JSON.parse(content);
}

function loadTokens(account: 'primary' | 'secondary' = 'primary'): GoogleTokens {
  const tokenPath = account === 'primary' ? TOKEN_PATH : TOKEN_ACCOUNT2_PATH;
  const content = fs.readFileSync(tokenPath, 'utf-8');
  return JSON.parse(content);
}

function saveTokens(tokens: GoogleTokens, account: 'primary' | 'secondary' = 'primary'): void {
  const tokenPath = account === 'primary' ? TOKEN_PATH : TOKEN_ACCOUNT2_PATH;
  fs.writeFileSync(tokenPath, JSON.stringify(tokens, null, 2));
}

export function getAuthClient(account: 'primary' | 'secondary' = 'primary') {
  const credentials = loadCredentials();
  const tokens = loadTokens(account);

  const oauth2Client = new google.auth.OAuth2(
    credentials.installed.client_id,
    credentials.installed.client_secret,
    credentials.installed.redirect_uris[0]
  );

  oauth2Client.setCredentials({
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
    token_type: tokens.token_type,
    expiry_date: tokens.expiry_date,
  });

  oauth2Client.on('tokens', (newTokens) => {
    const currentTokens = loadTokens(account);
    const updatedTokens: GoogleTokens = {
      ...currentTokens,
      access_token: newTokens.access_token || currentTokens.access_token,
      expiry_date: newTokens.expiry_date || currentTokens.expiry_date,
    };
    if (newTokens.refresh_token) {
      updatedTokens.refresh_token = newTokens.refresh_token;
    }
    saveTokens(updatedTokens, account);
  });

  return oauth2Client;
}

function parseEventDate(input: string): { start: Date; end: Date } {
  const now = new Date();
  const lowerInput = input.toLowerCase().trim();

  if (lowerInput === 'today') {
    return { start: startOfDay(now), end: endOfDay(now) };
  }

  if (lowerInput === 'tomorrow') {
    const tomorrow = addDays(now, 1);
    return { start: startOfDay(tomorrow), end: endOfDay(tomorrow) };
  }

  // Try ISO date format (YYYY-MM-DD)
  const isoDate = parseISO(input);
  if (isValid(isoDate)) {
    // Check if time was included
    if (input.includes(' ') || input.includes('T')) {
      // Specific time - create a 2-hour window
      const endTime = new Date(isoDate.getTime() + 2 * 60 * 60 * 1000);
      return { start: isoDate, end: endTime };
    }
    return { start: startOfDay(isoDate), end: endOfDay(isoDate) };
  }

  // Try common date formats
  const formats = [
    'yyyy-MM-dd HH:mm',
    'yyyy-MM-dd',
    'dd/MM/yyyy',
    'MM/dd/yyyy',
    'd MMMM yyyy',
    'MMMM d, yyyy',
  ];

  for (const fmt of formats) {
    try {
      const parsed = parse(input, fmt, now);
      if (isValid(parsed)) {
        return { start: startOfDay(parsed), end: endOfDay(parsed) };
      }
    } catch {
      continue;
    }
  }

  // Default to today if parsing fails
  return { start: startOfDay(now), end: endOfDay(now) };
}

function convertAttendees(
  attendees?: calendar_v3.Schema$EventAttendee[]
): Attendee[] {
  if (!attendees) return [];

  return attendees.map((a) => ({
    email: a.email || '',
    name: a.displayName || undefined,
    responseStatus: a.responseStatus as Attendee['responseStatus'],
    organizer: a.organizer || false,
    self: a.self || false,
  }));
}

export async function getEventsForDate(
  dateInput: string,
  account: 'primary' | 'secondary' = 'primary'
): Promise<CalendarEvent[]> {
  const auth = getAuthClient(account);
  const calendar = google.calendar({ version: 'v3', auth });

  const { start, end } = parseEventDate(dateInput);

  const response = await calendar.events.list({
    calendarId: 'primary',
    timeMin: start.toISOString(),
    timeMax: end.toISOString(),
    singleEvents: true,
    orderBy: 'startTime',
  });

  const events = response.data.items || [];

  return events.map((event) => ({
    id: event.id || '',
    title: event.summary || 'Untitled Event',
    description: event.description || undefined,
    start: new Date(event.start?.dateTime || event.start?.date || ''),
    end: new Date(event.end?.dateTime || event.end?.date || ''),
    location: event.location || undefined,
    attendees: convertAttendees(event.attendees),
    meetLink: event.hangoutLink || undefined,
    calendarId: 'primary',
    htmlLink: event.htmlLink || undefined,
  }));
}

export async function findEventByName(
  eventName: string,
  account: 'primary' | 'secondary' = 'primary',
  daysToSearch: number = 30
): Promise<CalendarEvent[]> {
  const auth = getAuthClient(account);
  const calendar = google.calendar({ version: 'v3', auth });

  const now = new Date();
  const start = startOfDay(now);
  const end = endOfDay(addDays(now, daysToSearch));

  const response = await calendar.events.list({
    calendarId: 'primary',
    timeMin: start.toISOString(),
    timeMax: end.toISOString(),
    singleEvents: true,
    orderBy: 'startTime',
    q: eventName,
  });

  const events = response.data.items || [];

  return events.map((event) => ({
    id: event.id || '',
    title: event.summary || 'Untitled Event',
    description: event.description || undefined,
    start: new Date(event.start?.dateTime || event.start?.date || ''),
    end: new Date(event.end?.dateTime || event.end?.date || ''),
    location: event.location || undefined,
    attendees: convertAttendees(event.attendees),
    meetLink: event.hangoutLink || undefined,
    calendarId: 'primary',
    htmlLink: event.htmlLink || undefined,
  }));
}

export async function getEvents(
  input: string,
  account: 'primary' | 'secondary' = 'primary'
): Promise<CalendarEvent[]> {
  // First try to parse as a date
  const lowerInput = input.toLowerCase().trim();

  if (
    lowerInput === 'today' ||
    lowerInput === 'tomorrow' ||
    /^\d{4}-\d{2}-\d{2}/.test(input) ||
    /^\d{1,2}\/\d{1,2}\/\d{4}/.test(input)
  ) {
    return getEventsForDate(input, account);
  }

  // Otherwise search by event name
  return findEventByName(input, account);
}

export function formatEventTime(event: CalendarEvent): string {
  const dateStr = format(event.start, 'EEEE, MMMM d, yyyy');
  const startTime = format(event.start, 'HH:mm');
  const endTime = format(event.end, 'HH:mm');
  return `${dateStr} • ${startTime} - ${endTime}`;
}
