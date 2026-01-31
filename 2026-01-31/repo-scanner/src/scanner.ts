import { execSync } from 'child_process';
import * as path from 'path';
import * as fs from 'fs';
import fg from 'fast-glob';
import { RepoStatus, RepoIssue, ScanOptions } from './types';

function execGit(cwd: string, args: string): string {
  try {
    return execSync(`git ${args}`, { 
      cwd, 
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe']
    }).trim();
  } catch {
    return '';
  }
}

function parseGitStatus(cwd: string): { untracked: number; modified: number; staged: number } {
  const status = execGit(cwd, 'status --porcelain');
  if (!status) return { untracked: 0, modified: 0, staged: 0 };
  
  const lines = status.split('\n').filter(Boolean);
  let untracked = 0, modified = 0, staged = 0;
  
  for (const line of lines) {
    const index = line[0];
    const worktree = line[1];
    
    if (line.startsWith('??')) {
      untracked++;
    } else {
      if (index !== ' ' && index !== '?') staged++;
      if (worktree !== ' ' && worktree !== '?') modified++;
    }
  }
  
  return { untracked, modified, staged };
}

function getAheadBehind(cwd: string): { ahead: number; behind: number } {
  const result = execGit(cwd, 'rev-list --left-right --count @{upstream}...HEAD 2>/dev/null');
  if (!result) return { ahead: 0, behind: 0 };
  
  const [behind, ahead] = result.split('\t').map(n => parseInt(n) || 0);
  return { ahead, behind };
}

function getLastCommit(cwd: string): { date: Date | null; message: string } {
  const log = execGit(cwd, 'log -1 --format="%ai|||%s" 2>/dev/null');
  if (!log) return { date: null, message: '' };
  
  const [dateStr, message] = log.split('|||');
  return {
    date: dateStr ? new Date(dateStr) : null,
    message: message || ''
  };
}

function getBranches(cwd: string): { local: string[]; remote: string[] } {
  const localOutput = execGit(cwd, 'branch --format="%(refname:short)"');
  const remoteOutput = execGit(cwd, 'branch -r --format="%(refname:short)"');
  
  return {
    local: localOutput.split('\n').filter(Boolean),
    remote: remoteOutput.split('\n').filter(Boolean)
  };
}

function getRemoteUrl(cwd: string): string {
  return execGit(cwd, 'remote get-url origin 2>/dev/null');
}

function getStashCount(cwd: string): number {
  const stash = execGit(cwd, 'stash list');
  return stash ? stash.split('\n').filter(Boolean).length : 0;
}

function getCurrentBranch(cwd: string): string {
  return execGit(cwd, 'branch --show-current') || execGit(cwd, 'rev-parse --short HEAD') || 'unknown';
}

