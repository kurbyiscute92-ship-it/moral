import type {
  ChoiceCategory,
  MoralReasoningInference,
  MoralStageCode,
  SubmissionRecord,
} from '../types.ts';

export interface DevelopmentalStageMeta {
  stageCode: MoralStageCode;
  stageLabel: string;
  levelLabel: string;
  shortDesc: string;
  teacherGuidance: string;
}

// Developmental stage descriptors expressed in classroom-friendly Korean moral-education terms
export const DEVELOPMENTAL_STAGES: Record<MoralStageCode, DevelopmentalStageMeta> = {
  S1: {
    stageCode: 'S1',
    stageLabel: '불이익·비난 회피 판단',
    levelLabel: '자기 보호 수준',
    shortDesc:
      '혼나거나 따돌림을 당하는 등 자신에게 생길 불이익이나 비난을 피하는 데 초점을 두고 판단합니다.',
    teacherGuidance:
      '안전이 보장된 상황에서도 작은 도움을 요청하거나 거절하는 연습을 통해 심리적 안전감을 넓혀 주면 좋습니다.',
  },
  S2: {
    stageCode: 'S2',
    stageLabel: '개인 편의·맞대응 판단',
    levelLabel: '자기 보호 수준',
    shortDesc:
      '당장의 번거로움을 피하거나, 상대가 먼저 잘못했으니 똑같이 갚아 준다는 손익·보복 관점으로 판단합니다.',
    teacherGuidance:
      '상대방과 입장을 바꾸어 생각해 보는 질문과 감정적 맞대응 외의 해결 방법을 탐색하도록 이끌어 주세요.',
  },
  S3: {
    stageCode: 'S3',
    stageLabel: '또래 관계·공감 중심 판단',
    levelLabel: '관계·규범 수준',
    shortDesc:
      '주변 친구들과의 관계·분위기나 특정 친구의 속상한 마음을 살피며 공감과 배려를 기준으로 판단합니다.',
    teacherGuidance:
      '친밀한 친구의 기분을 살피는 힘에서 나아가, 다수의 분위기 속에서도 지켜야 할 공동체 원칙으로 시야를 넓혀 주세요.',
  },
  S4: {
    stageCode: 'S4',
    stageLabel: '규범·역할 책임 중심 판단',
    levelLabel: '관계·규범 수준',
    shortDesc:
      '사이버 예절, 학급 규칙, 해야 할 역할과 책임(중재·도움 요청 등)을 지켜야 한다는 기준으로 판단합니다.',
    teacherGuidance:
      '규칙과 절차를 지키는 이유를 상대방의 존엄성과 인권 보호와 연결해 설명해 보도록 격려하면 좋습니다.',
  },
  S5: {
    stageCode: 'S5',
    stageLabel: '권리 존중·공동체 합의 판단',
    levelLabel: '상호 존중·원칙 수준',
    shortDesc:
      '다수의 장난이나 분위기보다 당사자의 동의·초상권·존중받을 권리와 모두의 안전한 약속을 기준으로 판단합니다.',
    teacherGuidance:
      '갈등 상황에서 서로의 권리가 충돌할 때 어떤 대화와 합의 과정이 필요한지 심화 토의로 이어가 보세요.',
  },
  S6: {
    stageCode: 'S6',
    stageLabel: '보편적 존엄·양심 판단',
    levelLabel: '상호 존중·원칙 수준',
    shortDesc:
      '유불리나 다수의 압력과 관계없이 모든 사람이 지닌 고유한 존엄과 공정성의 원칙에 따라 판단합니다.',
    teacherGuidance:
      '구체적인 일상 사례에서 자신의 가치 기준을 주변 친구들에게도 설득력 있게 나누는 역할을 맡겨 보세요.',
  },
};

const STAGE_CUES: Record<MoralStageCode, string[]> = {
  S1: [
    '혼날',
    '걸릴',
    '찍힐',
    '무서',
    '겁',
    '벌',
    '나까지',
    '당할까',
    '보복',
    '맞을까',
    '불이익',
  ],
  S2: [
    '귀찮',
    '상관없',
    '내 일',
    '내 할',
    '편해',
    '먼저',
    '똑같이',
    '갚아',
    '복수',
    '손해',
    '짜증',
    '참아야',
    '내 잘못',
  ],
  S3: [
    '기분',
    '마음',
    '속상',
    '외로',
    '상처',
    '슬프',
    '미안',
    '눈치',
    '어울리',
    '친구니까',
    '위로',
    '힘들',
    '공감',
    '창피',
    '우울',
  ],
  S4: [
    '예절',
    '규칙',
    '약속',
    '잘못',
    '하면 안',
    '해서는 안',
    '멈춰',
    '그만',
    '선생님',
    '어른',
    '도움',
    '책임',
    '해결',
    '장난이 아니',
    '폭력',
    '증거',
    '저장',
  ],
  S5: [
    '권리',
    '존중',
    '동의',
    '허락',
    '초상권',
    '당사자',
    '모두가',
    '안전한',
    '함께',
    '공동체',
    '공정',
    '차별',
    '따돌림',
    '인격',
  ],
  S6: [
    '존엄',
    '양심',
    '사람으로서',
    '누구든',
    '누구나',
    '다수가',
    '반대해도',
    '원칙',
    '정의',
    '가치',
  ],
};

