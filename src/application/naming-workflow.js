import { normalizeProfile } from '../domain/profile.js';
import { calcBaziAnalysis } from '../domain/bazi/index.js';
import { deriveNamingStrategy } from '../domain/strategy.js';
import { compareNameForAnalysis, generateNamesForAnalysis } from '../domain/generation.js';

export function createNamingContext(rawInput = {}) {
  const rawInputSnapshot = snapshotRawInput(rawInput);
  const input = normalizeProfile(rawInputSnapshot);
  const result = calcBaziAnalysis(input);
  const analysis = { input, ...result };

  if (analysis.status === 'complete') {
    analysis.namingStrategy = deriveNamingStrategy(
      analysis.bazi?.dayStrength,
      analysis.yongJi,
      analysis.energy,
      analysis.bazi?.pillars
    );
  }

  return { rawInput: rawInputSnapshot, input, analysis };
}

export function analyzeProfile(rawInput = {}) {
  return omitNamingStrategy(createNamingContext(rawInput).analysis);
}

export function generateNamesFromContext(context) {
  return generateNamesForAnalysis(context.input, context.analysis);
}

export function compareNameFromContext(context, rawInput = context.rawInput) {
  return compareNameForAnalysis(context.input, context.analysis, rawInput);
}

export function generateNames(rawInput = {}) {
  return generateNamesFromContext(createNamingContext(rawInput));
}

export function compareName(rawInput = {}) {
  const result = compareNameFromContext(createNamingContext(rawInput));
  return { ...result, analysis: omitNamingStrategy(result.analysis) };
}

function snapshotRawInput(rawInput) {
  const snapshot = { ...rawInput };
  if (Array.isArray(rawInput.compareTargetNames)) {
    snapshot.compareTargetNames = [...rawInput.compareTargetNames];
  }
  return snapshot;
}

function omitNamingStrategy(analysis) {
  const { namingStrategy, ...publicAnalysis } = analysis;
  return publicAnalysis;
}
