import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  FastForward,
  HelpCircle,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  ChoiceAttempt,
  MoralChoice,
  Scenario,
  ScenarioDraft,
  StudentProfile,
  SubmissionRecord,
} from '../types.ts';

interface SimulationStageProps {
  scenario: Scenario;
  student: StudentProfile;
  draft?: ScenarioDraft;
  resetKey: number;
  onSaveDraft: (scenarioId: string, draft: ScenarioDraft) => void;
  onClearDraft: (scenarioId: string) => void;
  onSubmitRecord: (record: SubmissionRecord) => Promise<void>;
  onBackToSelect: () => void;
  onNextScenario: () => void;
  hasNextScenario: boolean;
}

const MIN_REASON_LENGTH = 20;
const INITIAL_MSG_DELAY_MS = 800;
const STREAM_INTERVAL_MS = 1850;

const BEFORE_EMOTIONS_BY_SITUATION: Record<string, string[]> = {
  non_victim: ['미안함', '망설여짐', '안타까움', '불편함', '화남', '당황', '용기 필요'],
  victim: ['억울함', '속상함', '창피함', '화남', '당황', '무서움', '외로움'],
};

const AFTER_EMOTION_OPTIONS = [
  '안도감',
  '뿌듯함',
  '용기 남',
  '고마움',
  '미안함',
  '후회됨',
  '속상함',
  '답답함',
  '화남',
  '불안함',
];

const TypingIndicator: React.FC<{ label?: string }> = ({ label = '입력 중' }) => (
  <motion.div
    initial={{ opacity: 0, y: 6 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -4 }}
    transition={{ duration: 0.2 }}
    className="flex items-center gap-2.5 text-xs text-slate-500 pl-1 py-1"
  >
    <div className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-100 border border-slate-200">
      <motion.span
        className="w-1.5 h-1.5 rounded-full bg-slate-400"
        animate={{ opacity: [0.3, 1, 0.3], y: [0, -2, 0] }}
        transition={{ repeat: Infinity, duration: 1.0, delay: 0 }}
      />
      <motion.span
        className="w-1.5 h-1.5 rounded-full bg-slate-400"
        animate={{ opacity: [0.3, 1, 0.3], y: [0, -2, 0] }}
        transition={{ repeat: Infinity, duration: 1.0, delay: 0.2 }}
      />
      <motion.span
        className="w-1.5 h-1.5 rounded-full bg-slate-400"
        animate={{ opacity: [0.3, 1, 0.3], y: [0, -2, 0] }}
        transition={{ repeat: Infinity, duration: 1.0, delay: 0.4 }}
      />
    </div>
    <span>{label}</span>
  </motion.div>
);

