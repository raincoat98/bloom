export const SYMPTOM_BY_ID = {
  cramps: { label: '복통', group: '몸의 변화' },
  headache: { label: '두통', group: '몸의 변화' },
  fatigue: { label: '피로', group: '몸의 변화' },
  bloating: { label: '더부룩함', group: '소화와 수면' },
  'mood-swings': { label: '기분 변화', group: '기분과 활력' },
  backache: { label: '허리 통증', group: '몸의 변화' },
  dizziness: { label: '어지러움', group: '몸의 변화' },
  'breast-tenderness': { label: '유방 통증', group: '몸의 변화' },
  swelling: { label: '부기', group: '몸의 변화' },
  'skin-trouble': { label: '피부 트러블', group: '몸의 변화' },
  nausea: { label: '메스꺼움', group: '소화와 수면' },
  constipation: { label: '변비', group: '소화와 수면' },
  diarrhea: { label: '설사', group: '소화와 수면' },
  cravings: { label: '식욕 증가', group: '소화와 수면' },
  'appetite-loss': { label: '식욕 감소', group: '소화와 수면' },
  insomnia: { label: '불면', group: '소화와 수면' },
  drowsiness: { label: '졸림', group: '소화와 수면' },
  anxiety: { label: '불안', group: '기분과 활력' },
  irritability: { label: '짜증', group: '기분과 활력' },
  'low-mood': { label: '우울감', group: '기분과 활력' },
  good: { label: '기분 좋음', group: '기분과 활력' },
  energetic: { label: '활력', group: '기분과 활력' },
  happy: { label: '행복', group: '기분과 활력' },
  calm: { label: '평온', group: '기분과 활력' },
} as const;

export type SymptomId = keyof typeof SYMPTOM_BY_ID;
export const SYMPTOM_IDS = Object.keys(SYMPTOM_BY_ID) as SymptomId[];
export const SYMPTOM_GROUPS = [...new Set(SYMPTOM_IDS.map((id) => SYMPTOM_BY_ID[id].group))]
  .map((group) => [group, SYMPTOM_IDS.filter((id) => SYMPTOM_BY_ID[id].group === group)] as const);
