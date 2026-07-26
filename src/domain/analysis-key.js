import { normalizeProfile } from './profile.js';

const ANALYSIS_FIELDS = [
  'surname',
  'gender',
  'birthDate',
  'birthHour',
  'useTrueSolarTime',
  'birthLongitude',
  'generationChar'
];

export function createAnalysisKey(rawInput) {
  const profile = normalizeProfile(rawInput);
  return JSON.stringify(ANALYSIS_FIELDS.map((field) => profile[field]));
}

export function analysisMatchesProfile(analysis, profile) {
  return analysis?.status === 'complete'
    && createAnalysisKey(analysis.input) === createAnalysisKey(profile);
}
