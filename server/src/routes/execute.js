import { Router } from 'express';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const MAX_CODE_LENGTH = 50000;
const COMPILE_TIMEOUT_MS = 10000;
const RUN_TIMEOUT_MS = 5000;

const PISTON_LANGUAGE_CONFIG = {
  python: { pistonLanguage: 'python', version: '*', filename: 'main.py' },
  cpp: { pistonLanguage: 'c++', version: '*', filename: 'main.cpp' },
  java: { pistonLanguage: 'java', version: '*', filename: 'Main.java' },
  typescript: { pistonLanguage: 'typescript', version: '*', filename: 'main.ts' },
};

function runProcess(command, args, { cwd, stdin = '', timeoutMs = RUN_TIMEOUT_MS }) {
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      cwd,
      windowsHide: true,
    });

    let stdout = '';
    let stderr = '';
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, timeoutMs);

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });

    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({
        code: -1,
        stdout,
        stderr: err.message,
        timedOut: false,
        spawnError: err,
      });
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({
        code: code ?? 0,
        stdout,
        stderr,
        timedOut,
        spawnError: null,
      });
    });

    if (stdin) {
      child.stdin.write(stdin);
    }
    child.stdin.end();
  });
}

async function executeLocally({ code, language, stdin }) {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'collab-exec-'));
  const start = performance.now();

  try {
    let runResult;
    let runtimeLabel = language;

    if (language === 'python') {
      const file = path.join(tempDir, 'main.py');
      await fs.writeFile(file, code, 'utf8');
      runResult = await runProcess('python', [file], { cwd: tempDir, stdin });
      runtimeLabel = 'Python (local)';
    } else if (language === 'typescript') {
      const file = path.join(tempDir, 'main.ts');
      await fs.writeFile(file, code, 'utf8');
      runResult = await runProcess('node', [file], { cwd: tempDir, stdin });
      runtimeLabel = 'TypeScript (Node)';
    } else if (language === 'java') {
      const file = path.join(tempDir, 'Main.java');
      await fs.writeFile(file, code, 'utf8');
      const compile = await runProcess('javac', [file], {
        cwd: tempDir,
        timeoutMs: COMPILE_TIMEOUT_MS,
      });
      if (compile.spawnError || compile.code !== 0 || compile.timedOut) {
        const durationMs = Math.round((performance.now() - start) * 100) / 100;
        return {
          status: 'error',
          logs: [
            {
              level: 'error',
              text: compile.timedOut
                ? 'Java compilation timed out.'
                : compile.stderr.trimEnd() || 'Java compilation failed.',
            },
          ],
          durationMs,
          runtime: 'Java (local)',
        };
      }
      runResult = await runProcess('java', ['Main'], { cwd: tempDir, stdin });
      runtimeLabel = 'Java (local)';
    } else if (language === 'cpp') {
      const srcFile = path.join(tempDir, 'main.cpp');
      const outFile = path.join(
        tempDir,
        process.platform === 'win32' ? 'main.exe' : 'main'
      );
      await fs.writeFile(srcFile, code, 'utf8');
      const compile = await runProcess('g++', [srcFile, '-o', outFile], {
        cwd: tempDir,
        timeoutMs: COMPILE_TIMEOUT_MS,
      });
      if (compile.spawnError || compile.code !== 0 || compile.timedOut) {
        const durationMs = Math.round((performance.now() - start) * 100) / 100;
        return {
          status: 'error',
          logs: [
            {
              level: 'error',
              text: compile.timedOut
                ? 'C++ compilation timed out.'
                : compile.stderr.trimEnd() || 'C++ compilation failed (ensure g++ is installed).',
            },
          ],
          durationMs,
          runtime: 'C++ (local)',
        };
      }
      runResult = await runProcess(outFile, [], { cwd: tempDir, stdin });
      runtimeLabel = 'C++ (local)';
    } else {
      return null;
    }

    const durationMs = Math.round((performance.now() - start) * 100) / 100;
    const logs = [];

    if (runResult.stdout) {
      logs.push({ level: 'log', text: runResult.stdout.trimEnd() });
    }
    if (runResult.timedOut) {
      logs.push({
        level: 'error',
        text: `Execution timed out after ${RUN_TIMEOUT_MS / 1000}s.`,
      });
    } else if (runResult.stderr) {
      logs.push({ level: 'error', text: runResult.stderr.trimEnd() });
    }

    if (logs.length === 0) {
      logs.push({ level: 'info', text: '(Program finished with no output)' });
    }

    const hasError = runResult.timedOut || runResult.code !== 0;

    return {
      status: hasError ? 'error' : 'success',
      logs,
      durationMs,
      runtime: runtimeLabel,
    };
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
}

