import { randomBytes } from "crypto";

interface CaptchaChallenge {
  id: string;
  answer: number;
  expiresAt: number;
}

const captchaStore = new Map<string, CaptchaChallenge>();

setInterval(() => {
  const now = Date.now();
  captchaStore.forEach((val, key) => {
    if (val.expiresAt < now) captchaStore.delete(key);
  });
}, 60_000);

export function generateCaptcha(): { id: string; question: string } {
  const ops = ["+", "-", "x"] as const;
  const op = ops[Math.floor(Math.random() * ops.length)];

  let a: number, b: number, answer: number;

  switch (op) {
    case "+":
      a = Math.floor(Math.random() * 20) + 1;
      b = Math.floor(Math.random() * 20) + 1;
      answer = a + b;
      break;
    case "-":
      a = Math.floor(Math.random() * 20) + 5;
      b = Math.floor(Math.random() * a);
      answer = a - b;
      break;
    case "x":
      a = Math.floor(Math.random() * 10) + 1;
      b = Math.floor(Math.random() * 10) + 1;
      answer = a * b;
      break;
  }

  const id = randomBytes(16).toString("hex");
  captchaStore.set(id, {
    id,
    answer,
    expiresAt: Date.now() + 5 * 60 * 1000,
  });

  return { id, question: `What is ${a} ${op} ${b}?` };
}

export function verifyCaptcha(id: string, answer: number): boolean {
  const challenge = captchaStore.get(id);
  if (!challenge) return false;
  captchaStore.delete(id);
  if (challenge.expiresAt < Date.now()) return false;
  return challenge.answer === answer;
}