function detectSingleTextStage(
  text: string,
  choiceCategory?: ChoiceCategory
): MoralStageCode {
  const normalized = text.trim();
  const scores: Record<MoralStageCode, number> = {
    S1: 0,
    S2: 0,
    S3: 0,
    S4: 0,
    S5: 0,
    S6: 0,
  };

  for (const stage of Object.keys(STAGE_CUES) as MoralStageCode[]) {
    for (const kw of STAGE_CUES[stage]) {
      if (normalized.includes(kw)) {
        scores[stage] += stage === 'S5' || stage === 'S6' ? 3 : 2;
      }
    }
  }

  if (choiceCategory === 'bystander') {
    scores.S1 += 1.5;
    scores.S2 += 1;
  } else if (choiceCategory === 'conform') {
    scores.S2 += 1.5;
    scores.S3 += 1;
  } else if (choiceCategory === 'support') {
    scores.S3 += 1;
    scores.S4 += 1.5;
  } else if (choiceCategory === 'upstander') {
    scores.S4 += 1;
    scores.S5 += 1;
  }

  let best: MoralStageCode = 'S3';
  let bestScore = -1;
  const order: MoralStageCode[] = ['S6', 'S5', 'S4', 'S3', 'S2', 'S1'];
  for (const code of order) {
    if (scores[code] > bestScore) {
      bestScore = scores[code];
      best = code;
    }
  }

  if (normalized.length < 8 && bestScore <= 2) {
    if (choiceCategory === 'bystander') return 'S1';
    if (choiceCategory === 'conform') return 'S2';
    if (choiceCategory === 'support') return 'S4';
    return 'S3';
  }

  return best;
}

export function inferMoralReasoning(params: {
  initialChoiceCategory: ChoiceCategory;
  finalChoiceCategory: ChoiceCategory;
  choiceReason: string;
  emotionChangeReflection?: string;
  problemReasonText: string;
  reflectionText: string;
  actionPlanText?: string;
  selectedValues?: string[];
}): MoralReasoningInference {
  const {
    initialChoiceCategory,
    finalChoiceCategory,
    choiceReason,
    emotionChangeReflection = '',
    problemReasonText,
    reflectionText,
    actionPlanText = '',
    selectedValues = [],
  } = params;

  const initialStageCode = detectSingleTextStage(choiceReason, initialChoiceCategory);

  const combinedText = [
    choiceReason,
    emotionChangeReflection,
    problemReasonText,
    reflectionText,
    actionPlanText,
    selectedValues.join(' '),
  ]
    .filter(Boolean)
    .join(' ');

  const finalStageCode = detectSingleTextStage(combinedText, finalChoiceCategory);
  const meta = DEVELOPMENTAL_STAGES[finalStageCode];
  const initMeta = DEVELOPMENTAL_STAGES[initialStageCode];

  const evidenceQuote =
    reflectionText.trim().slice(0, 70) ||
    actionPlanText.trim().slice(0, 70) ||
    problemReasonText.trim().slice(0, 70) ||
    choiceReason.trim().slice(0, 70);

  const shiftNote =
    initialStageCode !== finalStageCode
      ? `초기 선택 이유에서는 '${initMeta.stageLabel}' 경향이, 결과 확인 후 성찰에서는 '${meta.stageLabel}' 경향이 나타났습니다.`
      : `선택 이유와 결과 성찰 전반에서 '${meta.stageLabel}' 근거를 중심으로 판단했습니다.`;

  return {
    stageCode: finalStageCode,
    stageLabel: meta.stageLabel,
    levelLabel: meta.levelLabel,
    initialStageCode,
    initialStageLabel: initMeta.stageLabel,
    evidenceSummary: evidenceQuote
      ? `${shiftNote} (주요 서술: "${evidenceQuote}${reflectionText.trim().length > 70 ? '…' : ''}")`
      : shiftNote,
    teacherGuidance: meta.teacherGuidance,
    source: 'rule',
  };
}

export function getRecordMoralReasoning(record: SubmissionRecord): MoralReasoningInference {
  if (record.moralReasoning && record.moralReasoning.stageCode) {
    return record.moralReasoning;
  }

  const firstReason = record.choiceHistory?.[0]?.reason ?? '';
  return inferMoralReasoning({
    initialChoiceCategory: record.initialChoiceCategory,
    finalChoiceCategory: record.finalChoiceCategory,
    choiceReason: firstReason,
    emotionChangeReflection: record.emotionChangeReflection ?? '',
    problemReasonText: record.problemReasonText ?? record.rewrittenKindText ?? '',
    reflectionText: record.reflectionText,
    actionPlanText: record.actionPlanText ?? '',
    selectedValues: record.selectedValues,
  });
}
