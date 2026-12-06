import { useCallback, useEffect, useRef, useState } from 'react';
import { executeCode } from '../services/api';

const EXECUTION_TIMEOUT_MS = 5000;

export function useCodeRunner() {
  const [running, setRunning] = useState(false);
  const [logs, setLogs] = useState([]);
  const [status, setStatus] = useState('idle'); // idle | running | success | error | timeout
  const [durationMs, setDurationMs] = useState(null);
  const [runtimeLabel, setRuntimeLabel] = useState('');

  const workerRef = useRef(null);
  const timeoutRef = useRef(null);
  const abortRef = useRef(null);

  const cleanupExecution = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
    }
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, []);

  useEffect(() => cleanupExecution, [cleanupExecution]);

  const stopCode = useCallback(() => {
    cleanupExecution();
    setRunning(false);
    setStatus('error');
    setLogs((prev) => [
      ...prev,
      { level: 'warn', text: 'Execution stopped by user.' },
    ]);
  }, [cleanupExecution]);

  const clearOutput = useCallback(() => {
    setLogs([]);
    setStatus('idle');
    setDurationMs(null);
    setRuntimeLabel('');
  }, []);

  const runCode = useCallback(
    async (code, language, stdin = '') => {
      cleanupExecution();
      setDurationMs(null);
      setRuntimeLabel('');
      setRunning(true);
      setStatus('running');
      setLogs([]);

      if (language === 'javascript') {
        const worker = new Worker(
          new URL('../workers/codeRunner.worker.js', import.meta.url),
          { type: 'module' }
        );
        workerRef.current = worker;

        timeoutRef.current = setTimeout(() => {
          cleanupExecution();
          setRunning(false);
          setStatus('timeout');
          setLogs((prev) => [
            ...prev,
            {
              level: 'error',
              text: `Execution timed out after ${EXECUTION_TIMEOUT_MS / 1000}s (possible infinite loop). Worker terminated.`,
            },
          ]);
        }, EXECUTION_TIMEOUT_MS);

        worker.onmessage = (event) => {
          const {
            status: resultStatus,
            logs: workerLogs,
            error,
            durationMs: elapsed,
          } = event.data || {};
          cleanupExecution();
          setRunning(false);
          setDurationMs(elapsed ?? null);
          setRuntimeLabel('Web Worker (JS)');

          const nextLogs = [...(workerLogs || [])];
          if (error) {
            nextLogs.push({ level: 'error', text: error });
          }
          setLogs(nextLogs);
          setStatus(resultStatus === 'error' ? 'error' : 'success');
        };

        worker.onerror = (err) => {
          cleanupExecution();
          setRunning(false);
          setStatus('error');
          setLogs([
            {
              level: 'error',
              text: err.message || 'Worker execution failed.',
            },
          ]);
        };

        worker.postMessage({ code });
        return;
      }

      // Remote sandbox execution for Python, C++, Java, TypeScript
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const result = await executeCode(
          { code, language, stdin },
          controller.signal
        );
        abortRef.current = null;
        setRunning(false);
        setDurationMs(result.durationMs ?? null);
        setRuntimeLabel(result.runtime || language);
        setLogs(result.logs || []);
        setStatus(result.status === 'error' ? 'error' : 'success');
      } catch (err) {
        if (err?.name === 'AbortError') return;
        abortRef.current = null;
        setRunning(false);
        setStatus('error');
        setLogs([
          {
            level: 'error',
            text: err.message || 'Remote execution failed.',
          },
        ]);
      }
    },
    [cleanupExecution]
  );

  return {
    running,
    logs,
    status,
    durationMs,
    runtimeLabel,
    runCode,
    stopCode,
    clearOutput,
  };
}
