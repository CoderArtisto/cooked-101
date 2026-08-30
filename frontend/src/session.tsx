import React, { createContext, useContext, useEffect, useState, useCallback } from "react";

import { apiPost } from "./api";
import { storage } from "@/src/utils/storage";

const KEY = "memevote_session_v1";

export type Session = {
  user_id: string;
  username: string;
  school_code: string;
  persona: string;
};

type Ctx = {
  session: Session | null;
  ready: boolean;
  join: (username: string, schoolCode: string) => Promise<Session>;
  leave: () => Promise<void>;
};

const SessionContext = createContext<Ctx>({
  session: null,
  ready: false,
  join: async () => {
    throw new Error("no provider");
  },
  leave: async () => {},
});

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      const raw = await storage.getItem(KEY, "");
      if (raw && typeof raw === "string") {
        try {
          setSession(JSON.parse(raw));
        } catch {}
      }
      setReady(true);
    })();
  }, []);

  const join = useCallback(async (username: string, schoolCode: string) => {
    const data = await apiPost("/join", { username, school_code: schoolCode });
    await storage.setItem(KEY, JSON.stringify(data));
    setSession(data);
    return data as Session;
  }, []);

  const leave = useCallback(async () => {
    await storage.removeItem(KEY);
    setSession(null);
  }, []);

  return (
    <SessionContext.Provider value={{ session, ready, join, leave }}>
      {children}
    </SessionContext.Provider>
  );
}

export const useSession = () => useContext(SessionContext);
