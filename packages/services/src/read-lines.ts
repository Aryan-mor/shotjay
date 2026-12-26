/** The lines of an answer, while it comes. A line can come in several parts. */
export const readLines = async function* (answer: Response): AsyncGenerator<string> {
  if (!answer.body) {
    return;
  }
  const decoder = new TextDecoder();
  let rest = "";
  for await (const part of answer.body) {
    const lines = (rest + decoder.decode(part, { stream: true })).split("\n");
    rest = lines.pop() ?? "";
    yield* lines.filter((line) => line.trim() !== "");
  }
  if (rest.trim() !== "") {
    yield rest;
  }
};
