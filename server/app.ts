import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import express from 'express';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import {
  BIBLE_VERSIONS,
  getBibleBundleForVersion,
  type BibleVersionId,
} from '../src/shared/bibleVersions.ts';
import { getBibleBookById } from '../src/shared/bibleCanon.ts';
import {
  getBibleChapterPayload,
  getFullBibleBundlePayload,
} from './bibleReaderService.ts';
import {
  WEEKLY_CHALLENGES,
  getDailyScriptureForDate,
  getLessonById,
  type LessonStep,
} from '../src/shared/curriculum.ts';

dotenv.config();

const GEMINI_API_KEY = process.env.GEMINI_API_KEY?.trim();
// speechMetadata and speechConfig require v1beta
const ttsAi = GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const companionAi = GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: GEMINI_API_KEY,
    })
  : null;

const ALLOWED_COMPANION_MODES = new Set(['explain', 'languages', 'cross_ref', 'deepen']);
const companionCache = new Map<string, { answer: string; mode: string; reference: string }>();

const ALLOWED_TTS_VOICES = new Set(['Kore', 'Zephyr', 'Charon', 'Puck', 'Fenrir']);
const ttsAudioCache = new Map<string, { audioBase64: string; mimeType: string }>();

const RECEIPT_SECRET = process.env.REWARD_RECEIPT_SECRET || crypto.randomBytes(32).toString('hex');

// Initialize Firebase Admin solely for stateless verifyIdToken() (requires no IAM).
function loadFirebaseProjectId(): string | null {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const raw = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as { projectId?: string };
    if (!raw.projectId || raw.projectId === 'remixed-project-id') return null;
    return raw.projectId;
  } catch {
    return null;
  }
}

const firebaseProjectId = loadFirebaseProjectId();

// Firebase ID tokens are RS256 JWTs signed with Google's rotating public keys.
// Verifying them with jose avoids firebase-admin, which cannot load on Vercel's runtime.
const firebaseJwks = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'),
);

// In-memory claim cache to reinforce anti-duplicate protection within server lifecycle
const sessionClaims = new Set<string>();

function signReceipt(payload: Record<string, unknown>): string {
  return crypto
    .createHmac('sha256', RECEIPT_SECRET)
    .update(JSON.stringify(payload))
    .digest('hex');
}

async function verifyOptionalBearer(req: express.Request): Promise<{ uid: string; email?: string } | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token || !firebaseProjectId) return null;
  try {
    const { payload } = await jwtVerify(token, firebaseJwks, {
      issuer: `https://securetoken.google.com/${firebaseProjectId}`,
      audience: firebaseProjectId,
      algorithms: ['RS256'],
    });
    if (!payload.sub) return null;
    return {
      uid: payload.sub,
      email: typeof payload.email === 'string' ? payload.email : undefined,
    };
  } catch {
    return null;
  }
}

type SubmittedAnswer =
  | { type: 'multiple_choice'; selectedIndex: number }
  | { type: 'true_false'; answer: boolean }
  | { type: 'fill_blank'; word: string }
  | { type: 'matching'; pairs: Record<string, string> }
  | { type: 'ordering'; order: string[] };

function gradeStep(step: LessonStep, answer: SubmittedAnswer | undefined): boolean {
  if (step.type === 'scripture') return true;
  if (!answer) return false;

  switch (step.type) {
    case 'multiple_choice':
      return answer.type === 'multiple_choice' && answer.selectedIndex === step.correctIndex;
    case 'true_false':
      return answer.type === 'true_false' && answer.answer === step.correctAnswer;
    case 'fill_blank':
      return (
        answer.type === 'fill_blank' &&
        answer.word.trim().toLowerCase() === step.correctWord.trim().toLowerCase()
      );
    case 'matching':
      return (
        answer.type === 'matching' &&
        step.pairs.every((pair) => answer.pairs[pair.left] === pair.right)
      );
    case 'ordering':
      return (
        answer.type === 'ordering' &&
        answer.order.length === step.itemsInCorrectOrder.length &&
        step.itemsInCorrectOrder.every((item, idx) => answer.order[idx] === item)
      );
  }
}

