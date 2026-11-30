'use client';

import { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  Bot, 
  Mic, 
  MicOff, 
  Volume2, 
  VolumeX, 
  FileUp,
  Square,
  Send
} from 'lucide-react';

import { API_URL } from '@/lib/api';

// Pointing to main backend /api/business-ai
const AI_CORE_URL = `${API_URL}/api/business-ai`;
const MIN_RECORDING_MS = 800;
const MAX_RECORDING_MS = 20000;
const SILENCE_STOP_MS = 1400;
const NO_SPEECH_TIMEOUT_MS = 7000;
const SPEECH_RMS_THRESHOLD = 0.018;
const MIN_AUDIO_BYTES = 1500;
const RECORDER_MIME_TYPES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
  'audio/mpeg'
];

type Message = {
  role: 'user' | 'kosa';
  content: string;
  suggestions?: string[];
  timestamp?: Date;
};

type AssistantState = 'idle' | 'listening' | 'processing' | 'speaking';
type BrowserWindow = Window & typeof globalThis & {
  webkitAudioContext?: typeof AudioContext;
};

const getSupportedMimeType = () => {
  if (typeof MediaRecorder === 'undefined') return '';
  return RECORDER_MIME_TYPES.find(type => MediaRecorder.isTypeSupported(type)) || '';
};

const audioExtensionFromMime = (mimeType: string) => {
  if (mimeType.includes('mp4')) return 'm4a';
  if (mimeType.includes('mpeg')) return 'mp3';
  return 'webm';
};

const getMicErrorMessage = (error: unknown) => {
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'Microphone permission was blocked. Allow mic access in the browser and try again.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No microphone device was found. Connect or enable a mic and try again.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Your microphone is busy in another app. Close it and try again.';
  }
  if (name === 'OverconstrainedError') {
    return 'This microphone does not support the requested audio settings.';
  }
  return 'Microphone could not start in this browser.';
};

