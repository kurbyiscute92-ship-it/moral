import 'dotenv/config';
import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { RosterStudent, RubricScores, SubmissionRecord } from './src/types.ts';
import { SEED_ROSTER } from './src/data/seedRoster.ts';
import { SEED_SUBMISSIONS } from './src/data/seedSubmissions.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'submissions.json');
const ROSTER_FILE = path.join(DATA_DIR, 'roster.json');
const PORT = 3000;

const TEACHER_SESSION_SECRET =
  process.env.TEACHER_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TEACHER_TOKEN_TTL_MS = 8 * 60 * 60 * 1000;

// Salted scrypt digest for the default classroom teacher passcode (overridden when TEACHER_PASSCODE env var is set)
const DEFAULT_PASSCODE_SALT = '6fcc44bf982b676f2c0c599c9698f5b8';
const DEFAULT_PASSCODE_HASH =
  'b455ed220818bc74bf217d5aabd0675529d4872334b2fa7b69ccf242e315713b6a147f88b9f264cd08a8145a72b90ac4cb4391afdce3f436cd5f0b582778ad5';

const verifyRateLimit = new Map<string, { count: number; lockUntil: number }>();

function verifyTeacherPasscode(candidate: string): boolean {
  const configured = process.env.TEACHER_PASSCODE?.trim();
  if (configured) {
    const salt = 'mindon-env-passcode-salt';
    const expected = crypto.scryptSync(configured, salt, 64);
    const actual = crypto.scryptSync(candidate, salt, 64);
    return crypto.timingSafeEqual(expected, actual);
  }
  const expected = Buffer.from(DEFAULT_PASSCODE_HASH, 'hex');
  const actual = crypto.scryptSync(candidate, DEFAULT_PASSCODE_SALT, 64);
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

function issueTeacherToken(): string {
  const payload = Buffer.from(
    JSON.stringify({
      role: 'teacher',
      iat: Date.now(),
      exp: Date.now() + TEACHER_TOKEN_TTL_MS,
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', TEACHER_SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function isValidTeacherToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;

  const expectedSig = crypto
    .createHmac('sha256', TEACHER_SESSION_SECRET)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return false;
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    return decoded.role === 'teacher' && typeof decoded.exp === 'number' && Date.now() < decoded.exp;
  } catch {
    return false;
  }
}

function requireTeacherAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim();
  if (!token || !isValidTeacherToken(token)) {
    res.status(401).json({ error: '교사 인증이 필요합니다. 교사용 코드를 입력해 주세요.' });
    return;
  }
  next();
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function ensureStore(): SubmissionRecord[] {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(SEED_SUBMISSIONS, null, 2), 'utf-8');
    return [...SEED_SUBMISSIONS];
  }
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed;
    }
  } catch {
    // Fallback to seed data if file is corrupted
  }
  fs.writeFileSync(DATA_FILE, JSON.stringify(SEED_SUBMISSIONS, null, 2), 'utf-8');
  return [...SEED_SUBMISSIONS];
}

function writeStore(records: SubmissionRecord[]): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DATA_FILE, JSON.stringify(records, null, 2), 'utf-8');
}

function ensureRosterStore(): RosterStudent[] {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(ROSTER_FILE)) {
    fs.writeFileSync(ROSTER_FILE, JSON.stringify(SEED_ROSTER, null, 2), 'utf-8');
    return [...SEED_ROSTER];
  }
  try {
    const raw = fs.readFileSync(ROSTER_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed;
    }
  } catch {
    // Fallback to seed roster
  }
  fs.writeFileSync(ROSTER_FILE, JSON.stringify(SEED_ROSTER, null, 2), 'utf-8');
  return [...SEED_ROSTER];
}

