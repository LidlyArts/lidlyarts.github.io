import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

interface HelperState {
  isOpen: boolean;
  lines: string[];
  speakerName: string | null;
  avatarSrc: string | null;
  sessionKey: number;
}

interface HelperContextValue extends HelperState {
  openHelper: (lines: string[], speakerName?: string | null, avatarSrc?: string | null) => void;
  closeHelper: () => void;
}

const HelperContext = createContext<HelperContextValue | null>(null);

export function HelperProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<HelperState>({
    isOpen: false,
    lines: ['...'],
    speakerName: null,
    avatarSrc: null,
    sessionKey: 0,
  });

  const openHelper = useCallback(
    (lines: string[], speakerName: string | null = null, avatarSrc: string | null = null) => {
      setState((prev) => ({
        isOpen: true,
        lines: lines && lines.length ? lines : ['...'],
        speakerName: speakerName || null,
        avatarSrc: avatarSrc || null,
        sessionKey: prev.sessionKey + 1,
      }));
    },
    []
  );

  const closeHelper = useCallback(() => {
    setState((prev) => ({ ...prev, isOpen: false }));
  }, []);

  return (
    <HelperContext.Provider value={{ ...state, openHelper, closeHelper }}>
      {children}
    </HelperContext.Provider>
  );
}

export function useHelper(): HelperContextValue {
  const ctx = useContext(HelperContext);
  if (!ctx) throw new Error('useHelper must be used inside HelperProvider');
  return ctx;
}
