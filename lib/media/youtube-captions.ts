/** Caption languages offered in the YouTube picker; codes are ISO 639-1 where YouTube supports them. */
export const YOUTUBE_CAPTION_LANGUAGES = [
  { code: 'id', label: 'Indonesia' },
  { code: 'en', label: 'English' },
  { code: 'ms', label: 'Melayu' },
  { code: 'ja', label: 'Jepang' },
  { code: 'ko', label: 'Korea' },
  { code: 'zh-Hans', label: 'Mandarin' },
  { code: 'ar', label: 'Arab' },
  { code: 'es', label: 'Spanyol' },
  { code: 'fr', label: 'Prancis' },
  { code: 'de', label: 'Jerman' },
  { code: 'hi', label: 'Hindi' },
  { code: 'pt', label: 'Portugis' },
  { code: 'ru', label: 'Rusia' },
  { code: 'th', label: 'Thai' },
  { code: 'vi', label: 'Vietnam' },
] as const;

/**
 * Builds the YouTube player vars that turn captions on in the requested language.
 * YouTube translates automatically only when the video has a caption track to translate.
 *
 * @param language ISO code from YOUTUBE_CAPTION_LANGUAGES, or an empty string to turn captions off.
 * @returns Player vars for the YouTube iframe config.
 */
export function buildYouTubeCaptionVars(language: string): {
  cc_load_policy: 0 | 1;
  cc_lang_pref?: string;
} {
  return language ? { cc_load_policy: 1, cc_lang_pref: language } : { cc_load_policy: 0 };
}
