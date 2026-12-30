import { useCallback, useEffect, useRef } from "react";

type PatientEnterOptions = { blocked: boolean; hopeless: boolean; act: (afterWaiting: boolean) => void };

export function usePatientEnter({ blocked, hopeless, act }: PatientEnterOptions) {
  const waiting = useRef(false);

  const cancel = useCallback(() => {
    waiting.current = false;
  }, []);

  const press = () => {
    if (blocked) waiting.current = true;
    else act(false);
  };

  useEffect(() => {
    if (hopeless) waiting.current = false;
    if (blocked || !waiting.current) return;
    waiting.current = false;
    act(true);
  });

  return { press, cancel };
}
