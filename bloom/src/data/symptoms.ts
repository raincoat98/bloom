export const SYMPTOM_BY_ID = {
  cramps: { label: '복통', group: '몸 상태' },
  headache: { label: '두통', group: '몸 상태' },
  fatigue: { label: '피로', group: '몸 상태' },
  bloating: { label: '더부룩함', group: '소화' },
  'mood-swings': { label: '기분 변화', group: '기분' },
  backache: { label: '허리 통증', group: '몸 상태' },
  dizziness: { label: '어지러움', group: '몸 상태' },
  'breast-tenderness': { label: '유방 통증', group: '몸 상태' },
  swelling: { label: '부기', group: '몸 상태' },
  'skin-trouble': { label: '피부 트러블', group: '몸 상태' },
  nausea: { label: '메스꺼움', group: '소화' },
  constipation: { label: '변비', group: '소화' },
  diarrhea: { label: '설사', group: '소화' },
  cravings: { label: '식욕 증가', group: '소화' },
  'appetite-loss': { label: '식욕 감소', group: '소화' },
  insomnia: { label: '불면', group: '수면' },
  drowsiness: { label: '졸림', group: '수면' },
  anxiety: { label: '불안', group: '기분' },
  irritability: { label: '짜증', group: '기분' },
  'low-mood': { label: '우울감', group: '기분' },
  good: { label: '기분 좋음', group: '기분' },
  energetic: { label: '활력', group: '기분' },
  happy: { label: '행복', group: '기분' },
  calm: { label: '평온', group: '기분' },
} as const;

export type SymptomId = keyof typeof SYMPTOM_BY_ID;
export const SYMPTOM_IDS = Object.keys(SYMPTOM_BY_ID) as SymptomId[];
export const SYMPTOM_GROUPS = (['몸 상태', '소화', '수면', '기분'] as const)
  .map((name) => ({ name, ids: SYMPTOM_IDS.filter((id) => SYMPTOM_BY_ID[id].group === name) }));
