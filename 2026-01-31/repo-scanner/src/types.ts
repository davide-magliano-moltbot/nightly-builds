export interface RepoStatus {
  path: string;
  name: string;
  branch: string;
  isDirty: boolean;
  untrackedFiles: number;
  modifiedFiles: number;
  stagedFiles: number;
  stashCount: number;
  aheadCount: number;
  behindCount: number;
  lastCommitDate: Date | null;
  lastCommitMessage: string;
  remoteBranches: string[];
  localBranches: string[];
  hasRemote: boolean;
  remoteUrl: string;
  issues: RepoIssue[];
}

export interface RepoIssue {
  type: 'dirty' | 'unpushed' | 'stash' | 'no-remote' | 'behind' | 'stale' | 'orphan-branch';
  severity: 'warning' | 'error' | 'info';
  message: string;
}

export interface ScanOptions {
  paths: string[];
  maxDepth: number;
  includeHidden: boolean;
  showClean: boolean;
  format: 'table' | 'json' | 'detailed';
  sortBy: 'name' | 'issues' | 'date';
}

export interface ScanSummary {
  totalRepos: number;
  dirtyRepos: number;
  unpushedRepos: number;
  reposWithStash: number;
  noRemoteRepos: number;
  behindRepos: number;
  staleRepos: number;
  cleanRepos: number;
}
