import { describe, expect, it } from 'vitest';
import { checkZodiacChar, getZodiacPrefs, getZodiacNamingAdvice } from '../src/zodiac.js';

describe('zodiac', () => {
  it('returns prefs for all 12 zodiacs', () => {
    const zodiacs = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'];
    for (const z of zodiacs) {
      const prefs = getZodiacPrefs(z);
      expect(prefs).toBeTruthy();
      expect(prefs.likes).toBeTruthy();
      expect(prefs.dislikes).toBeTruthy();
    }
  });

  it('returns null for invalid zodiac', () => {
    expect(getZodiacPrefs('猫')).toBeNull();
  });

  it('detects liked radical for matching char', () => {
    const result = checkZodiacChar('龙', { char: '沛', radical: '氵' });
    expect(result.ok).toBe(true);
    expect(result.liked).toBe(true);
  });

  it('detects disliked radical for clashing char', () => {
    // 鼠 dislikes '马' (simplified), not '馬' (traditional)
    const result = checkZodiacChar('鼠', { char: '駿', radical: '马' });
    expect(result.ok).toBe(false);
  });

  it('passes neutral chars', () => {
    const result = checkZodiacChar('鼠', { char: '文', radical: '文' });
    expect(result.ok).toBe(true);
    expect(result.liked).toBeUndefined();
  });

  it('returns naming advice with all fields', () => {
    const advice = getZodiacNamingAdvice('龙');
    expect(advice).toBeTruthy();
    expect(advice.zodiac).toBe('龙');
    expect(advice.likes).toBeTruthy();
    expect(advice.likesWhy).toBeTruthy();
    expect(advice.dislikes).toBeTruthy();
    expect(advice.dislikesWhy).toBeTruthy();
  });

  it('six clash pairs are correctly defined', () => {
    // 子午冲, 丑未冲, 寅申冲, 卯酉冲, 辰戌冲, 巳亥冲
    // Map zodiac → clashing branch character
    const clashBranch = { '鼠': '午', '牛': '未', '虎': '申', '兔': '酉', '龙': '戌', '蛇': '亥', '马': '子', '羊': '丑', '猴': '寅', '鸡': '卯', '狗': '辰', '猪': '巳' };
    for (const [zodiac, branch] of Object.entries(clashBranch)) {
      const prefs = getZodiacPrefs(zodiac);
      expect(prefs.dislikesWhy).toMatch(new RegExp(branch));
    }
  });
});
