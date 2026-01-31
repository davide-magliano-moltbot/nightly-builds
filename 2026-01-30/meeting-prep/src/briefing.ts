import { CalendarEvent, EmailThread, ProjectNote, MeetingBriefing } from './types';
import { formatEventTime } from './calendar';
import { summarizeEmailThread, formatEmailSender } from './gmail';
import { formatNoteReference } from './notes';
import { format } from 'date-fns';

export function generateBriefing(
  event: CalendarEvent,
  emails: EmailThread[],
  notes: ProjectNote[]
): MeetingBriefing {
  const suggestedPrep = generateSuggestedPrep(event, emails, notes);
  const meetingObjectives = inferMeetingObjectives(event, emails, notes);

  return {
    event,
    emailContext: emails,
    projectNotes: notes,
    suggestedPrep,
    meetingObjectives,
  };
}

function generateSuggestedPrep(
  event: CalendarEvent,
  emails: EmailThread[],
  notes: ProjectNote[]
): string[] {
  const prep: string[] = [];

  // Review related emails
  if (emails.length > 0) {
    prep.push(`Review ${emails.length} related email thread(s) before the meeting`);

    const importantEmails = emails.filter(
      (e) => e.labels.includes('IMPORTANT') || e.labels.includes('STARRED')
    );
    if (importantEmails.length > 0) {
      prep.push(`Pay special attention to ${importantEmails.length} marked important email(s)`);
    }
  }

  // Review project notes
  if (notes.length > 0) {
    prep.push(`Review ${notes.length} relevant project document(s)`);

    const highRelevance = notes.filter((n) => n.relevanceScore > 0.7);
    if (highRelevance.length > 0) {
      prep.push(
        `High priority: ${highRelevance.map((n) => n.fileName).join(', ')}`
      );
    }
  }

  // Prepare for participants
  const externalAttendees = event.attendees.filter((a) => !a.self);
  if (externalAttendees.length > 0) {
    prep.push(`Prepare talking points for ${externalAttendees.length} participant(s)`);
  }

  // Check for meeting link
  if (event.meetLink) {
    prep.push('Test video/audio setup before joining');
  }

  // Location reminder
  if (event.location && !event.location.includes('http')) {
    prep.push(`Prepare for in-person meeting at: ${event.location}`);
  }

  // If no context found
  if (emails.length === 0 && notes.length === 0) {
    prep.push('Consider reaching out to participants for agenda/context');
  }

  return prep;
}

function inferMeetingObjectives(
  event: CalendarEvent,
  emails: EmailThread[],
  notes: ProjectNote[]
): string[] {
  const objectives: string[] = [];
  const title = event.title.toLowerCase();
  const description = (event.description || '').toLowerCase();
  const combinedText = `${title} ${description}`;

  // Infer from common meeting types
  if (combinedText.includes('review') || combinedText.includes('revisione')) {
    objectives.push('Review progress and provide feedback');
  }

  if (combinedText.includes('demo') || combinedText.includes('presentation')) {
    objectives.push('Demonstrate functionality or present findings');
  }

  if (combinedText.includes('planning') || combinedText.includes('kickoff')) {
    objectives.push('Define scope, timeline, and responsibilities');
  }

  if (combinedText.includes('standup') || combinedText.includes('sync')) {
    objectives.push('Share updates and identify blockers');
  }

  if (combinedText.includes('interview')) {
    objectives.push('Evaluate candidate fit and skills');
  }

  if (combinedText.includes('sopralluogo') || combinedText.includes('site visit')) {
    objectives.push('Conduct on-site inspection and assessment');
    objectives.push('Document observations and take notes');
  }

  if (combinedText.includes('brainstorm')) {
    objectives.push('Generate ideas and explore possibilities');
  }

  if (combinedText.includes('decision') || combinedText.includes('approve')) {
    objectives.push('Make decisions and get approvals');
  }

  // Infer from email context
  if (emails.length > 0) {
    const hasQuestions = emails.some(
      (e) => e.snippet.includes('?') || e.subject.includes('?')
    );
    if (hasQuestions) {
      objectives.push('Address open questions from email discussions');
    }

    const hasActionItems = emails.some(
      (e) =>
        e.snippet.toLowerCase().includes('action') ||
        e.snippet.toLowerCase().includes('next step') ||
        e.snippet.toLowerCase().includes('follow up')
    );
    if (hasActionItems) {
      objectives.push('Review and update action items');
    }
  }

  // Default if no objectives inferred
  if (objectives.length === 0) {
    objectives.push('Discuss topics related to: ' + event.title);
    if (event.attendees.length > 1) {
      objectives.push('Align with participants on next steps');
    }
  }

  return [...new Set(objectives)]; // Remove duplicates
}

