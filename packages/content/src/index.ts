/** Content schemas and loaders. Real schemas arrive in S04. */
import { type LanguageCode, SUPPORTED_LANGUAGES } from '@parole/core';
import { z } from 'zod';

export const languageCodeSchema: z.ZodType<LanguageCode> = z.enum(SUPPORTED_LANGUAGES);
