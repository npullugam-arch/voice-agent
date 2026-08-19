const SpeechRecognitionApi = window.SpeechRecognition || window.webkitSpeechRecognition;

const state = {
  recognition: null, requestController: null, isMuted: false, isSpeakerOn: true,
  isCallActive: false, isListening: false, isProcessing: false, isSpeaking: false,
  callGeneration: 0, callStartTime: null, timerInterval: null,
  incomingRingtone: null, incomingRingInterval: null, history: [], currentStatus: 'Ready',
  preferredRecognitionLanguage: 'te-IN', currentSpokenText: '', speechGeneration: 0,
};

let availableVoices = [];
const femaleVoiceHints = [
  'female', 'woman', 'zira', 'aria', 'jenny', 'sonia', 'libby', 'samantha',
  'heera', 'priya', 'neerja', 'swara', 'shruti', 'veena', 'lekha', 'siri',
  'karen', 'moira', 'tessa', 'ava', 'allison', 'susan', 'joanna', 'kendra',
  'kimberly', 'ivy', 'salli',
];
const maleVoiceHints = [
  'male', 'david', 'mark', 'guy', 'george', 'james', 'ryan', 'thomas',
  'daniel', 'richard', 'christopher', 'matthew', 'andrew', 'brian',
];

function refreshVoices() { availableVoices = window.speechSynthesis?.getVoices() || []; }
refreshVoices();
if (window.speechSynthesis) {
  window.speechSynthesis.addEventListener('voiceschanged', refreshVoices);
}

const screens = {
  home: document.getElementById('homeScreen'),
  incoming: document.getElementById('incomingScreen'),
  call: document.getElementById('callScreen'),
};
const statusBadge = document.querySelector('.status-badge');
const connectionState = document.getElementById('connectionState');
const listeningText = document.getElementById('listeningText');
const errorBanner = document.getElementById('errorBanner');
const transcriptEl = document.getElementById('transcript');
const timerEl = document.getElementById('callTimer');
const muteBtn = document.getElementById('muteBtn');
const speakerBtn = document.getElementById('speakerBtn');
const callBtn = document.getElementById('startCallBtn');
const conversationBtn = document.getElementById('startConversationBtn');
const endCallBtn = document.getElementById('endCallBtn');
const simulateIncomingBtn = document.getElementById('simulateIncomingBtn');
const acceptCallBtn = document.getElementById('acceptCallBtn');
const declineCallBtn = document.getElementById('declineCallBtn');

function showScreen(name) {
  Object.entries(screens).forEach(([key, element]) => {
    element.classList.toggle('hidden', key !== name);
    element.classList.toggle('active', key === name);
  });
}
function setError(message) { errorBanner.textContent = message; errorBanner.classList.remove('hidden'); }
function clearError() { errorBanner.textContent = ''; errorBanner.classList.add('hidden'); }
function setStatus(text, className = 'status-connected') {
  state.currentStatus = text;
  connectionState.textContent = text;
  connectionState.className = 'connection-state';
  if (className) connectionState.classList.add(className);
  statusBadge.textContent = text;
}
function updateListeningText(message) { listeningText.textContent = message; }

function startTimer() {
  stopTimer();
  state.callStartTime = Date.now();
  state.timerInterval = setInterval(() => {
    const elapsed = Math.floor((Date.now() - state.callStartTime) / 1000);
    timerEl.textContent = `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`;
  }, 1000);
}
function stopTimer() {
  if (state.timerInterval) clearInterval(state.timerInterval);
  state.timerInterval = null;
  timerEl.textContent = '00:00';
}

function addTranscript(speaker, text) {
  const trimmed = (text || '').trim();
  if (!trimmed) return;
  const entry = document.createElement('div');
  entry.className = 'transcript-entry';
  const speakerElement = document.createElement('span');
  speakerElement.className = 'speaker';
  speakerElement.textContent = speaker;
  const textElement = document.createElement('p');
  textElement.className = 'text';
  textElement.textContent = trimmed;
  entry.append(speakerElement, textElement);
  transcriptEl.appendChild(entry);
  transcriptEl.scrollTop = transcriptEl.scrollHeight;
}

function stopIncomingRing() {
  if (state.incomingRingInterval) clearInterval(state.incomingRingInterval);
  state.incomingRingInterval = null;
  if (state.incomingRingtone) state.incomingRingtone.pause();
  state.incomingRingtone = null;
}
function startIncomingRing() {
  stopIncomingRing();
  const AudioContextApi = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextApi) return;
  try {
    const context = new AudioContextApi();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'sine'; oscillator.frequency.value = 440; gain.gain.value = 0.02;
    oscillator.connect(gain); gain.connect(context.destination); oscillator.start();
    state.incomingRingtone = { pause: () => { oscillator.stop(); context.close(); } };
    state.incomingRingInterval = setInterval(() => {
      if (state.incomingRingtone) oscillator.frequency.value = oscillator.frequency.value === 440 ? 392 : 440;
    }, 500);
  } catch (error) { console.warn('Ringtone is unavailable in this browser.', error); }
}

