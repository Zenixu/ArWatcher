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
 * Note: `cc_load_policy: 0` does NOT force captions off. Per YouTube's docs,
 * only `1` forces captions on; the default (`0`) follows the viewer's own
 * YouTube account preference, so captions can appear even when the app's
 * picker says "CC off". Turning captions truly off requires unloading the
 * captions module on the live player (see captionModuleAction), and that
 * unload must happen after the module has actually loaded (onApiChange /
 * first playback), not just in onReady when the module may not exist yet.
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

/**
 * What to do with the player's captions module for a picker state:
 * a chosen language loads the module and selects that track; "off" must
 * actively unload the module, because cc_load_policy alone cannot override
 * the viewer's YouTube caption preference.
 */
export function captionModuleAction(language: string): 'load' | 'unload' {
  return language ? 'load' : 'unload';
}