export function formatBriefingMarkdown(briefing: MeetingBriefing): string {
  const { event, emailContext, projectNotes, suggestedPrep, meetingObjectives } =
    briefing;

  let md = `# Meeting Briefing: ${event.title}\n\n`;
  md += `📅 **Date/Time:** ${formatEventTime(event)}\n`;

  if (event.location) {
    md += `📍 **Location:** ${event.location}\n`;
  }

  if (event.meetLink) {
    md += `🔗 **Meeting Link:** ${event.meetLink}\n`;
  }

  if (event.htmlLink) {
    md += `📆 **Calendar:** [View Event](${event.htmlLink})\n`;
  }

  md += '\n---\n\n';

  // Participants section
  md += '## 👥 Participants\n\n';
  if (event.attendees.length === 0) {
    md += '_No other participants listed_\n\n';
  } else {
    for (const attendee of event.attendees) {
      const name = attendee.name || attendee.email;
      const status = formatResponseStatus(attendee.responseStatus);
      const role = attendee.organizer ? ' (Organizer)' : attendee.self ? ' (You)' : '';
      md += `- **${name}**${role} ${status}\n`;
      md += `  _${attendee.email}_\n`;
    }
    md += '\n';
  }

  // Email context section
  md += '## 📧 Email Context\n\n';
  if (emailContext.length === 0) {
    md += '_No related emails found in the last 30 days_\n\n';
  } else {
    md += `Found ${emailContext.length} related email thread(s):\n\n`;
    for (const email of emailContext.slice(0, 10)) {
      md += summarizeEmailThread(email) + '\n\n';
    }
  }

  // Project notes section
  md += '## 📁 Project Notes\n\n';
  if (projectNotes.length === 0) {
    md += '_No related project notes found_\n\n';
  } else {
    md += `Found ${projectNotes.length} relevant document(s):\n\n`;
    for (const note of projectNotes.slice(0, 5)) {
      md += formatNoteReference(note) + '\n';
    }
  }

  // Suggested prep section
  md += '## ✅ Suggested Prep\n\n';
  for (const item of suggestedPrep) {
    md += `- [ ] ${item}\n`;
  }
  md += '\n';

  // Meeting objectives section
  md += '## 🎯 Meeting Objectives\n\n';
  for (const objective of meetingObjectives) {
    md += `- ${objective}\n`;
  }
  md += '\n';

  // Footer
  md += '---\n';
  md += `_Briefing generated on ${format(new Date(), 'MMMM d, yyyy \'at\' HH:mm')}_\n`;

  return md;
}

function formatResponseStatus(
  status?: 'accepted' | 'declined' | 'tentative' | 'needsAction'
): string {
  switch (status) {
    case 'accepted':
      return '✅';
    case 'declined':
      return '❌';
    case 'tentative':
      return '❓';
    case 'needsAction':
      return '⏳';
    default:
      return '';
  }
}

export function formatBriefingJson(briefing: MeetingBriefing): string {
  return JSON.stringify(
    {
      event: {
        id: briefing.event.id,
        title: briefing.event.title,
        description: briefing.event.description,
        start: briefing.event.start.toISOString(),
        end: briefing.event.end.toISOString(),
        location: briefing.event.location,
        meetLink: briefing.event.meetLink,
        attendees: briefing.event.attendees,
      },
      emailContext: briefing.emailContext.map((e) => ({
        id: e.id,
        subject: e.subject,
        from: e.from,
        date: e.date.toISOString(),
        snippet: e.snippet,
        messageCount: e.messageCount,
      })),
      projectNotes: briefing.projectNotes.map((n) => ({
        fileName: n.fileName,
        filePath: n.filePath,
        relevanceScore: n.relevanceScore,
        matchedKeywords: n.matchedKeywords,
        excerpt: n.excerpt,
      })),
      suggestedPrep: briefing.suggestedPrep,
      meetingObjectives: briefing.meetingObjectives,
      generatedAt: new Date().toISOString(),
    },
    null,
    2
  );
}