function createRecognition() {
  const recognition = new SpeechRecognitionApi();
  recognition.lang = navigator.language || 'en-US';
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.onstart = () => {
    state.isListening = true;
    setStatus('Listening...', 'status-listening');
    updateListeningText('Listening to you...');
  };
  recognition.onresult = (event) => {
    let finalText = '';
    let interimText = '';
    for (let index = event.resultIndex; index < event.results.length; index += 1) {
      const text = event.results[index][0].transcript;
      if (event.results[index].isFinal) finalText += text; else interimText += text;
    }
    if (interimText.trim()) updateListeningText(interimText.trim());
    if (finalText.trim()) handleUserSpeech(finalText.trim());
  };
  recognition.onerror = (event) => {
    state.isListening = false;
    if (!state.isCallActive || event.error === 'aborted') return;
    if (event.error === 'no-speech') { scheduleListening(); return; }
    if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
      setError('Microphone or browser speech recognition permission was denied. Allow microphone access and try again.');
      endCall();
      return;
    }
    setError(`Speech recognition error: ${event.error}.`);
    scheduleListening();
  };
  recognition.onend = () => { state.isListening = false; scheduleListening(); };
  return recognition;
}

function scheduleListening(delay = 0) {
  if (!state.isCallActive || state.isMuted || state.isProcessing || state.isSpeaking || state.isListening) return;
  window.setTimeout(startListening, delay);
}
function startListening() {
  if (!state.isCallActive || state.isMuted || state.isProcessing || state.isSpeaking || state.isListening) return;
  try {
    state.recognition.lang = state.preferredRecognitionLanguage;
    state.recognition.start();
  }
  catch (error) {
    if (error.name !== 'InvalidStateError') {
      console.error(error);
      setError('Unable to start microphone speech recognition.');
    }
  }
}
function stopListening() {
  if (!state.recognition || !state.isListening) return;
  try { state.recognition.abort(); } catch (_) { /* Already stopping. */ }
  state.isListening = false;
}

async function requestAiraResponse(message, includeUserTranscript = true) {
  if (!state.isCallActive || state.isProcessing) return;
  state.isProcessing = true;
  stopListening();
  if (includeUserTranscript) addTranscript('You', message);
  setStatus('Aira is thinking...', 'status-thinking');
  updateListeningText('Aira is thinking...');
  const generation = state.callGeneration;
  state.requestController = new AbortController();
  try {
    const response = await fetch('/api/chat', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, history: state.history.slice(-12) }),
      signal: state.requestController.signal,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Aira could not answer right now.');
    if (!data.reply) throw new Error('Aira returned an empty response.');
    if (!state.isCallActive || generation !== state.callGeneration) return;
    if (includeUserTranscript) state.history.push({ role: 'user', content: message });
    state.history.push({ role: 'assistant', content: data.reply });
    addTranscript('Aira', data.reply);
    speakResponse(data.reply);
  } catch (error) {
    if (error.name === 'AbortError') return;
    console.error(error);
    setError(error.message || 'Aira could not answer right now.');
    state.isProcessing = false;
    scheduleListening(100);
  } finally { state.requestController = null; }
}

function handleUserSpeech(text) {
  if (!state.isCallActive || state.isProcessing || !text) return;
  state.preferredRecognitionLanguage = 'te-IN';
  requestAiraResponse(text, true);
}

function selectBestFemaleVoice(language, excludedVoiceName = '') {
  refreshVoices();
  const wantsTelugu = language.toLowerCase().startsWith('te');
  const scored = availableVoices
    .map((voice) => {
      const name = voice.name.toLowerCase();
      const locale = voice.lang.toLowerCase();
      const female = femaleVoiceHints.some((hint) => name.includes(hint));
      const male = maleVoiceHints.some((hint) => name.includes(hint));
      if (male || voice.name === excludedVoiceName) return { voice, score: -1000 };

      let score = female ? 100 : 0;
      if (wantsTelugu) {
        // A native Telugu voice is more important than a gender-labelled voice
        // in another language; browser voice metadata has no standard gender field.
        if (locale === 'te-in') score += 300;
        else if (locale.startsWith('te')) score += 280;
        else if (locale === 'en-in') score += 80;
      } else {
        if (locale === 'en-in') score += 200;
        else if (locale === 'en-us' || locale === 'en-gb') score += 160;
        else if (locale.startsWith('en')) score += 140;
      }
      if (voice.localService) score += 3;
      if (voice.default) score += 1;
      return { voice, score };
    })
    .filter((candidate) => candidate.score >= 0)
    .sort((left, right) => right.score - left.score);
  return scored[0]?.voice || null;
}