function writeRosterStore(records: RosterStudent[]): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(ROSTER_FILE, JSON.stringify(records, null, 2), 'utf-8');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/teacher/verify', (req, res) => {
    const clientIp = req.ip || 'unknown';
    const now = Date.now();
    const record = verifyRateLimit.get(clientIp);
    if (record && record.lockUntil > now) {
      res.status(429).json({
        error: '시도 횟수가 많아 잠시 후 다시 입력해 주세요.',
      });
      return;
    }

    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    if (!code || code.length > 64) {
      res.status(400).json({ error: '교사용 코드를 입력해 주세요.' });
      return;
    }

    if (!verifyTeacherPasscode(code)) {
      const nextCount = (record && record.lockUntil <= now ? 0 : record?.count ?? 0) + 1;
      verifyRateLimit.set(clientIp, {
        count: nextCount,
        lockUntil: nextCount >= 8 ? now + 60 * 1000 : 0,
      });
      res.status(401).json({ error: '교사용 코드가 올바르지 않습니다. 다시 확인해 주세요.' });
      return;
    }

    verifyRateLimit.delete(clientIp);
    const token = issueTeacherToken();
    res.json({ token });
  });

  app.get('/api/submissions', (_req, res) => {
    const records = ensureStore();
    const sorted = [...records].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    res.json(sorted);
  });

  app.post('/api/submissions', (req, res) => {
    const body = req.body as Partial<SubmissionRecord>;
    const hasStudentIdentity = Boolean(
      body?.student?.name?.trim() ||
        (body?.student?.classRoom?.trim() && body?.student?.studentNumber?.trim())
    );
    if (!body || !hasStudentIdentity || !body.scenarioId || !body.reflectionText) {
      res.status(400).json({ error: '필수 학습 기록 항목이 누락되었습니다.' });
      return;
    }

    const grade = (body.student?.grade || '5').trim() || '5';
    const classRoom = (body.student?.classRoom || '1').trim() || '1';
    const studentNumber = (body.student?.studentNumber || '1').trim() || '1';
    const fallbackName = `${classRoom}반 ${studentNumber}번`;

    const records = ensureStore();
    const newRecord: SubmissionRecord = {
      id: body.id || `sub-${Date.now()}`,
      student: {
        grade,
        classRoom,
        studentNumber,
        name: body.student?.name?.trim() || fallbackName,
      },
      scenarioId: body.scenarioId,
      scenarioTitle: body.scenarioTitle || '',
      situationType: body.situationType,
      role: body.role || 'bystander',
      roleLabel: body.roleLabel || '내가 피해자가 아닌 상황',
      initialChoiceId: body.initialChoiceId || '',
      initialChoiceLabel: body.initialChoiceLabel || '',
      initialChoiceCategory: body.initialChoiceCategory || 'bystander',
      finalChoiceId: body.finalChoiceId || '',
      finalChoiceLabel: body.finalChoiceLabel || '',
      finalChoiceCategory: body.finalChoiceCategory || 'bystander',
      choiceHistory: Array.isArray(body.choiceHistory) ? body.choiceHistory : [],
      feltEmotions: Array.isArray(body.feltEmotions) ? body.feltEmotions : [],
      afterEmotions: Array.isArray(body.afterEmotions) ? body.afterEmotions : undefined,
      emotionChangeReflection: body.emotionChangeReflection,
      originalHurtfulText: body.originalHurtfulText || body.problemStatementText || '',
      rewrittenKindText: body.rewrittenKindText || body.problemReasonText || '',
      problemStatementId: body.problemStatementId,
      problemStatementIds: Array.isArray(body.problemStatementIds) ? body.problemStatementIds : undefined,
      problemStatementText: body.problemStatementText,
      problemStatementTexts: Array.isArray(body.problemStatementTexts) ? body.problemStatementTexts : undefined,
      problemReasonText: body.problemReasonText,
      messageScore: typeof body.messageScore === 'number' ? body.messageScore : 75,
      selectedValues: Array.isArray(body.selectedValues) ? body.selectedValues : [],
      reflectionText: body.reflectionText.trim(),
      actionPlanText: body.actionPlanText,
      heartTempBefore: typeof body.heartTempBefore === 'number' ? body.heartTempBefore : 24,
      heartTempAfter: typeof body.heartTempAfter === 'number' ? body.heartTempAfter : 24,
      moralReasoning: body.moralReasoning,
      autoRubric: body.autoRubric || {
        empathyRewrite: '중',
        moralAction: '중',
        reflectionDepth: '중',
      },
      evaluatedByTeacher: false,
      createdAt: body.createdAt || new Date().toISOString(),
    };

    const updated = [newRecord, ...records];
    writeStore(updated);
    res.status(201).json(newRecord);
  });

  app.patch('/api/submissions/:id/evaluate', requireTeacherAuth, (req, res) => {
    const { id } = req.params;
    const { teacherRubric, teacherFeedback } = req.body as {
      teacherRubric?: RubricScores;
      teacherFeedback?: string;
    };

    const records = ensureStore();
    const idx = records.findIndex((r) => r.id === id);
    if (idx === -1) {
      res.status(404).json({ error: '해당 학생 기록을 찾을 수 없습니다.' });
      return;
    }

    const updatedRecord: SubmissionRecord = {
      ...records[idx],
      teacherRubric: teacherRubric ?? records[idx].teacherRubric ?? records[idx].autoRubric,
      teacherFeedback: typeof teacherFeedback === 'string' ? teacherFeedback.trim() : records[idx].teacherFeedback,
      evaluatedByTeacher: true,
    };

    records[idx] = updatedRecord;
    writeStore(records);
    res.json(updatedRecord);
  });

  app.post('/api/submissions/reset', requireTeacherAuth, (_req, res) => {
    const seedIds = new Set(SEED_SUBMISSIONS.map((s) => s.id));
    const current = ensureStore();
    const existingSeedMap = new Map(
      current.filter((s) => seedIds.has(s.id)).map((s) => [s.id, s])
    );
    const preserved = SEED_SUBMISSIONS.map((seed) => existingSeedMap.get(seed.id) ?? seed);
    writeStore(preserved);
    res.json({ ok: true, submissions: preserved });
  });

  app.get('/api/roster', requireTeacherAuth, (_req, res) => {
    const list = ensureRosterStore();
    res.json(list);
  });

  app.post('/api/roster', requireTeacherAuth, (req, res) => {
    const body = req.body as Partial<RosterStudent>;
    if (
      !body ||
      !body.grade?.trim() ||
      !body.classRoom?.trim() ||
      !body.studentNumber?.trim() ||
      !body.name?.trim()
    ) {
      res.status(400).json({ error: '학년, 반, 번호, 이름을 모두 입력해 주세요.' });
      return;
    }

    const list = ensureRosterStore();
    const newStudent: RosterStudent = {
      id: body.id || `roster-${Date.now()}`,
      grade: body.grade.trim().slice(0, 10),
      classRoom: body.classRoom.trim().slice(0, 10),
      studentNumber: body.studentNumber.trim().slice(0, 10),
      name: body.name.trim().slice(0, 30),
      createdAt: body.createdAt || new Date().toISOString(),
    };
    const updated = [...list, newStudent];
    writeRosterStore(updated);
    res.status(201).json(newStudent);
  });

  app.patch('/api/roster/:id', requireTeacherAuth, (req, res) => {
    const { id } = req.params;
    const body = req.body as Partial<RosterStudent>;
    const list = ensureRosterStore();
    const idx = list.findIndex((item) => item.id === id);
    if (idx === -1) {
      res.status(404).json({ error: '학생 명단 항목을 찾을 수 없습니다.' });
      return;
    }

    const updatedItem: RosterStudent = {
      ...list[idx],
      grade: body.grade?.trim().slice(0, 10) || list[idx].grade,
      classRoom: body.classRoom?.trim().slice(0, 10) || list[idx].classRoom,
      studentNumber: body.studentNumber?.trim().slice(0, 10) || list[idx].studentNumber,
      name: body.name?.trim().slice(0, 30) || list[idx].name,
    };
    list[idx] = updatedItem;
    writeRosterStore(list);
    res.json(updatedItem);
  });

  app.delete('/api/roster/:id', requireTeacherAuth, (req, res) => {
    const { id } = req.params;
    const list = ensureRosterStore();
    const updated = list.filter((item) => item.id !== id);
    writeRosterStore(updated);
    res.json({ ok: true });
  });

  app.post('/api/roster/reset', requireTeacherAuth, (_req, res) => {
    const seedIds = new Set(SEED_ROSTER.map((r) => r.id));
    const current = ensureRosterStore();
    const existingSeedMap = new Map(
      current.filter((r) => seedIds.has(r.id)).map((r) => [r.id, r])
    );
    const preserved = SEED_ROSTER.map((seed) => existingSeedMap.get(seed.id) ?? seed);
    writeRosterStore(preserved);
    res.json({ ok: true, roster: preserved });
  });

  app.post('/api/reflection-scaffolding', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'AI 도움 질문 기능을 사용하려면 Settings > Secrets에 GEMINI_API_KEY가 필요합니다.',
      });
      return;
    }

    const {
      scenarioTitle,
      roleLabel,
      scenarioSummary,
      chosenActionLabel,
      outcomeSummary,
      problemStatementText,
      problemReasonText,
      selectedValues,
      reflectionDraft,
      followUpReply,
      phase,
    } = req.body as {
      scenarioTitle?: string;
      roleLabel?: string;
      scenarioSummary?: string;
      chosenActionLabel?: string;
      outcomeSummary?: string;
      problemStatementText?: string;
      problemReasonText?: string;
      selectedValues?: string[];
      reflectionDraft?: string;
      followUpReply?: string;
      phase?: 'choice_reason' | 'post_outcome';
    };

    try {
      const prompt = [
        `상황 제목: ${scenarioTitle || ''}`,
        `상황 관점: ${roleLabel || ''}`,
        `상황 요약: ${scenarioSummary || ''}`,
        `학생이 고른 행동: ${chosenActionLabel || ''}`,
        outcomeSummary ? `선택 후 일어난 결과: ${outcomeSummary}` : '',
        problemStatementText ? `학생이 지목한 문제 발언: "${problemStatementText}"` : '',
        problemReasonText ? `문제라고 생각한 이유: "${problemReasonText}"` : '',
        `학생이 고른 가치: ${(selectedValues || []).join(', ') || '아직 선택 안 함'}`,
        `학생이 지금까지 적은 이유/성찰: "${reflectionDraft || ''}"`,
        followUpReply ? `도움 질문에 대한 학생의 추가 답: "${followUpReply}"` : '',
        `현재 작성 단계: ${phase === 'choice_reason' ? '행동 선택 이유' : '결과 확인 후 성찰'}`,
      ]
        .filter(Boolean)
        .join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction: [
            '당신은 초등학교 4~6학년 도덕 수업을 돕는 생각 도우미입니다.',
            '학생이 이유나 성찰을 짧게 적었을 때, 어떤 행동이 정답인지 알려 주거나 모범답안을 대신 써 주지 마세요.',
            '도덕성 발달 단계나 학술 이론 이름(예: 콜버그 등)은 절대 언급하지 마세요.',
            '학생의 선택을 옳고 그름으로 평가하지 말고, 학생이 결과에서 바꾸고 싶은 점, 그때 어떻게 했으면 좋았을지, 내 마음과 상대 친구의 기분 또는 함께 지켜야 할 기준을 한 걸음 더 깊이 떠올려 말로 풀 수 있도록',
            '쉬운 초등학생 말투(해요체)로 열린 "도움 질문" 1개(1~2문장)만 건네세요.',
            'hintChoices는 반드시 빈 배열([])로 반환하세요.',
          ].join(' '),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              guidingQuestion: {
                type: Type.STRING,
                description: '정답을 제시하지 않고 학생 스스로 생각하게 하는 초등학생 눈높이의 열린 질문 1개',
              },
              hintChoices: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '빈 배열 반환',
              },
            },
            required: ['guidingQuestion', 'hintChoices'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        guidingQuestion?: string;
        hintChoices?: string[];
      };

      res.json({
        guidingQuestion:
          parsed.guidingQuestion ||
          '그 행동을 했을 때 친구와 내 마음은 어땠을 것 같나요? 그렇게 생각한 이유를 한 문장 더 적어 볼까요?',
        hintChoices: [],
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : '도움 질문을 불러오는 중 오류가 발생했습니다.';
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MindOn server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
