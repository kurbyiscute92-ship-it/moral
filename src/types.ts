export type RolePerspective = 'bystander' | 'mediator' | 'victim';

export type SituationType = 'non_victim' | 'victim';

export type ChoiceCategory = 'conform' | 'bystander' | 'support' | 'upstander';

export type MoralStageCode = 'S1' | 'S2' | 'S3' | 'S4' | 'S5' | 'S6';

export type RubricLevel = '상' | '중' | '노력 요함';

export interface StudentProfile {
  grade: string;
  classRoom: string;
  studentNumber: string;
  name: string;
}

export interface RosterStudent {
  id: string;
  grade: string;
  classRoom: string;
  studentNumber: string;
  name: string;
  createdAt: string;
}

export interface StudentPresence {
  id: string;
  grade: string;
  classRoom: string;
  studentNumber: string;
  name: string;
  isOnline: boolean;
  activityLabel: string;
  lastSeenAt: string;
}

export interface ChatMessage {
  id: string;
  sender: string;
  avatarUrl?: string;
  isMe?: boolean;
  isSystem?: boolean;
  isHurtfulTarget?: boolean;
  timestamp: string;
  text: string;
}

export interface MoralChoice {
  id: string;
  label: string;
  category: ChoiceCategory;
  categoryLabel: string;
  reaction: {
    studentBubble: string;
    outcomeMessages: ChatMessage[];
    outcomeSummary: string;
    postOutcomePrompt: string;
  };
}

export interface Scenario {
  id: string;
  episodeNumber: number;
  situationType: SituationType;
  perspectiveLabel: string;
  title: string;
  subtitle: string;
  role: RolePerspective;
  roleLabel: string;
  roleFocus: string;
  platform: string;
  gradeTarget: string;
  summary: string;
  character: {
    name: string;
    avatarUrl: string;
  };
  initialMessages: ChatMessage[];
  recommendedProblemMessageId: string;
  recommendedProblemMessageIds?: string[];
  choices: MoralChoice[];
  reflectionPrompts: {
    mainQuestion: string;
    subHint: string;
  };
  moralValues: string[];
}

export interface MoralReasoningInference {
  stageCode: MoralStageCode;
  stageLabel: string;
  levelLabel: string;
  initialStageCode?: MoralStageCode;
  initialStageLabel?: string;
  evidenceSummary: string;
  teacherGuidance: string;
  source: 'ai' | 'rule';
}

export interface RubricScores {
  empathyRewrite: RubricLevel;
  moralAction: RubricLevel;
  reflectionDepth: RubricLevel;
}

export interface ChoiceAttempt {
  choiceId: string;
  choiceLabel: string;
  choiceCategory: ChoiceCategory;
  reason: string;
  timestamp: string;
}

export interface SubmissionRecord {
  id: string;
  student: StudentProfile;
  scenarioId: string;
  scenarioTitle: string;
  situationType?: SituationType;
  role: RolePerspective;
  roleLabel: string;
  initialChoiceId: string;
  initialChoiceLabel: string;
  initialChoiceCategory: ChoiceCategory;
  finalChoiceId: string;
  finalChoiceLabel: string;
  finalChoiceCategory: ChoiceCategory;
  choiceHistory?: ChoiceAttempt[];
  feltEmotions: string[];
  afterEmotions?: string[];
  emotionChangeReflection?: string;
  originalHurtfulText: string;
  rewrittenKindText: string;
  problemStatementId?: string;
  problemStatementIds?: string[];
  problemStatementText?: string;
  problemStatementTexts?: string[];
  problemReasonText?: string;
  messageScore: number;
  selectedValues: string[];
  reflectionText: string;
  actionPlanText?: string;
  heartTempBefore: number;
  heartTempAfter: number;
  moralReasoning?: MoralReasoningInference;
  autoRubric: RubricScores;
  teacherRubric?: RubricScores;
  teacherFeedback?: string;
  evaluatedByTeacher: boolean;
  createdAt: string;
}

export interface ScenarioDraft {
  step: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  step1Phase: 'ask_emotion' | 'pick' | 'ask_reason';
  initialChoiceId: string | null;
  currentChoiceId: string | null;
  choiceHistory: ChoiceAttempt[];
  choiceReasonInput: string;
  feltEmotions: string[];
  afterEmotions: string[];
  emotionChangeReflection: string;
  problemStatementId?: string;
  problemStatementIds: string[];
  problemReasonText: string;
  selectedValues: string[];
  reflectionText: string;
  actionPlanText: string;
  scaffoldingMessages: { role: 'ai' | 'student'; text: string }[];
  helperReplyInput: string;
}

export interface TeacherDraft {
  rubric: RubricScores;
  feedback: string;
}
