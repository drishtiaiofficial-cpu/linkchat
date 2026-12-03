import { describe, it, expect } from 'vitest';
import { chooseModel, detectProvider, okLink, okReply, parseVariants, safeBase } from './ai.js';

describe('AI text validators', () => {
  it('accepts a clean link message', () => {
    expect(okLink('Hey {name}! Here you go {link} 😊')).toBe(true);
  });
  it('rejects link messages that break the rules', () => {
    expect(okLink('Here {link} and https://evil.com')).toBe(false);
    expect(okLink('No link placeholder here')).toBe(false);
    expect(okLink('{link} and again {link}')).toBe(false);
    expect(okLink('Hi 😊😊 {link}')).toBe(false);
    expect(okLink('Call me @someone {link}')).toBe(false);
    expect(okLink('Use {other} {link}')).toBe(false);
  });
  it('accepts a clean public reply and rejects bad ones', () => {
    expect(okReply('Check your DMs! 📩')).toBe(true);
    expect(okReply('Visit mysite.com')).toBe(false);
    expect(okReply('DM @me now')).toBe(false);
    expect(okReply('a'.repeat(81))).toBe(false);
  });
});

describe('any-provider helpers', () => {
  it('detects the provider from the key start', () => {
    expect(detectProvider('AIzaSyExample')).toBe('gemini');
    expect(detectProvider('gsk_example')).toBe('groq');
    expect(detectProvider('xai-example')).toBe('xai');
    expect(detectProvider('sk-ant-example')).toBe('anthropic');
    expect(detectProvider('sk-or-example')).toBe('openrouter');
    expect(detectProvider('something-else')).toBeNull();
  });
  it('only accepts public https addresses', () => {
    expect(safeBase('https://api.example.com/v1/')).toBe('https://api.example.com/v1');
    expect(safeBase('http://api.example.com/v1')).toBeNull();
    expect(safeBase('https://localhost/v1')).toBeNull();
    expect(safeBase('https://127.0.0.1/v1')).toBeNull();
    expect(safeBase('https://[::1]/v1')).toBeNull();
    expect(safeBase('https://user:pw@api.example.com/v1')).toBeNull();
    expect(safeBase('https://intranet/v1')).toBeNull();
  });
  it('picks a fast chat model and skips non-chat ones', () => {
    expect(chooseModel(['gemini-2.5-pro', 'gemini-2.5-flash', 'text-embedding-004'])).toBe('gemini-2.5-flash');
    expect(chooseModel(['models/gemini-2.5-flash-lite', 'models/gemini-2.5-flash'])).toBe('gemini-2.5-flash-lite');
    expect(chooseModel(['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'whisper-large-v3'])).toBe('llama-3.1-8b-instant');
    expect(chooseModel(['grok-4', 'grok-3-mini', 'grok-2-image'])).toBe('grok-3-mini');
    expect(chooseModel(['claude-sonnet-4-5', 'claude-haiku-4-5', 'claude-opus-4-1'])).toBe('claude-haiku-4-5');
    expect(chooseModel(['whisper-large-v3', 'text-embedding-3-small'])).toBeNull();
  });
  it('keeps only valid texts from a wrapped AI answer', () => {
    const raw = 'Sure!\n```json\n{"dm":["Hi {name}, here: {link}","Take it {link} 😊","bad no link"],"reply":["Check your DMs! 📩","visit x.com"]}\n```';
    expect(parseVariants(raw)).toEqual({ dm: ['Hi {name}, here: {link}', 'Take it {link} 😊'], reply: ['Check your DMs! 📩'] });
    expect(parseVariants('nothing useful')).toBeNull();
  });
});
