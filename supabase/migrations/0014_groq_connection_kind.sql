-- 0014_groq_connection_kind.sql
-- New connection kind for the transcription (Whisper) API: the describe cycle
-- downloads each video's audio track, transcribes it with a groq key, and feeds
-- the transcript to the AI title/description pass. Caption-only fallback when
-- no groq key is connected.
alter type public.connection_kind add value if not exists 'groq';
