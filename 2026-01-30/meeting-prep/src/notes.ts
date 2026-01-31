import * as fs from 'fs';
import * as path from 'path';
import { glob } from 'glob';
import Fuse from 'fuse.js';
import { ProjectNote } from './types';

const SEARCH_PATHS = [
  '/home/ubuntu/clawd/projects/',
  '/home/ubuntu/clawd/memory/',
];

interface FileContent {
  filePath: string;
  fileName: string;
  content: string;
}

async function loadMarkdownFiles(): Promise<FileContent[]> {
  const files: FileContent[] = [];

  for (const searchPath of SEARCH_PATHS) {
    if (!fs.existsSync(searchPath)) continue;

    const mdFiles = await glob('**/*.md', {
      cwd: searchPath,
      absolute: true,
      ignore: ['**/node_modules/**', '**/dist/**', '**/.git/**'],
    });

    for (const filePath of mdFiles) {
      try {
        const content = fs.readFileSync(filePath, 'utf-8');
        files.push({
          filePath,
          fileName: path.basename(filePath),
          content,
        });
      } catch {
        // Skip files that can't be read
      }
    }
  }

  return files;
}

function extractExcerpt(content: string, keywords: string[], maxLength: number = 300): string {
  const lowerContent = content.toLowerCase();
  const lines = content.split('\n');

  // Find the first line containing any keyword
  for (const keyword of keywords) {
    const lowerKeyword = keyword.toLowerCase();
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].toLowerCase().includes(lowerKeyword)) {
        // Get surrounding context (2 lines before and after)
        const start = Math.max(0, i - 2);
        const end = Math.min(lines.length, i + 3);
        const excerpt = lines.slice(start, end).join('\n').trim();
        if (excerpt.length > maxLength) {
          return excerpt.slice(0, maxLength) + '...';
        }
        return excerpt;
      }
    }
  }

  // If no keyword found, return the beginning of the file
  const firstLines = lines.slice(0, 10).join('\n').trim();
  if (firstLines.length > maxLength) {
    return firstLines.slice(0, maxLength) + '...';
  }
  return firstLines;
}

function findMatchedKeywords(content: string, keywords: string[]): string[] {
  const lowerContent = content.toLowerCase();
  return keywords.filter((k) => lowerContent.includes(k.toLowerCase()));
}

export async function searchNotes(
  keywords: string[],
  maxResults: number = 10
): Promise<ProjectNote[]> {
  if (keywords.length === 0) return [];

  const files = await loadMarkdownFiles();
  if (files.length === 0) return [];

  // Use Fuse.js for fuzzy searching
  const fuse = new Fuse(files, {
    keys: ['content', 'fileName'],
    threshold: 0.4,
    includeScore: true,
    ignoreLocation: true,
    minMatchCharLength: 3,
  });

  const searchQuery = keywords.join(' ');
  const results = fuse.search(searchQuery);

  const notes: ProjectNote[] = [];
  const seenPaths = new Set<string>();

  for (const result of results.slice(0, maxResults)) {
    const file = result.item;
    if (seenPaths.has(file.filePath)) continue;
    seenPaths.add(file.filePath);

    const matchedKeywords = findMatchedKeywords(file.content, keywords);
    if (matchedKeywords.length === 0 && (result.score || 1) > 0.5) continue;

    notes.push({
      filePath: file.filePath,
      fileName: file.fileName,
      content: file.content,
      relevanceScore: 1 - (result.score || 0),
      matchedKeywords,
      excerpt: extractExcerpt(file.content, keywords),
    });
  }

  // Sort by relevance score
  notes.sort((a, b) => b.relevanceScore - a.relevanceScore);

  return notes.slice(0, maxResults);
}

export async function searchNotesForEvent(
  eventTitle: string,
  eventDescription?: string,
  attendeeNames?: string[]
): Promise<ProjectNote[]> {
  // Extract keywords from event
  const keywords = extractEventKeywords(eventTitle, eventDescription, attendeeNames);

  if (keywords.length === 0) return [];

  return searchNotes(keywords);
}

function extractEventKeywords(
  title: string,
  description?: string,
  attendeeNames?: string[]
): string[] {
  const text = `${title} ${description || ''}`.toLowerCase();

  // Common words to exclude
  const stopWords = new Set([
    'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
    'of', 'with', 'by', 'from', 'as', 'is', 'was', 'are', 'were', 'been',
    'be', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would',
    'could', 'should', 'may', 'might', 'must', 'shall', 'can', 'need',
    'meeting', 'call', 'sync', 'catch', 'up', 'discussion', 'about',
    'review', 'update', 'weekly', 'daily', 'monthly', 'standup', 'zoom',
    'google', 'meet', 'teams', 'webex', 'calendario', 'evento',
  ]);

  const words = text
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 2 && !stopWords.has(word));

  // Add attendee names if provided
  if (attendeeNames) {
    for (const name of attendeeNames) {
      const nameParts = name.toLowerCase().split(/\s+/);
      words.push(...nameParts.filter((p) => p.length > 2));
    }
  }

  // Return unique keywords
  return [...new Set(words)].slice(0, 10);
}

export function formatNoteReference(note: ProjectNote): string {
  const relativePath = note.filePath.replace('/home/ubuntu/clawd/', '');
  const score = Math.round(note.relevanceScore * 100);
  const keywords = note.matchedKeywords.slice(0, 3).join(', ');

  let output = `**${note.fileName}** (${score}% match)\n`;
  output += `  _Path: ${relativePath}_\n`;
  if (keywords) {
    output += `  _Keywords: ${keywords}_\n`;
  }
  output += `\n  > ${note.excerpt.replace(/\n/g, '\n  > ')}\n`;

  return output;
}

export async function getNotesContext(
  eventTitle: string,
  eventDescription?: string,
  attendees?: { name?: string }[]
): Promise<ProjectNote[]> {
  const attendeeNames = attendees
    ?.map((a) => a.name)
    .filter((n): n is string => !!n);

  return searchNotesForEvent(eventTitle, eventDescription, attendeeNames);
}
