import { useEffect, useRef, useState } from 'react';
import {
  getImageBlob,
  deleteImageBlob,
  saveImageBlob,
} from '@/storage/sessionRepository';
import { useStoryStore } from '@/store/storyStore';

const urlCache = new Map<string, string>();

export function useSceneImage(sceneId: string): {
  url: string | null;
  isSample: boolean;
  setSample: (url: string) => void;
  storeBlob: (blob: Blob) => Promise<void>;
  clear: () => Promise<void>;
} {
  const sessionId = useStoryStore((s) => s.sessionId);
  const [url, setUrl] = useState<string | null>(urlCache.get(sceneId) ?? null);
  const [isSample, setIsSample] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    let objectUrl: string | null = null;
    (async () => {
      const blob = await getImageBlob(sessionId, sceneId);
      if (!mounted.current) return;
      if (blob) {
        objectUrl = URL.createObjectURL(blob);
        urlCache.set(sceneId, objectUrl);
        setUrl(objectUrl);
      }
    })();
    return () => {
      mounted.current = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [sessionId, sceneId]);

  return {
    url,
    isSample,
    setSample: (sampleUrl) => {
      setIsSample(true);
      setUrl(sampleUrl);
    },
    storeBlob: async (blob) => {
      await saveImageBlob(sessionId, sceneId, blob);
      const objectUrl = URL.createObjectURL(blob);
      urlCache.set(sceneId, objectUrl);
      setUrl(objectUrl);
      setIsSample(false);
    },
    clear: async () => {
      await deleteImageBlob(sessionId, sceneId);
      urlCache.delete(sceneId);
      setUrl(null);
    },
  };
}