function containsTeluguScript(text) {
  return /[\u0C00-\u0C7F]/u.test(text);
}

function transliterateTeluguForSpeech(text) {
  const independentVowels = {
    'అ': 'a', 'ఆ': 'aa', 'ఇ': 'i', 'ఈ': 'ee', 'ఉ': 'u', 'ఊ': 'oo',
    'ఋ': 'ru', 'ౠ': 'roo', 'ఎ': 'e', 'ఏ': 'ae', 'ఐ': 'ai',
    'ఒ': 'o', 'ఓ': 'oo', 'ఔ': 'au',
  };
  const consonants = {
    'క': 'k', 'ఖ': 'kh', 'గ': 'g', 'ఘ': 'gh', 'ఙ': 'ng',
    'చ': 'ch', 'ఛ': 'chh', 'జ': 'j', 'ఝ': 'jh', 'ఞ': 'ny',
    'ట': 't', 'ఠ': 'th', 'డ': 'd', 'ఢ': 'dh', 'ణ': 'n',
    'త': 't', 'థ': 'th', 'ద': 'd', 'ధ': 'dh', 'న': 'n',
    'ప': 'p', 'ఫ': 'ph', 'బ': 'b', 'భ': 'bh', 'మ': 'm',
    'య': 'y', 'ర': 'r', 'ఱ': 'r', 'ల': 'l', 'ళ': 'l', 'వ': 'v',
    'శ': 'sh', 'ష': 'sh', 'స': 's', 'హ': 'h',
  };
  const vowelSigns = {
    'ా': 'aa', 'ి': 'i', 'ీ': 'ee', 'ు': 'u', 'ూ': 'oo', 'ృ': 'ru',
    'ౄ': 'roo', 'ె': 'e', 'ే': 'ae', 'ై': 'ai', 'ొ': 'o', 'ో': 'oo', 'ౌ': 'au',
  };
  const characters = Array.from(text);
  let spoken = '';

  for (let index = 0; index < characters.length; index += 1) {
    const character = characters[index];
    if (independentVowels[character]) {
      spoken += independentVowels[character];
      continue;
    }
    if (consonants[character]) {
      const next = characters[index + 1];
      spoken += consonants[character];
      if (next === '్') {
        index += 1;
      } else if (vowelSigns[next]) {
        spoken += vowelSigns[next];
        index += 1;
      } else {
        spoken += 'a';
      }
      continue;
    }
    if (character === 'ం' || character === 'ఁ') spoken += 'm';
    else if (character === 'ః') spoken += 'h';
    else if (character === '్') { /* Virama is consumed with its consonant. */ }
    else spoken += character;
  }

  return spoken.replace(/\s{2,}/g, ' ').trim();
}

function speakResponse(text, voiceLoadAttempt = 0, fallbackAttempt = false, excludedVoiceName = '') {
  refreshVoices();
  if (availableVoices.length === 0 && voiceLoadAttempt < 5) {
    window.setTimeout(() => speakResponse(text, voiceLoadAttempt + 1, fallbackAttempt, excludedVoiceName), 75);
    return;
  }

  const hasTeluguText = containsTeluguScript(text);
  let language = hasTeluguText ? 'te-IN' : 'en-IN';
  let voice = selectBestFemaleVoice(language, excludedVoiceName);
  let spokenText = text;

  if (!hasTeluguText || !voice?.lang.toLowerCase().startsWith('te')) {
    // Keep Telugu script in the transcript, but give a non-Telugu engine a
    // phonetic Latin copy so it produces audio instead of failing silently.
    spokenText = hasTeluguText ? transliterateTeluguForSpeech(text) : text;
    language = 'en-IN';
    voice = selectBestFemaleVoice(language, excludedVoiceName);
  }

  const utterance = new SpeechSynthesisUtterance(spokenText);
  if (voice) utterance.voice = voice;
  // Keep the utterance locale aligned with the selected engine. A te-IN label
  // combined with an en-IN engine can silently fail in Chrome/Edge.
  utterance.lang = voice?.lang || language;
  utterance.rate = 1.04;
  utterance.pitch = 1.1;
  utterance.volume = state.isSpeakerOn ? 1 : 0;
  const speechGeneration = ++state.speechGeneration;
  state.currentSpokenText = text;
  state.isSpeaking = true;
  state.isProcessing = false;
  setStatus('Aira is speaking...', 'status-speaking');
  updateListeningText('Aira is speaking...');
  utterance.onend = () => {
    if (speechGeneration !== state.speechGeneration) return;
    state.isSpeaking = false;
    if (!state.isCallActive) return;
    setStatus(state.isMuted ? 'Muted' : 'Connected', 'status-connected');
    updateListeningText(state.isMuted ? 'Microphone muted' : 'Listening to you...');
    scheduleListening();
  };
  utterance.onerror = (event) => {
    if (speechGeneration !== state.speechGeneration) return;
    state.isSpeaking = false;
    if (!state.isCallActive || event.error === 'canceled' || event.error === 'interrupted') return;
    if (!fallbackAttempt && voice) {
      speakResponse(text, 5, true, voice.name);
      return;
    }
    setError('Aira could not speak the response, but the text is shown in the transcript.');
    scheduleListening();
  };
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
}

