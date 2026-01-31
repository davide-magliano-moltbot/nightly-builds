#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import * as os from 'os';
import * as path from 'path';
import { scanAllRepos, findGitRepos, scanRepo } from './scanner';
import { 
  formatTableOutput, 
  formatDetailedOutput, 
  formatJsonOutput, 
  calculateSummary, 
  formatSummary 
} from './output';
import { ScanOptions } from './types';

const program = new Command();

program
  .name('repo-scanner')
  .description('Scan local git repositories and find uncommitted changes, unpushed commits, forgotten stashes, and more')
  .version('1.0.0');

program
  .command('scan')
  .description('Scan directories for git repositories')
  .argument('[paths...]', 'Directories to scan (default: ~, ~/projects, ~/code)')
  .option('-d, --depth <number>', 'Maximum search depth', '5')
  .option('-a, --all', 'Show all repos, including clean ones')
  .option('-f, --format <type>', 'Output format: table, detailed, json', 'table')
  .option('-s, --sort <by>', 'Sort by: name, issues, date', 'issues')
  .action(async (paths: string[], options) => {
    const searchPaths = paths.length > 0 
      ? paths 
      : [
          os.homedir(),
          path.join(os.homedir(), 'projects'),
          path.join(os.homedir(), 'code'),
          path.join(os.homedir(), 'dev'),
          path.join(os.homedir(), 'work'),
          path.join(os.homedir(), 'clawd')
        ];
    
    const scanOptions: ScanOptions = {
      paths: searchPaths,
      maxDepth: parseInt(options.depth) || 5,
      includeHidden: false,
      showClean: options.all || false,
      format: options.format || 'table',
      sortBy: options.sort || 'issues'
    };
    
    const spinner = ora('Scanning for git repositories...').start();
    
    try {
      const allRepos = await findGitRepos(scanOptions.paths, scanOptions.maxDepth);
      spinner.text = `Found ${allRepos.length} repositories. Analyzing...`;
      
      const repos = await scanAllRepos(scanOptions);
      spinner.stop();
      
      if (scanOptions.format === 'json') {
        console.log(formatJsonOutput(repos));
      } else if (scanOptions.format === 'detailed') {
        console.log(formatDetailedOutput(repos));
        if (!scanOptions.showClean) {
          console.log(formatSummary(calculateSummary(repos), allRepos.length));
        }
      } else {
        console.log(formatTableOutput(repos));
        if (!scanOptions.showClean) {
          console.log(formatSummary(calculateSummary(repos), allRepos.length));
        }
      }
    } catch (error) {
      spinner.fail('Scan failed');
      console.error(chalk.red(error));
      process.exit(1);
    }
  });

program
  .command('check')
  .description('Check a specific repository')
  .argument('<path>', 'Path to the repository')
  .option('-f, --format <type>', 'Output format: detailed, json', 'detailed')
  .action(async (repoPath: string, options) => {
    const expandedPath = repoPath.replace(/^~/, os.homedir());
    
    try {
      const status = await scanRepo(expandedPath);
      
      if (options.format === 'json') {
        console.log(formatJsonOutput([status]));
      } else {
        console.log(formatDetailedOutput([status]));
      }
    } catch (error) {
      console.error(chalk.red(`Failed to check repository: ${error}`));
      process.exit(1);
    }
  });

program
  .command('dirty')
  .description('List only repositories with uncommitted changes')
  .argument('[paths...]', 'Directories to scan')
  .option('-d, --depth <number>', 'Maximum search depth', '5')
  .action(async (paths: string[], options) => {
    const searchPaths = paths.length > 0 
      ? paths 
      : [os.homedir()];
    
    const spinner = ora('Scanning for dirty repositories...').start();
    
    try {
      const repos = await scanAllRepos({
        paths: searchPaths,
        maxDepth: parseInt(options.depth) || 5,
        includeHidden: false,
        showClean: false,
        format: 'table',
        sortBy: 'name'
      });
      
      const dirtyRepos = repos.filter(r => r.isDirty);
      spinner.stop();
      
      if (dirtyRepos.length === 0) {
        console.log(chalk.green('\n✅ No dirty repositories found!\n'));
      } else {
        console.log(chalk.yellow(`\n⚠️  Found ${dirtyRepos.length} dirty repositories:\n`));
        for (const repo of dirtyRepos) {
          console.log(`  ${chalk.bold(repo.name)} (${chalk.dim(repo.path)})`);
          console.log(`    ${chalk.yellow(`${repo.modifiedFiles} modified, ${repo.stagedFiles} staged, ${repo.untrackedFiles} untracked`)}`);
        }
        console.log('');
      }
    } catch (error) {
      spinner.fail('Scan failed');
      console.error(chalk.red(error));
      process.exit(1);
    }
  });

program
  .command('unpushed')
  .description('List repositories with unpushed commits')
  .argument('[paths...]', 'Directories to scan')
  .option('-d, --depth <number>', 'Maximum search depth', '5')
  .action(async (paths: string[], options) => {
    const searchPaths = paths.length > 0 
      ? paths 
      : [os.homedir()];
    
    const spinner = ora('Scanning for unpushed commits...').start();
    
    try {
      const repos = await scanAllRepos({
        paths: searchPaths,
        maxDepth: parseInt(options.depth) || 5,
        includeHidden: false,
        showClean: false,
        format: 'table',
        sortBy: 'name'
      });
      
      const unpushedRepos = repos.filter(r => r.aheadCount > 0);
      spinner.stop();
      
      if (unpushedRepos.length === 0) {
        console.log(chalk.green('\n✅ All commits are pushed!\n'));
      } else {
        console.log(chalk.cyan(`\n⬆️  Found ${unpushedRepos.length} repositories with unpushed commits:\n`));
        for (const repo of unpushedRepos) {
          console.log(`  ${chalk.bold(repo.name)} (${chalk.dim(repo.branch)})`);
          console.log(`    ${chalk.cyan(`${repo.aheadCount} commit(s) ahead of remote`)}`);
        }
        console.log('');
      }
    } catch (error) {
      spinner.fail('Scan failed');
      console.error(chalk.red(error));
      process.exit(1);
    }
  });

program
  .command('stash')
  .description('List repositories with stashed changes')
  .argument('[paths...]', 'Directories to scan')
  .option('-d, --depth <number>', 'Maximum search depth', '5')
  .action(async (paths: string[], options) => {
    const searchPaths = paths.length > 0 
      ? paths 
      : [os.homedir()];
    
    const spinner = ora('Scanning for stashes...').start();
    
    try {
      const repos = await scanAllRepos({
        paths: searchPaths,
        maxDepth: parseInt(options.depth) || 5,
        includeHidden: false,
        showClean: false,
        format: 'table',
        sortBy: 'name'
      });
      
      const stashRepos = repos.filter(r => r.stashCount > 0);
      spinner.stop();
      
      if (stashRepos.length === 0) {
        console.log(chalk.green('\n✅ No stashed changes found!\n'));
      } else {
        console.log(chalk.blue(`\n📦 Found ${stashRepos.length} repositories with stashes:\n`));
        for (const repo of stashRepos) {
          console.log(`  ${chalk.bold(repo.name)} - ${chalk.blue(`${repo.stashCount} stash(es)`)}`);
          console.log(`    ${chalk.dim(repo.path)}`);
        }
        console.log('');
      }
    } catch (error) {
      spinner.fail('Scan failed');
      console.error(chalk.red(error));
      process.exit(1);
    }
  });

// Default action: run scan
program.action(async () => {
  program.commands.find(cmd => cmd.name() === 'scan')?.parseAsync(process.argv.slice(2));
});

program.parse();
