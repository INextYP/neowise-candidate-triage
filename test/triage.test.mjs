import { test } from "node:test";
import assert from "node:assert/strict";

import {
    MANUAL_REVIEW,
    MODEL_TIMEOUT_MS,
    parseInput,
    triage,
} from "../triage.mjs";

test("parseInput принимает только непустой текст", () => {
    assert.equal(parseInput('{"text":"Где мой заказ?"}'), "Где мой заказ?");
    assert.equal(parseInput('{"text":""}'), null);
    assert.equal(parseInput('{"text":"   "}'), null);
    assert.equal(parseInput('{"text":42}'), null);
    assert.equal(parseInput("{}"), null);
    assert.equal(parseInput("[1,2,3]"), null);
    assert.equal(parseInput("не json"), null);
});

test("обычная заявка получает тему и черновик", async () => {
    const result = await triage("Когда будет доставка заказа?");

    assert.equal(result.status, "ready");
    assert.equal(result.topic, "delivery");
    assert.ok(result.draft.length > 0);
});

test("вопрос о цене уходит в тему pricing", async () => {
    const result = await triage("Какая стоимость доставки до склада?");

    assert.equal(result.status, "ready");
    assert.equal(result.topic, "pricing");
});

test("сбой модели переводит заявку в manual_review", async () => {
    for (const marker of ["[error]", "[bad-json]", "[bad-topic]", "[empty-draft]"]) {
        const result = await triage(`Заявка ${marker}`);

        assert.deepEqual(result, MANUAL_REVIEW, `маркер ${marker}`);
    }
});

test("таймаут модели не держит менеджера дольше лимита", async () => {
    const started = Date.now();
    const result = await triage("[timeout] Где заказ?");
    const spent = Date.now() - started;

    assert.deepEqual(result, MANUAL_REVIEW);
    assert.ok(
        spent < MODEL_TIMEOUT_MS + 200,
        `ответ занял ${spent} мс при лимите ${MODEL_TIMEOUT_MS} мс`,
    );
});
