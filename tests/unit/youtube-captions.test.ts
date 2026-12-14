import { describe, expect, it } from 'vitest';
import {
  buildYouTubeCaptionVars,
  captionModuleAction,
  YOUTUBE_CAPTION_LANGUAGES,
} from '@/lib/media/youtube-captions';

describe('youtube caption vars', () => {
  it('turns captions off for an empty language', () => {
    expect(buildYouTubeCaptionVars('')).toEqual({ cc_load_policy: 0 });
  });

  it('requests captions in the chosen language', () => {
    expect(buildYouTubeCaptionVars('id')).toEqual({ cc_load_policy: 1, cc_lang_pref: 'id' });
  });

  it('off means actively unloading the captions module', () => {
    // cc_load_policy: 0 follows the viewer's YouTube preference and cannot
    // force captions off; the module must be unloaded on the live player.
    expect(captionModuleAction('')).toBe('unload');
    expect(captionModuleAction('id')).toBe('load');
    expect(captionModuleAction('en')).toBe('load');
  });

  it('offers unique language codes', () => {
    const codes = YOUTUBE_CAPTION_LANGUAGES.map((language) => language.code);
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes).toContain('id');
  });
});