async function executeViaPiston({ code, language, stdin, pistonUrl, fetcher }) {
  const config = PISTON_LANGUAGE_CONFIG[language];
  const start = performance.now();
  const response = await fetcher(pistonUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      language: config.pistonLanguage,
      version: config.version,
      files: [{ name: config.filename, content: code }],
      stdin: typeof stdin === 'string' ? stdin : '',
      compile_timeout: COMPILE_TIMEOUT_MS,
      run_timeout: RUN_TIMEOUT_MS,
    }),
    signal: AbortSignal.timeout(15000),
  });

  const durationMs = Math.round((performance.now() - start) * 100) / 100;

  if (!response.ok) {
    const errBody = await response.text().catch(() => '');
    const err = new Error(
      `Execution service returned ${response.status}${errBody ? `: ${errBody}` : ''}`
    );
    err.statusCode = 502;
    throw err;
  }

  const data = await response.json();
  const logs = [];

  if (data.compile?.stderr) {
    logs.push({ level: 'error', text: data.compile.stderr.trimEnd() });
  }
  if (data.run?.stdout) {
    logs.push({ level: 'log', text: data.run.stdout.trimEnd() });
  }
  if (data.run?.stderr) {
    logs.push({ level: 'error', text: data.run.stderr.trimEnd() });
  }

  const hasError =
    Boolean(data.compile?.code && data.compile.code !== 0) ||
    Boolean(data.run?.code && data.run.code !== 0);

  if (logs.length === 0) {
    logs.push({ level: 'info', text: '(Program finished with no output)' });
  }

  return {
    status: hasError ? 'error' : 'success',
    logs,
    durationMs,
    runtime: `${data.language || config.pistonLanguage} ${data.version || ''}`.trim(),
  };
}

export function createExecuteRouter(fetcher = null) {
  const router = Router();

  router.post('/', async (req, res) => {
    try {
      const { code, language, stdin = '' } = req.body || {};

      if (typeof code !== 'string' || !code.trim()) {
        return res.status(400).json({ error: 'Code is required' });
      }

      if (code.length > MAX_CODE_LENGTH) {
        return res
          .status(400)
          .json({ error: `Code exceeds ${MAX_CODE_LENGTH} character limit` });
      }

      if (!PISTON_LANGUAGE_CONFIG[language]) {
        return res.status(400).json({
          error: `Unsupported execution language: ${language}. Supported: ${Object.keys(PISTON_LANGUAGE_CONFIG).join(', ')}`,
        });
      }

      const pistonUrl = process.env.PISTON_API_URL?.trim();
      const result =
        pistonUrl || fetcher
          ? await executeViaPiston({
              code,
              language,
              stdin,
              pistonUrl: pistonUrl || 'https://emkc.org/api/v2/piston/execute',
              fetcher: fetcher || globalThis.fetch,
            })
          : await executeLocally({
              code,
              language,
              stdin: typeof stdin === 'string' ? stdin : '',
            });

      return res.json(result);
    } catch (err) {
      if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
        return res.status(504).json({
          error: 'Remote code execution timed out after 15s.',
        });
      }
      if (err?.statusCode === 502) {
        return res.status(502).json({ error: err.message });
      }
      console.error('[Execute] Error executing code:', err);
      return res.status(500).json({ error: 'Failed to execute code' });
    }
  });

  return router;
}

export default createExecuteRouter();
