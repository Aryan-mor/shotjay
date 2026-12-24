import { customType } from "drizzle-orm/sqlite-core";
import type { z } from "zod";

/** A `text` column whose value is checked by `schema` when it is written. */
export const checkedText = <Schema extends z.ZodType<string, string>>(schema: Schema) =>
  customType<{ data: z.output<Schema>; driverData: string }>({
    dataType: () => "text",
    fromDriver: (value) => value as z.output<Schema>,
    toDriver: (value) => schema.parse(value),
  });

/** An `integer` column whose value is checked by `schema` when it is written. */
export const checkedInteger = <Schema extends z.ZodType<number, number>>(schema: Schema) =>
  customType<{ data: z.output<Schema>; driverData: bigint | number }>({
    dataType: () => "integer",
    // The driver reads whole numbers as `bigint`.
    fromDriver: (value) => Number(value) as z.output<Schema>,
    toDriver: (value) => schema.parse(value),
  });

/** A `blob` column whose value is checked by `schema` when it is written. */
export const checkedBytes = <Schema extends z.ZodType<Uint8Array, Uint8Array>>(schema: Schema) =>
  customType<{ data: z.output<Schema>; driverData: Uint8Array }>({
    dataType: () => "blob",
    fromDriver: (value) => value as z.output<Schema>,
    toDriver: (value) => schema.parse(value),
  });
