import chalk from 'chalk';
import { table, getBorderCharacters } from 'table';
import { RepoStatus, ScanSummary, RepoIssue } from './types';

const severityColors = {
  error: chalk.red,
  warning: chalk.yellow,
  info: chalk.cyan
};

const issueIcons = {
  dirty: '✏️',
  unpushed: '⬆️',
  behind: '⬇️',
  stash: '📦',
  'no-remote': '🔗',
  stale: '💤',
  'orphan-branch': '🌿'
};

function formatDate(date: Date | null): string {
  if (!date) return chalk.dim('never');
  
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  
  if (days === 0) return chalk.green('today');
  if (days === 1) return chalk.green('yesterday');
  if (days < 7) return chalk.green(`${days} days ago`);
  if (days < 30) return chalk.yellow(`${Math.floor(days / 7)} weeks ago`);
  if (days < 365) return chalk.red(`${Math.floor(days / 30)} months ago`);
  return chalk.red(`${Math.floor(days / 365)} years ago`);
}

function formatIssue(issue: RepoIssue): string {
  const color = severityColors[issue.severity];
  const icon = issueIcons[issue.type] || '❓';
  return `${icon} ${color(issue.message)}`;
}

export function formatTableOutput(repos: RepoStatus[]): string {
  if (repos.length === 0) {
    return chalk.green('\n✅ All repositories are clean!\n');
  }
  
  const data: string[][] = [
    [
      chalk.bold('Repository'),
      chalk.bold('Branch'),
      chalk.bold('Status'),
      chalk.bold('Last Commit')
    ]
  ];
  
  for (const repo of repos) {
    const statusParts: string[] = [];
    
    if (repo.isDirty) {
      statusParts.push(chalk.yellow(`${repo.modifiedFiles + repo.stagedFiles}M ${repo.untrackedFiles}U`));
    }
    if (repo.aheadCount > 0) {
      statusParts.push(chalk.cyan(`↑${repo.aheadCount}`));
    }
    if (repo.behindCount > 0) {
      statusParts.push(chalk.magenta(`↓${repo.behindCount}`));
    }
    if (repo.stashCount > 0) {
      statusParts.push(chalk.blue(`📦${repo.stashCount}`));
    }
    if (!repo.hasRemote) {
      statusParts.push(chalk.red('no remote'));
    }
    
    const status = statusParts.length > 0 
      ? statusParts.join(' ') 
      : chalk.green('✓');
    
    data.push([
      repo.name,
      chalk.cyan(repo.branch),
      status,
      formatDate(repo.lastCommitDate)
    ]);
  }
  
  const config = {
    border: getBorderCharacters('norc'),
    columnDefault: {
      paddingLeft: 1,
      paddingRight: 1
    }
  };
  
  return '\n' + table(data, config);
}

export function formatDetailedOutput(repos: RepoStatus[]): string {
  if (repos.length === 0) {
    return chalk.green('\n✅ All repositories are clean!\n');
  }
  
  const lines: string[] = [''];
  
  for (const repo of repos) {
    lines.push(chalk.bold.white(`📁 ${repo.name}`));
    lines.push(chalk.dim(`   ${repo.path}`));
    lines.push(`   Branch: ${chalk.cyan(repo.branch)}`);
    
    if (repo.hasRemote) {
      lines.push(`   Remote: ${chalk.dim(repo.remoteUrl)}`);
    }
    
    lines.push(`   Last commit: ${formatDate(repo.lastCommitDate)}`);
    if (repo.lastCommitMessage) {
      lines.push(`   ${chalk.dim(repo.lastCommitMessage.substring(0, 60))}${repo.lastCommitMessage.length > 60 ? '...' : ''}`);
    }
    
    if (repo.issues.length > 0) {
      lines.push('');
      lines.push('   Issues:');
      for (const issue of repo.issues) {
        lines.push(`   ${formatIssue(issue)}`);
      }
    }
    
    if (repo.localBranches.length > 1) {
      lines.push(`   Branches: ${chalk.dim(repo.localBranches.join(', '))}`);
    }
    
    lines.push('');
  }
  
  return lines.join('\n');
}

export function formatJsonOutput(repos: RepoStatus[]): string {
  const output = repos.map(repo => ({
    ...repo,
    lastCommitDate: repo.lastCommitDate?.toISOString() || null
  }));
  return JSON.stringify(output, null, 2);
}

export function calculateSummary(repos: RepoStatus[]): ScanSummary {
  return {
    totalRepos: repos.length,
    dirtyRepos: repos.filter(r => r.isDirty).length,
    unpushedRepos: repos.filter(r => r.aheadCount > 0).length,
    reposWithStash: repos.filter(r => r.stashCount > 0).length,
    noRemoteRepos: repos.filter(r => !r.hasRemote).length,
    behindRepos: repos.filter(r => r.behindCount > 0).length,
    staleRepos: repos.filter(r => r.issues.some(i => i.type === 'stale')).length,
    cleanRepos: repos.filter(r => r.issues.length === 0).length
  };
}

export function formatSummary(summary: ScanSummary, allReposCount: number): string {
  const lines: string[] = [
    '',
    chalk.bold('📊 Summary'),
    chalk.dim('─'.repeat(40))
  ];
  
  lines.push(`   Total repositories scanned: ${chalk.bold(allReposCount.toString())}`);
  lines.push(`   Repositories with issues:   ${chalk.yellow(summary.totalRepos.toString())}`);
  
  if (summary.dirtyRepos > 0) {
    lines.push(`   ${chalk.yellow('✏️')}  Uncommitted changes:  ${summary.dirtyRepos}`);
  }
  if (summary.unpushedRepos > 0) {
    lines.push(`   ${chalk.cyan('⬆️')}  Unpushed commits:     ${summary.unpushedRepos}`);
  }
  if (summary.behindRepos > 0) {
    lines.push(`   ${chalk.magenta('⬇️')}  Behind remote:        ${summary.behindRepos}`);
  }
  if (summary.reposWithStash > 0) {
    lines.push(`   ${chalk.blue('📦')}  With stashes:         ${summary.reposWithStash}`);
  }
  if (summary.noRemoteRepos > 0) {
    lines.push(`   ${chalk.red('🔗')}  No remote:            ${summary.noRemoteRepos}`);
  }
  if (summary.staleRepos > 0) {
    lines.push(`   ${chalk.dim('💤')}  Stale (30+ days):     ${summary.staleRepos}`);
  }
  
  lines.push('');
  
  return lines.join('\n');
}