function analyzeIssues(status: Omit<RepoStatus, 'issues'>): RepoIssue[] {
  const issues: RepoIssue[] = [];
  
  if (status.isDirty) {
    const parts: string[] = [];
    if (status.modifiedFiles > 0) parts.push(`${status.modifiedFiles} modified`);
    if (status.stagedFiles > 0) parts.push(`${status.stagedFiles} staged`);
    if (status.untrackedFiles > 0) parts.push(`${status.untrackedFiles} untracked`);
    
    issues.push({
      type: 'dirty',
      severity: 'warning',
      message: `Uncommitted changes: ${parts.join(', ')}`
    });
  }
  
  if (status.aheadCount > 0) {
    issues.push({
      type: 'unpushed',
      severity: 'warning',
      message: `${status.aheadCount} commit(s) ahead of remote`
    });
  }
  
  if (status.behindCount > 0) {
    issues.push({
      type: 'behind',
      severity: 'info',
      message: `${status.behindCount} commit(s) behind remote`
    });
  }
  
  if (status.stashCount > 0) {
    issues.push({
      type: 'stash',
      severity: 'info',
      message: `${status.stashCount} stash(es) saved`
    });
  }
  
  if (!status.hasRemote) {
    issues.push({
      type: 'no-remote',
      severity: 'warning',
      message: 'No remote configured'
    });
  }
  
  // Stale repo: no commits in 30+ days
  if (status.lastCommitDate) {
    const daysSinceCommit = (Date.now() - status.lastCommitDate.getTime()) / (1000 * 60 * 60 * 24);
    if (daysSinceCommit > 30) {
      issues.push({
        type: 'stale',
        severity: 'info',
        message: `Last commit ${Math.floor(daysSinceCommit)} days ago`
      });
    }
  }
  
  // Orphan branches: local branches with no corresponding remote
  if (status.hasRemote) {
    const remoteNames = new Set(status.remoteBranches.map(b => b.replace(/^origin\//, '')));
    const orphans = status.localBranches.filter(b => 
      b !== status.branch && !remoteNames.has(b)
    );
    if (orphans.length > 0) {
      issues.push({
        type: 'orphan-branch',
        severity: 'info',
        message: `Orphan branches: ${orphans.join(', ')}`
      });
    }
  }
  
  return issues;
}

export async function scanRepo(repoPath: string): Promise<RepoStatus> {
  const name = path.basename(repoPath);
  const branch = getCurrentBranch(repoPath);
  const { untracked, modified, staged } = parseGitStatus(repoPath);
  const isDirty = untracked > 0 || modified > 0 || staged > 0;
  const { ahead, behind } = getAheadBehind(repoPath);
  const { date: lastCommitDate, message: lastCommitMessage } = getLastCommit(repoPath);
  const { local: localBranches, remote: remoteBranches } = getBranches(repoPath);
  const remoteUrl = getRemoteUrl(repoPath);
  const stashCount = getStashCount(repoPath);
  const hasRemote = !!remoteUrl;
  
  const baseStatus = {
    path: repoPath,
    name,
    branch,
    isDirty,
    untrackedFiles: untracked,
    modifiedFiles: modified,
    stagedFiles: staged,
    stashCount,
    aheadCount: ahead,
    behindCount: behind,
    lastCommitDate,
    lastCommitMessage,
    remoteBranches,
    localBranches,
    hasRemote,
    remoteUrl
  };
  
  return {
    ...baseStatus,
    issues: analyzeIssues(baseStatus)
  };
}

export async function findGitRepos(searchPaths: string[], maxDepth: number = 5): Promise<string[]> {
  const repos: string[] = [];
  
  for (const searchPath of searchPaths) {
    const expandedPath = searchPath.replace(/^~/, process.env.HOME || '');
    
    if (!fs.existsSync(expandedPath)) {
      continue;
    }
    
    // Check if the path itself is a git repo
    if (fs.existsSync(path.join(expandedPath, '.git'))) {
      repos.push(expandedPath);
      continue;
    }
    
    // Search for .git directories
    const pattern = `${expandedPath}/**/.git`;
    const gitDirs = await fg(pattern, {
      onlyDirectories: true,
      deep: maxDepth,
      followSymbolicLinks: false,
      ignore: ['**/node_modules/**', '**/vendor/**', '**/.cache/**']
    });
    
    for (const gitDir of gitDirs) {
      repos.push(path.dirname(gitDir));
    }
  }
  
  // Remove duplicates
  return [...new Set(repos)];
}

export async function scanAllRepos(options: ScanOptions): Promise<RepoStatus[]> {
  const repoPaths = await findGitRepos(options.paths, options.maxDepth);
  const results: RepoStatus[] = [];
  
  for (const repoPath of repoPaths) {
    try {
      const status = await scanRepo(repoPath);
      if (options.showClean || status.issues.length > 0) {
        results.push(status);
      }
    } catch (error) {
      // Skip repos that can't be scanned
    }
  }
  
  // Sort results
  switch (options.sortBy) {
    case 'issues':
      results.sort((a, b) => b.issues.length - a.issues.length);
      break;
    case 'date':
      results.sort((a, b) => {
        const dateA = a.lastCommitDate?.getTime() || 0;
        const dateB = b.lastCommitDate?.getTime() || 0;
        return dateB - dateA;
      });
      break;
    case 'name':
    default:
      results.sort((a, b) => a.name.localeCompare(b.name));
  }
  
  return results;
}
