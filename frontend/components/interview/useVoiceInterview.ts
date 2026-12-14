'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { interviewApi } from '@/services/api';

type SpeechRecognitionCtor = new () => {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: any) => void) | null;
  onerror: ((event: any) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export function useVoiceInterview({
  onTranscriptAppend,
  onError,
}: {
  onTranscriptAppend: (text: string) => void;
  onError: (msg: string) => void;
}) {
  const [ttsSupported, setTtsSupported] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [recorderSupported, setRecorderSupported] = useState(false);

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [sttEngine, setSttEngine] = useState<'browser' | 'whisper'>('browser');
  const [interimText, setInterimText] = useState('');
  const [audioLevel, setAudioLevel] = useState(0);

  const recognitionRef = useRef<InstanceType<SpeechRecognitionCtor> | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopAudioMeter = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const startAudioMeter = useCallback((stream: MediaStream) => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      audioCtxRef.current = ctx;

      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        analyser.getByteFrequencyData(data);
        const avg = data.reduce((sum, v) => sum + v, 0) / Math.max(data.length, 1);
        setAudioLevel(Math.min(100, Math.round((avg / 128) * 100)));
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // ignore if audio meter unsupported
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setTtsSupported('speechSynthesis' in window);
    const recCtor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    setSpeechSupported(Boolean(recCtor));
    setRecorderSupported(
      typeof navigator.mediaDevices?.getUserMedia === 'function' && typeof MediaRecorder !== 'undefined',
    );
    if (!recCtor) {
      setSttEngine('whisper');
    }

    return () => {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      recognitionRef.current?.stop();
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
      stopAudioMeter();
    };
  }, [stopAudioMeter]);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  const speak = useCallback((text: string, rate = 1.0, onEnded?: () => void) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = rate;
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => {
      setIsSpeaking(false);
      onEnded?.();
    };
    utterance.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }, []);

  const stopListening = useCallback(() => {
    setInterimText('');
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    stopAudioMeter();
    setIsListening(false);
  }, [stopAudioMeter]);

  const startBrowserStt = useCallback(() => {
    const RecCtor: SpeechRecognitionCtor | undefined =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!RecCtor) {
      onError('Live browser speech recognition is unavailable here; switch to Whisper Record mode.');
      return;
    }
    stopSpeaking();
    if (typeof navigator.mediaDevices?.getUserMedia === 'function') {
      navigator.mediaDevices
        .getUserMedia({ audio: true })
        .then((s) => {
          streamRef.current = s;
          startAudioMeter(s);
        })
        .catch(() => {});
    }

    const recognition = new RecCtor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onresult = (event: any) => {
      let finalChunk = '';
      let interimChunk = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const transcript = String(event.results[i][0]?.transcript ?? '');
        if (event.results[i].isFinal) {
          finalChunk += `${transcript} `;
        } else {
          interimChunk += transcript;
        }
      }
      if (finalChunk.trim()) {
        onTranscriptAppend(finalChunk.trim());
      }
      setInterimText(interimChunk.trim());
    };

    recognition.onerror = (event: any) => {
      setIsListening(false);
      setInterimText('');
      stopAudioMeter();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (event?.error && event.error !== 'aborted') {
        onError(`Speech recognition error (${event.error}). You can try Groq Whisper STT mode instead.`);
      }
    };

    recognition.onend = () => {
      setIsListening(false);
      setInterimText('');
      stopAudioMeter();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  }, [onError, onTranscriptAppend, startAudioMeter, stopAudioMeter, stopSpeaking]);

  const startWhisperStt = useCallback(async () => {
    if (typeof navigator.mediaDevices?.getUserMedia !== 'function' || typeof MediaRecorder === 'undefined') {
      onError('Microphone audio recording is not supported in this browser.');
      return;
    }
    stopSpeaking();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      startAudioMeter(stream);
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stopAudioMeter();
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        chunksRef.current = [];
        if (blob.size === 0) return;

        setIsTranscribing(true);
        try {
          const res = await interviewApi.transcribe(blob);
          if (res.text) onTranscriptAppend(res.text);
        } catch (err) {
          onError(err instanceof Error ? err.message : 'Whisper transcription failed');
        } finally {
          setIsTranscribing(false);
        }
      };

      recorderRef.current = recorder;
      recorder.start();
      setIsListening(true);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Microphone permission denied');
    }
  }, [onError, onTranscriptAppend, startAudioMeter, stopAudioMeter, stopSpeaking]);

  const startListening = useCallback(() => {
    if (sttEngine === 'browser' && speechSupported) {
      startBrowserStt();
    } else {
      void startWhisperStt();
    }
  }, [speechSupported, startBrowserStt, startWhisperStt, sttEngine]);

  return {
    ttsSupported,
    speechSupported,
    recorderSupported,
    isSpeaking,
    isListening,
    isTranscribing,
    sttEngine,
    setSttEngine,
    interimText,
    audioLevel,
    speak,
    stopSpeaking,
    startListening,
    stopListening,
  };
}