async function startCall() {
  clearError();
  if (!SpeechRecognitionApi) { setError('Speech Recognition is unavailable. Use a current version of Chrome or Edge.'); return; }
  if (!window.speechSynthesis) { setError('This browser does not support Speech Synthesis.'); return; }
  stopIncomingRing();
  state.callGeneration += 1;
  state.speechGeneration += 1;
  state.isCallActive = true; state.isMuted = false; state.isProcessing = false; state.isSpeaking = false;
  state.history = [];
  state.recognition = createRecognition();
  updateMuteButton();
  showScreen('call');
  setStatus('Connecting...', 'status-thinking');
  updateListeningText('Connecting to Aira...');
  startTimer();
  await requestAiraResponse('Start the conversation with a short, warm greeting.', false);
}

function endCall() {
  stopIncomingRing(); stopTimer();
  state.callGeneration += 1;
  state.isCallActive = false;
  stopListening();
  if (state.recognition) state.recognition.onend = null;
  state.recognition = null;
  if (state.requestController) state.requestController.abort();
  state.requestController = null;
  window.speechSynthesis.cancel();
  state.isMuted = false; state.isListening = false; state.isProcessing = false; state.isSpeaking = false;
  state.currentSpokenText = '';
  state.history = [];
  updateMuteButton();
  setStatus('Call ended', 'status-disconnected');
  updateListeningText('Call ended');
  showScreen('home');
  statusBadge.textContent = 'Ready';
}
function updateMuteButton() {
  muteBtn.textContent = state.isMuted ? 'Unmute' : 'Mute';
  muteBtn.classList.toggle('muted', state.isMuted);
}
function muteCall() {
  if (!state.isCallActive) return;
  state.isMuted = !state.isMuted;
  updateMuteButton();
  if (state.isMuted) {
    stopListening(); setStatus('Muted', 'status-listening'); updateListeningText('Microphone muted');
  } else {
    setStatus('Connected', 'status-connected'); updateListeningText('Listening to you...'); scheduleListening();
  }
}
function acceptIncomingCall() { stopIncomingRing(); startCall(); }
function declineIncomingCall() {
  stopIncomingRing(); showScreen('home'); setStatus('Ready', 'status-connected'); updateListeningText('Ready');
}

callBtn.addEventListener('click', startCall);
conversationBtn.addEventListener('click', startCall);
simulateIncomingBtn.addEventListener('click', () => {
  showScreen('incoming'); startIncomingRing(); setStatus('Incoming call', 'status-listening'); updateListeningText('Incoming call...');
});
acceptCallBtn.addEventListener('click', acceptIncomingCall);
declineCallBtn.addEventListener('click', declineIncomingCall);
endCallBtn.addEventListener('click', endCall);
muteBtn.addEventListener('click', muteCall);
speakerBtn.addEventListener('click', () => {
  state.isSpeakerOn = !state.isSpeakerOn;
  speakerBtn.textContent = state.isSpeakerOn ? 'Speaker' : 'Speaker off';
  if (!state.isSpeakerOn && state.isSpeaking) {
    state.speechGeneration += 1;
    window.speechSynthesis.cancel();
    state.isSpeaking = false;
    setStatus(state.isMuted ? 'Muted' : 'Connected', 'status-connected');
    updateListeningText(state.isMuted ? 'Microphone muted' : 'Listening to you...');
    scheduleListening();
  }
});

showScreen('home'); setStatus('Ready', 'status-connected'); updateListeningText('Ready'); updateMuteButton();
