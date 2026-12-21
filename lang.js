// dear; — language. It follows the phone's own language, unless you choose another (welcome screen or Settings).
// For now it sets the questions (daily, life story, Kids mode, nudges), Speak to write, the greeting and how dates are written.
// Menus stay in English for now. Each language's questions are in lang/<code>.js; anything missing falls back to English.
'use strict';

const LANGS = [['en', 'English'], ['es', 'Español'], ['fr', 'Français'], ['de', 'Deutsch'], ['it', 'Italiano'], ['pt', 'Português'], ['pl', 'Polski'],
  ['vi', 'Tiếng Việt'], ['zh', '中文'], ['ja', '日本語'], ['ko', '한국어'], ['hi', 'हिन्दी'], ['ar', 'العربية']];
const LANG_LOCALE = { en: 'en-GB', es: 'es-ES', fr: 'fr-FR', de: 'de-DE', it: 'it-IT', pt: 'pt-PT', pl: 'pl-PL', vi: 'vi-VN', zh: 'zh-CN', ja: 'ja-JP', ko: 'ko-KR', hi: 'hi-IN', ar: 'ar' };
// The phone's language, if dear; has questions in it.
const phoneLang = () => { for (const l of navigator.languages || [navigator.language || 'en']) { const c = String(l).slice(0, 2).toLowerCase(); if (LANG_LOCALE[c]) return c; } return 'en'; };
const LANG = (() => { try { const l = localStorage.getItem('dear-lang'); return l && LANG_LOCALE[l] ? l : phoneLang(); } catch (_) { return phoneLang(); } })();
// Dates and speech use the phone's own variety of the language when it matches (en-US, pt-BR…), else a sensible default.
const LOCALE = (() => { const n = navigator.language || ''; return n.slice(0, 2).toLowerCase() === LANG && LANG !== 'en' ? n : LANG_LOCALE[LANG]; })();
const SPEECH_LANG = LANG === 'en' ? (navigator.language || 'en-GB') : LOCALE;
const langChosen = () => { try { return !!localStorage.getItem('dear-lang'); } catch (_) { return false; } };
async function setLang(l) {
  try { localStorage.setItem('dear-lang', l); } catch (_) {}
  await DB.setMeta('lang', l);
  if (l !== LANG) location.reload();
}
const langPicker = (id) => `<label class="field langpick"><span>Language for questions and speaking</span><select id="${id}">${LANGS.map(([c, n]) => `<option value="${c}" ${c === LANG ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
