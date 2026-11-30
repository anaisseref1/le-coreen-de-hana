/* Le Coréen de Hana — améliorations UX (2026-11)
   Exercices oraux non bloquants, correction saisie et navigation.
   Les étapes passées sont enregistrées séparément des réponses reconnues. */
(function () {
  'use strict';
  const match = location.pathname.match(/(?:^|\/)(chapitre|parle|utilise|ecriture|revision|resume|ecoute|exercice-ecoute)-(\d+)\.html$/);
  if (!match) return;
  const kind = match[1], chapter = Number(match[2]);
  const storedPrefix = 'hanaKorean_chapter' + chapter + '_';
  const skipKey = storedPrefix + kind.replace('-', '_') + '_skipped';
  let busy = false;

  function clean(value) {
    return String(value == null ? '' : value).normalize('NFC')
      .replace(/[\u00a0\u1680\u2000-\u200b\u202f\u205f\u3000]/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  function canonical(value) {
    return clean(value).replace(/[.!?。！？,，、\s]/g, '');
  }
  // Comparaison souple utilisable par les anciens exercices.
  const api = window.HanaUX = window.HanaUX || {};
  api.equalKorean = function (a, b) { return canonical(a) === canonical(b); };
  api.cleanKorean = clean;
  api.skipped = function () { return Number(localStorage.getItem(skipKey) || 0); };

  // Uniformiser les espaces du clavier AVANT les anciennes validations.
  if (kind === 'ecriture' || kind === 'revision') {
    document.addEventListener('click', function (event) {
      if (!event.target.closest('button')) return;
      document.querySelectorAll('input[type="text"], input:not([type]), textarea').forEach(function (field) {
        if (field.value) field.value = clean(field.value);
      });
    }, true);
  }

  function recordSkip() {
    const count = api.skipped() + 1;
    try { localStorage.setItem(skipKey, String(count)); } catch (_) {}
  }
  function stopMic() {
    for (const name of ['currentRecognition', 'activeRecognition', 'recognition']) {
      try {
        const speech = window[name];
        if (speech && typeof speech.abort === 'function') speech.abort();
      } catch (_) {}
    }
  }
  function nextOral() {
    // Les chapitres utilisent différents moteurs. On avance via leur progression native.
    if (typeof currentPhase !== 'undefined' && typeof advancePractice === 'function') {
      if (currentPhase === 'conversation' && typeof advanceConversation === 'function') advanceConversation();
      else advancePractice();
      return true;
    }
    if (kind === 'utilise' && typeof advanceMission === 'function') { advanceMission(); return true; }
    if (typeof completedStages !== 'undefined' && typeof currentStage !== 'undefined') {
      completedStages.add(currentStage); // autorise l'étape, sans la compter comme réussie dans le bilan UX
      if (typeof TOTAL_STAGES !== 'undefined' && currentStage >= TOTAL_STAGES && typeof finishSpeaking === 'function') finishSpeaking();
      else if (typeof nextStage === 'function') nextStage();
      return true;
    }
    if (typeof completedMissions !== 'undefined' && typeof currentMission !== 'undefined') {
      completedMissions.add(currentMission);
      if (typeof TOTAL_MISSIONS !== 'undefined' && currentMission >= TOTAL_MISSIONS && typeof finishMission === 'function') finishMission();
      else if (typeof nextMission === 'function') nextMission();
      return true;
    }
    if (typeof completed !== 'undefined' && typeof showStep === 'function') {
      const active = Array.from(document.querySelectorAll('[id^="step"]')).find(function(el) {
        return el.id.match(/^step\d+$/) && !el.classList.contains('hidden') && getComputedStyle(el).display !== 'none';
      });
      if (active) {
        const n = Number(active.id.slice(4));
        completed[n] = true; // autorise la navigation native, le saut reste enregistré séparément
        if (document.getElementById('step' + (n + 1))) showStep(n + 1);
        else if (typeof showResult === 'function') showResult();
        return true;
      }
    }
    if (typeof nextStep === 'function') { nextStep(); return true; }
    return false;
  }
  function showSkipNote() {
    const card = document.getElementById('resultCard') || document.querySelector('.result-card');
    if (!card || card.querySelector('.hana-skip-note')) return;
    const n = api.skipped();
    if (!n) return;
    const info = document.createElement('p');
    info.className = 'hana-skip-note';
    info.style.cssText = 'background:#f7f4ed;padding:12px;border-radius:12px;margin:12px 0;line-height:1.5';
    info.textContent = '⏭️ ' + n + ' étape(s) passée(s) sans validation vocale. Tu pourras les retravailler plus tard.';
    card.appendChild(info);
  }
  function skip() {
    if (busy) return;
    busy = true;
    try {
      stopMic();
      const worked = nextOral();
      if (worked) { recordSkip(); showSkipNote(); }
      else alert('Impossible de passer automatiquement cette étape. Signale cette page pour correction.');
    } catch (error) {
      console.error('[HanaUX] Échec du passage', error);
      alert('Le passage a rencontré une erreur. Tu peux réessayer.');
    } finally { busy = false; }
  }
  function makeSkipButtons() {
    if (kind !== 'parle' && kind !== 'utilise') return;
    const micButtons = Array.from(document.querySelectorAll('button')).filter(function (button) {
      return /(start(?:Practice|Conversation)?Recognition|startRecognition)\s*\(/.test(button.getAttribute('onclick') || '') ||
        /\b(micro-button|mic-button)\b/.test(button.className || '');
    });
    // Les chapitres sans micro ne reçoivent pas de bouton de passage artificiel.
    micButtons.forEach(function (mic) {
      if (mic.nextElementSibling && mic.nextElementSibling.classList.contains('hana-skip-button')) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'hana-skip-button';
      button.textContent = '⏭️ Passer au suivant';
      button.style.cssText = 'display:block;width:100%;margin-top:9px;padding:13px;border:1px solid #b6c8c0;border-radius:12px;background:#f7f4ed;color:#243f49;font-weight:600;cursor:pointer';
      button.setAttribute('aria-label', 'Passer cette étape orale sans validation');
      button.addEventListener('click', skip);
      mic.insertAdjacentElement('afterend', button);
    });
  }
  function isChapterComplete() {
    try { return localStorage.getItem(storedPrefix + 'completed') === 'completed'; }
    catch (_) { return false; }
  }
  function addNextChapter() {
    if (chapter >= 198 || (kind !== 'utilise' && kind !== 'resume')) return;
    if (!isChapterComplete()) return;
    if (document.getElementById('hana-next-chapter')) return;
    const link = document.createElement('a');
    link.id = 'hana-next-chapter';
    link.href = 'chapitre-' + (chapter + 1) + '.html';
    link.textContent = '➡️ Accéder au chapitre ' + (chapter + 1);
    link.style.cssText = 'display:block;text-align:center;padding:16px;margin:20px auto;background:#327c67;color:white;border-radius:12px;text-decoration:none;font-weight:bold;max-width:680px';
    const target = document.querySelector('#resultCard, .result-card, .summary-actions, main.app') || document.body;
    target.appendChild(link);
  }
  let queued = false;
  function refresh() { makeSkipButtons(); showSkipNote(); addNextChapter(); }
  document.addEventListener('DOMContentLoaded', function () {
    refresh();
    const observer = new MutationObserver(function () {
      if (queued) return;
      queued = true;
      requestAnimationFrame(function () { queued = false; refresh(); });
    });
    observer.observe(document.querySelector('main') || document.body, { childList: true, subtree: true });
    document.addEventListener('click', function () { setTimeout(addNextChapter, 80); });
  });
})();