const cleanSpeechText = (text: string, forceLang?: 'en' | 'hi' | 'auto' | string): string => {
  if (!text) return '';

  const isDevanagari = /[\u0900-\u097F]/.test(text);
  const isHindi =
    forceLang === 'hi' ||
    isDevanagari ||
    /\b(karein|kare|kijiye|dalen|chammach|ke|liye|aur|se|mein|ko|hai|hain|bhi|tak|ka|ki|pakaen|kholiye|dhyan|rakhein)\b/i.test(text);

  let s = text;

  // 1. Remove URLs
  s = s.replace(/https?:\/\/\S+/gi, '');

  // 2. Remove all emojis and pictographs completely (so TTS does not read symbol names)
  s = s.replace(/[\u{1F300}-\u{1F9FF}\u{1FA00}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{FE00}-\u{FE0F}\u{200D}\u{200C}\u{20E3}\u{E0020}-\u{E007F}]/gu, '');

  // 3. Fix Brand Name pronunciation (KYROZ-PLUS / KYROZ-PLUS+ / KOSA)
  // Prevents TTS from spelling letter-by-letter (K-Y-R-O-Z) and reads as the word "KYROZ-PLUS" / "कैरोज़"
  if (isHindi && isDevanagari) {
    s = s
      .replace(/\bKYROZ-PLUS\s*\+/gi, 'कैरोज़ प्लस')
      .replace(/\bKYROZ-PLUS\s+PLUS\b/gi, 'कैरोज़ प्लस')
      .replace(/\bKYROZ-PLUS\b/gi, 'कैरोज़')
      .replace(/\bKOSA\b/gi, 'कोसा');
  } else {
    s = s
      .replace(/\bKYROZ-PLUS\s*\+/gi, 'KYROZ-PLUS Plus')
      .replace(/\bKYROZ-PLUS\s+PLUS\b/gi, 'KYROZ-PLUS Plus')
      .replace(/\bKYROZ-PLUS\b/gi, 'KYROZ-PLUS')
      .replace(/\bKOSA\b/gi, 'Kosa');
  }

  // 4. Fix fractions and cooking measurements with slashes
  if (isHindi && isDevanagari) {
    s = s
      .replace(/\b1\/2\b/g, 'आधा')
      .replace(/\b1\/4\b/g, 'एक चौथाई')
      .replace(/\b3\/4\b/g, 'तीन चौथाई');
  } else {
    s = s
      .replace(/\b1\/2\b/g, 'half')
      .replace(/\b1\/4\b/g, 'one fourth')
      .replace(/\b3\/4\b/g, 'three fourths');
  }
  // Replace word/word with "word or word" / "word ya word"
  s = s.replace(/([A-Za-z\u0900-\u097F]+)\s*\/\s*([A-Za-z\u0900-\u097F]+)/g, isHindi ? (isDevanagari ? '$1 या $2' : '$1 ya $2') : '$1 or $2');
  // Replace remaining slashes
  s = s.replace(/[\\\/]/g, ' ');

  // 5. Fix percentages and degrees
  s = s.replace(/(\d+)\s*%/g, isHindi ? (isDevanagari ? '$1 प्रतिशत' : '$1 percent') : '$1 percent');
  s = s.replace(/(\d+)\s*°\s*C\b/gi, isHindi ? (isDevanagari ? '$1 डिग्री सेल्सियस' : '$1 degree Celsius') : '$1 degrees Celsius');
  s = s.replace(/(\d+)\s*°\s*F\b/gi, isHindi ? (isDevanagari ? '$1 डिग्री फ़ारेनहाइट' : '$1 degree Fahrenheit') : '$1 degrees Fahrenheit');
  s = s.replace(/(\d+)\s*°\b/g, isHindi ? (isDevanagari ? '$1 डिग्री' : '$1 degree') : '$1 degrees');

  // 6. Fix currencies (Ensure natural money pronunciation e.g. 988 rupees, not 9 rupees 88)
  // Remove commas inside numbers first so TTS doesn't stumble: 1,500 -> 1500
  s = s.replace(/(\d+),(\d{3})/g, (_m, g1, g2) => `${g1}${g2}`);
  // Clean decimal .00 first: ₹988.00 -> 988 rupees
  s = s.replace(/(?:₹|Rs\.?|INR)\s*(\d+)\.00(?!\d)/gi, (_m, p) => isHindi ? (isDevanagari ? `${p} रुपये` : `${p} rupees`) : `${p} rupees`);
  s = s.replace(/(\d+)\.00\s*(?:₹|Rs\.?|INR|rupees?|रुपये)/gi, (_m, p) => isHindi ? (isDevanagari ? `${p} रुपये` : `${p} rupees`) : `${p} rupees`);
  // Handle decimal paise: ₹988.50 -> 988 rupees 50 paise
  s = s.replace(/(?:₹|Rs\.?|INR)\s*(\d+)\.(\d{1,2})(?!\d)/gi, (_m, r, p) => isHindi ? (isDevanagari ? `${r} रुपये ${p} पैसे` : `${r} rupees ${p} paise`) : `${r} rupees ${p} paise`);
  // Whole rupee amounts: ₹988 -> 988 rupees
  s = s.replace(/(?:₹|Rs\.?|INR)\s*(\d+)\b/gi, (_m, p) => isHindi ? (isDevanagari ? `${p} रुपये` : `${p} rupees`) : `${p} rupees`);
  s = s.replace(/(\d+)\s*(?:₹|Rs\.?|INR)\b/gi, (_m, p) => isHindi ? (isDevanagari ? `${p} रुपये` : `${p} rupees`) : `${p} rupees`);
  s = s.replace(/\$\s*(\d+(?:\.\d+)?)/g, (_m, p) => isHindi ? (isDevanagari ? `${p} डॉलर` : `${p} dollars`) : `${p} dollars`);

  // 7. Fix ampersand (&)
  s = s.replace(/&/g, isHindi ? (isDevanagari ? ' और ' : ' aur ') : ' and ');

  // 8. Specific symbol corrections for: " , : ; . ' ~ ` - _ + =
  // 8a. Tilde (~) -> approximately before numbers, else space
  s = s.replace(/~\s*([0-9\u0966-\u096F]+)/g, isHindi ? (isDevanagari ? 'लगभग $1' : 'lagbhag $1') : 'about $1');
  s = s.replace(/~/g, ' ');

  // 8b. Plus (+) -> between numbers (2 + 2) or as conjunction (paneer + onion)
  s = s.replace(/([0-9\u0966-\u096F]+)\s*\+\s*([0-9\u0966-\u096F]+)/g, isHindi ? (isDevanagari ? '$1 प्लस $2' : '$1 plus $2') : '$1 plus $2');
  s = s.replace(/\s*\+\s*/g, isHindi ? (isDevanagari ? ' और ' : ' aur ') : ' and ');
  s = s.replace(/\+/g, ' ');

  // 8c. Equals (=) -> equals / बराबर
  s = s.replace(/\s*=\s*/g, isHindi ? (isDevanagari ? ' बराबर ' : ' barabar ') : ' equals ');
  s = s.replace(/=/g, ' ');

  // 8d. Underscore (_) -> space
  s = s.replace(/_+/g, ' ');

  // 8e. Quotes (" ' ` “ ” ‘ ’) -> remove completely so TTS doesn't read symbol names
  s = s.replace(/["'`“”‘’]/g, '');

  // 8f. Brackets, hashes, asterisks, and decorative markers
  s = s.replace(/[()[\]{}#*^|<><>@•▪◦●○■□★☆✓✔✕✖✗➤➜➡◆◇▲▼※]/g, ' ');

  // 9. Fix Hindi step pronunciation if Hindi
  if (isHindi) {
    s = s.replace(/(?:स्टेप्स|स्टेप)/g, 'चरण').replace(/\b[Ss]teps?\b/g, 'चरण');
  }

  const toWord = isHindi ? (isDevanagari ? ' से ' : ' se ') : ' to ';

  // 10. Hyphens / Dashes (-):
  // 10a. Number ranges: 10-15 -> 10 to 15 in English / 10 से 15 in Hindi
  s = s.replace(/([0-9\u0966-\u096F]+(?:\.[0-9\u0966-\u096F]+)?)\s*[-–—]\s*([0-9\u0966-\u096F]+(?:\.[0-9\u0966-\u096F]+)?)/g, (_match, p1, p2) => {
    return `${p1}${toWord}${p2}`;
  });
  // 10b. Word-based ranges: low-medium -> low to medium
  s = s.replace(/(low|medium|high)\s*[-–—]\s*(medium|high|low)/gi, '$1 to $2');
  s = s.replace(/(धीमी|मध्यम|तेज)\s*[-–—]\s*(मध्यम|तेज|धीमी)/g, isHindi ? '$1 से $2' : '$1 to $2');
  // 10c. Bullet points at start of line
  s = s.replace(/(?:^|\n|(?<=[:.,!?]))\s*[-–—]\s*/g, ' ');
  // 10d. Separator dashes like " - " -> comma pause
  s = s.replace(/\s+[-–—]+\s+/g, ', ');
  // 10e. Compound words or word pairs: deep-fry -> deep fry
  s = s.replace(/([A-Za-z\u0900-\u097F]+)[-–—]([A-Za-z\u0900-\u097F]+)/g, '$1 $2');
  // 10f. Remaining hyphens
  s = s.replace(/[-–—]+/g, ' ');

  // 11. Unit expansions for natural pronunciation
  if (isHindi) {
    s = s
      .replace(/(\d+)\s*(?:gm|g|ग्राम)\b/gi, '$1 ग्राम')
      .replace(/(\d+)\s*(?:kg|किलो)\b/gi, '$1 किलो')
      .replace(/(\d+)\s*(?:ml|मिली)\b/gi, '$1 मिलीलीटर')
      .replace(/(\d+)\s*(?:tbsp|tbs)\b/gi, '$1 बड़ा चम्मच')
      .replace(/(\d+)\s*(?:tsp)\b/gi, '$1 छोटा चम्मच');
  } else {
    s = s
      .replace(/(\d+)\s*tbsp\b/gi, '$1 tablespoons')
      .replace(/(\d+)\s*tsp\b/gi, '$1 teaspoons')
      .replace(/(\d+)\s*(?:gm|g)\b/gi, '$1 grams')
      .replace(/(\d+)\s*kg\b/gi, '$1 kilograms')
      .replace(/(\d+)\s*ml\b/gi, '$1 milliliters');
  }

  // 12. Punctuation timing (: ; , .)
  // Step numbers
  s = s.replace(/((?:चरण|[Ss]tep)\s*\d+)\s*[:\.,]?\s*/g, '$1, ');
  // Colons and semicolons (: ;) -> replace with comma pause so TTS pauses naturally without pronouncing symbol names
  s = s.replace(/[:;]+/g, ', ');
  // Clean ellipses (...) -> single dot
  s = s.replace(/\.{2,}/g, '. ');
  // Comma cleanup: multiple commas (,,,) -> single comma
  s = s.replace(/,\s*,+/g, ', ');
  s = s.replace(/\s*,\s*/g, ', ');
  // Comma directly before or after dot -> single dot
  s = s.replace(/,\s*\./g, '.');
  s = s.replace(/\.\s*,/g, '.');
  // Space after sentence punctuation (. ? ! ।), preserving decimals like 1.5
  s = s.replace(/(?<=[?!।])\s*|(?<=[a-zA-Z\u0900-\u097F]\.)\s*/g, ' ');

  return s.replace(/\s+/g, ' ').trim();
};

export default function BusinessAiDashboard() {
  const [messages, setMessages] = useState<Message[]>([
    { 
      role: 'kosa', 
      content: 'Welcome to KYROZ-PLUS+ Business AI.\n\nYour restaurant data insights expert.\n\nAsk me about your sales, top dishes, or customers!',
      timestamp: new Date()
    }
  ]);
  const [input, setInput] = useState('');
  const [assistantState, setAssistantState] = useState<AssistantState>('idle');
  const [isMuted, setIsMuted] = useState(false);
  const [selectedLang, setSelectedLang] = useState<'en' | 'hi'>('en');
  const [visualizerData, setVisualizerData] = useState<number[]>(new Array(12).fill(0.1));
  const [errorMessage, setErrorMessage] = useState('');
  const [voiceHint, setVoiceHint] = useState('Tap the mic and speak in Hindi, English, or both.');
  
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Voice Refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const silenceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const noSpeechTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const minRecordingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const maxRecordingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasSpeechRef = useRef(false);
  const canStopRecordingRef = useRef(false);
  const isStoppingRef = useRef(false);
  const recordingMimeTypeRef = useRef('audio/webm');
  const activeAudioUrlRef = useRef<string | null>(null);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTo({ top: chatContainerRef.current.scrollHeight, behavior: 'smooth' });
    }
  }, [messages, assistantState]);

  const clearRecordingTimers = () => {
    if (silenceTimeoutRef.current) clearTimeout(silenceTimeoutRef.current);
    if (noSpeechTimeoutRef.current) clearTimeout(noSpeechTimeoutRef.current);
    if (minRecordingTimeoutRef.current) clearTimeout(minRecordingTimeoutRef.current);
    if (maxRecordingTimeoutRef.current) clearTimeout(maxRecordingTimeoutRef.current);
    silenceTimeoutRef.current = null;
    noSpeechTimeoutRef.current = null;
    minRecordingTimeoutRef.current = null;
    maxRecordingTimeoutRef.current = null;
  };

  const cleanupVoice = () => {
    if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    clearRecordingTimers();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    setVisualizerData(new Array(12).fill(0.1));
    mediaRecorderRef.current = null;
    analyserRef.current = null;
    hasSpeechRef.current = false;
    canStopRecordingRef.current = false;
    isStoppingRef.current = false;
  };

  const stopRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive' || isStoppingRef.current) return;
    if (!canStopRecordingRef.current) {
      minRecordingTimeoutRef.current = setTimeout(stopRecording, MIN_RECORDING_MS);
      return;
    }
    isStoppingRef.current = true;
    clearRecordingTimers();
    recorder.requestData();
    recorder.stop();
  };

  const stopRequest = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setAssistantState('idle');
    setVoiceHint('Request cancelled.');
    setTimeout(() => {
      setVoiceHint('Tap the mic and speak in Hindi, English, or both.');
    }, 2000);
  };

  const stopSpeaking = () => {
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current.currentTime = 0;
      activeAudioRef.current = null;
    }
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setAssistantState('idle');
    setVoiceHint('Tap the mic and speak in Hindi, English, or both.');
  };

  // Simulated Visualizer for Speaking
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (assistantState === 'speaking') {
      interval = setInterval(() => {
        setVisualizerData(prev => prev.map(() => Math.random() * 0.6 + 0.1));
      }, 100);
    } else if (assistantState === 'idle') {
      setVisualizerData(new Array(12).fill(0.1));
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [assistantState]);

  useEffect(() => {
    return () => {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
      if (silenceTimeoutRef.current) clearTimeout(silenceTimeoutRef.current);
      if (noSpeechTimeoutRef.current) clearTimeout(noSpeechTimeoutRef.current);
      if (minRecordingTimeoutRef.current) clearTimeout(minRecordingTimeoutRef.current);
      if (maxRecordingTimeoutRef.current) clearTimeout(maxRecordingTimeoutRef.current);
      if (streamRef.current) streamRef.current.getTracks().forEach(track => track.stop());
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close();
      }
      if (activeAudioUrlRef.current) URL.revokeObjectURL(activeAudioUrlRef.current);
    };
  }, []);

  const startRecording = async () => {
    try {
      setErrorMessage('');
      setVoiceHint('Listening... speak naturally. I will stop after a short silence.');

      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        setErrorMessage('Voice recording is not supported in this browser. Try Chrome or Edge.');
        return;
      }

      const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
      const hasMic = devices.length === 0 || devices.some(device => device.kind === 'audioinput');
      if (!hasMic) {
        setErrorMessage('No microphone device was found. Connect or enable a mic and try again.');
        return;
      }

      const mimeType = getSupportedMimeType();
      if (!mimeType) {
        setErrorMessage('This browser cannot record audio in a Whisper-compatible format.');
        return;
      }

      cleanupVoice();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
          sampleRate: 48000,
        },
      });
      streamRef.current = stream;

      const AudioContextCtor = window.AudioContext || (window as BrowserWindow).webkitAudioContext;
      if (!AudioContextCtor) {
        throw new DOMException('AudioContext is not supported', 'NotSupportedError');
      }
      const audioContext = new AudioContextCtor();
      await audioContext.resume();
      const analyser = audioContext.createAnalyser();
      const source = audioContext.createMediaStreamSource(stream);
      source.connect(analyser);
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.25;
      
      audioContextRef.current = audioContext;
      analyserRef.current = analyser;

      recordingMimeTypeRef.current = mimeType;
      const recorder = new MediaRecorder(stream, {
        mimeType,
        audioBitsPerSecond: 128000,
      });
      audioChunksRef.current = [];
      hasSpeechRef.current = false;
      canStopRecordingRef.current = false;
      isStoppingRef.current = false;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: recordingMimeTypeRef.current });
        cleanupVoice();
        if (audioBlob.size > MIN_AUDIO_BYTES) {
          handleTranscription(audioBlob);
        } else {
          setVoiceHint('I could not hear enough audio. Please move closer and try again.');
          setAssistantState('idle');
        }
      };

      recorder.onerror = () => {
        cleanupVoice();
        setErrorMessage('Recording failed. Please try again.');
        setAssistantState('idle');
      };

      recorder.start(250);
      mediaRecorderRef.current = recorder;
      setAssistantState('listening');

      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);
      const timeDataArray = new Uint8Array(analyser.fftSize);
      const updateLoop = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(dataArray);
        analyserRef.current.getByteTimeDomainData(timeDataArray);

        let sumSquares = 0;
        for (let i = 0; i < timeDataArray.length; i++) {
          const normalized = (timeDataArray[i] - 128) / 128;
          sumSquares += normalized * normalized;
        }
        const rms = Math.sqrt(sumSquares / timeDataArray.length);

        if (rms > SPEECH_RMS_THRESHOLD) {
          hasSpeechRef.current = true;
          if (silenceTimeoutRef.current) {
            clearTimeout(silenceTimeoutRef.current);
            silenceTimeoutRef.current = null;
          }
        } else if (hasSpeechRef.current && !silenceTimeoutRef.current) {
          silenceTimeoutRef.current = setTimeout(stopRecording, SILENCE_STOP_MS);
        }

        const bars = [];
        const step = Math.floor(bufferLength / 12);
        for (let i = 0; i < 12; i++) bars.push(Math.max(rms * 7, dataArray[i * step] / 255));
        setVisualizerData(bars);
        animationFrameRef.current = requestAnimationFrame(updateLoop);
      };
      updateLoop();

      minRecordingTimeoutRef.current = setTimeout(() => {
        canStopRecordingRef.current = true;
        minRecordingTimeoutRef.current = null;
      }, MIN_RECORDING_MS);
      noSpeechTimeoutRef.current = setTimeout(() => {
        if (!hasSpeechRef.current) {
          setVoiceHint('I am not detecting speech yet. Try speaking a little closer to the mic.');
        }
      }, NO_SPEECH_TIMEOUT_MS);
      maxRecordingTimeoutRef.current = setTimeout(stopRecording, MAX_RECORDING_MS);

    } catch (err) {
      setErrorMessage(getMicErrorMessage(err));
      setAssistantState('idle');
      cleanupVoice();
    }
  };

  const handleTranscription = async (blob: Blob, attempt = 1) => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();
    const signal = abortControllerRef.current.signal;

    setAssistantState('processing');
    setVoiceHint('Processing...');
    setErrorMessage('');
    try {
      const formData = new FormData();
      formData.append('audio', blob, `voice.${audioExtensionFromMime(blob.type)}`);
      formData.append('lang', selectedLang);

      const token = localStorage.getItem('token');
      const res = await fetch(`${AI_CORE_URL}/transcribe`, { 
        method: 'POST', 
        headers: { 
          'Authorization': `Bearer ${token}`
        },
        body: formData,
        signal
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || data.error || 'Transcription failed');
      if (data.transcript) handleSend(data.transcript);
      else throw new Error('No speech detected');
    } catch (err: any) {
      if (err.name === 'AbortError') return;
      if (attempt < 2) {
        setVoiceHint('Retrying transcription...');
        await handleTranscription(blob, attempt + 1);
        return;
      }
      setErrorMessage(err instanceof Error ? err.message : 'Could not transcribe audio.');
      setVoiceHint('Please try again.');
      setAssistantState('idle');
    } finally {
      if (abortControllerRef.current?.signal === signal) {
        abortControllerRef.current = null;
      }
    }
  };

  const handleSend = async (textOverride?: string) => {
    const userQuery = textOverride || input.trim();
    if (!userQuery) return;

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();
    const signal = abortControllerRef.current.signal;

    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: userQuery, timestamp: new Date() }]);
    setAssistantState('processing');
    setVoiceHint('Processing...');
    setErrorMessage('');

    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${AI_CORE_URL}/chat`, { 
        method: 'POST', 
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ 
          message: userQuery, 
          lang: selectedLang,
          history: messages.slice(-5).map(m => ({ role: m.role, content: m.content }))
        }),
        signal 
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setMessages(prev => [...prev, { role: 'kosa', content: data.reply, suggestions: data.suggestions, timestamp: new Date() }]);
      
      if (!isMuted) {
        setAssistantState('speaking');
        setVoiceHint('Speaking...');
        const cleanText = cleanSpeechText(data.reply, data.detectedLang || selectedLang);
        const speakRes = await fetch(`${AI_CORE_URL}/speak`, { 
          method: 'POST', 
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ text: cleanText, lang: data.detectedLang || selectedLang }),
          signal
        });
        if (speakRes.ok) {
          const audioBlob = await speakRes.blob();
          if (activeAudioUrlRef.current) URL.revokeObjectURL(activeAudioUrlRef.current);
          activeAudioUrlRef.current = URL.createObjectURL(audioBlob);
          const audio = new Audio(activeAudioUrlRef.current);
          activeAudioRef.current = audio;
          audio.onended = () => {
            setAssistantState('idle');
            setVoiceHint('Tap the mic and speak in Hindi, English, or both.');
          };
          audio.onerror = () => {
            setErrorMessage('Audio playback failed. You can still read the response.');
            setAssistantState('idle');
          };
          await audio.play();
        } else {
          // Final Fallback: Browser Web Speech API
          console.warn("Backend TTS failed, status:", speakRes.status);
          setAssistantState('speaking');
          const actualLang = data.detectedLang || selectedLang;

          if (typeof window !== 'undefined' && window.speechSynthesis) {
            window.speechSynthesis.cancel(); // cancel any active speech
            
            let voices = window.speechSynthesis.getVoices();
            if (voices.length === 0) {
              await new Promise<void>(resolve => {
                const onVoicesChanged = () => {
                  voices = window.speechSynthesis.getVoices();
                  window.speechSynthesis.removeEventListener('voiceschanged', onVoicesChanged);
                  resolve();
                };
                window.speechSynthesis.addEventListener('voiceschanged', onVoicesChanged);
                setTimeout(() => resolve(), 2000);
              });
            }

            const targetLangStr = actualLang === 'hi' ? 'hi' : 'en';
            
            // Filter voices by target language, prioritizing Indian English (en-in)
            let langVoices = actualLang === 'hi'
              ? voices.filter(v => v.lang.toLowerCase().startsWith('hi'))
              : voices.filter(v => v.lang.toLowerCase().replace('_', '-').includes('en-in'));

            if (langVoices.length === 0) {
              langVoices = voices.filter(v => v.lang.toLowerCase().startsWith(targetLangStr));
            }
            
            // Prioritize female and penalize male voices to ensure 100% female voice selection
            const femaleKeywords = ['swara', 'neerja', 'aria', 'jenny', 'zira', 'heera', 'kalpana', 'samantha', 'google', 'female', 'girl', 'woman', 'lady', 'aunt'];
            const maleKeywords = ['madhur', 'prabhat', 'hemant', 'ravi', 'david', 'mark', 'george', 'james', 'richard', 'stefan', 'male', 'boy', 'man', 'guy', 'gentleman'];
            const premiumKeywords = ['natural', 'online', 'premium', 'neural', 'india'];
            
            langVoices.sort((a, b) => {
              const nameA = a.name.toLowerCase();
              const nameB = b.name.toLowerCase();
              let scoreA = 0;
              let scoreB = 0;
              
              for (const kw of femaleKeywords) {
                if (nameA.includes(kw)) scoreA += 100;
              }
              for (const kw of maleKeywords) {
                if (nameA.includes(kw)) scoreA -= 100;
              }
              for (const kw of premiumKeywords) {
                if (nameA.includes(kw)) scoreA += 1;
              }
              
              for (const kw of femaleKeywords) {
                if (nameB.includes(kw)) scoreB += 100;
              }
              for (const kw of maleKeywords) {
                if (nameB.includes(kw)) scoreB -= 100;
              }
              for (const kw of premiumKeywords) {
                if (nameB.includes(kw)) scoreB += 1;
              }
              
              return scoreB - scoreA;
            });

            const selectedVoice = langVoices.length > 0 ? langVoices[0] : null;

            // Split cleaned text into sentences to prevent browser synthesis freezes on long text
            const sentences = cleanText.split(/(?<=[.?!।])\s+/).filter(s => s.trim().length > 0);
            
            if (sentences.length > 0) {
              sentences.forEach((sentence, index) => {
                const utterance = new SpeechSynthesisUtterance(sentence);
                utterance.lang = actualLang === 'hi' ? 'hi-IN' : 'en-IN';
                if (selectedVoice) {
                  utterance.voice = selectedVoice;
                }
                
                if (index === sentences.length - 1) {
                  utterance.onend = () => {
                    setAssistantState('idle');
                    setVoiceHint('Tap the mic and speak in Hindi, English, or both.');
                  };
                  utterance.onerror = () => {
                    setAssistantState('idle');
                  };
                }
                
                window.speechSynthesis.speak(utterance);
              });
            } else {
              setAssistantState('idle');
            }
          } else {
            setAssistantState('idle');
          }
        }
      } else {
        setAssistantState('idle');
        setVoiceHint('Tap the mic and speak in Hindi, English, or both.');
      }
    } catch (error: any) {
      if (error.name === 'AbortError') {
        console.log('Request aborted by user');
        return;
      }
      const message = error instanceof Error ? error.message : 'Chef failed to respond.';
      setMessages(prev => [...prev, { role: 'kosa', content: `Error: ${message}` }]);
      setErrorMessage(message);
      setAssistantState('idle');
    } finally {
      if (abortControllerRef.current?.signal === signal) {
        abortControllerRef.current = null;
      }
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAssistantState('processing');
    const formData = new FormData();
    formData.append('file', file);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${AI_CORE_URL}/upload-sop`, { 
        method: 'POST', 
        headers: { 
          'Authorization': `Bearer ${token}`
        },
        body: formData 
      });
      const data = await res.json();
      setMessages(prev => [...prev, { role: 'kosa', content: `✅ ${data.message || data.error}`, timestamp: new Date() }]);
    } catch {
      alert("Upload failed");
    } finally {
      setAssistantState('idle');
    }
  };

  return (
    <div className="flex flex-col h-[calc(100dvh-128px)] md:h-[calc(100dvh-160px)] bg-background rounded-2xl sm:rounded-[2.5rem] border border-border overflow-hidden relative shadow-2xl">
      {/* Header */}
      <div className="px-4 py-3 sm:px-8 sm:py-6 border-b border-border flex items-center justify-between bg-background backdrop-blur-xl">
        <div className="flex items-center gap-2 sm:gap-5">
          <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-card border border-border flex items-center justify-center text-gold shadow-2xl relative flex-shrink-0">
            <Bot className="w-5 h-5 sm:w-7 sm:h-7" />
            {assistantState !== 'idle' && (
              <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-gold rounded-full animate-ping"></span>
            )}
          </div>
          <div>
            <h2 className="text-foreground font-black text-xs sm:text-lg tracking-tight uppercase">PREMIUM AI CONSULTANT</h2>
            <p className="text-foreground/40 text-[7px] sm:text-xs font-bold uppercase tracking-[0.2em]">
              {assistantState === 'idle' ? 'Idle' : assistantState === 'listening' ? 'Listening...' : assistantState === 'processing' ? 'Processing...' : 'Speaking...'}
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-1.5 sm:gap-3">
          <div className="flex bg-card rounded-lg sm:rounded-xl p-0.5 sm:p-1 border border-border shadow-inner">
            <button onClick={() => setSelectedLang('en')} className={`px-2 py-1 sm:px-4 sm:py-2 text-[8px] sm:text-xs font-black rounded-md sm:rounded-lg transition-all ${selectedLang === 'en' ? 'bg-gold text-black shadow-lg' : 'text-foreground/30'}`}>ENGLISH</button>
            <button onClick={() => setSelectedLang('hi')} className={`px-2 py-1 sm:px-4 sm:py-2 text-[8px] sm:text-xs font-black rounded-md sm:rounded-lg transition-all ${selectedLang === 'hi' ? 'bg-gold text-black shadow-lg' : 'text-foreground/30'}`}>हिन्दी</button>
          </div>
          <button onClick={() => setIsMuted(!isMuted)} className={`p-2 sm:p-3 rounded-lg sm:rounded-xl border flex items-center justify-center flex-shrink-0 ${isMuted ? 'text-foreground/20 border-border' : 'text-gold border-gold/20'}`}>
            {isMuted ? <VolumeX className="w-4 h-4 sm:w-[18px] sm:h-[18px]" /> : <Volume2 className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />}
          </button>
        </div>
      </div>

      {/* Chat Area */}
      <div ref={chatContainerRef} className="flex-1 overflow-y-auto p-4 sm:p-8 space-y-4 sm:space-y-8 custom-scrollbar">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full max-w-2xl mx-auto text-center space-y-6 animate-in fade-in zoom-in duration-700">
            <h3 className="text-2xl sm:text-3xl font-black text-foreground">Good Evening</h3>
            
            <div className="w-full bg-card border border-border rounded-3xl p-6 shadow-xl relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-green-400 to-[#d4af37]"></div>
              <h4 className="text-xs font-bold uppercase tracking-widest text-foreground/50 mb-4">Your Business Today</h4>
              <div className="flex justify-between items-center text-sm sm:text-base font-bold">
                <div className="flex flex-col gap-1"><span className="text-foreground/60 text-xs">Sales</span><span className="text-green-400">↑ 8.2%</span></div>
                <div className="w-px h-8 bg-border"></div>
                <div className="flex flex-col gap-1"><span className="text-foreground/60 text-xs">Food Cost</span><span className="text-red-400">↑ 2.4%</span></div>
                <div className="w-px h-8 bg-border"></div>
                <div className="flex flex-col gap-1"><span className="text-foreground/60 text-xs">Profit</span><span className="text-red-400">↓ 1.1%</span></div>
              </div>
            </div>

            <div className="w-full text-left space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-widest text-[#d4af37] flex items-center gap-2"><Bot size={14}/> AI Priority Alerts</h4>
              <ul className="space-y-2">
                <li className="bg-card border border-border p-3 rounded-xl text-sm text-foreground/80 flex items-start gap-3">
                  <span className="w-2 h-2 rounded-full bg-red-400 mt-1.5 flex-shrink-0"></span>
                  Lucknow food cost increased by 3.1% this week.
                </li>
                <li className="bg-card border border-border p-3 rounded-xl text-sm text-foreground/80 flex items-start gap-3">
                  <span className="w-2 h-2 rounded-full bg-orange-400 mt-1.5 flex-shrink-0"></span>
                  Chicken Biryani margin decreased due to oil cost.
                </li>
                <li className="bg-card border border-border p-3 rounded-xl text-sm text-foreground/80 flex items-start gap-3">
                  <span className="w-2 h-2 rounded-full bg-green-400 mt-1.5 flex-shrink-0"></span>
                  Raebareli outlet sales opportunity detected for combos.
                </li>
              </ul>
            </div>
            
            <p className="text-foreground/40 text-sm italic pt-4">Ask KYROZ-PLUS AI "What should I focus on today?"</p>
          </div>
        ) : (
          messages.map((msg, idx) => (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} key={idx} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
              <div className={`flex w-full ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[90%] sm:max-w-[80%] rounded-2xl sm:rounded-[1.8rem] p-3.5 sm:p-5 shadow-2xl ${msg.role === 'user' ? 'bg-gold text-black font-bold' : 'bg-card shadow-sm text-foreground/80 border border-border'}`}>
                  <div className="text-xs sm:text-[13px] whitespace-pre-wrap leading-relaxed">{msg.content}</div>
                </div>
              </div>
              {msg.role === 'kosa' && msg.suggestions && msg.suggestions.length > 0 && idx === messages.length - 1 && (
                <div className="flex flex-wrap gap-1.5 sm:gap-2 mt-2 sm:mt-3 ml-1 sm:ml-2 max-w-full sm:max-w-[80%]">
                  {msg.suggestions.map((suggestion, sIdx) => (
                    <button
                      key={sIdx}
                      onClick={() => handleSend(suggestion)}
                      disabled={assistantState === 'processing' || assistantState === 'speaking'}
                      className="px-3 py-1.5 sm:px-4 sm:py-2 bg-card shadow-sm hover:bg-gold/20 border border-border hover:border-gold/30 text-foreground/80 hover:text-gold text-xs sm:text-xs rounded-full transition-all shadow-md font-medium"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              )}
            </motion.div>
          ))
        )}
      </div>

      {/* Input Area */}
      <div className="p-4 sm:p-8 border-t border-border bg-background">
        {(assistantState === 'listening' || assistantState === 'speaking') && (
          <div className="flex items-end justify-center gap-1.5 h-8 sm:h-12 mb-4">
            {visualizerData.map((val, i) => (
              <motion.div key={i} animate={{ height: `${Math.max(10, val * 100)}%` }} className="w-1.5 sm:w-2 bg-gold rounded-full shadow-[0_0_20px_rgba(212,175,55,0.4)]" />
            ))}
          </div>
        )}
        <div className="mb-2 sm:mb-4 min-h-4 sm:min-h-5 text-center text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.16em]">
          <span className={errorMessage ? 'text-red-400' : 'text-foreground/30'}>{errorMessage || voiceHint}</span>
        </div>

        <div className="flex items-center gap-2 sm:gap-4 bg-card rounded-3xl sm:rounded-4xl p-2 sm:p-3 border border-border shadow-2xl">
          <button
            onClick={() => {
              if (assistantState === 'speaking') stopSpeaking();
              else if (assistantState === 'processing') stopRequest();
              else if (assistantState === 'listening') stopRecording();
              else startRecording();
            }}
            className={`w-10 h-10 sm:w-14 sm:h-14 flex items-center justify-center rounded-xl sm:rounded-2xl transition-all flex-shrink-0 ${
              assistantState === 'listening' ? 'bg-red-500 animate-pulse text-foreground' : 
              (assistantState === 'processing' || assistantState === 'speaking') ? 'bg-red-500 hover:bg-red-600 text-foreground' : 'bg-card shadow-sm text-gold'
            }`}
          >
            {assistantState === 'listening' ? <MicOff className="w-5 h-5 sm:w-6 sm:h-6" /> : 
             (assistantState === 'processing' || assistantState === 'speaking') ? <Square className="w-5 h-5 sm:w-6 sm:h-6 fill-current text-foreground" /> : 
             <Mic className="w-5 h-5 sm:w-6 sm:h-6" />}
          </button>

          <input type="text" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleSend()} placeholder="Type here..." className="flex-1 bg-transparent border-none outline-none text-foreground text-xs sm:text-sm placeholder-gray-500 dark:placeholder-gray-400 min-w-0" />


          <button
            onClick={() => handleSend()}
            disabled={!input.trim() || assistantState === 'processing' || assistantState === 'speaking'}
            className="w-10 h-10 sm:w-auto sm:px-8 sm:py-4 bg-gold text-black font-black text-xs uppercase rounded-xl sm:rounded-2xl flex items-center justify-center flex-shrink-0 disabled:bg-gray-300 disabled:text-gray-500 dark:disabled:bg-gold/20 dark:disabled:text-white/30 transition-colors"
          >
            <span className="hidden sm:inline">Send</span>
            <Send className="sm:hidden w-4 h-4" />
          </button>
        </div>
      </div>

      <style jsx global>{`
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.05); border-radius: 10px; }
      `}</style>
    </div>
  );
}