export function createApp() {
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'graphe-reward-validator' });
  });

  app.post('/api/rewards/grade-lesson', async (req, res) => {
    try {
      const authHeaderPresent = Boolean(req.headers.authorization);
      const verifiedUser = await verifyOptionalBearer(req);
      if (authHeaderPresent && !verifiedUser) {
        return res.status(401).json({ error: 'Invalid or expired authentication token.' });
      }

      const body = req.body as {
        lessonId?: unknown;
        answers?: Record<string, SubmittedAnswer>;
        completedLessonIds?: unknown;
      };

      if (typeof body.lessonId !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(body.lessonId)) {
        return res.status(400).json({ error: 'Invalid lessonId.' });
      }

      const lesson = getLessonById(body.lessonId);
      if (!lesson) {
        return res.status(404).json({ error: 'Lesson not found.' });
      }

      const answersMap = body.answers && typeof body.answers === 'object' ? body.answers : {};
      const interactiveSteps = lesson.steps.filter((s) => s.type !== 'scripture');

      let correctCount = 0;
      const stepResults: Record<string, boolean> = {};
      for (const step of interactiveSteps) {
        const isCorrect = gradeStep(step, answersMap[step.id]);
        stepResults[step.id] = isCorrect;
        if (isCorrect) correctCount++;
      }

      const totalInteractive = Math.max(1, interactiveSteps.length);
      const accuracy = Math.round((correctCount / totalInteractive) * 100);
      const passed = accuracy >= 50;

      const completedList = Array.isArray(body.completedLessonIds)
        ? body.completedLessonIds.filter((id): id is string => typeof id === 'string')
        : [];
      const claimId = `lesson__${lesson.id}`;
      const sessionKey = verifiedUser ? `${verifiedUser.uid}:${claimId}` : null;
      const alreadyCompleted =
        completedList.includes(lesson.id) || (sessionKey ? sessionClaims.has(sessionKey) : false);

      let xpAwarded = 0;
      let perfectBonus = 0;

      if (passed && !alreadyCompleted) {
        xpAwarded = lesson.xpReward;
        if (accuracy === 100) {
          perfectBonus = 10;
          xpAwarded += perfectBonus;
        }
        if (sessionKey) {
          sessionClaims.add(sessionKey);
        }
      }

      const issuedAt = new Date().toISOString();
      const receiptPayload = {
        claimId,
        uid: verifiedUser?.uid ?? 'guest',
        lessonId: lesson.id,
        xpAwarded,
        accuracy,
        issuedAt,
      };

      return res.json({
        lessonId: lesson.id,
        claimId,
        accuracy,
        correctCount,
        totalInteractive,
        passed,
        alreadyCompleted,
        xpAwarded,
        perfectBonus,
        stepResults,
        receiptSignature: signReceipt(receiptPayload),
        serverValidated: true,
      });
    } catch (err) {
      console.error('Error grading lesson:', err);
      return res.status(500).json({ error: 'Failed to validate lesson.' });
    }
  });

  app.post('/api/rewards/claim-daily-scripture', async (req, res) => {
    try {
      const authHeaderPresent = Boolean(req.headers.authorization);
      const verifiedUser = await verifyOptionalBearer(req);
      if (authHeaderPresent && !verifiedUser) {
        return res.status(401).json({ error: 'Invalid or expired authentication token.' });
      }

      const body = req.body as {
        dateKey?: unknown;
        selectedIndex?: unknown;
        claimedDates?: unknown;
      };

      if (typeof body.dateKey !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(body.dateKey)) {
        return res.status(400).json({ error: 'Invalid dateKey.' });
      }

      const scripture = getDailyScriptureForDate(body.dateKey);
      const isCorrect =
        typeof body.selectedIndex === 'number' &&
        body.selectedIndex === scripture.quickQuestion.correctIndex;

      if (!isCorrect) {
        return res.json({
          correct: false,
          xpAwarded: 0,
          alreadyClaimed: false,
          explanation: scripture.quickQuestion.explanation,
        });
      }

      const claimedList = Array.isArray(body.claimedDates)
        ? body.claimedDates.filter((d): d is string => typeof d === 'string')
        : [];
      const claimId = `daily__${body.dateKey}`;
      const sessionKey = verifiedUser ? `${verifiedUser.uid}:${claimId}` : null;
      const alreadyClaimed =
        claimedList.includes(body.dateKey) || (sessionKey ? sessionClaims.has(sessionKey) : false);

      const xpAwarded = alreadyClaimed ? 0 : 15;
      if (!alreadyClaimed && sessionKey) {
        sessionClaims.add(sessionKey);
      }

      const receiptSignature = signReceipt({
        claimId,
        uid: verifiedUser?.uid ?? 'guest',
        xpAwarded,
        dateKey: body.dateKey,
      });

      return res.json({
        correct: true,
        claimId,
        xpAwarded,
        alreadyClaimed,
        explanation: scripture.quickQuestion.explanation,
        receiptSignature,
        serverValidated: true,
      });
    } catch (err) {
      console.error('Error claiming daily scripture:', err);
      return res.status(500).json({ error: 'Failed to validate daily reading.' });
    }
  });

  app.post('/api/rewards/claim-challenge', async (req, res) => {
    try {
      const authHeaderPresent = Boolean(req.headers.authorization);
      const verifiedUser = await verifyOptionalBearer(req);
      if (authHeaderPresent && !verifiedUser) {
        return res.status(401).json({ error: 'Invalid or expired authentication token.' });
      }

      const body = req.body as {
        challengeId?: unknown;
        weekKey?: unknown;
        currentMetricValue?: unknown;
        claimedChallengeIds?: unknown;
      };

      if (
        typeof body.challengeId !== 'string' ||
        typeof body.weekKey !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(body.weekKey)
      ) {
        return res.status(400).json({ error: 'Invalid challenge parameters.' });
      }

      const challenge = WEEKLY_CHALLENGES.find((c) => c.id === body.challengeId);
      if (!challenge) {
        return res.status(404).json({ error: 'Challenge not found.' });
      }

      const value = typeof body.currentMetricValue === 'number' ? body.currentMetricValue : 0;
      if (value < challenge.target) {
        return res.status(400).json({ error: 'Challenge goal not yet reached.' });
      }

      const scopedId = `${challenge.id}__${body.weekKey}`;
      const claimedList = Array.isArray(body.claimedChallengeIds)
        ? body.claimedChallengeIds.filter((id): id is string => typeof id === 'string')
        : [];
      const claimId = `challenge__${scopedId}`;
      const sessionKey = verifiedUser ? `${verifiedUser.uid}:${claimId}` : null;
      const alreadyClaimed =
        claimedList.includes(scopedId) || (sessionKey ? sessionClaims.has(sessionKey) : false);

      const xpAwarded = alreadyClaimed ? 0 : challenge.xpReward;
      if (!alreadyClaimed && sessionKey) {
        sessionClaims.add(sessionKey);
      }

      return res.json({
        claimId,
        scopedChallengeId: scopedId,
        xpAwarded,
        alreadyClaimed,
        receiptSignature: signReceipt({
          claimId,
          uid: verifiedUser?.uid ?? 'guest',
          xpAwarded,
        }),
        serverValidated: true,
      });
    } catch (err) {
      console.error('Error claiming challenge:', err);
      return res.status(500).json({ error: 'Failed to validate challenge claim.' });
    }
  });

  app.post('/api/rewards/complete-chapter', async (req, res) => {
    try {
      const authHeaderPresent = Boolean(req.headers.authorization);
      const verifiedUser = await verifyOptionalBearer(req);
      if (authHeaderPresent && !verifiedUser) {
        return res.status(401).json({ error: 'Invalid or expired authentication token.' });
      }

      const body = req.body as {
        bookId?: unknown;
        chapter?: unknown;
        chaptersRead?: unknown;
      };

      if (typeof body.bookId !== 'string' || typeof body.chapter !== 'number') {
        return res.status(400).json({ error: 'Invalid bookId or chapter.' });
      }

      const book = getBibleBookById(body.bookId);
      if (!book || !Number.isInteger(body.chapter) || body.chapter < 1 || body.chapter > book.chapters) {
        return res.status(400).json({ error: 'Chapter out of canonical range.' });
      }

      const chapterKey = `${book.id}-${body.chapter}`;
      const claimId = `chapter__${book.id}_${body.chapter}`;
      const existingList = Array.isArray(body.chaptersRead)
        ? body.chaptersRead.filter((id): id is string => typeof id === 'string')
        : [];
      const sessionKey = verifiedUser ? `${verifiedUser.uid}:${claimId}` : null;
      const alreadyCompleted =
        existingList.includes(chapterKey) || (sessionKey ? sessionClaims.has(sessionKey) : false);

      const xpAwarded = alreadyCompleted ? 0 : 20;
      if (!alreadyCompleted && sessionKey) {
        sessionClaims.add(sessionKey);
      }

      const receiptSignature = signReceipt({
        claimId,
        uid: verifiedUser?.uid ?? 'guest',
        chapterKey,
        xpAwarded,
      });

      return res.json({
        claimId,
        chapterKey,
        bookId: book.id,
        bookName: book.name,
        chapter: body.chapter,
        xpAwarded,
        alreadyCompleted,
        receiptSignature,
        serverValidated: true,
      });
    } catch (err) {
      console.error('Error completing Bible chapter:', err);
      return res.status(500).json({ error: 'Failed to record chapter reading.' });
    }
  });

  app.post('/api/rewards/memory-review', async (req, res) => {
    try {
      const authHeaderPresent = Boolean(req.headers.authorization);
      const verifiedUser = await verifyOptionalBearer(req);
      if (authHeaderPresent && !verifiedUser) {
        return res.status(401).json({ error: 'Invalid or expired authentication token.' });
      }

      const body = req.body as {
        dateKey?: unknown;
        reviewedCount?: unknown;
        recalledCount?: unknown;
      };

      if (typeof body.dateKey !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(body.dateKey)) {
        return res.status(400).json({ error: 'Invalid dateKey.' });
      }

      const reviewedCount =
        typeof body.reviewedCount === 'number' ? Math.max(1, Math.min(50, Math.round(body.reviewedCount))) : 1;
      const recalledCount =
        typeof body.recalledCount === 'number' ? Math.max(0, Math.min(reviewedCount, Math.round(body.recalledCount))) : 0;

      const claimId = `memory__${body.dateKey}`;
      const sessionKey = verifiedUser ? `${verifiedUser.uid}:${claimId}` : null;
      const alreadyClaimed = sessionKey ? sessionClaims.has(sessionKey) : false;

      const xpAwarded = alreadyClaimed ? 0 : Math.min(25, 10 + recalledCount * 5);
      if (!alreadyClaimed && sessionKey) {
        sessionClaims.add(sessionKey);
      }

      return res.json({
        claimId,
        dateKey: body.dateKey,
        reviewedCount,
        recalledCount,
        xpAwarded,
        alreadyClaimed,
        receiptSignature: signReceipt({
          claimId,
          uid: verifiedUser?.uid ?? 'guest',
          xpAwarded,
          dateKey: body.dateKey,
        }),
        serverValidated: true,
      });
    } catch (err) {
      console.error('Error recording memory review:', err);
      return res.status(500).json({ error: 'Failed to record memory practice.' });
    }
  });

  app.post('/api/companion/ask', async (req, res) => {
    try {
      const body = req.body as {
        reference?: unknown;
        verseText?: unknown;
        versionCode?: unknown;
        mode?: unknown;
        question?: unknown;
      };

      const reference = typeof body.reference === 'string' ? body.reference.trim().slice(0, 80) : '';
      const verseText = typeof body.verseText === 'string' ? body.verseText.trim().slice(0, 1000) : '';
      const versionCode =
        typeof body.versionCode === 'string' ? body.versionCode.trim().toUpperCase().slice(0, 12) : 'WEB';
      const mode =
        typeof body.mode === 'string' && ALLOWED_COMPANION_MODES.has(body.mode)
          ? body.mode
          : 'explain';
      const customQuestion =
        typeof body.question === 'string' ? body.question.trim().slice(0, 300) : '';

      if (!reference || !verseText) {
        return res.status(400).json({ error: 'A Scripture reference and verse text are required.' });
      }

      if (!companionAi) {
        return res.status(503).json({
          error:
            'Ask GRAPHĒ AI companion is unavailable until GEMINI_API_KEY is configured on the server.',
        });
      }

      const cacheKey = `${reference}:${versionCode}:${mode}:${customQuestion.toLowerCase()}`;
      const cached = companionCache.get(cacheKey);
      if (cached) {
        return res.json({ ...cached, cached: true });
      }

      const modeInstructions: Record<string, string> = {
        explain:
          'Mode: EXPLAIN SCRIPTURE. Clearly explain what this passage says in its immediate biblical context, who is speaking to whom, and the main point in plain, warm language.',
        languages:
          'Mode: ORIGINAL LANGUAGES. Highlight 1–2 genuinely notable Hebrew (OT) or Koine Greek (NT) words in this verse, including transliteration and semantic range in biblical usage. Never invent etymologies or root claims; if uncertain about an exact term, state that honestly.',
        cross_ref:
          'Mode: CROSS-REFERENCE. Connect this verse to 3–4 closely related passages across the Old and New Testaments, briefly explaining how each illuminates or echoes this text.',
        deepen:
          'Mode: GO DEEPER. Explore the theological significance of this passage within the overarching story of Scripture, note any major historical Christian perspectives if Christians thoughtfully differ, and close with one practical question for daily living.',
      };

      const systemInstruction = [
        'You are GRAPHĒ, a reverent, scholarly, accessible Bible study companion.',
        'Strict editorial safeguards:',
        '1. Never replace Scripture—always point the reader back to the biblical text itself.',
        '2. Clearly distinguish between (a) What the Text Explicitly Says, (b) Context & Background, and (c) Reflection / Theological Interpretation.',
        '3. Always cite the exact translation provided and real biblical references.',
        '4. Never fabricate historical claims or Greek/Hebrew word roots.',
        '5. Keep responses warm, concise (under 240 words), structured with short headings and bullet points, never preachy or condescending.',
      ].join('\n');

      const userPrompt = [
        modeInstructions[mode],
        `Passage (${versionCode}): ${reference}`,
        `"${verseText}"`,
        customQuestion ? `Reader's specific question: ${customQuestion}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await companionAi.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: userPrompt,
        config: {
          systemInstruction,
          temperature: 0.35,
          maxOutputTokens: 600,
        },
      });

      const answer = response.text?.trim();
      if (!answer) {
        return res.status(502).json({ error: 'No explanation was returned. Please try again.' });
      }

      if (companionCache.size > 60) {
        const first = companionCache.keys().next().value;
        if (first) companionCache.delete(first);
      }
      const payload = { answer, mode, reference };
      companionCache.set(cacheKey, payload);

      return res.json({ ...payload, cached: false });
    } catch (err) {
      console.error('Error in Ask GRAPHĒ companion:', err);
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Unable to reach the Bible study companion right now.';
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/tts/daily-scripture', async (req, res) => {
    try {
      const body = req.body as {
        dateKey?: unknown;
        voiceName?: unknown;
        includeReflection?: unknown;
      };

      if (typeof body.dateKey !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(body.dateKey)) {
        return res.status(400).json({ error: 'Invalid dateKey.' });
      }

      if (!ttsAi) {
        return res.status(503).json({
          error: 'Audio narration is unavailable because GEMINI_API_KEY is not configured in Settings > Secrets.',
        });
      }

      const voiceName =
        typeof body.voiceName === 'string' && ALLOWED_TTS_VOICES.has(body.voiceName)
          ? body.voiceName
          : 'Kore';
      const includeReflection = body.includeReflection !== false;

      const scripture = getDailyScriptureForDate(body.dateKey);
      const cacheKey = `${body.dateKey}:${voiceName}:${includeReflection ? 'full' : 'verse'}`;
      const cached = ttsAudioCache.get(cacheKey);
      if (cached) {
        return res.json({
          audioBase64: cached.audioBase64,
          mimeType: cached.mimeType,
          reference: scripture.reference,
          voiceName,
          cached: true,
        });
      }

      const spokenText = includeReflection
        ? `${scripture.reference}. ${scripture.text} Reflection: ${scripture.reflection}`
        : `${scripture.reference}. ${scripture.text}`;

      const response = await ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: spokenText,
                speechMetadata: {
                  style: 'Warm, calm, reverent, clear Scripture narrator with measured pacing',
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });

      const inlinePart = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      const base64Audio = inlinePart?.data;
      if (!base64Audio) {
        return res.status(502).json({ error: 'No audio was returned by the narration service.' });
      }

      const mimeType = inlinePart?.mimeType || 'audio/wav';
      if (ttsAudioCache.size > 40) {
        const firstKey = ttsAudioCache.keys().next().value;
        if (firstKey) ttsAudioCache.delete(firstKey);
      }
      ttsAudioCache.set(cacheKey, { audioBase64: base64Audio, mimeType });

      return res.json({
        audioBase64: base64Audio,
        mimeType,
        reference: scripture.reference,
        voiceName,
        cached: false,
      });
    } catch (err) {
      console.error('Error generating Daily Scripture TTS:', err);
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Failed to generate Scripture audio narration.';
      return res.status(500).json({ error: message });
    }
  });

  app.get('/api/bibles', (_req, res) => {
    res.json({ versions: BIBLE_VERSIONS });
  });

  app.get('/api/bibles/:versionId', (req, res) => {
    const raw = req.params.versionId?.toLowerCase();
    const valid = BIBLE_VERSIONS.find((v) => v.id === raw);
    if (!valid) {
      return res.status(404).json({ error: 'Bible version not found.' });
    }
    const bundle = getBibleBundleForVersion(valid.id as BibleVersionId);
    return res.json(bundle);
  });

  app.get('/api/bibles/:versionId/full', async (req, res) => {
    const raw = req.params.versionId?.toLowerCase();
    const valid = BIBLE_VERSIONS.find((v) => v.id === raw);
    if (!valid) {
      return res.status(404).json({ error: 'Bible version not found.' });
    }
    try {
      const fullBundle = await getFullBibleBundlePayload(valid.id as BibleVersionId);
      return res.json(fullBundle);
    } catch (err) {
      console.error('Error building full offline Bible:', err);
      return res.status(502).json({ error: 'Unable to fetch full Bible edition right now.' });
    }
  });

  app.get('/api/bibles/:versionId/chapter/:bookId/:chapter', async (req, res) => {
    const rawVersion = req.params.versionId?.toLowerCase();
    const valid = BIBLE_VERSIONS.find((v) => v.id === rawVersion);
    if (!valid) {
      return res.status(404).json({ error: 'Bible version not found.' });
    }

    const bookId = req.params.bookId?.toLowerCase() ?? '';
    const chapterNum = Number.parseInt(req.params.chapter ?? '', 10);
    if (!/^[a-z0-9]{2,6}$/.test(bookId) || !Number.isInteger(chapterNum) || chapterNum < 1) {
      return res.status(400).json({ error: 'Invalid bookId or chapter number.' });
    }

    try {
      const chapter = await getBibleChapterPayload(valid.id as BibleVersionId, bookId, chapterNum);
      return res.json(chapter);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to load Bible chapter.';
      return res.status(404).json({ error: message });
    }
  });

  return app;
}
