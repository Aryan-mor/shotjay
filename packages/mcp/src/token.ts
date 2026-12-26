import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";

const TOKEN_BYTES = 32;

export const tokenSchema = z.string().regex(/^[\da-f]{64}$/);

export const createToken = (): string => randomBytes(TOKEN_BYTES).toString("hex");

const digest = (text: string): Buffer => createHash("sha256").update(text).digest();

export const bearer = (token: string): string => `Bearer ${token}`;

/** Takes the same time for every wrong token, so the time says nothing about the right one. */
export const isAuthorized = (header: string | undefined, token: string): boolean =>
  header !== undefined && timingSafeEqual(digest(header), digest(bearer(token)));
