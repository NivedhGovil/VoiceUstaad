import { describe, expect, it } from 'vitest';
import { createPhotoCheck, MAX_PHOTO_BYTES, PhotoError, photoPrompt, validatePhotos } from './photos.mjs';

const JPEG = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
const body = { lang: 'hinglish', machine: 'IFB microwave', fault: 'sparking', answer: 'Mica sheet badal do', images: [JPEG] };

describe('photo check', () => {
  it('takes only a known language, a machine and real image data URLs', () => {
    expect(validatePhotos(body)).toMatchObject({ lang: 'hinglish', machine: 'IFB microwave', images: [{ mediaType: 'image/jpeg', data: '/9j/4AAQSkZJRg==' }] });
    expect(() => validatePhotos({ ...body, lang: 'fr' })).toThrow(PhotoError);
    expect(() => validatePhotos({ ...body, machine: '' })).toThrow(PhotoError);
    expect(() => validatePhotos({ ...body, images: [] })).toThrow(PhotoError);
    expect(() => validatePhotos({ ...body, images: ['https://example.com/a.jpg'] })).toThrow(PhotoError);
    expect(() => validatePhotos({ ...body, images: ['data:text/html;base64,PGgxPg=='] })).toThrow(PhotoError);
    const big = `data:image/jpeg;base64,${'A'.repeat(Math.ceil((MAX_PHOTO_BYTES * 4) / 3) + 8)}`;
    expect(() => validatePhotos({ ...body, images: [big] })).toThrow(expect.objectContaining({ reason: 'too_large', status: 413 }));
    expect(validatePhotos({ ...body, images: [JPEG, JPEG, JPEG, JPEG, JPEG] }).images).toHaveLength(3);
  });

  it('asks only for what the photos show, with the safety rule, in the chosen language', () => {
    const prompt = photoPrompt(validatePhotos({ ...body, lang: 'gu' }));
    expect(prompt).toContain('Mica sheet badal do');
    expect(prompt).toMatch(/Do not diagnose beyond what is visible, give no numbers/);
    expect(prompt).toMatch(/high voltage/);
    expect(prompt).toContain('Gujarati in Gujarati script');
  });

  it('sends the photos before the question and returns plain text', async () => {
    const calls: unknown[] = [];
    const client = {
      messages: {
        create: async (params: unknown) => {
          calls.push(params);
          return { stop_reason: 'end_turn', content: [{ type: 'text', text: '**Waveguide** cover par kaala nishaan.' }] };
        },
      },
    };
    const check = createPhotoCheck({ client, model: 'test-model' });
    await expect(check(validatePhotos(body))).resolves.toEqual({ status: 'ok', text: 'Waveguide cover par kaala nishaan.' });
    const sent = calls[0] as { model: string; messages: Array<{ content: Array<{ type: string; source?: { media_type: string } }> }> };
    expect(sent.model).toBe('test-model');
    expect(sent.messages[0].content.map((block) => block.type)).toEqual(['image', 'text']);
    expect(sent.messages[0].content[0].source?.media_type).toBe('image/jpeg');
  });

  it('a refusal or an empty reply is an error, not an answer', async () => {
    const reply = (message: unknown) => createPhotoCheck({ client: { messages: { create: async () => message } }, model: 'm' });
    await expect(reply({ stop_reason: 'refusal', content: [] })(validatePhotos(body))).rejects.toMatchObject({ reason: 'declined' });
    await expect(reply({ stop_reason: 'end_turn', content: [] })(validatePhotos(body))).rejects.toMatchObject({ reason: 'empty' });
  });
});
