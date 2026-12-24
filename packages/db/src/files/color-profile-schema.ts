import { z } from "zod";
import { COLOR_PROFILES } from "./color-profile";

export const colorProfileSchema = z.enum(COLOR_PROFILES);
