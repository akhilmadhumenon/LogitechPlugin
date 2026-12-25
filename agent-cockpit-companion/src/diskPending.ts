import { spawn, type ChildProcessWithoutNullStreams } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { extractPending } from './pendingParse';
import type { CompanionPending } from './server';

const STATE_DB = path.join(
  os.homedir(),
  'Library/Application Support/Cursor/User/globalStorage/state.vscdb',
);

// ponytail: one sqlite reader; spawn-per-poll was ~40ms and stacked across slots.
const READ_PENDING = `
import json, sqlite3, sys
db = sys.argv[1]

def as_text(val):
    if val is None:
        return None
    return val.decode() if isinstance(val, bytes) else val

def read(cid):
    con = sqlite3.connect(f"file:{db}?mode=ro", uri=True, timeout=0.25)
    cur = con.cursor()
    row = cur.execute("SELECT value FROM composerHeaders WHERE composerId=? LIMIT 1", (cid,)).fetchone()
    header = {}
    if row and row[0] is not None:
        try:
            header = json.loads(as_text(row[0]))
        except Exception:
            header = {}
    blocking = header.get("hasBlockingPendingActions") is True
    bubbles = []
    for (val,) in cur.execute(
        "SELECT value FROM cursorDiskKV WHERE key>=? AND key<?",
        (f"bubbleId:{cid}:", f"bubbleId:{cid};"),
    ):
        text = as_text(val)
        if not text:
            continue
        if (not blocking) and ("Requested" not in text) and ("pending" not in text) and ("Pending" not in text):
            continue
        try:
            parsed = json.loads(text)
        except Exception:
            continue
        if not isinstance(parsed, dict):
            continue
        tool = parsed.get("toolFormerData")
        if not isinstance(tool, dict):
            continue
        additional = tool.get("additionalData") if isinstance(tool.get("additionalData"), dict) else {}
        review = additional.get("reviewData") if isinstance(additional.get("reviewData"), dict) else {}
        status = str(tool.get("status") or "")
        review_status = str(review.get("status") or additional.get("status") or "")
        waiting = ("pending" in status.lower() or "requested" in status.lower()
                   or "requested" in review_status.lower())
        if waiting:
            bubbles.append(parsed)
    con.close()
    if not blocking and not bubbles:
        return None
    return {"blocking": blocking, "bubbles": bubbles}

for line in sys.stdin:
    cid = line.strip()
    if not cid:
        continue
    try:
        payload = read(cid)
        print("null" if payload is None else json.dumps(payload), flush=True)
    except Exception:
        print("null", flush=True)
`;

type DiskPending = {
  blocking: boolean;
  bubbles: unknown[];
};

let reader: ChildProcessWithoutNullStreams | undefined;
let stdoutBuf = '';
let pendingLine: ((line: string | null) => void) | undefined;
let queue: Promise<unknown> = Promise.resolve();

export async function pendingFromDisk(composerId: string): Promise<CompanionPending | null> {
  if (!/^[A-Za-z0-9._:-]+$/.test(composerId)) {
    return null;
  }

  const disk = await readDiskPending(composerId);
  if (!disk) {
    return null;
  }

  const conversationMap: Record<string, unknown> = {};
  disk.bubbles.forEach((bubble, i) => {
    conversationMap[String(i)] = bubble;
  });

  return extractPending({
    conversationMap,
    hasBlockingPendingActions: disk.blocking || disk.bubbles.length > 0,
  });
}

export function stopDiskReader(): void {
  pendingLine?.(null);
  pendingLine = undefined;
  stdoutBuf = '';
  if (reader) {
    reader.kill();
    reader = undefined;
  }
}

function readDiskPending(composerId: string): Promise<DiskPending | null> {
  const run = queue.then(() => queryReader(composerId), () => queryReader(composerId));
  queue = run.then(() => undefined, () => undefined);
  return run;
}

function queryReader(composerId: string): Promise<DiskPending | null> {
  return new Promise((resolve) => {
    const child = ensureReader();
    if (!child) {
      resolve(null);
      return;
    }

    const timer = setTimeout(() => {
      stopDiskReader();
      resolve(null);
    }, 800);

    pendingLine = (line) => {
      clearTimeout(timer);
      pendingLine = undefined;
      if (!line || line === 'null') {
        resolve(null);
        return;
      }
      try {
        const parsed = JSON.parse(line) as DiskPending;
        resolve(parsed && Array.isArray(parsed.bubbles) ? parsed : null);
      } catch {
        resolve(null);
      }
    };

    stdoutBuf = '';
    child.stdin.write(`${composerId}\n`);
  });
}

function ensureReader(): ChildProcessWithoutNullStreams | undefined {
  if (reader && !reader.killed) {
    return reader;
  }
  try {
    stdoutBuf = '';
    reader = spawn(pythonBin(), ['-u', '-c', READ_PENDING, STATE_DB], {
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    reader.stderr.on('data', () => undefined);
    reader.stdout.on('data', (buf: Buffer) => {
      stdoutBuf += buf.toString('utf8');
      const nl = stdoutBuf.indexOf('\n');
      if (nl < 0) {
        return;
      }
      const line = stdoutBuf.slice(0, nl).trim();
      stdoutBuf = stdoutBuf.slice(nl + 1);
      pendingLine?.(line);
    });
    reader.on('exit', () => {
      reader = undefined;
      pendingLine?.(null);
      pendingLine = undefined;
    });
    return reader;
  } catch {
    reader = undefined;
    return undefined;
  }
}

function pythonBin(): string {
  for (const candidate of ['/opt/homebrew/bin/python3', '/usr/local/bin/python3', '/usr/bin/python3']) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return 'python3';
}
