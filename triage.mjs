import { classify } from "./mock-ai.mjs";

export const MODEL_TIMEOUT_MS = 300;
export const TOPICS = new Set(["delivery", "pricing", "other"]);

export const INVALID_INPUT = { status: "invalid_input" };
export const MANUAL_REVIEW = {
    status: "manual_review",
    topic: null,
    draft: null,
};

/**
 * Разбирает тело запроса. Возвращает текст заявки или null, если вход невалиден.
 */
export function parseInput(raw) {
    let payload;

    try {
        payload = JSON.parse(raw);
    } catch {
        return null;
    }

    if (payload === null || typeof payload !== "object") {
        return null;
    }

    const { text } = payload;

    if (typeof text !== "string" || text.trim() === "") {
        return null;
    }

    return text;
}

function normalize(result) {
    if (result === null || typeof result !== "object") {
        return null;
    }

    const { topic, draft } = result;

    if (typeof topic !== "string" || !TOPICS.has(topic)) {
        return null;
    }

    if (typeof draft !== "string" || draft.trim() === "") {
        return null;
    }

    return { topic, draft };
}

export async function askModel(text, timeoutMs = MODEL_TIMEOUT_MS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const raw = await classify(text, { signal: controller.signal });

        return normalize(JSON.parse(raw));
    } finally {
        clearTimeout(timer);
    }
}

/**
 * Полный разбор заявки. Никогда не бросает: сбой модели — это manual_review.
 */
export async function triage(text, timeoutMs = MODEL_TIMEOUT_MS) {
    try {
        const answer = await askModel(text, timeoutMs);

        if (answer === null) {
            return MANUAL_REVIEW;
        }

        return { status: "ready", topic: answer.topic, draft: answer.draft };
    } catch {
        return MANUAL_REVIEW;
    }
}