export const SimulationStage: React.FC<SimulationStageProps> = ({
  scenario,
  student,
  draft,
  resetKey,
  onSaveDraft,
  onClearDraft,
  onSubmitRecord,
  onBackToSelect,
  onNextScenario,
  hasNextScenario,
}) => {
  const findChoiceById = (id: string | null | undefined): MoralChoice | null =>
    id ? scenario.choices.find((c) => c.id === id) ?? null : null;

  const sanitizeStep = (rawDraft?: ScenarioDraft): 1 | 2 | 3 | 4 | 5 | 6 | 7 => {
    if (!rawDraft) return 1;
    const validChoice = Boolean(findChoiceById(rawDraft.currentChoiceId));
    if (rawDraft.step >= 2 && !validChoice) return 1;
    return rawDraft.step;
  };

  const sanitizePhase = (
    rawDraft?: ScenarioDraft
  ): 'ask_emotion' | 'pick' | 'ask_reason' => {
    if (!rawDraft) return 'ask_emotion';
    if (rawDraft.step1Phase === 'ask_reason' && findChoiceById(rawDraft.currentChoiceId)) {
      return 'ask_reason';
    }
    if (rawDraft.step1Phase === 'pick' && (rawDraft.feltEmotions?.length ?? 0) > 0) {
      return 'pick';
    }
    return 'ask_emotion';
  };

  const resolveDraftProblemIds = (rawDraft?: ScenarioDraft): string[] => {
    if (!rawDraft) return [];
    if (Array.isArray(rawDraft.problemStatementIds)) {
      return rawDraft.problemStatementIds;
    }
    if (rawDraft.problemStatementId) {
      return [rawDraft.problemStatementId];
    }
    return [];
  };

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5 | 6 | 7>(() => sanitizeStep(draft));
  const [step1Phase, setStep1Phase] = useState<'ask_emotion' | 'pick' | 'ask_reason'>(() =>
    sanitizePhase(draft)
  );
  const [initialChoice, setInitialChoice] = useState<MoralChoice | null>(() =>
    findChoiceById(draft?.initialChoiceId)
  );
  const [currentChoice, setCurrentChoice] = useState<MoralChoice | null>(() =>
    findChoiceById(draft?.currentChoiceId)
  );
  const [choiceHistory, setChoiceHistory] = useState<ChoiceAttempt[]>(
    draft?.choiceHistory ?? []
  );
  const [choiceReasonInput, setChoiceReasonInput] = useState(
    draft?.choiceReasonInput ?? ''
  );
  const [choiceReasonError, setChoiceReasonError] = useState('');

  const [feltEmotions, setFeltEmotions] = useState<string[]>(
    draft?.feltEmotions ?? []
  );
  const [emotionBeforeError, setEmotionBeforeError] = useState('');

  const [afterEmotions, setAfterEmotions] = useState<string[]>(
    draft?.afterEmotions ?? []
  );
  const [emotionChangeReflection, setEmotionChangeReflection] = useState(
    draft?.emotionChangeReflection ?? ''
  );
  const [emotionAfterError, setEmotionAfterError] = useState('');

  const [problemStatementIds, setProblemStatementIds] = useState<string[]>(() =>
    resolveDraftProblemIds(draft)
  );
  const [problemReasonText, setProblemReasonText] = useState(
    draft?.problemReasonText ?? ''
  );
  const [problemError, setProblemError] = useState('');

  const [selectedValues, setSelectedValues] = useState<string[]>(
    draft?.selectedValues ?? []
  );
  const [reflectionText, setReflectionText] = useState(
    draft?.reflectionText ?? ''
  );
  const [reflectionError, setReflectionError] = useState('');

  const [actionPlanText, setActionPlanText] = useState(
    draft?.actionPlanText ?? ''
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [avatarFailed, setAvatarFailed] = useState(false);

  // Sequential message streaming counters (slow, comfortable reading speed)
  const initialTotal = scenario.initialMessages.length;
  const [visibleMsgCount, setVisibleMsgCount] = useState<number>(() =>
    draft &&
    (draft.step > 1 ||
      draft.step1Phase !== 'ask_emotion' ||
      (draft.feltEmotions?.length ?? 0) > 0 ||
      (draft.choiceHistory?.length ?? 0) > 0)
      ? initialTotal
      : 0
  );
  const [outcomeVisibleCount, setOutcomeVisibleCount] = useState<number>(0);

  // Dynamic AI scaffolding dialog state for short reflections
  const [scaffoldingOpen, setScaffoldingOpen] = useState(
    (draft?.scaffoldingMessages?.length ?? 0) > 0
  );
  const [scaffoldingLoading, setScaffoldingLoading] = useState(false);
  const [scaffoldingMessages, setScaffoldingMessages] = useState<
    { role: 'ai' | 'student'; text: string }[]
  >(draft?.scaffoldingMessages ?? []);
  const [helperReplyInput, setHelperReplyInput] = useState(
    draft?.helperReplyInput ?? ''
  );

  const lastFetchedDraftRef = useRef<string>('');
  const hydratedContextRef = useRef<string>(`${scenario.id}:${resetKey}`);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);
  const outcomeBottomRef = useRef<HTMLDivElement | null>(null);

  // Hydrate when switching scenario or after reset
  useEffect(() => {
    const contextKey = `${scenario.id}:${resetKey}`;
    hydratedContextRef.current = '';

    const nextChoice = findChoiceById(draft?.currentChoiceId);
    const nextStep = sanitizeStep(draft);
    const nextPhase = sanitizePhase(draft);

    setStep(nextStep);
    setStep1Phase(nextPhase);
    setInitialChoice(findChoiceById(draft?.initialChoiceId));
    setCurrentChoice(nextChoice);
    setChoiceHistory(draft?.choiceHistory ?? []);
    setChoiceReasonInput(draft?.choiceReasonInput ?? '');
    setChoiceReasonError('');
    setFeltEmotions(draft?.feltEmotions ?? []);
    setEmotionBeforeError('');
    setAfterEmotions(draft?.afterEmotions ?? []);
    setEmotionChangeReflection(draft?.emotionChangeReflection ?? '');
    setEmotionAfterError('');
    setProblemStatementIds(resolveDraftProblemIds(draft));
    setProblemReasonText(draft?.problemReasonText ?? '');
    setProblemError('');
    setSelectedValues(draft?.selectedValues ?? []);
    setReflectionText(draft?.reflectionText ?? '');
    setReflectionError('');
    setActionPlanText(draft?.actionPlanText ?? '');
    setIsSubmitting(false);
    setSubmitError('');
    setAvatarFailed(false);
    setScaffoldingOpen((draft?.scaffoldingMessages?.length ?? 0) > 0);
    setScaffoldingLoading(false);
    setScaffoldingMessages(draft?.scaffoldingMessages ?? []);
    setHelperReplyInput(draft?.helperReplyInput ?? '');
    lastFetchedDraftRef.current = draft?.reflectionText?.trim() ?? '';

    const shouldSkipInitialStream =
      Boolean(draft) &&
      (nextStep > 1 ||
        nextPhase !== 'ask_emotion' ||
        (draft?.feltEmotions?.length ?? 0) > 0 ||
        (draft?.choiceHistory?.length ?? 0) > 0);
    setVisibleMsgCount(shouldSkipInitialStream ? scenario.initialMessages.length : 0);
    setOutcomeVisibleCount(
      nextStep > 2 && nextChoice ? nextChoice.reaction.outcomeMessages.length : 0
    );

    const timer = setTimeout(() => {
      hydratedContextRef.current = contextKey;
    }, 0);
    return () => clearTimeout(timer);
  }, [scenario.id, resetKey]);

  // Persist draft on every input change
  useEffect(() => {
    const contextKey = `${scenario.id}:${resetKey}`;
    if (hydratedContextRef.current !== contextKey) return;

    onSaveDraft(scenario.id, {
      step,
      step1Phase,
      initialChoiceId: initialChoice?.id ?? null,
      currentChoiceId: currentChoice?.id ?? null,
      choiceHistory,
      choiceReasonInput,
      feltEmotions,
      afterEmotions,
      emotionChangeReflection,
      problemStatementIds,
      problemReasonText,
      selectedValues,
      reflectionText,
      actionPlanText,
      scaffoldingMessages,
      helperReplyInput,
    });
  }, [
    scenario.id,
    resetKey,
    step,
    step1Phase,
    initialChoice,
    currentChoice,
    choiceHistory,
    choiceReasonInput,
    feltEmotions,
    afterEmotions,
    emotionChangeReflection,
    problemStatementIds,
    problemReasonText,
    selectedValues,
    reflectionText,
    actionPlanText,
    scaffoldingMessages,
    helperReplyInput,
  ]);

  // Stream initial chat messages slowly one by one in Step 1
  useEffect(() => {
    if (step !== 1) return;
    if (visibleMsgCount >= scenario.initialMessages.length) return;

    const delay = visibleMsgCount === 0 ? INITIAL_MSG_DELAY_MS : STREAM_INTERVAL_MS;
    const timer = setTimeout(() => {
      setVisibleMsgCount((c) => Math.min(c + 1, scenario.initialMessages.length));
    }, delay);

    return () => clearTimeout(timer);
  }, [step, visibleMsgCount, scenario.initialMessages.length]);

  // Stream outcome messages slowly one by one in Step 2
  useEffect(() => {
    if (step !== 2 || !currentChoice) return;
    const totalOutcome = currentChoice.reaction.outcomeMessages.length;
    if (outcomeVisibleCount >= totalOutcome) return;

    const delay = outcomeVisibleCount === 0 ? INITIAL_MSG_DELAY_MS : STREAM_INTERVAL_MS;
    const timer = setTimeout(() => {
      setOutcomeVisibleCount((c) => Math.min(c + 1, totalOutcome));
    }, delay);

    return () => clearTimeout(timer);
  }, [step, currentChoice, outcomeVisibleCount]);

  useEffect(() => {
    if (step === 1 && visibleMsgCount > 0) {
      chatBottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [step, visibleMsgCount]);

  useEffect(() => {
    if (step === 2 && outcomeVisibleCount > 0) {
      outcomeBottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [step, outcomeVisibleCount]);

  const selectedProblemMessages = useMemo(
    () => scenario.initialMessages.filter((m) => problemStatementIds.includes(m.id)),
    [scenario.initialMessages, problemStatementIds]
  );

  const toggleEmotionBefore = (emo: string) => {
    setEmotionBeforeError('');
    setFeltEmotions((prev) =>
      prev.includes(emo) ? prev.filter((item) => item !== emo) : [...prev, emo]
    );
  };

  const toggleEmotionAfter = (emo: string) => {
    setEmotionAfterError('');
    setAfterEmotions((prev) =>
      prev.includes(emo) ? prev.filter((item) => item !== emo) : [...prev, emo]
    );
  };

  const toggleProblemMessage = (msgId: string) => {
    setProblemError('');
    setProblemStatementIds((prev) =>
      prev.includes(msgId) ? prev.filter((id) => id !== msgId) : [...prev, msgId]
    );
  };

  const toggleValue = (val: string) => {
    setSelectedValues((prev) =>
      prev.includes(val) ? prev.filter((item) => item !== val) : [...prev, val]
    );
  };

  const handleConfirmBeforeEmotions = () => {
    if (feltEmotions.length === 0) {
      setEmotionBeforeError('지금 드는 감정을 하나 이상 골라 주세요.');
      return;
    }
    setEmotionBeforeError('');
    setStep1Phase('pick');
  };

  const handleSelectChoice = (choice: MoralChoice) => {
    if (!initialChoice) {
      setInitialChoice(choice);
    }
    setCurrentChoice(choice);
    setChoiceReasonInput('');
    setChoiceReasonError('');
    setStep1Phase('ask_reason');
  };

  const handleSubmitChoiceReason = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentChoice) return;
    const trimmed = choiceReasonInput.trim();
    if (trimmed.length < MIN_REASON_LENGTH) {
      setChoiceReasonError(
        `이유를 ${MIN_REASON_LENGTH}자 이상 적어 주세요. (현재 ${trimmed.length}자)`
      );
      return;
    }

    const attempt: ChoiceAttempt = {
      choiceId: currentChoice.id,
      choiceLabel: currentChoice.label,
      choiceCategory: currentChoice.category,
      reason: trimmed,
      timestamp: new Date().toISOString(),
    };
    setChoiceHistory((prev) => [...prev, attempt]);
    setChoiceReasonError('');
    setOutcomeVisibleCount(0);
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCompleteStep3 = (e: React.FormEvent) => {
    e.preventDefault();
    if (afterEmotions.length === 0) {
      setEmotionAfterError('결과를 본 뒤 든 감정을 하나 이상 골라 주세요.');
      return;
    }
    const trimmed = emotionChangeReflection.trim();
    if (trimmed.length < MIN_REASON_LENGTH) {
      setEmotionAfterError(
        `감정이 변한 이유를 ${MIN_REASON_LENGTH}자 이상 적어 주세요. (현재 ${trimmed.length}자)`
      );
      return;
    }
    setEmotionAfterError('');
    setStep(4);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCompleteStep4 = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedProblemMessages.length === 0) {
      setProblemError('문제가 된 말을 하나 이상 골라 주세요.');
      return;
    }
    const trimmed = problemReasonText.trim();
    if (trimmed.length < MIN_REASON_LENGTH) {
      setProblemError(
        `이유를 ${MIN_REASON_LENGTH}자 이상 적어 주세요. (현재 ${trimmed.length}자)`
      );
      return;
    }
    setProblemError('');
    setStep(5);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCompleteStep5 = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = reflectionText.trim();
    if (trimmed.length < MIN_REASON_LENGTH) {
      setReflectionError(
        `내 생각과 이유를 ${MIN_REASON_LENGTH}자 이상 적어 주세요. (현재 ${trimmed.length}자)`
      );
      if (trimmed !== lastFetchedDraftRef.current || !scaffoldingOpen) {
        lastFetchedDraftRef.current = trimmed;
        void requestScaffolding(trimmed, undefined, 'post_outcome');
      }
      return;
    }
    setReflectionError('');
    setStep(6);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const buildLocalOpenQuestion = (draftText: string, followUpReply?: string): string => {
    if (followUpReply) {
      return '그렇게 바꾸거나 다르게 행동했다면, 나와 친구들의 마음은 어떻게 달라졌을지도 한 문장 더 적어 볼까요?';
    }
    if (!draftText.trim()) {
      return '방금 본 결과에서 아쉬웠거나 바꾸고 싶은 점이 있나요? 그때 어떻게 행동했으면 좋았을지 적어 볼까요?';
    }
    if (scenario.situationType === 'victim') {
      return '이 결과에서 내가 바꾸고 싶은 부분과, 나를 지키기 위해 어떻게 했으면 좋았을지 조금 더 풀어서 적어 볼까요?';
    }
    return '이 결과에서 바꾸고 싶은 점은 무엇이고, 그때 어떻게 했으면 더 좋았을지 까닭을 조금 더 적어 볼까요?';
  };

  const requestScaffolding = async (
    draftText: string,
    followUpReply?: string,
    phase: 'choice_reason' | 'post_outcome' = 'post_outcome'
  ) => {
    setScaffoldingOpen(true);
    setScaffoldingLoading(true);

    try {
      const res = await fetch('/api/reflection-scaffolding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenarioTitle: scenario.title,
          roleLabel: scenario.perspectiveLabel,
          scenarioSummary: scenario.summary,
          chosenActionLabel: currentChoice?.label || '',
          outcomeSummary: currentChoice?.reaction.outcomeSummary || '',
          problemStatementText: selectedProblemMessages.map((m) => m.text).join(' / '),
          problemReasonText: problemReasonText.trim(),
          selectedValues,
          reflectionDraft: draftText,
          followUpReply,
          phase,
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        throw new Error('fallback');
      }

      const data = (await res.json()) as { guidingQuestion?: string };
      const question =
        data.guidingQuestion || buildLocalOpenQuestion(draftText, followUpReply);

      setScaffoldingMessages((prev) => {
        const next = [...prev];
        if (followUpReply) {
          next.push({ role: 'student', text: followUpReply });
        } else if (next.length === 0 && draftText.trim()) {
          next.push({ role: 'student', text: draftText.trim() });
        }
        next.push({ role: 'ai', text: question });
        return next;
      });
    } catch {
      const fallbackQuestion = buildLocalOpenQuestion(draftText, followUpReply);
      setScaffoldingMessages((prev) => {
        const next = [...prev];
        if (followUpReply) {
          next.push({ role: 'student', text: followUpReply });
        } else if (next.length === 0 && draftText.trim()) {
          next.push({ role: 'student', text: draftText.trim() });
        }
        next.push({ role: 'ai', text: fallbackQuestion });
        return next;
      });
    } finally {
      setScaffoldingLoading(false);
    }
  };

  // Automatically open dynamic helper dialog if Step 5 reflection pauses while < 20 chars
  useEffect(() => {
    if (step !== 5) return;
    const trimmed = reflectionText.trim();
    if (
      trimmed.length >= 2 &&
      trimmed.length < MIN_REASON_LENGTH &&
      trimmed !== lastFetchedDraftRef.current
    ) {
      const timer = setTimeout(() => {
        lastFetchedDraftRef.current = trimmed;
        void requestScaffolding(trimmed, undefined, 'post_outcome');
      }, 1050);
      return () => clearTimeout(timer);
    }
  }, [step, reflectionText]);

  const handleSendHelperReply = async () => {
    const reply = helperReplyInput.trim();
    if (!reply) return;

    const nextCombined = reflectionText.trim()
      ? `${reflectionText.trim()} ${reply}`
      : reply;

    setReflectionText(nextCombined);
    setHelperReplyInput('');
    lastFetchedDraftRef.current = nextCombined;

    if (nextCombined.length < MIN_REASON_LENGTH) {
      await requestScaffolding(nextCombined, reply, 'post_outcome');
    } else {
      setScaffoldingMessages((prev) => [
        ...prev,
        { role: 'student', text: reply },
        {
          role: 'ai',
          text: '생각이 잘 정리되었어요. 다음 질문으로 넘어가 실천 다짐을 적어 볼까요?',
        },
      ]);
    }
  };

  const handleSubmitAll = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    if (!currentChoice || !initialChoice) {
      setSubmitError('먼저 행동을 골라 주세요.');
      return;
    }
    if (selectedProblemMessages.length === 0 || problemReasonText.trim().length < MIN_REASON_LENGTH) {
      setSubmitError('문제 발언과 이유를 먼저 완성해 주세요.');
      return;
    }
    if (reflectionText.trim().length < MIN_REASON_LENGTH) {
      setSubmitError('결과를 보고 든 내 생각을 먼저 완성해 주세요.');
      return;
    }
    const trimmedPlan = actionPlanText.trim();
    if (trimmedPlan.length < MIN_REASON_LENGTH) {
      setSubmitError(
        `실천 다짐을 ${MIN_REASON_LENGTH}자 이상 적어 주세요. (현재 ${trimmedPlan.length}자)`
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const problemTexts = selectedProblemMessages.map((m) => m.text);
      const joinedProblemTexts = problemTexts.join(' / ');
      const recommendedIds =
        scenario.recommendedProblemMessageIds ?? [scenario.recommendedProblemMessageId];
      const pickedAnyRecommended = problemStatementIds.some((id) =>
        recommendedIds.includes(id)
      );

      const grade = student.grade || '5';
      const classRoom = student.classRoom.trim() || '1';
      const studentNumber = student.studentNumber.trim() || '1';
      const studentIdentifier = `${classRoom}반 ${studentNumber}번`;

      const problemReasonTrimmed = problemReasonText.trim();
      const record: SubmissionRecord = {
        id: `sub-${Date.now()}`,
        student: {
          grade,
          classRoom,
          studentNumber,
          name: student.name.trim() || studentIdentifier,
        },
        scenarioId: scenario.id,
        scenarioTitle: scenario.title,
        situationType: scenario.situationType,
        role: scenario.role,
        roleLabel: scenario.perspectiveLabel,
        initialChoiceId: initialChoice.id,
        initialChoiceLabel: initialChoice.label,
        initialChoiceCategory: initialChoice.category,
        finalChoiceId: currentChoice.id,
        finalChoiceLabel: currentChoice.label,
        finalChoiceCategory: currentChoice.category,
        choiceHistory,
        feltEmotions: feltEmotions.length > 0 ? feltEmotions : ['생각해 봄'],
        afterEmotions: afterEmotions.length > 0 ? afterEmotions : ['돌아봄'],
        emotionChangeReflection: emotionChangeReflection.trim(),
        originalHurtfulText: problemTexts[0] || '',
        rewrittenKindText: problemReasonTrimmed,
        problemStatementId: problemStatementIds[0] || '',
        problemStatementIds,
        problemStatementText: joinedProblemTexts,
        problemStatementTexts: problemTexts,
        problemReasonText: problemReasonTrimmed,
        messageScore: pickedAnyRecommended
          ? problemReasonTrimmed.length >= 25
            ? 95
            : 85
          : 75,
        selectedValues,
        reflectionText: reflectionText.trim(),
        actionPlanText: trimmedPlan,
        heartTempBefore: 24,
        heartTempAfter: 24,
        autoRubric: {
          empathyRewrite: '중',
          moralAction: '중',
          reflectionDepth: '중',
        },
        evaluatedByTeacher: false,
        createdAt: new Date().toISOString(),
      };

      await onSubmitRecord(record);
      setStep(7);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setSubmitError('저장하는 중 문제가 생겼어요. 다시 눌러 주세요.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const beforeEmotionOptions =
    BEFORE_EMOTIONS_BY_SITUATION[scenario.situationType] ||
    BEFORE_EMOTIONS_BY_SITUATION.non_victim;

  const initialFinished = visibleMsgCount >= scenario.initialMessages.length;
  const visibleInitialMessages = scenario.initialMessages.slice(0, visibleMsgCount);

  const totalOutcomeCount = currentChoice?.reaction.outcomeMessages.length ?? 0;
  const outcomeFinished =
    currentChoice !== null && outcomeVisibleCount >= totalOutcomeCount;
  const visibleOutcomeMessages = currentChoice
    ? currentChoice.reaction.outcomeMessages.slice(0, outcomeVisibleCount)
    : [];

  const canJumpToStep = (target: 1 | 2 | 3 | 4 | 5 | 6) => {
    if (target === 1) return step === 1;
    if (!currentChoice || choiceHistory.length === 0) return false;
    if (target === 2 || target === 3) return true;
    if (target === 4) {
      return (
        afterEmotions.length > 0 &&
        emotionChangeReflection.trim().length >= MIN_REASON_LENGTH
      );
    }
    if (target === 5) {
      return (
        selectedProblemMessages.length > 0 &&
        problemReasonText.trim().length >= MIN_REASON_LENGTH
      );
    }
    if (target === 6) {
      return reflectionText.trim().length >= MIN_REASON_LENGTH;
    }
    return false;
  };

  return (
    <section id="simulation-stage" className="max-w-3xl mx-auto space-y-5">
      {/* Minimal Focused Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm font-semibold text-slate-600 flex items-center gap-1.5">
          <span className="text-sky-700">{scenario.perspectiveLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{scenario.platform}</span>
        </div>

        {/* Compact 6-Step Progress Bar */}
        <div className="flex flex-wrap items-center gap-1 bg-white border border-slate-200 rounded-lg p-1">
          {([
            { num: 1, label: '1.감정·행동' },
            { num: 2, label: '2.결과' },
            { num: 3, label: '3.감정변화' },
            { num: 4, label: '4.문제말' },
            { num: 5, label: '5.내생각' },
            { num: 6, label: '6.실천' },
          ] as const).map((item) => {
            const active = step === item.num;
            const done = step > item.num;
            const enabled = canJumpToStep(item.num) && step < 7;
            return (
              <button
                key={item.num}
                type="button"
                disabled={!enabled}
                onClick={() => enabled && setStep(item.num)}
                className={`px-2 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-sky-600 text-white'
                    : done
                      ? 'text-emerald-700 bg-emerald-50/70'
                      : 'text-slate-400'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scene-by-Scene Animated Stage */}
      <AnimatePresence mode="wait">
        {/* SCENE 1: Slow Chat Streaming -> Emotion First -> Action Choice -> 20-char Reason */}
        {step === 1 && (
          <motion.div
            key="scene-1"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25 }}
            className="space-y-4"
          >
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
              <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {!avatarFailed ? (
                    <img
                      src={scenario.character.avatarUrl}
                      alt={scenario.character.name}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarFailed(true)}
                      className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-sky-100 text-sky-700 font-bold text-sm flex items-center justify-center shrink-0">
                      {scenario.character.name.slice(0, 1)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 truncate">
                      {scenario.platform}
                    </div>
                    <div className="text-xs text-slate-500 truncate">{scenario.summary}</div>
                  </div>
                </div>

                {!initialFinished && (
                  <button
                    type="button"
                    onClick={() => setVisibleMsgCount(scenario.initialMessages.length)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-sky-700 bg-sky-50 border border-sky-200 rounded-md hover:bg-sky-100 transition-colors whitespace-nowrap shrink-0"
                  >
                    <FastForward className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>바로 보기</span>
                  </button>
                )}
              </div>

              <div className="p-5 space-y-3.5 min-h-[280px] bg-white">
                {visibleInitialMessages.map((msg) => (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 12, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                    className={`flex items-start gap-2.5 ${msg.isMe ? 'justify-end' : ''}`}
                  >
                    {!msg.isMe && (
                      <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 overflow-hidden">
                        {msg.avatarUrl ? (
                          <img
                            src={msg.avatarUrl}
                            alt={msg.sender}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          msg.sender.slice(0, 1)
                        )}
                      </div>
                    )}
                    <div className="max-w-[82%] space-y-1">
                      <div
                        className={`flex items-center gap-1.5 text-xs text-slate-500 ${
                          msg.isMe ? 'justify-end' : ''
                        }`}
                      >
                        <span className="font-semibold text-slate-700">{msg.sender}</span>
                        <span>{msg.timestamp}</span>
                      </div>
                      <div
                        className={`px-4 py-2.5 rounded-2xl text-base leading-relaxed border ${
                          msg.isMe
                            ? 'bg-sky-50 border-sky-200 text-slate-900'
                            : 'bg-slate-50 border-slate-200 text-slate-800'
                        }`}
                      >
                        {msg.text}
                      </div>
                    </div>
                  </motion.div>
                ))}

                <AnimatePresence>
                  {!initialFinished && (
                    <TypingIndicator label="대화 메시지가 올라오고 있어요" />
                  )}
                </AnimatePresence>
                <div ref={chatBottomRef} />
              </div>
            </div>

            {/* Revealed AFTER all initial chat messages finish */}
            <AnimatePresence mode="wait">
              {/* PHASE 1A: Ask Emotion First */}
              {initialFinished && step1Phase === 'ask_emotion' && (
                <motion.div
                  key="step1-emotion"
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.24 }}
                  className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4 shadow-sm"
                >
                  <div className="space-y-1">
                    <h2 className="text-lg font-bold text-slate-900">
                      이 대화를 보고 지금 어떤 감정이 드나요?
                    </h2>
                    <p className="text-xs text-slate-500">느낀 감정을 모두 골라 보세요.</p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {beforeEmotionOptions.map((emo) => {
                      const active = feltEmotions.includes(emo);
                      return (
                        <motion.button
                          key={emo}
                          type="button"
                          whileTap={{ scale: 0.96 }}
                          onClick={() => toggleEmotionBefore(emo)}
                          className={`px-4 py-2 text-sm font-medium rounded-xl border transition-colors ${
                            active
                              ? 'bg-sky-50 border-sky-600 text-sky-800 font-semibold'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {emo}
                        </motion.button>
                      );
                    })}
                  </div>

                  {emotionBeforeError && (
                    <p className="text-sm font-medium text-rose-700">{emotionBeforeError}</p>
                  )}

                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={handleConfirmBeforeEmotions}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold bg-sky-600 text-white rounded-xl hover:bg-sky-700 transition-colors"
                    >
                      <span>행동 고르기</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </motion.div>
              )}

              {/* PHASE 1B: Pick Action */}
              {initialFinished && step1Phase === 'pick' && (
                <motion.div
                  key="step1-pick"
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.24 }}
                  className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4 shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs text-slate-500">
                      <span className="font-semibold text-slate-700">지금 내 감정: </span>
                      <span>{feltEmotions.join(', ')}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStep1Phase('ask_emotion')}
                      className="text-xs font-semibold text-sky-700 hover:text-sky-800"
                    >
                      감정 다시 고르기
                    </button>
                  </div>

                  <h2 className="text-lg font-bold text-slate-900">
                    이 상황에서 나는 어떻게 행동할까요?
                  </h2>

                  <div className="space-y-2.5">
                    {scenario.choices.map((choice, idx) => (
                      <motion.button
                        key={choice.id}
                        type="button"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.05, duration: 0.2 }}
                        whileHover={{ x: 3 }}
                        whileTap={{ scale: 0.99 }}
                        onClick={() => handleSelectChoice(choice)}
                        className="group w-full text-left px-4 py-3.5 rounded-xl border border-slate-200 bg-white hover:border-sky-500 hover:bg-sky-50/50 transition-colors flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 group-hover:bg-sky-600 group-hover:text-white text-sm font-bold flex items-center justify-center shrink-0 tabular-nums transition-colors">
                            {idx + 1}
                          </span>
                          <span className="text-base font-bold text-slate-900 leading-snug">
                            {choice.label}
                          </span>
                        </div>
                        <ArrowRight
                          className="w-4 h-4 text-slate-400 group-hover:text-sky-600 shrink-0 transition-colors"
                          aria-hidden="true"
                        />
                      </motion.button>
                    ))}
                  </div>
                </motion.div>
              )}

              {/* PHASE 1C: Ask Action Reason (20+ chars) */}
              {initialFinished && step1Phase === 'ask_reason' && currentChoice && (
                <motion.form
                  key="step1-reason"
                  onSubmit={handleSubmitChoiceReason}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.24 }}
                  className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4 shadow-sm"
                >
                  <div className="px-4 py-3 rounded-xl bg-sky-50/70 border border-sky-200">
                    <div className="text-xs font-semibold text-sky-700">내가 고른 행동</div>
                    <div className="text-base font-bold text-slate-900 mt-0.5">
                      {currentChoice.label}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="choice-reason-input"
                        className="text-base font-bold text-slate-900"
                      >
                        왜 이 행동을 골랐나요?
                      </label>
                      <span
                        className={`text-xs font-semibold tabular-nums ${
                          choiceReasonInput.trim().length >= MIN_REASON_LENGTH
                            ? 'text-emerald-700'
                            : 'text-slate-500'
                        }`}
                      >
                        {choiceReasonInput.trim().length} / {MIN_REASON_LENGTH}자 이상
                      </span>
                    </div>
                    <textarea
                      id="choice-reason-input"
                      rows={3}
                      value={choiceReasonInput}
                      onChange={(e) => {
                        setChoiceReasonInput(e.target.value);
                        if (choiceReasonError) setChoiceReasonError('');
                      }}
                      placeholder="그렇게 행동하기로 마음먹은 까닭을 20자 이상 적어 보세요."
                      className="w-full p-3.5 text-base bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-sky-600"
                    />
                    {choiceReasonError && (
                      <p className="text-sm font-medium text-rose-700">{choiceReasonError}</p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setStep1Phase('pick');
                        setCurrentChoice(null);
                      }}
                      className="px-3 py-2 text-sm font-medium text-slate-600 hover:text-slate-900"
                    >
                      ← 다시 고르기
                    </button>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold bg-sky-600 text-white rounded-xl hover:bg-sky-700 transition-colors"
                    >
                      <span>결과 보기</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>
          </motion.div>
        )}

        {/* SCENE 2: Extended Branching Story Streaming Screen */}
        {step === 2 && currentChoice && (
          <motion.div
            key="scene-2"
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.26 }}
            className="space-y-4"
          >
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
              <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
                <div className="text-sm font-bold text-slate-900">내 선택 이후 이어진 이야기</div>
                {!outcomeFinished && (
                  <button
                    type="button"
                    onClick={() => setOutcomeVisibleCount(totalOutcomeCount)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-sky-700 bg-sky-50 border border-sky-200 rounded-md hover:bg-sky-100 transition-colors whitespace-nowrap"
                  >
                    <FastForward className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>바로 보기</span>
                  </button>
                )}
              </div>

              <div className="p-5 space-y-4 min-h-[300px]">
                {/* Student's own action bubble */}
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                  className="flex items-start justify-end gap-2.5"
                >
                  <div className="max-w-[82%] space-y-1 text-right">
                    <div className="text-xs font-semibold text-sky-700">
                      나의 선택
                    </div>
                    <div className="px-4 py-2.5 rounded-2xl text-base leading-relaxed bg-sky-600 text-white text-left">
                      {currentChoice.reaction.studentBubble}
                    </div>
                  </div>
                </motion.div>

                {/* Sequential extended outcome messages */}
                {visibleOutcomeMessages.map((outMsg) =>
                  outMsg.isSystem ? (
                    <motion.div
                      key={outMsg.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.28 }}
                      className="px-4 py-2.5 rounded-xl bg-slate-100 border border-slate-200 text-sm text-slate-700 text-center"
                    >
                      {outMsg.text}
                    </motion.div>
                  ) : (
                    <motion.div
                      key={outMsg.id}
                      initial={{ opacity: 0, y: 12, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                      className={`flex items-start gap-2.5 ${outMsg.isMe ? 'justify-end' : ''}`}
                    >
                      {!outMsg.isMe && (
                        <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 overflow-hidden">
                          {outMsg.avatarUrl ? (
                            <img
                              src={outMsg.avatarUrl}
                              alt={outMsg.sender}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            outMsg.sender.slice(0, 1)
                          )}
                        </div>
                      )}
                      <div className="max-w-[82%] space-y-1">
                        <div
                          className={`flex items-center gap-1.5 text-xs text-slate-500 ${
                            outMsg.isMe ? 'justify-end' : ''
                          }`}
                        >
                          <span className="font-semibold text-slate-700">{outMsg.sender}</span>
                          <span>{outMsg.timestamp}</span>
                        </div>
                        <div
                          className={`px-4 py-2.5 rounded-2xl text-base leading-relaxed border ${
                            outMsg.isMe
                              ? 'bg-sky-50 border-sky-200 text-slate-900'
                              : 'bg-slate-50 border-slate-200 text-slate-800'
                          }`}
                        >
                          {outMsg.text}
                        </div>
                      </div>
                    </motion.div>
                  )
                )}

                <AnimatePresence>
                  {!outcomeFinished && (
                    <TypingIndicator label="이야기가 이어지고 있어요" />
                  )}
                </AnimatePresence>
                <div ref={outcomeBottomRef} />
              </div>
            </div>

            <AnimatePresence>
              {outcomeFinished && (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                  className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm"
                >
                  <p className="text-base font-bold text-slate-900 leading-snug">
                    {currentChoice.reaction.outcomeSummary}
                  </p>
                  <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => {
                        setStep(3);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold bg-sky-600 text-white rounded-xl hover:bg-sky-700 transition-colors whitespace-nowrap"
                    >
                      <span>다음 질문</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}

        {/* SCENE 3: Question 1/4 — Post-Outcome Emotion + Emotion Change Reflection */}
        {step === 3 && currentChoice && (
          <motion.form
            key="scene-3"
            onSubmit={handleCompleteStep3}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.26 }}
            className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 space-y-5 shadow-sm"
          >
            <div className="space-y-1">
              <span className="text-xs font-bold text-sky-700">질문 1 / 4</span>
              <h2 className="text-xl font-bold text-slate-900">
                결과를 본 뒤, 지금 내 감정은 어떤가요?
              </h2>
            </div>

            <div className="px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
              <span className="font-semibold text-slate-800">처음 느낀 감정: </span>
              <span>{feltEmotions.join(', ')}</span>
            </div>

            <div className="flex flex-wrap gap-2">
              {AFTER_EMOTION_OPTIONS.map((emo) => {
                const active = afterEmotions.includes(emo);
                return (
                  <motion.button
                    key={emo}
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => toggleEmotionAfter(emo)}
                    className={`px-3.5 py-2 text-sm font-medium rounded-xl border transition-colors ${
                      active
                        ? 'bg-sky-50 border-sky-600 text-sky-800 font-semibold'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {emo}
                  </motion.button>
                );
              })}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="emotion-change-input"
                  className="text-base font-bold text-slate-900"
                >
                  내 감정이 왜 이렇게 변했나요?
                </label>
                <span
                  className={`text-xs font-semibold tabular-nums ${
                    emotionChangeReflection.trim().length >= MIN_REASON_LENGTH
                      ? 'text-emerald-700'
                      : 'text-slate-500'
                  }`}
                >
                  {emotionChangeReflection.trim().length} / {MIN_REASON_LENGTH}자 이상
                </span>
              </div>
              <textarea
                id="emotion-change-input"
                rows={3}
                value={emotionChangeReflection}
                onChange={(e) => {
                  setEmotionChangeReflection(e.target.value);
                  if (emotionAfterError) setEmotionAfterError('');
                }}
                placeholder="감정이 변한 이유를 20자 이상 적어 보세요."
                className="w-full p-3.5 text-base bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-sky-600"
              />
              {emotionAfterError && (
                <p className="text-sm font-medium text-rose-700">{emotionAfterError}</p>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-3 py-2 text-sm font-medium text-slate-600 hover:text-slate-900"
              >
                ← 결과 다시 보기
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold bg-sky-600 text-white rounded-xl hover:bg-sky-700 transition-colors"
              >
                <span>다음 질문</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </motion.form>
        )}

        {/* SCENE 4: Question 2/4 — Multi-Select Problematic Statements + 20-char Reason */}
        {step === 4 && currentChoice && (
          <motion.form
            key="scene-4"
            onSubmit={handleCompleteStep4}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.26 }}
            className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 space-y-5 shadow-sm"
          >
            <div className="space-y-1">
              <span className="text-xs font-bold text-sky-700">질문 2 / 4</span>
              <h2 className="text-xl font-bold text-slate-900">
                대화에서 문제가 된 말을 모두 골라 보세요
              </h2>
              <p className="text-xs text-slate-500">여러 개를 눌러 함께 고를 수 있어요.</p>
            </div>

            <div className="space-y-2.5">
              {scenario.initialMessages.map((msg) => {
                const selected = problemStatementIds.includes(msg.id);
                return (
                  <motion.button
                    key={msg.id}
                    type="button"
                    whileTap={{ scale: 0.99 }}
                    onClick={() => toggleProblemMessage(msg.id)}
                    className={`w-full text-left px-4 py-3.5 rounded-xl border transition-colors ${
                      selected
                        ? 'bg-sky-50 border-sky-600 ring-1 ring-sky-600/20'
                        : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs mb-1">
                      <span className="font-semibold text-slate-600">{msg.sender}</span>
                      <span
                        className={`inline-flex items-center gap-1 font-bold ${
                          selected ? 'text-sky-700' : 'text-slate-400'
                        }`}
                      >
                        {selected ? (
                          <>
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>선택됨</span>
                          </>
                        ) : (
                          <span>누르기</span>
                        )}
                      </span>
                    </div>
                    <p className="text-base font-medium text-slate-900">"{msg.text}"</p>
                  </motion.button>
                );
              })}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="problem-reason-input"
                  className="text-base font-bold text-slate-900"
                >
                  왜 그 말들이 문제라고 생각하나요?
                </label>
                <span
                  className={`text-xs font-semibold tabular-nums ${
                    problemReasonText.trim().length >= MIN_REASON_LENGTH
                      ? 'text-emerald-700'
                      : 'text-slate-500'
                  }`}
                >
                  {problemReasonText.trim().length} / {MIN_REASON_LENGTH}자 이상
                </span>
              </div>
              <textarea
                id="problem-reason-input"
                rows={3}
                value={problemReasonText}
                onChange={(e) => {
                  setProblemReasonText(e.target.value);
                  if (problemError) setProblemError('');
                }}
                placeholder="고른 말들이 상대방이나 대화에 어떤 상처를 주는지 20자 이상 적어 보세요."
                className="w-full p-3.5 text-base bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-sky-600"
              />
              {problemError && (
                <p className="text-sm font-medium text-rose-700">{problemError}</p>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="px-3 py-2 text-sm font-medium text-slate-600 hover:text-slate-900"
              >
                ← 이전 질문
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold bg-sky-600 text-white rounded-xl hover:bg-sky-700 transition-colors"
              >
                <span>다음 질문</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </motion.form>
        )}

        {/* SCENE 5: Question 3/4 — Post-Outcome Reflection + Value Tags + AI Helper */}
        {step === 5 && currentChoice && (
          <motion.form
            key="scene-5"
            onSubmit={handleCompleteStep5}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.26 }}
            className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 space-y-5 shadow-sm"
          >
            <div className="space-y-1">
              <span className="text-xs font-bold text-sky-700">질문 3 / 4</span>
              <h2 className="text-xl font-bold text-slate-900">
                결과에서 바꾸고 싶은 점과, 어떻게 했으면 좋았을지 적어 보아요
              </h2>
              <p className="text-xs text-slate-500">
                {currentChoice.reaction.postOutcomePrompt}
              </p>
            </div>

            <div className="px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-0.5">
              <div>
                <span className="font-semibold text-slate-800">내 선택: </span>
                <span>{currentChoice.label}</span>
              </div>
              <div>
                <span className="font-semibold text-slate-800">일어난 결과: </span>
                <span>{currentChoice.reaction.outcomeSummary}</span>
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-sm font-bold text-slate-800">
                이 상황에서 가장 중요하다고 생각한 가치
              </span>
              <div className="flex flex-wrap gap-2">
                {scenario.moralValues.map((val) => {
                  const active = selectedValues.includes(val);
                  return (
                    <motion.button
                      key={val}
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => toggleValue(val)}
                      className={`px-3.5 py-1.5 text-sm font-medium rounded-lg border transition-colors ${
                        active
                          ? 'bg-sky-50 border-sky-600 text-sky-800 font-semibold'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {val}
                    </motion.button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="reflection-input" className="text-base font-bold text-slate-900">
                  바꾸고 싶은 점 · 어떻게 했으면 좋았을지 성찰 적기
                </label>
                <div className="flex items-center gap-3">
                  <span
                    className={`text-xs font-semibold tabular-nums ${
                      reflectionText.trim().length >= MIN_REASON_LENGTH
                        ? 'text-emerald-700'
                        : 'text-slate-500'
                    }`}
                  >
                    {reflectionText.trim().length} / {MIN_REASON_LENGTH}자 이상
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      lastFetchedDraftRef.current = reflectionText.trim();
                      void requestScaffolding(reflectionText.trim(), undefined, 'post_outcome');
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:text-sky-800 whitespace-nowrap"
                  >
                    <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>도움 질문</span>
                  </button>
                </div>
              </div>
              <textarea
                id="reflection-input"
                rows={4}
                value={reflectionText}
                onChange={(e) => {
                  setReflectionText(e.target.value);
                  if (reflectionError) setReflectionError('');
                }}
                placeholder={scenario.reflectionPrompts.subHint}
                className="w-full p-3.5 text-base bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-sky-600"
              />
              {reflectionError && (
                <p className="text-sm font-medium text-rose-700">{reflectionError}</p>
              )}
            </div>

            {/* Dynamic AI Scaffolding Helper Dialog */}
            <AnimatePresence>
              {scaffoldingOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  role="dialog"
                  aria-label="도움 질문 대화창"
                  className="p-4 rounded-xl bg-sky-50/70 border border-sky-200 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-sm font-bold text-sky-900">
                      <Sparkles className="w-4 h-4 text-sky-600 shrink-0" aria-hidden="true" />
                      <span>도움 질문</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setScaffoldingOpen(false)}
                      aria-label="도움 질문 닫기"
                      className="p-1 text-slate-500 hover:text-slate-800 rounded-md"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  {scaffoldingMessages.length > 0 && (
                    <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                      {scaffoldingMessages.map((msg, idx) => (
                        <div
                          key={idx}
                          className={`flex ${
                            msg.role === 'student' ? 'justify-end' : 'justify-start'
                          }`}
                        >
                          <div
                            className={`max-w-[90%] px-3.5 py-2 rounded-xl text-sm leading-relaxed ${
                              msg.role === 'student'
                                ? 'bg-sky-600 text-white'
                                : 'bg-white border border-sky-100 text-slate-800'
                            }`}
                          >
                            {msg.text}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {scaffoldingLoading && (
                    <div className="flex items-center gap-2 text-xs text-sky-800 py-1">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      <span>질문을 만들고 있어요...</span>
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={helperReplyInput}
                      onChange={(e) => setHelperReplyInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleSendHelperReply();
                        }
                      }}
                      placeholder="짧게 답하면 내 글에 이어 붙어요"
                      className="flex-1 h-10 px-3 text-sm bg-white border border-sky-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-sky-600"
                    />
                    <button
                      type="button"
                      disabled={scaffoldingLoading || !helperReplyInput.trim()}
                      onClick={() => void handleSendHelperReply()}
                      className="px-3.5 h-10 text-sm font-semibold bg-sky-600 text-white rounded-lg hover:bg-sky-700 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
                    >
                      더하기
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => setStep(4)}
                className="px-3 py-2 text-sm font-medium text-slate-600 hover:text-slate-900"
              >
                ← 이전 질문
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold bg-sky-600 text-white rounded-xl hover:bg-sky-700 transition-colors"
              >
                <span>다음 질문</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </motion.form>
        )}

        {/* SCENE 6: Question 4/4 — Cyber-Ethics Action Plan & Final Submit */}
        {step === 6 && currentChoice && (
          <motion.form
            key="scene-6"
            onSubmit={handleSubmitAll}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.26 }}
            className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 space-y-5 shadow-sm"
          >
            <div className="space-y-1">
              <span className="text-xs font-bold text-sky-700">마지막 질문 4 / 4</span>
              <h2 className="text-xl font-bold text-slate-900">
                사이버 윤리를 지키기 위해 내가 실천할 내용을 적어 주세요
              </h2>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="action-plan-input" className="text-sm font-bold text-slate-800">
                  나의 실천 다짐
                </label>
                <span
                  className={`text-xs font-semibold tabular-nums ${
                    actionPlanText.trim().length >= MIN_REASON_LENGTH
                      ? 'text-emerald-700'
                      : 'text-slate-500'
                  }`}
                >
                  {actionPlanText.trim().length} / {MIN_REASON_LENGTH}자 이상
                </span>
              </div>
              <textarea
                id="action-plan-input"
                rows={4}
                value={actionPlanText}
                onChange={(e) => {
                  setActionPlanText(e.target.value);
                  if (submitError) setSubmitError('');
                }}
                placeholder="예: 단톡방에서 친구를 놀리는 말이 올라오면 따라 웃지 않고 그만하자고 말하겠습니다."
                className="w-full p-3.5 text-base bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-sky-600"
              />
            </div>

            {submitError && (
              <p className="text-sm font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3.5 py-2.5">
                {submitError}
              </p>
            )}

            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => setStep(5)}
                className="px-3 py-2 text-sm font-medium text-slate-600 hover:text-slate-900"
              >
                ← 이전 질문
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold bg-sky-600 text-white rounded-xl hover:bg-sky-700 disabled:opacity-50 transition-colors"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>{isSubmitting ? '저장 중...' : '기록 저장하기'}</span>
              </button>
            </div>
          </motion.form>
        )}

        {/* SCENE 7: Completion Screen */}
        {step === 7 && currentChoice && (
          <motion.div
            key="scene-7"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28 }}
            className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5 shadow-sm"
          >
            <div className="flex items-center gap-3">
              <motion.div
                initial={{ scale: 0.5, rotate: -15 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 320, damping: 20 }}
              >
                <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0" aria-hidden="true" />
              </motion.div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">기록을 잘 저장했어요!</h2>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-sky-50/70 border border-sky-200 space-y-2.5 text-sm">
              {actionPlanText.trim() && (
                <div className="space-y-1">
                  <span className="text-xs font-semibold text-sky-800">나의 실천 다짐</span>
                  <p className="text-base font-bold text-slate-900 leading-relaxed">
                    "{actionPlanText.trim()}"
                  </p>
                </div>
              )}
              <p className="text-sm font-medium text-sky-900 leading-relaxed">
                오늘 다짐한 내용을 실제 생활과 단톡방에서도 꼭 실천해 보아요! 작은 용기가 따뜻한 온라인 교실을 만듭니다.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {hasNextScenario && (
                <button
                  type="button"
                  onClick={onNextScenario}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold bg-sky-600 text-white rounded-xl hover:bg-sky-700 transition-colors"
                >
                  <span>다른 상황 해 보기</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onClearDraft(scenario.id);
                  setStep(1);
                  setStep1Phase('ask_emotion');
                  setInitialChoice(null);
                  setCurrentChoice(null);
                  setChoiceHistory([]);
                  setChoiceReasonInput('');
                  setChoiceReasonError('');
                  setFeltEmotions([]);
                  setEmotionBeforeError('');
                  setAfterEmotions([]);
                  setEmotionChangeReflection('');
                  setEmotionAfterError('');
                  setProblemStatementIds([]);
                  setProblemReasonText('');
                  setProblemError('');
                  setSelectedValues([]);
                  setReflectionText('');
                  setReflectionError('');
                  setActionPlanText('');
                  setScaffoldingOpen(false);
                  setScaffoldingMessages([]);
                  setHelperReplyInput('');
                  setVisibleMsgCount(0);
                  setOutcomeVisibleCount(0);
                  lastFetchedDraftRef.current = '';
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold border border-sky-200 bg-sky-50/70 text-sky-700 rounded-xl hover:bg-sky-100 transition-colors"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>다시 체험하기</span>
              </button>
              <button
                type="button"
                onClick={onBackToSelect}
                className="px-4 py-2.5 text-sm font-medium border border-slate-200 text-slate-700 rounded-xl hover:bg-slate-50 transition-colors"
              >
                상황 고르기로
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};
