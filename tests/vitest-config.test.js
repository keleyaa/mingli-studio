import { describe, expect, it } from 'vitest';
import config from '../vitest.config.js';

describe('Vitest configuration', () => {
  it('excludes local worktrees from test discovery', () => {
    expect(config.test.exclude).toContain('.worktrees/**');
  });
});
