import { google, gmail_v1 } from 'googleapis';
import { getAuthClient } from './calendar';
import { EmailThread, EmailMessage, Attendee } from './types';
import { subDays, format } from 'date-fns';

function decodeBase64Url(data: string): string {
  const base64 = data.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(base64, 'base64').toString('utf-8');
}

function extractHeader(
  headers: gmail_v1.Schema$MessagePartHeader[] | undefined,
  name: string
): string {
  if (!headers) return '';
  const header = headers.find(
    (h) => h.name?.toLowerCase() === name.toLowerCase()
  );
  return header?.value || '';
}

function extractEmailAddresses(headerValue: string): string[] {
  const emailRegex = /[\w.-]+@[\w.-]+\.\w+/g;
  return headerValue.match(emailRegex) || [];
}

function parseDate(dateString: string): Date {
  try {
    return new Date(dateString);
  } catch {
    return new Date();
  }
}

export async function searchEmails(
  query: string,
  account: 'primary' | 'secondary' = 'primary',
  maxResults: number = 20
): Promise<EmailThread[]> {
  const auth = getAuthClient(account);
  const gmail = google.gmail({ version: 'v1', auth });

  const response = await gmail.users.threads.list({
    userId: 'me',
    q: query,
    maxResults,
  });

  const threads = response.data.threads || [];
  const threadDetails: EmailThread[] = [];

  for (const thread of threads.slice(0, maxResults)) {
    if (!thread.id) continue;

    const threadData = await gmail.users.threads.get({
      userId: 'me',
      id: thread.id,
      format: 'metadata',
      metadataHeaders: ['Subject', 'From', 'To', 'Date'],
    });

    const messages = threadData.data.messages || [];
    if (messages.length === 0) continue;

    const firstMessage = messages[0];
    const lastMessage = messages[messages.length - 1];
    const headers = lastMessage.payload?.headers;

    threadDetails.push({
      id: thread.id,
      subject: extractHeader(headers, 'Subject') || '(No Subject)',
      snippet: lastMessage.snippet || '',
      date: parseDate(extractHeader(headers, 'Date')),
      from: extractHeader(headers, 'From'),
      to: extractEmailAddresses(extractHeader(headers, 'To')),
      labels: lastMessage.labelIds || [],
      messageCount: messages.length,
    });
  }

  return threadDetails;
}

export async function getEmailsFromParticipants(
  attendees: Attendee[],
  account: 'primary' | 'secondary' = 'primary',
  daysBack: number = 30
): Promise<EmailThread[]> {
  const emails = attendees
    .filter((a) => !a.self && a.email)
    .map((a) => a.email);

  if (emails.length === 0) return [];

  const afterDate = format(subDays(new Date(), daysBack), 'yyyy/MM/dd');
  const fromQueries = emails.map((email) => `from:${email}`).join(' OR ');
  const toQueries = emails.map((email) => `to:${email}`).join(' OR ');
  const query = `(${fromQueries} OR ${toQueries}) after:${afterDate}`;

  return searchEmails(query, account, 15);
}

export async function getEmailsByKeywords(
  keywords: string[],
  account: 'primary' | 'secondary' = 'primary',
  daysBack: number = 30
): Promise<EmailThread[]> {
  if (keywords.length === 0) return [];

  const afterDate = format(subDays(new Date(), daysBack), 'yyyy/MM/dd');
  const keywordQuery = keywords.map((k) => `"${k}"`).join(' OR ');
  const query = `(${keywordQuery}) after:${afterDate}`;

  return searchEmails(query, account, 10);
}

export async function getEmailContext(
  attendees: Attendee[],
  eventTitle: string,
  eventDescription?: string,
  account: 'primary' | 'secondary' = 'primary'
): Promise<EmailThread[]> {
  const allEmails: EmailThread[] = [];
  const seenIds = new Set<string>();

  // Get emails from participants
  const participantEmails = await getEmailsFromParticipants(attendees, account);
  for (const email of participantEmails) {
    if (!seenIds.has(email.id)) {
      seenIds.add(email.id);
      allEmails.push(email);
    }
  }

  // Extract keywords from event title and description
  const keywords = extractKeywords(eventTitle, eventDescription);
  if (keywords.length > 0) {
    const keywordEmails = await getEmailsByKeywords(keywords, account);
    for (const email of keywordEmails) {
      if (!seenIds.has(email.id)) {
        seenIds.add(email.id);
        allEmails.push(email);
      }
    }
  }

  // Sort by date, most recent first
  allEmails.sort((a, b) => b.date.getTime() - a.date.getTime());

  return allEmails.slice(0, 20);
}

function extractKeywords(
  title: string,
  description?: string
): string[] {
  const text = `${title} ${description || ''}`.toLowerCase();

  // Remove common words
  const stopWords = new Set([
    'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
    'of', 'with', 'by', 'from', 'as', 'is', 'was', 'are', 'were', 'been',
    'be', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would',
    'could', 'should', 'may', 'might', 'must', 'shall', 'can', 'need',
    'meeting', 'call', 'sync', 'catch', 'up', 'discussion', 'about',
    'review', 'update', 'weekly', 'daily', 'monthly', 'standup',
  ]);

  const words = text
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 3 && !stopWords.has(word));

  // Return unique keywords
  return [...new Set(words)].slice(0, 5);
}

export async function getMessage(
  messageId: string,
  account: 'primary' | 'secondary' = 'primary'
): Promise<EmailMessage | null> {
  const auth = getAuthClient(account);
  const gmail = google.gmail({ version: 'v1', auth });

  try {
    const response = await gmail.users.messages.get({
      userId: 'me',
      id: messageId,
      format: 'full',
    });

    const message = response.data;
    const headers = message.payload?.headers;

    let body = '';
    if (message.payload?.body?.data) {
      body = decodeBase64Url(message.payload.body.data);
    } else if (message.payload?.parts) {
      const textPart = message.payload.parts.find(
        (p) => p.mimeType === 'text/plain'
      );
      if (textPart?.body?.data) {
        body = decodeBase64Url(textPart.body.data);
      }
    }

    return {
      id: message.id || '',
      threadId: message.threadId || '',
      subject: extractHeader(headers, 'Subject'),
      snippet: message.snippet || '',
      body,
      date: parseDate(extractHeader(headers, 'Date')),
      from: extractHeader(headers, 'From'),
      to: extractEmailAddresses(extractHeader(headers, 'To')),
    };
  } catch {
    return null;
  }
}

export function formatEmailSender(from: string): string {
  // Extract name from "Name <email@example.com>" format
  const match = from.match(/^([^<]+)\s*</);
  if (match) {
    return match[1].trim().replace(/"/g, '');
  }
  return from;
}

export function summarizeEmailThread(thread: EmailThread): string {
  const sender = formatEmailSender(thread.from);
  const dateStr = format(thread.date, 'MMM d');
  const messageInfo =
    thread.messageCount > 1 ? ` (${thread.messageCount} messages)` : '';
  return `**${thread.subject}**${messageInfo}\n  _${sender} • ${dateStr}_\n  ${thread.snippet.slice(0, 150)}...`;
}
