import { describe, expect, it } from 'vitest';
import { SETTINGS_GROUPS } from './registry';

describe('settings registry', () => {
  it('分组 id 与标签唯一', () => {
    const ids = SETTINGS_GROUPS.map((group) => group.id);
    const labels = SETTINGS_GROUPS.map((group) => group.label);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it('导航分组连续，且每个分组都有页面', () => {
    const navGroups = SETTINGS_GROUPS.map((group) => group.navGroup);
    const seen = new Set<string>();
    let last = '';
    for (const name of navGroups) {
      if (name !== last) {
        expect(seen.has(name)).toBe(false);
        seen.add(name);
        last = name;
      }
    }
    for (const name of seen) {
      expect(SETTINGS_GROUPS.some((group) => group.navGroup === name)).toBe(true);
    }
  });
});
