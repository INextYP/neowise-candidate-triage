import { createServer } from "node:http";
import { readFile } from "node:fs/promises";

import {
    INVALID_INPUT,
    MANUAL_REVIEW,
    parseInput,
    triage,
} from "./triage.mjs";

const html = await readFile(new URL("./index.html", import.meta.url));

function json(response, status, body) {
    response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
    response.end(JSON.stringify(body));
}

async function readBody(request) {
    const chunks = [];

    for await (const chunk of request) {
        chunks.push(chunk);
    }

    return Buffer.concat(chunks).toString("utf8");
}

async function handleTriage(request, response) {
    const text = parseInput(await readBody(request));

    if (text === null) {
        return json(response, 400, INVALID_INPUT);
    }

    return json(response, 200, await triage(text));
}

const server = createServer(async (request, response) => {
    if (request.method === "GET" && request.url === "/") {
        response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        response.end(html);
        return;
    }

    if (request.method !== "POST" || request.url !== "/api/triage") {
        return json(response, 404, { status: "not_found" });
    }

    try {
        await handleTriage(request, response);
    } catch {
        json(response, 200, MANUAL_REVIEW);
    }
});

server.listen(Number(process.env.PORT || 3000), "127.0.0.1", () => {
    const { port } = server.address();

    console.log(`http://127.0.0.1:${port}`);
});
