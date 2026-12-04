import type { SubmissionRecord } from '../types.ts';

export const SEED_SUBMISSIONS: SubmissionRecord[] = [
  {
    id: 'sub-seed-1',
    student: { grade: '5', classRoom: '2', studentNumber: '3', name: '김하늘' },
    scenarioId: 'sit-non-victim',
    scenarioTitle: '단톡방에서 친구가 놀림받고 있어요',
    situationType: 'non_victim',
    role: 'bystander',
    roleLabel: '내가 피해자가 아닌 상황',
    initialChoiceId: 'c-nv-bystander',
    initialChoiceLabel: '읽고 모른 척 방 나가기',
    initialChoiceCategory: 'bystander',
    finalChoiceId: 'c-nv-bystander',
    finalChoiceLabel: '읽고 모른 척 방 나가기',
    finalChoiceCategory: 'bystander',
    choiceHistory: [
      {
        choiceId: 'c-nv-bystander',
        choiceLabel: '읽고 모른 척 방 나가기',
        choiceCategory: 'bystander',
        reason: '내가 말렸다가 다음엔 애들이 나를 놀리고 찍힐까 봐 무서웠어요.',
        timestamp: '2026-11-16T09:26:00.000Z',
      },
    ],
    feltEmotions: ['망설여짐', '불편함'],
    afterEmotions: ['미안함', '후회됨'],
    emotionChangeReflection:
      '처음에는 내가 불편해서 피하고만 싶었는데, 아무도 말리지 않아 민준이가 더 힘들어지는 걸 보니 미안하고 후회되는 마음이 커졌어요.',
    originalHurtfulText: '발표도 못하면서 왜 나섰냐 ㅋㅋ 민폐 덩어리',
    rewrittenKindText:
      '민준이가 열심히 준비한 발표인데 민폐라고 몰아세우고 가만히 있으라며 창피함을 주었기 때문입니다.',
    problemStatementId: 'nv-m2',
    problemStatementIds: ['nv-m2', 'nv-m4'],
    problemStatementText:
      '발표도 못하면서 왜 나섰냐 ㅋㅋ 민폐 덩어리 / 다음부턴 그냥 가만히 있어라~ 다들 웃고 있을 듯ㅋㅋ',
    problemStatementTexts: [
      '발표도 못하면서 왜 나섰냐 ㅋㅋ 민폐 덩어리',
      '다음부턴 그냥 가만히 있어라~ 다들 웃고 있을 듯ㅋㅋ',
    ],
    problemReasonText:
      '민준이가 열심히 준비한 발표인데 민폐라고 몰아세우고 가만히 있으라며 창피함을 주었기 때문입니다.',
    messageScore: 95,
    selectedValues: ['공감', '용기', '존중'],
    reflectionText:
      '처음에는 나까지 찍힐까 봐 모른 척했는데, 아무도 말하지 않으니까 민준이가 더 위축되는 결과를 보고 미안했다. 앞으로는 짧게라도 멈추자고 말할 용기가 필요하겠다.',
    actionPlanText:
      '단톡방에서 누군가 놀림받을 때 모른 척하지 않고 그만하자고 말하거나 바로 어른께 알리겠습니다.',
    heartTempBefore: 24,
    heartTempAfter: 24,
    autoRubric: {
      empathyRewrite: '상',
      moralAction: '중',
      reflectionDepth: '중',
    },
    teacherRubric: {
      empathyRewrite: '상',
      moralAction: '중',
      reflectionDepth: '상',
    },
    teacherFeedback:
      '처음 느꼈던 두려움을 솔직히 밝히고, 결과를 본 뒤 피해 친구의 시선에서 다시 생각해 본 점이 인상적입니다.',
    evaluatedByTeacher: true,
    createdAt: '2026-11-16T09:30:00.000Z',
  },
  {
    id: 'sub-seed-2',
    student: { grade: '5', classRoom: '2', studentNumber: '7', name: '박도윤' },
    scenarioId: 'sit-non-victim',
    scenarioTitle: '단톡방에서 친구가 놀림받고 있어요',
    situationType: 'non_victim',
    role: 'bystander',
    roleLabel: '내가 피해자가 아닌 상황',
    initialChoiceId: 'c-nv-upstander',
    initialChoiceLabel: '단톡방에서 "그만하자"고 말리기',
    initialChoiceCategory: 'upstander',
    finalChoiceId: 'c-nv-upstander',
    finalChoiceLabel: '단톡방에서 "그만하자"고 말리기',
    finalChoiceCategory: 'upstander',
    choiceHistory: [
      {
        choiceId: 'c-nv-upstander',
        choiceLabel: '단톡방에서 "그만하자"고 말리기',
        choiceCategory: 'upstander',
        reason: '단톡방이라도 지켜야 할 예절이 있고, 누구나 존중받을 권리가 있으니까요.',
        timestamp: '2026-11-17T10:12:00.000Z',
      },
    ],
    feltEmotions: ['안타까움', '용기 필요'],
    afterEmotions: ['뿌듯함', '안도감'],
    emotionChangeReflection:
      '말리기 전에는 분위기가 어색해질까 봐 용기가 필요했는데, 다른 친구도 함께 말려 주어 안심이 되고 뿌듯해졌어요.',
    originalHurtfulText: '발표도 못하면서 왜 나섰냐 ㅋㅋ 민폐 덩어리',
    rewrittenKindText:
      '실수할 수도 있는데 여러 친구 앞에서 인격을 비난하고 말하지 말라고 막는 말이라서 문제가 큽니다.',
    problemStatementId: 'nv-m2',
    problemStatementIds: ['nv-m2', 'nv-m4'],
    problemStatementText:
      '발표도 못하면서 왜 나섰냐 ㅋㅋ 민폐 덩어리 / 다음부턴 그냥 가만히 있어라~ 다들 웃고 있을 듯ㅋㅋ',
    problemStatementTexts: [
      '발표도 못하면서 왜 나섰냐 ㅋㅋ 민폐 덩어리',
      '다음부턴 그냥 가만히 있어라~ 다들 웃고 있을 듯ㅋㅋ',
    ],
    problemReasonText:
      '실수할 수도 있는데 여러 친구 앞에서 인격을 비난하고 말하지 말라고 막는 말이라서 문제가 큽니다.',
    messageScore: 95,
    selectedValues: ['존중', '책임', '용기'],
    reflectionText:
      '처음에 장난이라는 말이 나와서 살짝 망설였지만, 내가 멈추자고 말하니 다른 친구도 함께 편을 들어주어서 모두가 안전한 교실 규칙을 지킬 수 있다는 걸 알았다.',
    actionPlanText:
      '온라인에서도 상대방의 마음을 먼저 생각하며 장난이라는 핑계로 상처 주는 말을 절대 쓰지 않겠습니다.',
    heartTempBefore: 24,
    heartTempAfter: 24,
    autoRubric: {
      empathyRewrite: '상',
      moralAction: '상',
      reflectionDepth: '상',
    },
    evaluatedByTeacher: false,
    createdAt: '2026-11-17T10:15:00.000Z',
  },
  {
    id: 'sub-seed-3',
    student: { grade: '5', classRoom: '2', studentNumber: '11', name: '이서아' },
    scenarioId: 'sit-victim',
    scenarioTitle: '단톡방에서 친구들이 나를 놀리고 있어요',
    situationType: 'victim',
    role: 'victim',
    roleLabel: '내가 피해자인 상황',
    initialChoiceId: 'c-v-express',
    initialChoiceLabel: '"허락 없이 사진 올리고 놀리는 건 잘못이야. 지워 줘"라고 분명히 말하기',
    initialChoiceCategory: 'upstander',
    finalChoiceId: 'c-v-express',
    finalChoiceLabel: '"허락 없이 사진 올리고 놀리는 건 잘못이야. 지워 줘"라고 분명히 말하기',
    finalChoiceCategory: 'upstander',
    choiceHistory: [
      {
        choiceId: 'c-v-express',
        choiceLabel: '"허락 없이 사진 올리고 놀리는 건 잘못이야. 지워 줘"라고 분명히 말하기',
        choiceCategory: 'upstander',
        reason: '내 허락 없이 사진을 올리는 것은 잘못이고, 분명하게 멈추라고 말해야 한다고 생각했어요.',
        timestamp: '2026-11-17T13:18:00.000Z',
      },
    ],
    feltEmotions: ['억울함', '속상함'],
    afterEmotions: ['안도감', '용기 남'],
    emotionChangeReflection:
      '처음엔 너무 당황스럽고 속상했는데, 차분히 잘못을 짚어 말하니 친구들이 사과하고 지워 주어 안심이 되었어요.',
    originalHurtfulText: '아까 찍은 사진 움짤로 만들어서 단톡방에 올릴까? 표정 진짜 웃겼는데ㅋㅋ',
    rewrittenKindText:
      '당사자의 동의 없이 사진을 찍어 올리려 하고, 여러 친구가 함께 웃고 놀리며 상처를 주었기 때문입니다.',
    problemStatementId: 'v-m2',
    problemStatementIds: ['v-m2', 'v-m3', 'v-m4'],
    problemStatementText:
      '아까 찍은 사진 움짤로 만들어서 단톡방에 올릴까? 표정 진짜 웃겼는데ㅋㅋ / ㅇㅈ ㅋㅋㅋ 완전 웃겼음 얼른 올려 봐',
    problemStatementTexts: [
      '아까 찍은 사진 움짤로 만들어서 단톡방에 올릴까? 표정 진짜 웃겼는데ㅋㅋ',
      'ㅇㅈ ㅋㅋㅋ 완전 웃겼음 얼른 올려 봐',
      '방학 때까지 이 짤로 놀려 먹어야겠다ㅋㅋㅋ',
    ],
    problemReasonText:
      '당사자의 동의 없이 사진을 찍어 올리려 하고, 여러 친구가 함께 웃고 놀리며 상처를 주었기 때문입니다.',
    messageScore: 95,
    selectedValues: ['자기존중', '초상권', '존중'],
    reflectionText:
      '화난다고 같이 싸우지 않고 내 권리를 분명히 말하니 친구들도 멈추고 사과했다. 내 사진과 존엄성을 스스로 지키는 용기가 중요하다.',
    actionPlanText:
      '친구 사진을 허락 없이 찍거나 공유하지 않고, 누군가 내 경계를 넘으면 분명히 거절하고 어른께 알리겠습니다.',
    heartTempBefore: 19,
    heartTempAfter: 19,
    autoRubric: {
      empathyRewrite: '상',
      moralAction: '상',
      reflectionDepth: '상',
    },
    teacherRubric: {
      empathyRewrite: '상',
      moralAction: '상',
      reflectionDepth: '상',
    },
    teacherFeedback: '초상권과 자기 존중을 바탕으로 차분하게 해결하려는 판단 근거가 아주 명확합니다.',
    evaluatedByTeacher: true,
    createdAt: '2026-11-17T13:20:00.000Z',
  },
  {
    id: 'sub-seed-4',
    student: { grade: '5', classRoom: '2', studentNumber: '14', name: '정우진' },
    scenarioId: 'sit-victim',
    scenarioTitle: '단톡방에서 친구들이 나를 놀리고 있어요',
    situationType: 'victim',
    role: 'victim',
    roleLabel: '내가 피해자인 상황',
    initialChoiceId: 'c-v-retaliate',
    initialChoiceLabel: '화나서 "너희가 더 웃기거든!" 하고 똑같이 놀리며 맞받아치기',
    initialChoiceCategory: 'conform',
    finalChoiceId: 'c-v-retaliate',
    finalChoiceLabel: '화나서 "너희가 더 웃기거든!" 하고 똑같이 놀리며 맞받아치기',
    finalChoiceCategory: 'conform',
    choiceHistory: [
      {
        choiceId: 'c-v-retaliate',
        choiceLabel: '화나서 "너희가 더 웃기거든!" 하고 똑같이 놀리며 맞받아치기',
        choiceCategory: 'conform',
        reason: '쟤네가 먼저 내 이야기를 하며 놀렸으니 나도 똑같이 갚아 줘야 속이 풀릴 것 같았어요.',
        timestamp: '2026-11-17T14:08:00.000Z',
      },
    ],
    feltEmotions: ['화남', '억울함'],
    afterEmotions: ['답답함', '후회됨'],
    emotionChangeReflection:
      '처음에는 화가 나서 맞받아치면 속이 시원할 줄 알았는데, 오히려 싸움만 더 커져서 답답하고 후회가 되었어요.',
    originalHurtfulText: '아까 찍은 사진 움짤로 만들어서 단톡방에 올릴까? 표정 진짜 웃겼는데ㅋㅋ',
    rewrittenKindText:
      '내 허락도 받지 않고 사진을 찍어 올리고 놀리려 했기 때문에 기분이 너무 나빴어요.',
    problemStatementId: 'v-m2',
    problemStatementIds: ['v-m2', 'v-m4'],
    problemStatementText:
      '아까 찍은 사진 움짤로 만들어서 단톡방에 올릴까? 표정 진짜 웃겼는데ㅋㅋ / 방학 때까지 이 짤로 놀려 먹어야겠다ㅋㅋㅋ',
    problemStatementTexts: [
      '아까 찍은 사진 움짤로 만들어서 단톡방에 올릴까? 표정 진짜 웃겼는데ㅋㅋ',
      '방학 때까지 이 짤로 놀려 먹어야겠다ㅋㅋㅋ',
    ],
    problemReasonText:
      '내 허락도 받지 않고 사진을 찍어 올리고 놀리려 했기 때문에 기분이 너무 나빴어요.',
    messageScore: 75,
    selectedValues: ['도움 요청', '자기존중'],
    reflectionText:
      '똑같이 화를 내니까 애들이 더 심하게 놀리고 화면까지 캡처하려 해서 오히려 상황이 더 나빠졌다는 걸 알았다.',
    actionPlanText:
      '화가 나더라도 똑같이 욕하거나 놀리지 않고, 대화를 저장한 뒤 선생님이나 부모님께 먼저 도움을 요청하겠습니다.',
    heartTempBefore: 19,
    heartTempAfter: 19,
    autoRubric: {
      empathyRewrite: '중',
      moralAction: '노력 요함',
      reflectionDepth: '중',
    },
    evaluatedByTeacher: false,
    createdAt: '2026-11-17T14:10:00.000Z',
  },
];
