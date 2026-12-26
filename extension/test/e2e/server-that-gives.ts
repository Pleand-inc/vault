import http from "node:http";

export async function whatWasSentWith(request: http.IncomingMessage) {
  const chunks = new Array<Buffer>();
  for await (const chunk of request)
    if (Buffer.isBuffer(chunk)) chunks.push(chunk);
  const headers = new Headers();
  for (const [name, value] of Object.entries(request.headers))
    if (typeof value === "string") headers.set(name, value);
  return {
    method: request.method,
    headers,
    body: chunks.length === 0 ? undefined : Buffer.concat(chunks),
  } satisfies RequestInit;
}

export const serverThatGives = (
  answerTo: (request: http.IncomingMessage) => Promise<Response>,
) =>
  http.createServer((request, response) => {
    answerTo(request).then(
      async (answer) =>
        response
          .writeHead(answer.status, { "content-type": "application/json" })
          .end(await answer.text()),
      () => request.socket.destroy(),
    );
  });
