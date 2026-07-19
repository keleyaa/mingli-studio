import { normalizeProfile } from '../domain/profile.js';
import { calcBaziAnalysis } from '../domain/bazi/index.js';
import { deriveNamingStrategy } from '../domain/strategy.js';
import { compareNameForAnalysis, generateNamesForAnalysis } from '../domain/generation.js';

export function createNamingContext(rawInput = {}) {
  const input = normalizeProfile(rawInput);
  const result = calcBaziAnalysis(input);
  const analysis = { input, ...result };

  if (!analysis.error) {
    analysis.namingStrategy = deriveNamingStrategy(
      analysis.bazi?.dayStrength,
      analysis.yongJi,
      analysis.energy,
      analysis.bazi?.pillars
    );
  }

  return { rawInput, input, analysis };
}

export function analyzeProfile(rawInput = {}) {
  return createNamingContext(rawInput).analysis;
}

export function generateNamesFromContext(context) {
  return generateNamesForAnalysis(context.input, context.analysis);
}

export function compareNameFromContext(context) {
  return compareNameForAnalysis(context.input, context.analysis, context.rawInput);
}

export function generateNames(rawInput = {}) {
  return generateNamesFromContext(createNamingContext(rawInput));
}

export function compareName(rawInput = {}) {
  return compareNameFromContext(createNamingContext(rawInput));
}
