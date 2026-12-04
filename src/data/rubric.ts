import type { ChoiceCategory, MoralStageCode, RubricLevel, RubricScores } from '../types.ts';

export interface RubricCriterion {
  key: keyof RubricScores;
  title: string;
  subtitle: string;
  levels: {
    level: RubricLevel;
    description: string;
  }[];
}

export const RUBRIC_CRITERIA: RubricCriterion[] = [
  {
    key: 'empathyRewrite',
    title: '01. 문제 발언 인식 및 근거 명료성',
    subtitle: '대화 속 문제가 되는 발언들을 찾아내고 그 이유를 설명한 정도',
    levels: [
      {
        level: '상',
        description:
          '상황에서 핵심적인 문제 발언들을 빠짐없이 찾아내고, 그 말이 상대의 감정·인권·관계에 어떤 상처를 주는지 구체적으로 설명함.',
      },
      {
        level: '중',
        description:
          '문제가 되는 발언을 찾았으나, 왜 문제인지에 대한 설명이 단순하거나 개인적 느낌 위주로 간략히 서술됨.',
      },
      {
        level: '노력 요함',
        description:
          '문제 발언의 핵심을 짚지 못하거나 이유가 단답형에 그쳐, 대화 맥락과 피해자의 입장을 살피는 지도가 필요함.',
      },
    ],
  },
  {
    key: 'moralAction',
    title: '02. 상황 판단 및 대응 이유의 타당성',
    subtitle: '행동을 선택할 때 떠올린 근거와 그 선택이 가져온 감정·결과 변화에 대한 이해',
    levels: [
      {
        level: '상',
        description:
          '상황의 맥락 속에서 상대의 안전과 존중, 공동체 규범을 고려하여 자신의 행동 이유와 결과 후 감정 변화를 진솔하게 밝힘.',
      },
      {
        level: '중',
        description:
          '또래 분위기나 개인적 부담 때문에 망설인 이유를 솔직히 드러내고, 결과를 본 뒤 다른 대응 방법도 함께 고민함.',
      },
      {
        level: '노력 요함',
        description:
          '불이익 회피나 즉흥적 맞대응에만 머물고 결과를 본 뒤에도 타인의 입장이나 규범에 대한 고려가 충분히 드러나지 않음.',
      },
    ],
  },
  {
    key: 'reflectionDepth',
    title: '03. 결과 성찰 및 사이버 윤리 실천 의지',
    subtitle: '선택 결과를 마주한 뒤 드러난 사고의 깊이와 구체적인 실천 다짐',
    levels: [
      {
        level: '상',
        description:
          '단순한 처벌·눈치를 넘어 규범·책임·상호 존중과 권리 등의 가치를 근거로 삼고, 구체적인 사이버 윤리 실천 계획을 세움.',
      },
      {
        level: '중',
        description:
          '결과를 보고 상대방의 기분이나 관계의 변화를 인식하고 다짐을 적었으나, 구체적 행동 원칙과의 연결은 더 보완될 수 있음.',
      },
      {
        level: '노력 요함',
        description:
          '결과 확인 후에도 단답형 감상에 그쳐, 내 행동이 타인과 공동체에 미치는 영향을 되돌아보는 질문 안내가 필요함.',
      },
    ],
  },
];

export function generateObjectiveRubric(params: {
  initialCategory: ChoiceCategory;
  finalCategory: ChoiceCategory;
  problemReasonText: string;
  pickedRecommendedProblem: boolean;
  reflectionText: string;
  actionPlanText?: string;
  selectedValues: string[];
  stageCode?: MoralStageCode;
}): RubricScores {
  const {
    finalCategory,
    problemReasonText,
    pickedRecommendedProblem,
    reflectionText,
    actionPlanText = '',
    selectedValues,
    stageCode,
  } = params;

  const trimmedProb = problemReasonText.trim();
  const empathyRewrite: RubricLevel =
    pickedRecommendedProblem && trimmedProb.length >= 25
      ? '상'
      : trimmedProb.length >= 20
        ? '중'
        : '노력 요함';

  let moralAction: RubricLevel = '노력 요함';
  if (finalCategory === 'upstander' || finalCategory === 'support') {
    moralAction = reflectionText.trim().length >= 25 ? '상' : '중';
  } else if (reflectionText.trim().length >= 25 && selectedValues.length >= 1) {
    moralAction = '중';
  }

  const trimmedRef = reflectionText.trim();
  const trimmedPlan = actionPlanText.trim();
  const highStage = stageCode === 'S4' || stageCode === 'S5' || stageCode === 'S6';
  const reflectionDepth: RubricLevel =
    highStage && trimmedRef.length >= 25 && trimmedPlan.length >= 20
      ? '상'
      : trimmedRef.length >= 20
        ? '중'
        : '노력 요함';

  return {
    empathyRewrite,
    moralAction,
    reflectionDepth,
  };
}
